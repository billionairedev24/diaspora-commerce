-- Strict promo code targeting (generic vs specific user/email) and per-user/org redemption ledger.
alter table trial_campaign add column target_type varchar(16) not null default 'GENERIC'
    check (target_type in ('GENERIC', 'SPECIFIC'));
alter table trial_campaign add column allowed_user_ids jsonb not null default '[]';
alter table trial_campaign add column allowed_emails jsonb not null default '[]';

-- Verified account email from the identity token (distinct from the mutable business contact email in onboarding).
alter table application add column applicant_email varchar(320);

create table trial_campaign_redemption (
    id          uuid         primary key,
    campaign_id uuid         not null references trial_campaign (id),
    org_id      varchar(64)  not null,
    user_id     varchar(120) not null,
    email       varchar(320),
    redeemed_at timestamptz  not null,
    unique (campaign_id, user_id),
    unique (campaign_id, org_id)
);
create index trial_campaign_redemption_user_idx on trial_campaign_redemption (user_id);
