// Univerzální nástroj „begina_akce“ (Jarin 3. 12. 2026): Claude si seznam
// nástrojů načte jen na začátku vlákna, takže nový nástroj by viděl až
// v novém vlákně / po novém připojení konektoru. begina_akce je stálý vstup:
// akce „seznam“ vypíše všechny nástroje, které účet smí použít (i ty přidané
// po připojení), a jakoukoli z nich jde zavolat přes akce + parametry.
// Všechny kontroly (oprávnění, scope zápisu, argumenty, limity, idempotence,
// audit) běží beze změny — volání se předá do callAgentTool pod jménem akce.
import type { ToolDefinition } from "./protocol";

export const AKCE_TOOL_NAME = "begina_akce";
export const AKCE_LIST = "seznam";

export const AKCE_DEFINITION: ToolDefinition = {
  name: AKCE_TOOL_NAME,
  title: "Akce MojeBegina (univerzální)",
  description:
    "Univerzální vstup do MojeBegina, který se nikdy nemění. akce=\"seznam\" vypíše VŠECHNY akce (nástroje), které tvůj účet právě smí použít — " +
    "včetně nových, přidaných po připojení konektoru, které v seznamu nástrojů ještě nevidíš — s popisem a schématem parametrů. " +
    "Jakoukoli z nich zavoláš akce=<jméno> a parametry=<objekt podle schématu> (u zápisů včetně idempotency_key). " +
    "Platí stejná pravidla jako u přímého volání: před zápisem souhlas uživatele, oprávnění účtu, limity. " +
    "Když hledáš nástroj, který v seznamu nástrojů nemáš (např. úkol pro Jardu), nejdřív zavolej akce=\"seznam\".",
  inputSchema: {
    type: "object",
    properties: {
      akce: { type: "string", description: "„seznam“ nebo jméno akce (nástroje) ze seznamu." },
      parametry: { type: "object", description: "Parametry akce podle jejího schématu (u „seznam“ nic nebo {hledat: text})." },
    },
    required: ["akce"],
    additionalProperties: false,
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
};

export type AkceCall = { akce: string; parametry: Record<string, unknown> };

export function parseAkce(args: Record<string, unknown>): AkceCall | { error: string } {
  const akce = typeof args.akce === "string" ? args.akce.trim() : "";
  if (!akce) return { error: "Chybí akce. Použij akce=\"seznam\" pro výpis dostupných akcí." };
  if (akce === AKCE_TOOL_NAME) return { error: "begina_akce nejde volat sama přes sebe." };
  const p = args.parametry;
  if (p !== undefined && (p === null || typeof p !== "object" || Array.isArray(p))) {
    return { error: "parametry musí být objekt." };
  }
  return { akce, parametry: (p as Record<string, unknown>) ?? {} };
}

export function listAkce(definitions: ToolDefinition[], hledat?: unknown) {
  const q = typeof hledat === "string" ? hledat.trim().toLowerCase() : "";
  const items = definitions
    .filter((d) => d.name !== AKCE_TOOL_NAME)
    .filter((d) => !q || d.name.toLowerCase().includes(q) || (d.title ?? "").toLowerCase().includes(q) || d.description.toLowerCase().includes(q))
    .map((d) => ({ akce: d.name, nazev: d.title, popis: d.description, zapis: d.annotations?.readOnlyHint === false, parametry: d.inputSchema }));
  return { pocet: items.length, akce: items, jakVolat: "begina_akce s akce=<akce> a parametry=<objekt podle parametry>." };
}
