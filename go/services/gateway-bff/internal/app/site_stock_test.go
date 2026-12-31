package app

import (
	"context"
	"io"
	"log/slog"
	"strings"
	"sync"
	"testing"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/domain"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/port"
)

type countedStock struct {
	mu    sync.Mutex
	asked [][]string
}

func (c *countedStock) Available(_ context.Context, skus []string) (map[string]int, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.asked = append(c.asked, skus)
	return map[string]int{}, nil
}

// rowCatalog knows every product whose ATIN starts with ATA.
type rowCatalog struct{ port.CatalogClient }

func (rowCatalog) Product(_ context.Context, atin string) (port.CatalogProduct, error) {
	if !strings.HasPrefix(atin, "ATA") {
		return port.CatalogProduct{}, port.ErrNotFound
	}
	return port.CatalogProduct{ATIN: atin, Title: atin, Variants: []port.CatalogVariant{{ATIN: atin, TaxStatus: "READY", PriceMinor: 100}}}, nil
}

func (rowCatalog) Variant(_ context.Context, _ string) (port.CatalogVariantView, error) {
	return port.CatalogVariantView{}, port.ErrNotFound
}

// A row of products asks inventory once for all of them, and not at all when none of them exists.
func TestProductRowAsksStockOnce(t *testing.T) {
	stock := &countedStock{}
	s := &siteServiceImpl{d: SiteDeps{Catalog: rowCatalog{}, Inventory: stock, Estimator: domain.NewEstimator(domain.DeliveryPolicy{}),
		Log: slog.New(slog.NewTextHandler(io.Discard, nil))}}
	if got := s.byATIN(context.Background(), []string{"ATBBBBBBBB"}, 3); len(got) != 0 || len(stock.asked) != 0 {
		t.Fatalf("cards %d, stock questions %d", len(got), len(stock.asked))
	}
	got := s.byATIN(context.Background(), []string{"ATAAAAAAA1", "ATBBBBBBBB", "ATAAAAAAA2", "ATAAAAAAA3"}, 4)
	if len(got) != 3 || len(stock.asked) != 1 || len(stock.asked[0]) != 3 {
		t.Fatalf("cards %d, stock questions %v", len(got), stock.asked)
	}
}
