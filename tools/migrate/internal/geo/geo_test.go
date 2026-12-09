package geo

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestValidateSendsTheAddressAndReadsTheAnswer(t *testing.T) {
	var got Address
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost || r.URL.Path != "/v1/addresses/validate" || r.Header.Get("Content-Type") != "application/json" {
			t.Errorf("%s %s %s", r.Method, r.URL.Path, r.Header.Get("Content-Type"))
		}
		_ = json.NewDecoder(r.Body).Decode(&got)
		_, _ = w.Write([]byte(`{"status":"VALID","standardized":{"line1":"12 Main St","city":"Dallas","state":"TX",` +
			`"postalCode":"75201-1234","country":"US","lat":32.78,"lon":-96.8},"messages":[]}`))
	}))
	defer srv.Close()

	res, err := New(srv.URL+"/", nil).Validate(context.Background(),
		Address{Line1: "12 main street", City: "dallas", State: "TX", PostalCode: "75201", Country: "US"})
	if err != nil {
		t.Fatal(err)
	}
	if got.Line1 != "12 main street" || got.Line2 != "" || got.PostalCode != "75201" {
		t.Errorf("sent %+v", got)
	}
	if res.Status != "VALID" || res.Standardized == nil || res.Standardized.PostalCode != "75201-1234" || res.Standardized.Lat != 32.78 {
		t.Errorf("answer %+v", res)
	}
}

func TestValidateErrors(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Query().Get("bad") == "json" {
			_, _ = w.Write([]byte("not json"))
			return
		}
		http.Error(w, "boom", http.StatusBadGateway)
	}))
	base := srv.URL
	c := New(base, nil)
	if _, err := c.Validate(context.Background(), Address{}); err == nil || err.Error() != "HTTP 502 Bad Gateway" {
		t.Errorf("HTTP error: %v", err)
	}
	if _, err := New(base+"/?bad=json", nil).Validate(context.Background(), Address{}); err == nil {
		t.Error("an answer that is not JSON is not an error")
	}
	srv.Close()
	_, err := c.Validate(context.Background(), Address{})
	if err == nil || strings.Contains(err.Error(), base) || !strings.Contains(err.Error(), "refused") {
		t.Errorf("down: %v", err)
	}
}
