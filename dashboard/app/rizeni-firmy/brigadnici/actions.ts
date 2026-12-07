"use server";

import { revalidatePath } from "next/cache";
import { piecePay } from "@/lib/brigadnici/pay";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/data/authContext";
import { isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { isValidDay, isValidMonth } from "@/lib/brigadnici/money";
import * as B from "@/lib/brigadnici/server";
import { addProductionTask, attachRunToTask, recipeCategory } from "@/lib/brigadnici/production";
import { readPackaging } from "@/lib/receptury/runPackaging";
import { parseBatchCount } from "@/lib/receptury/recipes";
import * as D from "@/lib/brigadnici/drafts";
import * as M from "@/lib/brigadnici/menu";
import { nextMonday } from "@/lib/brigadnici/menuShared";
import { pragueToday } from "@/lib/data/callActivityValidation";

async function guard() {
  const ctx = await getAuthContext();
  if (!ctx || !isInvoiceIssuer(ctx)) throw new Error("Nemáš oprávnění.");
  return ctx;
}
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const kc = (f: FormData, k: string) => {
  const n = Math.round(Number(str(f, k).replace(",", ".")));
  return Number.isFinite(n) && n >= 0 && n <= 100000 ? n : null;
};
const day = (f: FormData) => {
  const d = str(f, "day");
  if (!isValidDay(d)) throw new Error("Neplatné datum.");
  return d;
};
const back = (id: string) => revalidatePath(`/rizeni-firmy/brigadnici/${id}`);

export async function createHelperAction(f: FormData) {
  await guard();
  const name = str(f, "name").slice(0, 80);
  if (!name) throw new Error("Chybí jméno.");
  const id = await B.createHelper(name, kc(f, "rate") ?? 500);
  redirect(`/rizeni-firmy/brigadnici/${id}`);
}

export async function updateHelperAction(f: FormData) {
  await guard();
  const id = str(f, "id");
  const name = str(f, "name").slice(0, 80);
  // Lucie + Jarin 5. 12. 2026: odměna buď za den, nebo za hotovou beginu (Jirka 40 Kč).
  const perBegina = f.get("payMode") === "begina" ? kc(f, "perBegina") : null;
  const perSacek = f.get("payMode") === "begina" ? kc(f, "perSacek") : null;
  await B.updateHelper(id, {
    ...(name ? { name } : {}),
    dailyRateKc: kc(f, "rate") ?? 500,
    payPerBeginaKc: perBegina && perBegina > 0 ? perBegina : null,
    payPerSacekKc: perSacek && perSacek > 0 ? perSacek : null,
    active: f.get("active") === "on",
  });
  back(id);
}

export async function regenerateTokenAction(f: FormData) {
  await guard();
  const id = str(f, "id");
  await B.regenerateToken(id);
  back(id);
}

export async function addTaskAction(f: FormData) {
  await guard();
  const id = str(f, "id");
  const title = str(f, "title").replace(/\r\n/g, "\n").slice(0, 2000);
  if (title) await B.addTasks(id, day(f), [{ title, photo: f.get("photo") === "on" }]);
  back(id);
}

export async function deleteTaskAction(f: FormData) {
  await guard();
  await B.deleteOpenTask(str(f, "taskId"));
  back(str(f, "id"));
}

export async function reopenTaskAction(f: FormData) {
  await guard();
  await B.reopenTask(str(f, "taskId"));
  back(str(f, "id"));
}

export async function applyTemplateAction(f: FormData) {
  await guard();
  const id = str(f, "id");
  const tpl = (await B.listTemplates()).find((t) => t.id === str(f, "templateId"));
  if (tpl) await B.addTasks(id, day(f), tpl.tasks);
  back(id);
}

export async function saveTemplateAction(f: FormData) {
  await guard();
  const id = str(f, "id");
  const name = str(f, "name").slice(0, 80);
  const tasks = (await B.tasksFor(id, day(f))).map((t) => ({ title: t.title, photo: t.photoRequired }));
  if (name && tasks.length) await B.saveTemplate(name, tasks);
  back(id);
}

export async function setDayAction(f: FormData) {
  await guard();
  const id = str(f, "id");
  // Placený za kusy: hotové beginy × sazba + hotové sáčky 500 ml × sazba (Lucie + Jarin 5. 12. 2026).
  const helper = await B.getHelper(id);
  if (helper?.payPerBeginaKc) {
    const beginy = kc(f, "beginy") ?? 0;
    const sacky = helper.payPerSacekKc ? kc(f, "sacky") ?? 0 : 0;
    if (beginy > 500 || sacky > 2000) throw new Error("Neplatný počet kusů.");
    const pay = piecePay({ beginy, sacky }, { perBeginaKc: helper.payPerBeginaKc, perSacekKc: helper.payPerSacekKc }, str(f, "note").slice(0, 120));
    if (pay.amountKc === 0) await B.clearDay(id, day(f));
    else await B.setDay(id, day(f), pay.amountKc, pay.note);
    back(id);
    return;
  }
  const amount = kc(f, "amount");
  if (amount === null) throw new Error("Neplatná částka.");
  await B.setDay(id, day(f), amount, str(f, "note").slice(0, 200) || null);
  back(id);
}

export async function clearDayAction(f: FormData) {
  await guard();
  const id = str(f, "id");
  await B.clearDay(id, day(f));
  back(id);
}

export async function addPayoutAction(f: FormData) {
  await guard();
  const id = str(f, "id");
  const amount = kc(f, "amount");
  if (!amount) throw new Error("Neplatná částka.");
  const kind = str(f, "kind") === "vyplata" ? "vyplata" : "zaloha";
  const month = str(f, "month");
  if (!isValidMonth(month)) throw new Error("Neplatný měsíc.");
  await B.addPayout(id, day(f), amount, kind, month, str(f, "note").slice(0, 200) || null);
  back(id);
}

export async function deletePayoutAction(f: FormData) {
  await guard();
  await B.deletePayout(str(f, "payoutId"));
  back(str(f, "id"));
}

export async function editTaskAction(f: FormData) {
  await guard();
  const id = str(f, "id");
  const taskId = str(f, "taskId");
  const title = str(f, "title").replace(/\r\n/g, "\n").slice(0, 2000);
  if (title && /^[0-9a-f-]{36}$/i.test(taskId)) await B.updateTask(taskId, title, f.get("photo") === "on");
  back(id);
}

export async function setProductionCountAction(f: FormData) {
  await guard();
  const taskId = str(f, "taskId");
  const n = Math.round(Number(str(f, "count")));
  if (/^[0-9a-f-]{36}$/i.test(taskId) && Number.isInteger(n) && n >= 1 && n <= 200) await B.setProductionCount(taskId, n);
  back(str(f, "id"));
}

const userOrNull = (f: FormData, k: string) => {
  const v = str(f, k);
  return v && v !== "-" ? v.slice(0, 200) : null;
};

export async function setDefaultSupervisorAction(f: FormData) {
  await guard();
  const id = str(f, "id");
  await B.setDefaultSupervisor(id, userOrNull(f, "supervisor"));
  back(id);
}

export async function setDaySupervisorAction(f: FormData) {
  await guard();
  const id = str(f, "id");
  const v = str(f, "supervisor");
  if (v === "default") await B.clearDaySupervisor(id, day(f));
  else await B.setDaySupervisor(id, day(f), userOrNull(f, "supervisor"));
  back(id);
}

/** Úkol „výroba podle receptu“ — vznikne várka s předvyplněným počtem begin. */
export async function addProductionTaskAction(f: FormData) {
  const ctx = await guard();
  const id = str(f, "id");
  const helper = await B.getHelper(id);
  if (!helper) throw new Error("Brigádník nenalezen.");
  const slug = str(f, "slug");
  // Lucie 7. 12. 2026: u sirupu i sáčky 500 ml a ochutnávky 108 ml.
  const packaging = readPackaging((await recipeCategory(slug)) ?? "", (k) => str(f, k));
  const count = packaging.length ? 1 : Math.min(parseBatchCount(str(f, "beginy")), 100);
  await addProductionTask({ helperId: id, day: day(f), slug, count, packaging, photo: f.get("photo") === "on", byUserId: ctx.userId, byName: ctx.name, helperName: helper.name });
  back(id);
}

/** Jarin 3. 12. 2026: výrobní úkol bez várky (zadaný textem) napojit na recept. */
export async function attachRecipeAction(f: FormData) {
  const ctx = await guard();
  const id = str(f, "id");
  const r = await attachRunToTask({ taskId: str(f, "taskId"), slug: str(f, "slug") || null, byUserId: ctx.userId, byName: ctx.name });
  if (!r.ok) throw new Error(r.error);
  back(id);
}

/** Karta kontrolní osoby: zaškrtnutí brigádníci = obvykle kontroluje tahle osoba. */
export async function setSupervisedHelpersAction(f: FormData) {
  await guard();
  const userId = str(f, "userId").slice(0, 200);
  if (!userId) throw new Error("Chybí kontrolní osoba.");
  const chosen = new Set(f.getAll("helper").map((v) => String(v)));
  for (const h of await B.listHelpers()) {
    if (chosen.has(h.id)) await B.setDefaultSupervisor(h.id, userId);
    else if (h.supervisorUserId === userId) await B.setDefaultSupervisor(h.id, null);
  }
  revalidatePath(`/rizeni-firmy/brigadnici/kontrolor/${userId}`);
  revalidatePath("/rizeni-firmy/brigadnici");
}

// ---- Nový recept z kuchyně (Jarin 2. 12. 2026) ----

export async function addDraftTaskAction(f: FormData) {
  const ctx = await guard();
  const id = str(f, "id");
  const helper = await B.getHelper(id);
  const name = str(f, "name").slice(0, 120);
  if (!helper || !name) throw new Error("Chybí název receptu.");
  await D.addDraftTask({ helperId: id, helperName: helper.name, day: day(f), name, byName: ctx.name });
  back(id);
}

const numOrNull = (f: FormData, k: string) => {
  const n = Number(str(f, k).replace(",", "."));
  return str(f, k) && Number.isFinite(n) ? n : null;
};
const lineFrom = (f: FormData): D.LineInput => ({
  kind: (["ingredient", "step", "note"].includes(str(f, "kind")) ? str(f, "kind") : "note") as D.LineInput["kind"],
  name: str(f, "name"),
  amount: numOrNull(f, "amount"),
  unit: str(f, "unit") || "g",
  text: str(f, "text"),
});
const backDraft = (draftId: string) => revalidatePath(`/rizeni-firmy/recepty/navrh/${draftId}`);

export async function draftEditLineAction(f: FormData) {
  const ctx = await guard();
  await D.editLineByManager(str(f, "lineId"), lineFrom(f), ctx.name ?? "vedení");
  backDraft(str(f, "draftId"));
}
export async function draftDeleteLineAction(f: FormData) {
  await guard();
  await D.deleteLineByManager(str(f, "lineId"));
  backDraft(str(f, "draftId"));
}
export async function draftAddLineManagerAction(f: FormData) {
  const ctx = await guard();
  await D.addLineByManager(str(f, "draftId"), lineFrom(f), ctx.name ?? "vedení");
  backDraft(str(f, "draftId"));
}
export async function draftResultManagerAction(f: FormData) {
  await guard();
  const w = numOrNull(f, "weight");
  const p = numOrNull(f, "portions");
  await D.setResultByManager(str(f, "draftId"), w ? Math.round(w) : null, p ? Math.round(p) : null, str(f, "note").slice(0, 500) || null, str(f, "name").slice(0, 120) || null);
  backDraft(str(f, "draftId"));
}

// ——— Týdenní menu bistra (Jarin 2. 12. 2026) ———
export async function addMenuTaskAction(f: FormData) {
  const ctx = await guard();
  const id = str(f, "id");
  const helper = await B.getHelper(id);
  if (!helper) throw new Error("Brigádník nenalezen.");
  const wk = str(f, "week");
  const weekStart = isValidDay(wk) ? wk : nextMonday(pragueToday(new Date()));
  await M.addMenuTask({ helperId: id, helperName: helper.name, day: day(f), weekStart, byName: ctx.name });
  back(id);
}
const menuItemFrom = (f: FormData): M.ItemInput => ({ day: str(f, "day") || null, course: str(f, "course"), text: str(f, "text"), priceKc: numOrNull(f, "price") });
const backMenu = (menuId: string) => {
  revalidatePath(`/rizeni-firmy/brigadnici/menu/${menuId}`);
  revalidatePath(`/rizeni-firmy/brigadnici/menu`);
};
export async function menuAddItemManagerAction(f: FormData) {
  const ctx = await guard();
  const menuId = str(f, "menuId");
  await M.addItemByManager(menuId, menuItemFrom(f), ctx.name ?? "Vedení");
  backMenu(menuId);
}
export async function menuEditItemAction(f: FormData) {
  const ctx = await guard();
  await M.editItemByManager(str(f, "itemId"), menuItemFrom(f), ctx.name ?? "Vedení");
  backMenu(str(f, "menuId"));
}
export async function menuDeleteItemAction(f: FormData) {
  await guard();
  await M.deleteItemByManager(str(f, "itemId"));
  backMenu(str(f, "menuId"));
}
export async function menuApproveAction(f: FormData) {
  const ctx = await guard();
  await M.setApproved(str(f, "menuId"), str(f, "approved") === "1", ctx.name ?? "Vedení");
  backMenu(str(f, "menuId"));
}
export async function menuRereadAction(f: FormData) {
  await guard();
  await M.rereadLastPhoto(str(f, "menuId"));
  backMenu(str(f, "menuId"));
}
