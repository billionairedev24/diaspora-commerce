// Package plan is what every migration step returns, so the console and the command line show them the same way: a
// preview (counts, a readable table of every record and what happens to it, the SQL that would run), and after an apply
// a verification read back from v2.
package plan

import (
	"fmt"
	"strings"
)

// Outcome is what happens to one v1 record.
type Outcome string

// The outcomes a preview row can have.
const (
	Moves   Outcome = "moves"   // will be written to v2
	Skipped Outcome = "skipped" // cannot move; Reason says why
	Waits   Outcome = "waits"   // not yet (reviews whose product is not re-uploaded); a later run brings it
	Note    Outcome = "note"    // moves, with something a person should read before cut-over
)

// Stat is one number on the summary line ("16 users will move").
type Stat struct {
	Label string `json:"label"`
	Value string `json:"value"`
	Tone  string `json:"tone,omitempty"` // "", "ok", "warn", "bad"
}

// Row is one v1 record in the preview table.
type Row struct {
	Cells   []string `json:"cells"`
	Outcome Outcome  `json:"outcome"`
	Reason  string   `json:"reason,omitempty"`
}

// Batch is the statements for one v2 database, run in one transaction.
type Batch struct {
	Target     string   `json:"target"` // identity, orders, payments, catalog
	Statements []string `json:"statements"`
}

// Preview is a step before anything is written.
type Preview struct {
	Step    string   `json:"step"`
	Summary []Stat   `json:"summary"`
	Columns []string `json:"columns"`
	Rows    []Row    `json:"rows"`
	Notes   []string `json:"notes,omitempty"`
	Batches []Batch  `json:"batches"`
}

// Count is how many rows have the outcome.
func (p Preview) Count(o Outcome) int {
	n := 0
	for _, r := range p.Rows {
		if r.Outcome == o {
			n++
		}
	}
	return n
}

// SQL is the whole script a person reads before applying, one section per database.
func (p Preview) SQL() string {
	var b strings.Builder
	for _, batch := range p.Batches {
		fmt.Fprintf(&b, "-- v2 %s (one transaction)\nbegin;\n", batch.Target)
		for _, s := range batch.Statements {
			b.WriteString(s)
			b.WriteString("\n")
		}
		b.WriteString("commit;\n\n")
	}
	return b.String()
}

// Text is the preview as a report for the command line.
func (p Preview) Text() string {
	var b strings.Builder
	for _, s := range p.Summary {
		fmt.Fprintf(&b, "%-34s %s\n", s.Label+":", s.Value)
	}
	for _, r := range p.Rows {
		if r.Outcome == Moves {
			continue
		}
		fmt.Fprintf(&b, "  %-8s %s", r.Outcome, strings.Join(r.Cells, " | "))
		if r.Reason != "" {
			fmt.Fprintf(&b, ": %s", r.Reason)
		}
		b.WriteString("\n")
	}
	for _, n := range p.Notes {
		fmt.Fprintf(&b, "note: %s\n", n)
	}
	return b.String()
}

// Verification is a step read back from v2 after an apply.
type Verification struct {
	Step     string   `json:"step"`
	Summary  []Stat   `json:"summary"`
	Problems []string `json:"problems"`
}

// OK is true when nothing differs.
func (v Verification) OK() bool { return len(v.Problems) == 0 }

// Text is the verification for the command line.
func (v Verification) Text() string {
	var b strings.Builder
	for _, s := range v.Summary {
		fmt.Fprintf(&b, "%-34s %s\n", s.Label+":", s.Value)
	}
	fmt.Fprintf(&b, "%-34s %d\n", "problems:", len(v.Problems))
	for _, p := range v.Problems {
		fmt.Fprintf(&b, "  %s\n", p)
	}
	return b.String()
}
