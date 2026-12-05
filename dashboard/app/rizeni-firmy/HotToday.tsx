import Link from "next/link";
import { groupByOwner, type OverdueLead } from "@/lib/obchod/overdueLeads";

// „Co hoří dnes“ (Lucie 29. 11. 2026, audit TOP 5, bod 5): nahoře v Řízení
// firmy jen věci, které čekají na zásah. Ukazuje se jen to, co je > 0;
// když nic, jedna zelená věta.
// Lucie 5. 12. 2026: žlutý a červený rámeček zabíraly na mobilu celou plochu
// a nebylo jasné, co znamenají → jeden malý seznam, každá věc na jednom řádku
// srozumitelnými slovy; leady po termínu za tým jsou tady jako jeden řádek
// (celý seznam „volat první“ zůstává v kokpitu Obchodu). „Odesláno bez šarže“
// Lucie zrušila („už to prostě neřešme“) — kontrola zůstává ve Výrobě → Šarže.
type Props = {
  newOrders: number;
  awaitingPayment: number;
  overdueOrders: number | null;
  expiringBatches: number | null;
  myOverdueLeads: number;
  /** Leady po termínu za celý tým (jen vedení) */
  teamOverdueLeads?: OverdueLead[];
};

function plural(n: number, one: string, few: string, many: string) {
  return n === 1 ? one : n >= 2 && n <= 4 ? few : many;
}

function firstName(full: string) {
  const map: Record<string, string> = { "Jaroslav Viner": "Jarin", "Jaroslav Blahout": "Jarda" };
  return map[full] ?? full.split(" ")[0];
}

export default function HotToday({ newOrders, awaitingPayment, overdueOrders, expiringBatches, myOverdueLeads, teamOverdueLeads = [] }: Props) {
  const team = teamOverdueLeads.length;
  type Item = { n: number; text: string; detail?: string; href: string; tone: "red" | "amber" };
  const all: Item[] = [
    {
      n: team,
      text: `${plural(team, "lead", "leady", "leadů")} po termínu volání`,
      detail: groupByOwner(teamOverdueLeads).map((g) => `${firstName(g.ownerName)} ${g.leads.length}`).join(" · "),
      href: "/rizeni-firmy/obchod?view=vsechny-leady",
      tone: "red",
    },
    { n: myOverdueLeads, text: `${plural(myOverdueLeads, "můj lead", "moje leady", "mých leadů")} po termínu volání`, href: "/rizeni-firmy/obchod?view=moje-leady", tone: "red" },
    { n: newOrders, text: plural(newOrders, "nová objednávka – vyřídit", "nové objednávky – vyřídit", "nových objednávek – vyřídit"), href: "/rizeni-firmy/objednavky?filter=new", tone: "amber" },
    { n: awaitingPayment, text: `${plural(awaitingPayment, "objednávka čeká", "objednávky čekají", "objednávek čeká")} na platbu`, href: "/rizeni-firmy/objednavky?filter=awaiting_payment", tone: "amber" },
    { n: overdueOrders ?? 0, text: `${plural(overdueOrders ?? 0, "objednávka", "objednávky", "objednávek")} po termínu odeslání`, href: "/rizeni-firmy/objednavky-po-terminu", tone: "red" },
    { n: expiringBatches ?? 0, text: `${plural(expiringBatches ?? 0, "várce", "várkám", "várkám")} končí trvanlivost do 3 dnů`, href: "/rizeni-firmy/vyroba/sarze", tone: "amber" },
  ];
  const items = all.filter((i) => i.n > 0);

  if (items.length === 0) {
    return (
      <p className="mb-4 rounded-xl border border-begina-primary-200 bg-begina-primary-50 px-4 py-2.5 text-sm text-begina-primary-900">
        ✓ Dnes nic nehoří.
      </p>
    );
  }
  return (
    <section aria-label="Co hoří dnes" className="mb-4 overflow-hidden rounded-xl border border-neutral-200 bg-white">
      <h2 className="px-3 pt-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">🔥 Co hoří dnes</h2>
      <ul className="divide-y divide-neutral-100">
        {items.map((i) => (
          <li key={i.href}>
            <Link href={i.href} className="flex min-h-11 items-center gap-2.5 px-3 py-2 hover:bg-neutral-50">
              <span
                className={`inline-flex h-7 min-w-7 shrink-0 items-center justify-center rounded-full px-1.5 text-sm font-semibold ${
                  i.tone === "red" ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-900"
                }`}
              >
                {i.n}
              </span>
              <span className="min-w-0 flex-1 text-sm leading-snug text-neutral-800">
                {i.text}
                {i.detail && <span className="block text-xs text-neutral-500">{i.detail}</span>}
              </span>
              <span aria-hidden="true" className="text-neutral-400">›</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
