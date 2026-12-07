import "server-only";
// Objednávka za zákazníka (Jarin 7. 12. 2026): z karty leadu / zákazníka vydá
// pas obchodníka a pošle ho do košíku e-shopu (pas je za „#“, prohlížeč ho
// neposílá na server ani v Refereru — stejně jako „Objednat znovu“).
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { leads, organizations } from "@/lib/db/schema";
import { requireCrmContext } from "@/lib/data/leads";
import { handoffSecret } from "@/lib/eshop/customerHandoff";
import { signSellerHandoff } from "@/lib/eshop/sellerHandoff";
import { eshopAbsoluteUrl } from "@/lib/eshop/paths";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function sellerHandoffRedirect(request: Request, target: { leadId?: string; organizationId?: string }): Promise<NextResponse> {
  const id = target.leadId ?? target.organizationId ?? "";
  if (!UUID_RE.test(id)) return new NextResponse("Nenalezeno", { status: 404 });
  let ctx;
  try {
    ctx = await requireCrmContext();
  } catch {
    return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(new URL(request.url).pathname)}`, request.url));
  }

  let leadId: string | null = null;
  let organizationId: string | null = null;
  if (target.leadId) {
    const [lead] = await db.select({ id: leads.id, org: leads.convertedOrganizationId }).from(leads).where(eq(leads.id, target.leadId)).limit(1);
    if (!lead) return new NextResponse("Kontakt nebyl nalezen.", { status: 404 });
    leadId = lead.id;
    organizationId = lead.org;
  } else {
    const [org] = await db.select({ id: organizations.id }).from(organizations).where(eq(organizations.id, id)).limit(1);
    if (!org) return new NextResponse("Zákazník nebyl nalezen.", { status: 404 });
    organizationId = org.id;
    // provize: lead, ze kterého zákazník vznikl
    const [lead] = await db.select({ id: leads.id }).from(leads).where(eq(leads.convertedOrganizationId, org.id)).limit(1);
    leadId = lead?.id ?? null;
  }

  const secret = handoffSecret();
  if (!secret) return new NextResponse("Objednávání za zákazníka teď není dostupné.", { status: 503 });
  const token = signSellerHandoff({ sellerUserId: ctx.userId, leadId, organizationId }, secret);
  const origin = new URL(request.url).origin;
  return NextResponse.redirect(`${eshopAbsoluteUrl(origin, "/kosik")}#prevzit=${token}`, 303);
}
