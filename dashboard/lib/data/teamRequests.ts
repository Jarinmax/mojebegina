// Požadavky týmu pro vedení (Jaroslav Viner 2. 12. 2026): „aby Jarda, když
// bude chtít nějaký požadavek, zadal to jenom tomu Claudovi a ten Claude nám
// to dal vědět“.
//   • zadat smí každý s přístupem k Práci (Jarda, Lucie, Viner) — v aplikaci
//     nebo přes asistenta (konektor MojeBegina, nástroj submit_request),
//   • vedení (Viner, Lucie) dostane upozornění v MojeBegina (panel Upozornění
//     na /prace) a e-mail; jejich asistent požadavky vidí (list_requests,
//     my_overview) a umí je vyřídit,
//   • vyřízení / zamítnutí se oznámí zpět žadateli (upozornění + e-mail).
// Selhání e-mailu nikdy nezruší zápis požadavku. Nic se nemaže.
import "server-only";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { leads, notifications, teamRequests } from "@/lib/db/schema";
import { getAppOrigin } from "@/lib/appOrigin";
import { emailConfig, resolveRecipients } from "@/lib/eshop/email/config";
import { resendTransport } from "@/lib/eshop/email/resend";
import { getAuthContext } from "./authContext";
import { ForbiddenError, UnauthenticatedError } from "./errors";
import { leadDisplayName } from "./leadValidation";
import { getUserProfile } from "./userProfiles";
import { stripAgentSuffix } from "@/lib/agent/oauthStore";
import { isWorkManager, LUCIE_USER_ID, requireWorkAccess, WORK_MANAGER_USER_ID } from "./workTasksAuth";
import type { AuthContext } from "./types";

/** Kdo požadavky vyřizuje: Jaroslav Viner a Lucie Königsbergová. */
export const REQUEST_HANDLER_USER_IDS: readonly string[] = [WORK_MANAGER_USER_ID, LUCIE_USER_ID];

export function isRequestHandler(ctx: AuthContext): boolean {
  return ctx !== null && !ctx.roleSelectionRequired && (isWorkManager(ctx) || ctx.userId === LUCIE_USER_ID);
}

export type RequestStatus = "open" | "done" | "declined";
export const REQUEST_STATUS_LABEL: Record<RequestStatus, string> = { open: "čeká", done: "vyřízeno", declined: "zamítnuto" };

export type TeamRequest = {
  id: string;
  requesterUserId: string;
  requesterName: string;
  title: string;
  body: string | null;
  lead: { id: string; name: string } | null;
  via: "app" | "assistant";
  status: RequestStatus;
  createdAt: Date;
  resolvedAt: Date | null;
  resolvedByName: string | null;
  resolutionNote: string | null;
};

export type RequestResult = { ok: true; id: string; message: string } | { ok: false; error: string };

const HREF = "/prace/pozadavky";

async function requireCtx() {
  const ctx = await getAuthContext();
  if (!ctx) throw new UnauthenticatedError();
  return requireWorkAccess(ctx);
}

async function origin(): Promise<string> {
  try {
    return await getAppOrigin();
  } catch {
    return "https://moje.begina.cz";
  }
}

const escapeHtml = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Interní e-mail jedné osobě (bez kopie na info@); selhání se jen zaloguje. */
async function emailUser(userId: string, subject: string, text: string, key: string): Promise<void> {
  try {
    const config = emailConfig();
    if (!config) return;
    const profile = await getUserProfile(userId);
    if (!profile?.email) return;
    const recipients = resolveRecipients([profile.email], config);
    const sent = await resendTransport(config.apiKey)(
      { from: config.from, to: recipients.to, subject, text, html: `<div style="font-family:sans-serif;white-space:pre-wrap">${escapeHtml(text)}</div>` },
      key
    );
    if (!sent.ok) console.error("Požadavky: e-mail se nepodařilo odeslat", sent.error.slice(0, 200));
  } catch (error) {
    console.error("Požadavky: e-mail selhal", error);
  }
}

/** Interní e-mail na společnou schránku info@begina.cz (Lucie 8. 12. 2026). */
async function emailInfo(subject: string, text: string, key: string): Promise<void> {
  try {
    const config = emailConfig();
    if (!config) return;
    const recipients = resolveRecipients(["info@begina.cz"], config);
    const sent = await resendTransport(config.apiKey)(
      { from: config.from, to: recipients.to, subject, text, html: `<div style="font-family:sans-serif;white-space:pre-wrap">${escapeHtml(text)}</div>` },
      key
    );
    if (!sent.ok) console.error("Požadavky: e-mail na info@ se nepodařilo odeslat", sent.error.slice(0, 200));
  } catch (error) {
    console.error("Požadavky: e-mail na info@ selhal", error);
  }
}

export async function submitTeamRequest(input: { title: string; body: string; leadId: string | null; via: "app" | "assistant" }): Promise<RequestResult> {
  const ctx = await requireCtx();
  const title = input.title.trim().replace(/\s+/g, " ").slice(0, 200);
  if (title.length < 3) return { ok: false, error: "Napište, o co žádáte (alespoň pár slov)." };
  const body = input.body.trim().slice(0, 4000) || null;

  let leadName: string | null = null;
  if (input.leadId) {
    const [lead] = await db
      .select({ companyName: leads.companyName, contactName: leads.contactName, contactEmail: leads.contactEmail, contactPhone: leads.contactPhone })
      .from(leads)
      .where(eq(leads.id, input.leadId))
      .limit(1);
    if (!lead) return { ok: false, error: "Kontakt nebyl nalezen." };
    leadName = leadDisplayName(lead);
  }

  // Asistent má ve jméně příponu „(přes ChatGPT)“ (oauthStore) — žadatel je člověk, kanál je ve „via“.
  const requesterName = stripAgentSuffix(ctx.name ?? ctx.email);
  const handlers = REQUEST_HANDLER_USER_IDS.filter((id) => id !== ctx.userId);
  const noticeTitle = `${requesterName} žádá: ${title}`.slice(0, 250);
  const noticeBody = [body, leadName ? `Kontakt: ${leadName}` : null].filter(Boolean).join(" · ").slice(0, 500) || "Bez dalšího popisu.";

  // Požadavek i upozornění vedení v jedné transakci. Typ work_task_* = zobrazí
  // se v panelu Upozornění na /prace (stejný filtr jako u úkolů).
  const [[inserted]] = await db.batch([
    db
      .insert(teamRequests)
      .values({ requesterUserId: ctx.userId, requesterName, title, body, leadId: input.leadId, via: input.via })
      .returning({ id: teamRequests.id }),
    ...handlers.map((userId) =>
      db.insert(notifications).values({ userId, type: "work_task_request_new", title: noticeTitle, body: noticeBody, href: HREF })
    ),
  ] as const);

  const base = await origin();
  const text = [
    `${requesterName} zadal(a) požadavek pro vedení${input.via === "assistant" ? " (přes asistenta)" : ""}:`,
    "",
    title,
    body ? `\n${body}` : null,
    leadName ? `\nKontakt: ${leadName} — ${base}/rizeni-firmy/obchod/leady/${input.leadId}` : null,
    "",
    `Vyřídit: ${base}${HREF}`,
  ]
    .filter((l) => l !== null)
    .join("\n");
  // Lucie 8. 12. 2026: e-mail vedení jen jednou na info@begina.cz, ne na osobní adresy.
  if (handlers.length > 0) await emailInfo(`Požadavek od ${requesterName}: ${title}`.slice(0, 200), text, `team-request-${inserted.id}-info`);

  return { ok: true, id: inserted.id, message: "Požadavek odeslán vedení (Jaroslav Viner, Lucie). Dostanou upozornění v MojeBegina a e-mail." };
}

/** Vedení vidí všechny požadavky, ostatní jen své. */
export async function listTeamRequests(filter: { status?: RequestStatus | "all"; limit?: number } = {}): Promise<{ isHandler: boolean; requests: TeamRequest[] }> {
  const ctx = await requireCtx();
  const handler = isRequestHandler(ctx);
  const status = filter.status ?? "all";
  const conditions = [
    ...(handler ? [] : [eq(teamRequests.requesterUserId, ctx.userId)]),
    ...(status === "all" ? [] : [eq(teamRequests.status, status)]),
  ];
  const rows = await db
    .select({ r: teamRequests, companyName: leads.companyName, contactName: leads.contactName, contactEmail: leads.contactEmail, contactPhone: leads.contactPhone })
    .from(teamRequests)
    .leftJoin(leads, eq(leads.id, teamRequests.leadId))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(sql`CASE WHEN ${teamRequests.status} = 'open' THEN 0 ELSE 1 END`, desc(teamRequests.createdAt))
    .limit(Math.min(Math.max(filter.limit ?? 50, 1), 200));
  return {
    isHandler: handler,
    requests: rows.map(({ r, ...lead }) => ({
      id: r.id,
      requesterUserId: r.requesterUserId,
      requesterName: r.requesterName,
      title: r.title,
      body: r.body,
      lead: r.leadId ? { id: r.leadId, name: leadDisplayName(lead) } : null,
      via: r.via as TeamRequest["via"],
      status: r.status as RequestStatus,
      createdAt: r.createdAt,
      resolvedAt: r.resolvedAt,
      resolvedByName: r.resolvedByName,
      resolutionNote: r.resolutionNote,
    })),
  };
}

/** Vedení: vyřízeno / zamítnuto s poznámkou; žadatel dostane upozornění a e-mail. */
export async function resolveTeamRequest(input: { id: string; status: string; note: string }): Promise<RequestResult> {
  const ctx = await requireCtx();
  if (!isRequestHandler(ctx)) throw new ForbiddenError();
  if (input.status !== "done" && input.status !== "declined") return { ok: false, error: "Vyberte vyřízeno nebo zamítnuto." };
  const note = input.note.trim().slice(0, 2000) || null;
  if (input.status === "declined" && !note) return { ok: false, error: "U zamítnutí napište důvod." };
  const byName = stripAgentSuffix(ctx.name ?? ctx.email);

  const [row] = await db
    .update(teamRequests)
    .set({ status: input.status, resolvedAt: new Date(), resolvedBy: ctx.userId, resolvedByName: byName, resolutionNote: note })
    .where(and(eq(teamRequests.id, input.id), eq(teamRequests.status, "open")))
    .returning({ id: teamRequests.id, requesterUserId: teamRequests.requesterUserId, title: teamRequests.title });
  if (!row) return { ok: false, error: "Otevřený požadavek nenalezen (už je vyřízený?)." };

  // Lucie 11. 12. 2026: vyřízená žádost už nesvítí v Upozornění jako „nová“.
  const suffix = ` žádá: ${row.title}`;
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.type, "work_task_request_new"), isNull(notifications.readAt), sql`position(${suffix} in ${notifications.title}) > 0`));

  const label = input.status === "done" ? "vyřízen" : "zamítnut";
  if (row.requesterUserId !== ctx.userId) {
    await db.insert(notifications).values({
      userId: row.requesterUserId,
      type: "work_task_request_resolved",
      title: `Požadavek ${label}: ${row.title}`.slice(0, 250),
      body: `${byName}${note ? `: ${note}` : ""}`.slice(0, 500),
      href: HREF,
    });
    const base = await origin();
    await emailUser(
      row.requesterUserId,
      `Váš požadavek je ${label}: ${row.title}`.slice(0, 200),
      [`${byName} označil(a) váš požadavek jako ${label}.`, "", row.title, note ? `\nPoznámka: ${note}` : null, "", `${base}${HREF}`].filter((l) => l !== null).join("\n"),
      `team-request-resolved-${row.id}`
    );
  }
  return { ok: true, id: row.id, message: `Požadavek označen jako ${label}${row.requesterUserId !== ctx.userId ? " a žadatel dostal upozornění" : ""}.` };
}

/** Počet otevřených požadavků: vedení všechny, ostatní své (pro odkaz na /prace). */
export async function countOpenTeamRequests(): Promise<number> {
  const ctx = await getAuthContext();
  if (!ctx) return 0;
  try {
    const handler = isRequestHandler(ctx);
    const rows = await db
      .select({ id: teamRequests.id })
      .from(teamRequests)
      .where(handler ? eq(teamRequests.status, "open") : and(eq(teamRequests.status, "open"), eq(teamRequests.requesterUserId, ctx.userId)));
    return rows.length;
  } catch {
    return 0; // tabulka ještě nevznikla (prostředí před migrací 0082)
  }
}
