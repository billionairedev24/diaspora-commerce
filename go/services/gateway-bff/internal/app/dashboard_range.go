package app

import (
	"fmt"
	"strings"
	"time"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/domain"
)

// maxDashboardSpanDays is the longest custom range a dashboard answers (a year, leap day included).
const maxDashboardSpanDays = 366

// dashboardDays reads a custom range ("2026-12-01" to "2026-12-15", both ends included) in the given location. The end may be today
// but not later; the start may not come after the end; the range may not be longer than a year. It returns the first and last day (midnight
// in loc) and how many days the range holds.
func dashboardDays(from, to string, now time.Time, loc *time.Location) (first, last time.Time, days int, err error) {
	problems := map[string]string{}
	parse := func(field, v string) time.Time {
		t, perr := time.ParseInLocation(time.DateOnly, strings.TrimSpace(v), loc)
		if perr != nil {
			problems[field] = "Use a date like 2026-12-01"
		}
		return t
	}
	first, last = parse("from", from), parse("to", to)
	if len(problems) > 0 {
		return first, last, 0, domain.ValidationProblem(problems)
	}
	today := time.Date(now.In(loc).Year(), now.In(loc).Month(), now.In(loc).Day(), 0, 0, 0, 0, loc)
	switch {
	case last.After(today):
		problems["to"] = "The end of the range can't be in the future"
	case first.After(last):
		problems["from"] = "The start of the range must not come after its end"
	}
	days = int(last.Sub(first).Hours()/24+0.5) + 1
	if len(problems) == 0 && days > maxDashboardSpanDays {
		problems["from"] = fmt.Sprintf("Choose a range of at most %d days", maxDashboardSpanDays)
	}
	if len(problems) > 0 {
		return first, last, days, domain.ValidationProblem(problems)
	}
	return first, last, days, nil
}
