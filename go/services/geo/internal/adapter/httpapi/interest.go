package httpapi

import (
	"encoding/json"
	"net"
	"net/http"
	"strconv"
	"sync"
	"time"

	"github.com/billionairedev24/diaspora-commerce/go/pkg/auth"
	"github.com/billionairedev24/diaspora-commerce/go/pkg/problem"
	"github.com/billionairedev24/diaspora-commerce/go/services/geo/internal/domain"
	"github.com/billionairedev24/diaspora-commerce/go/services/geo/internal/port"
)

// InterestRead is the permission to read the people waiting for a place to open (contact data: staff only).
const InterestRead = "geo:zones:write"

const (
	interestPerMinute = 10 // requests per caller address per minute
	interestBodyMax   = 4 << 10
)

type interestHandlersImpl struct {
	store port.InterestStore
	mu    sync.Mutex
	seen  map[string][]time.Time
	now   func() time.Time
}

var _ Handlers = (*interestHandlersImpl)(nil)

// NewInterest returns the "tell me when you are here" endpoints: POST /v1/interest (public, one row per person and place) and
// GET /v1/interest (staff only).
func NewInterest(store port.InterestStore) Handlers {
	return &interestHandlersImpl{store: store, seen: map[string][]time.Time{}, now: time.Now}
}

func (h *interestHandlersImpl) Register(mux *http.ServeMux, public, authenticated func(http.Handler) http.Handler) {
	mux.Handle("POST /v1/interest", public(http.HandlerFunc(h.create)))
	mux.Handle("GET /v1/interest", authenticated(auth.Require(InterestRead, h.list)))
}

// allow is a small per-address limit so the public form can't be used to fill the table.
func (h *interestHandlersImpl) allow(r *http.Request) bool {
	ip, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		ip = r.RemoteAddr
	}
	now := h.now()
	h.mu.Lock()
	defer h.mu.Unlock()
	recent := h.seen[ip][:0:0]
	for _, t := range h.seen[ip] {
		if now.Sub(t) < time.Minute {
			recent = append(recent, t)
		}
	}
	if len(recent) >= interestPerMinute {
		h.seen[ip] = recent
		return false
	}
	h.seen[ip] = append(recent, now)
	if len(h.seen) > 10_000 { // bound the map
		h.seen = map[string][]time.Time{ip: h.seen[ip]}
	}
	return true
}

func (h *interestHandlersImpl) create(w http.ResponseWriter, r *http.Request) {
	if !h.allow(r) {
		problem.Write(w, r, problem.New(http.StatusTooManyRequests, "geo.too-many-requests", "Too many requests; try again in a minute"))
		return
	}
	var in domain.Interest
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, interestBodyMax)).Decode(&in); err != nil {
		problem.Write(w, r, problem.New(http.StatusBadRequest, "geo.invalid-json", "Body must be an interest object"))
		return
	}
	clean, err := in.Normalise()
	if err != nil {
		problem.Write(w, r, problem.New(http.StatusUnprocessableEntity, "geo.invalid-interest", "Check your email address and place"))
		return
	}
	if err := h.store.Save(r.Context(), clean); err != nil {
		writeErr(w, r, err)
		return
	}
	// Always the same answer, so the form can't be used to learn who is already on the list.
	writeJSON(w, http.StatusAccepted, map[string]any{"saved": true})
}

func (h *interestHandlersImpl) list(w http.ResponseWriter, r *http.Request) {
	limit, offset := 100, 0
	if v, err := strconv.Atoi(r.URL.Query().Get("limit")); err == nil && v > 0 {
		limit = min(v, 500)
	}
	if v, err := strconv.Atoi(r.URL.Query().Get("offset")); err == nil && v > 0 {
		offset = v
	}
	items, err := h.store.List(r.Context(), limit, offset)
	if err != nil {
		writeErr(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items})
}
