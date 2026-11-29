"use server";

// Pokladna: firma podle IČO z ARES (29. 11. 2026, Lucie – zjednodušit nákup
// pro kavárny). Zákazník napíše IČO, doplní se název, DIČ a sídlo. Jen čtení
// veřejného registru, nic se neukládá. Platné je jen 8 číslic.
import { lookupAres } from "@/lib/eshop/ares";

export type CheckoutAresResponse =
  | { ok: true; name: string; dic: string | null; street: string; city: string; zip: string }
  | { ok: false; reason: "invalid" | "not_found" | "unavailable" };

export async function checkoutAresAction(rawIco: string): Promise<CheckoutAresResponse> {
  const ico = String(rawIco ?? "").replace(/\s+/g, "");
  if (!/^\d{8}$/.test(ico)) return { ok: false, reason: "invalid" };
  const result = await lookupAres(ico);
  if (!result.ok) return { ok: false, reason: result.reason };
  const c = result.company;
  return { ok: true, name: c.name, dic: c.dic, street: c.street, city: c.city, zip: c.zip };
}
