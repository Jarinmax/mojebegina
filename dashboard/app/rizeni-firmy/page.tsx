import { companyOverview } from "@/lib/content/companyOverview";
import { listOrders } from "@/lib/data/orders";
import { loadOverdueReport } from "@/lib/eshop/overdueOrdersServer";
import { getCockpitCounts } from "@/lib/data/leads";
import { getAuthContext } from "@/lib/data/authContext";
import { isCeoFocusAllowed } from "@/lib/data/ceoFocusAuth";
import { agentConfig } from "@/lib/agent/config";
import { hasAnySkladAccess } from "@/lib/data/skladAuth";
import { isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import CompanyOverviewIntro from "./CompanyOverviewIntro";
import SectionMenu from "./SectionMenu";
import HotToday from "./HotToday";
import { batchesTableExists, expiringLines, listBatches, todayPrague } from "@/lib/vyroba/batchesServer";
import { shippedWithoutBatch } from "@/lib/vyroba/batchAllocation";
import { canReadSalesManual } from "@/lib/data/salesManualAuth";
import OverdueLeadsBanner from "./obchod/OverdueLeadsBanner";
import { loadTeamOverdueLeads } from "@/lib/obchod/overdueLeadsServer";
import { isJardaCardManager } from "@/lib/data/jardaRewards";
import { helpersTablesExist, pendingReviewCount, reviewTablesExist } from "@/lib/brigadnici/server";
import Link from "next/link";
import { isRequestHandler, listTeamRequests } from "@/lib/data/teamRequests";

// Security Phase 8 — obsahová stránka "Řízení firmy". Autorizace (ADMIN
// nebo EXECUTIVE) řeší výhradně app/rizeni-firmy/layout.tsx nad touhle
// stránkou. NENÍ to editace organizace ani CRM — manažerská mapa firmy.
//
// Security Phase 10 (Řízení firmy 1.0) — stránka teď kromě statického
// obsahu (lib/content/companyOverview.ts) čte i první živá data
// (listCompanyNotes) — sama žádnou autorizaci nepřidává, listCompanyNotes
// si ji ověřuje sama (requireCompanyManagementContext, viz
// lib/data/companyManagement.ts), stejně jako to dělá getOrganizationDetail
// v adminovi.
//
// Security Phase 12 (Řízení firmy 2.0) — nová živá mapa (company_nodes,
// getCompanyMap) přibyla jako první sekce, NAD dosavadní statický obsah
// (lib/content/companyOverview.ts, company_notes) — ten zůstává beze
// změny, schváleno explicitně ("zachovej stávající /rizeni-firmy,
// company_notes a existující obsah").
export const dynamic = "force-dynamic";

function isoDaysAgo(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

export default async function CompanyOverviewPage() {
  const content = companyOverview;
  const { counts: orderCounts } = await listOrders();
  const crmCounts = await getCockpitCounts();
  const overdue = await loadOverdueReport().catch(() => null);
  const overdueCount = overdue ? overdue.unshipped.length + overdue.undelivered.length : null;
  // Security Phase 17 (CEO přehled 1.0) — karta se zobrazuje jen dvěma
  // konkrétním lidem (viz ceoFocusAuth.ts), ne celému okruhu ADMIN/
  // EXECUTIVE jako zbytek téhle stránky. Skutečné vynucení je v datové
  // vrstvě (requireCeoFocusContext) i na samotné /rizeni-firmy/ceo stránce
  // — tohle je jen podmíněné zobrazení odkazu.
  const ctx = await getAuthContext();
  const showCeoFocus = isCeoFocusAllowed(ctx);
  // GPT/MCP pilot — odkaz jen tomu, kdo smí asistenta připojit (allowlist).
  const agent = agentConfig();
  const showAgentLink = Boolean(agent && ctx && agent.allowedUserIds.has(ctx.userId));
  // Sklad 1.0 (mobilní tok) — odkaz se zobrazí jen tomu, kdo má aspoň
  // jedno z pěti skladových oprávnění (hasAnySkladAccess), ne každému
  // ADMIN/EXECUTIVE jako zbytek stránky — stejný vzor jako showCeoFocus
  // výš. Skutečné vynucení zůstává v datové vrstvě (lib/data/sklad.ts),
  // tohle je jen podmíněné zobrazení odkazu, aby se k focení dalo dostat
  // z mobilu jedním tapem bez ručního psaní URL (externí revize, bod 6).
  const showSklad = hasAnySkladAccess(ctx);
  // Ekonomika (příjmy, náklady) — jen Jaroslav a Lucie.
  const showEkonomika = isInvoiceIssuer(ctx);
  // Leady po termínu za celý tým — jen vedení (Lucie, Jarin), Lucie 29. 11. 2026.
  const teamOverdue = isJardaCardManager(ctx) ? await loadTeamOverdueLeads().catch(() => []) : [];
  // Šarže, které končí do 3 dnů (Co hoří dnes, 29. 11. 2026).
  const expiringBatches = await (async () => {
    try {
      if (!(await batchesTableExists())) return null;
      return expiringLines(await listBatches(), todayPrague(), 3).length;
    } catch {
      return null;
    }
  })();

  const shippedNoBatch = await shippedWithoutBatch(isoDaysAgo(7))
    .then((rows) => rows.reduce((sum, r) => sum + r.quantity, 0))
    .catch(() => null);

  // Kontrola úkolů brigádníků (Jarin 1. 12. 2026) — upozornění pro kontrolní osobu.
  const pendingReview = await (async () => {
    try {
      if (!ctx || !(await helpersTablesExist()) || !(await reviewTablesExist())) return 0;
      return await pendingReviewCount(ctx.userId, todayPrague());
    } catch {
      return 0;
    }
  })();

  // Otevřené požadavky týmu (Lucie 3. 12. 2026: „v Řízení firmy na mě nic nevyskočilo“).
  const openTeamRequests = ctx && isRequestHandler(ctx)
    ? await listTeamRequests({ status: "open", limit: 5 }).then((r) => r.requests).catch(() => [])
    : [];

  return (
    <div>
      <CompanyOverviewIntro lastUpdated={content.lastUpdated} />

      <HotToday
        newOrders={orderCounts.new}
        awaitingPayment={orderCounts.awaitingPayment}
        overdueOrders={overdueCount}
        expiringBatches={expiringBatches}
        myOverdueLeads={teamOverdue.length > 0 ? 0 : crmCounts.overdue}
        shippedNoBatch={shippedNoBatch}
      />

      {openTeamRequests.length > 0 && (
        <Link href="/prace/pozadavky" className="mb-4 block rounded-2xl bg-amber-50 p-4 text-amber-900 ring-1 ring-amber-300">
          <span className="font-semibold">📨 Požadavky týmu: {openTeamRequests.length} čeká → otevřít</span>
          <ul className="mt-1 space-y-0.5 text-sm">
            {openTeamRequests.map((r) => (
              <li key={r.id}>{r.requesterName.replace(/\s*\(přes .*\)$/, "")} žádá: {r.title}</li>
            ))}
          </ul>
        </Link>
      )}

      <OverdueLeadsBanner leads={teamOverdue} />

      {pendingReview > 0 && (
        <Link href={isInvoiceIssuer(ctx) ? "/rizeni-firmy/kontrola-brigadniku" : "/prace#brigadnici"} className="mb-4 block rounded-2xl bg-amber-50 p-4 font-semibold text-amber-900 ring-1 ring-amber-300">
          🔍 Ke kontrole: {pendingReview} {pendingReview === 1 ? "úkol" : pendingReview < 5 ? "úkoly" : "úkolů"} brigádníků → zkontrolovat
        </Link>
      )}

      <SectionMenu
        flags={{
          ekonomika: showEkonomika,
          ceoFocus: showCeoFocus,
          sklad: showSklad,
          agent: showAgentLink,
          admin: ctx?.systemRole === "ADMIN",
          manual: canReadSalesManual(ctx),
        }}
      />

    </div>
  );
}
