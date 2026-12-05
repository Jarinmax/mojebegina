-- Fotky na e-shop: soubory nahrané asistentem (Lucie 5. 12. 2026).
-- Statické soubory zůstávají v public/fotky-eshop; tyhle leží v privátním Blobu.
CREATE TABLE IF NOT EXISTS media_uploads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_key text NOT NULL,
  filename text NOT NULL,
  storage_key text NOT NULL UNIQUE,
  mime_type text NOT NULL,
  size_bytes integer NOT NULL,
  sha256 text NOT NULL,
  uploaded_by_user_id text,
  uploaded_by_name text,
  uploaded_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS media_uploads_group_idx ON media_uploads (group_key);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS media_uploads_group_sha_key ON media_uploads (group_key, sha256);
