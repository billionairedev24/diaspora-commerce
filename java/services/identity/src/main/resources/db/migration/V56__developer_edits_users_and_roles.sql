-- Developers remove (and add) staff roles in the staff console: Users & roles goes from VIEW to EDIT for platform.developer.
-- The role already holds access:admin (V2), which identity checks on every role change; the console also needs EDIT on the
-- module before it offers People > Remove role. First use: a migrated v1 admin arrives as Super Admin and a developer narrows it.
update module_access set level = 'EDIT'
where portal = 'PLATFORM' and module_key = 'rbac' and role_key = 'platform.developer' and level in ('NONE', 'VIEW');
