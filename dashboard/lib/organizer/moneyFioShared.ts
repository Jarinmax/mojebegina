// Kasička plateb – automatické odškrtnutí podle odchozích plateb z Fio (Lucie 6. 12. 2026:
// „když to odejde z Fia na to číslo účtu, mělo by se to odškrtnout samo“).
// Čistá logika bez DB – pokrytá testy v __tests__/moneyFioShared.test.ts.

export type MoneyFio = {
  /** text v protiúčtu / zprávě / komentáři platby, např. „Insolvence“ (bez diakritiky, velikost písmen nevadí) */
  text?: string;
  /** variabilní symbol platby */
  vs?: string;
  /** číslo účtu příjemce, např. „2203282588/2010“ */
  ucet?: string;
};

export type MoneyItem = {
  id: string;
  text: string;
  amount: number;
  due?: string;
  dueDate?: string;
  /** pravidelná měsíční platba (trvalý příkaz): den v měsíci, kdy se platí */
  repeat?: { day: number; from?: string; until?: string };
  fio?: MoneyFio;
};

export type MoneyDoc = {
  items: MoneyItem[];
  paid?: Record<string, string>;
  rule?: string;
  /** ID pohybů Fio, které už se započítaly → id položky (proti dvojímu započtení) */
  fioUsed?: Record<string, string>;
  /** částečně zaplaceno z Fio (Kč) podle id položky */
  fioPart?: Record<string, number>;
};

export type OutgoingTx = {
  id: string;
  date: string;
  /** kladná částka v Kč */
  amountKc: number;
  vs: string | null;
  account: string | null;
  text: string;
};

export const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const pad = (n: number) => String(n).padStart(2, "0");

/** Položky platné pro daný měsíc (YYYY-MM): pravidelné se rozvinou na „id@YYYY-MM“ s datem splatnosti. */
export function expandMonth(items: MoneyItem[], ym: string): MoneyItem[] {
  const out: MoneyItem[] = [];
  for (const i of items) {
    if (!i.repeat) {
      out.push(i);
      continue;
    }
    if (i.repeat.from && ym < i.repeat.from.slice(0, 7)) continue;
    if (i.repeat.until && ym > i.repeat.until.slice(0, 7)) continue;
    const [y, m] = ym.split("-").map(Number);
    const last = new Date(y, m, 0).getDate();
    const d = Math.min(Math.max(1, Math.round(i.repeat.day) || 1), last);
    out.push({ ...i, id: `${i.id}@${ym}`, dueDate: `${ym}-${pad(d)}`, repeat: undefined });
  }
  return out;
}

function matches(f: MoneyFio, tx: OutgoingTx): boolean {
  if (f.vs && tx.vs && f.vs.replace(/^0+/, "") === tx.vs.replace(/^0+/, "")) return true;
  if (f.ucet && tx.account && norm(tx.account).replace(/\s/g, "").includes(norm(f.ucet).replace(/\s/g, ""))) return true;
  if (f.ucet && norm(tx.text).replace(/\s/g, "").includes(norm(f.ucet).replace(/\s/g, ""))) return true;
  if (f.text && norm(tx.text).includes(norm(f.text))) return true;
  return false;
}

/** Nejdřívější den, od kdy se platba počítá: pravidelná = 1. den jejího měsíce; jednorázová = 120 dní před splatností (faktura se smí zaplatit dřív). */
function windowFrom(i: MoneyItem): string {
  if (!i.dueDate) return "0000-00-00";
  const d = new Date(i.dueDate + "T12:00:00Z");
  if (i.id.includes("@")) return i.dueDate.slice(0, 8) + "01";
  d.setUTCDate(d.getUTCDate() - 120);
  return d.toISOString().slice(0, 10);
}

export type FioSettle = { doc: MoneyDoc; ticked: { id: string; text: string; amountKc: number; date: string }[]; changed: boolean };

/**
 * Projde odchozí platby a odškrtne položky Kasičky, které mají nastavené `fio` a platba k nim sedí.
 * Platba se započítá jen jednou (fioUsed). Menší platba se sčítá do fioPart, odškrtne se až při plné částce.
 */
export function settleFromFio(doc: MoneyDoc, txs: OutgoingTx[], months: string[], nowIso: string): FioSettle {
  const paid = { ...(doc.paid ?? {}) };
  const used = { ...(doc.fioUsed ?? {}) };
  const part = { ...(doc.fioPart ?? {}) };
  const ticked: FioSettle["ticked"] = [];
  const seen = new Set<string>();
  const cands: MoneyItem[] = [];
  for (const ym of months) for (const i of expandMonth(doc.items ?? [], ym)) if (i.fio && !seen.has(i.id)) { seen.add(i.id); cands.push(i); }
  cands.sort((a, b) => (a.dueDate ?? "9").localeCompare(b.dueDate ?? "9"));
  const sorted = [...txs].sort((a, b) => a.date.localeCompare(b.date));
  for (const i of cands) {
    if (paid[i.id]) continue;
    for (const tx of sorted) {
      if (used[tx.id] || tx.date < windowFrom(i) || !matches(i.fio as MoneyFio, tx)) continue;
      used[tx.id] = i.id;
      part[i.id] = Math.round(((part[i.id] ?? 0) + tx.amountKc) * 100) / 100;
      if (part[i.id] >= (+i.amount || 0) - 1) {
        paid[i.id] = nowIso;
        ticked.push({ id: i.id, text: i.text, amountKc: part[i.id], date: tx.date });
        break;
      }
    }
  }
  const changed = JSON.stringify(used) !== JSON.stringify(doc.fioUsed ?? {});
  return { doc: { ...doc, paid, fioUsed: used, fioPart: part }, ticked, changed };
}
