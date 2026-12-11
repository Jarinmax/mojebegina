import "server-only";
// Prodej na místě (Lucie 7. 12. 2026): Jarin na ochutnávce prodá beginy (3 l)
// a sirupy 500 ml. Zadá IČO, zboží a platbu → faktura v řadě MojeBegina:
//  • hotově = uhrazená, pošle se zákazníkovi e-mailem (kopie info@)
//  • kartou (SumUp) = uhrazená stejně jako hotově (Lucie 8. 12. 2026)
//  • QR = převodem se splatností 3 pracovní dny, na displeji QR Platba
// Ceny vždy ze serveru (e-shop), nikdy z prohlížeče. Jen Jaroslav a Lucie.
import { randomUUID } from "node:crypto";
import QRCode from "qrcode";
import { put } from "@vercel/blob";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { getAuthContext } from "@/lib/data/authContext";
import { isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { aresAddressLine, lookupAres } from "@/lib/eshop/ares";
import { spaydString } from "@/lib/eshop/bankTransfer";
import { emailConfig, invoiceCopyRecipients, invoiceEmailSender, resolveRecipients } from "@/lib/eshop/email/config";
import { buildInfoMail } from "@/lib/eshop/email/infoMail";
import { resendTransport } from "@/lib/eshop/email/resend";
import { addWorkdaysDay, INVOICE_DUE_WORKDAYS, type B2bInvoiceInput } from "@/lib/eshop/invoicing/b2bInvoiceValidation";
import { issueOwnB2bInvoice, ownInvoicePdfPath, prepareOwnB2bInvoice } from "@/lib/eshop/invoicing/ownB2b";
import { ownDocumentPdf } from "@/lib/eshop/invoicing/ownIssue";
import { ownSupplier } from "@/lib/eshop/invoicing/ownInvoice";
import { manualStockStatements } from "@/lib/eshop/variantStock";
import { allocateOrderBatches } from "@/lib/vyroba/batchAllocation";
import { consumeOrderPackaging } from "@/lib/sklad/packagingConsumption";
import { saleGroupOf, type SaleProduct } from "./saleShared";
import { evidujTrzbu, type EetSaleStatus } from "@/lib/eet/send";

const pragueDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Prague", year: "numeric", month: "2-digit", day: "2-digit" });

export async function requireSeller() {
  const ctx = await getAuthContext();
  if (!ctx || !isInvoiceIssuer(ctx)) throw new Error("Prodej na místě smí zadávat jen Jaroslav a Lucie.");
  return ctx;
}

/** Beginy 3 l a sáčky 500 ml z e-shopu (aktivní varianty), cena = e-shop. */
export async function listSaleProducts(): Promise<SaleProduct[]> {
  const rows = (await db.execute(sql`
    SELECT v.sku, p.name, v.volume_ml, v.price_b2c_kc, c.slug AS category
    FROM product_variants v JOIN products p ON p.id = v.product_id LEFT JOIN product_categories c ON c.id = p.category_id
    WHERE v.is_active AND v.volume_ml IN (3000, 500) AND v.price_b2c_kc > 0 AND p.name NOT ILIKE 'Ochutnávkový set%'
    ORDER BY v.volume_ml DESC, p.name`)).rows as { sku: string; name: string; volume_ml: number; price_b2c_kc: number; category: string | null }[];
  return rows.map((r) => ({
    sku: r.sku,
    name: `${r.name} ${r.volume_ml === 3000 ? "3 l" : "500 ml"}`,
    unitPriceKc: Number(r.price_b2c_kc),
    group: saleGroupOf(r.category, r.volume_ml),
  }));
}

export type SaleCompany = { ico: string; name: string; address: string; known: boolean; email: string | null };

export async function lookupSaleCompany(rawIco: string): Promise<{ ok: true; company: SaleCompany } | { ok: false; error: string }> {
  await requireSeller();
  const ico = String(rawIco ?? "").replace(/\s/g, "");
  if (!/^\d{8}$/.test(ico)) return { ok: false, error: "IČO má 8 číslic." };
  const org = (await db.execute(sql`
    SELECT o.id, COALESCE(NULLIF(btrim(o.billing_name), ''), o.name) AS name, o.registered_address,
      (SELECT contact_email FROM orders WHERE buyer_organization_id = o.id AND contact_email IS NOT NULL ORDER BY ordered_at DESC LIMIT 1) AS email
    FROM organizations o WHERE o.ico = ${ico} LIMIT 1`)).rows[0] as { id: string; name: string; registered_address: string | null; email: string | null } | undefined;
  if (org) return { ok: true, company: { ico, name: org.name, address: org.registered_address ?? "", known: true, email: org.email } };
  const ares = await lookupAres(ico);
  if (!ares.ok) return { ok: false, error: ares.reason === "not_found" ? "IČO v ARES neexistuje." : "ARES teď neodpovídá – zkuste to za chvíli." };
  return { ok: true, company: { ico, name: ares.company.name, address: aresAddressLine(ares.company), known: false, email: null } };
}

async function ensureOrganization(ico: string, email: string | null, userId: string): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const found = (await db.execute(sql`SELECT id, registered_address FROM organizations WHERE ico = ${ico} LIMIT 1`)).rows[0] as { id: string; registered_address: string | null } | undefined;
  if (found) return { ok: true, id: found.id };
  const ares = await lookupAres(ico);
  if (!ares.ok) return { ok: false, error: "Firmu se nepodařilo načíst z ARES – nic se nevystavilo." };
  const id = randomUUID();
  await db.execute(sql`
    INSERT INTO organizations (id, ico, name, registered_address, dic, status, owner_user_id)
    VALUES (${id}, ${ico}, ${ares.company.name}, ${aresAddressLine(ares.company)}, ${ares.company.dic}, 'Zákazník Begina', ${userId})
    ON CONFLICT (ico) DO NOTHING`);
  const row = (await db.execute(sql`SELECT id FROM organizations WHERE ico = ${ico} LIMIT 1`)).rows[0] as { id: string } | undefined;
  void email;
  return row ? { ok: true, id: row.id } : { ok: false, error: "Kartu zákazníka se nepodařilo založit." };
}

export type SalePayment = "cash" | "card" | "qr";
export type SaleStock = { recorded: boolean; withoutBatch: Array<{ name: string; quantity: number }> };
export type SaleResult = { invoiceNumber: string; totalKc: number; paid: boolean; qrDataUrl: string | null; pdfUrl: string; emailedTo: string | null; stock: SaleStock; eet: EetSaleStatus | null };

/**
 * Sklad (Lucie 7. 12. 2026): prodej na místě = doručená ruční objednávka
 * propojená s fakturou. Stejná cesta jako expedice: šarže (FEFO), obaly a
 * hlídané kusy se odepíšou samy. Faktura už je vystavená — chyba skladu ji
 * nikdy neshodí, jen se vrátí recorded=false (Jarin to uvidí na displeji).
 */
async function recordSaleOrder(input: {
  organizationId: string;
  email: string | null;
  lines: Array<{ sku: string; name: string; quantity: number; unitPriceKc: number; totalKc: number }>;
  totalKc: number;
  payment: SalePayment;
  invoiceNumber: string;
  documentId: string;
  actor: { userId: string; name: string };
}): Promise<SaleStock> {
  try {
    const orderId = randomUUID();
    const skus = input.lines.map((l) => l.sku);
    const variants = (await db.execute(sql`SELECT id, sku FROM product_variants WHERE sku = ANY(${`{${skus.map((x) => `"${x.replace(/"/g, "")}"`).join(",")}}`}::text[])`)).rows as { id: string; sku: string }[];
    const variantOf = new Map(variants.map((v) => [v.sku, v.id]));
    const paid = input.payment !== "qr";
    const label = input.payment === "cash" ? "Hotově při převzetí" : input.payment === "card" ? "Kartou (SumUp) při převzetí" : "Převodem (QR na místě)";
    await db.batch([
      db.execute(sql`
        INSERT INTO orders (id, channel, buyer_organization_id, contact_email, entered_by_user_id, subtotal_kc, shipping_kc, total_kc,
                            payment_status, fulfillment_status, note, payment_method_code, payment_method_label, ordered_at, paid_at,
                            shipped_at, shipped_by_user_id, shipped_by_name)
        VALUES (${orderId}::uuid, 'manual', ${input.organizationId}::uuid, ${input.email}, ${input.actor.userId}, ${input.totalKc}, 0, ${input.totalKc},
                ${paid ? "paid" : "invoiced"}, 'delivered', ${`Prodej na místě – faktura ${input.invoiceNumber}`}, ${input.payment}, ${label}, now(),
                ${paid ? sql`now()` : sql`NULL`}, now(), ${input.actor.userId}, ${input.actor.name})`),
      ...input.lines.map((l) =>
        db.execute(sql`
          INSERT INTO order_items (order_id, name, quantity, unit_price_kc, line_total_kc, product_variant_id, sku_snapshot)
          VALUES (${orderId}::uuid, ${l.name}, ${l.quantity}, ${l.unitPriceKc}, ${l.totalKc}, ${variantOf.get(l.sku) ?? null}::uuid, ${l.sku})`)
      ),
      db.execute(sql`
        INSERT INTO order_activity (order_id, actor_type, author_user_id, author_name, kind, metadata)
        VALUES (${orderId}::uuid, 'user', ${input.actor.userId}, ${input.actor.name}, 'created',
                ${JSON.stringify({ source: "prodej-na-miste", sourceLabel: "Prodej na místě", externalInvoiceNumber: input.invoiceNumber, payment: input.payment })}::jsonb)`),
      ...manualStockStatements(orderId, input.lines.map((l) => ({ variantId: variantOf.get(l.sku) ?? null, quantity: l.quantity }))).map((q) => db.execute(q)),
      db.execute(sql`UPDATE own_invoice_documents SET order_id = ${orderId}::uuid WHERE id = ${input.documentId}::uuid AND order_id IS NULL`),
    ]);
    let withoutBatch: SaleStock["withoutBatch"] = [];
    try {
      const outcome = await allocateOrderBatches(orderId);
      if ("missing" in outcome) withoutBatch = outcome.missing;
    } catch (error) {
      console.error("Prodej na místě: šarže se nepřiřadily", error instanceof Error ? error.message.slice(0, 200) : error);
    }
    try {
      await consumeOrderPackaging(orderId, db);
    } catch (error) {
      console.error("Prodej na místě: obaly se neodepsaly", error instanceof Error ? error.message.slice(0, 200) : error);
    }
    return { recorded: true, withoutBatch };
  } catch (error) {
    console.error("Prodej na místě: zápis do skladu selhal", error instanceof Error ? error.message.slice(0, 300) : error);
    return { recorded: false, withoutBatch: [] };
  }
}

export async function issueSale(input: {
  ico: string;
  email: string;
  items: { sku: string; qty: number }[];
  payment: SalePayment;
  cardPhoto: { bytes: Uint8Array; mimeType: string } | null;
}): Promise<{ ok: true; result: SaleResult } | { ok: false; error: string }> {
  const ctx = await requireSeller();
  const ico = input.ico.replace(/\s/g, "");
  const email = input.email.trim().toLowerCase();
  if (email && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) return { ok: false, error: "E-mail není platný." };
  const catalog = new Map((await listSaleProducts()).map((p) => [p.sku, p]));
  const items = input.items
    .filter((i) => Number.isInteger(i.qty) && i.qty > 0 && i.qty <= 200)
    .map((i) => {
      const p = catalog.get(i.sku);
      return p ? { sku: p.sku, name: p.name, quantity: i.qty, unit: "ks", unitPriceKc: p.unitPriceKc, totalKc: p.unitPriceKc * i.qty } : null;
    });
  if (!items.length || items.some((i) => !i)) return { ok: false, error: "Vyberte zboží z nabídky." };
  const lines = items as NonNullable<(typeof items)[number]>[];
  const org = await ensureOrganization(ico, email || null, ctx.userId);
  if (!org.ok) return org;

  const today = pragueDay.format(new Date());
  const cash = input.payment !== "qr"; // hotově i kartou = uhrazeno na místě
  const value: B2bInvoiceInput = {
    ico,
    items: lines.map(({ name, quantity, unit, unitPriceKc, totalKc }) => ({ name, quantity, unit, unitPriceKc, totalKc })),
    totalKc: lines.reduce((s, l) => s + l.totalKc, 0),
    paymentMethod: input.payment === "card" ? "card" : cash ? "cash" : "bank_transfer",
    paid: cash,
    issueDate: today,
    dueDate: cash ? today : addWorkdaysDay(today, INVOICE_DUE_WORKDAYS),
    note: input.payment === "card" ? "Uhrazeno kartou při převzetí zboží – neplaťte." : cash ? "Uhrazeno v hotovosti při převzetí zboží – neplaťte." : null,
    orderNumber: null,
    description: "Prodej na místě",
  };
  const preview = await prepareOwnB2bInvoice(db, value);
  if (preview.blocking.length) return { ok: false, error: preview.blocking.join(" ") };
  const issued = await issueOwnB2bInvoice(db, value, {
    expectedFingerprint: preview.fingerprint,
    confirmNotDuplicate: true, // Jarin potvrdil rekapitulaci na displeji
    actor: { userId: ctx.userId, name: ctx.name ?? ctx.email },
    via: { source: "prodej-na-miste" },
  });
  if (!issued.ok) return { ok: false, error: issued.error };

  // EET 2.0 (Lucie 11. 12. 2026): hotově, kartou i „QR teď“ (zákazník skenuje na místě) = kontaktní
  // platba = evidovaná tržba (zákon 180/2026 Sb., vlákno Legislativa 8. 12.).
  // Odešle se hned; když EET neodpoví nebo chybí certifikát, zkusí to cron /api/cron/eet znovu.
  // Faktura se vystaví vždy – prodej se kvůli EET nikdy nezastaví.
  const eet = await evidujTrzbu({ source: "prodej", sourceId: issued.invoiceNumber, poradCis: issued.invoiceNumber, datTrzby: new Date(), celkTrzbaHal: Math.round(issued.totalKc * 100) });

  const stock = await recordSaleOrder({
    organizationId: org.id,
    email: email || null,
    lines,
    totalKc: value.totalKc,
    payment: input.payment,
    invoiceNumber: issued.invoiceNumber,
    documentId: issued.documentId,
    actor: { userId: ctx.userId, name: ctx.name ?? ctx.email },
  });

  // QR Platba pro zákazníka na displeji (jen převodem)
  let qrDataUrl: string | null = null;
  const iban = ownSupplier().iban;
  if (!cash && iban && Number.isInteger(value.totalKc)) {
    qrDataUrl = await QRCode.toDataURL(spaydString({ iban, amountKc: value.totalKc, variableSymbol: issued.invoiceNumber, message: `Faktura ${issued.invoiceNumber}`, paymentDate: new Date(`${today}T12:00:00Z`) }), { margin: 1, width: 600, errorCorrectionLevel: "M" });
  }

  // Vizitka – soukromý Blob, odkaz do historie zákazníka
  if (input.cardPhoto) {
    try {
      const key = `prodej/vizitky/${randomUUID()}.${input.cardPhoto.mimeType === "image/png" ? "png" : "jpg"}`;
      await put(key, Buffer.from(input.cardPhoto.bytes), { access: "private", contentType: input.cardPhoto.mimeType, addRandomSuffix: false });
      await db.execute(sql`INSERT INTO organization_activity (organization_id, author_user_id, author_name, kind, metadata)
        VALUES (${org.id}, ${ctx.userId}, ${ctx.name ?? ctx.email}, 'note', ${JSON.stringify({ text: `Vizitka z prodeje na místě (faktura ${issued.invoiceNumber})`, blob: key })}::jsonb)`);
    } catch (error) {
      console.error("Prodej na místě: vizitku se nepodařilo uložit", error);
    }
  }

  // E-mail s fakturou zákazníkovi (kopie info@)
  let emailedTo: string | null = null;
  const config = emailConfig();
  if (email && config) {
    const pdf = await ownDocumentPdf(db, issued.documentId).catch(() => null);
    if (pdf) {
      const sender = invoiceEmailSender(config);
      const resolved = resolveRecipients([email], config);
      const bcc = invoiceCopyRecipients(config, resolved.to);
      const body = cash
        ? `Dobrý den,\n\nděkujeme za nákup. V příloze posíláme fakturu **${issued.invoiceNumber}** na **${issued.totalKc.toLocaleString("cs-CZ")} Kč**.\n\n- Faktura je uhrazená ${input.payment === "card" ? "kartou" : "v hotovosti"} – nic dalšího neplaťte.\n\nTěšíme se na další spolupráci.`
        : `Dobrý den,\n\nděkujeme za nákup. V příloze posíláme fakturu **${issued.invoiceNumber}** na **${issued.totalKc.toLocaleString("cs-CZ")} Kč**.\n\n- Platba převodem, na faktuře je QR kód.\n- Pokud jste už zaplatili přes QR na místě, nic dalšího neplaťte.`;
      const mail = buildInfoMail(body, "jaroslav");
      const sent = await resendTransport(config.apiKey)(
        { from: sender.from, to: resolved.to, ...(bcc.length ? { bcc } : {}), replyTo: sender.replyTo, subject: `Begina – faktura ${issued.invoiceNumber}`, ...mail, attachments: [{ filename: pdf.filename, contentBase64: pdf.contentBase64, contentType: "application/pdf" }] },
        `prodej-${issued.invoiceNumber}`
      );
      if (sent.ok) {
        emailedTo = email;
        await db.execute(sql`UPDATE own_invoice_documents SET pdf_sent_at = now() WHERE id = ${issued.documentId} AND pdf_sent_at IS NULL`).catch(() => undefined);
      }
    }
  }
  return { ok: true, result: { invoiceNumber: issued.invoiceNumber, totalKc: issued.totalKc, paid: issued.paid, qrDataUrl, pdfUrl: ownInvoicePdfPath(issued.invoiceNumber), emailedTo, stock, eet } };
}
