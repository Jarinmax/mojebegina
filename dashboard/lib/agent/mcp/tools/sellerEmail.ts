// E-mail přes asistenta obchodníka (Jaroslav Viner 2. 12. 2026) — náhled
// s kontrolou (prepare_email) a odeslání přesně potvrzeného textu
// (send_email). Pravidla: lib/obchod/sellerEmail.ts, kontrola textu:
// lib/obchod/sellerEmailCheck.ts. Jen pro obchodníka (isSalesOnly) —
// vedení posílá přes send_email_from_info.
import "server-only";
import { isSalesOnly } from "@/lib/data/salesOnlyAuth";
import { prepareSellerEmail, sendSellerEmail, TEAM_RECIPIENTS, type EmailDraft, type TeamRecipient } from "@/lib/obchod/sellerEmail";
import { ArgError, idempotencyKey, optionalEnum, optionalString, requiredString } from "../args";
import { defineTool, type AgentTool } from "../define";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TEAM_KEYS = Object.keys(TEAM_RECIPIENTS) as TeamRecipient[];

const DRAFT_PROPS = {
  lead_id: { type: "string", description: "Zákazník: id leadu (UUID z list_leads / search_crm). E-mail se pošle na adresu uloženou u leadu. Buď lead_id, nebo team." },
  team: { type: "string", enum: TEAM_KEYS, description: "Kolega: jarin (Jaroslav Viner), lucie (Lucie Königsbergová) nebo info (info@begina.cz)." },
  subject: { type: "string", description: "Předmět (krátce, max. 150 znaků)." },
  body: {
    type: "string",
    description: "Text od oslovení po poslední větu, obyčejný text bez formátování; odstavce odděl prázdným řádkem. Začni oslovením JMÉNEM („Dobrý den, pane Nováku,“) — holé „Dobrý den,“ neprojde; když jméno neznáš, zeptej se uživatele. BEZ pozdravu a podpisu — „S přátelským pozdravem“, jméno a telefon doplní server.",
  },
};

function parseDraft(args: Record<string, unknown>): EmailDraft {
  const leadId = optionalString(args, "lead_id", 36);
  const team = optionalEnum(args, "team", TEAM_KEYS);
  if ((leadId === null) === (team === null)) throw new ArgError("Zadej buď lead_id (zákazník), nebo team (jarin, lucie, info).");
  if (leadId !== null && !UUID_RE.test(leadId)) throw new ArgError("lead_id musí být id (UUID) — najdi ho nejdřív přes list_leads nebo search_crm.");
  const subject = requiredString(args, "subject", 200);
  if (/[\r\n]/.test(subject)) throw new ArgError("Předmět musí být na jednom řádku.");
  return {
    target: leadId ? { kind: "lead", leadId: leadId.toLowerCase() } : { kind: "team", who: team as TeamRecipient },
    subject,
    body: requiredString(args, "body", 6000),
  };
}

export const SELLER_EMAIL_TOOLS: AgentTool[] = [
  defineTool({
    name: "prepare_email",
    title: "Připravit a zkontrolovat e-mail",
    description:
      "Krok 1 ze 2 při posílání e-mailu („pošli e-mailem zprávu pro …“): zákazníkovi z mých leadů nebo vedení (Jarin, Lucie, info@begina.cz). Nic neodesílá. " +
      "Vrátí celý e-mail tak, jak odejde (z info@begina.cz, s mým podpisem), automatickou kontrolu (check.problems = nejde odeslat, check.warnings = upozorni uživatele) a reviewChecklist. " +
      "PŘED ukázáním uživateli text sám zkontroluj podle reviewChecklist (pravopis, vykání a oslovení zákazníka, fakta podle MojeBegina — u zákazníka si nejdřív přečti get_lead, žádné nepotvrzené ceny, slevy, termíny ani interní informace) " +
      "a když něco nesedí, oprav a zavolej prepare_email znovu. Pak ukaž uživateli příjemce, předmět, CELÝ text a všechna varování a zeptej se, jestli odeslat.",
    write: false,
    visible: isSalesOnly,
    properties: DRAFT_PROPS,
    required: ["subject", "body"],
    parse: parseDraft,
    execute: async (draft) => {
      const preview = await prepareSellerEmail(draft);
      if (!preview.ok) return preview;
      return { ok: true, summary: { canSend: preview.canSend, warnings: preview.check.warnings.length }, data: { ...preview } };
    },
  }),
  defineTool({
    name: "send_email",
    title: "Odeslat e-mail",
    description:
      "Krok 2 ze 2 — ZÁPIS, NEVRATNÉ: odešle e-mail připravený přes prepare_email. Volej až po výslovném „ano“ uživatele k celému náhledu, se STEJNÝMI argumenty " +
      "(lead_id/team, subject, body), preview_token z náhledu, confirm=true a novým idempotency_key. Jakákoli změna textu = nový prepare_email a nové potvrzení. " +
      "E-mail zákazníkovi se zapíše do historie leadu; info@begina.cz dostane skrytou kopii.",
    write: true,
    visible: isSalesOnly,
    properties: {
      ...DRAFT_PROPS,
      preview_token: { type: "string", description: "previewToken z prepare_email." },
      confirm: { type: "boolean", description: "true = uživatel viděl celý e-mail a výslovně potvrdil odeslání." },
    },
    required: ["subject", "body", "preview_token", "confirm"],
    parse: (args) => {
      if (args.confirm !== true) throw new ArgError("E-mail lze odeslat jen s confirm=true po výslovném souhlasu uživatele s celým náhledem.");
      return { ...parseDraft(args), previewToken: requiredString(args, "preview_token", 64), key: idempotencyKey(args) };
    },
    execute: async (input) => {
      const result = await sendSellerEmail(input);
      return result.ok ? { ok: true, summary: { sent: true }, data: { sent: true, to: result.to, message: result.message } } : result;
    },
  }),
];
