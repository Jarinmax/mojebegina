import "server-only";
import { and, inArray, isNotNull, lt } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { leads } from "@/lib/db/schema";
import { ACTIVE_LEAD_STAGES } from "@/lib/data/leadValidation";
import { getUserProfiles } from "@/lib/data/userProfiles";
import { startOfPragueDay, sortOverdue, type OverdueLead } from "./overdueLeads";

/**
 * Všechny aktivní leady celého týmu, jejichž termín dalšího kontaktu byl
 * před dnešním pražským dnem. Bez kontroly oprávnění — volající (cron nebo
 * stránka po ověření vedení) za to odpovídá.
 */
export async function loadTeamOverdueLeads(now: Date = new Date()): Promise<OverdueLead[]> {
  const rows = await db
    .select({
      id: leads.id,
      companyName: leads.companyName,
      contactName: leads.contactName,
      phone: leads.contactPhone,
      city: leads.city,
      stage: leads.stage,
      ownerUserId: leads.ownerUserId,
      nextFollowUpAt: leads.nextFollowUpAt,
      nextStep: leads.nextStepNote,
    })
    .from(leads)
    .where(
      and(
        inArray(leads.stage, ACTIVE_LEAD_STAGES),
        isNotNull(leads.nextFollowUpAt),
        lt(leads.nextFollowUpAt, startOfPragueDay(now))
      )
    );
  const ownerIds = [...new Set(rows.map((r) => r.ownerUserId).filter((v): v is string => Boolean(v)))];
  const profiles = await getUserProfiles(ownerIds);
  return sortOverdue(
    rows.map((r) => {
      const profile = r.ownerUserId ? profiles.get(r.ownerUserId) : undefined;
      return {
        leadId: r.id,
        name: r.companyName || r.contactName || "Lead",
        phone: r.phone,
        city: r.city,
        stage: r.stage,
        ownerUserId: r.ownerUserId,
        ownerName: r.ownerUserId ? profile?.name ?? profile?.email ?? "Neznámý obchodník" : null,
        nextFollowUpAt: r.nextFollowUpAt as Date,
        nextStep: r.nextStep,
      };
    })
  );
}
