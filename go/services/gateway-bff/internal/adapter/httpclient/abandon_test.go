package httpclient

import (
	"testing"
	"time"
)

// A call the caller gave up on neither counts against the upstream nor leaves the half-open probe taken.
func TestAbandonCountsNeitherWay(t *testing.T) {
	now := time.Now()
	b := NewBreaker(2, time.Second, func() time.Time { return now }, nil)
	for range 5 {
		b.Abandon()
	}
	if b.State() != StateClosed {
		t.Fatalf("state = %v", b.State())
	}
	b.Failure()
	b.Failure()
	now = now.Add(2 * time.Second)
	if !b.Allow() {
		t.Fatal("a probe is allowed after the cooldown")
	}
	b.Abandon()
	if !b.Allow() {
		t.Fatal("an abandoned probe must free the slot")
	}
}
