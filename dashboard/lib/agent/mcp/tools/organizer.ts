// Organizér 1.0 — asistent čte a zapisuje denní mise (days/RRRR-MM-DD) na nástěnky Jarina a Lucie.
import "server-only";
import { getAuthContext } from "@/lib/data/authContext";
import { INVOICE_ISSUER_NAMES, isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { BOARDS, loadDoc, saveDoc } from "@/lib/organizer/store";
import { ArgError, requiredString } from "../args";
import { VIZITKA_KEY_RE, signVizitka } from "@/lib/organizer/vizitka";
import { defineTool, type AgentTool } from "../define";

const DENIED = `Organizér smí číst a zapisovat jen ${INVOICE_ISSUER_NAMES}.`;
const issuerOnly = (ctx: Parameters<typeof isInvoiceIssuer>[0]) => isInvoiceIssuer(ctx);
const URL_BASE = "https://moje.begina.cz/rizeni-firmy/organizer";

function parseTarget(args: Record<string, unknown>) {
  const board = requiredString(args, "board", 10);
  if (!BOARDS[board]) throw new ArgError("board musí být jarin nebo lucie.");
  const day = requiredString(args, "day", 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(day))) throw new ArgError("day musí být RRRR-MM-DD.");
  return { board, day };
}

const TARGET_PROPS = {
  board: { type: "string", enum: Object.keys(BOARDS), description: "Čí nástěnka: jarin nebo lucie." },
  day: { type: "string", description: "Den RRRR-MM-DD." },
};

export const ORGANIZER_TOOLS: AgentTool[] = [
  defineTool({
    name: "organizer_read_day",
    title: "Organizér — přečíst den",
    description: "JEN ČTENÍ — celý den z Organizéru (mise, hotové kroky, poznámky, karty schůzek) pro Jarina nebo Lucii. Vždy načti před zápisem, ať nepřepíšeš odškrtnuté kroky.",
    write: false,
    visible: issuerOnly,
    properties: TARGET_PROPS,
    required: ["board", "day"],
    parse: parseTarget,
    execute: async ({ board, day }) => {
      const ctx = await getAuthContext();
      if (!ctx || !isInvoiceIssuer(ctx)) return { ok: false, error: DENIED };
      const data = await loadDoc(BOARDS[board], `days/${day}`);
      return { ok: true, data: { board, day, exists: data !== null, day_data: data, url: `${URL_BASE}?pro=${board}` } };
    },
  }),
  defineTool({
    name: "organizer_write_day",
    title: "Organizér — zapsat den",
    description:
      "ZÁPIS — uloží CELÝ den do Organizéru (nahradí ho). day_json = JSON objekt ve formátu Mise: {title, note, tasks:[{id,cat,prio,hori,text,time,detail,steps}], done, notes, meetings}. Nejdřív organizer_read_day a zachovej done/notes/meetings, které tam už jsou.",
    write: true,
    visible: issuerOnly,
    properties: { ...TARGET_PROPS, day_json: { type: "string", description: "Celý den jako JSON text (max 200 000 znaků)." } },
    required: ["board", "day", "day_json"],
    parse: (args) => {
      const t = parseTarget(args);
      const raw = requiredString(args, "day_json", 200_000);
      let data: unknown;
      try { data = JSON.parse(raw); } catch { throw new ArgError("day_json není platný JSON."); }
      if (typeof data !== "object" || data === null || Array.isArray(data)) throw new ArgError("day_json musí být JSON objekt.");
      return { ...t, data };
    },
    execute: async ({ board, day, data }) => {
      const ctx = await getAuthContext();
      if (!ctx || !isInvoiceIssuer(ctx)) return { ok: false, error: DENIED };
      await saveDoc(BOARDS[board], `days/${day}`, data, ctx.userId);
      return { ok: true, data: { message: `Den ${day} uložen na nástěnku ${board}.`, url: `${URL_BASE}?pro=${board}` } };
    },
  }),
  defineTool({
    name: "organizer_read_money",
    title: "Organizér — přečíst kasičku plateb",
    description: "JEN ČTENÍ — Kasička povinných plateb (záložka Platby v Misích) pro Jarina nebo Lucii: {items:[{id,text,due,amount}], paid:{id:čas}, rule}. Vždy načti před zápisem, ať nepřepíšeš odškrtnuté platby.",
    write: false,
    visible: issuerOnly,
    properties: { board: TARGET_PROPS.board },
    required: ["board"],
    parse: (args) => {
      const board = requiredString(args, "board", 10);
      if (!BOARDS[board]) throw new ArgError("board musí být jarin nebo lucie.");
      return { board };
    },
    execute: async ({ board }) => {
      const ctx = await getAuthContext();
      if (!ctx || !isInvoiceIssuer(ctx)) return { ok: false, error: DENIED };
      const data = await loadDoc(BOARDS[board], "money/plan");
      return { ok: true, data: { board, exists: data !== null, money: data, url: `${URL_BASE}?pro=${board}` } };
    },
  }),
  defineTool({
    name: "organizer_write_money",
    title: "Organizér — zapsat kasičku plateb",
    description:
      "ZÁPIS — uloží CELOU Kasičku povinných plateb (nahradí ji). money_json = {items:[{id,text,due,amount}], paid:{id:čas}, rule}. Zaplacené položky NEMAZAT – zůstávají odškrtnuté jako historie. Nejdřív organizer_read_money a zachovej paid.",
    write: true,
    visible: issuerOnly,
    properties: { board: TARGET_PROPS.board, money_json: { type: "string", description: "Celá kasička jako JSON text (max 100 000 znaků)." } },
    required: ["board", "money_json"],
    parse: (args) => {
      const board = requiredString(args, "board", 10);
      if (!BOARDS[board]) throw new ArgError("board musí být jarin nebo lucie.");
      const raw = requiredString(args, "money_json", 100_000);
      let data: unknown;
      try { data = JSON.parse(raw); } catch { throw new ArgError("money_json není platný JSON."); }
      if (typeof data !== "object" || data === null || !Array.isArray((data as { items?: unknown }).items)) throw new ArgError("money_json musí mít pole items.");
      return { board, data };
    },
    execute: async ({ board, data }) => {
      const ctx = await getAuthContext();
      if (!ctx || !isInvoiceIssuer(ctx)) return { ok: false, error: DENIED };
      await saveDoc(BOARDS[board], "money/plan", data, ctx.userId);
      return { ok: true, data: { message: `Kasička plateb uložena na nástěnku ${board}.`, url: `${URL_BASE}?pro=${board}` } };
    },
  }),
  defineTool({
    name: "organizer_vizitka_odkaz",
    title: "Organizér — odkaz na fotku vizitky",
    description: "JEN ČTENÍ — pro klíč vizitkaFoto z karty schůzky vrátí odkaz na fotku vizitky platný 10 minut (stáhni a přečti kontakt).",
    write: false,
    visible: issuerOnly,
    properties: { key: { type: "string", description: "Hodnota vizitkaFoto z karty schůzky." } },
    required: ["key"],
    parse: (args) => {
      const key = requiredString(args, "key", 200);
      if (!VIZITKA_KEY_RE.test(key)) throw new ArgError("Neplatný klíč fotky vizitky.");
      return { key };
    },
    execute: async ({ key }) => {
      const ctx = await getAuthContext();
      if (!ctx || !isInvoiceIssuer(ctx)) return { ok: false, error: DENIED };
      const s = signVizitka(key);
      if (!s) return { ok: false, error: "Podepisování odkazů není nastavené." };
      const url = `https://moje.begina.cz/api/organizer/vizitka?key=${encodeURIComponent(key)}&exp=${s.exp}&sig=${s.sig}`;
      return { ok: true, data: { url, validUntil: new Date(s.exp).toISOString() } };
    },
  }),
];
