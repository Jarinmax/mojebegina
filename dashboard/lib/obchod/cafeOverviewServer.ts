// Načtení dat pro Přehled kaváren (Jarin + Lucie 28. 11. 2026). Vidí jen Lucie a Jarin.
import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { b2bCustomerStatus } from "@/lib/db/schema";
import { getAuthContext } from "@/lib/data/authContext";
import { isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { pragueToday } from "@/lib/data/callActivityValidation";
import { loadRecipes } from "@/lib/receptury/recipesServer";
import { buildCafeOverview, CAFE_STATUSES, type CafeInvoice, type CafeStatus, type CafeStatusRow } from "./cafeOverview";

export async function requireCafeOverviewContext() {
  const ctx = await getAuthContext();
  if (!ctx || !isInvoiceIssuer(ctx)) return null;
  return ctx;
}

export async function loadCafeOverview() {
  type Row = { number: string; date: string; ico: string; name: string; lines: { name: string; quantity: number | string; totalKc: number | string }[] | null };
  const [own, archive, statusRows, orgRows, { recipes, ingredients }] = await Promise.all([
    db.execute(sql`
      SELECT number, issue_date::text AS date, coalesce(customer_ico, '') AS ico, coalesce(customer_name, '') AS name, snapshot->'lines' AS lines
      FROM own_invoice_documents
      WHERE state = 'issued' AND coalesce(snapshot->>'kind', 'invoice') = 'invoice'`),
    db.execute(sql`
      SELECT number, issue_date::date::text AS date, coalesce(partner_ico, '') AS ico, coalesce(partner_name, '') AS name,
             coalesce((SELECT jsonb_agg(jsonb_build_object('name', i->>'Name', 'quantity', (i->>'Amount')::numeric, 'totalKc', (i->'Prices'->>'TotalWithVat')::numeric))
                       FROM jsonb_array_elements(raw->'Items') i), '[]'::jsonb) AS lines
      FROM idoklad_archive
      WHERE doc_kind = 'invoice' AND coalesce(partner_ico, '') <> ''`),
    db.select().from(b2bCustomerStatus),
    db.execute(sql`SELECT id, ico, name FROM organizations WHERE coalesce(ico, '') <> ''`),
    loadRecipes(),
  ]);
  const ownRows = own.rows as Row[];
  const ownNumbers = new Set(ownRows.map((r) => r.number));
  const toInvoice = (r: Row): CafeInvoice => ({
    number: r.number,
    date: String(r.date).slice(0, 10),
    ico: String(r.ico).trim(),
    name: r.name,
    lines: (r.lines ?? []).map((l) => ({ name: String(l.name ?? ""), quantity: Number(l.quantity) || 0, totalKc: Number(l.totalKc) || 0 })),
  });
  const invoices = [...ownRows.map(toInvoice), ...(archive.rows as Row[]).filter((r) => !ownNumbers.has(r.number)).map(toInvoice)].filter((i) => i.ico);
  const statuses: CafeStatusRow[] = statusRows.map((s) => ({
    ico: s.ico,
    status: (CAFE_STATUSES as readonly string[]).includes(s.status) ? (s.status as CafeStatus) : "auto",
    seasonFrom: s.seasonFrom,
    seasonTo: s.seasonTo,
    note: s.note,
  }));
  const orgByIco = new Map((orgRows.rows as { id: string; ico: string; name: string }[]).map((o) => [o.ico.trim(), { id: o.id, name: o.name }]));
  return buildCafeOverview(invoices, statuses, orgByIco, recipes, ingredients, pragueToday(new Date()));
}

export async function saveCafeStatus(input: { ico: string; status: string; seasonFrom: number | null; seasonTo: number | null; note: string }) {
  const ctx = await requireCafeOverviewContext();
  if (!ctx) return { ok: false as const, error: "Nemáte oprávnění." };
  if (!/^\d{6,8}$/.test(input.ico)) return { ok: false as const, error: "Neplatné IČO." };
  if (!(CAFE_STATUSES as readonly string[]).includes(input.status)) return { ok: false as const, error: "Neplatný stav." };
  const month = (n: number | null) => (n !== null && Number.isInteger(n) && n >= 1 && n <= 12 ? n : null);
  const values = {
    status: input.status,
    seasonFrom: input.status === "seasonal" || input.status === "renew" ? month(input.seasonFrom) : null,
    seasonTo: input.status === "seasonal" || input.status === "renew" ? month(input.seasonTo) : null,
    note: input.note.trim().slice(0, 500) || null,
    updatedAt: new Date(),
    updatedByName: ctx.name ?? null,
  };
  await db.insert(b2bCustomerStatus).values({ ico: input.ico, ...values }).onConflictDoUpdate({ target: b2bCustomerStatus.ico, set: values });
  return { ok: true as const };
}
