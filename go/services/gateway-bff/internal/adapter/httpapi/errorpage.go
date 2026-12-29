package httpapi

import (
	"html/template"
	"net/http"
	"strings"
)

// A person can reach a rate limit by opening a sign-in or sign-out address: the browser is then navigating, not calling
// the API, and raw problem JSON is no page to show them. API clients (Accept: application/json) still get the problem.
func wantsPage(r *http.Request) bool {
	return r.Method == http.MethodGet && strings.Contains(r.Header.Get("Accept"), "text/html")
}

// No scripts and nothing loaded from elsewhere: it must render under any app's content security policy.
var waitPage = template.Must(template.New("wait").Parse(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><meta http-equiv="refresh" content="{{.Seconds}}"><title>Please wait a moment · AfroTransact</title>
<style>
:root{color-scheme:light dark;--bg:#faf8f4;--card:#fff;--fg:#1c1b19;--muted:#5f5b52;--line:#e6e1d6;--brand:#1a6b4a;--on:#fff}
@media (prefers-color-scheme:dark){:root{--bg:#141513;--card:#1d1f1c;--fg:#f2efe8;--muted:#b4afa3;--line:#33362f;--brand:#6fcf9f;--on:#10231a}}
body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;box-sizing:border-box;background:var(--bg);color:var(--fg);font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{max-width:420px;width:100%;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:32px;text-align:center}
.brand{font-weight:700;color:var(--brand);margin:0 0 20px}h1{font-size:22px;margin:0 0 10px}p{margin:0 0 12px;color:var(--muted)}
a.button{display:inline-block;margin:12px 0 4px;padding:11px 22px;border-radius:8px;background:var(--brand);color:var(--on);font-weight:600;text-decoration:none}
a.home{display:block;margin-top:10px;color:var(--brand)}
</style></head><body><main>
<p class="brand">AfroTransact</p>
<h1>Please wait a moment</h1>
<p>There have been a lot of sign-in requests from your network in a short time.</p>
<p>This page will try again by itself in {{.Seconds}} {{if eq .Seconds 1}}second{{else}}seconds{{end}}.</p>
<a class="button" href="">Try again now</a>
<a class="home" href="/">Go to the home page</a>
</main></body></html>`))

// writeWaitPage answers a rate-limited navigation.
func writeWaitPage(w http.ResponseWriter, retryAfter int) {
	h := w.Header()
	h.Set("Content-Type", "text/html; charset=utf-8")
	h.Set("Cache-Control", "no-store")
	h.Set("X-Content-Type-Options", "nosniff")
	w.WriteHeader(http.StatusTooManyRequests)
	_ = waitPage.Execute(w, struct{ Seconds int }{max(1, retryAfter)})
}
