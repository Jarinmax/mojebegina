// ESHOP 1.0 — e-maily k objednávce: pojistky (Preview / Production),
// testovací příjemci, obsah e-mailů a volání Resend API (bez sítě).
import { describe, expect, it, vi } from "vitest";
import { emailConfig, invoiceCopyRecipients, invoiceEmailSender, parseEmailList, resolveRecipients } from "../email/config";
import { emailsFor } from "../email/orderEmails";
import { resendTransport } from "../email/resend";
import {
  customerCancellationEmail,
  customerReplacementEmail,
  customerOrderEmail,
  customerPaymentReceivedEmail,
  internalOrderEmail,
  orderReference,
  paymentStateLabel,
  type EmailOrder,
} from "../email/templates";
import { transferInfo } from "../bankTransfer";

const BANK = { account: "19-2000145399/0800", iban: "CZ6508000000192000145399" };

const PREVIEW = {
  VERCEL_ENV: "preview",
  RESEND_API_KEY: "re_test_123",
  ESHOP_EMAIL_FROM: "Begina <objednavky@begina.cz>",
  ESHOP_EMAIL_INTERNAL_TO: "jaroslav@begina.test, lucie@begina.test",
  ESHOP_EMAIL_TEST_RECIPIENTS: "Jaroslav@Begina.test; lucie@begina.test",
};

describe("e-maily — kdy se vůbec posílají (pojistky)", () => {
  it("Preview se vším nastaveným: ano, v testovacím režimu jen na testovací adresy", () => {
    expect(emailConfig(PREVIEW)).toEqual({
      apiKey: "re_test_123",
      from: "Begina <objednavky@begina.cz>",
      replyTo: null,
      internalTo: ["jaroslav@begina.test", "lucie@begina.test"],
      // nenastavené = společná schránka info@begina.cz (BEG-11)
      invoiceCopyTo: ["info@begina.cz"],
      testRecipients: ["jaroslav@begina.test", "lucie@begina.test"],
    });
  });

  it("Preview BEZ testovacích adres nepošle nic (testovací objednávka nesmí odejít zákazníkovi)", () => {
    expect(emailConfig({ ...PREVIEW, ESHOP_EMAIL_TEST_RECIPIENTS: "" })).toBeNull();
    expect(emailConfig({ ...PREVIEW, ESHOP_EMAIL_TEST_RECIPIENTS: "není-email" })).toBeNull();
    expect(emailConfig({ ...PREVIEW, VERCEL_ENV: undefined, ESHOP_EMAIL_TEST_RECIPIENTS: undefined })).toBeNull();
  });

  it("chybí klíč, odesílatel nebo je klíč nesmysl: nic", () => {
    expect(emailConfig({ ...PREVIEW, RESEND_API_KEY: "" })).toBeNull();
    expect(emailConfig({ ...PREVIEW, RESEND_API_KEY: "sk_test_x" })).toBeNull();
    expect(emailConfig({ ...PREVIEW, ESHOP_EMAIL_FROM: "" })).toBeNull();
  });

  it("Production: nic, dokud není ESHOP_ORDER_WRITE=on a ESHOP_EMAIL_LIVE=on; pak ostrý provoz", () => {
    const prod = { ...PREVIEW, VERCEL_ENV: "production" };
    expect(emailConfig(prod)).toBeNull();
    expect(emailConfig({ ...prod, ESHOP_ORDER_WRITE: "on" })).toBeNull();
    expect(emailConfig({ ...prod, ESHOP_EMAIL_LIVE: "on" })).toBeNull();
    expect(emailConfig({ ...prod, ESHOP_ORDER_WRITE: "on", ESHOP_EMAIL_LIVE: "on" })).toMatchObject({ testRecipients: null });
  });

  it("volitelné: adresa pro odpovědi", () => {
    expect(emailConfig({ ...PREVIEW, ESHOP_EMAIL_REPLY_TO: "info@begina.cz" })).toMatchObject({
      replyTo: "info@begina.cz",
    });
  });

  it("seznam adres: malá písmena, bez duplicit a neplatných položek", () => {
    expect(parseEmailList(" A@x.cz, a@x.cz;b@y.cz  nesmysl,, ")).toEqual(["a@x.cz", "b@y.cz"]);
  });
});

describe("e-maily — testovací příjemci", () => {
  const test = { testRecipients: ["jaroslav@begina.test", "lucie@begina.test"] };

  it("zákazník mimo seznam e-mail NEdostane — dostanou ho testovací adresy s informací, komu byl určen", () => {
    expect(resolveRecipients(["jana@example.cz"], test)).toEqual({
      to: ["jaroslav@begina.test", "lucie@begina.test"],
      withheld: ["jana@example.cz"],
    });
  });

  it("povolená adresa (tester objednává na svůj e-mail) dostane e-mail přímo", () => {
    expect(resolveRecipients(["Lucie@Begina.test"], test)).toEqual({ to: ["lucie@begina.test"], withheld: [] });
  });

  it("smíšený seznam: nepovolené adresy se vynechají", () => {
    expect(resolveRecipients(["jaroslav@begina.test", "cizi@example.cz"], test)).toEqual({
      to: ["jaroslav@begina.test"],
      withheld: ["cizi@example.cz"],
    });
  });

  it("ostrý provoz (Production): beze změny", () => {
    expect(resolveRecipients(["jana@example.cz"], { testRecipients: null })).toEqual({ to: ["jana@example.cz"], withheld: [] });
  });
});

describe("e-maily — které e-maily spouští která událost", () => {
  const order = (paymentMethodCode: string, paymentStatus = "unpaid") => ({ channel: "eshop", paymentMethodCode, paymentStatus });

  it("převod: potvrzení + interní upozornění hned po uložení; potvrzení platby nic", () => {
    expect(emailsFor(order("prevod"), "order_created")).toEqual(["customer_confirmation", "internal_new_order"]);
    expect(emailsFor(order("prevod", "paid"), "payment_confirmed")).toEqual([]);
  });

  it("karta: po uložení NIC, po potvrzení platby jedno potvrzení + interní upozornění", () => {
    expect(emailsFor(order("karta"), "order_created")).toEqual([]);
    expect(emailsFor(order("karta", "paid"), "payment_confirmed")).toEqual(["customer_confirmation", "internal_new_order"]);
    expect(emailsFor(order("karta", "unpaid"), "payment_confirmed")).toEqual([]);
  });

  it("ručně označeno Zaplaceno: „Platbu jsme přijali“ — u karty jen když potvrzení o zaplacení ještě nepřišlo", () => {
    expect(emailsFor(order("prevod", "paid"), "payment_marked_paid")).toEqual(["customer_payment_received"]);
    expect(emailsFor(order("prevod", "unpaid"), "payment_marked_paid")).toEqual([]);
    expect(emailsFor(order("karta", "paid"), "payment_marked_paid", new Set(["customer_confirmation"]))).toEqual([]);
    expect(emailsFor(order("karta", "paid"), "payment_marked_paid")).toEqual(["customer_payment_received"]);
  });

  it("ruční objednávka z MojeBegina: nikdy", () => {
    expect(emailsFor({ ...order("prevod"), channel: "manual" }, "order_created")).toEqual([]);
    expect(emailsFor({ ...order("prevod"), channel: "manual" }, "order_cancelled")).toEqual([]);
  });

  it("storno e-shopové objednávky: potvrzení zrušení zákazníkovi (převod i karta, zaplacená i ne)", () => {
    for (const o of [order("prevod"), order("karta"), order("prevod", "paid")]) {
      expect(emailsFor(o, "order_cancelled")).toEqual(["customer_cancellation"]);
    }
  });
});

const ORDER: EmailOrder = {
  id: "11348d18-506f-45b8-b65d-65df779471c7",
  orderNumber: null,
  paymentVs: null,
  contactName: "Jana <b>Nováková</b>",
  contactEmail: "jana@example.cz",
  recipientAddress: "Prvního pluku 14, 18600 Praha",
  shippingMethodCode: "rozvoz",
  shippingMethodLabel: "Chlazená přeprava",
  paymentMethodCode: "prevod",
  paymentMethodLabel: "Bankovní převod — platba předem",
  paymentStatus: "unpaid",
  subtotalKc: 1137,
  discountKc: 0,
  shippingKc: 99,
  totalKc: 1236,
  customerNote: "Prosím zvonit <2×>",
  orderedAt: new Date("2026-10-02T10:00:00Z"),
  items: [
    { name: "Kulajda", quantity: 2, unitPriceKc: 379, lineTotalKc: 758 },
    { name: "Dýňová polévka", quantity: 1, unitPriceKc: 379, lineTotalKc: 379 },
  ],
};
const CTX = { baseUrl: "https://preview.example", withheld: [], test: false };
const kc = (n: number) => `${new Intl.NumberFormat("cs-CZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)} Kč`;

describe("e-maily — obsah potvrzení pro zákazníka", () => {
  it("převod: přijetí, položky, doprava, celkem, způsob a stav platby, reference, odkaz — a NE „zaplaceno“", () => {
    const mail = customerOrderEmail(ORDER, { ...CTX, transfer: null, qrContentId: null });
    expect(mail.subject).toBe("Přijali jsme vaši objednávku 11348d18");
    for (const part of [
      "Begina ji přijala",
      "2× Kulajda",
      kc(758),
      "1× Dýňová polévka",
      // doprava zvlášť, adresa ve vlastním bloku (zadání Lucie 8. 11. 2026)
      "Doprava: Chlazená přeprava\n",
      "Doručovací údaje\n",
      "Prvního pluku 14\n18600 Praha\nČeská republika",
      `Celkem: ${kc(1236)}`,
      "Způsob platby: Bankovní převod — platba předem",
      "Stav platby: Čeká na platbu převodem",
      "Objednávka: 11348d18",
      "Platební údaje pro převod vám pošleme",
      "https://preview.example/eshop/objednavka/11348d18-506f-45b8-b65d-65df779471c7",
    ]) {
      expect(mail.text).toContain(part);
    }
    // „po zaplacení“ smí, „zaplaceno / zaplacená / platbu jsme obdrželi“ ne.
    for (const body of [mail.subject, mail.text, mail.html]) {
      expect(body.toLowerCase()).not.toMatch(/zaplacen[oaá](?![\p{L}])|platbu jsme obdrželi/u);
    }
  });

  it("převod s účtem, číslem objednávky a VS: účet, IBAN, částka, VS (payment_vs), splatnost (+5 dní) a QR přes cid:", () => {
    const numbered = { ...ORDER, orderNumber: 900001, paymentVs: "70000001" };
    const transfer = transferInfo(numbered, BANK);
    const mail = customerOrderEmail(numbered, { ...CTX, transfer, qrContentId: "qr-platba" });
    expect(mail.text).toContain("Číslo účtu: 19-2000145399/0800");
    expect(mail.text).toContain("IBAN: CZ65 0800 0000 1920 0014 5399");
    expect(mail.text).toContain(`Částka: ${kc(1236)}`);
    expect(mail.text).toContain("Variabilní symbol: 70000001");
    expect(mail.text).toContain("Splatnost: 7. 10. 2026");
    expect(mail.html).toContain('src="cid:qr-platba"');
    expect(mail.html).toContain('alt="QR Platba"');
    expect(mail.html).not.toContain("data:image");
  });

  it("převod bez VS (starší objednávka): bez VS a bez QR, místo toho zpráva pro příjemce", () => {
    const transfer = transferInfo(ORDER, BANK);
    const mail = customerOrderEmail(ORDER, { ...CTX, transfer, qrContentId: null });
    expect(transfer?.spayd).toBeNull();
    expect(mail.text).toContain("Zpráva pro příjemce: Begina objednavka 11348d18");
    expect(mail.text).not.toContain("Variabilní symbol");
    expect(mail.html).not.toContain("cid:");
  });

  it("karta zaplacená (po webhooku): jedno potvrzení se stavem „Zaplaceno kartou“, bez platebních údajů", () => {
    const paid = { ...ORDER, paymentMethodCode: "karta", paymentMethodLabel: "Kartou online", paymentStatus: "paid" };
    const mail = customerOrderEmail(paid, { ...CTX, transfer: transferInfo(paid, BANK), qrContentId: null });
    expect(mail.subject).toBe("Objednávka 11348d18 je zaplacená — děkujeme");
    expect(mail.text).toContain("Stav platby: Zaplaceno kartou");
    expect(mail.text).toContain("platbu jsme obdrželi");
    expect(mail.text).not.toContain("Číslo účtu");
  });

  it("karta NEzaplacená nikdy netvrdí „zaplaceno“", () => {
    const unpaid = { ...ORDER, paymentMethodCode: "karta", paymentMethodLabel: "Kartou online" };
    expect(paymentStateLabel(unpaid)).toBe("Čeká na platbu kartou");
    const mail = customerOrderEmail(unpaid, { ...CTX, transfer: null, qrContentId: null });
    for (const body of [mail.subject, mail.text, mail.html]) {
      expect(body.toLowerCase()).not.toMatch(/zaplacen[oaá](?![\p{L}])|platbu jsme obdrželi/u);
    }
  });

  it("osobní odběr: místo adresy kde si objednávku vyzvednout", () => {
    const pickup = { ...ORDER, recipientAddress: null, shippingMethodCode: "osobni-odber", shippingMethodLabel: "Osobní vyzvednutí — Zahradní Bistro Begina", shippingKc: 0 };
    const mail = customerOrderEmail(pickup, { ...CTX, transfer: null, qrContentId: null });
    expect(mail.text).toContain("Vitice 119");
    expect(mail.text).toContain("Osobní vyzvednutí — Zahradní Bistro Begina: zdarma");
    // zadání Lucie (6. 11. 2026): celé znění včetně podmínky vyzvednutí po domluvě
    // doručovací údaje = provozovna + vyzvednutí po předchozí domluvě (8. 11. 2026)
    expect(mail.text).toContain("Doručovací údaje\nOsobní odběr – Zahradní Bistro Begina\nVitice 119, 281 06 Vitice");
    expect(mail.text).toContain("Vyzvednutí je možné po předchozí domluvě.");
    expect(mail.html).toContain("Vyzvednutí je možné po předchozí domluvě.");
  });

  it("text od zákazníka se v HTML escapuje", () => {
    const mail = customerOrderEmail(ORDER, { ...CTX, transfer: null, qrContentId: null });
    expect(mail.html).toContain("Jana &lt;b&gt;Nováková&lt;/b&gt;");
    expect(mail.html).toContain("Prosím zvonit &lt;2×&gt;");
    expect(mail.html).not.toContain("<b>Nováková</b>");
  });

  it("číslo objednávky (až se zapne číslování) má přednost před referencí", () => {
    expect(orderReference({ ...ORDER, orderNumber: 5101 })).toBe("5101");
    expect(customerOrderEmail({ ...ORDER, orderNumber: 5101 }, { ...CTX, transfer: null, qrContentId: null }).subject).toBe(
      "Přijali jsme vaši objednávku 5101"
    );
  });

  it("testovací režim: [TEST] v předmětu a pruh s adresou, kam by e-mail šel", () => {
    const mail = customerOrderEmail(ORDER, { ...CTX, test: true, withheld: ["jana@example.cz"], transfer: null, qrContentId: null });
    expect(mail.subject).toBe("[TEST] Přijali jsme vaši objednávku 11348d18");
    expect(mail.html).toContain("TESTOVACÍ E-MAIL");
    expect(mail.html).toContain("jana@example.cz");
    expect(mail.text).toContain("V ostrém provozu by šel na: jana@example.cz");
  });
});

describe("e-maily — skrytá kopie e-mailu s fakturou (ESHOP_EMAIL_INVOICE_COPY_TO)", () => {
  it("ostrý provoz: všechny adresy kopie kromě těch, které už e-mail dostávají; testovací režim jen povolené", () => {
    const copy = { invoiceCopyTo: ["jaroslav@begina.test", "lucie@begina.test"] };
    expect(invoiceCopyRecipients({ ...copy, testRecipients: null }, ["zakaznik@example.cz"])).toEqual(["jaroslav@begina.test", "lucie@begina.test"]);
    expect(invoiceCopyRecipients({ ...copy, testRecipients: null }, ["Lucie@begina.test"])).toEqual(["jaroslav@begina.test"]);
    expect(invoiceCopyRecipients({ ...copy, testRecipients: ["lucie@begina.test", "x@begina.test"] }, ["x@begina.test"])).toEqual(["lucie@begina.test"]);
    expect(invoiceCopyRecipients({ invoiceCopyTo: [], testRecipients: null }, ["z@example.cz"])).toEqual([]);
    expect(emailConfig({ ...PREVIEW, ESHOP_EMAIL_INVOICE_COPY_TO: "Jaroslav@Begina.test; lucie@begina.test, neplatna" })?.invoiceCopyTo).toEqual([
      "jaroslav@begina.test",
      "lucie@begina.test",
    ]);
  });
});

describe("e-maily — interní upozornění pro Beginu", () => {
  it("jméno, částka, položky, doprava, stav platby, poznámka a odkaz na detail v MojeBegina", () => {
    const mail = internalOrderEmail(ORDER, CTX);
    expect(mail.subject).toBe(`Nová objednávka 11348d18 — ${kc(1236)} — Čeká na platbu převodem`);
    for (const part of [
      "Fakturační údaje\nJana <b>Nováková</b>",
      `Částka: ${kc(1236)}`,
      "2× Kulajda",
      "Doprava: Chlazená přeprava\n",
      "Prvního pluku 14\n18600 Praha\nČeská republika",
      "Platba: Bankovní převod — platba předem — Čeká na platbu převodem",
      "Poznámka zákazníka: Prosím zvonit <2×>",
      "https://preview.example/rizeni-firmy/objednavky/11348d18-506f-45b8-b65d-65df779471c7",
    ]) {
      expect(mail.text).toContain(part);
    }
    expect(mail.html).toContain("Otevřít v MojeBegina");
  });

  it("zaplaceno kartou", () => {
    const paid = { ...ORDER, paymentMethodCode: "karta", paymentMethodLabel: "Kartou online", paymentStatus: "paid", customerNote: null };
    const mail = internalOrderEmail(paid, CTX);
    expect(mail.subject).toBe(`Nová objednávka 11348d18 — ${kc(1236)} — Zaplaceno kartou`);
    expect(mail.text).toContain("Poznámka zákazníka: —");
  });
});

describe("e-maily — platba přijata", () => {
  it("poděkování, částka, reference a odkaz; nic o čekání na platbu", () => {
    const mail = customerPaymentReceivedEmail({ ...ORDER, orderNumber: 900001, paymentStatus: "paid" }, CTX);
    expect(mail.subject).toMatch(/^Platba přijata – objednávka 900001$/);
    expect(mail.text).toContain("jsme přijali. Objednávku připravujeme.");
    expect(mail.text).toContain(`Platbu ve výši ${kc(1236)} za vaši objednávku č. 900001 jsme přijali`);
    expect(mail.text).not.toContain("Celkem:"); // celá objednávka se už neopakuje (Lucie 8. 12. 2026)
    expect(mail.text).toContain("https://preview.example/eshop/objednavka/");
    expect(mail.text).not.toContain("Čeká na platbu");
  });
});

describe("e-maily — Resend API", () => {
  const message = { from: "Begina <objednavky@begina.cz>", to: ["a@x.cz"], replyTo: "info@begina.cz", subject: "S", html: "<p>H</p>", text: "T" };

  it("POST na api.resend.com s klíčem, Idempotency-Key a tělem e-mailu", async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ id: "msg_1" }), { status: 200 }));
    const result = await resendTransport("re_test_123", fetchImpl as unknown as typeof fetch)(message, "eshop-x-1");
    expect(result).toEqual({ ok: true, id: "msg_1" });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.headers).toMatchObject({ Authorization: "Bearer re_test_123", "Idempotency-Key": "eshop-x-1" });
    expect(JSON.parse(String(init.body))).toEqual({
      from: "Begina <objednavky@begina.cz>",
      to: ["a@x.cz"],
      reply_to: "info@begina.cz",
      subject: "S",
      html: "<p>H</p>",
      text: "T",
    });
  });

  it("vložený obrázek se pošle jako příloha s content_id (base64)", async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ id: "msg_2" }), { status: 200 }));
    await resendTransport("re_x", fetchImpl as unknown as typeof fetch)(
      { ...message, inlineImages: [{ filename: "qr-platba.png", contentBase64: "iVBORw0K", contentId: "qr-platba" }] },
      "k"
    );
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body)).attachments).toEqual([
      { filename: "qr-platba.png", content: "iVBORw0K", content_id: "qr-platba" },
    ]);
  });

  it("chyba Resendu i výpadek sítě vrátí { ok: false } (žádná výjimka)", async () => {
    const rejected = vi.fn(async () => new Response(JSON.stringify({ name: "validation_error", message: "Domain not verified" }), { status: 403 }));
    expect(await resendTransport("re_x", rejected as unknown as typeof fetch)(message, "k")).toEqual({
      ok: false,
      error: "Resend 403: Domain not verified",
    });
    const down = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    expect(await resendTransport("re_x", down as unknown as typeof fetch)(message, "k")).toEqual({
      ok: false,
      error: "Resend nedostupný: fetch failed",
    });
  });
});

describe("e-maily — potvrzení zrušení objednávky (storno)", () => {
  it("nezaplacená: jasné potvrzení zrušení a „už nehraďte“ — bez platebních údajů", () => {
    const mail = customerCancellationEmail(ORDER, { ...CTX, heldHal: 0 });
    expect(mail.subject).toBe("Objednávka 11348d18 byla zrušena");
    expect(mail.text).toContain("Potvrzujeme, že vaše objednávka 11348d18 byla zrušena.");
    expect(mail.text).toContain("Objednávku už prosím nehraďte.");
    expect(mail.text).toContain("Stav: Zrušená");
    expect(mail.text).not.toMatch(/Variabilní symbol|Číslo účtu|IBAN|Splatnost|QR/);
    // jméno s HTML není jméno osoby → neutrální oslovení, žádné HTML ze jména
    expect(mail.text).toContain("Dobrý den,\n");
    expect(mail.html).not.toContain("<b>Nováková</b>");
  });

  it("zaplacená: přijatá platba, ozveme se — jiný produkt, nebo vrácení; nic automaticky ani s termínem", () => {
    const mail = customerCancellationEmail({ ...ORDER, paymentStatus: "paid" }, { ...CTX, heldHal: 123650 });
    // částka v českém formátu (mezera tisíců může být nezlomitelná)
    expect(mail.text).toMatch(
      /Platbu 1\s236,50 Kč za tuto objednávku jsme přijali\. Ozveme se vám a domluvíme se, jak s platbou naložit — například jiný produkt, nebo vrácení peněz\./
    );
    expect(mail.text).not.toMatch(/nehraďte|automatick|vrátíme|do \d+ (dn|dní)/);
  });

  it("testovací režim: [TEST] v předmětu a komu by e-mail šel", () => {
    const mail = customerCancellationEmail(ORDER, { ...CTX, test: true, withheld: ["jana@example.cz"], heldHal: 0 });
    expect(mail.subject).toBe("[TEST] Objednávka 11348d18 byla zrušena");
    expect(mail.text).toContain("V ostrém provozu by šel na: jana@example.cz.");
  });
});

describe("e-maily — náhradní objednávka s převedenou platbou", () => {
  const order = { ...ORDER, orderNumber: 900042, paymentVs: "70000042", totalKc: 758, paymentStatus: "paid" };
  const ctx = { ...CTX, fromReference: "900041", transfer: null, qrContentId: null };

  it("stejná částka: zaplaceno, nic nehradit — žádné platební údaje", () => {
    const mail = customerReplacementEmail(order, { ...ctx, receivedHal: 75800 });
    expect(mail.subject).toBe("Náhradní objednávka 900042 — použili jsme vaši platbu");
    expect(mail.text).toContain("místo zrušené objednávky 900041 vytvořili náhradní objednávku 900042");
    expect(mail.text).toContain("Objednávka je zaplacená — nic dalšího nehraďte.");
    expect(mail.text).not.toMatch(/Variabilní symbol|Číslo účtu|Zbývá doplatit/);
  });

  it("doplatek: jen zbytek, ne celá částka", () => {
    const unpaid = { ...order, totalKc: 1137, paymentStatus: "unpaid" };
    const transfer = transferInfo(unpaid, { account: "19-2000145399/0800", iban: "CZ6508000000192000145399" }, 379);
    const mail = customerReplacementEmail(unpaid, { ...ctx, receivedHal: 75800, transfer });
    expect(mail.text).toMatch(/Zbývá doplatit 379,00\sKč/);
    expect(mail.text).toContain("Celou částku znovu neplaťte.");
    expect(mail.text).toMatch(/Částka: 379,00\sKč/);
    expect(mail.text).toContain("Variabilní symbol: 70000042");
  });

  it("přeplatek: zaplaceno, rozdíl vrátíme", () => {
    const cheaper = { ...order, totalKc: 379 };
    const mail = customerReplacementEmail(cheaper, { ...ctx, receivedHal: 75800 });
    expect(mail.text).toMatch(/Přeplatek 379,00\sKč vám vrátíme/);
    expect(mail.text).not.toMatch(/Variabilní symbol|Zbývá doplatit/);
  });

  it("e-shop: náhradní objednávka spouští jen svůj e-mail", () => {
    expect(emailsFor({ channel: "eshop", paymentMethodCode: "prevod", paymentStatus: "paid" }, "replacement_created")).toEqual([
      "customer_replacement",
    ]);
  });
});

describe("e-maily — odesílatel faktur", () => {
  it("faktura odchází z info@begina.cz (odpovědi tamtéž), když je doména begina.cz ověřená; testovací odesílatel zůstane", () => {
    expect(invoiceEmailSender({ from: "Begina <objednavky@begina.cz>", replyTo: null })).toEqual({ from: "Begina <info@begina.cz>", replyTo: "info@begina.cz" });
    expect(invoiceEmailSender({ from: "objednavky@begina.cz", replyTo: "x@begina.cz" })).toEqual({ from: "Begina <info@begina.cz>", replyTo: "info@begina.cz" });
    expect(invoiceEmailSender({ from: "Begina <onboarding@resend.dev>", replyTo: null })).toEqual({ from: "Begina <onboarding@resend.dev>", replyTo: null });
    expect(invoiceEmailSender({ from: "Begina <objednavky@begina.cz.evil.example>", replyTo: null }).from).toBe("Begina <objednavky@begina.cz.evil.example>");
  });
});

describe("potvrzení objednávky: představení partnerského programu novým zákazníkům", () => {
  it("jen když jde o první objednávku (partnerIntro), s odkazem na stránku programu", () => {
    const withIntro = customerOrderEmail(ORDER, { ...CTX, transfer: null, qrContentId: null, partnerIntro: true });
    expect(withIntro.text).toContain("Rádi bychom Vám představili náš partnerský program");
    expect(withIntro.text).toContain("/partnersky-program");
    expect(withIntro.html).toContain("/partnersky-program");
    const without = customerOrderEmail(ORDER, { ...CTX, transfer: null, qrContentId: null });
    expect(without.text).not.toContain("partnerský program");
    expect(without.html).not.toContain("partnersky-program");
  });
});

describe("partnerská sleva v potvrzení (Lucie 24. 11. 2026)", () => {
  it("řádek slevy i věta nese procento", async () => {
    const { customerOrderEmail } = await import("../email/templates");
    const order = {
      id: "o1", orderNumber: 70000099, externalWooCommerceId: null, contactName: "Jiří Průcha", contactEmail: "a@b.cz", contactPhone: null,
      recipientName: null, recipientAddress: null, shippingMethodCode: null, shippingMethodLabel: "Chlazená doprava", paymentMethodCode: null,
      paymentMethodLabel: "Převodem", paymentStatus: "unpaid", orderedAt: new Date(), subtotalKc: 1000, discountKc: 30, shippingKc: 0, totalKc: 970,
      customerNote: null, items: [{ name: "Dýňová polévka – 3 l", quantity: 1, unitPriceKc: 1000, lineTotalKc: 1000 }], partnerPercent: 3,
    } as never;
    const mail = customerOrderEmail(order, { baseUrl: "https://begina.cz", withheld: [], test: false } as never);
    expect(mail.text).toContain("Partnerská sleva 3 %: −30,00 Kč");
    expect(mail.text).toContain("odečetli partnerskou slevu 3 %");
  });
});
