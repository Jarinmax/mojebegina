-- Upozornění z Misí na zamčený telefon (Lucie 5. 12. 2026).
-- app_kv: VAPID klíče vytvořené aplikací samotnou (nikdo je nevkládá do Vercelu).
-- mise_push_log: co už bylo odesláno, ať upozornění nechodí dvakrát.
CREATE TABLE IF NOT EXISTS app_kv (
  key text PRIMARY KEY,
  value text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS mise_push_log (
  board text NOT NULL,
  day text NOT NULL,
  task_id text NOT NULL,
  kind text NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (board, day, task_id, kind)
);
