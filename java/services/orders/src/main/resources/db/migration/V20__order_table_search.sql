-- The order tables are searched and sorted by the database, over every order. Each order and shipment keeps the text it
-- can be found by (what the table shows) and the values it can be sorted by. Triggers keep them right on every path,
-- erasure of a customer's details included.
-- The word index needs pg_trgm, which the database admin creates (infra/ops/postgres). Where it is missing, search still
-- works by reading the rows, and the indexes can be added later (the two statements at the end of this file).
do $$
begin
    create extension if not exists pg_trgm;
exception when insufficient_privilege or undefined_file then
    raise notice 'pg_trgm is not available: order search runs without its word index';
end $$;

alter table customer_order
    add column search_text  text,
    add column sort_customer text,
    add column sort_sellers  text,
    add column sort_ship_to  text;

alter table shipment
    add column search_text text,
    add column list_number varchar(20),
    add column list_placed timestamptz,
    add column list_buyer  text,
    add column list_ship_to text,
    add column list_items  text,
    add column list_count  int,
    add column list_total  bigint;

-- An amount and a date in the ways the tables and exports write them, so either can be typed into the search box.
create function search_money(minor bigint) returns text language sql as $$
    select to_char(minor / 100.0, 'FM999999999990.00') || ' $' || to_char(minor / 100.0, 'FM999,999,999,990.00')
$$;
create function search_day(at timestamptz) returns text language sql as $$
    select coalesce(to_char(at at time zone 'UTC', 'YYYY-MM-DD "|" Mon FMDD, YYYY "|" FMDD Mon YYYY "|" MM/DD/YYYY "|" FMMonth YYYY'), '')
$$;

create function customer_order_search() returns trigger language plpgsql as $$
declare
    sellers text;
begin
    select string_agg(distinct seller_name, ', ') into sellers from shipment where order_id = new.id;
    new.sort_customer := nullif(lower(new.ship_to ->> 'fullName'), '');
    new.sort_sellers := nullif(lower(sellers), '');
    new.sort_ship_to := nullif(lower(concat_ws(', ', new.ship_to ->> 'city', new.ship_to ->> 'state')), '');
    new.search_text := lower(concat_ws(' | ', new.number, new.ship_to ->> 'fullName', sellers, new.sort_ship_to,
            replace(new.status, '_', ' '), new.status, search_money(new.total_minor), search_day(new.placed_at),
            new.customer_id));
    return new;
end $$;

create trigger customer_order_search before insert or update of number, ship_to, status, total_minor, placed_at
    on customer_order for each row execute function customer_order_search();

create function shipment_search() returns trigger language plpgsql as $$
declare
    o record;
    l record;
begin
    select number, placed_at, ship_to into o from customer_order where id = new.order_id;
    select string_agg(title, ', ' order by line_no) as titles, coalesce(sum(quantity), 0) as units,
           coalesce(sum(unit_price_minor * quantity + tax_minor - discount_minor), 0) as amount
    into l from order_line where shipment_id = new.id;
    new.list_number := o.number;
    new.list_placed := o.placed_at;
    new.list_buyer := nullif(lower(o.ship_to ->> 'fullName'), '');
    new.list_ship_to := nullif(lower(concat_ws(', ', o.ship_to ->> 'city', o.ship_to ->> 'state')), '');
    new.list_items := nullif(lower(l.titles), '');
    new.list_count := l.units;
    new.list_total := l.amount + new.shipping_minor;
    new.search_text := lower(concat_ws(' | ', o.number, o.ship_to ->> 'fullName', new.list_ship_to, l.titles,
            replace(new.status, '_', ' '), new.status, replace(new.fulfilment_type, '_', ' '), new.tracking_number,
            search_money(new.list_total), search_day(o.placed_at), new.id::text));
    return new;
end $$;

create trigger shipment_search before insert or update on shipment for each row execute function shipment_search();

-- A change on one table refreshes the rows that copy from it.
create function shipment_touches_order() returns trigger language plpgsql as $$
begin
    update customer_order set number = number where id = new.order_id;
    return null;
end $$;
create trigger shipment_touches_order after insert or update of seller_name on shipment
    for each row execute function shipment_touches_order();

create function order_touches_shipments() returns trigger language plpgsql as $$
begin
    update shipment set seq = seq where order_id = new.id;
    return null;
end $$;
create trigger order_touches_shipments after update of ship_to, placed_at on customer_order
    for each row when (old.ship_to is distinct from new.ship_to or old.placed_at is distinct from new.placed_at)
    execute function order_touches_shipments();

create function line_touches_shipment() returns trigger language plpgsql as $$
begin
    update shipment set seq = seq where id = new.shipment_id;
    return null;
end $$;
create trigger line_touches_shipment
    after insert or update of title, quantity, unit_price_minor, tax_minor, discount_minor, shipment_id on order_line
    for each row execute function line_touches_shipment();

update customer_order set number = number;
update shipment set seq = seq;

create index customer_order_placed on customer_order (placed_at desc);
create index customer_order_total_sort on customer_order (total_minor);
create index customer_order_customer_sort on customer_order (sort_customer);
create index shipment_seller_placed on shipment (seller_org_id, list_placed desc);
create index shipment_seller_total on shipment (seller_org_id, list_total);

do $$
begin
    if exists (select 1 from pg_extension where extname = 'pg_trgm') then
        create index customer_order_search_text on customer_order using gin (search_text gin_trgm_ops);
        create index shipment_search_text on shipment using gin (search_text gin_trgm_ops);
    end if;
end $$;
