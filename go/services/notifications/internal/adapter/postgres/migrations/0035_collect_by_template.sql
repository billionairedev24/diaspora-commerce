-- Card holds: the seller is told when an order must be collected by, before it is cancelled.
INSERT INTO template (key, locale, channel, version, category, subject, body_html, body_text) VALUES
('seller.order.collect_by', 'en', 'email', (SELECT coalesce(max(version), 0) + 1 FROM template t WHERE t.key = 'seller.order.collect_by' AND t.locale = 'en' AND t.channel = 'email'), 'transactional',
 'Order {{.orderNumber}} must be collected by {{.deadlineText}}',
 '{{define "preheader"}}If it is not collected in time the order is cancelled.{{end}}
<h1>Collect order {{.orderNumber}} by {{.deadlineText}}</h1>
<p>The shopper''s card is only held for a few days. If this order has not been collected by <strong>{{.deadlineText}}</strong>, it is cancelled, the shopper is not charged and you are not paid for it.</p>
{{button .actionUrl "Open the order"}}',
 'Order {{.orderNumber}} must be collected by {{.deadlineText}}.

The shopper''s card is only held for a few days. If it has not been collected by then, the order is cancelled, the shopper is not charged and you are not paid for it.

Open the order: {{.actionUrl}}'),
('seller.order.collect_by', 'en', 'push', (SELECT coalesce(max(version), 0) + 1 FROM template t WHERE t.key = 'seller.order.collect_by' AND t.locale = 'en' AND t.channel = 'push'), 'transactional',
 'Collect {{.orderNumber}} by {{.deadlineText}}',
 '',
 'If it is not collected in time, the order is cancelled.');
