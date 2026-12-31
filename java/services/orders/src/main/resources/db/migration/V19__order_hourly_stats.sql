-- The dashboard reads totals kept by the hour instead of adding up every order on each visit. A job recomputes the hours
-- whose orders changed. Hours, not days, so that a day in any time zone can be put together from them.
create table order_hourly_stats (
    hour        timestamptz primary key,
    orders      bigint not null,
    gross_minor bigint not null,
    net_minor   bigint not null
);
create table order_hourly_category (
    hour     timestamptz  not null,
    category varchar(80)  not null,
    orders   bigint       not null,
    primary key (hour, category)
);
create table order_stats_watermark (
    id         int primary key check (id = 1),
    counted_to timestamptz not null
);
create index customer_order_updated on customer_order (updated_at);

insert into order_hourly_stats (hour, orders, gross_minor, net_minor)
select date_trunc('hour', created_at, 'UTC'), count(*), sum(total_minor), sum(items_minor - discount_minor)
from customer_order where status not in ('CANCELLED', 'PENDING_PAYMENT') group by 1;

insert into order_hourly_category (hour, category, orders)
select date_trunc('hour', o.created_at, 'UTC'), coalesce(nullif(l.category, ''), 'Other'), count(distinct o.id)
from order_line l join customer_order o on o.id = l.order_id
where o.status not in ('CANCELLED', 'PENDING_PAYMENT') group by 1, 2;

insert into order_stats_watermark (id, counted_to) values (1, now());
