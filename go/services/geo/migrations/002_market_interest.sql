-- People who asked to be told when AfroTransact reaches their place (the "we're not here yet" page). One row per person and place:
-- asking again updates the same row. Contact data: only staff read it (GET /v1/interest), never the public endpoint.
create table if not exists market_interest (
    id          uuid primary key,
    email       text        not null,
    name        text        not null default '',
    country     text        not null default 'US',
    region      text        not null default '',
    city        text        not null default '',
    postal_code text        not null default '',
    source      text        not null default '',
    created_at  timestamptz not null default now(),
    updated_at  timestamptz not null default now(),
    notified_at timestamptz
);
create unique index if not exists market_interest_person_place on market_interest (lower(email), country, region, lower(city));
create index if not exists market_interest_created on market_interest (created_at desc);
