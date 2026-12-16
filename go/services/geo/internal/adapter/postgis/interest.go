package postgis

import (
	"context"
	"fmt"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/billionairedev24/diaspora-commerce/go/services/geo/internal/domain"
	"github.com/billionairedev24/diaspora-commerce/go/services/geo/internal/port"
)

type interestStoreImpl struct{ pool *pgxpool.Pool }

var _ port.InterestStore = (*interestStoreImpl)(nil)

// NewInterestStore returns the InterestStore backed by pool.
func NewInterestStore(pool *pgxpool.Pool) port.InterestStore { return &interestStoreImpl{pool: pool} }

func (s *interestStoreImpl) Save(ctx context.Context, i domain.Interest) error {
	_, err := s.pool.Exec(ctx, `
		insert into market_interest (id, email, name, country, region, city, postal_code, source)
		values ($1, $2, $3, $4, $5, $6, $7, $8)
		on conflict (lower(email), country, region, lower(city)) do update
		set name = case when excluded.name <> '' then excluded.name else market_interest.name end,
			postal_code = case when excluded.postal_code <> '' then excluded.postal_code else market_interest.postal_code end,
			updated_at = now()`,
		uuid.NewString(), i.Email, i.Name, i.Country, i.Region, i.City, i.PostalCode, i.Source)
	if err != nil {
		return fmt.Errorf("save interest: %w", err)
	}
	return nil
}

func (s *interestStoreImpl) List(ctx context.Context, limit, offset int) ([]domain.Interest, error) {
	rows, err := s.pool.Query(ctx, `
		select id::text, email, name, country, region, city, postal_code, source, created_at, notified_at
		from market_interest order by created_at desc limit $1 offset $2`, limit, offset)
	if err != nil {
		return nil, fmt.Errorf("list interest: %w", err)
	}
	defer rows.Close()
	out := []domain.Interest{}
	for rows.Next() {
		var i domain.Interest
		if err := rows.Scan(&i.ID, &i.Email, &i.Name, &i.Country, &i.Region, &i.City, &i.PostalCode, &i.Source, &i.CreatedAt, &i.NotifiedAt); err != nil {
			return nil, fmt.Errorf("scan interest: %w", err)
		}
		out = append(out, i)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate interest: %w", err)
	}
	return out, nil
}
