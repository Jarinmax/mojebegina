"use server";
// E-mail z leadu vždy po ruce (Lucie 2. 12. 2026): obchodník může poslat e-mail
// i bez uložené zpětné vazby; chybějící e-mail doplní rovnou do leadu.
import { revalidatePath } from "next/cache";
import { addLeadNote, updateLeadContact } from "@/lib/data/leads";
import { emailTemplates, type EmailTemplateKind } from "@/lib/obchod/emailTemplates";

export async function saveLeadEmailAction(leadId: string, email: string): Promise<{ ok: boolean; error?: string }> {
  const res = await updateLeadContact(leadId, { contactEmail: email });
  if (!res.ok) return { ok: false, error: "error" in res ? res.error : "E-mail se nepodařilo uložit." };
  revalidatePath(`/rizeni-firmy/obchod/leady/${leadId}`);
  return { ok: true };
}

export async function logEmailAction(leadId: string, kind: EmailTemplateKind): Promise<void> {
  const t = emailTemplates(null).find((x) => x.kind === kind);
  if (!t) return;
  await addLeadNote(leadId, `E-mail: otevřen e-mail „${t.label}“ k odeslání zákazníkovi.`);
}

export async function sendLeadEmailAction(
  leadId: string,
  input: { subject: string; body: string; templateKind: string | null; key: string }
): Promise<{ ok: true; to: string } | { ok: false; error: string }> {
  const { sendLeadEmail } = await import("@/lib/obchod/leadEmailSend");
  const res = await sendLeadEmail(leadId, input);
  if (res.ok) revalidatePath(`/rizeni-firmy/obchod/leady/${leadId}`);
  return res;
}

export async function requestLeadEmailAction(leadId: string, text: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const { EMAIL_REQUEST_PREFIX } = await import("@/lib/obchod/emailRequest");
  const clean = text.trim().slice(0, 1900);
  if (clean.length < 20) return { ok: false, error: "Napiš víc – co ochutnal, co chce, co jsi slíbil a co dál." };
  const res = await addLeadNote(leadId, `${EMAIL_REQUEST_PREFIX}${clean}`);
  if (!res.ok) return { ok: false, error: res.error };
  revalidatePath(`/rizeni-firmy/obchod/leady/${leadId}`);
  return { ok: true };
}

// Jarin 7. 12. 2026: „Připravit e-mail“ vrátí hned hotový návrh k úpravě a odeslání.
export async function draftLeadEmailAction(leadId: string, text: string, who: string | null = null): Promise<{ ok: true; subject: string; body: string } | { ok: false; error: string }> {
  const clean = text.trim();
  if (clean.length < 20) return { ok: false, error: "Napiš víc – co ochutnal, co chce, co jsi slíbil a co dál." };
  const { draftLeadEmail } = await import("@/lib/obchod/leadEmailDraft");
  return draftLeadEmail(leadId, clean, who);
}

// Lucie 11. 12. 2026: před odesláním opravit češtinu (pro kohokoliv).
export async function proofreadLeadEmailAction(body: string): Promise<{ changed: boolean; text: string; checked: boolean }> {
  const { requireCrmContext } = await import("@/lib/data/leads");
  await requireCrmContext();
  const { proofreadCzech } = await import("@/lib/obchod/czechProofread");
  return proofreadCzech(body.slice(0, 6000));
}
