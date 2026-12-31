package app

import (
	"context"
	"fmt"
	"net/url"
	"strconv"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/domain"
)

// ledgerReportKey is the export "resource" of the finance report (the table is the journal; the statement and its charts are computed
// by the ledger, not guessed from the rows).
const ledgerReportKey = "ledger"

// ledgerReportColumns are the journal lines of the period: one row per ledger line, with the store, order and Stripe object by name.
var ledgerReportColumns = []domain.ExportColumn{
	{Key: "occurredAt", Label: "Date", Kind: "datetime"},
	{Key: "type", Label: "What happened", Kind: "text"},
	{Key: "seller", Label: "Store", Kind: "text"},
	{Key: "orderNumber", Label: "Order", Kind: "mono"},
	{Key: "stripeRef", Label: "Stripe id", Kind: "mono"},
	{Key: "account", Label: "Account", Kind: "text"},
	{Key: "accountCode", Label: "Code", Kind: "mono"},
	{Key: "debit", Label: "Debit", Kind: "money"},
	{Key: "credit", Label: "Credit", Kind: "money"},
}

func anyNum(v any) float64 {
	switch x := v.(type) {
	case int64:
		return float64(x)
	case int:
		return float64(x)
	case float64:
		return x
	}
	return 0
}

func unitsOf(minor any) float64 { return anyNum(minor) / 100 }

// ledgerReport builds the finance report for the days chosen: key figures and charts of the statement (what customers paid, where it
// went), then every journal line. Needs payments:read and View on Payouts & ledger, like the screen.
func (s *staffExportsImpl) ledgerReport(ctx context.Context, c *domain.Caller, req ExportRequest, errs map[string]string) (domain.ExportJob, bool, error) {
	if len(errs) > 0 {
		return domain.ExportJob{}, false, domain.ValidationProblem(errs)
	}
	led := &staffLedgerImpl{r: s.r}
	sc, err := led.need(ctx, c)
	if err != nil {
		return domain.ExportJob{}, false, err
	}
	if err := s.e.ready(); err != nil {
		return domain.ExportJob{}, false, err
	}
	sum, err := led.summary(ctx, sc, req.From, req.To)
	if err != nil {
		return domain.ExportJob{}, false, err
	}
	from, to := fmt.Sprint(sum["from"]), fmt.Sprint(sum["to"])
	q := func(page int) url.Values {
		return url.Values{"from": {from}, "to": {to}, "page": {strconv.Itoa(page)}, "size": {strconv.Itoa(taxMaxPage)}}
	}
	first, err := led.lines(ctx, sc, q(0))
	if err != nil {
		return domain.ExportJob{}, false, err
	}
	total, _ := first["total"].(int64)
	summary, scope := ledgerReportSummary(sum, from, to)
	return s.e.start(ctx, sc.me.ID, "", sc.bearer, req.Format, exportPlan{key: ledgerReportKey, title: "Ledger report", small: total <= int64(domain.ExportSyncRows),
		meta: domain.ExportMeta{Title: "Ledger report " + from + " to " + to, Columns: ledgerReportColumns, Scope: scope, Summary: summary, SumColumns: []string{"debit", "credit"}},
		rows: func(ctx context.Context, emit func([]any) error) error {
			out, page, n := first, 0, 0
			for {
				items, _ := out["items"].([]any)
				for _, it := range items {
					l, _ := it.(jobj)
					if err := emit([]any{jstr(l, "occurredAt"), jstr(l, "type"), jstr(l, "seller"), jstr(l, "orderNumber"), jstr(l, "stripeRef"), jstr(l, "account"),
						jstr(l, "accountCode"), unitsOf(l["debitMinor"]), unitsOf(l["creditMinor"])}); err != nil {
						return err
					}
					n++
				}
				page++
				if len(items) == 0 || int64(n) >= total || n >= domain.ExportMaxRows {
					return nil
				}
				var err error
				if out, err = led.lines(ctx, sc, q(page)); err != nil {
					return err
				}
			}
		}})
}

// ledgerReportSummary turns the ledger statement into the key figures and charts of the report. Charts with nothing to draw are left out.
func ledgerReportSummary(sum jobj, from, to string) (*domain.ExportSummary, string) {
	col, _ := sum["collected"].(jobj)
	alloc, _ := col["allocation"].([]any)
	groups := map[string]float64{}
	var bars []domain.ExportPoint
	var delivery float64
	for _, it := range alloc {
		a, _ := it.(jobj)
		v := unitsOf(a["amountMinor"])
		g := jstr(a, "group")
		groups[g] += v
		if g == "delivery" {
			delivery += v
		}
		bars = append(bars, domain.ExportPoint{Label: jstr(a, "label"), Value: v})
	}
	earned := []domain.ExportPoint{}
	for _, it := range asList(sum["bySource"]) {
		o, _ := it.(jobj)
		earned = append(earned, domain.ExportPoint{Label: jstr(o, "label"), Value: unitsOf(o["netMinor"])})
	}
	costs := []domain.ExportPoint{}
	for _, it := range asList(sum["costs"]) {
		o, _ := it.(jobj)
		costs = append(costs, domain.ExportPoint{Label: jstr(o, "title"), Value: unitsOf(o["netMinor"])})
	}
	s := &domain.ExportSummary{Totals: []domain.ExportTotal{
		{Label: "Customers paid", Value: unitsOf(col["grossMinor"]), Kind: "money"},
		{Label: "Received in Stripe, after fees", Value: unitsOf(col["receivedMinor"]), Kind: "money"},
		{Label: "Stripe fees", Value: unitsOf(col["feesMinor"]), Kind: "money"},
		{Label: "Earned by AfroTransact", Value: groups["earned"], Kind: "money"},
		{Label: "Delivery, shipping and handling", Value: delivery, Kind: "money"},
		{Label: "Owed onward (not ours)", Value: groups["others"], Kind: "money"},
	}}
	add := func(title, cat string, t string, pts []domain.ExportPoint) {
		if len(pts) > 0 {
			s.Charts = append(s.Charts, domain.ExportChart{Title: title, Type: t, CategoryLabel: cat, ValueLabel: "Amount", ValueKind: "money", Points: pts})
		}
	}
	var split []domain.ExportPoint
	for _, g := range []struct{ key, label string }{{"earned", "Earned by AfroTransact"}, {"delivery", "Delivery, shipping and handling"}, {"others", "Owed onward"}, {"fees", "Stripe fees taken from sellers and Retail"}} {
		if groups[g.key] > 0 {
			split = append(split, domain.ExportPoint{Label: g.label, Value: groups[g.key]})
		}
	}
	add("Where customers' money went", "Group", domain.ChartPie, split)
	add("Every part of what customers paid", "Part", domain.ChartBar, bars)
	add("Earned by source", "Source", domain.ChartBar, earned)
	add("What it cost us", "Cost", domain.ChartBar, costs)
	check := "the two sides add up exactly"
	if d := int64(anyNum(col["differenceMinor"])); d != 0 {
		check = fmt.Sprintf("the two sides differ by %.2f; do not rely on these figures", float64(d)/100)
	}
	return s, fmt.Sprintf("%s to %s · %s: %s · %s", from, to, jstr(col, "currency"), check, "every ledger line of the period")
}

func asList(v any) []any {
	l, _ := v.([]any)
	return l
}
