-- Per-plan Stripe processing fee absorption: stored on each plan in seller-service, cached per plan code
-- for offline fallback, and snapshotted immutably onto every payment line at order placement.
alter table payment_line add column absorb_card_fee boolean not null default false;

create table plan_fee_absorption (
    plan_code       varchar(80) primary key,
    absorb_card_fee boolean     not null,
    updated_at      timestamptz not null
);
