package httpclient

import (
	"context"
	"net/http"
	"time"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/domain"
)

// CodeModuleDisabled answers a call to a module that is switched off on purpose in this environment (not deployed).
const CodeModuleDisabled = "MODULE_DISABLED"

// Disabled is the client of an upstream module that is not deployed here on purpose (<NAME>_DISABLED=true): it makes no
// network call. Read paths listed in empty get an empty, valid answer (the feature shows nothing, as when it has no data);
// every other call is a 404 problem MODULE_DISABLED. It never counts as a failure: the breaker stays closed and nothing
// is reported as unavailable, so a real outage of a deployed module stays a 503 that alerts.
type Disabled struct {
	name  string
	empty map[string]string // GET path -> JSON body
}

// NewDisabled returns the client of a switched-off module. empty maps GET paths to the body they answer.
func NewDisabled(name string, empty map[string]string) *Disabled {
	return &Disabled{name: name, empty: empty}
}

var _ Client = (*Disabled)(nil)

// Name is the module's name.
func (d *Disabled) Name() string { return d.name }

// Do answers listed GET paths with their empty body and refuses every other call.
func (d *Disabled) Do(_ context.Context, req Request) (*Response, error) {
	if req.Method == "" || req.Method == http.MethodGet {
		if body, ok := d.empty[req.Path]; ok {
			return &Response{Status: http.StatusOK, Header: http.Header{"Content-Type": {"application/json"},
				"Cache-Control": {"public, max-age=300"}}, Body: []byte(body)}, nil
		}
	}
	return nil, d.problem()
}

// Stream refuses: a switched-off module has nothing to export.
func (d *Disabled) Stream(context.Context, Request, string, time.Duration) (*StreamResponse, error) {
	return nil, d.problem()
}

// BreakerState is always closed: a module that is off on purpose is not failing.
func (d *Disabled) BreakerState() BreakerState { return StateClosed }

func (d *Disabled) problem() error {
	return domain.NewProblem(http.StatusNotFound, CodeModuleDisabled, "Not offered here",
		d.name+" is switched off in this environment.")
}
