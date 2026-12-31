package app

import (
	"context"
	"maps"
	"slices"
	"strings"
	"time"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/port"
)

// The home and product pages only show stock: the cart and checkout ask inventory themselves, and checkout reserves. So a busy page
// may share an answer a few seconds old instead of asking once per view, and keep showing the last one for a moment if
// inventory cannot answer.
const (
	pageStockFresh   = 5 * time.Second
	pageStockStale   = time.Minute
	pageStockTimeout = 3 * time.Second
)

type pageStock struct {
	next  port.InventoryClient
	cache *ttlCache[map[string]int]
	now   func() time.Time
}

// SharePageStock caches stock reads for browsing pages only. Never give it to the cart or checkout.
func SharePageStock(next port.InventoryClient) port.InventoryClient {
	return &pageStock{next: next, cache: newTTLCache[map[string]int](pageStockFresh, pageStockStale), now: time.Now}
}

func (s *pageStock) Available(ctx context.Context, skus []string) (map[string]int, error) {
	sorted := slices.Sorted(slices.Values(skus))
	v, _, err := s.cache.get(strings.Join(sorted, ","), s.now(), func() (map[string]int, error) {
		// Others wait for this answer, so it does not end because the first visitor left.
		shared, cancel := context.WithTimeout(context.WithoutCancel(ctx), pageStockTimeout)
		defer cancel()
		return s.next.Available(shared, sorted)
	})
	return maps.Clone(v), err
}
