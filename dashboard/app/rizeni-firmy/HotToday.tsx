import Link from "next/link";

// „Co hoří dnes“ (Lucie 29. 11. 2026, audit TOP 5, bod 5): nahoře v Řízení
// firmy jen věci, které čekají na zásah. Ukazuje se jen to, co je > 0;
// když nic, jedna zelená věta. Leady po termínu má vedení v červeném pruhu
// pod tím (OverdueLeadsBanner), obchodník tady jako vlastní číslo.
type Props = {
  newOrders: number;
  awaitingPayment: number;
  overdueOrders: number | null;
  expiringBatches: number | null;
  myOverdueLeads: number;
  /** Odeslané položky za 7 dní bez šarže (29. 11. 2026) */
  shippedNoBatch?: number | null;
};

export default function HotToday({ newOrders, awaitingPayment, overdueOrders, expiringBatches, myOverdueLeads, shippedNoBatch = null }: Props) {
  const items = [
    { n: myOverdueLeads, label: "mých leadů po termínu", href: "/rizeni-firmy/obchod?view=moje-leady" },
    { n: newOrders, label: newOrders === 1 ? "nová objednávka" : "nové objednávky", href: "/rizeni-firmy/objednavky?filter=new" },
    { n: awaitingPayment, label: "čeká na platbu", href: "/rizeni-firmy/objednavky?filter=awaiting_payment" },
    { n: overdueOrders ?? 0, label: "objednávky po termínu", href: "/rizeni-firmy/objednavky-po-terminu" },
    { n: expiringBatches ?? 0, label: "šarže končí do 3 dnů", href: "/rizeni-firmy/vyroba/sarze" },
    { n: shippedNoBatch ?? 0, label: "odesláno bez šarže (7 dní)", href: "/rizeni-firmy/vyroba/sarze" },
  ].filter((i) => i.n > 0);

  if (items.length === 0) {
    return (
      <p className="mb-4 rounded-xl border border-begina-primary-200 bg-begina-primary-50 px-4 py-3 text-sm text-begina-primary-900">
        ✓ Dnes nic nehoří.
      </p>
    );
  }
  return (
    <section className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 p-3 sm:p-4">
      <h2 className="mb-2 text-sm font-semibold text-amber-900">🔥 Co hoří dnes</h2>
      <ul className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {items.map((i) => (
          <li key={i.label}>
            <Link href={i.href} className="block rounded-xl border border-amber-200 bg-white p-3 hover:border-amber-400">
              <span className="block text-xl font-medium text-amber-900">{i.n}</span>
              <span className="text-xs text-amber-900">{i.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
