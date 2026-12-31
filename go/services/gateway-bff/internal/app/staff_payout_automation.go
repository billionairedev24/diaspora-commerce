package app

import (
	"context"
	"encoding/json"
	"net/http"
	"net/url"
	"strings"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/domain"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/port"
)

// Automatic payouts in the staff console (Settings → Payments). Payments owns every rule, including who may do what
// (the schedule is for developers, looser conditions need a second person); the BFF relays and names people and sellers.

const staffPayoutsModule = "payouts"

// StaffPayoutOp is one operation: the BFF route, the payments call and what the console asks for first.
type StaffPayoutOp struct {
	Name, Route, Method, Path string
	// Permission the staff member must hold, with Edit on the payouts module; empty leaves it to payments (View).
	Permission string
	Body       bool
}

const (
	staffAutomation = "/v1/staff/payouts/automation"
	upAutomation    = "/v1/payouts/automation"
)

// StaffPayoutOps are every automatic payout operation, in contract order.
var StaffPayoutOps = []StaffPayoutOp{
	{Name: "overview", Route: "GET " + staffAutomation, Method: http.MethodGet, Path: upAutomation},
	{Name: "mode", Route: "PUT " + staffAutomation + "/mode", Method: http.MethodPut, Path: upAutomation + "/mode", Permission: "payments:configure", Body: true},
	{Name: "conditions", Route: "PUT " + staffAutomation + "/conditions", Method: http.MethodPut, Path: upAutomation + "/conditions", Permission: "payments:configure", Body: true},
	{Name: "schedule", Route: "PUT " + staffAutomation + "/schedule", Method: http.MethodPut, Path: upAutomation + "/schedule", Body: true},
	{Name: "decide", Route: "POST " + staffAutomation + "/proposals/{id}/decision", Method: http.MethodPost, Path: upAutomation + "/proposals/{id}/decision", Permission: "payments:configure", Body: true},
	{Name: "history", Route: "GET " + staffAutomation + "/history", Method: http.MethodGet, Path: upAutomation + "/history"},
	{Name: "latestRun", Route: "GET " + staffAutomation + "/runs/latest", Method: http.MethodGet, Path: upAutomation + "/runs/latest"},
	{Name: "preview", Route: "GET " + staffAutomation + "/preview", Method: http.MethodGet, Path: upAutomation + "/preview"},
	{Name: "block", Route: "PUT /v1/staff/payouts/sellers/{orgId}/automatic-block", Method: http.MethodPut, Path: "/v1/payouts/sellers/{orgId}/automatic-block", Permission: "payouts:approve", Body: true},
}

// StaffPayoutsService relays the automatic payout operations.
type StaffPayoutsService interface {
	// Do runs one of StaffPayoutOps with its path parameter and JSON body.
	Do(ctx context.Context, c *domain.Caller, name string, params map[string]string, body json.RawMessage) (json.RawMessage, error)
}

type staffPayoutsImpl struct{ r *staffResolver }

// NewStaffPayoutsService returns the automatic payout operations.
func NewStaffPayoutsService(d StaffDeps) StaffPayoutsService {
	return &staffPayoutsImpl{r: newStaffResolver(d)}
}

func (s *staffPayoutsImpl) Do(ctx context.Context, c *domain.Caller, name string, params map[string]string, body json.RawMessage) (json.RawMessage, error) {
	var op StaffPayoutOp
	for _, o := range StaffPayoutOps {
		if o.Name == name {
			op = o
		}
	}
	if op.Name == "" {
		return nil, domain.NewProblem(http.StatusNotFound, domain.CodeNotFound, "Not found", "Unknown operation.")
	}
	level := domain.LevelView
	if op.Permission != "" {
		level = domain.LevelEdit
	}
	sc, err := s.r.require(ctx, c, staffPayoutsModule, level)
	if err != nil {
		return nil, err
	}
	if op.Permission != "" && !sc.access.Can(op.Permission) {
		return nil, needsPermission(op.Permission)
	}
	path := op.Path
	for k, v := range params {
		v = strings.TrimSpace(v)
		if v == "" || len(v) > 120 {
			return nil, domain.ValidationProblem(map[string]string{k: "Required"})
		}
		path = strings.ReplaceAll(path, "{"+k+"}", url.PathEscape(v))
	}
	call := port.StaffCall{Method: op.Method, Path: path, Query: url.Values{}}
	if op.Body {
		call.Body = body
	}
	var out json.RawMessage
	if err := sc.call(ctx, sc.up.Payments, call, &out); err != nil {
		return nil, err
	}
	if len(out) == 0 {
		return json.RawMessage("{}"), nil
	}
	// Names are a courtesy: a document that cannot be read or written back is relayed as payments sent it.
	var doc any
	if json.Unmarshal(out, &doc) == nil {
		sc.names.nameWho(ctx, sc, doc)
		if named, merr := json.Marshal(doc); merr == nil {
			out = named
		}
	}
	return out, nil
}
