-- The returns table searches every return in the database. Amounts and dates are written the ways the table and exports
-- show them, so either can be typed into the search box.
create function search_money(minor bigint) returns text language sql as $$
    select to_char(minor / 100.0, 'FM999999999990.00') || ' $' || to_char(minor / 100.0, 'FM999,999,999,990.00')
$$;
create function search_day(at timestamptz) returns text language sql as $$
    select coalesce(to_char(at at time zone 'America/Chicago', 'YYYY-MM-DD "|" Mon FMDD, YYYY "|" FMDD Mon YYYY "|" MM/DD/YYYY "|" FMMonth YYYY'), '')
$$;
create index rma_created on rma (created_at desc);
