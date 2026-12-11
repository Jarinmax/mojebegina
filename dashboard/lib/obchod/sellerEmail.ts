// E-mail přes asistenta obchodníka (Jaroslav Viner 2. 12. 2026): Jarda řekne
// svému Claudovi „pošli e-mailem zprávu pro XY“. Pravidla:
//   • komu: jen zákazníkovi z JEHO leadu (e-mail uložený v MojeBegina) nebo
//     vedení — Jarin, Lucie, info@begina.cz; nikam jinam,
//   • z info@begina.cz s podpisem obchodníka (jméno + telefon), skrytá kopie
//     info@begina.cz, odpovědi chodí na info@,
//   • nejdřív náhled s kontrolou (sellerEmailCheck.ts) a token; odeslat jde jen
//     přesně ten text, který prošel náhledem a který obchodník potvrdil,
//   • e-mail zákazníkovi se celý zapíše do historie leadu (jako z karty leadu).
import "server-only";
import { createHash, createHmac } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { leads } from "@/lib/db/schema";
import { emailConfig, invoiceCopyRecipients, invoiceEmailSender, resolveRecipients } from "@/lib/eshop/email/config";
import { resendTransport } from "@/lib/eshop/email/resend";
import { getAuthContext } from "@/lib/data/authContext";
import { leadDisplayName } from "@/lib/data/leadValidation";
import { getUserProfile } from "@/lib/data/userProfiles";
import { LUCIE_USER_ID, WORK_MANAGER_USER_ID } from "@/lib/data/workTasksAuth";
import { UnauthenticatedError } from "@/lib/data/errors";
import { salesPhoneFor, signature } from "./emailTemplates";
import { sendLeadEmail } from "./leadEmailSend";
import { checkSellerEmail, REVIEW_CHECKLIST, type EmailCheck } from "./sellerEmailCheck";
import { applyGreeting, BARE_GREETING_ERROR, CLOSING, hasBareGreeting, leadEmailHtml, leadEmailText } from "./leadEmailFormat";
import { salutation } from "./salutation";

export const TEAM_RECIPIENTS = {
  jarin: { label: "Jaroslav Viner (Jarin)", userId: WORK_MANAGER_USER_ID, email: null },
  lucie: { label: "Lucie Königsbergová", userId: LUCIE_USER_ID, email: null },
  info: { label: "info@begina.cz", userId: null, email: "info@begina.cz" },
} as const;
export type TeamRecipient = keyof typeof TEAM_RECIPIENTS;

export type EmailTarget = { kind: "lead"; leadId: string } | { kind: "team"; who: TeamRecipient };
export type EmailDraft = { target: EmailTarget; subject: string; body: string };

type Resolved = { to: string; label: string; leadId: string | null; contactName?: string | null };

async function requireCtx() {
  const ctx = await getAuthContext();
  if (!ctx) throw new UnauthenticatedError();
  return ctx;
}

async function resolveTarget(userId: string, target: EmailTarget): Promise<Resolved | { error: string }> {
  if (target.kind === "team") {
    const t = TEAM_RECIPIENTS[target.who];
    if (t.email) return { to: t.email, label: t.label, leadId: null };
    const profile = await getUserProfile(t.userId);
    if (!profile?.email) return { error: `Pro ${t.label} není v MojeBegina uložený e-mail.` };
    return { to: profile.email, label: t.label, leadId: null };
  }
  const [lead] = await db
    .select({ id: leads.id, ownerUserId: leads.ownerUserId, companyName: leads.companyName, contactName: leads.contactName, contactEmail: leads.contactEmail, contactPhone: leads.contactPhone })
    .from(leads)
    .where(eq(leads.id, target.leadId))
    .limit(1);
  if (!lead) return { error: "Kontakt nebyl nalezen." };
  if (lead.ownerUserId !== userId) return { error: "Kontakt nepatří tobě — e-mail jde poslat jen zákazníkovi z tvých leadů." };
  const email = lead.contactEmail?.trim();
  if (!email) return { error: "Kontakt nemá v MojeBegina e-mail — nejdřív ho doplň na kartě leadu." };
  return { to: email, label: `${leadDisplayName(lead)} <${email}>`, leadId: lead.id, contactName: lead.contactName };
}

function senderSignature(name: string | null, userId: string): string {
  return signature(name, salesPhoneFor(userId));
}

function fullText(body: string, sig: string): string {
  return `${body.replace(/\r\n/g, "\n").trim()}\n\n${CLOSING}\n${sig}`;
}

function previewToken(userId: string, draft: EmailDraft): string {
  const secret = process.env.MCP_OAUTH_CLIENT_SECRET || "mojebegina-seller-email";
  const payload = JSON.stringify([userId, draft.target, draft.subject.replace(/\s+/g, " ").trim(), draft.body.replace(/\r\n/g, "\n").trim()]);
  return createHmac("sha256", secret).update(payload).digest("hex").slice(0, 32);
}

export type EmailPreview = {
  ok: true;
  from: string;
  to: string;
  recipient: string;
  subject: string;
  text: string;
  check: EmailCheck;
  canSend: boolean;
  previewToken: string | null;
  reviewChecklist: readonly string[];
};

export async function prepareSellerEmail(draft: EmailDraft): Promise<EmailPreview | { ok: false; error: string }> {
  const ctx = await requireCtx();
  const target = await resolveTarget(ctx.userId, draft.target);
  if ("error" in target) return { ok: false, error: target.error };
  // Lucie 11. 12. 2026: holé „Dobrý den,“ doplní jménem z karty; když jméno nejde odvodit, neodešle se.
  const toLead = draft.target.kind === "lead";
  const named = toLead ? salutation(target.contactName) : null;
  const body = toLead ? applyGreeting(draft.body, named && !hasBareGreeting(named) ? named : null) : draft.body.replace(/\r\n/g, "\n").trim();
  const check = checkSellerEmail({ subject: draft.subject, body, toTeam: !toLead });
  if (toLead && hasBareGreeting(body)) check.problems.push(`${BARE_GREETING_ERROR} Zeptej se obchodníka na jméno zákazníka a napiš ho do oslovení.`);
  const sig = senderSignature(ctx.name, ctx.userId);
  if (!salesPhoneFor(ctx.userId)) check.problems.push("V podpisu chybí tvůj telefon — požádej vedení, ať ho doplní do MojeBegina.");
  const canSend = check.problems.length === 0;
  return {
    ok: true,
    from: "Begina <info@begina.cz> (odpovědi chodí na info@begina.cz)",
    to: target.to,
    recipient: target.label,
    subject: draft.subject.replace(/\s+/g, " ").trim(),
    text: fullText(body, sig),
    check,
    canSend,
    previewToken: canSend ? previewToken(ctx.userId, draft) : null,
    reviewChecklist: REVIEW_CHECKLIST,
  };
}

export async function sendSellerEmail(draft: EmailDraft & { previewToken: string; key: string }): Promise<{ ok: true; to: string; message: string } | { ok: false; error: string }> {
  const ctx = await requireCtx();
  if (draft.previewToken !== previewToken(ctx.userId, draft)) {
    return { ok: false, error: "Text, předmět nebo příjemce se od náhledu liší — zavolej znovu prepare_email a nech uživatele potvrdit nový náhled." };
  }
  const prepared = await prepareSellerEmail(draft);
  if (!prepared.ok) return prepared;
  if (!prepared.canSend) return { ok: false, error: `E-mail nejde odeslat: ${prepared.check.problems.join(" ")}` };
  const text = prepared.text;

  if (draft.target.kind === "lead") {
    const sent = await sendLeadEmail(draft.target.leadId, { subject: prepared.subject, body: text, templateKind: "asistent", key: draft.key });
    if (!sent.ok) return sent;
    return { ok: true, to: sent.to, message: `E-mail „${prepared.subject}“ odešel z info@begina.cz na ${sent.to} (skrytá kopie info@begina.cz) a je zapsaný v historii leadu.` };
  }

  const config = emailConfig();
  if (!config) return { ok: false, error: "Odesílání e-mailů tu není zapnuté. Nic se neodeslalo." };
  const sender = invoiceEmailSender(config);
  const resolved = resolveRecipients([prepared.to], config);
  const test = config.testRecipients !== null;
  const bcc = invoiceCopyRecipients(config, resolved.to).filter((a) => !resolved.to.includes(a));
  const html = leadEmailHtml(text);
  const sent = await resendTransport(config.apiKey)(
    {
      from: sender.from,
      to: resolved.to,
      ...(bcc.length ? { bcc } : {}),
      replyTo: sender.replyTo,
      subject: `${test ? "[TEST] " : ""}${prepared.subject}`,
      text: leadEmailText(text),
      html,
    },
    `seller-mail-${createHash("sha256").update(`${ctx.userId}|${draft.key}`).digest("hex").slice(0, 32)}`
  );
  if (!sent.ok) return { ok: false, error: `E-mail se nepodařilo odeslat: ${sent.error}` };
  return { ok: true, to: prepared.to, message: `E-mail „${prepared.subject}“ odešel z info@begina.cz pro ${prepared.recipient}.` };
}

