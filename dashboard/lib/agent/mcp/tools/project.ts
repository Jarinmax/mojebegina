// PROJEKT BEGINA 1.0 — nástroje asistenta pro sdílenou paměť firmy
// (project_entries). Jen pro Jaroslava a Lucii (isInvoiceIssuer).
// Zápis přidává řádky (nový stav, rozhodnutí, výstup); project_delete zápis jen skryje (deleted_at), nic nemaže natrvalo.
import "server-only";
import { getAuthContext } from "@/lib/data/authContext";
import { INVOICE_ISSUER_NAMES, isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { AGENT_NAME_SUFFIX } from "@/lib/agent/oauthStore";
import { KIND_LABELS, LIMITS, PROJECT_AREAS, PROJECT_AREA_SLUGS, PROJECT_KINDS, checkStatusOverwrite, findArea, validateProjectInput } from "@/lib/projekt/areas";
import { currentStatus, insertProjectEntry, softDeleteProjectEntry, loadArea, loadOverview, projectTableExists, type ProjectEntry } from "@/lib/projekt/projectServer";
import { ArgError, idempotencyKey, requiredString } from "../args";
import { defineTool, type AgentTool } from "../define";

const DENIED = `Projekt Begina smí číst a zapisovat jen ${INVOICE_ISSUER_NAMES}.`;
const NO_TABLE = "Projekt Begina v databázi ještě není — je potřeba spustit v Neonu skript 125_projekt_begina_MAIN.";
const issuerOnly = (ctx: Parameters<typeof isInvoiceIssuer>[0]) => isInvoiceIssuer(ctx);
const BASE_URL = "https://moje.begina.cz/rizeni-firmy/projekt";
const AREA_HELP = PROJECT_AREAS.map((a) => `${a.slug} = ${a.name}`).join(", ");

const brief = (e: ProjectEntry) => ({
  id: e.id,
  area: e.area,
  kind: e.kind,
  kindLabel: KIND_LABELS[e.kind],
  date: e.entryDate,
  title: e.title,
  text: e.body,
  url: e.url,
  doklad: e.kind === "status" ? e.url : undefined,
  doloženo: e.kind === "status" ? Boolean(e.url) : undefined,
  author: e.createdByName,
});

export const PROJECT_TOOLS: AgentTool[] = [
  defineTool({
    name: "project_overview",
    title: "Projekt Begina — přehled oblastí",
    description: `JEN ČTENÍ — přehled Projektu Begina (sdílená paměť firmy): u každé oblasti aktuální stav a počty rozhodnutí a výstupů, plus posledních 10 zápisů. Oblasti: ${AREA_HELP}.`,
    write: false,
    visible: issuerOnly,
    properties: {},
    required: [],
    parse: () => null,
    execute: async () => {
      const ctx = await getAuthContext();
      if (!ctx || !isInvoiceIssuer(ctx)) return { ok: false, error: DENIED };
      if (!(await projectTableExists())) return { ok: false, error: NO_TABLE };
      const { areas, recent } = await loadOverview(10);
      return {
        ok: true,
        data: {
          areas: areas.map((a) => ({
            area: a.slug,
            name: findArea(a.slug)?.name,
            status: a.status?.body ?? null,
            statusDate: a.status?.entryDate ?? null,
            decisions: a.decisions,
            outputs: a.outputs,
            url: `${BASE_URL}/${a.slug}`,
          })),
          recent: recent.map(brief),
          url: BASE_URL,
        },
      };
    },
  }),
  defineTool({
    name: "project_read_area",
    title: "Projekt Begina — jedna oblast",
    description:
      "JEN ČTENÍ — celá oblast Projektu Begina: aktuální stav, všechna rozhodnutí a výstupy (nejnovější první). Načti ji na začátku práce v dané oblasti, ať uživatelé nemusí nic opakovat, a před zápisem rozhodnutí ověř, že už tam není.",
    write: false,
    visible: issuerOnly,
    properties: { area: { type: "string", enum: [...PROJECT_AREA_SLUGS], description: AREA_HELP } },
    required: ["area"],
    parse: (args) => {
      const area = findArea(requiredString(args, "area", 40));
      if (!area) throw new ArgError(`Neznámá oblast. Povolené: ${PROJECT_AREA_SLUGS.join(", ")}.`);
      return area.slug;
    },
    execute: async (area) => {
      const ctx = await getAuthContext();
      if (!ctx || !isInvoiceIssuer(ctx)) return { ok: false, error: DENIED };
      if (!(await projectTableExists())) return { ok: false, error: NO_TABLE };
      const data = await loadArea(area);
      return {
        ok: true,
        summary: { decisions: data.decisions.length, outputs: data.outputs.length },
        data: {
          area,
          name: findArea(area)?.name,
          status: data.status ? brief(data.status) : null,
          decisions: data.decisions.slice(0, 100).map(brief),
          outputs: data.outputs.slice(0, 100).map(brief),
          url: `${BASE_URL}/${area}`,
        },
      };
    },
  }),
  defineTool({
    name: "project_write",
    title: "Projekt Begina — zapsat",
    description:
      "ZÁPIS — přidá do oblasti Projektu Begina jeden zápis: kind=status (nový aktuální stav oblasti — CELÝ krátký odstavec, nahradí zobrazený stav, starý zůstane v historii; pošli base_status_id = id stavu z project_read_area, ze kterého vycházíš; když stav tvrdí, že je něco hotové/odeslané/zaplacené, přilož doklad do url – PDF, screenshot, potvrzení; doložený stav nejde přepsat stavem bez dokladu, jen s duvod_prepsani), kind=decision (rozhodnutí: title = co se rozhodlo jednou větou, text = proč, nepovinné), kind=output (hotový výstup: title = název, url = odkaz, text = poznámka). Volej, když uživatel řekne „zapiš to / zaznamenej to“; zapisuj stručně a jen to, co uživatel řekl nebo schválil, nic si nedomýšlej. Po zápisu uživateli jednou větou řekni, co a kam jsi zapsal.",
    write: true,
    visible: issuerOnly,
    properties: {
      area: { type: "string", enum: [...PROJECT_AREA_SLUGS], description: AREA_HELP },
      kind: { type: "string", enum: [...PROJECT_KINDS], description: "status = stav, decision = rozhodnutí, output = výstup." },
      title: { type: "string", description: "Rozhodnutí: co se rozhodlo (1 věta). Výstup: název. U stavu se nevyplňuje. Max. 200 znaků." },
      text: { type: "string", description: "Stav: kde to teď je (povinné). Rozhodnutí/výstup: podrobnosti (nepovinné). Max. 2000 znaků." },
      url: { type: "string", description: "Výstup: odkaz https:// na dokument. Stav: DOKLAD (odkaz na PDF/screenshot/potvrzení), že je to opravdu hotové." },
      base_status_id: { type: "string", description: "Jen stav: id aktuálního stavu z project_read_area, ze kterého vycházíš (když se mezitím změnil, zápis se odmítne)." },
      duvod_prepsani: { type: "string", description: "Jen stav: proč přepisuješ DOLOŽENÝ stav bez nového dokladu (zobrazí se u stavu). Max. 300 znaků." },
      date: { type: "string", description: "Datum rozhodnutí RRRR-MM-DD, když nebylo dnes (nepovinné)." },
    },
    required: ["area", "kind"],
    parse: (args) => {
      const parsed = validateProjectInput({ area: args.area, kind: args.kind, title: args.title, body: args.text, url: args.url });
      if (!parsed.ok) throw new ArgError(parsed.error);
      const rawDate = typeof args.date === "string" ? args.date.trim() : "";
      if (rawDate && (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate) || Number.isNaN(Date.parse(rawDate)))) throw new ArgError("Argument date musí být RRRR-MM-DD.");
      const baseRaw = typeof args.base_status_id === "string" ? args.base_status_id.trim() : "";
      if (baseRaw && !/^[0-9a-f-]{36}$/i.test(baseRaw)) throw new ArgError("base_status_id musí být id stavu z project_read_area (UUID).");
      const reasonRaw = typeof args.duvod_prepsani === "string" ? args.duvod_prepsani.trim().slice(0, 300) : "";
      return { input: parsed.value, date: rawDate || undefined, key: idempotencyKey(args), baseStatusId: baseRaw || null, reason: reasonRaw || null };
    },
    execute: async ({ input, date, key, baseStatusId, reason }) => {
      const ctx = await getAuthContext();
      if (!ctx || !isInvoiceIssuer(ctx)) return { ok: false, error: DENIED };
      if (!(await projectTableExists())) return { ok: false, error: NO_TABLE };
      if (input.kind === "status") {
        const check = checkStatusOverwrite(await currentStatus(input.area), { url: input.url, baseStatusId, reason });
        if (!check.ok) return { ok: false, error: check.error };
        if (check.note) input = { ...input, body: `${input.body ?? ""}\n\n${check.note}`.slice(0, LIMITS.body + 400) };
      }
      const name = ctx.name ? ctx.name.replace(AGENT_NAME_SUFFIX, " (přes asistenta)") : null;
      const created = await insertProjectEntry(input, { userId: ctx.userId, name, source: "agent", sourceRef: key, entryDate: date });
      const areaName = findArea(input.area)?.name;
      return {
        ok: true,
        summary: { created },
        data: {
          created,
          message: created ? `${KIND_LABELS[input.kind]} zapsán${input.kind === "decision" ? "o" : ""} do oblasti ${areaName}.` : "Tento zápis už dřív proběhl (stejný idempotency_key) — nic se nezapsalo podruhé.",
          url: `${BASE_URL}/${input.area}`,
        },
      };
    },
  }),
  defineTool({
    name: "project_delete",
    title: "Projekt Begina — smazat zápis",
    description:
      "ZÁPIS — skryje jeden zápis v Projektu Begina (stav, rozhodnutí nebo výstup) podle id z project_read_area / project_overview — stejně jako tlačítko „smazat“ na stránce. Použij, když uživatel řekne, ať zápis smažeš, nebo když jsi zápis přesunul do jiné oblasti a uživatel s tím souhlasil. Po smazání jednou větou řekni, co jsi smazal.",
    write: true,
    visible: issuerOnly,
    properties: { id: { type: "string", description: "id zápisu z project_read_area (UUID)." } },
    required: ["id"],
    parse: (args) => {
      const id = requiredString(args, "id", 40);
      if (!/^[0-9a-f-]{36}$/i.test(id)) throw new ArgError("id musí být UUID zápisu z project_read_area.");
      return { id, key: idempotencyKey(args) };
    },
    execute: async ({ id }) => {
      const ctx = await getAuthContext();
      if (!ctx || !isInvoiceIssuer(ctx)) return { ok: false, error: DENIED };
      if (!(await projectTableExists())) return { ok: false, error: NO_TABLE };
      const deleted = await softDeleteProjectEntry(id);
      return {
        ok: true,
        summary: { deleted },
        data: { deleted, message: deleted ? "Zápis smazán." : "Zápis nenalezen nebo už byl smazaný." },
      };
    },
  }),
];
