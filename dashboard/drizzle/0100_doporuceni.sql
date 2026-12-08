-- Doporučení kavárny kavárně (Lucie + Jarin 8. 12. 2026): každý zákazník má svůj kód,
-- nová kavárna s ním dostane 200 Kč na první objednávku, doporučující 300 Kč na další.
-- Použití kódů se počítá z objednávek (order_activity.metadata.coupons) – tady je jen
-- kód zákazníka a záznam, že doporučující dostal e-mail o odměně.
CREATE TABLE IF NOT EXISTS "eshop_referral_codes" (
  "code" text PRIMARY KEY,
  "email" text NOT NULL UNIQUE,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "eshop_referral_notices" (
  "order_id" uuid PRIMARY KEY,
  "referrer_email" text NOT NULL,
  "notified_at" timestamptz NOT NULL DEFAULT now()
);
