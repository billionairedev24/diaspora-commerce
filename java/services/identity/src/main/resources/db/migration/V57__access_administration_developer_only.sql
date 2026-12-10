-- Staff accounts and access are administered by developers only: only platform.developer can invite staff, assign roles and
-- change permissions or module access. Everyone else (Super Admin, Product Owner, Auditor ...) loses the screens and the
-- permissions; identity re-reads both on every access token, so it takes effect on their next sign-in.
-- Never leave the platform without anyone who can administer staff: when nobody holds the developer role yet, the current
-- Super Admins get it (and a developer can then narrow them).
insert into user_role (user_id, role_key, granted_by)
select ur.user_id, 'platform.developer', 'migration:V57'
from user_role ur
where ur.role_key = 'platform.super_admin'
  and not exists (select 1 from user_role where role_key = 'platform.developer')
on conflict do nothing;

update module_access set level = 'NONE'
where portal = 'PLATFORM' and module_key in ('rbac', 'access') and role_key <> 'platform.developer' and level <> 'NONE';

insert into module_access (portal, module_key, role_key, level)
select 'PLATFORM', m, 'platform.developer', 'EDIT'
from (values ('rbac'), ('access')) as t (m)
where exists (select 1 from access_module where portal = 'PLATFORM' and key = t.m)
on conflict (portal, module_key, role_key) do update set level = 'EDIT'
where module_access.level in ('NONE', 'VIEW');

delete from role_permission
where permission_key in ('access:read', 'access:admin') and role_key <> 'platform.developer';

-- A direct grant is the same power by another route: keep it only for people who hold the developer role.
delete from user_permission
where permission_key in ('access:read', 'access:admin')
  and user_id not in (select user_id from user_role where role_key = 'platform.developer');
