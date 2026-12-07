// Objednávka za zákazníka (Jarin 7. 12. 2026): obchodník (Jarda) zadá
// objednávku na begina.cz za zákazníka, který na e-shop sám nejde. Z karty
// leadu / zákazníka v MojeBegina se vydá krátkodobý podepsaný „pas
// obchodníka“ (stejný klíč jako pas „Objednat znovu“, jiná verze v:2).
// Pokladna podle něj předvyplní údaje zákazníka a objednávku zapíše
// k leadu (provize), ke kartě a s poznámkou, kdo ji zadal. Zákazníkovi
// přijde běžné potvrzení s QR kódem k platbě převodem.
import { createHmac, timingSafeEqual } from "node:crypto";
import { asc, eq } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "@/lib/db/schema";
import { findCardByIco, splitRegisteredAddress, type HandoffPrefill } from "./customerHandoff";

type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

export const SELLER_HANDOFF_TTL_MS = 12 * 60 * 60 * 1000;

export type SellerHandoffPayload = {
  v: 2;
  /** obchodník (Neon Auth user id) */
  s: string;
  /** lead, za který se objednává (provize); null = jen karta zákazníka */
  l: string | null;
  /** karta zákazníka; null = lead bez karty */
  o: string | null;
  iat: number;
  exp: number;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function sign(body: string, secret: string): string {
  return createHmac("sha256", secret).update(`seller|${body}`).digest("base64url");
}

export function signSellerHandoff(
  input: { sellerUserId: string; leadId: string | null; organizationId: string | null },
  secret: string,
  now: number = Date.now()
): string {
  if (!input.leadId && !input.organizationId) throw new Error("Pas obchodníka potřebuje lead nebo kartu.");
  const payload: SellerHandoffPayload = { v: 2, s: input.sellerUserId, l: input.leadId, o: input.organizationId, iat: now, exp: now + SELLER_HANDOFF_TTL_MS };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body, secret)}`;
}

/** Ověří podpis a platnost pasu obchodníka; cokoli jiného (i pas „Objednat znovu“) = null. */
export function verifySellerHandoff(token: unknown, secret: string, now: number = Date.now()): SellerHandoffPayload | null {
  if (typeof token !== "string" || token.length > 1000) return null;
  const [body, sig, extra] = token.split(".");
  if (!body || !sig || extra !== undefined) return null;
  const expected = Buffer.from(sign(body, secret), "base64url");
  let given: Buffer;
  try {
    given = Buffer.from(sig, "base64url");
  } catch {
    return null;
  }
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  let p: SellerHandoffPayload;
  try {
    p = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (
    p?.v !== 2 ||
    typeof p.s !== "string" ||
    !p.s ||
    (p.l !== null && (typeof p.l !== "string" || !UUID.test(p.l))) ||
    (p.o !== null && (typeof p.o !== "string" || !UUID.test(p.o))) ||
    (!p.l && !p.o) ||
    typeof p.exp !== "number" ||
    typeof p.iat !== "number" ||
    now > p.exp ||
    p.iat > now + 60_000
  ) {
    return null;
  }
  return p;
}

/** Údaje zákazníka pro pokladnu z leadu / karty. null = lead i karta zmizely. */
export async function loadSellerPrefill(db: Db, payload: SellerHandoffPayload): Promise<HandoffPrefill | null> {
  const [lead] = payload.l
    ? await db
        .select({
          id: schema.leads.id,
          companyName: schema.leads.companyName,
          contactName: schema.leads.contactName,
          contactPhone: schema.leads.contactPhone,
          contactEmail: schema.leads.contactEmail,
          address: schema.leads.address,
          ico: schema.leads.ico,
          convertedOrganizationId: schema.leads.convertedOrganizationId,
        })
        .from(schema.leads)
        .where(eq(schema.leads.id, payload.l))
        .limit(1)
    : [];
  if (payload.l && !lead) return null;

  const orgId = payload.o ?? lead?.convertedOrganizationId ?? (await findCardByIco(db, lead?.ico));
  const [org] = orgId
    ? await db
        .select({
          id: schema.organizations.id,
          name: schema.organizations.name,
          billingName: schema.organizations.billingName,
          ico: schema.organizations.ico,
          dic: schema.organizations.dic,
          registeredAddress: schema.organizations.registeredAddress,
        })
        .from(schema.organizations)
        .where(eq(schema.organizations.id, orgId))
        .limit(1)
    : [];
  if (!lead && !org) return null;

  const locations = org
    ? await db
        .select({
          id: schema.locations.id,
          label: schema.locations.label,
          street: schema.locations.street,
          city: schema.locations.city,
          zip: schema.locations.zip,
          contactName: schema.locations.contactName,
          contactPhone: schema.locations.contactPhone,
          isDefault: schema.locations.isDefaultDelivery,
        })
        .from(schema.locations)
        .where(eq(schema.locations.organizationId, org.id))
        .orderBy(asc(schema.locations.createdAt))
    : [];

  const [seller] = await db
    .select({ name: schema.userProfiles.name })
    .from(schema.userProfiles)
    .where(eq(schema.userProfiles.userId, payload.s))
    .limit(1);

  const companyName = org ? (org.billingName?.trim() || org.name) : lead?.companyName?.trim() || null;
  const ico = (org?.ico ?? lead?.ico ?? "").replace(/\s+/g, "");
  return {
    organizationId: org?.id ?? null,
    company: companyName && /^\d{8}$/.test(ico) ? { name: companyName, ico, dic: org?.dic ?? null } : null,
    registered: splitRegisteredAddress(org?.registeredAddress ?? lead?.address ?? null),
    contact: {
      name: lead?.contactName ?? null,
      email: lead?.contactEmail ?? null,
      phone: lead?.contactPhone ?? null,
    },
    locations: locations
      .filter((l) => l.street && l.city && l.zip)
      .map((l) => ({ ...l, isDefault: l.isDefault === true }))
      .sort((a, b) => Number(b.isDefault) - Number(a.isDefault)),
    seller: { userId: payload.s, name: seller?.name ?? null, leadId: lead?.id ?? null },
  };
}
