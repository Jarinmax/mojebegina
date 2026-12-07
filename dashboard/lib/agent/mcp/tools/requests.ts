// Požadavky týmu pro vedení (Jaroslav Viner 2. 12. 2026) — asistent člena
// týmu (Jarda) požadavek zadá, asistent vedení (Viner, Lucie) ho vidí a
// vyřídí. Pravidla a oprávnění: lib/data/teamRequests.ts.
import "server-only";
import { isRequestHandler, listTeamRequests, REQUEST_STATUS_LABEL, resolveTeamRequest, submitTeamRequest } from "@/lib/data/teamRequests";
import { formatPragueDateTime } from "@/lib/data/callActivityValidation";
import { ArgError, optionalEnum, optionalString, requiredString, requiredUuid } from "../args";
import { appOrigin, defineTool, leadUrl, type AgentTool } from "../define";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const REQUEST_TOOLS: AgentTool[] = [
  defineTool({
    name: "submit_request",
    title: "Zadat požadavek pro vedení",
    description:
      "ZÁPIS — pošle požadavek vedení Beginy (Jaroslav Viner, Lucie Königsbergová): cokoli, co uživatel od vedení potřebuje " +
      "(vzorky, materiál, schválení, cenu, pomoc se zákazníkem, volno…). Vedení dostane upozornění v MojeBegina a e-mail. " +
      "Před odesláním uživateli zopakuj znění a odešli až po jeho souhlasu. Týká-li se konkrétního kontaktu, přidej lead_id (z list_leads / search_crm).",
    write: true,
    properties: {
      title: { type: "string", description: "Krátce, o co uživatel žádá (jedna věta, max. 200 znaků), např. „Potřebuji 10 vzorků zázvorového sirupu na čtvrtek“." },
      details: { type: "string", description: "Podrobnosti: proč, do kdy, pro koho, kolik… (nepovinné, max. 4000 znaků)." },
      lead_id: { type: "string", description: "Nepovinné: id kontaktu (UUID), kterého se požadavek týká." },
    },
    required: ["title"],
    parse: (args) => {
      const leadId = optionalString(args, "lead_id", 36);
      if (leadId !== null && !UUID_RE.test(leadId)) throw new ArgError("lead_id musí být id (UUID) — najděte ho nejdřív vyhledáním.");
      return { title: requiredString(args, "title", 200), details: optionalString(args, "details", 4000) ?? "", leadId: leadId?.toLowerCase() ?? null };
    },
    execute: async ({ title, details, leadId }) => {
      const result = await submitTeamRequest({ title, body: details, leadId, via: "assistant" });
      return result.ok ? { ok: true, data: { requestId: result.id, message: result.message } } : result;
    },
  }),
  defineTool({
    name: "list_requests",
    title: "Požadavky týmu",
    description:
      "Požadavky pro vedení. Vedení (Jaroslav Viner, Lucie) vidí požadavky celého týmu — otevřené vždy oznam slovy „<jméno> žádá o …“; " +
      "ostatní vidí jen své a jejich stav (čeká / vyřízeno / zamítnuto s poznámkou vedení). Výchozí: otevřené.",
    write: false,
    properties: {
      status: { type: "string", enum: ["open", "done", "declined", "all"], description: "Výchozí open (čekající)." },
    },
    required: [],
    parse: (args) => ({ status: optionalEnum(args, "status", ["open", "done", "declined", "all"] as const) ?? "open" }),
    execute: async ({ status }, issuer) => {
      const { isHandler, requests } = await listTeamRequests({ status, limit: 100 });
      return {
        ok: true,
        summary: { returned: requests.length },
        data: {
          viewer: isHandler ? "vedení — požadavky celého týmu" : "jen moje požadavky",
          requests: requests.map((r) => ({
            id: r.id,
            from: r.requesterName,
            request: r.title,
            details: r.body,
            contact: r.lead ? { id: r.lead.id, name: r.lead.name, url: leadUrl(issuer, r.lead.id) } : null,
            via: r.via === "assistant" ? "přes asistenta" : "v aplikaci",
            status: r.status,
            statusLabel: REQUEST_STATUS_LABEL[r.status],
            createdAtPrague: formatPragueDateTime(r.createdAt),
            resolvedAtPrague: r.resolvedAt ? formatPragueDateTime(r.resolvedAt) : null,
            resolvedBy: r.resolvedByName,
            resolutionNote: r.resolutionNote,
          })),
          url: `${appOrigin(issuer)}/prace/pozadavky`,
        },
      };
    },
  }),
  defineTool({
    name: "resolve_request",
    title: "Vyřídit požadavek",
    description:
      "ZÁPIS (jen vedení) — označí požadavek jako vyřízený (done) nebo zamítnutý (declined, s důvodem). Žadatel dostane upozornění a e-mail. " +
      "Zapiš až po výslovném pokynu uživatele.",
    write: true,
    visible: isRequestHandler,
    properties: {
      request_id: { type: "string", description: "id požadavku z list_requests." },
      status: { type: "string", enum: ["done", "declined"], description: "done = vyřízeno, declined = zamítnuto." },
      note: { type: "string", description: "Odpověď pro žadatele (u zamítnutí povinná)." },
    },
    required: ["request_id", "status"],
    parse: (args) => ({
      id: requiredUuid(args, "request_id"),
      status: optionalEnum(args, "status", ["done", "declined"] as const) ?? "",
      note: optionalString(args, "note", 2000) ?? "",
    }),
    execute: async (input) => {
      const result = await resolveTeamRequest(input);
      return result.ok ? { ok: true, data: { requestId: result.id, message: result.message } } : result;
    },
  }),
];
