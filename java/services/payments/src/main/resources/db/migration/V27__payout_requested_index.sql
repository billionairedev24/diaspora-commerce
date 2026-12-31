-- The dashboard adds up what was asked for in a range.
create index payout_request_requested on payout_request (requested_at);
