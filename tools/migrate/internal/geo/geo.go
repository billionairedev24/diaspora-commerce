// Package geo asks v2's geo service whether an address exists: POST /v1/addresses/validate, the same check the
// storefront runs at checkout. geo asks Google and answers with Google's standard form of the address and its
// coordinates; when it could not ask Google it still answers VALID, but without coordinates.
package geo

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

// DefaultTimeout is how long one check may take when the caller brings no client of its own.
const DefaultTimeout = 20 * time.Second

// Address is what geo checks, in geo's field names. Empty line2 and state are sent as "".
type Address struct {
	Line1      string `json:"line1"`
	Line2      string `json:"line2"`
	City       string `json:"city"`
	State      string `json:"state"`
	PostalCode string `json:"postalCode"`
	Country    string `json:"country"`
}

// Standardized is Google's form of the address. Lat and Lon are 0 when geo did not get them (no address is at 0,0).
type Standardized struct {
	Line1      string  `json:"line1"`
	Line2      string  `json:"line2"`
	City       string  `json:"city"`
	State      string  `json:"state"`
	PostalCode string  `json:"postalCode"`
	Country    string  `json:"country"`
	Lat        float64 `json:"lat"`
	Lon        float64 `json:"lon"`
}

// Result is geo's answer: Status is VALID, NOT_FOUND or another word geo uses; Standardized is nil when geo sent none.
type Result struct {
	Status       string        `json:"status"`
	Standardized *Standardized `json:"standardized"`
	Messages     []string      `json:"messages"`
}

// Checker validates one address. An error means the address could not be checked (geo down, slow, or answering an
// HTTP error), never that it does not exist.
type Checker interface {
	Validate(ctx context.Context, a Address) (Result, error)
}

type checkerImpl struct {
	endpoint string
	client   *http.Client
}

var _ Checker = (*checkerImpl)(nil)

// New is a Checker for the geo service at baseURL (http://geo:8080, with or without a trailing slash). A nil client
// is one with DefaultTimeout.
func New(baseURL string, client *http.Client) Checker {
	if client == nil {
		client = &http.Client{Timeout: DefaultTimeout}
	}
	return &checkerImpl{endpoint: strings.TrimRight(baseURL, "/") + "/v1/addresses/validate", client: client}
}

func (c *checkerImpl) Validate(ctx context.Context, a Address) (Result, error) {
	body, err := json.Marshal(a)
	if err != nil {
		return Result{}, fmt.Errorf("encode address: %w", err)
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.endpoint, bytes.NewReader(body))
	if err != nil {
		return Result{}, fmt.Errorf("geo request: %w", err)
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "application/json")
	res, err := c.client.Do(req)
	if err != nil {
		// The reason alone (connection refused, timeout), not the method and URL around it: it is shown per address.
		var ue *url.Error
		if errors.As(err, &ue) {
			return Result{}, fmt.Errorf("%w", ue.Err)
		}
		return Result{}, fmt.Errorf("%w", err)
	}
	defer func() { _ = res.Body.Close() }()
	raw, err := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if err != nil {
		return Result{}, fmt.Errorf("read answer: %w", err)
	}
	if res.StatusCode < 200 || res.StatusCode > 299 {
		return Result{}, fmt.Errorf("HTTP %d %s", res.StatusCode, http.StatusText(res.StatusCode))
	}
	var out Result
	if err := json.Unmarshal(raw, &out); err != nil {
		return Result{}, fmt.Errorf("answer is not JSON: %w", err)
	}
	return out, nil
}
