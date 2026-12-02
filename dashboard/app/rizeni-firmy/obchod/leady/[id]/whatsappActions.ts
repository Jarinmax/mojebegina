"use server";
// Zápis do historie leadu, že obchodník poslal zprávu přes WhatsApp (Lucie 2. 12. 2026).
// Zapisuje se při kliknutí — samotné odeslání ve WhatsAppu systém nevidí.
import { addLeadNote } from "@/lib/data/leads";
import { whatsappTemplates, type WhatsAppTemplateKind } from "@/lib/obchod/whatsappTemplates";

export async function logWhatsAppAction(leadId: string, kind: WhatsAppTemplateKind): Promise<void> {
  const template = whatsappTemplates(null).find((t) => t.kind === kind);
  if (!template) return;
  await addLeadNote(leadId, `WhatsApp: otevřena zpráva „${template.label}“ k odeslání zákazníkovi.`);
}
