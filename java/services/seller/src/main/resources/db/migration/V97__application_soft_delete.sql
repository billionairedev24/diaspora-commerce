-- Deleting an unfinished or rejected application hides it from the review queues and keeps it. The applicant's record
-- is untouched; an application that moves on again (submitted, reopened) comes back by itself.
alter table application add column deleted_at timestamptz;
alter table application add column deleted_by varchar(80);
alter table application add column delete_reason varchar(300);
