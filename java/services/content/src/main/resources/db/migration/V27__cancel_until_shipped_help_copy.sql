-- Customers can self-cancel regular orders until shipped (before carrier/driver handoff or pickup ready).
update help_article
set sections = (
    select jsonb_agg(
        case
            when elem->>'heading' = 'Costs & cancelling before packing' then jsonb_build_object(
                'heading', 'Costs & cancelling before shipment',
                'body', replace(elem->>'body', 'before they are packed', 'before they are shipped')
            )
            else elem
        end
    )
    from jsonb_array_elements(sections) as elem
),
updated_at = now()
where slug = 'shipping'
  and jsonb_typeof(sections) = 'array'
  and sections::text like '%before they are packed%';
