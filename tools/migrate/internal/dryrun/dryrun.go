// Package dryrun shows what a migration would put in v2 before anyone accepts it: every step's own SQL runs against v2
// inside one transaction, the rows are read back next to the v1 rows they came from, and everything is rolled back.
package dryrun

import (
	"context"
	"fmt"
	"regexp"
	"slices"
	"sort"
	"strings"

	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/db"
	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/plan"
)

// samples is how many records of each table are shown side by side.
const samples = 5

// Step is one migration step of a dry run: its preview is taken (seeing what earlier steps wrote) and its SQL run.
type Step struct {
	Name    string
	Preview func(context.Context) (plan.Preview, error)
}

// StepResult is what a step would do, or why it cannot.
type StepResult struct {
	Name    string      `json:"name"`
	Error   string      `json:"error,omitempty"`
	Summary []plan.Stat `json:"summary,omitempty"`
	Skipped []string    `json:"skipped,omitempty"`
}

// Column is one v2 column: where it comes from and in how many of the new rows it holds a value.
type Column struct {
	Name   string   `json:"name"`
	From   []string `json:"from,omitempty"`
	Note   string   `json:"note,omitempty"`
	Filled int      `json:"filled"`
}

// Sample is one record both ways.
type Sample struct {
	ID string         `json:"id"`
	V1 map[string]any `json:"v1"`
	V2 map[string]any `json:"v2"`
}

// TableResult is one v2 table after the dry run.
type TableResult struct {
	Table      string   `json:"table"` // schema.name
	Source     string   `json:"source,omitempty"`
	SourceRows int      `json:"sourceRows"`
	Added      int      `json:"added"`
	Columns    []Column `json:"columns"`
	NotCarried []string `json:"notCarried,omitempty"` // v1 columns no v2 column is filled from
	Samples    []Sample `json:"samples,omitempty"`
}

// V1Table is one table of v1's application database and what happens to it.
type V1Table struct {
	Table string `json:"table"`
	Rows  int    `json:"rows"`
	What  string `json:"what"`
}

// Report is the whole dry run.
type Report struct {
	Steps  []StepResult  `json:"steps"`
	Tables []TableResult `json:"tables"`
	V1     []V1Table     `json:"v1Tables"`
}

// Deps is where the dry run reads and writes. V2 is each module schema inside one sandbox.
type Deps struct {
	Keycloak, V1App db.Conn
	V2              map[string]db.Conn
	Steps           []Step
}

var insertRE = regexp.MustCompile(`(?s)^insert into ([a-z_]+) \(.*?\) (?:values \(|select )'([^']*)'`)

var secretColumn = regexp.MustCompile(`(?i)password|secret|token|credential|ssn`)

// Run does the dry run. The caller rolls the sandbox back.
func Run(ctx context.Context, d Deps) (Report, error) {
	var r Report
	before := map[string]int{}
	for _, t := range Tables {
		var n int
		if err := d.V2[t.Schema].Scalar(ctx, "select count(*) from "+t.Name, &n); err != nil {
			return r, fmt.Errorf("v2 %s.%s: %w", t.Schema, t.Name, err)
		}
		before[t.Schema+"."+t.Name] = n
	}
	ids := map[string][]string{} // schema.table -> ids its inserts name
	for _, step := range d.Steps {
		res := StepResult{Name: step.Name}
		p, err := step.Preview(ctx)
		if err == nil {
			res.Summary = p.Summary
			for _, row := range p.Rows {
				if row.Outcome == plan.Skipped || row.Outcome == plan.Waits {
					res.Skipped = append(res.Skipped, strings.Join(row.Cells, " · ")+": "+row.Reason)
				}
			}
			err = apply(ctx, d.V2, p, ids)
		}
		if err != nil {
			res.Error = err.Error()
		}
		r.Steps = append(r.Steps, res)
	}
	for _, t := range Tables {
		tr, err := table(ctx, d, t, before[t.Schema+"."+t.Name], ids[t.Schema+"."+t.Name])
		if err != nil {
			return r, err
		}
		r.Tables = append(r.Tables, tr)
	}
	var err error
	r.V1, err = inventory(ctx, d.V1App)
	return r, err
}

func apply(ctx context.Context, v2 map[string]db.Conn, p plan.Preview, ids map[string][]string) error {
	for _, b := range p.Batches {
		conn := v2[b.Target]
		if conn == nil {
			return fmt.Errorf("no v2 %s schema", b.Target)
		}
		if len(b.Statements) == 0 {
			continue
		}
		if err := conn.Tx(ctx, b.Statements); err != nil {
			return fmt.Errorf("write v2 %s: %w", b.Target, err)
		}
		for _, s := range b.Statements {
			if m := insertRE.FindStringSubmatch(s); m != nil {
				key := b.Target + "." + m[1]
				if !slices.Contains(ids[key], m[2]) {
					ids[key] = append(ids[key], m[2])
				}
			}
		}
	}
	return nil
}

func table(ctx context.Context, d Deps, t Table, before int, ids []string) (TableResult, error) {
	v2 := d.V2[t.Schema]
	out := TableResult{Table: t.Schema + "." + t.Name, Source: t.Source}
	var after int
	if err := v2.Scalar(ctx, "select count(*) from "+t.Name, &after); err != nil {
		return out, fmt.Errorf("v2 %s: %w", out.Table, err)
	}
	out.Added = after - before
	var columns []string
	if err := v2.JSON(ctx, "select coalesce(json_agg(column_name order by ordinal_position), '[]'::json) from information_schema.columns "+
		"where table_schema = current_schema() and table_name = "+db.Str(t.Name), &columns); err != nil {
		return out, fmt.Errorf("columns of %s: %w", out.Table, err)
	}
	// Only a table with an id can be followed record by record.
	byID := slices.Contains(columns, "id") && len(ids) > 0
	filled := map[string]int{}
	if byID {
		if err := v2.JSON(ctx, "select coalesce(json_object_agg(key, n), '{}'::json) from (select e.key, count(*) filter (where "+
			"e.value <> 'null'::jsonb) as n from "+t.Name+" x, jsonb_each(to_jsonb(x)) e where x.id::text = any(array["+db.List(ids)+
			"]) group by e.key) s", &filled); err != nil {
			return out, fmt.Errorf("fill of %s: %w", out.Table, err)
		}
	}
	for _, c := range columns {
		f := t.Fields[c]
		if f.Note == "" && len(f.From) == 0 {
			f.Note = "not set by the migration (v2's default)"
		}
		n := filled[c]
		if !byID {
			n = -1 // not followed record by record: no count rather than a misleading zero
		}
		out.Columns = append(out.Columns, Column{Name: c, From: f.From, Note: f.Note, Filled: n})
	}
	source := d.V1App
	if t.Keycloak {
		source = d.Keycloak
	}
	if t.Source == "" {
		return out, nil
	}
	if err := source.Scalar(ctx, "select count(*) from "+t.Source, &out.SourceRows); err != nil {
		return out, fmt.Errorf("v1 %s: %w", t.Source, err)
	}
	var sourceColumns []string
	schema, name, qualified := strings.Cut(t.Source, ".")
	where := "table_schema = current_schema() and table_name = " + db.Str(t.Source)
	if qualified {
		where = "table_schema = " + db.Str(schema) + " and table_name = " + db.Str(name)
	}
	if err := source.JSON(ctx, "select coalesce(json_agg(column_name order by ordinal_position), '[]'::json) from "+
		"information_schema.columns where "+where, &sourceColumns); err != nil {
		return out, fmt.Errorf("columns of v1 %s: %w", t.Source, err)
	}
	used := map[string]bool{}
	for _, f := range t.Fields {
		for _, c := range f.From {
			used[c] = true
		}
	}
	for _, c := range sourceColumns {
		if !used[c] {
			out.NotCarried = append(out.NotCarried, c)
		}
	}
	if !byID {
		return out, nil
	}
	for _, id := range ids[:min(len(ids), samples)] {
		s := Sample{ID: id}
		if err := v2.JSON(ctx, "select to_jsonb(x) from "+t.Name+" x where x.id::text = "+db.Str(id), &s.V2); err != nil {
			continue // the insert did nothing for this id (already there, or filtered out)
		}
		if err := source.JSON(ctx, "select to_jsonb(x) from "+t.Source+" x where x.id::text = "+db.Str(id), &s.V1); err != nil {
			s.V1 = nil
		}
		mask(s.V1)
		mask(s.V2)
		out.Samples = append(out.Samples, s)
	}
	return out, nil
}

// mask hides secrets: that a password hash is there matters, its text does not.
func mask(row map[string]any) {
	for k, v := range row {
		if v != nil && secretColumn.MatchString(k) {
			row[k] = "(set, hidden)"
		}
	}
}

// inventory lists every table of v1's application database, so nothing is left behind without anyone knowing.
func inventory(ctx context.Context, v1 db.Conn) ([]V1Table, error) {
	var names []string
	if err := v1.JSON(ctx, "select coalesce(json_agg(table_schema || '.' || table_name order by table_schema, table_name), "+
		"'[]'::json) from information_schema.tables where table_type = 'BASE TABLE' and table_schema not in "+
		"('pg_catalog', 'information_schema', 'keycloak') and table_name not like 'flyway%'", &names); err != nil {
		return nil, fmt.Errorf("v1 tables: %w", err)
	}
	copied := map[string]string{}
	for _, t := range Tables {
		if t.Source != "" && !t.Keycloak {
			copied[t.Source] = "copied to " + t.Schema + "." + t.Name
		}
	}
	var out []V1Table
	for _, full := range names {
		schema, name, _ := strings.Cut(full, ".")
		var n int
		if err := v1.Scalar(ctx, `select count(*) from "`+strings.ReplaceAll(schema, `"`, `""`)+`"."`+
			strings.ReplaceAll(name, `"`, `""`)+`"`, &n); err != nil {
			return nil, fmt.Errorf("count %s: %w", full, err)
		}
		what := copied[full]
		for _, known := range []string{readOnly[full], leftBehind[full], leftBehind[schema]} {
			if what == "" {
				what = known
			}
		}
		if what == "" {
			what = "NOT MIGRATED: check whether you need it"
		}
		out = append(out, V1Table{Table: full, Rows: n, What: what})
	}
	// What needs a person's attention comes first: rows that stay behind with no reason recorded.
	sort.SliceStable(out, func(i, j int) bool { return attention(out[i]) && !attention(out[j]) })
	return out, nil
}

func attention(t V1Table) bool { return t.Rows > 0 && strings.HasPrefix(t.What, "NOT ") }
