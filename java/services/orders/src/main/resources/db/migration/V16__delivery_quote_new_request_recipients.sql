-- Who is told by email when a shopper asks for a delivery quote: a role plus named people, like the escalation levels.
-- Nobody set means everyone who may agree quotes (customer care).
alter table delivery_quote_settings
    add column notify_new_role     text,
    add column notify_new_user_ids text[] not null default '{}';
