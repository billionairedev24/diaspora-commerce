package app

import (
	"context"
	"testing"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/port"
)

type countingSearch struct {
	port.SearchClient
	calls int
}

func (c *countingSearch) Search(context.Context, port.SearchParams) (port.SearchResult, error) {
	c.calls++
	return port.SearchResult{Hits: []port.SearchHit{{}}}, nil
}

func TestHomeSearchesAreSharedAndShoppersSearchesAreNot(t *testing.T) {
	next := &countingSearch{}
	s := ShareHomeSearches(next)
	rail := port.SearchParams{Market: "us", Department: "grocery", NoTrack: true, Size: 12}
	for range 5 {
		if _, err := s.Search(context.Background(), rail); err != nil {
			t.Fatal(err)
		}
	}
	if next.calls != 1 {
		t.Fatalf("a rail asked five times reached search %d times", next.calls)
	}
	typed := port.SearchParams{Market: "us", Q: "rice"}
	for range 3 {
		_, _ = s.Search(context.Background(), typed)
	}
	if next.calls != 4 {
		t.Fatalf("a shopper's own search must reach search every time, calls = %d", next.calls)
	}
}
