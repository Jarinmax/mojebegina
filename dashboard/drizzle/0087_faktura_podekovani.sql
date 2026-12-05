-- Poděkování zákazníkovi za zaplacenou fakturu (Lucie 5. 12. 2026): kdy odešlo, ať jde jen jednou.
ALTER TABLE "own_invoice_documents" ADD COLUMN IF NOT EXISTS "thanks_sent_at" timestamp with time zone;
