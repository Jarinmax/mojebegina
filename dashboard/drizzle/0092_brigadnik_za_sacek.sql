-- Odměna za hotový sáček 500 ml (Lucie 5. 12. 2026): Jirka Blahout 7 Kč.
ALTER TABLE helpers ADD COLUMN IF NOT EXISTS pay_per_sacek_kc integer;
--> statement-breakpoint
UPDATE helpers SET pay_per_sacek_kc = 7 WHERE pay_per_begina_kc IS NOT NULL AND pay_per_sacek_kc IS NULL AND name ILIKE 'Jirka Blahout%';
