// Package carrier reads v2's carrier-gateway: the pickup points a v1 pickup order can be mapped to.
package carrier

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

// Address is a pickup point's street address as carrier-gateway returns it.
type Address struct {
	Line1      string `json:"line1"`
	City       string `json:"city"`
	State      string `json:"state"`
	PostalCode string `json:"postalCode"`
	Country    string `json:"country"`
}

// PickupPoint is one v2 pickup location (a seller's shop, an AfroTransact locker or hub).
type PickupPoint struct {
	ID       string  `json:"id"`
	Kind     string  `json:"kind"`
	OwnerOrg string  `json:"ownerOrg"`
	Name     string  `json:"name"`
	Address  Address `json:"address"`
	Active   bool    `json:"active"`
}

// PickupPoints lists v2's pickup locations.
type PickupPoints interface {
	// List is every pickup location carrier-gateway knows, active or not (one with no "active" field counts as active).
	List(ctx context.Context) ([]PickupPoint, error)
}

type pickupPointsImpl struct {
	base   string
	client *http.Client
}

var _ PickupPoints = (*pickupPointsImpl)(nil)

// New reads pickup points from the carrier-gateway at baseURL (e.g. http://localhost:8200/modules/carrier-gateway). A nil
// client uses one with a 20 second timeout.
func New(baseURL string, client *http.Client) PickupPoints {
	if client == nil {
		client = &http.Client{Timeout: 20 * time.Second}
	}
	return &pickupPointsImpl{base: strings.TrimRight(baseURL, "/"), client: client}
}

// wirePoint is a pickup point as sent: active may be missing, which means active.
type wirePoint struct {
	PickupPoint
	Active *bool `json:"active"`
}

func (p *pickupPointsImpl) List(ctx context.Context) ([]PickupPoint, error) {
	url := p.base + "/v1/pickup-locations"
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return nil, fmt.Errorf("pickup points %s: %w", url, err)
	}
	req.Header.Set("Accept", "application/json")
	res, err := p.client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("pickup points %s: %w", url, err)
	}
	defer func() { _ = res.Body.Close() }()
	body, err := io.ReadAll(io.LimitReader(res.Body, 16<<20))
	if err != nil {
		return nil, fmt.Errorf("pickup points %s: %w", url, err)
	}
	if res.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("pickup points %s: HTTP %d: %s", url, res.StatusCode, strings.TrimSpace(string(body[:min(len(body), 300)])))
	}
	return Decode(body)
}

// Decode reads carrier-gateway's answer, either a list of points or {"items": [...]}.
func Decode(body []byte) ([]PickupPoint, error) {
	var wire []wirePoint
	trimmed := strings.TrimSpace(string(body))
	if strings.HasPrefix(trimmed, "{") {
		var page struct {
			Items []wirePoint `json:"items"`
		}
		if err := json.Unmarshal(body, &page); err != nil {
			return nil, fmt.Errorf("read pickup points: %w", err)
		}
		wire = page.Items
	} else if err := json.Unmarshal(body, &wire); err != nil {
		return nil, fmt.Errorf("read pickup points: %w", err)
	}
	out := make([]PickupPoint, 0, len(wire))
	for _, w := range wire {
		pt := w.PickupPoint
		pt.Active = w.Active == nil || *w.Active
		out = append(out, pt)
	}
	return out, nil
}
