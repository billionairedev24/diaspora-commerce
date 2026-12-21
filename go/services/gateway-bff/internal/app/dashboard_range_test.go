package app

import (
	"testing"
	"time"
)

func TestDashboardDays(t *testing.T) {
	loc := time.UTC
	now := time.Date(2026, 12, 20, 15, 0, 0, 0, loc)
	_, _, days, err := dashboardDays("2026-12-01", "2026-12-15", now, loc)
	if err != nil || days != 15 {
		t.Fatalf("a range inside the past is 15 days: %d %v", days, err)
	}
	if _, _, days, err := dashboardDays("2026-12-20", "2026-12-20", now, loc); err != nil || days != 1 {
		t.Fatalf("today alone is one day: %d %v", days, err)
	}
	for name, c := range map[string][2]string{
		"future end":       {"2026-12-01", "2026-12-21"},
		"start after end":  {"2026-12-10", "2026-12-01"},
		"not a date":       {"yesterday", "2026-12-01"},
		"longer than year": {"2025-01-01", "2026-12-20"},
	} {
		if _, _, _, err := dashboardDays(c[0], c[1], now, loc); err == nil {
			t.Errorf("%s was accepted", name)
		}
	}
}
