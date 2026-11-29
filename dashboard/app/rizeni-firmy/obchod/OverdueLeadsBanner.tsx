import Link from "next/link";
import { groupByOwner, isWarm, STAGE_LABEL, type OverdueLead } from "@/lib/obchod/overdueLeads";

// Leady po termínu za celý tým (Lucie 29. 11. 2026) — červený pruh pro vedení
// (Lucie, Jarin) nahoře v Řízení firmy a v kokpitu Obchodu. Když není nic po
// termínu, nezobrazí se vůbec.
export default function OverdueLeadsBanner({ leads }: { leads: OverdueLead[] }) {
  if (leads.length === 0) return null;
  const groups = groupByOwner(leads);
  const warm = leads.filter((l) => isWarm(l.stage)).slice(0, 5);
  return (
    <section className="mb-4 rounded-xl border border-red-300 bg-red-50 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-medium text-red-900">⚠ Leady po termínu: {leads.length}</h2>
        <Link href="/rizeni-firmy/obchod?view=vsechny-leady" className="text-sm font-medium text-red-900 hover:underline">
          Otevřít leady →
        </Link>
      </div>
      <p className="mt-1 text-sm text-red-900">
        {groups.map((g) => `${g.ownerName} ${g.leads.length}`).join(" · ")}
      </p>
      {warm.length > 0 && (
        <div className="mt-3">
          <p className="text-xs font-medium uppercase tracking-wide text-red-800">Mají zájem – volat první</p>
          <ul className="mt-1 space-y-1">
            {warm.map((l) => (
              <li key={l.leadId} className="text-sm">
                <Link href={`/rizeni-firmy/obchod/leady/${l.leadId}`} className="font-medium text-red-950 hover:underline">
                  {l.name}
                </Link>
                <span className="text-red-900">
                  {" "}
                  · {STAGE_LABEL[l.stage] ?? l.stage}
                  {l.ownerName ? ` · ${l.ownerName}` : " · bez obchodníka"}
                  {" · termín "}
                  {new Intl.DateTimeFormat("cs-CZ", { timeZone: "Europe/Prague", day: "numeric", month: "numeric" }).format(l.nextFollowUpAt)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
