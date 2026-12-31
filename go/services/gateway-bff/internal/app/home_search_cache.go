package app

import (
	"context"
	"encoding/json"
	"fmt"
	"slices"
	"time"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/port"
)

// The home page's rails and tiles ask search the same machine-made questions on every visit, and the answer does not
// depend on who is looking (no shopper or place is part of the query). Sharing it for a short while keeps a busy home page
// from multiplying into search calls.
const (
	sharedSearchFresh   = 30 * time.Second
	sharedSearchStale   = 2 * time.Minute // served when search cannot be asked
	sharedSearchTimeout = 3 * time.Second
)

type sharedSearch struct {
	port.SearchClient
	cache *ttlCache[port.SearchResult]
	now   func() time.Time
}

// ShareHomeSearches caches the home page's untracked, ad-free searches. A shopper's own search is never cached.
func ShareHomeSearches(next port.SearchClient) port.SearchClient {
	return &sharedSearch{SearchClient: next, cache: newTTLCache[port.SearchResult](sharedSearchFresh, sharedSearchStale), now: time.Now}
}

// direct asks search itself, for what must not be shared.
func (s *sharedSearch) direct(ctx context.Context, p port.SearchParams) (port.SearchResult, error) {
	res, err := s.SearchClient.Search(ctx, p)
	if err != nil {
		return res, fmt.Errorf("search: %w", err)
	}
	return res, nil
}

func (s *sharedSearch) Search(ctx context.Context, p port.SearchParams) (port.SearchResult, error) {
	if !p.NoTrack || p.Ads {
		return s.direct(ctx, p)
	}
	key, err := json.Marshal(p)
	if err != nil {
		return s.direct(ctx, p)
	}
	res, _, err := s.cache.get(string(key), s.now(), func() (port.SearchResult, error) {
		// Others wait for this answer, so it does not end because the first visitor left.
		shared, cancel := context.WithTimeout(context.WithoutCancel(ctx), sharedSearchTimeout)
		defer cancel()
		return s.SearchClient.Search(shared, p)
	})
	res.Hits = slices.Clone(res.Hits) // each page filters its own copy
	return res, err
}
