// Leady po termínu (Lucie 29. 11. 2026, audit TOP 5 MojeBegina, bod 1):
// zpožděné hovory se nesmí ztratit. Čisté funkce bez databáze — počítání
// „po termínu“ podle pražského dne, řazení (teplé leady první) a e-mail
// obchodníkovi. Serverové načtení je v overdueLeadsServer.ts.
import { MOJEBEGINA_ORIGIN } from "@/lib/eshop/overdueOrders";

export type OverdueLead = {
  leadId: string;
  name: string;
  phone: string | null;
  city: string | null;
  stage: string;
  ownerUserId: string | null;
  ownerName: string | null;
  nextFollowUpAt: Date;
  nextStep: string | null;
};

/** Teplé fáze = lead už projevil zájem; ty se volají první. */
export const WARM_STAGES = ["interested", "sample_offer", "negotiating"] as const;

export const STAGE_LABEL: Record<string, string> = {
  new: "Lead",
  contacted: "Kontaktován",
  interested: "Zájem",
  sample_offer: "Vzorek/Nabídka",
  negotiating: "Jednání",
  callback_later: "Ozvat se později",
};

export function isWarm(stage: string): boolean {
  return (WARM_STAGES as readonly string[]).includes(stage);
}

/** Začátek dnešního dne v Praze jako okamžik (UTC Date). */
export function startOfPragueDay(at: Date): Date {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Prague",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(at);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const sinceMidnightMs = ((get("hour") * 60 + get("minute")) * 60 + get("second")) * 1000 + at.getUTCMilliseconds();
  return new Date(at.getTime() - sinceMidnightMs);
}

/** Po termínu = termín dalšího kontaktu byl před dnešním pražským dnem. */
export function isOverdue(nextFollowUpAt: Date | null, now: Date): boolean {
  return nextFollowUpAt !== null && nextFollowUpAt.getTime() < startOfPragueDay(now).getTime();
}

/** Teplé první, pak nejstarší termín. */
export function sortOverdue(list: OverdueLead[]): OverdueLead[] {
  return [...list].sort((a, b) => {
    const w = Number(isWarm(b.stage)) - Number(isWarm(a.stage));
    if (w !== 0) return w;
    return a.nextFollowUpAt.getTime() - b.nextFollowUpAt.getTime();
  });
}

export function daysLate(nextFollowUpAt: Date, now: Date): number {
  const today = startOfPragueDay(now).getTime();
  const due = startOfPragueDay(nextFollowUpAt).getTime();
  return Math.max(1, Math.round((today - due) / 86_400_000));
}

export type OwnerGroup = { ownerUserId: string | null; ownerName: string; leads: OverdueLead[] };

export function groupByOwner(list: OverdueLead[]): OwnerGroup[] {
  const map = new Map<string, OwnerGroup>();
  for (const lead of sortOverdue(list)) {
    const key = lead.ownerUserId ?? "";
    const group = map.get(key) ?? { ownerUserId: lead.ownerUserId, ownerName: lead.ownerName ?? "Bez obchodníka", leads: [] };
    group.leads.push(lead);
    map.set(key, group);
  }
  return [...map.values()].sort((a, b) => b.leads.length - a.leads.length);
}

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const dateFmt = new Intl.DateTimeFormat("cs-CZ", { timeZone: "Europe/Prague", day: "numeric", month: "numeric" });
export const leadUrl = (id: string) => `${MOJEBEGINA_ORIGIN}/rizeni-firmy/obchod/leady/${id}`;
const pluralLead = (n: number) => (n === 1 ? "lead" : n >= 2 && n <= 4 ? "leady" : "leadů");

/**
 * E-mail jednomu obchodníkovi: jeho leady po termínu, teplé nahoře.
 * Přehledně (Lucie 25. 11.): nadpisy, odrážky, tučně jen to, co má udělat.
 */
export function buildOverdueLeadsEmail(ownerName: string, list: OverdueLead[], now: Date): { subject: string; html: string; text: string } | null {
  if (list.length === 0) return null;
  const sorted = sortOverdue(list);
  const warm = sorted.filter((l) => isWarm(l.stage));
  const rest = sorted.filter((l) => !isWarm(l.stage));
  const first = ownerName.split(" ")[0] || ownerName;
  const subject =
    warm.length > 0
      ? `Po termínu: ${list.length} ${pluralLead(list.length)}, z toho ${warm.length} se zájmem – zavolej dnes`
      : `Po termínu: ${list.length} ${pluralLead(list.length)} – zavolej nebo posuň termín`;

  const line = (l: OverdueLead) => {
    const meta = [STAGE_LABEL[l.stage] ?? l.stage, l.city, l.phone].filter(Boolean).join(" · ");
    const late = `termín ${dateFmt.format(l.nextFollowUpAt)} (${daysLate(l.nextFollowUpAt, now)} d)`;
    return {
      html:
        `<li style="margin:0 0 8px;"><a href="${esc(leadUrl(l.leadId))}" style="color:#1A1A1A;">${esc(l.name)}</a> – ${esc(meta)}<br>` +
        `<span style="color:#666;">${esc(late)}${l.nextStep ? ` · ${esc(l.nextStep)}` : ""}</span></li>`,
      text: `- ${l.name} – ${meta} – ${late}${l.nextStep ? ` – ${l.nextStep}` : ""}\n  ${leadUrl(l.leadId)}`,
    };
  };
  const section = (title: string, items: OverdueLead[]) =>
    items.length === 0
      ? { html: "", text: "" }
      : {
          html: `<h3 style="margin:18px 0 8px;font-size:15px;font-weight:normal;">${esc(title)}</h3><ul style="padding-left:18px;margin:0;">${items.map((l) => line(l).html).join("")}</ul>`,
          text: `${title}\n${items.map((l) => line(l).text).join("\n")}\n`,
        };
  const s1 = section(`Mají zájem – volej první (${warm.length})`, warm);
  const s2 = section(`Ostatní po termínu (${rest.length})`, rest);
  const html =
    `<div style="font-family:Arial,sans-serif;font-size:14px;color:#1A1A1A;">` +
    `<p>Ahoj ${esc(first)},</p>` +
    `<p>tyhle leady jsou po termínu. <strong>Zavolej je dnes, nebo v MojeBegina posuň termín.</strong></p>` +
    s1.html +
    s2.html +
    `<p style="margin-top:18px;color:#666;">Po zapsání hovoru lead z tohoto přehledu zmizí. E-mail chodí jen v pracovní dny v 11:00 a jen když je něco po termínu.</p></div>`;
  const text = `Ahoj ${first},\n\ntyhle leady jsou po termínu. Zavolej je dnes, nebo v MojeBegina posuň termín.\n\n${s1.text}\n${s2.text}`;
  return { subject, html, text };
}
