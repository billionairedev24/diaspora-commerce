package app_test

import (
	"context"
	"testing"

	"github.com/billionairedev24/diaspora-commerce/go/pkg/auth"
	"github.com/billionairedev24/diaspora-commerce/go/services/media/internal/adapter/inspect"
	"github.com/billionairedev24/diaspora-commerce/go/services/media/internal/app"
	"github.com/billionairedev24/diaspora-commerce/go/services/media/internal/domain"
	"github.com/billionairedev24/diaspora-commerce/go/services/media/internal/port"
)

// Staff who list products as AfroTransact Retail (catalog:retail; staff console › Inventory › New product) upload
// product photos as AfroTransact Retail, so catalog accepts them on the product AfroTransact Retail owns. Other staff
// and sellers keep their own owner.
func TestStaffWithCatalogRetailUploadAsAfroTransactRetail(t *testing.T) {
	st := &memStore{objects: map[string][]byte{}}
	stores := map[domain.Purpose]port.ObjectStore{}
	for _, p := range domain.Purposes() {
		stores[p] = st
	}
	repo := &memRepo{assets: map[string]domain.Asset{}}
	svc := app.NewMediaService(stores, repo, inspect.New(40_000_000), domain.LinkPolicy{}, app.WithRetailOrg("org_afrotransact_retail"))
	ctx := context.Background()
	cases := []struct {
		name  string
		actor auth.Actor
		want  string
	}{
		{"staff with catalog:retail", auth.Actor{Subject: "s1", Type: "STAFF", Permissions: []string{"catalog:retail", "media:upload"}}, "org_afrotransact_retail"},
		{"staff without it", auth.Actor{Subject: "s2", Type: "STAFF", Permissions: []string{"media:upload"}}, "user:s2"},
		{"seller member", auth.Actor{Subject: "u1", Type: "SELLER_MEMBER", OrgID: "org_lagos", Permissions: []string{"catalog:retail"}}, "org_lagos"},
	}
	for _, c := range cases {
		a, _, err := svc.RequestUpload(ctx, c.actor, domain.PurposeProductImage, "jar.jpg", "image/jpeg", 2048)
		if err != nil {
			t.Fatalf("%s: %v", c.name, err)
		}
		if a.OwnerOrg != c.want {
			t.Errorf("%s: owner = %q, want %q", c.name, a.OwnerOrg, c.want)
		}
	}
}
