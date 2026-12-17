package httpapi_test

import (
	"context"
	"net/http"
	"testing"

	"github.com/billionairedev24/diaspora-commerce/go/pkg/tenanttest"
	"github.com/billionairedev24/diaspora-commerce/go/services/geo"
	"github.com/billionairedev24/diaspora-commerce/go/services/geo/internal/adapter/httpapi"
	"github.com/billionairedev24/diaspora-commerce/go/services/geo/internal/app"
	"github.com/billionairedev24/diaspora-commerce/go/services/geo/internal/domain"
)

type zoneBook struct {
	app.ZoneService
	zones   []domain.Zone
	saved   int
	deleted []string
}

func (z *zoneBook) Delete(_ context.Context, id string) error {
	z.deleted = append(z.deleted, id)
	for _, x := range z.zones {
		if x.ID == id {
			return nil
		}
	}
	return app.ErrNotFound
}

func (z *zoneBook) List(_ context.Context, t domain.ZoneType, owner string) ([]domain.Zone, error) {
	var out []domain.Zone
	for _, x := range z.zones {
		if (t == "" || x.Type == t) && (owner == "" || x.OwnerID == owner) {
			out = append(out, x)
		}
	}
	return out, nil
}

func (z *zoneBook) Save(_ context.Context, in domain.Zone) (domain.Zone, error) {
	z.saved++
	return in, nil
}

// TestZoneListHidesDraftZonesFromEveryoneWithoutZoneWrite: GET /v1/zones is open to any signed-in person, so zones a
// provider or the platform has not switched on (a draft service area, a planned catchment) are staff-only data.
func TestZoneListHidesDraftZonesFromEveryoneWithoutZoneWrite(t *testing.T) {
	w := tenanttest.NewWorld(tenanttest.StaffPerms(httpapi.ZonesWrite))
	book := &zoneBook{zones: []domain.Zone{
		{ID: "z-live", Type: domain.ZoneServiceArea, OwnerID: w.OrgB, Name: "Live area", RadiusMiles: 10, Active: true},
		{ID: "z-draft", Type: domain.ZoneServiceArea, OwnerID: w.OrgB, Name: "SECRET draft area", RadiusMiles: 10},
	}}
	mux := http.NewServeMux()
	httpapi.New(nil, nil, book, nil).Register(mux, w.Auth(true), w.Auth(false))

	for _, p := range []tenanttest.Principal{w.SellerA, w.CustomerA} {
		res := tenanttest.Do(mux, p, tenanttest.Get("/v1/zones?ownerId="+w.OrgB))
		tenanttest.All(tenanttest.Allowed(), tenanttest.Contains("Live area"), tenanttest.Leaks("SECRET draft area", "z-draft"))(t, res)
	}
	tenanttest.Run(t, mux, []tenanttest.Case{
		{Name: "anonymous cannot list zones", As: w.Anonymous, Req: tenanttest.Get("/v1/zones"), Expect: tenanttest.Status(http.StatusUnauthorized)},
		{Name: "staff sees drafts", As: w.Staff, Req: tenanttest.Get("/v1/zones"), Expect: tenanttest.Contains("SECRET draft area")},
	})
	tenanttest.CrossTenant(t, mux, []tenanttest.Principal{w.SellerA, w.SellerB, w.CustomerA, w.Anonymous}, []tenanttest.Request{
		tenanttest.Send(http.MethodPost, "/v1/zones", `{"type":"SERVICE_AREA","ownerId":"`+w.OrgB+`","name":"x","radiusMiles":5}`),
	})
	if book.saved != 0 {
		t.Fatal("a non-staff caller saved a zone")
	}
}

func TestPublicReachAreasExcludesInactiveZones(t *testing.T) {
	w := tenanttest.NewWorld(tenanttest.StaffPerms(httpapi.ZonesWrite))
	book := &zoneBook{zones: []domain.Zone{
		{ID: "z-austin", Type: domain.ZoneDelivery, OwnerID: "reach:city", Name: "Austin, TX", RadiusMiles: 50, Active: true},
		{ID: "z-inactive", Type: domain.ZoneDelivery, OwnerID: "reach:city", Name: "Draft City, TX", RadiusMiles: 30, Active: false},
		{ID: "z-state", Type: domain.ZoneServiceArea, OwnerID: httpapi.StateReachOwner, Name: "US:TX", RadiusMiles: 25, Active: true},
		{ID: "z-provider", Type: domain.ZoneServiceArea, OwnerID: w.OrgB, Name: "SECRET Provider Zone", RadiusMiles: 15, Active: true},
	}}
	mux := http.NewServeMux()
	httpapi.New(nil, nil, book, nil).Register(mux, w.Auth(true), w.Auth(false))

	res := tenanttest.Do(mux, w.Anonymous, tenanttest.Get("/v1/reach/areas"))
	tenanttest.All(tenanttest.Allowed(), tenanttest.Contains("Austin, TX"), tenanttest.Contains(`"kind":"STATE"`),
		tenanttest.Leaks("Draft City", "SECRET Provider Zone"))(t, res)
}

func TestZoneDeleteRequiresZonesWrite(t *testing.T) {
	w := tenanttest.NewWorld(tenanttest.StaffPerms(httpapi.ZonesWrite))
	book := &zoneBook{zones: []domain.Zone{
		{ID: "z-del", Type: domain.ZoneDelivery, OwnerID: w.OrgB, Name: "Old NY", RadiusMiles: 10, Active: true},
	}}
	mux := http.NewServeMux()
	httpapi.New(nil, nil, book, nil).Register(mux, w.Auth(true), w.Auth(false))

	tenanttest.CrossTenant(t, mux, []tenanttest.Principal{w.SellerA, w.SellerB, w.CustomerA, w.Anonymous}, []tenanttest.Request{
		tenanttest.Send(http.MethodDelete, "/v1/zones/z-del", ""),
	})
	if len(book.deleted) != 0 {
		t.Fatal("a non-staff caller deleted a zone")
	}
	tenanttest.Run(t, mux, []tenanttest.Case{
		{Name: "staff deletes zone", As: w.Staff, Req: tenanttest.Send(http.MethodDelete, "/v1/zones/z-del", ""), Expect: tenanttest.Status(http.StatusNoContent)},
		{Name: "missing zone returns 404", As: w.Staff, Req: tenanttest.Send(http.MethodDelete, "/v1/zones/missing", ""), Expect: tenanttest.Status(http.StatusNotFound)},
	})
}

func TestRouteMatrix(t *testing.T) {
	m, err := geo.Files.ReadFile("tenant_isolation_matrix.txt")
	if err != nil {
		t.Fatal(err)
	}
	tenanttest.CheckRoutes(t, tenanttest.PatternsFromSource(t, "."), string(m), ".")
}
