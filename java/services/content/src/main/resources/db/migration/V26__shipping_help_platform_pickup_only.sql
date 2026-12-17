-- Remove seller-shop mention from the Pickup section of the shipping help article; only platform will-call counters and pickup lockers are shown.
update help_article
set sections = (
    select jsonb_agg(
        case
            when elem->>'heading' = 'Pickup' then jsonb_set(
                elem,
                '{body}',
                to_jsonb('Where offered near you, collect orders from an AfroTransact will-call counter or pickup locker—checkout notifies you when ready with your pickup code.'::text)
            )
            else elem
        end
    )
    from jsonb_array_elements(sections) as elem
),
updated_at = now()
where slug = 'shipping'
  and jsonb_typeof(sections) = 'array';
