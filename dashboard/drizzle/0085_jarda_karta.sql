-- Jarda Blahout dostane vlastní kartu úkolů jako brigádníci (Jarin 3. 12. 2026):
-- procenta, podržení „Hotovo“, povinná fotka, upozornění Jarinovi po splnění.
-- Odměna 0 Kč/den (Jarda není placen přes kartu brigádníka). Jen jednou.
INSERT INTO helpers (name, token, daily_rate_kc, active, supervisor_user_id)
SELECT 'Jarda Blahout (bistro)', md5(random()::text || clock_timestamp()::text), 0, true, 'de1d8bf9-460a-4ad7-8f67-9d7e43f2eb2c'
WHERE NOT EXISTS (SELECT 1 FROM helpers WHERE name = 'Jarda Blahout (bistro)');
