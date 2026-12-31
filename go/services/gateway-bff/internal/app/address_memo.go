package app

import (
	"context"
	"fmt"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/port"
)

// One checkout request reads the address book from several places (the summary and then its pricing; the tax lock and the
// order's destination at Place). The memo makes that one call to identity. It lives in the request's context only, so
// nothing is shared between requests or shoppers; a failed read is not remembered.
type addressMemoKey struct{}

type addressMemo struct {
	token  string
	list   []port.IdentityAddress
	loaded bool
}

func withAddressMemo(ctx context.Context) context.Context {
	if _, ok := ctx.Value(addressMemoKey{}).(*addressMemo); ok {
		return ctx
	}
	return context.WithValue(ctx, addressMemoKey{}, &addressMemo{})
}

// addressesOf is identity.Addresses, answered from the request's memo when there is one.
func addressesOf(ctx context.Context, identity port.IdentityClient, token string) ([]port.IdentityAddress, error) {
	m, _ := ctx.Value(addressMemoKey{}).(*addressMemo)
	if m != nil && m.loaded && m.token == token {
		return m.list, nil
	}
	list, err := identity.Addresses(ctx, token)
	if err == nil && m != nil {
		m.token, m.list, m.loaded = token, list, true
	}
	if err != nil {
		return list, fmt.Errorf("saved addresses: %w", err)
	}
	return list, nil
}
