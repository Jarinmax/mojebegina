"use client";
// Tlačítka „Poslat přes WhatsApp“ (Lucie 2. 12. 2026) — vedle taháčku a manuálu v leadu.
import { waHref, waPhone, whatsappTemplates } from "@/lib/obchod/whatsappTemplates";
import { logWhatsAppAction } from "./whatsappActions";

export default function WhatsAppButtons({ leadId, phone, salesName, salesPhone }: { leadId: string; phone: string | null; salesName: string | null; salesPhone: string | null }) {
  const wa = waPhone(phone);
  if (!wa) return null;
  return (
    <div className="mt-1 flex flex-wrap gap-2">
      {whatsappTemplates(salesName, salesPhone).map((t) => (
        <a
          key={t.kind}
          href={waHref(wa, t.text)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => {
            void logWhatsAppAction(leadId, t.kind).catch(() => undefined);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] px-3 py-2 text-sm font-medium text-white hover:bg-[#1EBE5A]"
        >
          💬 WhatsApp: {t.label}
        </a>
      ))}
    </div>
  );
}
