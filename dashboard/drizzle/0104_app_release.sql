-- Lucie 11. 12. 2026: poslední nasazená verze — otevřené stránky se podle ní samy obnoví.
CREATE TABLE IF NOT EXISTS app_release (
  id int PRIMARY KEY DEFAULT 1,
  version text NOT NULL,
  deployed_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT app_release_single CHECK (id = 1)
);
