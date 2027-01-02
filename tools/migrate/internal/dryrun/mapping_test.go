package dryrun

import (
	"os"
	"regexp"
	"strings"
	"testing"
)

// Every column an importer writes must be described, so the dry run never shows a value without saying where it is from.
func TestEveryInsertedColumnIsDescribed(t *testing.T) {
	described := map[string]map[string]Field{}
	for _, tb := range Tables {
		described[tb.Name] = tb.Fields
	}
	insert := regexp.MustCompile(`insert into ([a-z_]+) \(([a-z0-9_, ]+)\)`)
	glue := regexp.MustCompile(`"\s*\+\s*"`)
	seen := map[string]bool{}
	for _, file := range []string{"../users/sql.go", "../sellers/sellers.go", "../orders/statements.go", "../reviews/rules.go", "../coupons/coupons.go"} {
		src, err := os.ReadFile(file)
		if err != nil {
			t.Fatal(err)
		}
		for _, m := range insert.FindAllStringSubmatch(glue.ReplaceAllString(string(src), ""), -1) {
			seen[m[1]] = true
			for _, column := range strings.Split(m[2], ",") {
				column = strings.TrimSpace(column)
				if f, ok := described[m[1]][column]; !ok || (f.Note == "" && len(f.From) == 0) {
					t.Errorf("%s.%s is written by %s but not described in Tables", m[1], column, file)
				}
			}
		}
	}
	for _, tb := range Tables {
		if !seen[tb.Name] {
			t.Errorf("%s is in Tables but no importer writes it", tb.Name)
		}
	}
}
