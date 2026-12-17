-- Hide AfroTransact+ membership on the storefront until an admin enables it in Settings > Membership.
alter table membership_settings
    add column if not exists enabled boolean not null default false;
