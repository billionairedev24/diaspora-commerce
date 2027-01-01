-- Order search finds a date the way the screens show it: the business day in Central time, not the UTC day.
create or replace function search_day(at timestamptz) returns text language sql as $$
    select coalesce(to_char(at at time zone 'America/Chicago', 'YYYY-MM-DD "|" Mon FMDD, YYYY "|" FMDD Mon YYYY "|" MM/DD/YYYY "|" FMMonth YYYY'), '')
$$;

update customer_order set number = number;
update shipment set seq = seq;
