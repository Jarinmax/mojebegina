"use client";

// Objednávka za zákazníka (Jarin 7. 12. 2026): po odeslání má obchodník po ruce
// zprávu s platebními údaji a odkazem na QR — pošle ji WhatsAppem nebo SMS
// ze svého telefonu, ať zákazník platbu dostane všemi kanály.
import { useState } from "react";
import type { SellerShareLinks } from "@/lib/eshop/sellerShare";

export default function SellerSharePanel({ share, email }: { share: SellerShareLinks; email: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(share.text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }
  return (
    <div className="mb-6 rounded-2xl border-2 border-emerald-600 bg-emerald-50 p-4">
      <p className="text-base font-semibold text-begina-primary-900">🛒 Objednávka za zákazníka je odeslaná</p>
      <p className="mt-1 text-sm text-neutral-700">
        E-mail se shrnutím a QR kódem odešel na <strong>{email}</strong>. Pošlete zákazníkovi platbu i do telefonu:
      </p>
      <div className="mt-3 flex flex-col gap-2">
        {share.whatsappHref ? (
          <a href={share.whatsappHref} target="_blank" rel="noopener" className="w-full rounded-xl bg-[#25D366] px-4 py-3 text-center text-base font-bold text-white">
            Poslat QR přes WhatsApp
          </a>
        ) : null}
        {share.smsHref ? (
          <a href={share.smsHref} className="w-full rounded-xl bg-begina-primary-900 px-4 py-3 text-center text-base font-bold text-white">
            Poslat SMS{share.phoneLabel ? ` na ${share.phoneLabel}` : ""}
          </a>
        ) : null}
        {!share.whatsappHref && (
          <p className="text-sm text-amber-800">Telefon zákazníka chybí nebo je neplatný — zprávu zkopírujte a pošlete ručně.</p>
        )}
        <button type="button" onClick={copy} className="w-full rounded-xl border-2 border-neutral-300 bg-white px-4 py-3 text-base font-semibold text-begina-primary-900">
          {copied ? "✓ Zkopírováno" : "Zkopírovat zprávu"}
        </button>
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-neutral-600">Zobrazit text zprávy</summary>
        <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-white p-3 font-sans text-[13px] text-neutral-800">{share.text}</pre>
      </details>
      {share.callTask && <p className="mt-3 text-xs text-neutral-600">Do Moje práce se ti přidal úkol zavolat zákazníkovi, jestli e-mail došel.</p>}
    </div>
  );
}
