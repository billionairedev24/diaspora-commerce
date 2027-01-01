package db

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"sync"

	"github.com/jackc/pgx/v5"
)

// Sandbox is a dry run's view of v2: one transaction shared by every module schema, so a later step sees what an earlier
// one wrote, and nothing is ever committed. Rollback always ends it.
type Sandbox interface {
	// Schema is a Conn that reads and writes the named module schema inside the transaction.
	Schema(name string) Conn
	// Rollback discards everything.
	Rollback(ctx context.Context) error
}

// Sandboxer opens a Sandbox on a connection's database.
type Sandboxer interface {
	Sandbox(ctx context.Context) (Sandbox, error)
}

type sandboxImpl struct {
	mu    sync.Mutex
	tx    pgx.Tx
	where string
}

var (
	_ Sandbox   = (*sandboxImpl)(nil)
	_ Sandboxer = (*connImpl)(nil)
	_ Conn      = (*sandboxConn)(nil)
)

func (c *connImpl) Sandbox(ctx context.Context) (Sandbox, error) {
	tx, err := c.pool.Begin(ctx)
	if err != nil {
		return nil, fmt.Errorf("begin dry run on %s: %w", c.where, err)
	}
	return &sandboxImpl{tx: tx, where: c.where}, nil
}

func (s *sandboxImpl) Schema(name string) Conn { return &sandboxConn{s: s, schema: name} }

func (s *sandboxImpl) Rollback(ctx context.Context) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := s.tx.Rollback(ctx); err != nil && !errors.Is(err, pgx.ErrTxClosed) {
		return fmt.Errorf("rollback dry run: %w", err)
	}
	return nil
}

type sandboxConn struct {
	s      *sandboxImpl
	schema string
}

// in runs fn in a savepoint with the schema's search_path, so one failing statement does not end the dry run.
func (c *sandboxConn) in(ctx context.Context, fn func(pgx.Tx) error) error {
	c.s.mu.Lock()
	defer c.s.mu.Unlock()
	err := pgx.BeginFunc(ctx, c.s.tx, func(sp pgx.Tx) error {
		if _, err := sp.Exec(ctx, "set local search_path to "+pgx.Identifier{c.schema}.Sanitize()); err != nil {
			return fmt.Errorf("schema %s: %w", c.schema, err)
		}
		return fn(sp)
	})
	if err != nil {
		return fmt.Errorf("dry run: %w", err)
	}
	return nil
}

func (c *sandboxConn) JSON(ctx context.Context, sql string, out any) error {
	var raw []byte
	if err := c.in(ctx, func(tx pgx.Tx) error { return tx.QueryRow(ctx, sql).Scan(&raw) }); err != nil {
		return fmt.Errorf("query %s (%s): %w", c.s.where, c.schema, err)
	}
	if raw == nil {
		raw = []byte("null")
	}
	if err := json.Unmarshal(raw, out); err != nil {
		return fmt.Errorf("read %s: %w", c.s.where, err)
	}
	return nil
}

func (c *sandboxConn) Scalar(ctx context.Context, sql string, out any) error {
	if err := c.in(ctx, func(tx pgx.Tx) error { return tx.QueryRow(ctx, sql).Scan(out) }); err != nil {
		return fmt.Errorf("query %s (%s): %w", c.s.where, c.schema, err)
	}
	return nil
}

// Tx runs the statements as one savepoint and checks deferred constraints now, as a commit would.
func (c *sandboxConn) Tx(ctx context.Context, statements []string) error {
	return c.in(ctx, func(tx pgx.Tx) error {
		for i, s := range statements {
			if _, err := tx.Exec(ctx, s); err != nil {
				return fmt.Errorf("%s, statement %d of %d: %w", c.schema, i+1, len(statements), err)
			}
		}
		if _, err := tx.Exec(ctx, "set constraints all immediate"); err != nil {
			return fmt.Errorf("%s, constraints at commit: %w", c.schema, err)
		}
		if _, err := tx.Exec(ctx, "set constraints all deferred"); err != nil {
			return fmt.Errorf("%s, constraints: %w", c.schema, err)
		}
		return nil
	})
}

func (c *sandboxConn) Where() string { return c.s.where + " (" + c.schema + ", dry run)" }

func (c *sandboxConn) Close() {}
