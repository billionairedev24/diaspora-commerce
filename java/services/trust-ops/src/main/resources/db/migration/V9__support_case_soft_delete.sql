-- Deleting a support case hides it and keeps it: who deleted it, when, why, and the status restoring brings back.
alter table support_case add column deleted_at timestamptz;
alter table support_case add column deleted_by varchar(120);
alter table support_case add column delete_reason varchar(300);
alter table support_case add column deleted_from varchar(20);
alter table support_case drop constraint support_case_status_check;
alter table support_case add constraint support_case_status_check
    check (status in ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'DELETED'));
