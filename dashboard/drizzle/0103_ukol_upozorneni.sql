-- Lucie 11. 12. 2026: komu přijde upozornění do mobilu, když Jarda úkol splní (jarin | lucie | oba).
ALTER TABLE work_tasks ADD COLUMN notify_on_done text NOT NULL DEFAULT 'jarin';
--> statement-breakpoint
ALTER TABLE work_tasks ADD CONSTRAINT work_tasks_notify_on_done_check CHECK (notify_on_done IN ('jarin','lucie','oba'));
--> statement-breakpoint
-- Úkol Lost & Found zadala Lucie 11. 12. — upozornění jen jí.
UPDATE work_tasks SET notify_on_done = 'lucie' WHERE title = 'Lost & Found: doplnit na kartu leadu jméno a příjmení zákazníka';
