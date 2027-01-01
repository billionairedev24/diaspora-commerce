-- The staff tables search every row in the database. Amounts and dates are written the ways the tables and exports show
-- them, so either can be typed into the search box.
create function search_money(minor bigint) returns text language sql as $$
    select to_char(minor / 100.0, 'FM999999999990.00') || ' $' || to_char(minor / 100.0, 'FM999,999,999,990.00')
$$;
create function search_day(at timestamptz) returns text language sql as $$
    select coalesce(to_char(at at time zone 'America/Chicago', 'YYYY-MM-DD "|" Mon FMDD, YYYY "|" FMDD Mon YYYY "|" MM/DD/YYYY "|" FMMonth YYYY'), '')
$$;

-- The audit log is the one that only grows: give its words an index where pg_trgm is installed (see infra/ops/postgres).
-- The expression must be written exactly as JdbcAuditLogRepository writes it.
do $$
begin
    begin
        create extension if not exists pg_trgm;
    exception when insufficient_privilege or undefined_file then
        raise notice 'pg_trgm is not available: audit search runs without its word index';
    end;
    -- The index is a speed-up, never a reason not to start: where the extension is missing, or installed in a schema
    -- this module cannot see, search works without it.
    begin
        create index audit_entry_words on audit_entry using gin (
            (lower(action || ' | ' || entity_type || ' | ' || entity_id || ' | ' || coalesce(summary, ''))) gin_trgm_ops);
    exception when undefined_object then
        raise notice 'gin_trgm_ops is not available: audit search runs without its word index';
    end;
end $$;
