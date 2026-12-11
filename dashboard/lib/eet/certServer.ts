import "server-only";
// EET 2.0 – uložení pokladního certifikátu (Lucie 11. 12. 2026). Jen Jaroslav a Lucie.
// Nový certifikát archivuje starý (nic se nemaže). Klíč jen šifrovaně, heslo se neukládá.
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { getAuthContext } from "@/lib/data/authContext";
import { isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { eetSecret, parseP12, sealKey, validIdJednotky } from "./certCore";

export type EetCertStatus = {
  eic: string;
  idJednotky: string;
  subject: string | null;
  notAfter: string;
  uploadedAt: string;
  uploadedByName: string | null;
} | null;

export async function requireEetAdmin() {
  const ctx = await getAuthContext();
  if (!ctx || !isInvoiceIssuer(ctx)) throw new Error("EET nastavují jen Jaroslav a Lucie.");
  return ctx;
}

async function tablesExist(): Promise<boolean> {
  const rows = (await db.execute(sql`SELECT to_regclass('public.eet_certificates') IS NOT NULL AS ok`)).rows as { ok: boolean }[];
  return rows[0]?.ok === true;
}

export async function activeEetCert(): Promise<EetCertStatus> {
  if (!(await tablesExist())) return null;
  const row = (await db.execute(sql`
    SELECT eic, id_jednotky, subject, not_after, uploaded_at, uploaded_by_name
    FROM eet_certificates WHERE active ORDER BY uploaded_at DESC LIMIT 1`)).rows[0] as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    eic: String(row.eic),
    idJednotky: String(row.id_jednotky),
    subject: row.subject ? String(row.subject) : null,
    notAfter: new Date(String(row.not_after)).toISOString(),
    uploadedAt: new Date(String(row.uploaded_at)).toISOString(),
    uploadedByName: row.uploaded_by_name ? String(row.uploaded_by_name) : null,
  };
}

export async function saveEetCert(input: { file: Uint8Array; password: string; idJednotky: string; eic?: string }) {
  const ctx = await requireEetAdmin();
  if (!(await tablesExist())) throw new Error("Databáze pro EET ještě není připravená – zkuste to po nasazení.");
  const idJednotky = input.idJednotky.trim();
  if (!validIdJednotky(idJednotky)) throw new Error("Číslo evidenční jednotky má 1–9 číslic (najdete ho v DIS+ u jednotky).");
  if (input.file.byteLength === 0 || input.file.byteLength > 50_000) throw new Error("Vyberte soubor certifikátu (.p12), který stáhl z CA EET.");
  const parsed = parseP12(input.file, input.password);
  const eic = parsed.eic ?? (input.eic?.trim().toUpperCase() || "");
  if (!/^CZ\d{8,10}$/.test(eic)) throw new Error("V certifikátu jsme nenašli DIČ (EIČ) – napište ho ručně ve tvaru CZ…");
  if (parsed.notAfter.getTime() < Date.now()) throw new Error("Certifikát už je propadlý – vygenerujte nový v DIS+.");
  const keyEnc = sealKey(parsed.keyPem, eetSecret());
  // Jeden dotaz = atomicky: starý archivovat a nový vložit najednou (neon-http nemá transakce).
  await db.execute(sql`
    WITH old AS (UPDATE eet_certificates SET active = false, archived_at = now() WHERE active RETURNING id)
    INSERT INTO eet_certificates (eic, id_jednotky, cert_pem, key_enc, subject, not_before, not_after, uploaded_by_name)
    VALUES (${eic}, ${idJednotky}, ${parsed.certPem}, ${keyEnc}, ${parsed.subject}, ${parsed.notBefore.toISOString()}, ${parsed.notAfter.toISOString()}, ${ctx.name ?? ctx.email ?? null})`);
  return activeEetCert();
}
