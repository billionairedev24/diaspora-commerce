-- Internal staff emails for delivery quotes: a shopper asked for a quote, a request was assigned, or it was escalated. The orders
-- service names the staff to tell (the delivery quote settings); the shopper never receives these. English only, like the staff console.
INSERT INTO template (key, locale, channel, version, category, subject, body_html, body_text) VALUES
('staff.delivery_quote.new', 'en', 'email', (SELECT coalesce(max(version), 0) + 1 FROM template t WHERE t.key = 'staff.delivery_quote.new' AND t.locale = 'en' AND t.channel = 'email'), 'transactional',
 'New delivery quote request {{.reference}}',
 '{{define "preheader"}}A shopper is waiting for a delivery price to {{.place}}.{{end}}
<h1>A shopper asked for a delivery quote</h1>
<p>Request <strong>{{.reference}}</strong> for delivery to <strong>{{.place}}</strong> is waiting in the Delivery quotes queue.</p>
{{button .quoteUrl "Open the request"}}
<p><small>You receive this because you are set up to hear about new delivery quote requests.</small></p>',
 'A shopper asked for a delivery quote.

Request {{.reference}} for delivery to {{.place}} is waiting in the Delivery quotes queue.

Open the request: {{.quoteUrl}}'),
('staff.delivery_quote.assigned', 'en', 'email', (SELECT coalesce(max(version), 0) + 1 FROM template t WHERE t.key = 'staff.delivery_quote.assigned' AND t.locale = 'en' AND t.channel = 'email'), 'transactional',
 'Delivery quote {{.reference}} was assigned to you',
 '{{define "preheader"}}{{.reference}}: delivery to {{.place}}.{{end}}
<h1>Delivery quote {{.reference}} was assigned to you</h1>
<p>Delivery to <strong>{{.place}}</strong>{{if .byName}} · from {{.byName}}{{end}}.</p>
{{if .note}}<p>Note: {{.note}}</p>{{end}}
{{button .quoteUrl "Open the request"}}
<p><small>You receive this because a delivery quote request was given to you.</small></p>',
 'Delivery quote {{.reference}} was assigned to you.

Delivery to {{.place}}{{if .byName}} · from {{.byName}}{{end}}.
{{if .note}}Note: {{.note}}
{{end}}
Open the request: {{.quoteUrl}}'),
('staff.delivery_quote.escalated', 'en', 'email', (SELECT coalesce(max(version), 0) + 1 FROM template t WHERE t.key = 'staff.delivery_quote.escalated' AND t.locale = 'en' AND t.channel = 'email'), 'transactional',
 'Escalated: delivery quote {{.reference}} needs attention',
 '{{define "preheader"}}{{.reference}} was escalated (level {{.level}}).{{end}}
<h1>Delivery quote {{.reference}} was escalated</h1>
<p>A shopper has waited too long for a price to <strong>{{.place}}</strong> (escalation level {{.level}}){{if .assignedTo}}. It is with {{.assignedTo}}{{end}}.</p>
{{if .note}}<p>Reason: {{.note}}</p>{{end}}
{{button .quoteUrl "Open the request"}}
<p><small>You receive this because escalations of delivery quotes come to you.</small></p>',
 'Delivery quote {{.reference}} was escalated (level {{.level}}).

A shopper has waited too long for a price to {{.place}}{{if .assignedTo}}. It is with {{.assignedTo}}{{end}}.
{{if .note}}Reason: {{.note}}
{{end}}
Open the request: {{.quoteUrl}}');
