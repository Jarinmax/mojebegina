// Jeden vstup pro oba pasy z MojeBegina: „Objednat znovu“ (člen karty, v:1)
// a „Objednat za zákazníka“ (obchodník, v:2 — Jarin 7. 12. 2026).
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type * as schema from "@/lib/db/schema";
import { handoffSecret, loadHandoffPrefill, verifyHandoff, type HandoffPayload, type HandoffPrefill } from "./customerHandoff";
import { loadSellerPrefill, verifySellerHandoff, type SellerHandoffPayload } from "./sellerHandoff";

type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

export type ResolvedHandoff =
  | { kind: "member"; payload: HandoffPayload; prefill: HandoffPrefill }
  | { kind: "seller"; payload: SellerHandoffPayload; prefill: HandoffPrefill };

export async function resolveHandoffToken(db: Db, token: string | null | undefined): Promise<ResolvedHandoff | null> {
  if (!token) return null;
  const secret = handoffSecret();
  if (!secret) return null;
  const member = verifyHandoff(token, secret);
  if (member) {
    const prefill = await loadHandoffPrefill(db, member);
    return prefill ? { kind: "member", payload: member, prefill } : null;
  }
  const seller = verifySellerHandoff(token, secret);
  if (seller) {
    const prefill = await loadSellerPrefill(db, seller);
    return prefill ? { kind: "seller", payload: seller, prefill } : null;
  }
  return null;
}
