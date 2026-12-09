// Package db is the migration's database access: one connection per database (v1 Keycloak, v1 application, each v2
// module schema), opened from separate connection details that live only in memory.
package db

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net"
	"net/url"
	"strconv"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Config is one database's connection details as the console's form takes them. Schema, when set, is the search_path,
// so a Keycloak or v2 module schema reads with unqualified table names.
type Config struct {
	Host     string `json:"host"`
	Port     int    `json:"port"`
	Database string `json:"database"`
	User     string `json:"user"`
	Password string `json:"password"`
	SSLMode  string `json:"sslMode"`
	Schema   string `json:"schema"`
}

// WithSchema is the same connection with another search_path.
func (c Config) WithSchema(schema string) Config {
	c.Schema = schema
	return c
}

// Where names the database without its secret, for messages: user@host:port/database (schema).
func (c Config) Where() string {
	s := fmt.Sprintf("%s@%s/%s", c.User, net.JoinHostPort(c.Host, strconv.Itoa(c.port())), c.Database)
	if c.Schema != "" {
		s += " (" + c.Schema + ")"
	}
	return s
}

func (c Config) port() int {
	if c.Port == 0 {
		return 5432
	}
	return c.Port
}

func (c Config) connString() string {
	u := url.URL{Scheme: "postgres", User: url.UserPassword(c.User, c.Password),
		Host: net.JoinHostPort(c.Host, strconv.Itoa(c.port())), Path: "/" + c.Database}
	if c.Password == "" { // no password typed: libpq's ~/.pgpass and PGPASSWORD still apply
		u.User = url.User(c.User)
	}
	q := url.Values{}
	if c.SSLMode != "" {
		q.Set("sslmode", c.SSLMode)
	}
	u.RawQuery = q.Encode()
	return u.String()
}

// Validate says what is missing, in the form's words.
func (c Config) Validate() error {
	var missing []string
	if strings.TrimSpace(c.Host) == "" {
		missing = append(missing, "host")
	}
	if strings.TrimSpace(c.Database) == "" {
		missing = append(missing, "database")
	}
	if strings.TrimSpace(c.User) == "" {
		missing = append(missing, "user")
	}
	if len(missing) > 0 {
		return fmt.Errorf("enter the %s", strings.Join(missing, ", "))
	}
	switch c.SSLMode {
	case "", "disable", "allow", "prefer", "require", "verify-ca", "verify-full":
	default:
		return fmt.Errorf("ssl mode %q is not one of disable, require, verify-full", c.SSLMode)
	}
	return nil
}

// Conn is one open database. SQL is the text a person reads before it runs: Exec runs those exact statements.
type Conn interface {
	// JSON runs a query whose single row and column is a JSON value (json_agg, row_to_json, to_json) into out.
	JSON(ctx context.Context, sql string, out any) error
	// Scalar runs a query returning one value into out (a pointer).
	Scalar(ctx context.Context, sql string, out any) error
	// Tx runs the statements in one transaction: all of them, or none.
	Tx(ctx context.Context, statements []string) error
	// Where names the database without its secret.
	Where() string
	Close()
}

type connImpl struct {
	pool  *pgxpool.Pool
	where string
}

var _ Conn = (*connImpl)(nil)

// Open connects and checks the database answers.
func Open(ctx context.Context, c Config) (Conn, error) {
	if err := c.Validate(); err != nil {
		return nil, err
	}
	cfg, err := pgxpool.ParseConfig(c.connString())
	if err != nil {
		return nil, fmt.Errorf("connection details: %w", err)
	}
	cfg.MaxConns = 4
	if c.Schema != "" {
		cfg.ConnConfig.RuntimeParams["search_path"] = c.Schema
	}
	pool, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		return nil, fmt.Errorf("open %s: %w", c.Where(), err)
	}
	if err := pool.Ping(ctx); err != nil {
		pool.Close()
		return nil, fmt.Errorf("connect to %s: %w", c.Where(), err)
	}
	return &connImpl{pool: pool, where: c.Where()}, nil
}

func (c *connImpl) Where() string { return c.where }

func (c *connImpl) Close() { c.pool.Close() }

func (c *connImpl) JSON(ctx context.Context, sql string, out any) error {
	var raw []byte
	if err := c.pool.QueryRow(ctx, sql).Scan(&raw); err != nil {
		return fmt.Errorf("query %s: %w", c.where, err)
	}
	if raw == nil {
		raw = []byte("null")
	}
	if err := json.Unmarshal(raw, out); err != nil {
		return fmt.Errorf("read %s: %w", c.where, err)
	}
	return nil
}

func (c *connImpl) Scalar(ctx context.Context, sql string, out any) error {
	if err := c.pool.QueryRow(ctx, sql).Scan(out); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return fmt.Errorf("query %s: no row", c.where)
		}
		return fmt.Errorf("query %s: %w", c.where, err)
	}
	return nil
}

func (c *connImpl) Tx(ctx context.Context, statements []string) error {
	err := pgx.BeginFunc(ctx, c.pool, func(tx pgx.Tx) error {
		for i, s := range statements {
			if _, err := tx.Exec(ctx, s); err != nil {
				return fmt.Errorf("%s, statement %d of %d (nothing was written): %w", c.where, i+1, len(statements), err)
			}
		}
		return nil
	})
	if err != nil {
		return fmt.Errorf("transaction: %w", err)
	}
	return nil
}
