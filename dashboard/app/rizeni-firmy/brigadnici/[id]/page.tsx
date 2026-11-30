import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getAuthContext } from "@/lib/data/authContext";
import { isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { pragueToday } from "@/lib/data/callActivityValidation";
import { earnings, isValidDay, monthSummaries } from "@/lib/brigadnici/money";
import { getHelper, helpersTablesExist, listDays, listPayouts, listTemplates, tasksFor } from "@/lib/brigadnici/server";
import HelperView from "./HelperView";

export const dynamic = "force-dynamic";

export default async function HelperPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ den?: string }> }) {
  const ctx = await getAuthContext();
  if (!ctx || !isInvoiceIssuer(ctx)) notFound();
  if (!(await helpersTablesExist())) notFound();
  const { id } = await params;
  const helper = await getHelper(id);
  if (!helper) notFound();
  const today = pragueToday(new Date());
  const sp = await searchParams;
  const day = sp.den && isValidDay(sp.den) ? sp.den : today;

  const [tasks, days, payouts, templates] = await Promise.all([tasksFor(id, day), listDays(id), listPayouts(id), listTemplates()]);
  const e = earnings(
    days.map((d) => ({ day: d.day, amountKc: d.amountKc, note: d.note })),
    payouts.map((p) => ({ paidOn: p.paidOn, amountKc: p.amountKc, note: p.note })),
    today,
  );
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "moje.begina.cz";
  const proto = host.startsWith("localhost") ? "http" : "https";
  const link = `${proto}://${host}/karta/${helper.token}`;
  return <HelperView helper={helper} day={day} today={today} tasks={tasks} days={days} payouts={payouts} templates={templates} months={monthSummaries(days, payouts, today)} e={e} link={link} />;
}
