-- A pickup order is not "arriving": its confirmation says it will be ready to collect, and that we email when it is ready.
-- Next version of each English order.confirmed template (email and SMS); the wording only changes when {{.pickupOnly}} is set.
INSERT INTO template (key, locale, channel, version, category, subject, body_html, body_text)
SELECT t.key, t.locale, t.channel, t.version + 1, t.category, t.subject,
  replace(replace(t.body_html,
    '{{.total}}, arriving {{.estimatedDelivery}}.',
    '{{if .pickupOnly}}{{.total}}, ready to collect {{.estimatedDelivery}}.{{else}}{{.total}}, arriving {{.estimatedDelivery}}.{{end}}'),
    'Arriving <strong>{{.estimatedDelivery}}</strong>; we''ll email you as each package ships.',
    '{{if .pickupOnly}}It will be ready to collect <strong>{{.estimatedDelivery}}</strong>; we''ll email you as soon as it is ready for pickup.{{else}}Arriving <strong>{{.estimatedDelivery}}</strong>; we''ll email you as each package ships.{{end}}'),
  replace(replace(t.body_text,
    'Arriving {{.estimatedDelivery}}.',
    '{{if .pickupOnly}}Ready to collect {{.estimatedDelivery}}.{{else}}Arriving {{.estimatedDelivery}}.{{end}}'),
    'arriving {{.estimatedDelivery}}.',
    '{{if .pickupOnly}}ready to collect {{.estimatedDelivery}}.{{else}}arriving {{.estimatedDelivery}}.{{end}}')
FROM template t
WHERE t.key = 'order.confirmed' AND t.locale = 'en'
  AND t.version = (SELECT max(version) FROM template x WHERE x.key = t.key AND x.locale = t.locale AND x.channel = t.channel);
