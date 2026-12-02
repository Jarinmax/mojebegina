// Jarin 2. 12. 2026: e-mail zákazníkovi z karty leadu se odesílá přímo z MojeBegina
// (z info@begina.cz, skrytá kopie info@) a CELÝ text se uloží do historie leadu —
// před dalším hovorem je vidět, co a kdy klient dostal. Dřív se otevíral Gmail
// (mailto:) a systém nevěděl, jestli a co přesně odešlo.
import "server-only";
import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { leadActivity, leads } from "@/lib/db/schema";
import { requireCrmContext } from "@/lib/data/leads";
import { emailConfig, invoiceCopyRecipients, invoiceEmailSender, resolveRecipients } from "@/lib/eshop/email/config";
import { resendTransport } from "@/lib/eshop/email/resend";
import { validateLeadEmail } from "./leadEmailValidation";

export type LeadEmailResult = { ok: true; to: string } | { ok: false; error: string };

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function linkify(s: string): string {
  return s.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>');
}

export async function sendLeadEmail(
  leadId: string,
  input: { subject: string; body: string; templateKind?: string | null; key: string }
): Promise<LeadEmailResult> {
  const ctx = await requireCrmContext();
  const v = validateLeadEmail(input);
  if (!v.ok) return v;

  const [lead] = await db.select({ id: leads.id, email: leads.contactEmail }).from(leads).where(eq(leads.id, leadId)).limit(1);
  if (!lead) return { ok: false, error: "Lead nebyl nalezen." };
  const to = lead.email?.trim();
  if (!to) return { ok: false, error: "Lead nemá e-mail — nejdřív ho doplň." };

  const config = emailConfig();
  if (!config) return { ok: false, error: "Odesílání e-mailů tu není zapnuté. Nic se neodeslalo." };
  const sender = invoiceEmailSender(config);
  const resolved = resolveRecipients([to], config);
  const test = config.testRecipients !== null;
  const bcc = invoiceCopyRecipients(config, resolved.to);

  const html = `<div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:14px;line-height:1.5;color:#1f1f1f">${v.body
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 12px">${linkify(escapeHtml(p)).replace(/\n/g, "<br>")}</p>`)
    .join("")}</div>`;

  const sent = await resendTransport(config.apiKey)(
    {
      from: sender.from,
      to: resolved.to,
      ...(bcc.length ? { bcc } : {}),
      replyTo: sender.replyTo,
      subject: `${test ? "[TEST] " : ""}${v.subject}`,
      text: v.body,
      html,
    },
    `lead-mail-${createHash("sha256").update(`${ctx.userId}|${leadId}|${input.key}`).digest("hex").slice(0, 32)}`
  );
  if (!sent.ok) return { ok: false, error: `E-mail se nepodařilo odeslat: ${sent.error}` };

  await db.insert(leadActivity).values({
    leadId,
    authorUserId: ctx.userId,
    authorName: ctx.name,
    kind: "email_sent",
    body: v.body,
    metadata: { subject: v.subject, to, templateKind: input.templateKind ?? null, messageId: sent.id, from: sender.from, bcc },
  });

  return { ok: true, to };
}
