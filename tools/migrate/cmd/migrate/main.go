// Command migrate moves AfroTransact v1 into v2: users (with Google-checked addresses), orders with their payments and
// refunds, and reviews.
//
//	migrate                          the console: a page in your browser on 127.0.0.1 (local, UAT and production)
//	migrate console [-port 8765] [-no-browser]
//	migrate users|orders|reviews preview|sql|apply|verify|undo    the local rehearsal (make migrate-rehearse)
//	migrate sellers                  the suggested v1 store -> v2 seller mapping, as JSON
//	migrate products                 the suggested v1 product -> v2 product matching, as JSON
//
// The command line reads its databases from MIGRATE_V1_KEYCLOAK, MIGRATE_V1_APP and MIGRATE_V2 (postgresql:// URLs;
// Keycloak's schema as options=-csearch_path=keycloak) and optionally MIGRATE_GEO and MIGRATE_CARRIER, and applies or
// undoes only when every database is on this computer. UAT and production go through the console, where the details
// are typed in, kept in memory only, and every change asks for the environment's name.
package main

import (
	"context"
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"net"
	"net/http"
	"os"
	"os/exec"
	"os/signal"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"syscall"
	"time"

	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/console"
	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/db"
	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/orders"
	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/reviews"
)

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	root, err := repoRoot()
	if err != nil {
		fail(err)
	}
	args := os.Args[1:]
	if len(args) == 0 || args[0] == "console" {
		if len(args) > 0 {
			args = args[1:]
		}
		err := serve(ctx, root, args)
		stop()
		if err != nil {
			fail(err)
		}
		return
	}
	code, err := command(ctx, root, args)
	stop()
	if err != nil {
		fail(err)
	}
	os.Exit(code)
}

func serve(ctx context.Context, root string, args []string) error {
	fs := flag.NewFlagSet("console", flag.ExitOnError)
	port := fs.Int("port", 8765, "port on 127.0.0.1")
	noBrowser := fs.Bool("no-browser", false, "do not open the browser")
	_ = fs.Parse(args)
	token, err := randomToken()
	if err != nil {
		return err
	}
	ln, err := (&net.ListenConfig{}).Listen(ctx, "tcp", net.JoinHostPort("127.0.0.1", strconv.Itoa(*port)))
	if err != nil {
		return fmt.Errorf("port %d: %w (another console running? use -port)", *port, err)
	}
	s := console.NewSession(root)
	defer s.Close()
	srv := &http.Server{Handler: console.NewServer(s, token, *port).Handler(), ReadHeaderTimeout: 10 * time.Second}
	url := fmt.Sprintf("http://127.0.0.1:%d/?t=%s", *port, token)
	fmt.Printf("Migration console: %s\nOnly this computer can open it. Ctrl+C stops it and forgets every connection detail.\n", url)
	if !*noBrowser {
		openBrowser(ctx, url)
	}
	go func() {
		<-ctx.Done()
		shut, cancel := context.WithTimeout(context.WithoutCancel(ctx), 5*time.Second)
		defer cancel()
		_ = srv.Shutdown(shut)
	}()
	if err := srv.Serve(ln); err != nil && !errors.Is(err, http.ErrServerClosed) {
		return fmt.Errorf("console: %w", err)
	}
	fmt.Println("\nStopped. Connection details are gone.")
	return nil
}

func command(ctx context.Context, root string, args []string) (int, error) {
	fs := flag.NewFlagSet("migrate", flag.ExitOnError)
	sellersFile := fs.String("sellers", filepath.Join(root, ".local", "migrate", "local", "sellers.json"), "v1 store -> v2 seller mapping")
	productsFile := fs.String("products", filepath.Join(root, ".local", "migrate", "local", "product-map.json"), "v1 -> v2 product matching (when present)")
	what := args[0]
	action := ""
	rest := args[1:]
	if what == "users" || what == "orders" || what == "reviews" {
		if len(rest) == 0 {
			return 2, fmt.Errorf("migrate %s needs an action: preview, sql, apply, verify or undo", what)
		}
		action, rest = rest[0], rest[1:]
	}
	_ = fs.Parse(rest)
	s := console.NewSession(root)
	defer s.Close()
	if err := s.SetEnvironment("local"); err != nil {
		return 2, fmt.Errorf("environment: %w", err)
	}
	local, err := connectFromEnv(ctx, s)
	if err != nil {
		return 2, err
	}
	if (action == "apply" || action == "undo") && !local {
		return 2, errors.New("the command line applies and undoes only on databases on this computer: use the console for UAT and production")
	}
	if b, err := os.ReadFile(*sellersFile); err == nil {
		var m orders.Sellers
		if err := json.Unmarshal(b, &m); err != nil {
			return 2, fmt.Errorf("%s: %w", *sellersFile, err)
		}
		s.SetSellers(m)
	}
	if b, err := os.ReadFile(*productsFile); err == nil {
		var m reviews.ProductMap
		if err := json.Unmarshal(b, &m); err != nil {
			return 2, fmt.Errorf("%s: %w", *productsFile, err)
		}
		s.SetProducts(m)
	}
	switch what {
	case "sellers":
		v, err := s.Sellers(ctx)
		if err != nil {
			return 1, fmt.Errorf("sellers: %w", err)
		}
		m := orders.Sellers{}
		for _, sg := range v.Suggestions {
			if sg.Seller.OrgID != "" {
				m[sg.StoreID] = sg.Seller
			}
		}
		return 0, printJSON(m)
	case "products":
		v, err := s.Products(ctx)
		if err != nil {
			return 1, fmt.Errorf("products: %w", err)
		}
		return 0, printJSON(v.Map)
	case "users", "orders", "reviews":
		out, ok, err := s.Do(ctx, what, action)
		if err != nil {
			return 1, fmt.Errorf("%s %s: %w", what, action, err)
		}
		fmt.Print(out)
		if !strings.HasSuffix(out, "\n") {
			fmt.Println()
		}
		if !ok {
			return 1, nil
		}
		return 0, nil
	}
	return 2, fmt.Errorf("unknown command %q: console, users, orders, reviews, sellers, products", what)
}

// connectFromEnv opens the databases named in MIGRATE_* and reports whether every one is local.
func connectFromEnv(ctx context.Context, s *console.Session) (bool, error) {
	local := true
	get := func(name string) (db.Config, error) {
		raw := os.Getenv(name)
		if raw == "" {
			return db.Config{}, fmt.Errorf("set %s", name)
		}
		c, err := db.ParseURL(raw)
		if err != nil {
			return db.Config{}, fmt.Errorf("%s: %w", name, err)
		}
		local = local && c.Local()
		return c, nil
	}
	kc, err := get("MIGRATE_V1_KEYCLOAK")
	if err != nil {
		return false, err
	}
	app, err := get("MIGRATE_V1_APP")
	if err != nil {
		return false, err
	}
	v2, err := get("MIGRATE_V2")
	if err != nil {
		return false, err
	}
	if err := s.ConnectKeycloak(ctx, kc, os.Getenv("MIGRATE_REALM")); err != nil {
		return false, fmt.Errorf("v1 Keycloak: %w", err)
	}
	if err := s.ConnectV1App(ctx, app); err != nil {
		return false, fmt.Errorf("v1 application database: %w", err)
	}
	if err := s.ConnectV2(ctx, console.V2Card{Config: v2}); err != nil {
		return false, fmt.Errorf("v2 database: %w", err)
	}
	if g, c := os.Getenv("MIGRATE_GEO"), os.Getenv("MIGRATE_CARRIER"); g != "" || c != "" {
		if err := s.ConnectServices(ctx, console.ServicesCard{Geo: g, Carrier: c}); err != nil {
			return false, fmt.Errorf("v2 services: %w", err)
		}
	}
	return local, nil
}

func printJSON(v any) error {
	enc := json.NewEncoder(os.Stdout)
	enc.SetIndent("", "  ")
	if err := enc.Encode(v); err != nil {
		return fmt.Errorf("print: %w", err)
	}
	return nil
}

func repoRoot() (string, error) {
	dir, err := os.Getwd()
	if err != nil {
		return "", fmt.Errorf("working directory: %w", err)
	}
	for {
		if _, err := os.Stat(filepath.Join(dir, "go", "go.work")); err == nil {
			return dir, nil
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			return "", errors.New("run it from inside the diaspora-commerce repository")
		}
		dir = parent
	}
}

func randomToken() (string, error) {
	b := make([]byte, 24)
	if _, err := rand.Read(b); err != nil {
		return "", fmt.Errorf("token: %w", err)
	}
	return base64.RawURLEncoding.EncodeToString(b), nil
}

func openBrowser(ctx context.Context, url string) {
	// url is the console's own http://127.0.0.1 link, built above.
	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "darwin":
		cmd = exec.CommandContext(ctx, "open", url) //nolint:gosec // see above
	case "windows":
		cmd = exec.CommandContext(ctx, "rundll32", "url.dll,FileProtocolHandler", url) //nolint:gosec // see above
	default:
		cmd = exec.CommandContext(ctx, "xdg-open", url) //nolint:gosec // see above
	}
	_ = cmd.Start()
}

func fail(err error) {
	fmt.Fprintln(os.Stderr, "migrate:", err)
	os.Exit(1)
}
