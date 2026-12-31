package app

import (
	"context"
	"errors"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/port"
)

type slowOffers struct {
	port.StorefrontOffersClient
	asked atomic.Int32
	down  atomic.Bool
}

func (s *slowOffers) BuyBox(_ context.Context, atin string) (port.OfferBuyBox, error) {
	s.asked.Add(1)
	time.Sleep(20 * time.Millisecond)
	if s.down.Load() {
		return port.OfferBuyBox{}, errors.New("down")
	}
	return port.OfferBuyBox{ATIN: atin}, nil
}

// Visitors arriving together cause one question, and the last answer outlives a failure for a while.
func TestPageOffersAsksOnceAndKeepsTheLastAnswer(t *testing.T) {
	up := &slowOffers{}
	s := SharePageOffers(up).(*pageOffers)
	now := time.Now()
	var mu sync.Mutex
	s.now = func() time.Time { mu.Lock(); defer mu.Unlock(); return now }
	var wg sync.WaitGroup
	for range 20 {
		wg.Go(func() {
			if bb, err := s.BuyBox(context.Background(), "ATAAAAAAAA"); err != nil || bb.ATIN != "ATAAAAAAAA" {
				t.Errorf("box %v %v", bb.ATIN, err)
			}
		})
	}
	wg.Wait()
	if n := up.asked.Load(); n != 1 {
		t.Fatalf("asked %d times", n)
	}
	up.down.Store(true)
	mu.Lock()
	now = now.Add(pageOffersFresh + time.Second)
	mu.Unlock()
	if bb, err := s.BuyBox(context.Background(), "ATAAAAAAAA"); err != nil || bb.ATIN != "ATAAAAAAAA" {
		t.Fatalf("the last answer should serve: %v %v", bb.ATIN, err)
	}
	mu.Lock()
	now = now.Add(pageOffersStale + time.Second)
	mu.Unlock()
	if _, err := s.BuyBox(context.Background(), "ATAAAAAAAA"); err == nil {
		t.Fatal("an old answer must not serve for ever")
	}
}
