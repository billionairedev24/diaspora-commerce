-- Automatic payouts: settings (one row), changes waiting for a second person, every change made, each scheduled run and
-- what it decided for each seller. Nothing pays until staff switch report_only off and the mode to AUTOMATIC.
create table payout_automation (
    id                 int primary key check (id = 1),
    mode               varchar(12)  not null check (mode in ('ON_REQUEST', 'AUTOMATIC')),
    report_only        boolean      not null,
    cron               varchar(60)  not null,
    zone               varchar(60)  not null,
    minimum_minor      bigint       not null check (minimum_minor > 0),
    review_limit_minor bigint       check (review_limit_minor > 0),
    new_seller_days    int          not null check (new_seller_days between 0 and 365),
    bank_change_days   int          not null check (bank_change_days between 0 and 90),
    skip_disputes      boolean      not null,
    last_run_at        timestamptz  not null,
    updated_by         varchar(120) not null,
    updated_at         timestamptz  not null,
    version            bigint       not null default 0
);
insert into payout_automation (id, mode, report_only, cron, zone, minimum_minor, review_limit_minor, new_seller_days,
                               bank_change_days, skip_disputes, last_run_at, updated_by, updated_at)
values (1, 'ON_REQUEST', true, '0 0 9 * * MON', 'America/Chicago', 2500, 250000, 30, 3, true, now(), 'system', now());

create table payout_automation_change (
    id          uuid primary key,
    changed_by  varchar(120) not null,
    approved_by varchar(120),
    changed_at  timestamptz  not null,
    reason      text         not null,
    before      jsonb        not null,
    after       jsonb        not null
);

create table payout_automation_proposal (
    id           uuid primary key,
    proposed_by  varchar(120) not null,
    proposed_at  timestamptz  not null,
    reason       text         not null,
    proposed     jsonb        not null,
    base_version bigint       not null,
    status       varchar(10)  not null check (status in ('PENDING', 'APPROVED', 'REJECTED')),
    decided_by   varchar(120),
    decided_at   timestamptz,
    check (status <> 'APPROVED' or decided_by <> proposed_by)
);
create unique index payout_automation_one_pending on payout_automation_proposal ((1)) where status = 'PENDING';

create table payout_run (
    id          uuid primary key,
    started_at  timestamptz not null,
    finished_at timestamptz,
    report_only boolean     not null
);
create table payout_run_item (
    run_id       uuid        not null references payout_run (id),
    org_id       varchar(80) not null,
    outcome      varchar(12) not null check (outcome in ('PAY', 'REVIEW', 'SKIP', 'FAILED')),
    reason       varchar(40),
    amount_minor bigint      not null,
    request_id   uuid,
    primary key (run_id, org_id)
);

-- Which payout requests the job made. review_reason null means the job sends it itself; otherwise a person decides.
create table payout_auto (
    request_id    uuid primary key references payout_request (id),
    review_reason varchar(40),
    -- The Stripe account the payout was decided for: the job never sends it from another one.
    account       varchar(80) not null,
    created_at    timestamptz not null
);

create table payout_seller_choice (
    org_id        varchar(80) primary key,
    choice        varchar(12) not null check (choice in ('FOLLOW', 'AUTOMATIC', 'ON_REQUEST')),
    blocked       boolean     not null default false,
    blocked_reason text,
    updated_by    varchar(120) not null,
    updated_at    timestamptz not null
);

-- The bank account last seen on the seller's Stripe account, to wait a few days after it changes.
create table payout_destination (
    org_id      varchar(80)  primary key,
    destination varchar(120) not null,
    changed_at  timestamptz
);
create index payout_request_open on payout_request (status, requested_at) where status = 'IN_TRANSIT';
-- Backstop against paying twice: a seller has at most one automatic payout waiting to be sent or decided, whatever the
-- code does. (The one-request-a-day index and the unique Stripe payout id apply as well.)
create unique index payout_request_one_open_automatic on payout_request (org_id)
    where requested_by = 'system:auto-payout' and status in ('REQUESTED', 'HELD');
