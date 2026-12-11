-- EET 2.0 (Lucie 11. 12. 2026): MojeBegina posílá tržby z Prodeje na místě (a později z pokladny bistra) do EET.
-- eet_certificates = nahraný pokladní certifikát (soukromý klíč šifrovaný AES-256-GCM, heslo k .p12 se neukládá).
-- eet_trzby = každá odeslaná/čekající tržba (nic se nemaže, opakované odeslání = nový pokus).
CREATE TABLE "eet_certificates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"eic" text NOT NULL,
	"id_jednotky" text NOT NULL,
	"cert_pem" text NOT NULL,
	"key_enc" text NOT NULL,
	"subject" text,
	"not_before" timestamp with time zone,
	"not_after" timestamp with time zone NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"uploaded_by_name" text,
	"uploaded_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX "eet_certificates_active_idx" ON "eet_certificates" ("active");
--> statement-breakpoint
CREATE TABLE "eet_trzby" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source" text NOT NULL,
	"source_id" text NOT NULL,
	"eic" text NOT NULL,
	"id_jednotky" text NOT NULL,
	"id_pokl" text NOT NULL,
	"porad_cis" text NOT NULL,
	"dat_trzby" timestamp with time zone NOT NULL,
	"celk_trzba_hal" integer NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"pok" text,
	"attempts" integer DEFAULT 0 NOT NULL,
	"last_error" text,
	"response" jsonb,
	"first_sent_at" timestamp with time zone,
	"confirmed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "eet_trzby_source_unique" UNIQUE("source","source_id"),
	CONSTRAINT "eet_trzby_status_check" CHECK ("status" IN ('pending','confirmed','error'))
);
--> statement-breakpoint
CREATE INDEX "eet_trzby_status_idx" ON "eet_trzby" ("status","created_at");
