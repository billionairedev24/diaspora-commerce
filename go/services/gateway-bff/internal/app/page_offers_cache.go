package app

import (
	"context"
	"encoding/json"
	"fmt"
	"slices"
	"strings"
	"time"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/port"
)

// Browsing pages share an offers answer: when it goes out of date one visitor asks again while the others wait for that
// answer, instead of all asking at once, and the last answer keeps serving for a moment if offers cannot. The cart and
// checkout do not use this.
const (
	pageOffersFresh   = 5 * time.Second
	pageOffersStale   = time.Minute
	pageOffersTimeout = 3 * time.Second
)

type pageOffers struct {
	port.StorefrontOffersClient
	// Kept encoded, so every reader gets its own copy.
	cache *ttlCache[[]byte]
	now   func() time.Time
}

// SharePageOffers caches buy box reads for browsing pages only. Never give it to the cart or checkout.
func SharePageOffers(next port.StorefrontOffersClient) port.StorefrontOffersClient {
	return &pageOffers{StorefrontOffersClient: next, cache: newTTLCache[[]byte](pageOffersFresh, pageOffersStale), now: time.Now}
}

func (s *pageOffers) BuyBox(ctx context.Context, variantATIN string) (port.OfferBuyBox, error) {
	return shared(ctx, s, "box:"+variantATIN, func(c context.Context) (port.OfferBuyBox, error) {
		return s.StorefrontOffersClient.BuyBox(c, variantATIN)
	})
}

func (s *pageOffers) ProductSummaries(ctx context.Context, productATINs []string) (map[string]port.OfferBuyBox, error) {
	sorted := slices.Compact(slices.Sorted(slices.Values(productATINs)))
	return shared(ctx, s, "products:"+strings.Join(sorted, ","), func(c context.Context) (map[string]port.OfferBuyBox, error) {
		return s.StorefrontOffersClient.ProductSummaries(c, sorted)
	})
}

func shared[T any](ctx context.Context, s *pageOffers, key string, load func(context.Context) (T, error)) (T, error) {
	var out T
	raw, _, err := s.cache.get(key, s.now(), func() ([]byte, error) {
		// Others wait for this answer, so it does not end because the first visitor left.
		c, cancel := context.WithTimeout(context.WithoutCancel(ctx), pageOffersTimeout)
		defer cancel()
		v, err := load(c)
		if err != nil {
			return nil, err
		}
		b, err := json.Marshal(v)
		if err != nil {
			return nil, fmt.Errorf("keep offers answer: %w", err)
		}
		return b, nil
	})
	if err != nil {
		return out, err
	}
	if err := json.Unmarshal(raw, &out); err != nil {
		return out, fmt.Errorf("read offers answer: %w", err)
	}
	return out, nil
}
