// Objednávka za zákazníka (Jarin 7. 12. 2026): po odeslání obchodník pošle
// zákazníkovi platební údaje a odkaz na QR i přes WhatsApp a SMS — ať je
// zpráva všemi kanály. Zákazníkům vykáme, podpis = obchodník a jeho telefon.
import { waPhone } from "@/lib/obchod/whatsappTemplates";

export type SellerShareInput = {
  orderNumber: number | null;
  totalKc: number;
  variableSymbol: string | null;
  account: string | null;
  statusUrl: string;
  sellerName: string | null;
  sellerPhone: string | null;
};

function kc(n: number): string {
  return `${n.toLocaleString("cs-CZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Kč`;
}

export function sellerShareText(i: SellerShareInput): string {
  const lines = [
    `Dobrý den, posílám objednávku Begina${i.orderNumber ? ` č. ${i.orderNumber}` : ""} na ${kc(i.totalKc)}.`,
    "Zaplatit můžete převodem:",
    ...(i.account ? [`účet ${i.account}`] : []),
    ...(i.variableSymbol ? [`VS ${i.variableSymbol}`] : []),
    `částka ${kc(i.totalKc)}`,
    `QR kód a shrnutí objednávky: ${i.statusUrl}`,
    "Objednávku vyrobíme a pošleme hned, jak platba dorazí. Stejné údaje máte i v e-mailu.",
    `${i.sellerName ?? "Tým Begina"}, Begina${i.sellerPhone ? `, ${i.sellerPhone}` : ""}`,
  ];
  return lines.join("\n");
}

export type SellerShareLinks = { text: string; whatsappHref: string | null; smsHref: string | null; phoneLabel: string | null; callTask?: boolean };

export function sellerShareLinks(phone: string | null, text: string): SellerShareLinks {
  const wa = waPhone(phone);
  return {
    text,
    whatsappHref: wa ? `https://wa.me/${wa}?text=${encodeURIComponent(text)}` : null,
    // iPhone i Android: „sms:+420…?&body=“
    smsHref: wa ? `sms:+${wa}?&body=${encodeURIComponent(text)}` : null,
    phoneLabel: phone?.trim() || null,
  };
}
