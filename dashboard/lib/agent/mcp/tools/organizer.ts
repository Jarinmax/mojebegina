// Organizér 1.0 — asistent čte a zapisuje denní mise (days/RRRR-MM-DD) na nástěnky Jarina a Lucie.
import "server-only";
import { getAuthContext } from "@/lib/data/authContext";
import { INVOICE_ISSUER_NAMES, isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { BOARDS, loadDoc, saveDoc } from "@/lib/organizer/store";
import { ArgError, requiredString } from "../args";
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
];
