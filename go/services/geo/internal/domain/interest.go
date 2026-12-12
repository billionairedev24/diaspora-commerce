package domain

import (
	"errors"
	"net/mail"
	"strings"
	"time"
)

// Interest is a shopper who asked to be told when AfroTransact reaches their place.
type Interest struct {
	ID         string     `json:"id"`
	Email      string     `json:"email"`
	Name       string     `json:"name"`
	Country    string     `json:"country"`
	Region     string     `json:"region"`
	City       string     `json:"city"`
	PostalCode string     `json:"postalCode"`
	Source     string     `json:"source"`
	CreatedAt  time.Time  `json:"createdAt"`
	NotifiedAt *time.Time `json:"notifiedAt,omitempty"`
}

// ErrInvalidInterest is returned when the contact or place is unusable.
var ErrInvalidInterest = errors.New("invalid interest")

// Normalise trims and bounds the fields and checks the email; the place needs at least a state or a ZIP.
func (i Interest) Normalise() (Interest, error) {
	i.Email = strings.TrimSpace(i.Email)
	i.Name = strings.TrimSpace(i.Name)
	i.Country = strings.ToUpper(strings.TrimSpace(i.Country))
	i.Region = strings.ToUpper(strings.TrimSpace(i.Region))
	i.City = strings.TrimSpace(i.City)
	i.PostalCode = strings.TrimSpace(i.PostalCode)
	i.Source = strings.TrimSpace(i.Source)
	if i.Country == "" {
		i.Country = "US"
	}
	addr, err := mail.ParseAddress(i.Email)
	if err != nil || addr.Address != i.Email || len(i.Email) > 254 || !strings.Contains(i.Email[strings.LastIndex(i.Email, "@"):], ".") {
		return i, errors.Join(ErrInvalidInterest, errors.New("a valid email address is required"))
	}
	switch {
	case len(i.Country) != 2, len(i.Region) > 3, len(i.City) > 120, len(i.PostalCode) > 12, len(i.Name) > 120, len(i.Source) > 40:
		return i, errors.Join(ErrInvalidInterest, errors.New("a field is too long or malformed"))
	case i.Region == "" && i.PostalCode == "" && i.City == "":
		return i, errors.Join(ErrInvalidInterest, errors.New("say which place you are in"))
	}
	return i, nil
}
