// E-mailové šablony pro obchodníky (Jarda Blahout 23. 11. 2026: „něco
// podobného jako SMS i pro e-mail“). Otevírají e-mail v telefonu obchodníka
// (mailto:), takže klient odpovídá přímo jemu. Text si může před odesláním
// upravit.
export type EmailTemplateKind = "po_hovoru" | "nedovolal";

export type EmailTemplate = { kind: EmailTemplateKind; label: string; subject: string; body: string };

import { salutation } from "./salutation";

const PRO_KAVARNY = "https://begina.cz/pro-kavarny";

// Telefony obchodníků do podpisu (Lucie 23. 11. 2026).
const SALES_PHONES: Record<string, string> = {
  "06240ac4-c050-47ea-998c-6c81389edf9f": "+420 724 223 594", // Jaroslav Blahout
  "de1d8bf9-460a-4ad7-8f67-9d7e43f2eb2c": "+420 774 199 975", // Jaroslav Viner
};

export function salesPhoneFor(userId: string | null | undefined): string | null {
  return (userId && SALES_PHONES[userId]) || null;
}

export function signature(salesName: string | null, salesPhone: string | null): string {
  const phone = salesPhone ? `\ntel. ${salesPhone}` : "";
  return salesName ? `${salesName}${phone}\nBegina · begina.cz · info@begina.cz` : `Tým Begina${phone}\nbegina.cz · info@begina.cz`;
}

export function emailTemplates(salesName: string | null, salesPhone: string | null = null, contactName: string | null = null): EmailTemplate[] {
  const sig = signature(salesName, salesPhone);
  // Lucie 7. 12. 2026: oslovení jménem zákazníka.
  const hello = salutation(contactName);
  return [
    {
      kind: "po_hovoru",
      label: "E-mail po hovoru",
      subject: "Begina – děkuji za hovor",
      body:
        `${hello}\n\n` +
        "děkuji za dnešní příjemný hovor. Posílám odkaz na nabídku a ceník Beginy – hotové polévky a nápoje v balení 3 l s kohoutkem, které se v kavárnách a bistrech snadno podávají.\n\n" +
        `Nabídka pro kavárny a ceník: ${PRO_KAVARNY}\n\n` +
        "Kdybyste chtěli ochutnávku nebo cokoli doplnit, stačí odpovědět na tento e-mail.\n\n" +
        `S přátelským pozdravem\n${sig}`,
    },
    {
      kind: "nedovolal",
      label: "E-mail – nedovolal/a jsem se",
      subject: "Begina – zkoušeli jsme vám volat",
      body:
        `${hello}\n\n` +
        "zkoušeli jsme vám dnes volat kvůli ochutnávce našich polévek a sirupů do vašeho provozu. Kdy se vám hodí, abychom zavolali znovu?\n\n" +
        `Mezitím se můžete podívat na nabídku pro kavárny: ${PRO_KAVARNY}\n\n` +
        `Děkuji a přeji hezký den\n${sig}`,
    },
  ];
}

export function mailtoHref(to: string, t: Pick<EmailTemplate, "subject" | "body">): string {
  return `mailto:${encodeURIComponent(to).replace(/%40/g, "@")}?bcc=info@begina.cz&subject=${encodeURIComponent(t.subject)}&body=${encodeURIComponent(t.body)}`;
}
