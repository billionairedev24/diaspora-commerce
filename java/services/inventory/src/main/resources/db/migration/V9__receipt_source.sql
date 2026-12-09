-- Where the units of a goods receipt came from: bought locally, stock already on hand, or imported from another
-- country, with the supplier as free text (until suppliers are set up) and the country of origin. One row per receipt;
-- each lot links to it through its receipt_ref. This migration only adds a table: it moves no stock.

create table receipt_source (
    owner_org      varchar(80)  not null,
    receipt_ref    varchar(80)  not null,
    kind           varchar(20)  not null check (kind in ('LOCAL_PURCHASE', 'ON_HAND', 'IMPORT', 'OTHER')),
    supplier_name  varchar(120),
    origin_country char(2)      check (origin_country ~ '^[A-Z]{2}$'),
    recorded_by    varchar(120) not null,
    recorded_at    timestamptz  not null,
    primary key (owner_org, receipt_ref)
);
