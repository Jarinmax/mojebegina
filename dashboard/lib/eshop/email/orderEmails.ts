// ESHOP 1.0 — kdy a komu se posílají e-maily k objednávce.
//
//   převod, objednávka uložená      → zákazník: potvrzení (čeká na platbu)
//                                     + Begina: interní upozornění
//   karta, objednávka uložená       → NIC (zákazník je na platební stránce)
//   karta, Stripe potvrdil platbu   → zákazník: JEDNO potvrzení (zaplaceno)
//                                     + Begina: interní upozornění
//   karta, zrušená/propadlá platba  → nic (stránka objednávky nabízí
//                                     „Zaplatit znovu“, MojeBegina ji ukazuje
//                                     jako nezaplacenou)
//   ručně označeno Zaplaceno        → zákazník: „Platbu jsme přijali“ (max.
//     v MojeBegina                    jednou; u karty jen když mu ještě
//                                     nepřišlo potvrzení o zaplacení)
//   faktura vystavená až později    → zákazník: „Faktura k objednávce“ s PDF
//     (ostrý provoz, issue.ts)        (jen když PDF ještě neodešlo)
//   skutečná změna na Stornovaná    → zákazník: „Objednávka … byla zrušena“
//     (lib/eshop/cancellation.ts)     (nezaplacená: už nehradit; zaplacená:
//                                     ozveme se — jiný produkt, nebo
//                                     vrácení; nic automaticky) — max. jednou
//   náhradní objednávka z MojeBegina → zákazník: „Náhradní objednávka …“ —
//     (převedená platba)                žádná výzva k úhradě celé částky:
//                                     zaplaceno / doplatek s QR jen na
//                                     zbytek / přeplatek vrátíme. Běžné
//                                     „Přijali jsme objednávku“ NEodchází.
//
// Ostrý provoz fakturace: PDF faktury z iDokladu (option invoicePdf) se
// přiloží k potvrzení o zaplacení. iDoklad sám zákazníkovi nic neposílá.
//
// Obchodní podmínky (§ 1824 OZ — potvrzení smlouvy včetně obchodních
// podmínek v textové podobě): k potvrzení objednávky z e-shopu (převod při
// vzniku, karta po zaplacení) se přiloží PDF obchodních podmínek ve znění,
// se kterým zákazník souhlasil (zapsané u objednávky při vzniku), včetně
// vzorového formuláře pro odstoupení. Do historie (email_sent) se zapíše
// znění a otisk SHA-256 odeslaného PDF. Když se PDF nepodaří vytvořit,
// potvrzení odejde i tak (s odkazem ke stažení) a historie to zaznamená
// (termsAttachment: "failed") — objednávku to nesmí zastavit.
//
// U převodu obsahuje potvrzení platební údaje a QR Platbu jako obrázek
// vložený do e-mailu přes Content-ID (cid:) — spolehlivější než externí
// obrázek (blokovaný do „zobrazit obrázky“) i než data: URL (Gmail
// a Outlook je nezobrazí).
//
// Proti duplicitám: volá se jen při skutečném vzniku objednávky
// (saveEshopOrder → alreadySaved = false) a při skutečném přepnutí na
// Zaplaceno (webhook → "paid"); navíc každá šablona jde k objednávce jen
// jednou (záznam email_sent v historii) a Resend dostane Idempotency-Key.
//
// E-mail se posílá AŽ PO uložení objednávky / platby a nikdy nevyhazuje
// výjimku: výpadek Resendu objednávku neshodí ani nesmaže, jen se do
// historie zapíše email_failed (MojeBegina ukáže varování).
import { and, asc, eq, sql } from "drizzle-orm";
import type { NeonHttpDatabase } from "drizzle-orm/neon-http";
import * as schema from "@/lib/db/schema";
import { orderActivity, orderItems, orders } from "@/lib/db/schema";
import { recordInvoiceEmailed } from "@/lib/eshop/invoiceSentFlag";
import { ESHOP_ACTOR_NAME } from "../orderWrite";
import { emailConfig, invoiceCopyRecipients, invoiceEmailSender, resolveRecipients, type EmailConfig } from "./config";
import { resendTransport, type EmailTransport } from "./resend";
import {
  customerCancellationEmail,
  customerReplacementEmail,
  customerSkTransportEmail,
  isSlovakSelfTransportOrder,
  type SkTransportEmailInfo,
  customerOrderEmail,
  customerPaymentReceivedEmail,
  internalOrderEmail,
  type CustomerEmailContext,
  type EmailOrder,
  type RenderedEmail,
} from "./templates";
import { bankConfig, transferInfo, type BankConfig } from "../bankTransfer";
import { qrPng } from "../qr";
import type { Attachment, InlineImage } from "./resend";
import type { InvoicePdf } from "../invoicing/issue";
import { termsPdfPath, termsVersionForOrder, type TermsVersion } from "../content/termsVersions";
import { termsPdf as defaultTermsPdf, type TermsPdf } from "../legal/termsPdf";
import { displayItemName } from "../packageLabel";
import { isNewEshopCustomer } from "../partnerMonthlyServer";

type Db = NeonHttpDatabase<typeof schema>;

export type OrderEmailTrigger =
  | "order_created"
  | "payment_confirmed"
  | "payment_marked_paid"
  | "invoice_issued"
  | "order_cancelled"
  | "replacement_created"
  | "order_ready";
export type OrderEmailTemplate =
  | "customer_confirmation"
  | "internal_new_order"
  | "customer_payment_received"
  | "customer_invoice"
  | "customer_cancellation"
  | "customer_replacement"
  | "customer_sk_transport";

const QR_CONTENT_ID = "qr-platba";
export type OrderEmailOutcome = { template: OrderEmailTemplate; status: "sent" | "duplicate" | "failed" | "no-recipient" };

export const EMAIL_SENT = "email_sent";
export const EMAIL_FAILED = "email_failed";

type OrderForEmail = EmailOrder & {
  channel: string;
  /** souhlas s obchodními podmínkami (pokladna) */
  termsAcceptedAt: Date | null;
  /** znění podmínek zapsané při vzniku objednávky (order_activity created) */
  termsVersion: string | null;
};

/** Které e-maily daná událost spouští (čistá funkce). */
export function emailsFor(
  order: Pick<OrderForEmail, "channel" | "paymentMethodCode" | "paymentStatus" | "externalWooCommerceId"> &
    Partial<Pick<OrderForEmail, "recipientAddress" | "shippingMethodCode" | "shippingKc">>,
  trigger: OrderEmailTrigger,
  alreadySentTemplates: ReadonlySet<string> = new Set()
): OrderEmailTemplate[] {
  // Objednávka importovaná z WooCommerce: jen „Faktura k objednávce“ (PDF
  // z MojeBegina); potvrzení a stavové e-maily poslal zákazníkovi WooCommerce.
  if (order.channel === "import" && order.externalWooCommerceId) {
    return trigger === "invoice_issued" && order.paymentStatus === "paid" ? ["customer_invoice"] : [];
  }
  if (order.channel !== "eshop") return [];
  const card = order.paymentMethodCode === "karta";
  if (trigger === "order_created") {
    return card ? [] : ["customer_confirmation", "internal_new_order"];
  }
  if (trigger === "payment_confirmed") {
    return card && order.paymentStatus === "paid" ? ["customer_confirmation", "internal_new_order"] : [];
  }
  if (trigger === "invoice_issued") {
    return order.paymentStatus === "paid" ? ["customer_invoice"] : [];
  }
  if (trigger === "order_cancelled") return ["customer_cancellation"];
  if (trigger === "replacement_created") return ["customer_replacement"];
  // Slovensko: připravená zaplacená objednávka → pokyny k objednání dopravy.
  if (trigger === "order_ready") {
    const sk = isSlovakSelfTransportOrder({
      recipientAddress: order.recipientAddress ?? null,
      shippingMethodCode: order.shippingMethodCode ?? null,
      shippingKc: order.shippingKc ?? -1,
    });
    return sk && order.paymentStatus === "paid" ? ["customer_sk_transport"] : [];
  }
  // Ručně označeno Zaplaceno. Kartou zaplacená objednávka už potvrzení
  // „je zaplacená“ dostala od webhooku — druhá zpráva by byla navíc.
  if (order.paymentStatus !== "paid") return [];
  if (card && alreadySentTemplates.has("customer_confirmation")) return [];
  return ["customer_payment_received"];
}

export async function loadOrderForEmail(db: Db, orderId: string): Promise<OrderForEmail | null> {
  const [order] = await db
    .select({
      id: orders.id,
      channel: orders.channel,
      orderNumber: orders.orderNumber,
      paymentVs: orders.paymentVs,
      externalWooCommerceId: orders.externalWooCommerceId,
      contactName: orders.contactName,
      contactEmail: orders.contactEmail,
      contactPhone: orders.contactPhone,
      recipientName: orders.recipientName,
      recipientCompany: orders.recipientCompany,
      recipientAddress: orders.recipientAddress,
      recipientPhone: orders.recipientPhone,
      billingName: orders.billingName,
      billingCompany: orders.billingCompany,
      billingIco: orders.billingIco,
      billingDic: orders.billingDic,
      billingStreet: orders.billingStreet,
      billingCity: orders.billingCity,
      billingZip: orders.billingZip,
      billingCountry: orders.billingCountry,
      deliverySameAsBilling: orders.deliverySameAsBilling,
      shippingMethodCode: orders.shippingMethodCode,
      shippingMethodLabel: orders.shippingMethodLabel,
      paymentMethodCode: orders.paymentMethodCode,
      paymentMethodLabel: orders.paymentMethodLabel,
      paymentStatus: orders.paymentStatus,
      orderedAt: orders.orderedAt,
      subtotalKc: orders.subtotalKc,
      discountKc: orders.discountKc,
      shippingKc: orders.shippingKc,
      totalKc: orders.totalKc,
      customerNote: orders.customerNote,
      termsAcceptedAt: orders.termsAcceptedAt,
      // "orders"."id" výslovně: ${orders.id} by se v poddotazu vykreslilo
      // jako holé "id" a porovnalo by se s id záznamu historie
      termsVersion: sql<string | null>`(
        SELECT a.metadata->>'termsVersion' FROM ${orderActivity} a
        WHERE a.order_id = "orders"."id" AND a.kind = 'created'
        ORDER BY a.created_at LIMIT 1)`,
      // % automatické partnerské slevy z uplatněných kódů (metadata.coupons)
      partnerPercent: sql<number | null>`(
        SELECT (c->>'partnerPercent')::int FROM ${orderActivity} a, jsonb_array_elements(COALESCE(a.metadata->'coupons', '[]'::jsonb)) c
        WHERE a.order_id = "orders"."id" AND a.kind = 'created' AND c->>'code' = 'partner' AND c ? 'partnerPercent'
        ORDER BY a.created_at LIMIT 1)`,
    })
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);
  if (!order) return null;
  const items = await db
    .select({
      name: orderItems.name,
      quantity: orderItems.quantity,
      unitPriceKc: orderItems.unitPriceKc,
      lineTotalKc: orderItems.lineTotalKc,
    })
    .from(orderItems)
    .where(eq(orderItems.orderId, orderId))
    .orderBy(asc(orderItems.name));
  // název balení jen množstvím („Kulajda – 3 l“) i u starších objednávek
  return { ...order, items: items.map((item) => ({ ...item, name: displayItemName(item.name) })) };
}

async function sentTemplates(db: Db, orderId: string): Promise<Set<string>> {
  const rows = await db
    .select({ template: sql<string>`${orderActivity.metadata}->>'template'` })
    .from(orderActivity)
    .where(and(eq(orderActivity.orderId, orderId), eq(orderActivity.kind, EMAIL_SENT)));
  return new Set(rows.map((r) => r.template));
}

async function qrImage(spayd: string | null): Promise<InlineImage | null> {
  if (!spayd) return null;
  try {
    const png = await qrPng(spayd);
    return { filename: "qr-platba.png", contentBase64: png.toString("base64"), contentId: QR_CONTENT_ID };
  } catch (error) {
    // Bez QR se e-mail pošle i tak — platební údaje jsou v něm textem.
    console.error("E-shop: QR kód se nepodařilo vytvořit", error);
    return null;
  }
}

/** Přílohy do historie: název a velikost; u obchodních podmínek i znění a otisk PDF. */
function attachmentRecords(attachments: Attachment[], terms: TermsAttachmentRecord | null) {
  return attachments.map((file) =>
    terms && file.filename === terms.filename
      ? terms
      : { kind: "invoice", filename: file.filename, bytes: Buffer.from(file.contentBase64, "base64").length }
  );
}

async function record(db: Db, orderId: string, kind: string, metadata: Record<string, unknown>) {
  await db.insert(orderActivity).values({
    orderId,
    actorType: "system",
    authorUserId: null,
    authorName: ESHOP_ACTOR_NAME,
    kind,
    metadata,
  });
}

export type SendOrderEmailsOptions = {
  config?: EmailConfig | null;
  transport?: EmailTransport;
  bank?: BankConfig;
  /** PDF vystavené faktury — přiloží se k potvrzení o zaplacení */
  invoicePdf?: InvoicePdf | null;
  /** storno: kolik peněz Begina drží (haléře) — rozhoduje o textu e-mailu */
  cancellation?: { heldHal: number };
  /** náhradní objednávka: odkud je platba a kolik jí přišlo (haléře) */
  replacement?: { fromReference: string; receivedHal: number };
  /** Slovensko: hmotnost a jestli musí jet chlazeně (e-mail „objednejte si dopravu“) */
  skTransport?: SkTransportEmailInfo;
  /** jen testy: náhrada tvorby PDF obchodních podmínek */
  termsPdf?: (version: TermsVersion) => Promise<TermsPdf>;
};

/** Potvrzení objednávky z e-shopu nese obchodní podmínky (zákazník s nimi v pokladně souhlasil). */
export function carriesTerms(template: OrderEmailTemplate, order: Pick<OrderForEmail, "channel" | "termsAcceptedAt">): boolean {
  return template === "customer_confirmation" && order.channel === "eshop" && order.termsAcceptedAt !== null;
}

type TermsAttachmentRecord = { kind: "terms"; version: string; filename: string; bytes: number; sha256: string };

/** Ke kterému e-mailu patří PDF faktury (jen zaplacená objednávka). */
function carriesInvoice(template: OrderEmailTemplate, paid: boolean): boolean {
  if (!paid) return false;
  return (
    template === "customer_confirmation" ||
    template === "customer_payment_received" ||
    template === "customer_invoice" ||
    template === "customer_replacement"
  );
}

export async function sendOrderEmails(
  db: Db,
  orderId: string,
  trigger: OrderEmailTrigger,
  baseUrl: string,
  options: SendOrderEmailsOptions = {}
): Promise<OrderEmailOutcome[]> {
  const config = options.config === undefined ? emailConfig() : options.config;
  if (!config) return [];
  const outcomes: OrderEmailOutcome[] = [];
  let planned: OrderEmailTemplate[] = [];
  try {
    const order = await loadOrderForEmail(db, orderId);
    if (!order) return [];
    const transport = options.transport ?? resendTransport(config.apiKey);
    const test = config.testRecipients !== null;

    const sent = await sentTemplates(db, orderId);
    const transfer = transferInfo(order, options.bank ?? bankConfig());
    planned = emailsFor(order, trigger, sent);
    // Lucie 10. 12. 2026: když potvrzení zákazníkovi odešlo se skrytou kopií
    // na info@, samostatné interní „Nová objednávka“ se už neposílá (byla by to
    // táž zpráva podruhé). Bez kopie (např. zákazník bez e-mailu) odejde dál.
    let internalCoveredByBcc = false;
    for (const template of planned) {
      if (sent.has(template)) {
        outcomes.push({ template, status: "duplicate" });
        continue;
      }
      if (template === "internal_new_order" && internalCoveredByBcc) {
        outcomes.push({ template, status: "duplicate" });
        continue;
      }
      const customer = template !== "internal_new_order";
      const intended = customer ? (order.contactEmail ? [order.contactEmail] : []) : config.internalTo;
      if (intended.length === 0) {
        outcomes.push({ template, status: "no-recipient" });
        continue;
      }
      const { to, withheld } = resolveRecipients(intended, config);
      const ctx = { baseUrl, withheld, test };
      let rendered: RenderedEmail;
      let inlineImages: InlineImage[] = [];
      const pdf = carriesInvoice(template, order.paymentStatus === "paid") ? (options.invoicePdf ?? null) : null;
      if (template === "customer_invoice" && !pdf) {
        outcomes.push({ template, status: "failed" });
        continue;
      }
      const attachments: Attachment[] = pdf
        ? [{ filename: pdf.filename, contentBase64: pdf.contentBase64, contentType: "application/pdf" }]
        : [];
      const invoiceNumber = pdf?.invoiceNumber ?? null;
      let termsRecord: TermsAttachmentRecord | null = null;
      let termsFailed = false;
      if (template === "customer_confirmation") {
        const qr = await qrImage(transfer?.spayd ?? null);
        if (qr) inlineImages = [qr];
        let terms: CustomerEmailContext["terms"] = null;
        if (carriesTerms(template, order)) {
          const version = termsVersionForOrder(order.termsVersion);
          try {
            const file = await (options.termsPdf ?? defaultTermsPdf)(version);
            attachments.push({ filename: file.filename, contentBase64: file.contentBase64, contentType: "application/pdf" });
            termsRecord = { kind: "terms", version: version.id, filename: file.filename, bytes: file.bytes.length, sha256: file.sha256 };
          } catch (error) {
            // Potvrzení odejde i bez přílohy (s odkazem ke stažení) — objednávku to nezastaví.
            console.error("E-shop: PDF obchodních podmínek se nepodařilo vytvořit", orderId, version.id, error);
            termsFailed = true;
          }
          terms = {
            effectiveLabel: version.effectiveLabel,
            withWithdrawalForm: version.withWithdrawalForm,
            path: termsPdfPath(version),
            attached: termsRecord !== null,
          };
        }
        // Nový zákazník e-shopu (první objednávka na tento e-mail), který si v pokladně
        // neodmítl obchodní sdělení, dostane v potvrzení i představení partnerského programu.
        const partnerIntro = order.channel === "eshop" && order.contactEmail ? await isNewEshopCustomer(db, orderId, order.contactEmail) : false;
        rendered = customerOrderEmail(order, { ...ctx, transfer, qrContentId: qr ? qr.contentId : null, invoiceNumber, terms, partnerIntro });
      } else if (template === "customer_replacement") {
        // Platební údaje a QR jen na doplatek (zbytek po převedené platbě).
        const receivedHal = options.replacement?.receivedHal ?? 0;
        const remainingHal = order.totalKc * 100 - receivedHal;
        const remaining = remainingHal > 0 ? transferInfo(order, options.bank ?? bankConfig(), remainingHal / 100) : null;
        const qr = await qrImage(remaining?.spayd ?? null);
        if (qr) inlineImages = [qr];
        rendered = customerReplacementEmail(order, {
          ...ctx,
          fromReference: options.replacement?.fromReference ?? "",
          receivedHal,
          transfer: remaining,
          qrContentId: qr ? qr.contentId : null,
          invoiceNumber,
        });
      } else if (template === "customer_sk_transport") {
        rendered = customerSkTransportEmail(order, { ...ctx, skTransport: options.skTransport ?? { grams: null } });
      } else if (template === "customer_cancellation") {
        rendered = customerCancellationEmail(order, { ...ctx, heldHal: options.cancellation?.heldHal ?? 0 });
      } else if (template === "customer_payment_received" || template === "customer_invoice") {
        rendered = customerPaymentReceivedEmail(order, { ...ctx, invoiceNumber, late: template === "customer_invoice" });
      } else {
        rendered = internalOrderEmail(order, { ...ctx, transfer });
      }
      // Interní upozornění: odpověď jde rovnou zákazníkovi — v testovacím
      // režimu jen když je zákazník na seznamu (odpověď na [TEST] e-mail
      // nesmí odejít na adresu z testovací objednávky).
      const customerReply = order.contactEmail ? resolveRecipients([order.contactEmail], config) : null;
      // e-mail s fakturou v příloze odchází z info@begina.cz (invoiceEmailSender)
      const sender = customer && pdf ? invoiceEmailSender(config) : { from: config.from, replyTo: config.replyTo };
      const replyTo = customer
        ? sender.replyTo
        : customerReply && customerReply.withheld.length === 0
          ? customerReply.to[0]
          : config.replyTo;

      // každý e-mail zákazníkovi: skrytá kopie Begině (info@begina.cz)
      const bcc = customer ? invoiceCopyRecipients(config, to) : [];
      const result = await transport(
        { from: sender.from, to, ...(bcc.length ? { bcc } : {}), replyTo, ...rendered, inlineImages, attachments },
        `eshop-${template}-${orderId}`
      );
      if (result.ok) {
        if (template === "customer_confirmation" && config.internalTo.every((addr) => bcc.map((b) => b.toLowerCase()).includes(addr.toLowerCase()))) {
          internalCoveredByBcc = bcc.length > 0;
        }
        await record(db, orderId, EMAIL_SENT, {
          template,
          provider: "resend",
          messageId: result.id,
          to,
          ...(bcc.length ? { bcc } : {}),
          ...(inlineImages.length ? { qr: true } : {}),
          ...(invoiceNumber ? { invoice: invoiceNumber } : {}),
          ...(attachments.length ? { attachments: attachmentRecords(attachments, termsRecord) } : {}),
          ...(termsFailed ? { termsAttachment: "failed" } : {}),
          ...(test ? { test: true, withheld } : {}),
        });
        if (invoiceNumber) {
          await db.execute(sql`
            UPDATE invoices SET pdf_sent_at = now(), updated_at = now()
            WHERE order_id = ${orderId} AND document_type = 'invoice' AND doc_state = 'issued' AND pdf_sent_at IS NULL`);
          // vlastní faktura: odeslanou už nejde smazat, jen stornovat
          await db
            .execute(sql`UPDATE own_invoice_documents SET sent_at = now() WHERE order_id = ${orderId} AND number = ${invoiceNumber} AND sent_at IS NULL`)
            .catch(() => undefined);
          // „Faktura poslána“ u objednávky (ne v testovacím režimu — tam e-mail
          // reálnému zákazníkovi neodešel)
          if (!test) await recordInvoiceEmailed(db, [orderId], to, { userId: null, name: "MojeBegina (automaticky)" });
        }
        outcomes.push({ template, status: "sent" });
      } else {
        console.error("E-shop: e-mail se nepodařilo odeslat", orderId, template, result.error);
        await record(db, orderId, EMAIL_FAILED, { template, provider: "resend", to, error: result.error.slice(0, 300) });
        outcomes.push({ template, status: "failed" });
      }
    }
  } catch (error) {
    // Ani chyba při čtení/zápisu historie nesmí shodit objednávku nebo webhook.
    console.error("E-shop: e-maily k objednávce selhaly", orderId, trigger, error);
    for (const template of planned) {
      if (!outcomes.some((o) => o.template === template)) outcomes.push({ template, status: "failed" });
    }
  }
  return outcomes;
}
