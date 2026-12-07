package app

import (
	"context"
	"errors"
	"net/http"
	"testing"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/domain"
)

// The Referral program page shows the referrals table beside the program's settings, which share the open-record address:
// the settings row's id ("referral") is not a referral, and must read as not found, never as an upstream "Invalid UUID".
func TestReferralGetNotFoundForAnIdThatIsNotAUUID(t *testing.T) {
	_, err := referralsResource().get(context.Background(), staffCtx{}, "referral")
	var p *domain.Problem
	if !errors.As(err, &p) || p.Status != http.StatusNotFound {
		t.Fatalf("err = %v, want a 404 problem", err)
	}
}
