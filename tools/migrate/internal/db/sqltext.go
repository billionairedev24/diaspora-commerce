package db

import (
	"encoding/json"
	"strconv"
	"strings"
)

// The statements a step writes are plain SQL text with literal values, so the file a person reads before applying is
// exactly what runs. These quote values safely for PostgreSQL (standard_conforming_strings, the default).

// Lit is a string literal, or null for nil.
func Lit(s *string) string {
	if s == nil {
		return "null"
	}
	return Str(*s)
}

// Str is a string literal.
func Str(s string) string { return "'" + strings.ReplaceAll(s, "'", "''") + "'" }

// StrOrNull is a string literal, or null when s is empty.
func StrOrNull(s string) string {
	if s == "" {
		return "null"
	}
	return Str(s)
}

// Bool is true or false.
func Bool(b bool) string {
	if b {
		return "true"
	}
	return "false"
}

// Int is an integer literal.
func Int(n int64) string { return strconv.FormatInt(n, 10) }

// Float is a numeric literal, or null.
func Float(f *float64) string {
	if f == nil {
		return "null"
	}
	return strconv.FormatFloat(*f, 'f', -1, 64)
}

// JSONB is a jsonb literal of v, or null for nil.
func JSONB(v any) string {
	if v == nil {
		return "null"
	}
	b, err := json.Marshal(v)
	if err != nil {
		return "null"
	}
	return Str(string(b)) + "::jsonb"
}

// List is a comma-separated list of string literals for any(array[...]), or null when empty.
func List(values []string) string {
	if len(values) == 0 {
		return "null"
	}
	out := make([]string, len(values))
	for i, v := range values {
		out[i] = Str(v)
	}
	return strings.Join(out, ",")
}
