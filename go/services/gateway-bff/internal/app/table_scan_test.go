package app

import (
	"context"
	"strconv"
	"testing"
)

// Tables whose service cannot search are read up to a limit, and say when there was more.
func TestScanResourceStopsAtTheLimitAndSaysSo(t *testing.T) {
	r := &staffResource{
		idOf: func(o jobj) string { return jstr(o, "id") },
		list: func(_ context.Context, _ staffCtx, q staffQuery) (staffList, error) {
			start, _ := strconv.Atoi(q.Cursor)
			page := staffList{}
			for i := start; i < start+100 && i < 250; i++ {
				page.items = append(page.items, jobj{"id": strconv.Itoa(i)})
			}
			if start+100 < 250 {
				next := strconv.Itoa(start + 100)
				page.next = &next
			}
			return page, nil
		},
	}
	for limit, want := range map[int]struct {
		rows    int
		partial bool
	}{120: {120, true}, 250: {250, false}, 1000: {250, false}} {
		rows, partial, err := scanResource(context.Background(), staffCtx{}, r, "", limit)
		if err != nil || len(rows) != want.rows || partial != want.partial {
			t.Errorf("limit %d = %d rows, partial %v, %v", limit, len(rows), partial, err)
		}
	}
}
