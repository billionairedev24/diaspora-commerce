package httpapi

import (
	"encoding/json"
	"net/http"
	"strings"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/app"
)

// registerStaffPayouts adds the automatic payout operations: one route per app.StaffPayoutOps entry.
func (h *handlersImpl) registerStaffPayouts(route func(pattern string, fn http.HandlerFunc)) {
	if h.s.Staff.Payouts == nil {
		return
	}
	for _, op := range app.StaffPayoutOps {
		route(op.Route, h.staffPayoutOp(op))
	}
}

func (h *handlersImpl) staffPayoutOp(op app.StaffPayoutOp) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var body json.RawMessage
		if op.Body {
			var obj map[string]any
			if err := decode(r, &obj, true); err != nil {
				h.reply(w, r, 0, nil, err)
				return
			}
			raw, err := json.Marshal(obj)
			if err != nil {
				h.reply(w, r, 0, nil, err)
				return
			}
			body = raw
		}
		params := map[string]string{}
		for _, p := range []string{"id", "orgId"} {
			if strings.Contains(op.Path, "{"+p+"}") {
				params[p] = r.PathValue(p)
			}
		}
		v, err := h.s.Staff.Payouts.Do(r.Context(), callerFrom(r.Context()), op.Name, params, body)
		h.reply(w, r, http.StatusOK, v, err)
	}
}
