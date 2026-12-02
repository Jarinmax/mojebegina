// Jarin 30. 11. 2026: před hovorem chce vidět, jestli už ve stejném městě
// máme zákazníka („v Českém Brodě to jde na dračku“) — silnější vyjednávací
// pozice. Zdroje: zákazníci MojeBegina s objednávkou (organizations + orders)
// a celá historie faktur z iDokladu (idoklad_archive, adresa odběratele
// i doručovací adresa). Porovnání města bez diakritiky a velikosti písmen.
import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/client";

export type NearbyCustomer = { name: string; lastAt: string | null; orders: number };

export function normalizeCity(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Praha 1…10 / Praha-Vinohrady → „praha“ (Praha bereme jako jedno město). */
function cityKey(value: string): string {
  const n = normalizeCity(value);
  if (n.startsWith("praha")) return "praha";
  return n;
}

/** Je město `city` obsažené v textové adrese (např. „Hlavní 61, 250 90 Jirny – Nové Jirny“)? */
export function addressHasCity(address: string, city: string): boolean {
  const key = cityKey(city);
  if (!key) return false;
  const a = normalizeCity(address);
  const re = new RegExp(`(^|[\\s,–-])${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[\\s,–\\d-])`);
  return re.test(a);
}

type Row = { name: string; address: string | null; city: string | null; last_at: string | Date | null; n: string | number };

export async function listCustomersInCity(city: string | null, limit = 3): Promise<NearbyCustomer[]> {
  if (!city || !city.trim()) return [];
  const key = cityKey(city);

  const result = await db.execute<Row>(sql`
    SELECT o.name AS name,
           concat_ws(' | ', o.registered_address, o.delivery_address) AS address,
           NULL::text AS city,
           max(ord.ordered_at) AS last_at,
           count(ord.id) AS n
      FROM organizations o
      JOIN orders ord ON ord.buyer_organization_id = o.id
     GROUP BY o.id
    UNION ALL
    SELECT coalesce(nullif(a.raw->'PartnerAddress'->>'NickName', ''), a.partner_name) AS name,
           NULL::text AS address,
           concat_ws(' | ', a.raw->'PartnerAddress'->>'City', a.raw->'DeliveryAddress'->>'City') AS city,
           max(a.issue_date)::timestamptz AS last_at,
           count(*) AS n
      FROM idoklad_archive a
     WHERE a.doc_kind = 'invoice'
     GROUP BY 1, 3
  `);

  const byName = new Map<string, NearbyCustomer>();
  for (const r of result.rows) {
    const cities = (r.city ?? "").split(" | ").filter(Boolean);
    const hit = r.address ? addressHasCity(r.address, city) : cities.some((c) => cityKey(c) === key);
    if (!hit || !r.name) continue;
    const name = r.name.trim();
    const lastAt = r.last_at ? new Date(r.last_at).toISOString() : null;
    const prev = byName.get(normalizeCity(name));
    const orders = Number(r.n) || 0;
    if (!prev) byName.set(normalizeCity(name), { name, lastAt, orders });
    else {
      prev.orders += orders;
      if (lastAt && (!prev.lastAt || lastAt > prev.lastAt)) prev.lastAt = lastAt;
    }
  }
  // Jen kdo u nás nakoupil za posledních 12 měsíců — starý zákazník není argument do hovoru.
  const since = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString();
  return [...byName.values()]
    .filter((c) => c.lastAt !== null && c.lastAt >= since)
    .sort((a, b) => (b.lastAt ?? "").localeCompare(a.lastAt ?? "")).slice(0, limit);
}
