package auth

import (
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rsa"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"math/big"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

// Verifier validates a bearer token and returns the actor it represents.
type Verifier interface {
	Verify(ctx context.Context, token string) (Actor, error)
}

// ErrUnauthenticated is returned for missing, expired or invalid tokens.
var ErrUnauthenticated = errors.New("unauthenticated")

type jwksVerifier struct {
	issuer   string
	jwksURL  string
	audience string
	// trusted are further audiences accepted besides audience (NewModuleVerifier): the platform's own OAuth clients.
	trusted []string
	client  *http.Client
	ttl     time.Duration

	mu      sync.RWMutex
	keys    map[string]any
	fetched time.Time
	// forced is the last refetch a signature failure triggered (at most one per refetchEvery).
	forced time.Time
}

// refetchEvery bounds the JWKS refetches a bad signature can trigger (a forged token must not hammer identity).
const refetchEvery = 30 * time.Second

var _ Verifier = (*jwksVerifier)(nil)

// NewJWKSVerifier verifies RS256/ES256 tokens issued by issuer against its JWKS (cached for 10 minutes,
// refreshed early when an unknown key id appears, which covers key rotation, or when a signature fails with the
// cached key: the issuer replaced the key under the same key id, as a restarted local identity with its ephemeral key
// does).
func NewJWKSVerifier(issuer, audience string, client *http.Client) Verifier {
	return newJWKSVerifier(issuer, audience, nil, client)
}

// TrustedAudiencesEnv lists (comma-separated) the OAuth clients whose access tokens every Go module accepts besides
// its own audience. Identity issues each token with the requesting client as its audience (a shopper's token is for
// gateway-bff, orders' service token for orders-service), so a module that accepted only its own name would refuse
// every real caller. Accepting a token says only who signed it and for which platform client; what the caller may do
// is still decided by its principal type, permissions and scopes, exactly as the Java modules decide.
const TrustedAudiencesEnv = "AUTH_TRUSTED_AUDIENCES"

// TrustedAudiences reads TrustedAudiencesEnv (blank entries dropped).
func TrustedAudiences() []string {
	var out []string
	for _, a := range strings.Split(os.Getenv(TrustedAudiencesEnv), ",") {
		if a = strings.TrimSpace(a); a != "" {
			out = append(out, a)
		}
	}
	return out
}

// NewModuleVerifier is the verifier of a module's own HTTP API: tokens for audience (the module's name) or for any
// client in AUTH_TRUSTED_AUDIENCES. With audience empty no audience is checked, as before.
func NewModuleVerifier(issuer, audience string, client *http.Client) Verifier {
	if audience == "" {
		return newJWKSVerifier(issuer, "", nil, client)
	}
	return newJWKSVerifier(issuer, audience, TrustedAudiences(), client)
}

func newJWKSVerifier(issuer, audience string, trusted []string, client *http.Client) Verifier {
	return &jwksVerifier{
		issuer:   strings.TrimSuffix(issuer, "/"),
		jwksURL:  strings.TrimSuffix(issuer, "/") + "/oauth2/jwks",
		audience: audience,
		trusted:  trusted,
		client:   client,
		ttl:      10 * time.Minute,
		keys:     map[string]any{},
	}
}

type claims struct {
	jwt.RegisteredClaims
	PrincipalType string   `json:"pt"`
	Org           string   `json:"org"`
	Roles         []string `json:"roles"`
	Perms         []string `json:"perms"`
	// Spring Authorization Server writes scope as a JSON array; the OAuth form is one space-separated string. Both are accepted.
	Scope jwt.ClaimStrings `json:"scope"`
}

func (v *jwksVerifier) Verify(ctx context.Context, raw string) (Actor, error) {
	var c claims
	opts := []jwt.ParserOption{jwt.WithIssuer(v.issuer), jwt.WithValidMethods([]string{"RS256", "ES256"}), jwt.WithLeeway(30 * time.Second)}
	if v.audience != "" && len(v.trusted) == 0 {
		opts = append(opts, jwt.WithAudience(v.audience))
	}
	keyFunc := func(t *jwt.Token) (any, error) {
		kid, _ := t.Header["kid"].(string)
		return v.key(ctx, kid)
	}
	_, err := jwt.ParseWithClaims(raw, &c, keyFunc, opts...)
	if err != nil && errors.Is(err, jwt.ErrTokenSignatureInvalid) && v.mayRefetch() {
		if rerr := v.refresh(ctx); rerr == nil {
			c = claims{}
			_, err = jwt.ParseWithClaims(raw, &c, keyFunc, opts...)
		}
	}
	if err != nil {
		if errors.Is(err, jwt.ErrTokenInvalidIssuer) {
			// The usual local cause of a signed-in app getting 401 on everything: it signed in at a different identity
			// address (localhost vs the LAN IP) than the issuer this service was started with.
			err = fmt.Errorf("token not issued by %s (check AUTH_ISSUER_URL / MOBILE_HOST): %w", v.issuer, err)
		}
		return Actor{}, fmt.Errorf("%w: %w", ErrUnauthenticated, err)
	}
	if v.audience != "" && len(v.trusted) > 0 && !v.audienceAllowed(c.Audience) {
		return Actor{}, fmt.Errorf("%w: token audience %v is neither %s nor a trusted client", ErrUnauthenticated, []string(c.Audience), v.audience)
	}
	perms := append([]string{}, c.Perms...)
	for _, sc := range c.Scope {
		perms = append(perms, strings.Fields(sc)...)
	}
	pt := c.PrincipalType
	if pt == "" {
		pt = "CUSTOMER"
	}
	return Actor{Subject: c.Subject, Type: strings.ToUpper(pt), OrgID: c.Org, Roles: c.Roles, Permissions: perms}, nil
}

func (v *jwksVerifier) audienceAllowed(aud jwt.ClaimStrings) bool {
	for _, a := range aud {
		if a == v.audience {
			return true
		}
		for _, t := range v.trusted {
			if a == t {
				return true
			}
		}
	}
	return false
}

// mayRefetch reports (and records) whether a signature failure may refetch the JWKS now.
func (v *jwksVerifier) mayRefetch() bool {
	v.mu.Lock()
	defer v.mu.Unlock()
	if time.Since(v.forced) < refetchEvery {
		return false
	}
	v.forced = time.Now()
	return true
}

func (v *jwksVerifier) key(ctx context.Context, kid string) (any, error) {
	v.mu.RLock()
	k, ok := v.keys[kid]
	fresh := time.Since(v.fetched) < v.ttl
	v.mu.RUnlock()
	if ok && fresh {
		return k, nil
	}
	if err := v.refresh(ctx); err != nil {
		return nil, err
	}
	v.mu.RLock()
	defer v.mu.RUnlock()
	if k, ok := v.keys[kid]; ok {
		return k, nil
	}
	return nil, fmt.Errorf("unknown key id %q", kid)
}

type jwk struct {
	Kid string `json:"kid"`
	Kty string `json:"kty"`
	N   string `json:"n"`
	E   string `json:"e"`
	Crv string `json:"crv"`
	X   string `json:"x"`
	Y   string `json:"y"`
}

func (v *jwksVerifier) refresh(ctx context.Context) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, v.jwksURL, nil)
	if err != nil {
		return fmt.Errorf("jwks request: %w", err)
	}
	resp, err := v.client.Do(req)
	if err != nil {
		return fmt.Errorf("jwks fetch: %w", err)
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("jwks fetch: status %d", resp.StatusCode)
	}
	var set struct {
		Keys []jwk `json:"keys"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&set); err != nil {
		return fmt.Errorf("jwks decode: %w", err)
	}
	keys := make(map[string]any, len(set.Keys))
	for _, k := range set.Keys {
		pub, err := k.publicKey()
		if err != nil {
			continue
		}
		keys[k.Kid] = pub
	}
	v.mu.Lock()
	v.keys, v.fetched = keys, time.Now()
	v.mu.Unlock()
	return nil
}

func (k jwk) publicKey() (any, error) {
	dec := base64.RawURLEncoding
	switch k.Kty {
	case "RSA":
		n, err := dec.DecodeString(k.N)
		if err != nil {
			return nil, fmt.Errorf("rsa n: %w", err)
		}
		e, err := dec.DecodeString(k.E)
		if err != nil {
			return nil, fmt.Errorf("rsa e: %w", err)
		}
		return &rsa.PublicKey{N: new(big.Int).SetBytes(n), E: int(new(big.Int).SetBytes(e).Int64())}, nil
	case "EC":
		if k.Crv != "P-256" {
			return nil, fmt.Errorf("unsupported curve %s", k.Crv)
		}
		x, err := dec.DecodeString(k.X)
		if err != nil {
			return nil, fmt.Errorf("ec x: %w", err)
		}
		y, err := dec.DecodeString(k.Y)
		if err != nil {
			return nil, fmt.Errorf("ec y: %w", err)
		}
		if len(x) > 32 || len(y) > 32 {
			return nil, errors.New("ec coordinates too long")
		}
		point := make([]byte, 65)
		point[0] = 4
		copy(point[33-len(x):33], x)
		copy(point[65-len(y):], y)
		pub, err := ecdsa.ParseUncompressedPublicKey(elliptic.P256(), point)
		if err != nil {
			return nil, fmt.Errorf("ec key: %w", err)
		}
		return pub, nil
	default:
		return nil, fmt.Errorf("unsupported key type %s", k.Kty)
	}
}
