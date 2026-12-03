// GPT/MCP pilot — jedno volání nástroje od začátku do konce:
//   0. nástroj jen pro některé osoby (visible) — ostatním neexistuje,
//   1. rozsah (scope): zápis jen s mojebegina.write, fakturace jen
//      s mojebegina.invoicing (zvlášť, write ji nezahrnuje),
//   2. kontrola argumentů (bez DB),
//   3. u zápisu limit za hodinu a atomický claim idempotency_key,
//   4. samotná práce pod identitou uživatele (runAsAgent → getAuthContext),
//      oprávnění rozhodují stávající brány datové vrstvy,
//   5. auditní záznam (vždy — i chyba a zamítnutí).
import "server-only";
import { isSalesOnly, SALES_ONLY_AGENT_TOOLS } from "@/lib/data/salesOnlyAuth";
import type { NeonHttpDatabase } from "drizzle-orm/neon-http";
import * as schema from "@/lib/db/schema";
import { ForbiddenError, UnauthenticatedError } from "@/lib/data/errors";
import { runAsAgent } from "../context";
import { READ_LIMIT_PER_HOUR, WRITE_LIMIT_PER_HOUR, type AgentConfig } from "../config";
import { canInvoice, canWrite } from "../oauthCore";
import type { AgentSession } from "../oauthStore";
import { ArgError, idempotencyKey } from "./args";
import { claimWrite, finishWrite, logCall, readsInLastHour, writesInLastHour, type AuditBase } from "./audit";
import { toolError, toolSuccess, type CallToolResult, type McpServer } from "./protocol";
import { AGENT_TOOLS, SERVER_INSTRUCTIONS, type AgentTool, type ToolOutcome } from "./tools";
import { AKCE_DEFINITION, AKCE_LIST, AKCE_TOOL_NAME, listAkce, parseAkce } from "./akce";

type Db = NeonHttpDatabase<typeof schema>;

const DENIED_MESSAGE = "Na tuto akci nemá váš účet v MojeBegina oprávnění.";
const FAILED_MESSAGE = "Akce se nezdařila kvůli chybě na straně MojeBegina. Zkuste to později; při opakování zápisu použijte nový idempotency_key.";

async function runTool(
  tool: AgentTool,
  parsed: unknown,
  session: AgentSession,
  issuer: string
): Promise<{ status: "ok" | "error" | "denied"; outcome: ToolOutcome }> {
  try {
    const outcome = await runAsAgent(session.ctx, () => tool.execute(parsed, issuer));
    return { status: outcome.ok ? "ok" : "error", outcome };
  } catch (error) {
    if (error instanceof ForbiddenError || error instanceof UnauthenticatedError) {
      return { status: "denied", outcome: { ok: false, error: DENIED_MESSAGE } };
    }
    // Jen typ chyby, ne její text: hláška Drizzle obsahuje parametry dotazu
    // (text poznámky, jména) — do logů Vercelu obsah CRM nepatří.
    const code = (error as { cause?: { code?: unknown } })?.cause?.code;
    console.error("MCP nástroj selhal", tool.definition.name, error instanceof Error ? error.name : typeof error, code ?? "");
    return { status: "error", outcome: { ok: false, error: FAILED_MESSAGE } };
  }
}

function visibleTo(tool: AgentTool, session: AgentSession): boolean {
  // 22. 11. 2026 (Lucie): obchodník (Blahout) má v ChatGPT jen leady a zákazníky.
  if (isSalesOnly(session.ctx) && !SALES_ONLY_AGENT_TOOLS.has(tool.definition.name)) return false;
  return tool.visible ? tool.visible(session.ctx) : true;
}

/** Smí souhlas tenhle zápis? Fakturace má vlastní scope, obecný zápis ji neodemyká. */
function writeAllowed(tool: AgentTool, config: AgentConfig, scope: string): boolean {
  return tool.writeScope === "invoicing" ? canInvoice(config, scope) : canWrite(config, scope);
}

function toResult(outcome: ToolOutcome): CallToolResult {
  return outcome.ok ? toolSuccess(outcome.data) : toolError(outcome.error);
}

export async function callAgentTool(
  db: Db,
  session: AgentSession,
  config: AgentConfig,
  name: string,
  args: Record<string, unknown>
): Promise<CallToolResult | null> {
  const issuer = config.issuer;
  if (name === AKCE_TOOL_NAME) {
    const call = parseAkce(args);
    if ("error" in call) return toolError(call.error);
    if (call.akce === AKCE_LIST) return toolSuccess(listAkce(availableDefinitions(session, config), call.parametry.hledat));
    const inner = await callAgentTool(db, session, config, call.akce, call.parametry);
    return inner ?? toolError(`Akce „${call.akce}“ neexistuje. Zavolej begina_akce s akce="seznam".`);
  }
  const tool = AGENT_TOOLS.find((t) => t.definition.name === name);
  if (!tool) return null;

  const base: AuditBase = { grantId: session.grantId, userId: session.ctx.userId, tool: name, isWrite: tool.write, args };

  if (!visibleTo(tool, session)) {
    await logCall(db, base, { status: "denied", error: "not_permitted" });
    return toolError(DENIED_MESSAGE);
  }

  if (tool.write && !writeAllowed(tool, config, session.scope)) {
    const message =
      tool.writeScope === "invoicing"
        ? config.invoicingEnabled
          ? "Fakturace není pro tohle propojení povolená (souhlas bez fakturace). Je potřeba konektor v ChatGPT znovu připojit a na souhlasové stránce povolit fakturaci."
          : "Fakturace je v MojeBegina pro asistenta vypnutá (MCP_ALLOW_INVOICING)."
        : config.writeEnabled
          ? "Zápisy nejsou pro tohle propojení povolené (souhlas byl udělen jen pro čtení). Pro zápisy je potřeba konektor v ChatGPT znovu připojit a zápisy povolit."
          : "Zápisy jsou v MojeBegina pro asistenta zatím vypnuté — asistent může jen číst.";
    await logCall(db, base, { status: "denied", error: "scope" });
    return toolError(message);
  }

  let parsed: unknown;
  try {
    parsed = tool.parse(args);
  } catch (error) {
    if (!(error instanceof ArgError)) throw error;
    await logCall(db, base, { status: "error", error: error.message });
    return toolError(error.message);
  }

  if (!tool.write) {
    if ((await readsInLastHour(db, session.grantId)) >= READ_LIMIT_PER_HOUR) {
      await logCall(db, base, { status: "denied", error: "read_rate_limit" });
      return toolError(`Překročen limit ${READ_LIMIT_PER_HOUR} dotazů za hodinu. Zkuste to později nebo dotaz zužte.`);
    }
    const { status, outcome } = await runTool(tool, parsed, session, issuer);
    await logCall(db, base, {
      status,
      error: outcome.ok ? null : outcome.error,
      summary: outcome.ok ? (outcome.summary ?? null) : null,
    });
    return toResult(outcome);
  }

  if ((await writesInLastHour(db, session.grantId)) >= WRITE_LIMIT_PER_HOUR) {
    await logCall(db, base, { status: "denied", error: "rate_limit" });
    return toolError(`Překročen limit ${WRITE_LIMIT_PER_HOUR} zápisů za hodinu. Zkuste to později.`);
  }

  const claim = await claimWrite(db, base, idempotencyKey(args));
  if (!claim.claimed) {
    if (!claim.sameArgs) {
      return toolError("Tento idempotency_key už byl použit pro jiný zápis. Pro nový zápis vygenerujte nový klíč.");
    }
    if (claim.status === "ok" && claim.result && typeof claim.result === "object") {
      return toolSuccess({ ...(claim.result as Record<string, unknown>), alreadySaved: true });
    }
    if (claim.status === "pending") {
      return toolError("Zápis s tímto klíčem právě probíhá nebo nedoběhl. Ověřte výsledek v MojeBegina, než ho zopakujete s novým klíčem.");
    }
    return toolError(claim.error ?? FAILED_MESSAGE);
  }

  const { status, outcome } = await runTool(tool, parsed, session, issuer);
  await finishWrite(db, claim.id, {
    status,
    result: outcome.ok ? outcome.data : null,
    error: outcome.ok ? null : outcome.error,
  });
  return toResult(outcome);
}

function availableDefinitions(session: AgentSession, config: AgentConfig) {
  return AGENT_TOOLS.filter((t) => visibleTo(t, session) && (!t.write || writeAllowed(t, config, session.scope))).map((t) => t.definition);
}

export function agentMcpServer(db: Db, session: AgentSession, config: AgentConfig): McpServer {
  return {
    instructions: SERVER_INSTRUCTIONS,
    // begina_akce vždy první a stálá: nové nástroje jdou použít hned, bez
    // nového připojení konektoru (Jarin 3. 12. 2026).
    listTools: () => [AKCE_DEFINITION, ...availableDefinitions(session, config)],
    callTool: (name, args) => callAgentTool(db, session, config, name, args),
  };
}
