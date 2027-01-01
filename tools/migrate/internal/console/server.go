package console

import (
	"context"
	"crypto/subtle"
	"embed"
	"encoding/json"
	"errors"
	"io/fs"
	"net"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/db"
	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/orders"
	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/reviews"
)

//go:embed web
var web embed.FS

// Server is the console's HTTP side: the page and its JSON API, on 127.0.0.1, behind a one-time token.
type Server interface {
	Handler() http.Handler
}

type serverImpl struct {
	s     *Session
	token string
	hosts map[string]bool
}

var _ Server = (*serverImpl)(nil)

// NewServer serves session s on port with token: every request must carry the token (the link's ?t= for the page, the
// X-Token header for the API) and a 127.0.0.1/localhost Host header, so another site or computer cannot drive it.
func NewServer(s *Session, token string, port int) Server {
	p := strconv.Itoa(port)
	return &serverImpl{s: s, token: token, hosts: map[string]bool{"127.0.0.1:" + p: true, "localhost:" + p: true}}
}

func (sv *serverImpl) Handler() http.Handler {
	mux := http.NewServeMux()
	static, _ := fs.Sub(web, "web")
	files := http.FileServer(http.FS(static))
	mux.Handle("GET /assets/", http.StripPrefix("/assets/", files))
	mux.HandleFunc("GET /{$}", func(w http.ResponseWriter, r *http.Request) {
		b, _ := web.ReadFile("web/index.html")
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		_, _ = w.Write(b)
	})
	mux.HandleFunc("GET /api/state", func(w http.ResponseWriter, _ *http.Request) { reply(w, http.StatusOK, sv.s.Snapshot()) })
	mux.HandleFunc("POST /api/environment", sv.environment)
	mux.HandleFunc("POST /api/cards/{card}", sv.connect)
	mux.HandleFunc("DELETE /api/cards/{card}", func(w http.ResponseWriter, r *http.Request) {
		sv.s.Disconnect(r.PathValue("card"))
		reply(w, http.StatusOK, map[string]bool{"ok": true})
	})
	mux.HandleFunc("POST /api/steps/{step}/{action}", sv.step)
	mux.HandleFunc("POST /api/dry-run", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 10*time.Minute)
		defer cancel()
		report, err := sv.s.DryRun(ctx)
		if err != nil {
			reply(w, http.StatusBadRequest, problem(err))
			return
		}
		reply(w, http.StatusOK, report)
	})
	mux.HandleFunc("POST /api/stripe-check", func(w http.ResponseWriter, r *http.Request) {
		var b struct {
			CSV string `json:"csv"`
		}
		if !decode(w, r, &b) {
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), time.Minute)
		defer cancel()
		out, err := sv.s.StripeCheck(ctx, b.CSV)
		if err != nil {
			reply(w, http.StatusBadRequest, problem(err))
			return
		}
		reply(w, http.StatusOK, out)
	})
	mux.HandleFunc("GET /api/sellers", sv.sellers)
	mux.HandleFunc("PUT /api/sellers", sv.saveSellers)
	mux.HandleFunc("GET /api/products", sv.products)
	mux.HandleFunc("PUT /api/products", sv.saveProducts)
	mux.HandleFunc("GET /api/files/{name}", func(w http.ResponseWriter, r *http.Request) {
		body, err := sv.s.File(r.PathValue("name"))
		if err != nil {
			reply(w, http.StatusNotFound, problem(err))
			return
		}
		w.Header().Set("Content-Type", "text/plain; charset=utf-8")
		_, _ = w.Write([]byte(body))
	})
	return sv.guard(mux)
}

func (sv *serverImpl) guard(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("Cache-Control", "no-store")
		h.Set("X-Frame-Options", "DENY")
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Referrer-Policy", "no-referrer")
		h.Set("Content-Security-Policy", "default-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'")
		given := r.Header.Get("X-Token")
		if given == "" {
			given = r.URL.Query().Get("t")
		}
		if !sv.hosts[r.Host] || subtle.ConstantTimeCompare([]byte(given), []byte(sv.token)) != 1 {
			// The page's own files carry no token in the URL; they are the same for everyone and hold no data.
			if sv.hosts[r.Host] && strings.HasPrefix(r.URL.Path, "/assets/") {
				next.ServeHTTP(w, r)
				return
			}
			reply(w, http.StatusForbidden, map[string]string{"error": "Open the console from the link it printed in your terminal."})
			return
		}
		if r.Method != http.MethodGet && !strings.HasPrefix(r.Header.Get("Content-Type"), "application/json") && r.ContentLength > 0 {
			reply(w, http.StatusUnsupportedMediaType, map[string]string{"error": "JSON only"})
			return
		}
		next.ServeHTTP(w, r)
	})
}

func (sv *serverImpl) environment(w http.ResponseWriter, r *http.Request) {
	var b struct {
		Env string `json:"env"`
	}
	if !decode(w, r, &b) {
		return
	}
	if err := sv.s.SetEnvironment(b.Env); err != nil {
		reply(w, http.StatusBadRequest, problem(err))
		return
	}
	reply(w, http.StatusOK, map[string]bool{"ok": true})
}

func (sv *serverImpl) connect(w http.ResponseWriter, r *http.Request) {
	if sv.s.Snapshot().Env == "" {
		reply(w, http.StatusBadRequest, map[string]string{"error": "Choose the environment first."})
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 45*time.Second)
	defer cancel()
	var err error
	switch r.PathValue("card") {
	case CardKeycloak:
		var b struct {
			db.Config
			Realm string `json:"realm"`
		}
		if !decode(w, r, &b) {
			return
		}
		err = sv.s.ConnectKeycloak(ctx, b.Config, b.Realm)
	case CardV1App:
		var b db.Config
		if !decode(w, r, &b) {
			return
		}
		err = sv.s.ConnectV1App(ctx, b)
	case CardV2:
		var b V2Card
		if !decode(w, r, &b) {
			return
		}
		err = sv.s.ConnectV2(ctx, b)
	case CardServices:
		var b ServicesCard
		if !decode(w, r, &b) {
			return
		}
		err = sv.s.ConnectServices(ctx, b)
	default:
		reply(w, http.StatusNotFound, map[string]string{"error": "no such card"})
		return
	}
	if err != nil {
		reply(w, http.StatusBadRequest, problem(err))
		return
	}
	reply(w, http.StatusOK, sv.s.Snapshot().Cards[r.PathValue("card")])
}

func (sv *serverImpl) step(w http.ResponseWriter, r *http.Request) {
	var b struct {
		Confirm string `json:"confirm"`
	}
	if r.ContentLength > 0 && !decode(w, r, &b) {
		return
	}
	if err := sv.s.Start(r.PathValue("step"), r.PathValue("action"), b.Confirm); err != nil {
		code := http.StatusBadRequest
		if errors.Is(err, ErrBusy) {
			code = http.StatusConflict
		}
		reply(w, code, problem(err))
		return
	}
	reply(w, http.StatusAccepted, map[string]bool{"ok": true})
}

func (sv *serverImpl) sellers(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), time.Minute)
	defer cancel()
	v, err := sv.s.Sellers(ctx)
	if err != nil {
		reply(w, http.StatusBadRequest, problem(err))
		return
	}
	reply(w, http.StatusOK, v)
}

func (sv *serverImpl) saveSellers(w http.ResponseWriter, r *http.Request) {
	var m orders.Sellers
	if !decode(w, r, &m) {
		return
	}
	if err := sv.s.SaveSellers(m); err != nil {
		reply(w, http.StatusBadRequest, problem(err))
		return
	}
	reply(w, http.StatusOK, map[string]bool{"ok": true})
}

func (sv *serverImpl) products(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), time.Minute)
	defer cancel()
	v, err := sv.s.Products(ctx)
	if err != nil {
		reply(w, http.StatusBadRequest, problem(err))
		return
	}
	reply(w, http.StatusOK, v)
}

func (sv *serverImpl) saveProducts(w http.ResponseWriter, r *http.Request) {
	var m reviews.ProductMap
	if !decode(w, r, &m) {
		return
	}
	sv.s.SaveProducts(m)
	reply(w, http.StatusOK, map[string]bool{"ok": true})
}

func decode(w http.ResponseWriter, r *http.Request, out any) bool {
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<20))
	if err := dec.Decode(out); err != nil {
		reply(w, http.StatusBadRequest, map[string]string{"error": "could not read the form: " + err.Error()})
		return false
	}
	return true
}

func reply(w http.ResponseWriter, code int, body any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(body)
}

func problem(err error) map[string]string { return map[string]string{"error": friendly(err)} }

// friendly turns a driver error into the sentence a person acts on, never echoing a password.
func friendly(err error) string {
	msg := err.Error()
	var ne net.Error
	switch {
	case errors.As(err, &ne) && ne.Timeout():
		return "The database did not answer in time: check the host, port, and that this computer may reach it."
	case strings.Contains(msg, "password authentication failed"):
		return "The user or password is wrong."
	case strings.Contains(msg, "no such host"):
		return "That host name does not exist."
	case strings.Contains(msg, "connection refused"):
		return "Nothing is listening at that host and port."
	case strings.Contains(msg, "does not exist") && strings.Contains(msg, "database"):
		return "That database does not exist on the server."
	case strings.Contains(msg, "SSL is not enabled") || strings.Contains(msg, "server does not support SSL"):
		return "The server does not use SSL: choose ssl mode disable."
	case strings.Contains(msg, "no pg_hba.conf entry") && strings.Contains(msg, "SSL off"):
		return "The server requires SSL: choose ssl mode require."
	}
	return msg
}
