package app

import (
	"context"
	"testing"
)

type countingStock struct{ calls int }

func (c *countingStock) Available(_ context.Context, skus []string) (map[string]int, error) {
	c.calls++
	return map[string]int{skus[0]: 7}, nil
}

func TestProductPagesShareAStockReadForAFewSeconds(t *testing.T) {
	next := &countingStock{}
	s := SharePageStock(next)
	for _, skus := range [][]string{{"A", "B"}, {"B", "A"}, {"A", "B"}} {
		got, err := s.Available(context.Background(), skus)
		if err != nil || got["A"] != 7 {
			t.Fatalf("%v %v", got, err)
		}
		got["A"] = 0 // a page's own copy
	}
	if next.calls != 1 {
		t.Fatalf("inventory asked %d times", next.calls)
	}
}
