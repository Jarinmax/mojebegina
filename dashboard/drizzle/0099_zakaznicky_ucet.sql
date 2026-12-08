-- Přihlášení zákazníků na begina.cz (Lucie 8. 12. 2026): kód e-mailem, přihlášení
-- zapamatované v prohlížeči na rok, Můj účet. Vlastní malé tabulky – s přihlášením
-- týmu do MojeBegina nesouvisí. Ukládá se jen otisk (sha256) kódu i přihlášení.
CREATE TABLE IF NOT EXISTS "eshop_login_codes" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "email" text NOT NULL,
  "code_hash" text NOT NULL,
  "attempts" integer NOT NULL DEFAULT 0,
  "expires_at" timestamptz NOT NULL,
  "used_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "eshop_login_codes_email_idx" ON "eshop_login_codes" ("email", "created_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "eshop_customer_sessions" (
  "token_hash" text PRIMARY KEY,
  "email" text NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "last_seen_at" timestamptz NOT NULL DEFAULT now(),
  "expires_at" timestamptz NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "eshop_customer_sessions_email_idx" ON "eshop_customer_sessions" ("email");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "eshop_customer_profiles" (
  "email" text PRIMARY KEY,
  "details" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
