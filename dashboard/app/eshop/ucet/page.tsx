import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { formatKc } from "@/lib/format";
import { eshopBase } from "@/lib/eshop/siteServer";
import { eshopHref } from "@/lib/eshop/paths";
import { getCatalogIndex } from "@/lib/eshop/catalogServer";
import { reorderLines } from "@/lib/eshop/customerHandoff";
import { getAccountEmail, loadAccountDetails, loadAccountInvoices, loadAccountOrders, loadAccountPartner } from "@/lib/eshop/account/server";
import { orderStatusLabel } from "@/lib/eshop/account/shared";
import AccountView from "./AccountView";
import { db } from "@/lib/db/client";
import { getAppOrigin } from "@/lib/appOrigin";
import { eshopAbsoluteUrl } from "@/lib/eshop/paths";
import { loadReferralStats } from "@/lib/eshop/referralServer";
import { referralCodeLabel } from "@/lib/eshop/referral";

// Můj účet (Lucie 8. 12. 2026): partnerská sleva, objednávky, údaje do pokladny.
export const metadata: Metadata = { title: "Můj účet", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const email = await getAccountEmail();
  if (!email) redirect(eshopHref(await eshopBase(), "/prihlaseni"));
  const base = await eshopBase();
  const [orders, partner, details, index, invoices, referralStats] = await Promise.all([
    loadAccountOrders(email),
    loadAccountPartner(email),
    loadAccountDetails(email),
    getCatalogIndex().catch(() => null),
    loadAccountInvoices(email).catch(() => []),
    loadReferralStats(db, email, { create: true }).catch(() => null),
  ]);
  const company = typeof details.billingCompany === "string" && details.billingCompany ? details.billingCompany : null;
  const ico = typeof details.billingIco === "string" && details.billingIco ? details.billingIco : null;
  const progress = partner.next ? Math.min(100, Math.round((partner.monthGoodsKc / (partner.monthGoodsKc + partner.next.missingKc || 1)) * 100)) : 100;

  const orderRows = orders.map((o) => ({
    id: o.id,
    reference: o.orderNumber !== null ? String(o.orderNumber) : o.id.slice(0, 8),
    date: new Intl.DateTimeFormat("cs-CZ", { day: "numeric", month: "numeric", year: "numeric", timeZone: "Europe/Prague" }).format(new Date(o.orderedAt)),
    total: formatKc(o.totalKc),
    status: orderStatusLabel(o.paymentStatus, o.fulfillmentStatus),
    summary: o.items.filter((i) => i.unitPriceKc > 0).map((i) => (i.quantity > 1 ? `${i.quantity}× ${i.name}` : i.name)).join(", "),
    hasInvoice: o.hasInvoice,
    eshop: o.channel === "eshop",
    reorder: index ? reorderLines(o.items, index).lines : [],
  }));

  const dateFmt = new Intl.DateTimeFormat("cs-CZ", { day: "numeric", month: "numeric", year: "numeric", timeZone: "Europe/Prague" });
  const invoiceRows = invoices.map((f) => ({
    key: `${f.source}-${f.id}`,
    href: f.hasPdf ? eshopHref(base, `/ucet/doklad/${f.id}`) : null,
    number: f.number,
    date: dateFmt.format(new Date(`${f.issueDate}T12:00:00Z`)),
    total: formatKc(f.totalKc),
    paid: f.paid,
  }));

  const referral = referralStats?.code
    ? {
        code: referralCodeLabel(referralStats.code),
        link: eshopAbsoluteUrl(await getAppOrigin(), `/kosik?kod=${encodeURIComponent(referralCodeLabel(referralStats.code))}`),
        earned: referralStats.earned,
        pending: referralStats.pending,
        available: `${new Intl.NumberFormat("cs-CZ").format(referralStats.availableKc)} Kč`,
        hasReward: referralStats.availableKc > 0,
      }
    : null;

  return <AccountView referral={referral} invoiceRows={invoiceRows} email={email} company={company} ico={ico} partner={partner} progress={progress} orderRows={orderRows} details={details} />;
}
