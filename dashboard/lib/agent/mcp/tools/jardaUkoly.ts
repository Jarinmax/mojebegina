// ÚKOLY PRO JARDU — asistent zapisuje úkoly do karty Jaroslava Blahouta
// (Moje práce). Jarin 1. 12. 2026: Jarda má jednu kartu, volání nahoře, pod
// tím úkoly. Smí jen Jaroslav a Lucie; nic nemaže ani nemění.
import "server-only";
import { getAuthContext } from "@/lib/data/authContext";
import { INVOICE_ISSUER_NAMES, isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { createWorkTaskForJarda } from "@/lib/data/workTasks";
import { ArgError, idempotencyKey, optionalString, requiredString } from "../args";
import { defineTool, type AgentTool } from "../define";

const issuerOnly = (ctx: Parameters<typeof isInvoiceIssuer>[0]) => isInvoiceIssuer(ctx);
const PRIORITIES = ["normal", "urgent"] as const;

export const JARDA_UKOLY_TOOLS: AgentTool[] = [
  defineTool({
    name: "jarda_add_task",
    title: "Jarda Blahout — přidat úkol do jeho karty",
    description:
      "ZÁPIS — přidá úkol do karty Jaroslava Blahouta (Moje práce, sekce Úkoly pod voláním). title (max. 200 znaků), description (nepovinné, max. 2000), due_date RRRR-MM-DD (nepovinné), priority normal|urgent (výchozí normal). Před zápisem ukaž uživateli náhled a zapiš až po jeho souhlasu.",
    write: true,
    visible: issuerOnly,
    properties: {
      title: { type: "string", description: "Název úkolu (max. 200 znaků)." },
      description: { type: "string", description: "Podrobnosti (nepovinné)." },
      due_date: { type: "string", description: "Termín RRRR-MM-DD (nepovinné)." },
      priority: { type: "string", enum: [...PRIORITIES], description: "Priorita, výchozí normal." },
    },
    required: ["title"],
    parse: (args) => {
      const title = requiredString(args, "title", 200);
      const description = optionalString(args, "description", 2000) ?? "";
      const dueDate = optionalString(args, "due_date", 10) ?? "";
      const priority = optionalString(args, "priority", 10) ?? "normal";
      if (!(PRIORITIES as readonly string[]).includes(priority)) throw new ArgError("priority musí být normal nebo urgent.");
      return { title, description, dueDate, priority, key: idempotencyKey(args) };
    },
    execute: async ({ title, description, dueDate, priority }) => {
      const ctx = await getAuthContext();
      if (!ctx || !isInvoiceIssuer(ctx)) return { ok: false, error: `Úkoly pro Jardu smí zapisovat jen ${INVOICE_ISSUER_NAMES}.` };
      const res = await createWorkTaskForJarda({ userId: ctx.userId, name: ctx.name ?? ctx.email }, { title, description, dueDate, priority });
      if (!res.ok) return { ok: false, error: res.error };
      return { ok: true, summary: { added: 1 }, data: { title, dueDate: dueDate || null, priority, url: "https://moje.begina.cz/prace" } };
    },
  }),
];
