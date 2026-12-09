-- A staff invitation can carry more than one platform role: the main role stays on staff_invitation.role_key, the
-- others are granted with it when the invitation is accepted.
create table staff_invitation_role (
    invitation_id uuid        not null references staff_invitation (id) on delete cascade,
    role_key      varchar(80) not null references role (key),
    position      integer     not null default 0,
    primary key (invitation_id, role_key)
);
