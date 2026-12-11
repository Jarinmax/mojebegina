import WhatsAppButtons from "./WhatsAppButtons";
import LeadEmailPanel from "./LeadEmailPanel";
import { pendingEmailRequest } from "@/lib/obchod/emailRequest";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLeadDetail, listLeadSourceOrders, listStaffOptions } from "@/lib/data/leads";
import { SOURCE_LABELS } from "../../leadLabels";
import LeadStageBadge, { FollowUpBadge } from "../../LeadStageBadge";
import CallLogForm from "./CallLogForm";
import LeadStageSelect from "./LeadStageSelect";
import LeadProfilePanel from "./LeadProfilePanel";
import type { LeadStage } from "@/lib/data/leadValidation";
import ReferralPanel from "./ReferralPanel";
import { salesPhoneFor } from "@/lib/obchod/emailTemplates";
import RewardAssignmentPanel from "./RewardAssignmentPanel";
import { getLeadRewardAssignment } from "@/lib/data/jardaRewards";
import { pragueDateLabel } from "@/lib/data/callHistoryValidation";
import LeadOwnerForm from "./LeadOwnerForm";
import CompanyDetailsForm from "./CompanyDetailsForm";
import LeadActivityTimeline from "./LeadActivityTimeline";
import type { LeadSource } from "@/lib/data/leadValidation";
import { leadBackLink } from "@/lib/data/callHistoryValidation";
import { db } from "@/lib/db/client";
import { getLeadPurchaseHistory } from "@/lib/data/purchaseHistorySync";
import PurchaseHistoryCard from "./PurchaseHistoryCard";
import { getAuthContext } from "@/lib/data/authContext";
import { canReadSalesManual } from "@/lib/data/salesManualAuth";
import { callCheatsheetSections } from "@/lib/obchod/callCheatsheet";
import { suggestHeardFrom } from "@/lib/data/heardFrom";
import { getGoogleCalendarConnectionStatus } from "@/lib/data/googleCalendar";
import { listCustomersInCity, normalizeCity } from "@/lib/data/nearbyCustomers";
import { organizations } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Security Phase 16.3 — přeuspořádáno podle skutečného telefonního
// workflow (otevřít lead → zavolat → zapsat výsledek → další krok → další
// lead), ověřeného prvním reálným E2E testem na iPhonu:
//   A. Kontaktní hlavička (kdo/kde/jak zavolat) — nahoře, bez scrollování
//   B. Zápis po hovoru — hlavní pracovní blok, hned pod hlavičkou
//   C. Administrativa (doplnění firmy, owner/akvizice, převod na
//      zákazníka, zdroj/IČO) — dolů, používá se řídce
//   D. Aktivita — dole, beze změny
// Žádná funkcionalita se neodstranila, jen přeskupila.
export default async function LeadDetailPage(props: PageProps<"/rizeni-firmy/obchod/leady/[id]">) {
  const { id } = await props.params;
  // Odkaz zpět tam, odkud Jarda přišel (Hovory a kontakty, Moje práce, Dnešní volání).
  const back = leadBackLink((await props.searchParams).zpet);

  if (!UUID_RE.test(id)) {
    notFound();
  }

  const detail = await getLeadDetail(id);
  if (!detail) {
    notFound();
  }
  const { lead, activity } = detail;
  const pendingEmail = pendingEmailRequest(activity.map((a) => ({ kind: a.kind, body: a.body, createdAt: new Date(a.createdAt) })));
  const [staff, sourceOrders, reward, purchases] = await Promise.all([listStaffOptions(), listLeadSourceOrders(lead.id), getLeadRewardAssignment(lead.id), getLeadPurchaseHistory(db, lead.id)]);

  // Komu se termín dalšího kontaktu zapíše do Google kalendáře (vlastník
  // leadu; u leadu bez vlastníka ten, kdo se dovolá = přihlášený).
  const ctx = await getAuthContext();
  const calendarUserId = lead.ownerUserId ?? ctx?.userId ?? null;
  let calendar: { ownerName: string | null; connected: boolean; isMe: boolean } | null = null;
  if (calendarUserId) {
    try {
      const status = await getGoogleCalendarConnectionStatus(calendarUserId);
      calendar = {
        ownerName: lead.ownerName,
        connected: status.connected,
        isMe: calendarUserId === ctx?.userId,
      };
    } catch {
      calendar = null;
    }
  }
  const showManual = canReadSalesManual(ctx);

  // Jarin 30. 11. 2026: typ podniku a město musí svítit hned nahoře + jestli tam už máme zákazníka.
  const cityLabel = lead.city ? lead.city.charAt(0).toLocaleUpperCase("cs") + lead.city.slice(1) : null;
  let nearby: Awaited<ReturnType<typeof listCustomersInCity>> = [];
  try {
    nearby = await listCustomersInCity(lead.city);
  } catch (error) {
    console.error("listCustomersInCity", error);
  }

  // Jarin 8. 12. 2026: převedený lead = tentýž zákazník. Hlavička nese název
  // zákazníka (osoba pod ním) a „ve stejném městě“ nesmí ukazovat jeho samotného.
  let customerName: string | null = null;
  if (lead.convertedOrganizationId) {
    try {
      const [org] = await db
        .select({ name: organizations.name })
        .from(organizations)
        .where(eq(organizations.id, lead.convertedOrganizationId))
        .limit(1);
      customerName = org?.name ?? null;
    } catch (error) {
      console.error("convertedOrganization", error);
    }
  }
  if (customerName) {
    const own = normalizeCity(customerName);
    nearby = nearby.filter((c) => normalizeCity(c.name) !== own);
  }
  const headerName = customerName ?? lead.displayName;
  const headerSub = customerName ? lead.contactName : lead.companyName ? lead.contactName : null;

  return (
    <div>
      <Link href={back.href} className="text-sm text-neutral-500 hover:text-begina-primary-900">
        {back.label}
      </Link>

      {/* A. Kontaktní hlavička — vše, co Jarda potřebuje vidět dřív, než
          zvedne telefon, bez scrollování. */}
      <div className="bg-white border border-neutral-200 rounded-xl p-4 mt-2 mb-4">
        <h1 className="text-lg font-medium text-begina-primary-900">{headerName}</h1>
        {headerSub && headerSub !== headerName && (
          <p className="text-sm text-neutral-600 mt-0.5">{headerSub}</p>
        )}

        {/* Lucie 5. 12. 2026: Zavolat a Fáze vedle sebe nahoře; fáze = 1 klik. */}
        <div className="flex items-end gap-2 flex-wrap mt-3 mb-2">
          {lead.contactPhone && (
            <a
              href={`tel:${lead.contactPhone.replace(/\s+/g, "")}`}
              className="flex-1 min-w-[10rem] inline-flex items-center justify-center gap-2 text-base font-semibold text-begina-primary-50 bg-begina-primary-900 rounded-xl px-4 py-3"
            >
              📞 Zavolat
            </a>
          )}
          {lead.stage === "converted" ? (
            <LeadStageBadge stage={lead.stage} />
          ) : (
            <LeadStageSelect leadId={lead.id} stage={lead.stage as LeadStage} />
          )}
        </div>
        <div className="flex items-center gap-2 flex-wrap mb-3">
          {lead.contactPhone && <span className="text-sm text-neutral-600">{lead.contactPhone}</span>}
          {lead.stage !== "converted" && (
            <FollowUpBadge overdue={lead.followUpOverdue} dueAt={lead.nextFollowUpAt} />
          )}
        </div>

        <div className="flex flex-col gap-2">
          {lead.contactEmail && (
            <a
              href={`mailto:${lead.contactEmail}`}
              className="text-sm text-neutral-600 hover:text-begina-primary-900 self-start"
            >
              {lead.contactEmail}
            </a>
          )}
          <LeadProfilePanel
            leadId={lead.id}
            profile={{ venueType: lead.venueType, seats: lead.seats, kitchen: lead.kitchen, soupNow: lead.soupNow, soupSupplier: lead.soupSupplier }}
            cityLabel={cityLabel}
            sourceLabel={SOURCE_LABELS[lead.source as LeadSource] ?? lead.source}
          />
          <div>
            {nearby.length > 0 && (
              <div className="mt-2 rounded-md bg-emerald-50 border border-emerald-200 px-2 py-1.5 text-sm text-emerald-900">
                <p className="font-medium">🟢 Ve stejném městě ({cityLabel}) už máme zákazníka:</p>
                <ul className="mt-0.5">
                  {nearby.map((c) => (
                    <li key={c.name}>
                      {c.name}
                      {c.lastAt ? ` — naposledy ${new Date(c.lastAt).toLocaleDateString("cs-CZ", { timeZone: "Europe/Prague" })}` : ""}
                      {c.orders > 1 ? ` (${c.orders}×)` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* B. Zápis po hovoru — hlavní pracovní blok. */}
      {lead.stage !== "converted" && (
        <div className="bg-white border border-neutral-200 rounded-xl p-4 mb-4">
          <CallLogForm
            leadId={lead.id}
            nextFollowUpAt={lead.nextFollowUpAt}
            nextStepNote={lead.nextStepNote}
            calendarSync={lead.calendarSync}
            unowned={lead.ownerUserId === null}
            heardFrom={lead.heardFrom}
            heardFromDetail={lead.heardFromDetail}
            suggestedHeardFrom={suggestHeardFrom(lead.source)}
            calendar={calendar}
            contactPhone={lead.contactPhone}
            contactEmail={lead.contactEmail}
            contactName={lead.contactName}
            salesPhone={salesPhoneFor(ctx?.userId)}
            salesName={ctx?.name ?? null}
          />
        </div>
      )}

      {reward.visible && (
        <RewardAssignmentPanel
          leadId={lead.id}
          isManager={reward.isManager}
          canRecord={reward.canRecord}
          canConfirm={reward.canConfirm}
          canCancel={reward.canCancel}
          products={reward.products}
          assignment={
            reward.assignment
              ? {
                  typeLabel: reward.assignment.typeLabel,
                  basis: reward.assignment.basis,
                  recordedAt: pragueDateLabel(reward.assignment.recordedAt),
                  confirmed: reward.assignment.confirmedAt !== null,
                  note: reward.assignment.note,
                  upsellProducts: reward.assignment.upsellProducts,
                }
              : null
          }
        />
      )}

      {lead.stage === "converted" && !lead.convertedOrganizationId && sourceOrders.length > 0 && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 mb-4 text-sm text-emerald-800">
          Zákazník/zákaznice – soukromá osoba (bez IČO). Objednávky:{" "}
          {sourceOrders.map((o) => (o.orderNumber ? `č. ${o.orderNumber}` : "bez čísla")).join(", ")}
        </div>
      )}

      {/* Jarin 7. 12. 2026: když zákazník sám na e-shop nejde, objednávku zadá obchodník za něj. */}
      {lead.stage !== "not_interested" && (
        <a
          href={`/rizeni-firmy/obchod/leady/${lead.id}/objednat`}
          className="mb-3 flex items-center justify-between rounded-xl bg-emerald-700 px-4 py-3 text-base font-semibold text-white"
        >
          <span>🛒 Objednat za zákazníka</span>
          <span aria-hidden>→</span>
        </a>
      )}

      {lead.stage === "converted" && lead.convertedOrganizationId ? (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 mb-4 text-sm text-emerald-800">
          Tento lead je propojený se zákazníkem.{" "}
          <Link href={`/rizeni-firmy/obchod/zakaznici/${lead.convertedOrganizationId}`} className="underline font-medium">
            Zobrazit zákazníka →
          </Link>
        </div>
      ) : (
        lead.stage !== "not_interested" && (
          <Link
            href={`/rizeni-firmy/obchod/leady/${lead.id}/prevest`}
            className="mb-4 flex items-center justify-between rounded-xl border border-neutral-200 bg-white px-4 py-3 text-sm font-medium text-begina-primary-900"
          >
            <span>Objednal/a? Převést na zákazníka</span>
            <span aria-hidden>→</span>
          </Link>
        )
      )}

      {/* Lucie 5. 12. 2026: všechno, co se při hovoru nepotřebuje, je pod jedním „Další“. */}
      <details className="bg-white border border-neutral-200 rounded-xl px-4 py-3 mb-4">
        <summary className="cursor-pointer select-none text-base font-medium text-begina-primary-900">
          Další ▸ <span className="text-sm font-normal text-neutral-500">tahák, e-mail, WhatsApp, doporučení, firma, obchodník, nákupy</span>
        </summary>
        <div className="mt-3 flex flex-col gap-2">
          {showManual && (
            // 2. 12. 2026 (Lucie): v každém leadu taháček i manuál ke stažení jako PDF – ať si obchodník otevře, co mu vyhovuje
            <div className="mt-1 flex flex-wrap gap-2">
              <a
                href="/rizeni-firmy/obchod/manual/tahacek-pdf"
                target="_blank"
                className="inline-flex items-center gap-1.5 rounded-lg bg-begina-primary-900 px-3 py-2 text-sm font-medium text-white hover:bg-begina-primary-800"
              >
                ⬇ Taháček k hovoru (PDF)
              </a>
              <a
                href="/rizeni-firmy/obchod/manual/pdf"
                target="_blank"
                className="inline-flex items-center gap-1.5 rounded-lg border border-begina-primary-200 bg-white px-3 py-2 text-sm font-medium text-begina-primary-900 hover:border-begina-primary-400"
              >
                ⬇ Manuál pro obchodníky (PDF)
              </a>
            </div>
          )}
          {showManual && (
            <WhatsAppButtons leadId={lead.id} phone={lead.contactPhone} salesName={ctx?.name ?? null} salesPhone={salesPhoneFor(ctx?.userId)} />
          )}
          {showManual && (
            <LeadEmailPanel leadId={lead.id} email={lead.contactEmail} contactName={lead.contactName} pendingRequest={pendingEmail ? { text: pendingEmail.text, at: pendingEmail.createdAt.toLocaleString("cs-CZ", { timeZone: "Europe/Prague", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }) } : null} />
          )}
          {showManual && (
            // Taháček přímo v kartě (nápad Jarina, 30. 11. 2026) – stejný text jako v Manuálu, oprava se projeví všude.
            <details className="mt-1 rounded-lg border border-begina-primary-200 bg-begina-primary-50/40">
              <summary className="cursor-pointer select-none px-3 py-2 text-sm font-medium text-begina-primary-900">📘 Taháček k hovoru</summary>
              <div className="flex flex-col gap-3 px-3 pb-3 text-sm text-neutral-800">
                {callCheatsheetSections().map((section) => (
                  <div key={section.title} className={section.tone === "warning" ? "rounded-md bg-amber-50 p-2" : ""}>
                    <p className="font-semibold">{section.title}</p>
                    {(section.paragraphs ?? []).map((t) => (
                      <p key={t} className="mt-1">{t}</p>
                    ))}
                    {section.items && (
                      <ul className="mt-1 list-disc pl-5">
                        {section.items.map((t) => (
                          <li key={t}>{t}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
                <Link href="/rizeni-firmy/obchod/manual" target="_blank" className="self-start text-xs text-begina-primary-900 underline">Celý manuál pro obchodníky</Link>
              </div>
            </details>
          )}
        </div>
        <div className="mt-4">
      {/* Jarin 2. 12. 2026: u každého leadu se ptát na doporučení (nový lead zdarma). */}
      <div className="mb-4">
        <ReferralPanel leadId={lead.id} />
      </div>

      {/* C. Administrativa — používá se řídce, proto pod hlavní prací. */}
      <div
        className={`rounded-xl p-3 mb-4 border ${
          lead.companyName ? "bg-white border-neutral-200" : "bg-amber-50 border-amber-200"
        }`}
      >
        <p className={`text-xs mb-2 ${lead.companyName ? "text-neutral-500" : "text-amber-800"}`}>
          {lead.companyName
            ? "Firma / provozovna"
            : "Firma/provozovna zatím neznámá — doplň ji (stačí IČO nebo název, zbytek se doplní z ARES)."}
        </p>
        <CompanyDetailsForm leadId={lead.id} companyName={lead.companyName} ico={lead.ico} address={lead.address} />
      </div>

      {/* 22. 11. 2026: přiřazení obchodníka je zabalené, ať pod zápisem
          po hovoru nesvítí další tlačítka k uložení. */}
      <details className="bg-white border border-neutral-200 rounded-xl p-4 mb-4 group">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm">
          <span>
            <span className="text-neutral-500">Obchodník: </span>
            <span className="font-medium text-begina-primary-900">{lead.ownerName ?? "nikdo"}</span>
          </span>
          <span className="font-medium text-begina-primary-900 underline underline-offset-2 group-open:hidden">Upravit</span>
          <span className="hidden text-neutral-500 group-open:inline">Zavřít</span>
        </summary>
        <div className="mt-3">
        <LeadOwnerForm
          leadId={lead.id}
          ownerUserId={lead.ownerUserId}
          ownerName={lead.ownerName}
          acquiredByUserId={lead.acquiredByUserId}
          acquiredByName={lead.acquiredByName}
          staff={staff}
        />
        </div>
      </details>

      <PurchaseHistoryCard history={purchases.history} lastSync={purchases.lastSync} />

      <details className="bg-white border border-neutral-200 rounded-xl px-4 py-3 mb-4">
        <summary className="cursor-pointer text-sm text-neutral-600">Další údaje (zdroj)</summary>
        <div className="mt-3 flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-xs text-neutral-500 mb-0.5">Zdroj</p>
            <p className="text-sm text-begina-primary-900">{SOURCE_LABELS[lead.source as LeadSource] ?? lead.source}</p>
          </div>
        </div>
        </div>
      </details>

        </div>
      </details>

      {/* D. Aktivita — beze změny, dole. */}
      <div className="mb-4">
        <h2 className="text-sm font-medium text-begina-primary-900 mb-2">Aktivita</h2>
        <div className="bg-white border border-neutral-200 rounded-xl p-4">
          <LeadActivityTimeline activity={activity} />
        </div>
      </div>
    </div>
  );
}
