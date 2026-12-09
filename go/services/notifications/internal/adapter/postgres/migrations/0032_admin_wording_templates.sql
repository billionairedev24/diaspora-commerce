-- Admin wording: the admin console is the admin console, and the people who work in it are admins. New versions of the
-- admin invitation email and the application assigned / escalated emails (each INSERT is the next version of its key).
INSERT INTO template (key, locale, channel, version, category, subject, body_html, body_text) VALUES
('account.staff_invitation', 'en', 'email', (SELECT coalesce(max(version), 0) + 1 FROM template t WHERE t.key = 'account.staff_invitation' AND t.locale = 'en' AND t.channel = 'email'), 'transactional',
 '{{.inviterName}} invited you to join AfroTransact admins',
 '{{define "preheader"}}Choose your password within {{.expiresInHours}} hours to open the admin console.{{end}}
<h1>Welcome to AfroTransact, {{.firstName}}</h1>
<p>{{.inviterName}} invited you to the AfroTransact admin console as <strong>{{.roleName}}</strong>.</p>
<p>Open the link to choose your own password. It works once and expires in {{.expiresInHours}} hours. The first time you sign in you will also set up two-step verification.</p>
{{button .acceptUrl "Choose your password"}}
<p><small>If you were not expecting this, ignore this email. No account is created until you choose a password.</small></p>',
 '{{.inviterName}} invited you to the AfroTransact admin console as {{.roleName}}.

Choose your own password within {{.expiresInHours}} hours. The link works once, and the first time you sign in you will set up two-step verification.

Choose your password: {{.acceptUrl}}

If you were not expecting this, ignore this email. No account is created until you choose a password.');

INSERT INTO template (key, locale, channel, version, category, subject, body_html, body_text) VALUES
('staff.application.assigned', 'en', 'email', (SELECT coalesce(max(version), 0) + 1 FROM template t WHERE t.key = 'staff.application.assigned' AND t.locale = 'en' AND t.channel = 'email'), 'transactional',
 'Application {{.reference}} {{.headline}}',
 '{{define "preheader"}}{{.displayName}}: application {{.reference}} {{.headline}}.{{end}}
<h1>Application {{.reference}} {{.headline}}</h1>
<p><strong>{{.displayName}}</strong>{{if .actorName}} · from {{.actorName}}{{end}}</p>
{{if .note}}<p>Note: {{.note}}</p>{{end}}
{{button .applicationUrl "Open the application"}}
<p><small>You receive this because you review applications in the AfroTransact admin console.</small></p>',
 'Application {{.reference}} {{.headline}}.

{{.displayName}}{{if .actorName}} · from {{.actorName}}{{end}}
{{if .note}}Note: {{.note}}
{{end}}
Open the application: {{.applicationUrl}}'),
('staff.application.escalated', 'en', 'email', (SELECT coalesce(max(version), 0) + 1 FROM template t WHERE t.key = 'staff.application.escalated' AND t.locale = 'en' AND t.channel = 'email'), 'transactional',
 'Escalated: application {{.reference}} needs attention',
 '{{define "preheader"}}{{.displayName}}: application {{.reference}} was escalated (level {{.level}}).{{end}}
<h1>Application {{.reference}} was escalated</h1>
<p><strong>{{.displayName}}</strong> has waited too long or nobody has taken it (escalation level {{.level}}){{if .assigneeName}}. It is with {{.assigneeName}}{{end}}.</p>
{{if .note}}<p>Reason: {{.note}}</p>{{end}}
{{button .applicationUrl "Open the application"}}
<p><small>You receive this because escalations of application reviews come to you.</small></p>',
 'Application {{.reference}} was escalated (level {{.level}}).

{{.displayName}} has waited too long or nobody has taken it{{if .assigneeName}}. It is with {{.assigneeName}}{{end}}.
{{if .note}}Reason: {{.note}}
{{end}}
Open the application: {{.applicationUrl}}');
