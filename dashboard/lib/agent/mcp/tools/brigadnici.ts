// BRIGÁDNÍCI — nástroje asistenta pro karty brigádníků (Jarin 1. 12. 2026:
// „doplnit, abys to zvládl sám“). Jen pro Jaroslava a Lucii (isInvoiceIssuer).
// Asistent smí karty číst, PŘIDÁVAT úkoly na den a (Jarin 3. 12. 2026) zapsat
// odpracovaný den s částkou; nic nemaže, už zapsaný den nepřepisuje, nemění
// výplaty ani odkazy (tokeny) brigádníků.
import "server-only";
import { piecePay } from "@/lib/brigadnici/pay";
import { getAuthContext } from "@/lib/data/authContext";
import { INVOICE_ISSUER_NAMES, isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { canAssignHelperTasks, helperTaskDayAllowed } from "@/lib/brigadnici/assigners";
import { isValidDay } from "@/lib/brigadnici/money";
import { addTasks, getHelper, helpersTablesExist, listDays, listHelpers, setDay, tasksFor } from "@/lib/brigadnici/server";
import { attachRunToTask, parseProductionTitle } from "@/lib/brigadnici/production";
import { ArgError, idempotencyKey, requiredUuid } from "../args";
import { defineTool, type AgentTool } from "../define";

const DENIED = `Karty brigádníků smí číst a upravovat jen ${INVOICE_ISSUER_NAMES}.`;
const NO_TABLE = "Karty brigádníků v databázi ještě nejsou.";
const issuerOnly = (ctx: Parameters<typeof isInvoiceIssuer>[0]) => isInvoiceIssuer(ctx);
// Lucie 8. 12. 2026: Jarda Blahout smí přes svého asistenta číst karty a PŘIDÁVAT
// úkoly (dnes až +30 dní) — nic nemaže, nezapisuje dny ani výplaty.
const issuerOrAssigner = (ctx: Parameters<typeof isInvoiceIssuer>[0]) => isInvoiceIssuer(ctx) || canAssignHelperTasks(ctx);
const DENIED_ASSIGN = "Úkoly brigádníkům smí přidávat jen vedení a Jarda Blahout.";
const BASE_URL = "https://moje.begina.cz/rizeni-firmy/brigadnici";
const MAX_TASKS = 20;

function pragueToday(): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Prague" }).format(new Date());
}

function parseDay(args: Record<string, unknown>): string {
  const raw = typeof args.day === "string" ? args.day.trim() : "";
  if (!raw) return pragueToday();
  if (!isValidDay(raw)) throw new ArgError("Argument day musí být RRRR-MM-DD.");
  return raw;
}

/** Vedení: vše. Jarda: jen aktivní karty a úkoly dnes až +30 dní. */
async function assignGuard(day?: string): Promise<{ denied: string | null; assigner: boolean }> {
  const ctx = await getAuthContext();
  if (ctx && isInvoiceIssuer(ctx)) return { denied: (await helpersTablesExist()) ? null : NO_TABLE, assigner: false };
  if (!canAssignHelperTasks(ctx)) return { denied: DENIED_ASSIGN, assigner: true };
  if (day !== undefined && !helperTaskDayAllowed(day, pragueToday())) return { denied: "Úkol jde zadat jen na dnešek až 30 dní dopředu.", assigner: true };
  return { denied: (await helpersTablesExist()) ? null : NO_TABLE, assigner: true };
}

async function guard(): Promise<string | null> {
  const ctx = await getAuthContext();
  if (!ctx || !isInvoiceIssuer(ctx)) return DENIED;
  if (!(await helpersTablesExist())) return NO_TABLE;
  return null;
}

export const BRIGADNICI_TOOLS: AgentTool[] = [
  defineTool({
    name: "helpers_list",
    title: "Brigádníci — karty a úkoly na den",
    description:
      "JEN ČTENÍ — seznam brigádníků (karty: id, jméno, aktivní) a jejich úkoly na zvolený den (výchozí dnes v Europe/Prague): název, povinná fotka, hotovo kdy. id brigádníka použij pro helper_add_tasks.",
    write: false,
    visible: issuerOrAssigner,
    properties: { day: { type: "string", description: "Den RRRR-MM-DD (výchozí dnes)." } },
    required: [],
    parse: (args) => parseDay(args),
    execute: async (day) => {
      const { denied, assigner } = await assignGuard();
      if (denied) return { ok: false, error: denied };
      const helpers = (await listHelpers()).filter((h) => !assigner || h.active);
      const out = [];
      for (const h of helpers) {
        const tasks = await tasksFor(h.id, day);
        out.push({
          id: h.id,
          name: h.name,
          active: h.active,
          tasks: tasks.map((t) => ({ id: t.id, title: t.title, photoRequired: t.photoRequired, doneAt: t.doneAt, reviewedAt: t.reviewedAt ?? null, reviewedBy: t.reviewedByName ?? null })),
          url: `${BASE_URL}/${h.id}`,
        });
      }
      return { ok: true, data: { day, helpers: out, url: BASE_URL } };
    },
  }),
  defineTool({
    name: "helper_add_tasks",
    title: "Brigádníci — přidat úkoly na kartu",
    description:
      "ZÁPIS — přidá úkoly na kartu brigádníka na zvolený den (výchozí dnes). Každý úkol: title (max. 2000 znaků, víc řádků povoleno) a photo (true = brigádník musí úkol potvrdit fotkou). Výrobu piš přesně „🍲 Výroba: <název receptu> – <N> begin“ — appka k ní sama založí várku podle receptu (suroviny a postup v kartě). Před zápisem ukaž uživateli náhled a zapiš až po jeho souhlasu. Úkol se stejným názvem, který už na ten den na kartě je, se znovu nepřidá.",
    write: true,
    visible: issuerOrAssigner,
    properties: {
      helper_id: { type: "string", description: "id brigádníka z helpers_list (UUID)." },
      day: { type: "string", description: "Den RRRR-MM-DD (výchozí dnes)." },
      tasks: {
        type: "array",
        description: `Úkoly (1–${MAX_TASKS}).`,
        items: {
          type: "object",
          properties: {
            title: { type: "string", description: "Název úkolu, případně s podbody na dalších řádcích." },
            photo: { type: "boolean", description: "Povinná fotka při odškrtnutí." },
          },
          required: ["title"],
        },
      },
    },
    required: ["helper_id", "tasks"],
    parse: (args) => {
      const helperId = requiredUuid(args, "helper_id");
      const day = parseDay(args);
      if (!Array.isArray(args.tasks) || args.tasks.length === 0) throw new ArgError("Argument tasks musí být neprázdné pole.");
      if (args.tasks.length > MAX_TASKS) throw new ArgError(`Najednou nejvýš ${MAX_TASKS} úkolů.`);
      const tasks = args.tasks.map((t, i) => {
        const o = (t ?? {}) as Record<string, unknown>;
        const title = typeof o.title === "string" ? o.title.replace(/\r\n/g, "\n").trim().slice(0, 2000) : "";
        if (!title) throw new ArgError(`Úkol č. ${i + 1} nemá název.`);
        return { title, photo: o.photo === true };
      });
      return { helperId, day, tasks, key: idempotencyKey(args) };
    },
    execute: async ({ helperId, day, tasks }) => {
      const { denied, assigner } = await assignGuard(day);
      if (denied) return { ok: false, error: denied };
      const helper = await getHelper(helperId);
      if (!helper || (assigner && !helper.active)) return { ok: false, error: "Brigádník s tímto id neexistuje." };
      const existing = new Set((await tasksFor(helperId, day)).map((t) => t.title.trim()));
      const fresh = tasks.filter((t) => !existing.has(t.title));
      await addTasks(helperId, day, fresh);
      // Jarin 3. 12. 2026: „Výroba: <recept> – N begin“ dostane rovnou várku (suroviny a postup v kartě).
      const linked: string[] = [];
      const notLinked: string[] = [];
      if (fresh.some((t) => parseProductionTitle(t.title))) {
        const ctx = await getAuthContext();
        const added = new Set(fresh.map((t) => t.title));
        for (const t of await tasksFor(helperId, day)) {
          if (!added.has(t.title.trim()) || t.productionRunId || !parseProductionTitle(t.title)) continue;
          const r = await attachRunToTask({ taskId: t.id, byUserId: ctx?.userId ?? "asistent", byName: ctx?.name ?? null }).catch(() => ({ ok: false as const, error: "chyba" }));
          (r.ok ? linked : notLinked).push(t.title.split("\n")[0]);
        }
      }
      return {
        ok: true,
        summary: { added: fresh.length, skipped: tasks.length - fresh.length },
        data: {
          helper: helper.name,
          day,
          added: fresh.map((t) => t.title),
          skippedAsDuplicate: tasks.filter((t) => existing.has(t.title)).map((t) => t.title),
          productionLinkedToRecipe: linked,
          productionWithoutRecipe: notLinked.length ? { tasks: notLinked, hint: "Recept podle názvu nenalezen – ve správě brigádníka klikni „Připojit recept“." } : undefined,
          url: `${BASE_URL}/${helperId}`,
        },
      };
    },
  }),
  defineTool({
    name: "helper_record_day",
    title: "Brigádníci — zapsat odpracovaný den",
    description:
      "ZÁPIS — zapíše brigádníkovi odpracovaný den s částkou v Kč (započítá se do jeho výdělku a výplaty). Už zapsaný den NEPŘEPISUJE — vrátí, co tam je (opravu udělá vedení v MojeBegina). Před zápisem uživateli řekni komu, za který den a kolik, a zapiš až po jeho souhlasu.",
    write: true,
    visible: issuerOnly,
    properties: {
      helper_id: { type: "string", description: "id brigádníka z helpers_list (UUID)." },
      day: { type: "string", description: "Odpracovaný den RRRR-MM-DD (výchozí dnes)." },
      amount_kc: { type: "number", description: "Částka za den v Kč (kladná, nejvýš 20 000). U brigádníka placeného za beginu místo ní zadej beginy." },
      beginy: { type: "number", description: "Počet hotových begin 3 l – jen u brigádníka placeného za kusy (Jirka Blahout 40 Kč/begina); částka se spočítá sama." },
      sacky: { type: "number", description: "Počet hotových sáčků 500 ml – jen u brigádníka placeného za kusy (Jirka Blahout 7 Kč/sáček)." },
      note: { type: "string", description: "Poznámka (nepovinné), např. „jídlo + pití“." },
    },
    required: ["helper_id"],
    parse: (args) => {
      const helperId = requiredUuid(args, "helper_id");
      const day = parseDay(args);
      const beginy = typeof args.beginy === "number" && Number.isInteger(args.beginy) && args.beginy > 0 && args.beginy <= 500 ? args.beginy : null;
      const sacky = typeof args.sacky === "number" && Number.isInteger(args.sacky) && args.sacky > 0 && args.sacky <= 2000 ? args.sacky : null;
      const amount = typeof args.amount_kc === "number" ? args.amount_kc : Number.NaN;
      if (beginy === null && sacky === null && (!Number.isFinite(amount) || amount <= 0 || amount > 20_000)) throw new ArgError("Zadej amount_kc (kladná částka do 20 000 Kč), nebo beginy/sacky u brigádníka placeného za kusy.");
      const note = typeof args.note === "string" && args.note.trim() ? args.note.trim().slice(0, 200) : null;
      return { helperId, day, amountKc: Number.isFinite(amount) ? Math.round(amount) : 0, beginy, sacky, note, key: idempotencyKey(args) };
    },
    execute: async ({ helperId, day, amountKc: rawAmount, beginy, sacky, note: rawNote }) => {
      const denied = await guard();
      if (denied) return { ok: false, error: denied };
      const helper = await getHelper(helperId);
      if (!helper) return { ok: false, error: "Brigádník s tímto id neexistuje." };
      const existing = (await listDays(helperId)).find((d) => d.day === day);
      if (existing) return { ok: false, error: `${helper.name} už má za ${day} zapsáno ${existing.amountKc} Kč${existing.note ? ` (${existing.note})` : ""}. Nepřepisuji — opravu udělej v MojeBegina.` };
      // Lucie + Jarin 5. 12. 2026: brigádník placený za beginu nikdy nedostane denní sazbu.
      let amountKc = rawAmount;
      let note = rawNote;
      if (helper.payPerBeginaKc) {
        const rate = helper.payPerBeginaKc;
        if (sacky && !helper.payPerSacekKc) return { ok: false, error: `${helper.name} nemá nastavenou odměnu za sáček 500 ml.` };
        const count = beginy ?? (sacky ? 0 : rawAmount > 0 && rawAmount % rate === 0 ? rawAmount / rate : null);
        if (count === null) return { ok: false, error: `${helper.name} je placen jen za hotové kusy (${rate} Kč za beginu${helper.payPerSacekKc ? `, ${helper.payPerSacekKc} Kč za sáček 500 ml` : ""}), žádná denní sazba. Zadej beginy a/nebo sacky.` };
        const pay = piecePay({ beginy: count, sacky: sacky ?? 0 }, { perBeginaKc: rate, perSacekKc: helper.payPerSacekKc }, rawNote);
        amountKc = pay.amountKc;
        note = pay.note;
      } else if (!amountKc) {
        return { ok: false, error: `${helper.name} je placen za den – zadej amount_kc.` };
      }
      await setDay(helperId, day, amountKc, note);
      return { ok: true, summary: { recorded: 1 }, data: { helper: helper.name, day, amountKc, note, url: `${BASE_URL}/${helperId}` } };
    },
  }),
];
