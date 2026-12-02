// Tlačítka „Poslat přes WhatsApp“ v leadu (Lucie 2. 12. 2026): obchodník klikne, otevře se
// WhatsApp s číslem zákazníka a hotovou zprávou, jen zmáčkne odeslat. Video jako soubor přes
// odkaz poslat nejde, proto posíláme odkaz na stránku, kde se video hned přehraje.
// Zákazníkům vykáme. Podpis = obchodník (jméno a jeho telefon).
export type WhatsAppTemplateKind = "polevka_s_sebou" | "pro_kavarny";
export type WhatsAppTemplate = { kind: WhatsAppTemplateKind; label: string; text: string };

/** Číslo pro wa.me: jen číslice s předvolbou; české 9místné číslo dostane 420. null = nejde poslat. */
export function waPhone(raw: string | null | undefined): string | null {
  let digits = (raw ?? "").replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.length === 9) digits = `420${digits}`;
  return digits.length >= 11 && digits.length <= 15 ? digits : null;
}

function signature(salesName: string | null, salesPhone: string | null): string {
  const name = salesName ?? "Tým Begina";
  return salesPhone ? `${name}, Begina, ${salesPhone}` : `${name}, Begina`;
}

export function whatsappTemplates(salesName: string | null, salesPhone: string | null = null): WhatsAppTemplate[] {
  const sig = signature(salesName, salesPhone);
  return [
    {
      kind: "polevka_s_sebou",
      label: "Polévka s sebou",
      text:
        "Dobrý den, posílám krátké video, jak funguje polévka s sebou: natočíte z beginy, ohřejete párou z kávovaru a podáte v kelímku. " +
        "Bez kuchyně a bez vaření, porce od 36 Kč včetně chlazené dopravy.\n" +
        "Video, postup a ceny: https://begina.cz/polevka-s-sebou\n" +
        "K první třílitrové begině přibalíme 2 vzorky polévek a 2 vzorky sirupů zdarma.\n" +
        sig,
    },
    {
      kind: "pro_kavarny",
      label: "Jak se podává + ceny",
      text:
        "Dobrý den, posílám krátké video, jak se polévka z beginy podává v kavárně, a ceny včetně dopravy: https://begina.cz/pro-kavarny\n" +
        "K první třílitrové begině přibalíme 2 vzorky polévek a 2 vzorky sirupů zdarma.\n" +
        sig,
    },
  ];
}

export function waHref(phone: string, text: string): string {
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}
