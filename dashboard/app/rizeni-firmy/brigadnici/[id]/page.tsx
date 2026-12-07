import { headers } from "next/headers";
import { runPieces } from "@/lib/receptury/runPackaging";
import { notFound } from "next/navigation";
import { getAuthContext } from "@/lib/data/authContext";
import { isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { pragueToday } from "@/lib/data/callActivityValidation";
import { earnings, isValidDay, monthSummaries } from "@/lib/brigadnici/money";
import { daySupervisorOverride, getHelper, helpersTablesExist, listDays, listPayouts, listTemplates, reviewTablesExist, tasksFor } from "@/lib/brigadnici/server";
import { listInternalStaff } from "@/lib/data/orders";
import { draftsForTasks, draftsTablesExist, type Draft } from "@/lib/brigadnici/drafts";
import { menusForTasks, menuTablesExist, type WeeklyMenu } from "@/lib/brigadnici/menu";
import { filesForTasks } from "@/lib/brigadnici/taskFiles";
import { nextMonday, weekLabel } from "@/lib/brigadnici/menuShared";
import HelperView from "./HelperView";
import { BOARDS } from "@/lib/organizer/store";
import type { ProductionRun } from "@/lib/receptury/productionRuns";
import { recipeOptions, runsForTasks } from "@/lib/brigadnici/production";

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
  const review = await reviewTablesExist();
  const staff = review ? (await listInternalStaff().catch(() => [])).map((s) => ({ id: s.userId, name: s.name ?? s.email ?? s.userId })) : [];
  const override = review ? await daySupervisorOverride(id, day) : undefined;
  const recipes = await recipeOptions().catch(() => []);
  const runMap = await runsForTasks(tasks).catch(() => new Map<string, ProductionRun>());
  const runs = Object.fromEntries([...runMap].map(([taskId, r]) => [taskId, { id: r.id, items: r.items.length, doneItems: r.doneItems.length, steps: r.steps.length, doneSteps: r.doneSteps.length, finished: r.finishedAt !== null, batchCount: r.batchCount, packaged: !!r.packaging?.length }]));
  // Hotové beginy dne = součet begin v dokončených várkách (Lucie + Jarin 5. 12. 2026).
  const beginyDone = [...runMap.values()].filter((r) => r.finishedAt !== null).reduce((sum, r) => sum + runPieces(r).beginy, 0);
  const draftMap = await draftsForTasks(tasks.map((t) => t.id)).catch(() => new Map<string, Draft>());
  const drafts = Object.fromEntries([...draftMap].map(([taskId, d]) => [taskId, { id: d.id, ingredients: d.lines.filter((l) => l.kind === "ingredient").length, steps: d.lines.filter((l) => l.kind === "step").length, notes: d.lines.filter((l) => l.kind === "note").length, finished: d.finishedAt !== null, portions: d.portions }]));
  const draftsReady = await draftsTablesExist().catch(() => false);
  const menuMap = await menusForTasks(tasks.map((t) => t.id)).catch(() => new Map<string, WeeklyMenu>());
  const menus = Object.fromEntries([...menuMap].map(([taskId, m]) => [taskId, { id: m.id, items: m.items.length, photos: m.photos.length, status: m.status, submitted: m.submittedAt !== null }]));
  const menuReady = await menuTablesExist().catch(() => false);
  const fileMap = await filesForTasks(tasks.map((t) => t.id)).catch(() => new Map());
  const taskFiles = Object.fromEntries([...fileMap].map(([taskId, list]) => [taskId, (list as { id: string; filename: string; bytes: number }[]).map((f) => ({ id: f.id, filename: f.filename, bytes: f.bytes }))]));
  const nm = nextMonday(today);
  const menuWeeks = [0, 7, 14].map((n) => { const t = new Date(`${nm}T12:00:00Z`); t.setUTCDate(t.getUTCDate() + n - 7); const w = t.toISOString().slice(0, 10); return { value: w, label: weekLabel(w), next: w === nm }; });
  const supervision = review ? { staff, defaultId: helper.supervisorUserId ?? null, override } : null;
  const e = earnings(
    days.map((d) => ({ day: d.day, amountKc: d.amountKc, note: d.note })),
    payouts.map((p) => ({ paidOn: p.paidOn, amountKc: p.amountKc, note: p.note })),
    today,
  );
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "moje.begina.cz";
  const proto = host.startsWith("localhost") ? "http" : "https";
  const link = `${proto}://${host}/karta/${helper.token}`;
  const mine = Object.entries(BOARDS).find(([, uid]) => uid === ctx.userId)?.[0];
  const miseHref = mine ? `/rizeni-firmy/organizer?pro=${mine}` : "/rizeni-firmy/organizer";
  return <HelperView helper={helper} day={day} today={today} tasks={tasks} days={days} payouts={payouts} templates={templates} months={monthSummaries(days, payouts, today)} e={e} link={link} supervision={supervision} recipes={recipes} runs={runs} drafts={drafts} draftsReady={draftsReady} menus={menus} menuReady={menuReady} menuWeeks={menuWeeks} taskFiles={taskFiles} miseHref={miseHref} beginyDone={beginyDone} />;
}
