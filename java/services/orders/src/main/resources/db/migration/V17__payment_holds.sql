-- The deadline of the card hold that pays for an order: money not taken by then can no longer be taken.
create table order_payment_hold (
    order_id       uuid primary key references customer_order (id),
    deadline       timestamptz not null,
    warned_days    int,                          -- the closest warning already sent (days before the deadline)
    next_check_at  timestamptz not null,
    closed         boolean not null default false -- nothing left to watch
);
create index order_payment_hold_due on order_payment_hold (next_check_at) where not closed;
