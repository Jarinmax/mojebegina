// Leady z asistenta (Lucie + Jarin 2. 12. 2026): Jarin do karty leadů nechodí,
// kontakty a zápisy ze schůzek posílá svému asistentovi (Mise → „Byl jsem na
// schůzce“). Asistent je přes tyto nástroje zapíše do MojeBegina, aby obchod
// i e-maily po schůzce stály na jednom místě.
import "server-only";
import { createLead, searchCrm, updateLeadContact } from "@/lib/data/leads";
import { LEAD_SOURCES, VENUE_TYPES } from "@/lib/data/leadValidation";
import { isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { optionalBoolean, optionalEnum, optionalString, requiredUuid } from "../args";
import { defineTool, leadUrl, type AgentTool } from "../define";

export const LEAD_WRITE_TOOLS: AgentTool[] = [
  defineTool({
    name: "create_lead",
    title: "Založit lead",
    description:
      "ZÁPIS — založí nový lead (podnik ze schůzky, ochutnávky nebo hovoru). Odpovědný obchodník = přihlášený uživatel. " +
      "Nejdřív sám zkontroluje duplicity (název, telefon, e-mail): když najde shodu, NEZALOŽÍ nic a vrátí nalezené leady/zákazníky — pak použij existující lead (update_lead_contact, add_lead_note). " +
      "Založit i přes shodu jde jen s force=true, až to uživatel potvrdí. Musí být vyplněn aspoň jeden údaj z: company_name, contact_name, phone, email. " +
      "Po založení zapiš zápis ze schůzky přes add_lead_note a další krok přes set_lead_next_step. Jen Jaroslav a Lucie.",
    write: true,
    visible: (ctx) => isInvoiceIssuer(ctx),
    properties: {
      company_name: { type: "string", description: "Název podniku (např. „Kavárna u Pavlínky“)." },
      contact_name: { type: "string", description: "Jméno kontaktní osoby." },
      phone: { type: "string", description: "Telefon." },
      email: { type: "string", description: "E-mail." },
      city: { type: "string", description: "Obec / místo (např. „Praha 1 – Malostranské náměstí“)." },
      address: { type: "string", description: "Adresa provozovny." },
      venue_type: { type: "string", enum: [...VENUE_TYPES], description: "Typ podniku." },
      source: { type: "string", enum: [...LEAD_SOURCES], description: "Odkud kontakt je (výchozí vlastni_akvizice = Jarin ho získal sám)." },
      force: { type: "boolean", description: "true = založit i přes nalezenou možnou duplicitu (jen po potvrzení uživatele)." },
    },
    required: [],
    parse: (args) => ({
      companyName: optionalString(args, "company_name", 200) ?? "",
      contactName: optionalString(args, "contact_name", 200) ?? "",
      phone: optionalString(args, "phone", 50) ?? "",
      email: optionalString(args, "email", 200) ?? "",
      city: optionalString(args, "city", 200) ?? "",
      address: optionalString(args, "address", 300) ?? "",
      venueType: optionalEnum(args, "venue_type", VENUE_TYPES) ?? "",
      source: optionalEnum(args, "source", LEAD_SOURCES) ?? "vlastni_akvizice",
      force: optionalBoolean(args, "force") === true,
    }),
    execute: async (input, issuer) => {
      if (!input.force) {
        const queries = [input.companyName, input.phone, input.email].filter((q) => q.trim().length >= 3);
        const seen = new Map<string, { type: string; id: string; name: string }>();
        for (const q of queries) {
          const found = await searchCrm(q);
          for (const l of found.leads) seen.set(`l${l.id}`, { type: "lead", id: l.id, name: l.displayName });
          for (const c of found.customers) seen.set(`c${c.id}`, { type: "zákazník", id: c.id, name: c.name });
        }
        if (seen.size > 0) {
          return {
            ok: true,
            data: {
              created: false,
              possibleDuplicates: [...seen.values()],
              message: "Nalezena možná shoda — nic nezaloženo. Použij existující lead, nebo po potvrzení uživatele zavolej znovu s force=true.",
            },
          };
        }
      }
      const result = await createLead({
        companyName: input.companyName,
        contactName: input.contactName,
        contactPhone: input.phone,
        contactEmail: input.email,
        city: input.city,
        address: input.address,
        venueType: input.venueType,
        ico: "",
        source: input.source,
      });
      return result.ok ? { ok: true, data: { created: true, leadId: result.id, url: leadUrl(issuer, result.id) } } : result;
    },
  }),
  defineTool({
    name: "update_lead_contact",
    title: "Doplnit kontakt u leadu",
    description:
      "ZÁPIS — doplní nebo opraví u leadu kontaktní osobu, telefon, e-mail, obec a typ podniku (např. ze zápisu ze schůzky). Mění jen vyplněná pole; co se změnilo, se zapíše do historie leadu. Název firmy, IČO a sídlo mění jiný postup. Jen Jaroslav a Lucie.",
    write: true,
    visible: (ctx) => isInvoiceIssuer(ctx),
    properties: {
      lead_id: { type: "string", description: "id leadu (UUID)." },
      contact_name: { type: "string", description: "Jméno kontaktní osoby." },
      phone: { type: "string", description: "Telefon." },
      email: { type: "string", description: "E-mail." },
      city: { type: "string", description: "Obec / místo." },
      venue_type: { type: "string", enum: [...VENUE_TYPES], description: "Typ podniku." },
    },
    required: ["lead_id"],
    parse: (args) => ({
      leadId: requiredUuid(args, "lead_id"),
      contactName: optionalString(args, "contact_name", 200),
      contactPhone: optionalString(args, "phone", 50),
      contactEmail: optionalString(args, "email", 200),
      city: optionalString(args, "city", 200),
      venueType: optionalEnum(args, "venue_type", VENUE_TYPES),
    }),
    execute: async ({ leadId, ...contact }, issuer) => {
      const result = await updateLeadContact(leadId, contact);
      return result.ok ? { ok: true, data: { saved: true, url: leadUrl(issuer, leadId) } } : result;
    },
  }),
];
