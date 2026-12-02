// Jarin 2. 12. 2026: u každého leadu se obchodník zeptá na doporučení
// („Znáte někoho s kavárnou/bistrem, komu by se náš systém hodil?“).
// Doporučený kontakt = nový lead zdarma (zdroj „doporučení“), s poznámkou,
// na koho se při hovoru odkázat. Termín prvního hovoru: další pracovní den 9:30
// (pravidlo „žádný aktivní lead bez termínu“).
import "server-only";
import { eq } from "drizzle-orm";
import { DateTime } from "luxon";
import { db } from "@/lib/db/client";
import { leadActivity, leads } from "@/lib/db/schema";
import { createLead, requireCrmContext } from "./leads";
import { leadDisplayName } from "./leadValidation";

export type ReferralInput = { contactName: string; contactPhone: string; companyName: string; city: string; venueType: string };

export function nextWorkdayMorning(now: Date = new Date()): Date {
  let d = DateTime.fromJSDate(now).setZone("Europe/Prague").plus({ days: 1 });
  while (d.weekday > 5) d = d.plus({ days: 1 });
  return d.set({ hour: 9, minute: 30, second: 0, millisecond: 0 }).toJSDate();
}

export async function createReferralLead(
  fromLeadId: string,
  input: ReferralInput
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const ctx = await requireCrmContext();
  if (!input.contactPhone?.trim()) return { ok: false, error: "Doplň aspoň telefon doporučeného kontaktu." };

  const [from] = await db
    .select({ companyName: leads.companyName, contactName: leads.contactName, contactEmail: leads.contactEmail, contactPhone: leads.contactPhone })
    .from(leads)
    .where(eq(leads.id, fromLeadId))
    .limit(1);
  if (!from) return { ok: false, error: "Lead nebyl nalezen." };
  const fromName = leadDisplayName(from);

  const created = await createLead({
    companyName: input.companyName ?? "",
    contactName: input.contactName ?? "",
    contactPhone: input.contactPhone,
    contactEmail: "",
    city: input.city ?? "",
    address: "",
    venueType: input.venueType ?? "",
    ico: "",
    source: "doporuceni",
  });
  if (!created.ok) return created;

  const firstCall = nextWorkdayMorning();
  await db.batch([
    db
      .update(leads)
      .set({ nextFollowUpAt: firstCall, nextStepNote: `Zavolat – doporučil(a) ${fromName}, odkázat se na něj/ni`, updatedAt: new Date() })
      .where(eq(leads.id, created.id)),
    db.insert(leadActivity).values({
      leadId: created.id,
      authorUserId: ctx.userId,
      authorName: ctx.name,
      kind: "note_added",
      body: `🤝 Doporučil(a): ${fromName}. Při hovoru se na něj/ni odkaž („volám na doporučení od…“).`,
      metadata: { referredByLeadId: fromLeadId },
    }),
    db.insert(leadActivity).values({
      leadId: fromLeadId,
      authorUserId: ctx.userId,
      authorName: ctx.name,
      kind: "note_added",
      body: `🤝 Dal(a) doporučení: ${[input.contactName, input.companyName, input.city].filter((x) => x && x.trim()).join(", ") || input.contactPhone} (nový lead).`,
      metadata: { referralLeadId: created.id },
    }),
  ]);
  return { ok: true, id: created.id };
}
