"use client";

// Lucie 2. 12. 2026: „není tu žádné vyhledávání, scrolluje se 3 km dolů“.
// Hledání (jméno, podnik, telefon, e-mail, město, poznámka), filtr fáze
// a obchodníka, řazení podle naléhavosti a kompaktní řádky místo velkých
// karet. Vše v prohlížeči — filtruje se hned při psaní.
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { LeadCardData } from "@/lib/data/leads";
import type { LeadStage } from "@/lib/data/leadValidation";
import LeadCard from "./LeadCard";
import LeadStageBadge from "./LeadStageBadge";
import { STAGE_LABELS } from "./leadLabels";

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ");
const digits = (s: string) => s.replace(/\D/g, "");

function haystack(l: LeadCardData): string {
  return norm(
    [l.displayName, l.companyName, l.contactName, l.contactEmail, l.contactPhone, l.city, l.nextStepNote, l.ownerName]
      .filter(Boolean)
      .join(" "),
  );
}

type Group = { key: string; title: string; tone: string; items: LeadCardData[] };

function urgencyGroups(list: LeadCardData[], now: Date): Group[] {
  const endToday = new Date(now);
  endToday.setHours(23, 59, 59, 999);
  const byDate = (a: LeadCardData, b: LeadCardData) => (a.nextFollowUpAt?.getTime() ?? 0) - (b.nextFollowUpAt?.getTime() ?? 0);
  const overdue = list.filter((l) => l.nextFollowUpAt && l.nextFollowUpAt < now && l.followUpOverdue).sort(byDate);
  const today = list.filter((l) => l.nextFollowUpAt && !overdue.includes(l) && l.nextFollowUpAt <= endToday).sort(byDate);
  const fresh = list.filter((l) => !l.nextFollowUpAt && l.isNew);
  const planned = list.filter((l) => l.nextFollowUpAt && l.nextFollowUpAt > endToday).sort(byDate);
  const none = list.filter((l) => !l.nextFollowUpAt && !l.isNew);
  return [
    { key: "po", title: "🔴 Po termínu — zavolat hned", tone: "text-red-700", items: overdue },
    { key: "dnes", title: "🟠 Zavolat dnes", tone: "text-amber-700", items: today },
    { key: "novi", title: "🟡 Noví — ještě nikdo nevolal", tone: "text-amber-700", items: fresh },
    { key: "plan", title: "🟢 Naplánované", tone: "text-emerald-700", items: planned },
    { key: "bez", title: "⚪ Bez termínu — naplánovat další krok", tone: "text-neutral-600", items: none },
  ].filter((g) => g.items.length > 0);
}

const dm = (d: Date) => `${d.getDate()}. ${d.getMonth() + 1}.`;

function LeadRow({ lead }: { lead: LeadCardData }) {
  const sub = [lead.companyName && lead.contactName ? lead.contactName : null, lead.city, lead.contactPhone].filter(Boolean).join(" · ");
  return (
    <Link
      href={`/rizeni-firmy/obchod/leady/${lead.id}`}
      className="flex items-center gap-3 border-b border-neutral-100 px-3 py-2.5 last:border-b-0 hover:bg-begina-primary-50"
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-begina-primary-900">{lead.displayName}</p>
        {sub && <p className="truncate text-xs text-neutral-500">{sub}</p>}
      </div>
      <div className="hidden shrink-0 sm:block">
        <LeadStageBadge stage={lead.stage} />
      </div>
      <div className="w-24 shrink-0 text-right text-xs">
        {lead.nextFollowUpAt ? (
          <span className={lead.followUpOverdue ? "font-semibold text-red-700" : "text-neutral-600"}>{dm(lead.nextFollowUpAt)}</span>
        ) : (
          <span className="text-neutral-400">bez termínu</span>
        )}
        <span className="block truncate text-neutral-400">{lead.ownerName ?? "bez obchodníka"}</span>
      </div>
    </Link>
  );
}

export default function LeadBrowser({ leads, showOwnerFilter }: { leads: LeadCardData[]; showOwnerFilter: boolean }) {
  const [q, setQ] = useState("");
  const [stage, setStage] = useState<LeadStage | "all">("all");
  const [owner, setOwner] = useState<string>("all");
  const [detailed, setDetailed] = useState(false);
  const [now] = useState(() => new Date());

  const index = useMemo(() => leads.map((l) => ({ l, h: haystack(l), d: digits(l.contactPhone ?? "") })), [leads]);

  const stageCounts = useMemo(() => {
    const m = new Map<LeadStage, number>();
    for (const l of leads) m.set(l.stage, (m.get(l.stage) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [leads]);

  const owners = useMemo(() => {
    const m = new Map<string, { label: string; count: number }>();
    for (const l of leads) {
      const key = l.ownerUserId ?? "bez";
      const g = m.get(key) ?? { label: l.ownerName ?? "Bez obchodníka", count: 0 };
      g.count += 1;
      m.set(key, g);
    }
    return [...m.entries()].sort((a, b) => b[1].count - a[1].count);
  }, [leads]);

  const filtered = useMemo(() => {
    const terms = norm(q.trim()).split(" ").filter(Boolean);
    const qDigits = digits(q);
    return index
      .filter(({ l }) => stage === "all" || l.stage === stage)
      .filter(({ l }) => owner === "all" || (l.ownerUserId ?? "bez") === owner)
      .filter(({ h, d }) => {
        if (terms.length === 0) return true;
        if (qDigits.length >= 3 && d.includes(qDigits)) return true;
        return terms.every((t) => h.includes(t));
      })
      .map(({ l }) => l);
  }, [index, q, stage, owner]);

  const groups = urgencyGroups(filtered, now);
  const chip = (active: boolean) =>
    `whitespace-nowrap rounded-full px-3 py-1 text-sm ${
      active ? "bg-begina-primary-900 text-begina-primary-50" : "border border-neutral-200 bg-white text-neutral-700 hover:border-begina-primary-300"
    }`;

  return (
    <div>
      <div className="sticky top-0 z-10 -mx-1 mb-3 bg-neutral-50/95 px-1 pb-2 pt-1 backdrop-blur">
        <div className="relative">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400">🔍</span>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Hledat jméno, podnik, telefon, e-mail, město…"
            className="w-full rounded-xl border border-neutral-300 bg-white py-3 pl-10 pr-3 text-base outline-none focus:border-begina-primary-500"
            autoComplete="off"
          />
        </div>
        <div className="mt-2 flex gap-1 overflow-x-auto pb-1">
          <button type="button" className={chip(stage === "all")} onClick={() => setStage("all")}>
            Všechny fáze <b>{leads.length}</b>
          </button>
          {stageCounts.map(([s, n]) => (
            <button key={s} type="button" className={chip(stage === s)} onClick={() => setStage(s)}>
              {STAGE_LABELS[s]} <b>{n}</b>
            </button>
          ))}
        </div>
        {showOwnerFilter && owners.length > 1 && (
          <div className="mt-1 flex gap-1 overflow-x-auto pb-1">
            <button type="button" className={chip(owner === "all")} onClick={() => setOwner("all")}>
              Všichni obchodníci
            </button>
            {owners.map(([k, g]) => (
              <button key={k} type="button" className={chip(owner === k)} onClick={() => setOwner(k)}>
                {g.label} <b>{g.count}</b>
              </button>
            ))}
          </div>
        )}
        <div className="mt-1 flex items-center justify-between text-xs text-neutral-500">
          <span>
            Zobrazeno <b>{filtered.length}</b> z {leads.length}
            {(q || stage !== "all" || owner !== "all") && (
              <button
                type="button"
                className="ml-2 underline"
                onClick={() => {
                  setQ("");
                  setStage("all");
                  setOwner("all");
                }}
              >
                zrušit filtr
              </button>
            )}
          </span>
          <button type="button" className="underline" onClick={() => setDetailed((v) => !v)}>
            {detailed ? "Kompaktní seznam" : "Podrobné karty"}
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-neutral-200 bg-white p-4 text-sm text-neutral-600">Nic nenalezeno.</div>
      ) : (
        <div className="flex flex-col gap-4">
          {groups.map((g) => (
            <details key={g.key} open className="group">
              <summary className={`mb-1.5 cursor-pointer list-none text-xs font-semibold uppercase tracking-wide ${g.tone}`}>
                <span className="inline-block transition-transform group-open:rotate-90">▸</span> {g.title} ({g.items.length})
              </summary>
              {detailed ? (
                <div className="flex flex-col gap-2">
                  {g.items.map((lead) => (
                    <LeadCard key={lead.id} lead={lead} />
                  ))}
                </div>
              ) : (
                <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
                  {g.items.map((lead) => (
                    <LeadRow key={lead.id} lead={lead} />
                  ))}
                </div>
              )}
            </details>
          ))}
        </div>
      )}
    </div>
  );
}

// Lucie 3. 12. 2026: „furt nevidíme vyhledávání“ — hledání bylo hluboko pod
// novými leady a dlaždicemi. Tohle pole je hned nahoře pod přepínačem pohledů
// a výsledky ukáže okamžitě pod sebou (jméno, podnik, telefon, e-mail, město).
export function LeadQuickSearch({ leads }: { leads: LeadCardData[] }) {
  const [q, setQ] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (window.location.hash === "#hledat") ref.current?.focus();
  }, []);
  const index = useMemo(() => leads.map((l) => ({ l, h: haystack(l), d: digits(l.contactPhone ?? "") })), [leads]);
  const hits = useMemo(() => {
    const terms = norm(q.trim()).split(" ").filter(Boolean);
    if (q.trim().length < 2) return [];
    const qDigits = digits(q);
    return index
      .filter(({ h, d }) => (qDigits.length >= 3 && d.includes(qDigits)) || terms.every((t) => h.includes(t)))
      .map(({ l }) => l)
      .slice(0, 20);
  }, [index, q]);
  return (
    <div className="mt-3">
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-lg">🔍</span>
        <input
          ref={ref}
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Najít lead: jméno, podnik, telefon, e-mail…"
          className="w-full rounded-xl border-2 border-begina-primary-300 bg-white py-3.5 pl-11 pr-3 text-lg outline-none focus:border-begina-primary-600"
          autoComplete="off"
          enterKeyHint="search"
        />
      </div>
      {q.trim().length >= 2 && (
        <div className="mt-2 overflow-hidden rounded-xl border border-neutral-200 bg-white">
          {hits.length === 0 ? (
            <p className="px-3 py-3 text-sm text-neutral-500">Nic nenalezeno. Zkus jen část jména nebo poslední číslice telefonu.</p>
          ) : (
            hits.map((l) => <LeadRow key={l.id} lead={l} />)
          )}
        </div>
      )}
    </div>
  );
}
