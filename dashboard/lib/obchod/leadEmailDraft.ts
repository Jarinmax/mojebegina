// Jarin 7. 12. 2026: návrh e-mailu z diktátu hned na kartě leadu (AI Gateway přes OIDC,
// stejný vzor jako receiptExtractionModel.ts). Nic neodesílá — jen vrátí text k úpravě.
import "server-only";
import { generateText, Output } from "ai";
import { gateway } from "@ai-sdk/gateway";
import { z } from "zod";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { leadActivity, leads } from "@/lib/db/schema";
import { requireCrmContext } from "@/lib/data/leads";
import { salesPhoneFor } from "./emailTemplates";
import { buildDraftPrompt } from "./leadEmailDraftPrompt";
import { applyGreeting, BARE_GREETING_ERROR, hasBareGreeting, normalizeGreeting, normalizeSignoff } from "./leadEmailFormat";
import { salutation } from "./salutation";
import { VENUE_TYPE_LABELS } from "@/app/rizeni-firmy/obchod/leadLabels";

export const LEAD_EMAIL_MODEL_ID = process.env.LEAD_EMAIL_MODEL?.trim() || "openai/gpt-5-mini";

const draftSchema = z.object({ subject: z.string(), body: z.string() });

export type LeadEmailDraftResult = { ok: true; subject: string; body: string } | { ok: false; error: string };

export async function draftLeadEmail(leadId: string, dictation: string, who: string | null = null): Promise<LeadEmailDraftResult> {
  const ctx = await requireCrmContext();
  const [lead] = await db.select().from(leads).where(eq(leads.id, leadId)).limit(1);
  if (!lead) return { ok: false, error: "Lead nebyl nalezen." };
  // Lucie 11. 12. 2026: oslovení vždy jménem.
  const greeting = salutation(who?.trim() || lead.contactName);
  if (hasBareGreeting(greeting)) return { ok: false, error: BARE_GREETING_ERROR };
  const notes = await db
    .select({ body: leadActivity.body })
    .from(leadActivity)
    .where(eq(leadActivity.leadId, leadId))
    .orderBy(desc(leadActivity.createdAt))
    .limit(8);
  const recentNotes = notes
    .map((n) => n.body?.trim() ?? "")
    .filter((b) => b && !b.startsWith("Automatická připomínka") && !b.startsWith("📤"))
    .slice(0, 4)
    .map((b) => b.slice(0, 600));
  const venue = lead.venueType ? (VENUE_TYPE_LABELS as Record<string, string>)[lead.venueType] ?? null : null;
  const prompt = buildDraftPrompt({
    contactName: lead.contactName,
    companyName: lead.companyName,
    venue,
    city: lead.city,
    seats: lead.seats,
    recentNotes,
    dictation: dictation.slice(0, 4000),
    salesName: ctx.name ?? null,
    salesPhone: salesPhoneFor(ctx.userId),
    greeting,
  });
  try {
    const result = await generateText({
      model: gateway(LEAD_EMAIL_MODEL_ID),
      maxRetries: 1,
      maxOutputTokens: 6000,
      timeout: { totalMs: 60_000 },
      output: Output.object({ schema: draftSchema, name: "LeadEmail" }),
      messages: [{ role: "user", content: prompt }],
    });
    const out = result.output;
    if (!out?.body?.trim()) return { ok: false, error: "Návrh se nepovedl, zkus to prosím znovu." };
    return { ok: true, subject: out.subject.trim() || "Begina – děkuji za dnešní hovor", body: normalizeSignoff(normalizeGreeting(applyGreeting(out.body.trim(), greeting))) };
  } catch (e) {
    console.error("[leadEmailDraft]", e);
    return { ok: false, error: "Návrh e-mailu se teď nepodařilo připravit. Zkus to za chvíli znovu." };
  }
}
