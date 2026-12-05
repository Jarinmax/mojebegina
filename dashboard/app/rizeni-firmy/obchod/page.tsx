import Link from "next/link";
import { getCockpitCounts, listLeads, listInactiveLeads, listCustomers, listFreshLeads, getHeardFromSummary } from "@/lib/data/leads";
import { HEARD_FROM_SHORT, isHeardFrom } from "@/lib/data/heardFrom";
import { getAuthContext } from "@/lib/data/authContext";
import { isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { canViewJardaRewards, isJardaCardManager } from "@/lib/data/jardaRewards";
import { isDailyCallCurator, isDailyCallWorker } from "@/lib/data/dailyCallsAuth";
import MetaImportButton from "./MetaImportButton";
import CockpitTiles from "./CockpitTiles";
import OverdueLeadsBanner from "./OverdueLeadsBanner";
import { loadTeamOverdueLeads } from "@/lib/obchod/overdueLeadsServer";
import LeadCard from "./LeadCard";
import LeadBrowser, { LeadQuickSearch } from "./LeadBrowser";
import CustomerBrowser from "./CustomerBrowser";

// Security Phase 16 (Obchod/CRM 1.0) — prodejní kokpit. Autorizace (ADMIN
// nebo EXECUTIVE) řeší app/rizeni-firmy/layout.tsx nad touto stránkou,
// každá volaná funkce v lib/data/leads.ts si ji navíc ověřuje sama.
export const dynamic = "force-dynamic";

const VIEWS = ["moje-leady", "moji-zakaznici", "vsechny-leady", "vsichni-zakaznici"] as const;
type View = (typeof VIEWS)[number];

const VIEW_LABELS: Record<View, string> = {
  "moje-leady": "Moje leady",
  "moji-zakaznici": "Moji zákazníci",
  "vsechny-leady": "Všechny leady",
  "vsichni-zakaznici": "Všichni zákazníci",
};

function isView(value: string | undefined): value is View {
  return VIEWS.includes(value as View);
}

export default async function ObchodPage(props: PageProps<"/rizeni-firmy/obchod">) {
  const searchParams = await props.searchParams;
  const viewParam = Array.isArray(searchParams.view) ? searchParams.view[0] : searchParams.view;
  const ctx = await getAuthContext();
  // 22. 11. 2026 (Lucie): kdo nemá vlastní leady (Lucie), viděl prázdnou
  // záložku „Moje leady“ a myslel si, že ostatní leady zmizely. Bez
  // vlastních leadů se proto otevře „Všechny leady“.
  let activeView: View;
  if (isView(viewParam)) {
    activeView = viewParam;
  } else {
    const mine = await listLeads("mine");
    activeView = mine.length > 0 ? "moje-leady" : "vsechny-leady";
  }
  const showDailyCallsLink = isDailyCallCurator(ctx) || isDailyCallWorker(ctx);

  const counts = await getCockpitCounts();
  const teamOverdue = isJardaCardManager(ctx) ? await loadTeamOverdueLeads().catch(() => []) : [];

  const isLeadsView = activeView === "moje-leady" || activeView === "vsechny-leady";
  const leadFilter = activeView === "moje-leady" ? "mine" : "all";
  const customerFilter = activeView === "moji-zakaznici" ? "mine" : "all";

  const [leadCards, customerCards, newLeads, heardSummary, inactiveLeads] = await Promise.all([
    isLeadsView ? listLeads(leadFilter) : Promise.resolve(null),
    !isLeadsView ? listCustomers(customerFilter) : Promise.resolve(null),
    listFreshLeads(),
    getHeardFromSummary(),
    isLeadsView ? listInactiveLeads().catch(() => []) : Promise.resolve([]),
  ]);
  const allLeadCards = leadCards;

  // Na záložce „Všechny leady“ jsou nové leady už nahoře v seznamu — blok by je zdvojil.
  // 22. 11. 2026 (Lucie u Jarina): v „Mých leadech“ jen moji noví + volné
  // (bez obchodníka), ne nové leady kolegy.
  const shownNewLeads =
    activeView === "moje-leady" ? newLeads.filter((l) => !l.ownerUserId || l.ownerUserId === ctx?.userId) : newLeads;
  const showNewLeadsBlock = shownNewLeads.length > 0 && activeView !== "vsechny-leady";

  return (
    <div>
      <div className="flex items-start justify-between gap-3 mb-1">
        <div>
          <h1 className="text-lg font-medium text-begina-primary-900">Obchod / CRM</h1>
          <p className="text-sm text-neutral-500 mt-0.5">Leady, zákazníci a obchodní pipeline</p>
        </div>
        <div className="flex flex-col items-end gap-2 sm:flex-row sm:items-center">
          {canViewJardaRewards(ctx) && (
            <Link
              href="/prace/odmeny"
              className="text-sm font-medium text-begina-primary-900 border border-begina-primary-900 rounded-lg px-4 py-2 whitespace-nowrap"
            >
              Obchodníci a odměny
            </Link>
          )}
          <Link
            href="/rizeni-firmy/obchod/leady/novy"
            className="text-sm font-medium text-begina-primary-50 bg-begina-primary-900 rounded-lg px-4 py-2 whitespace-nowrap"
          >
            Nový lead
          </Link>
        </div>
      </div>

      <div className="flex items-center gap-1 mt-3 mb-1 flex-wrap">
        {VIEWS.map((view) => (
          <Link
            key={view}
            href={`/rizeni-firmy/obchod?view=${view}`}
            className={`text-sm font-medium rounded-lg px-3 py-1.5 ${
              activeView === view
                ? "bg-begina-primary-900 text-begina-primary-50"
                : "bg-white border border-neutral-200 text-neutral-600 hover:border-begina-primary-300"
            }`}
          >
            {VIEW_LABELS[view]}
          </Link>
        ))}
      </div>

      {isLeadsView && <LeadQuickSearch leads={[...(allLeadCards ?? []), ...inactiveLeads]} />}

      {ctx && isInvoiceIssuer(ctx) && (
        <Link
          href="/rizeni-firmy/obchod/kavarny"
          className="block bg-white border border-begina-primary-200 rounded-xl p-4 mt-3 text-sm font-medium text-begina-primary-900"
        >
          Přehled kaváren – nákupy, zisk, kdo by měl objednat →
        </Link>
      )}

      {showDailyCallsLink && (
        <Link
          href="/rizeni-firmy/obchod/dnes"
          className="block bg-white border border-begina-primary-200 rounded-xl p-4 mt-3 text-sm font-medium text-begina-primary-900"
        >
          Dnešní volání →
        </Link>
      )}


      {showNewLeadsBlock && (
        <section className="mt-4 flex flex-col gap-2">
          <h2 className="text-sm font-medium text-begina-primary-900">
            {activeView === "moje-leady" ? "Noví — ještě jsi nevolal" : "Nové leady — zatím nikdo nevolal"} ({shownNewLeads.length})
          </h2>
          <p className="text-xs text-neutral-500">
            Zůstanou tu, dokud obchodník neuloží první zápis po hovoru. Přiřazený obchodník dostal e-mail a volá on; bez obchodníka: kdo zavolá a dovolá se, tomu se kontakt přiřadí.
          </p>
          {shownNewLeads.map((lead) => (
            <LeadCard key={lead.id} lead={lead} fresh />
          ))}
        </section>
      )}

      <div className="mb-4 mt-4">
        <OverdueLeadsBanner leads={teamOverdue} />
        <CockpitTiles counts={counts} />
      </div>

      {activeView === "vsechny-leady" && (
      <section className="mb-4 rounded-xl border border-neutral-200 bg-white p-4">
        <h2 className="text-sm font-medium text-begina-primary-900">Odkud nás zákazníci znají</h2>
        {heardSummary.counts.length === 0 ? (
          <p className="mt-1 text-sm text-neutral-500">Zatím nic zjištěno — vyplňuje se po každém hovoru, kdy se obchodník dovolá.</p>
        ) : (
          <ul className="mt-2 flex flex-wrap gap-2">
            {heardSummary.counts.map((c) => (
              <li key={c.key} className="rounded-full bg-begina-primary-50 px-3 py-1 text-sm text-begina-primary-900">
                {isHeardFrom(c.key) ? HEARD_FROM_SHORT[c.key] : c.key} <strong>{c.count}</strong>
              </li>
            ))}
          </ul>
        )}
        {heardSummary.missing > 0 && (
          <p className="mt-2 text-xs text-red-700">U {heardSummary.missing} kontaktů, kterým už někdo volal, to zatím chybí.</p>
        )}
      </section>
      )}

      <h2 className="text-sm font-medium text-begina-primary-900 mb-2">
        {VIEW_LABELS[activeView]}
        {isLeadsView && allLeadCards ? ` (${allLeadCards.length})` : customerCards ? ` (${customerCards.length})` : ""}
      </h2>
      {isLeadsView ? (
        <LeadBrowser leads={allLeadCards ?? []} showOwnerFilter={activeView === "vsechny-leady"} />
      ) : (
        <CustomerBrowser customers={customerCards ?? []} />
      )}
      {isDailyCallCurator(ctx) && (
        <div className="mt-6">
          <MetaImportButton />
        </div>
      )}
    </div>
  );
}
