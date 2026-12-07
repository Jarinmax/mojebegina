// Jarin 7. 12. 2026: „⏰ Připomeň mi za 5 minut“ — vrátí kalendářovou událost, kterou
// telefon nabídne přidat; v čase hovoru zazvoní upozornění s číslem zákazníka.
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { leads } from "@/lib/db/schema";
import { requireCrmContext } from "@/lib/data/leads";
import { callReminderIcs } from "@/lib/obchod/callReminderIcs";

export const dynamic = "force-dynamic";

export async function GET(request: Request, ctx: RouteContext<"/rizeni-firmy/obchod/leady/[id]/pripominka">) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new NextResponse("Nenalezeno", { status: 404 });
  try {
    await requireCrmContext();
  } catch {
    return new NextResponse("Nejdřív se přihlas do MojeBegina.", { status: 403 });
  }
  const [lead] = await db
    .select({ companyName: leads.companyName, contactName: leads.contactName, phone: leads.contactPhone })
    .from(leads)
    .where(eq(leads.id, id))
    .limit(1);
  if (!lead) return new NextResponse("Lead nebyl nalezen.", { status: 404 });
  const minRaw = Number(new URL(request.url).searchParams.get("min") ?? "5");
  const minutes = Number.isFinite(minRaw) && minRaw >= 1 && minRaw <= 240 ? Math.round(minRaw) : 5;
  const origin = new URL(request.url).origin;
  const ics = callReminderIcs({
    leadId: id,
    name: lead.contactName || lead.companyName || "zákazník",
    phone: lead.phone,
    cardUrl: `${origin}/rizeni-firmy/obchod/leady/${id}`,
    now: new Date(),
    minutes,
  });
  return new NextResponse(ics, {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": `inline; filename="zavolat-znovu.ics"`,
      "cache-control": "private, no-store",
    },
  });
}
