// Kasička plateb – odškrtnutí podle odchozích plateb z Fio (Lucie 6. 12. 2026).
// Volá cron /api/cron/fio-platby s pohyby, které už načetl (žádný další dotaz na Fio – limit 30 s na token).
import "server-only";
import type { FioTransaction } from "@/lib/eshop/fio";
import { BOARDS, loadDoc, saveDoc } from "./store";
import { settleFromFio, type MoneyDoc, type OutgoingTx } from "./moneyFioShared";
import { getSubscriptionsForOwners, deleteSubscriptionByEndpoint } from "@/lib/data/pushSubscriptions";
import { sendPushNotification } from "@/lib/data/pushSend";

const ym = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Prague", year: "numeric", month: "2-digit" }).format(d).slice(0, 7);
const kc = (n: number) => `${Math.round(n).toLocaleString("cs-CZ")} Kč`;

export function toOutgoing(txs: FioTransaction[]): OutgoingTx[] {
  return txs
    .filter((t) => t.amountHal < 0 && (t.currency === "CZK" || !t.currency))
    .map((t) => ({
      id: t.id,
      date: t.date,
      amountKc: -t.amountHal / 100,
      vs: t.vs,
      account: t.account ?? null,
      text: [t.counterparty, t.message, t.ident, t.comment, t.detail, t.account].filter(Boolean).join(" · "),
    }));
}

export async function settleMoneyFromFio(txs: FioTransaction[], now: Date): Promise<{ ticked: number; boards: string[] }> {
  const out = toOutgoing(txs);
  if (!out.length) return { ticked: 0, boards: [] };
  const prev = new Date(now.getTime() - 20 * 864e5);
  const months = [...new Set([ym(prev), ym(now)])];
  let ticked = 0;
  const boards: string[] = [];
  for (const [name, board] of Object.entries(BOARDS)) {
    const doc = (await loadDoc(board, "money/plan")) as MoneyDoc | null;
    if (!doc || !Array.isArray(doc.items) || !doc.items.some((i) => i.fio)) continue;
    const r = settleFromFio(doc, out, months, now.toISOString());
    if (!r.changed) continue;
    await saveDoc(board, "money/plan", r.doc, "fio-automat");
    boards.push(name);
    ticked += r.ticked.length;
    if (!r.ticked.length) continue;
    const subs = await getSubscriptionsForOwners([board]);
    for (const t of r.ticked) {
      for (const s of subs) {
        const res = await sendPushNotification(s, {
          title: "✅ Zaplaceno – odškrtnuto samo",
          body: `${t.text} (${kc(t.amountKc)}) odešlo z Fio ${t.date.slice(8, 10)}. ${t.date.slice(5, 7)}.`,
          url: `/rizeni-firmy/organizer?pro=${name}`,
          tag: `kasicka-${t.id}`,
        });
        if (!res.ok && res.gone) await deleteSubscriptionByEndpoint(s.endpoint);
      }
    }
  }
  return { ticked, boards };
}
