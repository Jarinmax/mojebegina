-- Smlouvy: předmět smlouvy (Lucie 6. 12. 2026: „rozděl to podle toho, co to je za přístroj“).
-- Karty ve složce se seskupí podle předmětu (Škoda Octavia, Konvektomat…). Nic se nemaže.
ALTER TABLE "contracts" ADD COLUMN IF NOT EXISTS "item" text;
