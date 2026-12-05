package db

import (
	"fmt"
	"net/url"
	"strconv"
	"strings"
)

// ParseURL reads a postgresql:// connection string (the command line's form; the console takes the fields one by one).
// An options=-csearch_path=<schema> parameter becomes Schema.
func ParseURL(raw string) (Config, error) {
	u, err := url.Parse(strings.TrimSpace(raw))
	if err != nil || (u.Scheme != "postgres" && u.Scheme != "postgresql") {
		return Config{}, fmt.Errorf("not a postgresql:// connection string")
	}
	c := Config{Host: u.Hostname(), Database: strings.TrimPrefix(u.Path, "/"), SSLMode: u.Query().Get("sslmode")}
	if p := u.Port(); p != "" {
		if c.Port, err = strconv.Atoi(p); err != nil {
			return Config{}, fmt.Errorf("port %q is not a number", p)
		}
	}
	if u.User != nil {
		c.User = u.User.Username()
		c.Password, _ = u.User.Password()
	}
	if opt := u.Query().Get("options"); strings.HasPrefix(opt, "-csearch_path=") {
		c.Schema = strings.TrimPrefix(opt, "-csearch_path=")
	}
	return c, c.Validate()
}

// Local is true when the database is on this computer: the command line applies only to local databases (the
// rehearsal); UAT and production go through the console, with a typed confirmation.
func (c Config) Local() bool {
	switch c.Host {
	case "localhost", "127.0.0.1", "::1":
		return true
	}
	return false
}
