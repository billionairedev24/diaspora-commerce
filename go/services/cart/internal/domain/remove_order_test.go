package domain

import (
	"testing"
	"time"
)

func TestRemoveOrderLeavesWhatWasAddedSince(t *testing.T) {
	ordered := time.Date(2026, 12, 30, 12, 0, 0, 0, time.UTC)
	line := func(qty int, added time.Time) Line {
		l := Line{Quantity: qty, AddedAt: added}
		l.VariantATIN = "ATV0000001"
		return l
	}
	bought := []OrderedLine{{VariantATIN: "ATV0000001", Quantity: 2}}
	for name, tc := range map[string]struct {
		have Line
		want int
	}{
		"the ordered line goes":              {line(2, ordered.Add(-time.Minute)), 0},
		"units added to the line since stay": {line(3, ordered.Add(-time.Minute)), 1},
		"a line added again after the order": {line(2, ordered.Add(time.Second)), 2},
	} {
		c := Cart{Lines: []Line{tc.have}}
		c.RemoveOrder("o1", ordered, bought)
		c.RemoveOrder("o1", ordered, bought) // a retry changes nothing
		got := 0
		if len(c.Lines) == 1 {
			got = c.Lines[0].Quantity
		}
		if got != tc.want {
			t.Fatalf("%s: quantity = %d, want %d", name, got, tc.want)
		}
	}
}
