-- Internal staff emails for seller and provider applications (seller.application.assigned / .escalated): the seller
-- service names the staff to tell; the applicant never receives these. English only, like the staff console.
INSERT INTO template (key, locale, channel, version, category, subject, body_html, body_text) VALUES
('staff.application.assigned', 'en', 'email', (SELECT coalesce(max(version), 0) + 1 FROM template t WHERE t.key = 'staff.application.assigned' AND t.locale = 'en' AND t.channel = 'email'), 'transactional',
 'Application {{.reference}} {{.headline}}',
 '{{define "preheader"}}{{.displayName}}: application {{.reference}} {{.headline}}.{{end}}
<h1>Application {{.reference}} {{.headline}}</h1>
<p><strong>{{.displayName}}</strong>{{if .actorName}} · from {{.actorName}}{{end}}</p>
{{if .note}}<p>Note: {{.note}}</p>{{end}}
{{button .applicationUrl "Open the application"}}
<p><small>You receive this because you review applications in the AfroTransact staff console.</small></p>',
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
