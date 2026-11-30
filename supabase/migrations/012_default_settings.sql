-- Platform settings must exist in EVERY deployment (admin Settings page, domain allow-list, cancellation window),
-- not only where the optional demo seed (004) was run. Idempotent: never overwrites values an admin already set.
insert into platform_settings(key, value, description) values
  ('allowed_email_domains', '', 'Comma-separated allowed college email domains. Empty = allow any (dev only).'),
  ('platform_fee_percent', '0', 'Platform fee as % of subtotal'),
  ('cancellation_cutoff_minutes', '15', 'Students cannot cancel within this many minutes of pickup'),
  ('refund_policy', 'Paid orders cancelled before preparation, or rejected by the vendor, are flagged REFUND_PENDING and refunded to the original payment method.', 'Shown to students')
on conflict (key) do nothing;
