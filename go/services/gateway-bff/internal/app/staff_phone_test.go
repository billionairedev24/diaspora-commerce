package app

import "testing"

func TestNormalisePhone(t *testing.T) {
	for _, c := range []struct {
		in, e164, show string
		ok             bool
	}{
		{"(512) 508-8885", "+15125088885", "+1 (512) 508-8885", true},
		{"+15125088885", "+15125088885", "+1 (512) 508-8885", true},
		{"1-512-508-8885", "+15125088885", "+1 (512) 508-8885", true},
		{"+234 803 123 4567", "+2348031234567", "+234 803 123 4567", true},
		{"12345", "", "", false},
		{"", "", "", false},
		{"abc", "", "", false},
	} {
		e, d, ok := normalisePhone(c.in)
		if ok != c.ok || e != c.e164 || d != c.show {
			t.Errorf("%q: got %q %q %v, want %q %q %v", c.in, e, d, ok, c.e164, c.show, c.ok)
		}
	}
}
