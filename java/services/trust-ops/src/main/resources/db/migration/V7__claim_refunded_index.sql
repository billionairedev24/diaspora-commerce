-- The dashboard adds up what was refunded in a range.
create index claim_refunded on claim (decided_at) where status = 'RESOLVED_REFUND';
