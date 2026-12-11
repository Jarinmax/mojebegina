// Datový model Fáze 2 (viz Security Phase 2 — návrh architektury).
// Zatím NEPOUŽITO — žádná stránka ani komponenta tento soubor neimportuje.
// Uživatelé/relace/session spravuje Neon Auth ve vlastních tabulkách mimo
// toto schéma; `userId` sloupce níže jsou text (odpovídá typu ID, které
// Better Auth/Neon Auth používá) bez DB-level cizího klíče, protože tabulku
// uživatelů nespravujeme my.

import { sql } from "drizzle-orm";
import {
  pgTable,
  smallint,
  uuid,
  text,
  integer,
  primaryKey,
  boolean,
  timestamp,
  date,
  uniqueIndex,
  index,
  bigint,
  jsonb,
  numeric,
  check,
  unique,
  pgView,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

// Platformní role — odděleno od organizationMemberships.role (to je role
// UVNITŘ jedné organizace: owner/member). Tohle je role NAPŘÍČ celou
// appkou. Schváleno v Security Phase 2.2:
//   CUSTOMER  — zákazník, vidí jen svoje organizace (přes membership)
//   EMPLOYEE  — interní pracovník, zatím bez zvláštních oprávnění nad
//               rámec CUSTOMER (přesný rozsah "omezených oprávnění" se
//               teprve navrhne — do té doby bezpečný default = jako CUSTOMER)
//   EXECUTIVE — vedení Beginy, READ napříč všemi organizacemi, ne WRITE
//   ADMIN     — nejvyšší role, plný přístup (read i write) napříč vším
// Uživatel bez řádku v téhle tabulce se považuje za CUSTOMER (bezpečný
// default — nikdy neeskalovat mlčky).
//
// Security Phase 9 — jeden userId může mít VÍC řádků (víc rolí najednou,
// např. Jiří Střelec = CUSTOMER + EXECUTIVE na jednom Neon Auth účtu).
// Vlastní surrogate `id` PK + unique(userId, systemRole) místo PK přímo na
// userId — stejný vzor jako organizationMemberships (id + unique index),
// ne composite primary key. Nedestruktivní migrace: každý dosavadní
// uživatel má přesně jeden řádek, ten zůstává beze změny, jen přestává být
// sám o sobě primárním klíčem.
export const userRoles = pgTable(
  "user_roles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull(),
    systemRole: text("system_role").notNull(), // "CUSTOMER" | "EMPLOYEE" | "EXECUTIVE" | "ADMIN"
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("user_roles_user_id_system_role_idx").on(table.userId, table.systemRole)]
);

// Security Phase 16 (Obchod/CRM 1.0) — `ownerUserId`/`acquiredByUserId`
// jsou dvě NEZÁVISLÉ informace, schválené explicitně jako oddělené pole:
//   ownerUserId       — kdo zákazníka TEĎ obchodně spravuje (měnitelné)
//   acquiredByUserId  — kdo ho PŮVODNĚ získal (nastaví se jednou, historie
//                       pro budoucí provizní systém, nikdy se nedomýšlí)
// Stejný pár polí je na `leads` níže — při konverzi leadu na organizaci se
// kopírují 1:1, jinak se nikdy netýkají jedno druhého. Obě nullable — dnešní
// zákazníci (założeni mimo CRM) je mají prázdné, dokud je někdo ručně
// nepřiřadí.
export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey().defaultRandom(),
  ico: text("ico").notNull().unique(),
  name: text("name").notNull(),
  registeredAddress: text("registered_address").notNull(),
  status: text("status"),
  ownerUserId: text("owner_user_id"),
  acquiredByUserId: text("acquired_by_user_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  // DIČ firmy (faktura; migrace 0022). NULL = neuvedeno / neplátce.
  dic: text("dic"),
  // Fakturační jméno (migrace 0056): když zákazník (karta = name, např. „Marek
  // Baroš“) fakturuje na jiné jméno/IČO (např. „Lenka Kermes“). NULL = faktura
  // na name. Na fakturu jde COALESCE(billing_name, name) — viz organizationBillingName.
  billingName: text("billing_name"),
  // Doručovací adresa (migrace 0063, Lucie 23. 11. 2026): kam se vozí, když se
  // liší od sídla (sídlo zůstává na faktuře). Nové objednávky ji převezmou.
  deliveryAddress: text("delivery_address"),
  // Lucie 26. 11. 2026: stálý zákazník — nezaplacená objednávka (hotově / na fakturu) smí do výroby
  payLaterAllowed: boolean("pay_later_allowed").notNull().default(false),
}, (table) => [
  check("organizations_dic_format", sql`${table.dic} IS NULL OR ${table.dic} ~ '^[A-Z]{2}[0-9A-Z]{2,13}$'`),
]);

// Řeší "1 login ≠ 1 zákazník": jeden User (spravovaný Neon Auth) může mít
// členství u víc organizací, jedna organizace může mít víc uživatelů.
export const organizationMemberships = pgTable(
  "organization_memberships",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id),
    role: text("role").notNull(), // "owner" | "member"
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("org_membership_user_org_idx").on(table.userId, table.organizationId)]
);

export const locations = pgTable("locations", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id),
  label: text("label").notNull(),
  street: text("street").notNull(),
  city: text("city").notNull(),
  zip: text("zip").notNull(),
  contactName: text("contact_name"),
  contactPhone: text("contact_phone"),
  isDefaultDelivery: boolean("is_default_delivery").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Plátce (buyerOrganizationId) a příjemce (recipient* snapshot) jsou
// úmyslně oddělené — viz Security Phase 2, sekce 3 ("plátce vs. příjemce").
//
// Security Phase 15 (Objednávky 1.0) — `status` přejmenován na
// `payment_status` a přibyl nezávislý `fulfillment_status` (viz zadání:
// "Payment status a fulfillment status jsou nezávislé veličiny" — jedna
// objednávka může být doručená, ale nezaplacená, nebo zaplacená předem
// a ještě nepřipravená). "Po splatnosti" se úmyslně neukládá jako vlastní
// hodnota — počítá se za běhu z `payment_status = 'invoiced'` a faktury
// `due_at` v minulosti (stejný princip jako počítaná pole v companyNodes).
//
// Tři nezávislé role kolem "kdo objednal", schválené explicitně:
//   buyerOrganizationId — zákaznická organizace (kdo platí)
//   contactName/Phone/Email — člověk, který objednávku REÁLNĚ zadal
//     (telefon/e-mail/budoucí WooCommerce billing) — čistý snapshot,
//     nevyžaduje Neon Auth účet, stejný princip jako orderItems.name
//   enteredByUserId — interní MojeBegina uživatel, který objednávku
//     zapsal do systému (vždy skutečný Neon Auth účet u ručního zadání,
//     NULL u automatického importu)
//   placedByUserId — VYHRAZENO pro budoucnost: přihlášený zákaznický
//     účet, pokud/až vznikne objednávka přímo přes zákaznické
//     samoobslužné rozhraní. Dnes vždy NULL, nezaměňovat s contactName.
export const orders = pgTable("orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  // ESHOP 1.0, krok 7 (migrace 0019): NULL = soukromý zákazník z e-shopu
  // (bez IČO — žádné falešné organizace). Ruční objednávka organizaci mít
  // musí dál a objednávka bez organizace musí mít e-mail (CHECKy níže).
  buyerOrganizationId: uuid("buyer_organization_id").references(() => organizations.id),
  // Jardova karta (audit 15. 11. 2026): objednávka soukromé osoby (bez IČO,
  // tedy bez organizace) přiřazená ke kontaktu, ze kterého vzešla. Firmy se
  // ke kontaktu váží přes leads.converted_organization_id; tohle je obdoba
  // pro objednávky bez organizace. NULL = bez vazby na kontakt.
  sourceLeadId: uuid("source_lead_id").references((): AnyPgColumn => leads.id),
  placedByUserId: text("placed_by_user_id"),
  contactName: text("contact_name"),
  contactPhone: text("contact_phone"),
  contactEmail: text("contact_email"),
  enteredByUserId: text("entered_by_user_id"),
  recipientLocationId: uuid("recipient_location_id").references(() => locations.id),
  recipientName: text("recipient_name"),
  recipientAddress: text("recipient_address"),
  recipientPhone: text("recipient_phone"),
  subtotalKc: integer("subtotal_kc").notNull(),
  shippingKc: integer("shipping_kc").notNull().default(0),
  totalKc: integer("total_kc").notNull(),
  // "unpaid" | "invoiced" | "paid" — viz komentář výše (Security Phase 15)
  paymentStatus: text("payment_status").notNull(),
  // "new" | "confirmed" | "preparing" | "ready" | "out_for_delivery" |
  // "delivered" | "cancelled" — nezávislé na paymentStatus
  fulfillmentStatus: text("fulfillment_status").notNull().default("new"),
  plannedDeliveryAt: timestamp("planned_delivery_at", { withTimezone: true }),
  responsibleUserId: text("responsible_user_id"),
  note: text("note"),
  externalWooCommerceId: text("external_woocommerce_id"),
  orderedAt: timestamp("ordered_at", { withTimezone: true }).notNull().defaultNow(),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  // ESHOP 1.0, krok 4 (migrace 0016). Defaulty zachovávají chování
  // createOrder: ruční objednávka = channel "manual", sleva 0.
  channel: text("channel").notNull().default("manual"), // "manual" | "eshop" | "import"
  customerNote: text("customer_note"), // od zákazníka; `note` výše je interní
  shippingMethodCode: text("shipping_method_code"),
  shippingMethodLabel: text("shipping_method_label"), // snapshot názvu
  paymentMethodCode: text("payment_method_code"),
  paymentMethodLabel: text("payment_method_label"), // snapshot názvu
  // Sleva na zboží. Partnerský obrat = subtotal − discount (bez dopravy).
  discountKc: integer("discount_kc").notNull().default(0),
  ageConfirmedAt: timestamp("age_confirmed_at", { withTimezone: true }), // doklad potvrzení 18+
  termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true }), // souhlas s OP
  // ESHOP 1.0, krok 6a (migrace 0018) — číslo objednávky, které vidí
  // zákazník. ZATÍM SE NEČÍSLUJE: sloupec je bez řady (NULL u všech
  // objednávek). Řada `order_number_seq` navazující na WooCommerce (MAX + 1)
  // se zapne až v den přepnutí pokladny (krok 6b). Není to číslo faktury.
  orderNumber: bigint("order_number", { mode: "number" }),
  // ESHOP 1.0, platby a fakturace (docs/eshop-payments, krok A+B) — platební
  // identifikátor (VS) e-shopové objednávky: 8 číslic začínajících 7 z řady
  // `payment_vs_seq` (přiděluje pokladna při uložení, PAYMENT_VS_SQL
  // v lib/eshop/orderWrite.ts). Neměnný (trigger orders_payment_vs_immutable);
  // zákazník s ním platí, faktura ho nese. Není to číslo objednávky ani faktury.
  paymentVs: text("payment_vs"),
  // MCP objednávky 1.0 (plánování rozvozů, migrace 0029) — AKTUÁLNÍ přepravce
  // a tracking (ne historie — ta je v order_activity.metadata u každého
  // fulfillment_status_changed). Vyplní se při přechodu na handed_to_carrier,
  // volitelně i out_for_delivery; u ostatních stavů zůstávají beze změny
  // (handedToCarrier→delivered si je typicky ponechá).
  carrier: text("carrier"),
  trackingNumber: text("tracking_number"),
  // Fakturační a doručovací údaje z pokladny (migrace 0034, zadání Lucie
  // 8. 11. 2026). Fakturační = komu vystavit fakturu (osoba, nebo firma
  // s IČO/DIČ), vždy úplná adresa. Doručovací = recipient_* výše
  // (+ recipient_company); delivery_same_as_billing říká, zda zákazník
  // nechal doručit na fakturační údaje. Starší objednávky mají NULL —
  // tehdy se pokladna na fakturační údaje neptala (nic se nedoplňuje).
  billingName: text("billing_name"),
  billingCompany: text("billing_company"),
  billingIco: text("billing_ico"),
  billingDic: text("billing_dic"),
  billingStreet: text("billing_street"),
  billingCity: text("billing_city"),
  billingZip: text("billing_zip"),
  billingCountry: text("billing_country"),
  recipientCompany: text("recipient_company"),
  deliverySameAsBilling: boolean("delivery_same_as_billing"),
  // Odesláno / Faktura poslána (migrace 0053, Lucie 18. 11. 2026) — ruční
  // zaškrtnutí nezávislé na fulfillment_status; vrátit zpět = NULL.
  // Číslo zásilky se ukládá do tracking_number výše. invoice_sent_method:
  // "email" (odešla z MojeBegina, zaškrtne se samo) | "manual" (ručně).
  shippedAt: timestamp("shipped_at", { withTimezone: true }),
  shippedByUserId: text("shipped_by_user_id"),
  shippedByName: text("shipped_by_name"),
  invoiceSentAt: timestamp("invoice_sent_at", { withTimezone: true }),
  invoiceSentByUserId: text("invoice_sent_by_user_id"),
  invoiceSentByName: text("invoice_sent_by_name"),
  invoiceSentTo: text("invoice_sent_to"),
  invoiceSentMethod: text("invoice_sent_method"),
}, (table) => [
  index("orders_source_lead_idx").on(table.sourceLeadId),
  uniqueIndex("orders_order_number_key").on(table.orderNumber),
  // jedna objednávka z WooCommerce = nejvýš jeden záznam (migrace 0022)
  uniqueIndex("orders_external_woocommerce_id_key").on(table.externalWooCommerceId),
  unique("orders_payment_vs_key").on(table.paymentVs),
  check("orders_payment_vs_format", sql`${table.paymentVs} IS NULL OR ${table.paymentVs} ~ '^7[0-9]{7}$'`),
  check("orders_eshop_requires_vs", sql`${table.channel} <> 'eshop' OR ${table.paymentVs} IS NOT NULL`),
  check("orders_channel_check", sql`${table.channel} IN ('manual', 'eshop', 'import')`),
  check("orders_discount_nonnegative", sql`${table.discountKc} >= 0`),
  check("orders_billing_ico_format", sql`${table.billingIco} IS NULL OR ${table.billingIco} ~ '^[0-9]{8}$'`),
  // firma na faktuře = vždy s IČO
  check("orders_billing_company_has_ico", sql`(${table.billingCompany} IS NULL) = (${table.billingIco} IS NULL)`),
  check(
    "orders_total_consistent",
    sql`${table.totalKc} = ${table.subtotalKc} - ${table.discountKc} + ${table.shippingKc}`
  ),
  check(
    "orders_manual_requires_org",
    sql`${table.channel} <> 'manual' OR ${table.buyerOrganizationId} IS NOT NULL`
  ),
  check(
    "orders_guest_requires_contact",
    sql`${table.buyerOrganizationId} IS NOT NULL OR ${table.contactEmail} IS NOT NULL`
  ),
]);

export const orderItems = pgTable("order_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id")
    .notNull()
    .references(() => orders.id),
  name: text("name").notNull(), // snapshot, ne odkaz na živý katalog
  quantity: integer("quantity").notNull(),
  unitPriceKc: integer("unit_price_kc").notNull(),
  lineTotalKc: integer("line_total_kc").notNull(),
  // ESHOP 1.0, krok 5 (migrace 0017). Závazná vazba je UUID balení, ne text
  // SKU; prodané balení nejde smazat (RESTRICT), jen deaktivovat. Ruční
  // objednávky (createOrder) dál ukládají NULL. Historie se zobrazuje ze
  // snapshotů (name, sku_snapshot, unit_price_kc), nikdy z živého katalogu.
  productVariantId: uuid("product_variant_id").references(() => productVariants.id, {
    onDelete: "restrict",
  }),
  skuSnapshot: text("sku_snapshot"),
  // Výrobní karta (Lucie 18. 11. 2026, migrace 0054): Jarin zaškrtne, že má
  // položku vyrobenou; vrátit zpět = NULL.
  producedAt: timestamp("produced_at", { withTimezone: true }),
  producedByName: text("produced_by_name"),
}, (table) => [
  index("order_items_product_variant_idx").on(table.productVariantId),
  check("order_items_quantity_positive", sql`${table.quantity} > 0`),
  check(
    "order_items_line_total_consistent",
    sql`${table.lineTotalKc} = ${table.quantity} * ${table.unitPriceKc}`
  ),
  check(
    "order_items_variant_has_sku",
    sql`${table.productVariantId} IS NULL OR ${table.skuSnapshot} IS NOT NULL`
  ),
]);

// Obchodní doklad k objednávce: prodejní faktura i dobropis (ESHOP 1.0,
// platby a fakturace — docs/eshop-payments). Číslo přiděluje poskytovatel
// (dnes iDoklad, vazba invoiceProviderLinks); `invoiceNumber`/`issuedAt`
// jsou kopie k zobrazení. Jedna ostrá prodejní faktura na objednávku
// (částečný unikátní index), dobropisů může být víc. Vystavený doklad se
// nemaže ani nepřepisuje — opravuje se dobropisem. `status` a
// `externalEdokladId` jsou historické sloupce z importu.
export const invoices = pgTable("invoices", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id")
    .notNull()
    .references(() => orders.id),
  organizationId: uuid("organization_id").references(() => organizations.id),
  invoiceNumber: text("invoice_number"),
  externalEdokladId: text("external_edoklad_id"),
  status: text("status"), // historický stav z importu; nový kód používá docState
  totalKc: integer("total_kc").notNull(),
  issuedAt: timestamp("issued_at", { withTimezone: true }),
  dueAt: timestamp("due_at", { withTimezone: true }),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  documentType: text("document_type").notNull().default("invoice"), // "invoice" | "credit_note"
  correctsInvoiceId: uuid("corrects_invoice_id").references((): AnyPgColumn => invoices.id),
  origin: text("origin").notNull(), // "eshop" | "import" | "manual"
  docState: text("doc_state").notNull().default("draft"), // "draft" | "issued" | "void"
  paymentVs: text("payment_vs"),
  customerId: uuid("customer_id").references(() => invoiceCustomers.id),
  pdfSentAt: timestamp("pdf_sent_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("invoices_one_sales_invoice_per_order")
    .on(table.orderId)
    .where(sql`${table.documentType} = 'invoice' AND ${table.docState} <> 'void'`),
  index("invoices_order_idx").on(table.orderId),
  check("invoices_document_type_check", sql`${table.documentType} IN ('invoice', 'credit_note')`),
  check("invoices_origin_check", sql`${table.origin} IN ('eshop', 'import', 'manual')`),
  check("invoices_doc_state_check", sql`${table.docState} IN ('draft', 'issued', 'void')`),
  check(
    "invoices_credit_note_has_origin",
    sql`(${table.documentType} = 'credit_note') = (${table.correctsInvoiceId} IS NOT NULL)`
  ),
  check(
    "invoices_issued_has_number",
    sql`${table.docState} <> 'issued' OR (${table.invoiceNumber} IS NOT NULL AND ${table.issuedAt} IS NOT NULL)`
  ),
]);

// Platby — libovolný počet záznamů k objednávce (pokus Stripe, převod,
// ruční zápis, import banky, doplatek, vratka). Jeden řádek = jedna
// transakce u jednoho zdroje; idempotence podle (source, externalId).
// Směr peněz (direction) a stav transakce (status) jsou nezávislé, částka
// je vždy kladná (haléře). Zaplacenost se počítá v pohledu
// order_payment_balance, ne ručně.
export const payments = pgTable("payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id").references(() => orders.id),
  source: text("source").notNull(), // "stripe" | "bank" | "manual"
  externalId: text("external_id").notNull(), // cs_… / re_… / účet:ID pohybu / token formuláře
  method: text("method").notNull(), // "card" | "bank_transfer" | "cash"
  direction: text("direction").notNull(), // "inflow" | "outflow"
  status: text("status").notNull(), // "pending" | "succeeded" | "failed" | "cancelled" | "superseded" | "refunded"
  amountHal: bigint("amount_hal", { mode: "number" }).notNull(),
  currency: text("currency").notNull().default("CZK"),
  vs: text("vs"),
  refundOfPaymentId: uuid("refund_of_payment_id").references((): AnyPgColumn => payments.id),
  supersededByPaymentId: uuid("superseded_by_payment_id").references((): AnyPgColumn => payments.id),
  matchStatus: text("match_status").notNull().default("matched"), // "matched" | "unmatched" | "needs_review"
  occurredAt: timestamp("occurred_at", { withTimezone: true }),
  recordedByUserId: text("recorded_by_user_id"),
  note: text("note"),
  raw: jsonb("raw"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  unique("payments_source_external_key").on(table.source, table.externalId),
  index("payments_order_idx").on(table.orderId),
  index("payments_vs_idx").on(table.vs),
  index("payments_needs_attention_idx").on(table.createdAt).where(sql`${table.matchStatus} <> 'matched'`),
  check("payments_source_check", sql`${table.source} IN ('stripe', 'bank', 'manual')`),
  check("payments_method_check", sql`${table.method} IN ('card', 'bank_transfer', 'cash')`),
  check("payments_direction_check", sql`${table.direction} IN ('inflow', 'outflow')`),
  check(
    "payments_status_check",
    sql`${table.status} IN ('pending', 'succeeded', 'failed', 'cancelled', 'superseded', 'refunded')`
  ),
  check("payments_match_check", sql`${table.matchStatus} IN ('matched', 'unmatched', 'needs_review')`),
  check("payments_currency_czk", sql`${table.currency} = 'CZK'`),
  check("payments_amount_positive", sql`${table.amountHal} > 0`),
  check("payments_matched_has_order", sql`${table.matchStatus} <> 'matched' OR ${table.orderId} IS NOT NULL`),
  check("payments_refund_is_outflow", sql`${table.refundOfPaymentId} IS NULL OR ${table.direction} = 'outflow'`),
  check("payments_refunded_is_inflow", sql`${table.status} <> 'refunded' OR ${table.direction} = 'inflow'`),
  check(
    "payments_superseded_has_link",
    sql`(${table.status} = 'superseded') = (${table.supersededByPaymentId} IS NOT NULL)`
  ),
  check("payments_not_self_superseded", sql`${table.supersededByPaymentId} IS DISTINCT FROM ${table.id}`),
  check(
    "payments_settled_has_time",
    sql`${table.status} NOT IN ('succeeded', 'superseded', 'refunded') OR ${table.occurredAt} IS NOT NULL`
  ),
  check("payments_manual_has_user", sql`${table.source} <> 'manual' OR ${table.recordedByUserId} IS NOT NULL`),
  check("payments_vs_format", sql`${table.vs} IS NULL OR ${table.vs} ~ '^[0-9]{1,10}$'`),
]);

// Stav úhrady objednávky (pohled, definice v migraci). balanceState:
// "unpaid" | "partially_paid" | "paid" | "overpaid" | "refunded".
export const orderPaymentBalance = pgView("order_payment_balance", {
  orderId: uuid("order_id").notNull(),
  requiredHal: bigint("required_hal", { mode: "number" }).notNull(),
  receivedHal: bigint("received_hal", { mode: "number" }).notNull(),
  refundedHal: bigint("refunded_hal", { mode: "number" }).notNull(),
  netHal: bigint("net_hal", { mode: "number" }).notNull(),
  balanceState: text("balance_state").notNull(),
}).existing();

// Zákazníci pro fakturaci: osoba podle e-mailu, firma podle IČO (bez IČO
// podle e-mailu). Kontakt u poskytovatele je ve invoiceCustomerRefs.
export const invoiceCustomers = pgTable("invoice_customers", {
  id: uuid("id").primaryKey().defaultRandom(),
  kind: text("kind").notNull(), // "person" | "company"
  emailNormalized: text("email_normalized"),
  ico: text("ico"),
  name: text("name").notNull(),
  organizationId: uuid("organization_id").references(() => organizations.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("invoice_customers_person_email_key").on(table.emailNormalized).where(sql`${table.kind} = 'person'`),
  uniqueIndex("invoice_customers_company_ico_key")
    .on(table.ico)
    .where(sql`${table.kind} = 'company' AND ${table.ico} IS NOT NULL`),
  uniqueIndex("invoice_customers_company_email_key")
    .on(table.emailNormalized)
    .where(sql`${table.kind} = 'company' AND ${table.ico} IS NULL`),
  check("invoice_customers_kind_check", sql`${table.kind} IN ('person', 'company')`),
  check("invoice_customers_ico_format", sql`${table.ico} IS NULL OR ${table.ico} ~ '^[0-9]{8}$'`),
  check(
    "invoice_customers_person_by_email",
    sql`${table.kind} <> 'person' OR (${table.emailNormalized} IS NOT NULL AND ${table.ico} IS NULL)`
  ),
  check(
    "invoice_customers_company_key",
    sql`${table.kind} <> 'company' OR ${table.ico} IS NOT NULL OR ${table.emailNormalized} IS NOT NULL`
  ),
]);

export const invoiceCustomerRefs = pgTable("invoice_customer_refs", {
  id: uuid("id").primaryKey().defaultRandom(),
  customerId: uuid("customer_id")
    .notNull()
    .references(() => invoiceCustomers.id),
  provider: text("provider").notNull(), // "idoklad"
  externalId: text("external_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  unique("invoice_customer_refs_external_key").on(table.provider, table.externalId),
  unique("invoice_customer_refs_one_per_provider").on(table.customerId, table.provider),
  check("invoice_customer_refs_provider_format", sql`${table.provider} ~ '^[a-z][a-z0-9_]*$'`),
]);

// Obecná vazba dokladu na externího poskytovatele (dnes iDoklad). Historie
// pokusů zůstává, aktivní vazba (state <> 'void') je na doklad nejvýš jedna.
export const invoiceProviderLinks = pgTable("invoice_provider_links", {
  id: uuid("id").primaryKey().defaultRandom(),
  invoiceId: uuid("invoice_id")
    .notNull()
    .references(() => invoices.id),
  provider: text("provider").notNull(),
  state: text("state").notNull().default("pending"), // "pending" | "dry_run" | "issued" | "failed" | "void"
  externalId: text("external_id"),
  externalNumber: text("external_number"),
  numberSeries: text("number_series"),
  issuedAt: timestamp("issued_at", { withTimezone: true }),
  externalUrl: text("external_url"),
  pdfStorageKey: text("pdf_storage_key"),
  pdfSha256: text("pdf_sha256"),
  pdfFetchedAt: timestamp("pdf_fetched_at", { withTimezone: true }),
  attempts: integer("attempts").notNull().default(0),
  lastError: text("last_error"),
  lastErrorAt: timestamp("last_error_at", { withTimezone: true }),
  nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true }),
  requestPayload: jsonb("request_payload"),
  responseRef: jsonb("response_ref"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("invoice_provider_links_one_active").on(table.invoiceId).where(sql`${table.state} <> 'void'`),
  uniqueIndex("invoice_provider_links_external_id_key")
    .on(table.provider, table.externalId)
    .where(sql`${table.externalId} IS NOT NULL`),
  uniqueIndex("invoice_provider_links_external_number_key")
    .on(table.provider, table.externalNumber)
    .where(sql`${table.externalNumber} IS NOT NULL`),
  index("invoice_provider_links_retry_idx")
    .on(table.nextAttemptAt)
    .where(sql`${table.state} IN ('pending', 'failed')`),
  check("invoice_provider_links_provider_format", sql`${table.provider} ~ '^[a-z][a-z0-9_]*$'`),
  check(
    "invoice_provider_links_state_check",
    sql`${table.state} IN ('pending', 'dry_run', 'issued', 'failed', 'void')`
  ),
  check(
    "invoice_provider_links_issued_complete",
    sql`${table.state} <> 'issued' OR (${table.externalId} IS NOT NULL AND ${table.externalNumber} IS NOT NULL AND ${table.issuedAt} IS NOT NULL)`
  ),
  check("invoice_provider_links_failed_has_error", sql`${table.state} <> 'failed' OR ${table.lastError} IS NOT NULL`),
  check("invoice_provider_links_attempts_nonnegative", sql`${table.attempts} >= 0`),
]);

// MVP: notifikace patří konkrétnímu uživateli (ne sdílené "read" napříč
// členy organizace — viz Security Phase 2, sekce 3).
export const notifications = pgTable("notifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull(),
  organizationId: uuid("organization_id").references(() => organizations.id),
  type: text("type").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  href: text("href"),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Vázáno na organizaci, ne na osobu — pravidla odměn zatím nejsou hotová
// (viz mock/referral.ts).
export const referrals = pgTable("referrals", {
  id: uuid("id").primaryKey().defaultRandom(),
  referrerOrganizationId: uuid("referrer_organization_id")
    .notNull()
    .references(() => organizations.id),
  referredOrganizationId: uuid("referred_organization_id").references(() => organizations.id),
  inviteEmail: text("invite_email").notNull(),
  code: text("code").notNull(),
  status: text("status").notNull(), // "invited" | "joined" | "purchased"
  rewardStatus: text("reward_status"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  joinedAt: timestamp("joined_at", { withTimezone: true }),
  firstPurchaseAt: timestamp("first_purchase_at", { withTimezone: true }),
});

// Security Phase 11 (oddělení založení zákazníka od pozvání) — pozvání a
// aktivace hesla jsou vlastnost Neon Auth UŽIVATELE, ne konkrétního
// organizationMemberships řádku: jeden Auth uživatel může být členem víc
// organizací, ale heslo/aktivaci má jen jednu. Proto samostatná tabulka
// klíčovaná userId (PK), ne sloupec na organizationMemberships.
//
// Řádek se vkládá VŽDY atomicky spolu se založením Neon Auth uživatele
// (createCustomerOrganization, addOrganizationMember) — nikdy se nespoléhá
// na "chybí řádek = výchozí stav" (to je přesně bug, co jsme řešili ve Fázi
// 9 u user_roles: tichá ztráta CUSTOMER přístupu, když řádek najednou
// existoval s jiným obsahem, než default předpokládal). Stav:
//   invitedAt IS NULL                    → Nepozván
//   invitedAt SET, activatedAt IS NULL   → Pozván, čeká na aktivaci
//   activatedAt SET                      → Aktivní
// `activatedAt` se nastavuje výhradně z lib/data/authContext.ts při první
// ověřené session daného uživatele PO nastavení hesla — nikdy z klientského
// volání a nikdy čtením interních neon_auth tabulek (viz diskuse v Security
// Phase 11: auth.admin.getUser přesně tohle připomíná, nespoléhat na
// nezdokumentované vnitřní API/tabulky Neon Auth).
export const userActivations = pgTable("user_activations", {
  userId: text("user_id").primaryKey(),
  invitedAt: timestamp("invited_at", { withTimezone: true }),
  activatedAt: timestamp("activated_at", { withTimezone: true }),
});

// Security Phase 14 — lokální aplikační profil identity, 1:1 na Neon Auth
// user_id. Neon Auth zůstává jedinou autoritou pro AUTENTIZACI (heslo,
// session, přihlášení) — tahle tabulka je čistě náš vlastní ADRESÁŘ
// (jméno/e-mail pro zobrazení a pro odeslání pozvánky), protože
// `auth.admin.listUsers({filterField: "id"})` se ukázal jako nespolehlivý
// (tiše vrací prázdný výsledek pro existující uživatele, viz Security
// Phase 14 diagnostika) — `filterField: "email"` funguje spolehlivě a dál
// se používá při zakládání/přidávání členů. Nikdy se nepoužívá pro
// autorizaci ani k odvození role — jen k zobrazení/kontaktu.
export const userProfiles = pgTable("user_profiles", {
  userId: text("user_id").primaryKey(),
  name: text("name"),
  email: text("email").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// Security Phase 10 (Řízení firmy 1.0) — první živá (zapisovatelná) data
// v /rizeni-firmy, vedle statického obsahu v lib/content/companyOverview.ts.
// Prostý append-only log, žádné vazby na jiné tabulky zatím (úkoly,
// priority apod. přijdou v dalších malých fázích). `authorName` je
// snapshot ze session V OKAMŽIKU ZÁPISU (ne živý dotaz do Neon Auth) —
// zjednodušuje čtení (žádné auth.admin.listUsers volání jen kvůli výpisu
// zápisů) a je to i historicky správné: ukazuje, jak se autor jmenoval
// tehdy, ne jak se jmenuje teď.
export const companyNotes = pgTable("company_notes", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  authorUserId: text("author_user_id").notNull(),
  authorName: text("author_name"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Security Phase 12 (Řízení firmy 2.0) — živá mapa firmy. Jeden rekurzivní
// strom (Oblast → Podoblast → Téma, MVP UI omezuje na 3 úrovně, ale model je
// obecný), ne samostatné tabulky pro každou úroveň — viz schválená
// specifikace: stejná mechanika (název/stav/vlastník/diskuze) platí na každé
// úrovni stejně, jen "listovost" se liší.
//
// status/statusMode/statusReason/statusDriverNodeId: stav se u uzlů s dětmi
// POČÍTÁ a UKLÁDÁ (ne jen virtuálně při čtení) — přepočet běží
// v lib/data/companyNodes.ts (propagateStatusChange) při každé změně, která
// ho může ovlivnit, a zastaví se na prvním předkovi v "manual" režimu.
// U listu (bez dětí) zůstává v "auto" módu, dokud ho někdo poprvé ručně
// nenastaví (updateNodeStatus) — computeAutoStatus([]) = "green", takže
// nový list bez zásahu ukazuje "pod kontrolou", ne že by vyžadoval
// speciální výchozí stav.
//
// ownerUserId: VÝHRADNĚ skutečný Neon Auth uživatel, žádný volný text pro
// jméno (schváleno explicitně — žádné paralelní identity vedle skutečných
// Auth účtů; pokud odpovědná osoba účet nemá, uzel zůstává bez vlastníka).
// Přiřazení nikdy nemění status — jsou to dvě nezávislé informace.
export const companyNodes = pgTable(
  "company_nodes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    parentId: uuid("parent_id").references((): AnyPgColumn => companyNodes.id),
    title: text("title").notNull(),
    description: text("description"),
    status: text("status").notNull(), // "green" | "amber" | "red"
    statusMode: text("status_mode").notNull().default("auto"), // "auto" | "manual"
    statusReason: text("status_reason"),
    statusDriverNodeId: uuid("status_driver_node_id").references(
      (): AnyPgColumn => companyNodes.id
    ),
    priority: text("priority").notNull().default("medium"), // "low" | "medium" | "high" | "critical"
    ownerUserId: text("owner_user_id"),
    position: integer("position").notNull().default(0),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    archivedAt: timestamp("archived_at", { withTimezone: true }), // soft-delete, nikdy hard delete
  },
  (table) => [index("company_nodes_parent_id_idx").on(table.parentId, table.position)]
);

// Jeden sdílený timeline na uzel — komentáře i systémové události
// (vytvoření, změna stavu, nabídnutí k převzetí, přiřazení vlastníka) ve
// stejném chronologickém proudu, aby šlo za půl roku otevřít téma a
// pochopit, kdo co navrhl, kdo to převzal a jak se to vyřešilo.
// `authorName` je snapshot v okamžiku zápisu, stejný princip jako
// companyNotes.authorName výše. `metadata` nese strukturovaná data
// systémových událostí (např. status_changed: {from, to}), aby se
// timeline dal vykreslit bez dohledávání aktuálního stavu jinde.
export const companyNodeActivity = pgTable(
  "company_node_activity",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    nodeId: uuid("node_id")
      .notNull()
      .references(() => companyNodes.id),
    authorUserId: text("author_user_id").notNull(),
    authorName: text("author_name"),
    kind: text("kind").notNull(), // "comment" | "status_changed" | "owner_assigned" | "claim_offered" | "created"
    body: text("body"),
    metadata: jsonb("metadata"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("company_node_activity_node_id_idx").on(table.nodeId, table.createdAt)]
);

// Security Phase 15 (Objednávky 1.0) — auditní stopa objednávky, přesně
// stejný vzor jako company_node_activity výše: jeden sdílený chronologický
// timeline pro poznámky i systémové události (vytvoření, změna
// fulfillment/payment stavu, přiřazení odpovědné osoby), authorName jako
// snapshot v okamžiku zápisu.
//
// ESHOP 1.0, krok 3 (migrace 0015) — actor_type: záznam může zapsat
// i systém (objednávka z e-shopu) nebo zákazník, ne jen interní uživatel.
// Ti nemají Neon Auth účet → author_user_id NULL; žádné falešné ID
// "system" (stejné pravidlo jako u company_nodes.owner_user_id). Interní
// záznam (actor_type "user") musí autora mít dál — hlídá CHECK.
// Slevové kupóny e-shopu (zadání Lucie 6. 11. 2026). Rozeslané kódy jsou
// OSOBNÍ KÓDY PARTNERSKÉHO PROGRAMU (discount_type "partner"): kód patří
// organizaci partnera a sleva = jeho úroveň podle uhrazených nákupů zboží
// v minulém kalendářním měsíci (mock/partnerProgram.ts: 3 / 5 / 7 %, nad
// 20 000 Kč individuálně = amount). Ostatní typy jako ve WooCommerce
// (stary.begina.cz) se STEJNÝMI pravidly: typ a výše slevy, platnost,
// minimální/maximální útrata, „použít samostatně“, omezení na produkty /
// kategorie / e-maily, limity použití. Kód se ukládá malými písmeny (Woo
// kódy nerozlišuje velikost písmen). Použití v novém e-shopu se počítá
// z objednávek (order_activity „created“ → metadata.coupons); used_before
// a used_by_before = stav z WooCommerce v den převodu.
export const eshopCoupons = pgTable(
  "eshop_coupons",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").notNull().unique(),
    // "partner" = osobní kód partnerského programu (sleva podle úrovně),
    // "percent" = % z ceny zboží, "fixed_cart" = pevná částka z košíku,
    // "fixed_product" = pevná částka z každého kusu (jako WooCommerce)
    discountType: text("discount_type").notNull(),
    // partner, kterému kód patří (jen u "partner")
    organizationId: uuid("organization_id").references(() => organizations.id),
    amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
    freeShipping: boolean("free_shipping").notNull().default(false),
    // okamžik konce platnosti (null = bez omezení)
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    minimumAmountKc: integer("minimum_amount_kc"),
    maximumAmountKc: integer("maximum_amount_kc"),
    individualUse: boolean("individual_use").notNull().default(false),
    productSlugs: text("product_slugs").array().notNull().default(sql`'{}'::text[]`),
    excludedProductSlugs: text("excluded_product_slugs").array().notNull().default(sql`'{}'::text[]`),
    categorySlugs: text("category_slugs").array().notNull().default(sql`'{}'::text[]`),
    excludedCategorySlugs: text("excluded_category_slugs").array().notNull().default(sql`'{}'::text[]`),
    // povolené e-maily (malými písmeny, „*“ = libovolná část, např. *@firma.cz)
    emailRestrictions: text("email_restrictions").array().notNull().default(sql`'{}'::text[]`),
    usageLimit: integer("usage_limit"),
    usageLimitPerUser: integer("usage_limit_per_user"),
    limitUsageToXItems: integer("limit_usage_to_x_items"),
    usedBefore: integer("used_before").notNull().default(0),
    usedByBefore: text("used_by_before").array().notNull().default(sql`'{}'::text[]`),
    isActive: boolean("is_active").notNull().default(true),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("eshop_coupons_code_lower", sql`${table.code} = lower(${table.code}) AND length(${table.code}) BETWEEN 1 AND 64`),
    check("eshop_coupons_type_check", sql`${table.discountType} IN ('partner', 'percent', 'fixed_cart', 'fixed_product')`),
    check("eshop_coupons_partner_org", sql`(${table.discountType} = 'partner') = (${table.organizationId} IS NOT NULL)`),
    check("eshop_coupons_amount_check", sql`${table.amount} >= 0 AND (${table.discountType} NOT IN ('percent', 'partner') OR ${table.amount} <= 100)`),
    check("eshop_coupons_limits_check", sql`(${table.usageLimit} IS NULL OR ${table.usageLimit} > 0) AND (${table.usageLimitPerUser} IS NULL OR ${table.usageLimitPerUser} > 0) AND (${table.limitUsageToXItems} IS NULL OR ${table.limitUsageToXItems} > 0) AND ${table.usedBefore} >= 0`),
  ]
);

export const orderActivity = pgTable(
  "order_activity",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id),
    actorType: text("actor_type").notNull().default("user"), // "user" | "system" | "customer"
    authorUserId: text("author_user_id"),
    authorName: text("author_name"), // u systému např. "E-shop"
    kind: text("kind").notNull(), // "created" | "fulfillment_status_changed" | "payment_status_changed" | "responsible_assigned" | "note_added"
    body: text("body"),
    metadata: jsonb("metadata"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("order_activity_order_id_idx").on(table.orderId, table.createdAt),
    check("order_activity_actor_type_check", sql`${table.actorType} IN ('user', 'system', 'customer')`),
    check(
      "order_activity_user_has_author",
      sql`${table.actorType} <> 'user' OR ${table.authorUserId} IS NOT NULL`
    ),
  ]
);

// Security Phase 16 (Obchod/CRM 1.0) — leady jsou ZÁMĚRNĚ samostatná
// entita, NE `organizations` řádek: `organizations.ico` je NOT NULL UNIQUE
// a `registeredAddress` je NOT NULL, ale drtivá většina leadů (gastro
// kontakty před první objednávkou) tyhle údaje vůbec nemá. Lead se
// propojuje s `organizations` až v okamžiku skutečné konverze
// (convertedOrganizationId) — do té doby o sobě obě tabulky nevědí, žádná
// duplicita zákazníků ani objednávek.
//
// `ico` tady je NULLABLE a BEZ unique constraintu (na rozdíl od
// organizations.ico) — čistě pomocné párovací pole pro detekci duplicit
// při konverzi (silný signál, viz leads.ts), ne závazný identifikátor.
//
// ownerUserId/acquiredByUserId — stejný pár jako na organizations výše,
// stejná nezávislost: owner se mění kdykoliv (přeřazení leadu), acquiredBy
// se nastavuje jednou a jen když je akvizice prokazatelná (import 200
// kontaktů ho záměrně nechává NULL).
//
// Security Phase 16.1 — companyName je NULLABLE (změna z NOT NULL).
// Skutečná historická data (import ~222 kontaktů z Google Sheets) většinou
// neobsahují spolehlivý název firmy/provozovny — jen typ provozu, kontaktní
// osobu, telefon, e-mail a poznámky. Vynucovat companyName by znamenalo
// buď zahodit reálné leady, nebo do pole vymýšlet název, který tam není —
// obojí špatně. UI proto lead identifikuje podle priority companyName →
// contactName → e-mail/telefon (viz leadLabels.ts:leadDisplayName), a Jarda
// doplní skutečný název, jakmile ho při hovoru zjistí.
export const leads = pgTable("leads", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyName: text("company_name"),
  contactName: text("contact_name"),
  contactPhone: text("contact_phone"),
  contactEmail: text("contact_email"),
  city: text("city"),
  address: text("address"),
  venueType: text("venue_type"),
  // Profil podniku (Jarin 7. 12. 2026): míst k sezení, kuchyň, polévka teď.
  seats: integer("seats"),
  kitchen: text("kitchen"),
  soupNow: text("soup_now"),
  soupSupplier: text("soup_supplier"),
  ico: text("ico"),
  // "existing_database" | "bistro" | "eshop" | "akce" | "doporuceni" |
  // "inbound" | "vlastni_akvizice"
  source: text("source").notNull(),
  // "new" | "contacted" | "interested" | "sample_offer" | "negotiating" |
  // "converted" | "callback_later" | "not_interested"
  stage: text("stage").notNull().default("new"),
  ownerUserId: text("owner_user_id"),
  acquiredByUserId: text("acquired_by_user_id"),
  lastContactedAt: timestamp("last_contacted_at", { withTimezone: true }),
  nextFollowUpAt: timestamp("next_follow_up_at", { withTimezone: true }),
  // NEPOUŽÍVÁ SE (od 13. 11. 2026). Krátce existovalo jako samostatný přesný
  // čas hovoru (migrace 0037); sjednoceno s next_follow_up_at, které nese
  // datum i hodinu a řídí frontu, kalendář i ranní souhrn. Sloupec zůstává
  // (prázdný) jen kvůli bezpečnému nasazení bez mazání dat.
  scheduledCallAt: timestamp("scheduled_call_at", { withTimezone: true }),
  nextStepNote: text("next_step_note"),
  // „Odkud nás zná“ (Lucie 20. 11. 2026) — povinné po hovoru, ve kterém se
  // obchodník dovolal. Hodnoty viz lib/data/heardFrom.ts (HEARD_FROM_OPTIONS);
  // detail = upřesnění (od koho, která kavárna, u „jine“ povinně).
  heardFrom: text("heard_from"),
  heardFromDetail: text("heard_from_detail"),
  convertedOrganizationId: uuid("converted_organization_id").references(() => organizations.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// Import leadů z formuláře Meta (Facebook/Instagram) přes Google tabulku, kam
// je Meta zapisuje (zadání 16. 11. 2026). Jeden řádek = jeden lead z Mety
// (id „l:…“) → nikdy se nezaloží dvakrát (primární klíč), ani při souběhu
// cronu a ručního načtení. outcome: "created" = nový kontakt (bez vlastníka),
// "matched" = kontakt už v CRM byl, jen se zapsala poznámka.
export const metaLeadImports = pgTable(
  "meta_lead_imports",
  {
    metaLeadId: text("meta_lead_id").primaryKey(),
    leadId: uuid("lead_id")
      .notNull()
      .references(() => leads.id),
    outcome: text("outcome").notNull(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    campaignName: text("campaign_name"),
    formName: text("form_name"),
    importedAt: timestamp("imported_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("meta_lead_imports_lead_idx").on(table.leadId),
    check("meta_lead_imports_outcome_check", sql`${table.outcome} IN ('created', 'matched')`),
  ]
);

// Stejný vzor jako order_activity/company_node_activity — jeden sdílený
// chronologický timeline pro poznámky i systémové události, authorName
// jako snapshot v okamžiku zápisu.
export const leadActivity = pgTable(
  "lead_activity",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    leadId: uuid("lead_id")
      .notNull()
      .references(() => leads.id),
    authorUserId: text("author_user_id").notNull(),
    authorName: text("author_name"),
    // "created" | "stage_changed" | "owner_assigned" | "acquired_by_set" |
    // "call_logged" | "note_added" | "converted" | "company_name_set" |
    // "follow_up_removed" (Security Phase 20)
    kind: text("kind").notNull(),
    body: text("body"),
    metadata: jsonb("metadata"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("lead_activity_lead_id_idx").on(table.leadId, table.createdAt)]
);

// ESHOP 1.0 — Produkty 1.0 (návrh schválen vedením 26. 9. 2026, viz
// ESHOP_SCHEMA_PROPOSAL.md). Jediný zdroj pravdy katalogu pro e-shop
// i MojeBegina; první naplnění z lib/eshop/catalog.ts (migrace 0014).
// Nic se nemaže: kategorie/produkty/balení mají is_active a FK z budoucích
// objednávek budou RESTRICT. Budoucí receptury, výroba a sklad budou
// ukazovat NA tyto tabulky, ne naopak.

const SLUG_FORMAT = "^[a-z0-9]+(-[a-z0-9]+)*$";

export const productCategories = pgTable(
  "product_categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    intro: text("intro").array().notNull().default(sql`'{}'::text[]`),
    // [{title, paragraphs[], bullets[]}] — společné sekce detailu produktu
    detailSections: jsonb("detail_sections"),
    imageUrl: text("image_url"),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [check("product_categories_slug_format", sql`${table.slug} ~ ${sql.raw(`'${SLUG_FORMAT}'`)}`)]
);

// Kódy alergenů podle přílohy II nařízení 1169/2011. allergens = NULL
// znamená "zatím neznámé" (e-shop ukáže "Doplníme"), '{}' = bez alergenů.
export const ALLERGEN_CODES = [
  "gluten",
  "crustaceans",
  "eggs",
  "fish",
  "peanuts",
  "soy",
  "milk",
  "nuts",
  "celery",
  "mustard",
  "sesame",
  "sulphites",
  "lupin",
  "molluscs",
] as const;

export const products = pgTable(
  "products",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => productCategories.id, { onDelete: "restrict" }),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    shortDescription: text("short_description"),
    description: text("description").array().notNull().default(sql`'{}'::text[]`),
    highlights: text("highlights").array().notNull().default(sql`'{}'::text[]`),
    tasteDescription: text("taste_description"),
    ingredients: text("ingredients"),
    allergens: text("allergens").array(),
    allergenNote: text("allergen_note"),
    // {energy_kj, energy_kcal, fat, saturates, carbohydrate, sugars, protein, salt, fibre?}
    nutrition: jsonb("nutrition"),
    nutritionBasis: text("nutrition_basis"), // "100g" | "100ml"
    storageInstructions: text("storage_instructions"),
    shelfLifeDays: integer("shelf_life_days"),
    shelfLifeNote: text("shelf_life_note"),
    alcoholPercent: numeric("alcohol_percent", { precision: 4, scale: 1, mode: "number" }),
    isAgeRestricted: boolean("is_age_restricted").notNull().default(false),
    warnings: text("warnings").array().notNull().default(sql`'{}'::text[]`),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("products_category_idx").on(table.categoryId, table.sortOrder),
    check("products_slug_format", sql`${table.slug} ~ ${sql.raw(`'${SLUG_FORMAT}'`)}`),
    check(
      "products_allergens_known",
      sql`${table.allergens} <@ ARRAY[${sql.raw(ALLERGEN_CODES.map((code) => `'${code}'`).join(", "))}]::text[]`
    ),
    check("products_nutrition_basis_check", sql`${table.nutritionBasis} IN ('100g', '100ml')`),
    check("products_shelf_life_positive", sql`${table.shelfLifeDays} > 0`),
    check("products_alcohol_range", sql`${table.alcoholPercent} BETWEEN 0 AND 100`),
    // Nad 0,5 % obj. je nápoj alkoholický → musí být 18+.
    check(
      "products_alcohol_requires_age_restriction",
      sql`${table.alcoholPercent} IS NULL OR ${table.alcoholPercent} <= 0.5 OR ${table.isAgeRestricted}`
    ),
  ]
);

// Jedno balení = jedno SKU = to, co je v košíku a (od kroku 5) v order_items.
export const productVariants = pgTable(
  "product_variants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "restrict" }),
    sku: text("sku").notNull().unique(),
    label: text("label"), // NULL = balení zatím neznámé
    shortNote: text("short_note"),
    packageDescription: text("package_description"),
    volumeMl: integer("volume_ml"),
    servings: integer("servings"),
    priceB2cKc: integer("price_b2c_kc").notNull(), // konečná cena, Begina není plátce DPH
    // Hmotnost balení v gramech pro cenu chlazené přepravy (lib/eshop/shippingRates.ts).
    // NULL = neznámá → chlazenou přepravu nejde spočítat a pokladna ji nenabídne.
    weightG: integer("weight_g"),
    isActive: boolean("is_active").notNull().default(true),
    // Vyprodáno (Lucie 22. 11. 2026): balení zůstává vidět s červeným
    // „Vyprodáno“, ale nejde koupit. Na rozdíl od is_active=false nezmizí.
    soldOut: boolean("sold_out").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("product_variants_product_idx").on(table.productId, table.sortOrder),
    check("product_variants_sku_format", sql`${table.sku} ~ ${sql.raw(`'${SLUG_FORMAT}'`)}`),
    check("product_variants_volume_positive", sql`${table.volumeMl} > 0`),
    check("product_variants_servings_positive", sql`${table.servings} > 0`),
    check("product_variants_price_nonnegative", sql`${table.priceB2cKc} >= 0`),
    check("product_variants_weight_positive", sql`${table.weightG} > 0`),
  ]
);

export const productImages = pgTable(
  "product_images",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    variantId: uuid("variant_id").references(() => productVariants.id, { onDelete: "set null" }),
    url: text("url").notNull(),
    alt: text("alt"),
    sortOrder: integer("sort_order").notNull().default(0), // 0 = hlavní fotka
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("product_images_product_idx").on(table.productId, table.sortOrder)]
);

// Security Phase 17 (CEO přehled 1.0) — osobní pracovní prostor pro
// vedení firmy, ODDĚLENÝ od company_nodes ("Živá mapa firmy"). Stejná
// data by na company_nodes šla namodelovat technicky, ale ta tabulka je
// dnes viditelná všem ADMIN/EXECUTIVE (obecná firemní RAG mapa) — CEO
// přehled má vlastní, mnohem užší okruh čtenářů (viz ceoFocusAuth.ts) a
// jiný účel (osobní fokus, ne firemní zdraví oblastí). Proto samostatná
// doména, i když vzor (status/priorita/owner/activity log) je záměrně
// stejný jako u company_nodes — ne kopie kódu, ale kopie ověřeného vzoru.
//
// Plochý seznam (žádný strom, na rozdíl od company_nodes) — CEO přehled
// je záměrně jen "pár hlavních projektů", ne organizační hierarchie.
export const focusProjects = pgTable("focus_projects", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  priority: text("priority").notNull().default("medium"), // "low" | "medium" | "high" | "critical"
  status: text("status").notNull().default("green"), // "green" | "amber" | "red"
  statusReason: text("status_reason"),
  description: text("description"), // "Na čem se právě pracuje"
  nextStep: text("next_step"),
  ownerUserId: text("owner_user_id"), // "Kdo je na tahu"
  // Nejvýše jeden řádek smí mít true zároveň — hlídáno v datové vrstvě
  // (setActiveFocusProject), ne DB constraintem (partial unique index by
  // šel, ale pro V1.0 stačí aplikační invariant, stejná úroveň jistoty
  // jako jinde v CRM).
  isActiveNow: boolean("is_active_now").notNull().default(false),
  createdBy: text("created_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// Security Phase 19 (Denní volání 1.0) — jedna plochá průběžná fronta,
// ZÁMĚRNĚ ne "jeden seznam na den" (viz diskuse v návrhu): nedokončené
// položky musí přežít do dalšího dne beze změny identity, jen zůstávají
// `status = 'pending'`. `position` řadí VŠECHNY pending položky (draft
// i zveřejněné) v jedné sekvenci — přeřazení musí jít přes dočasný rozsah
// pozic (viz dailyCalls.ts:applyQueueReorder), protože unikátní index níže
// je partial (WHERE status='pending') a Postgres partial unique index
// nejde deklarovat jako DEFERRABLE, takže se kontroluje ihned po každém
// jednotlivém UPDATE v rámci transakce, ne až na COMMIT.
//
// published_at/published_by: NULL = draft, viditelný jen kurátorovi.
// Automatické i ruční položky ZAČÍNAJÍ jako draft (schváleno explicitně) —
// viditelnost pro pracovníka řídí výhradně kurátorovo "Zveřejnit návrh".
// Auditní trojice (published_by/done_by/removed_by) + CHECK páry níže
// vynucují, že se časové razítko a aktér vždy zapisují společně a že
// odpovídají stavu položky — schváleno explicitně, aby žádný zápis nemohl
// mít "osiřelé" razítko bez aktéra nebo naopak.
export const dailyCallQueue = pgTable(
  "daily_call_queue",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    leadId: uuid("lead_id")
      .notNull()
      .references(() => leads.id),
    position: integer("position").notNull(),
    status: text("status").notNull().default("pending"), // "pending" | "done" | "removed"
    source: text("source").notNull(), // "auto" | "manual"
    addedBy: text("added_by").notNull(),
    // Pracovní den (Europe/Prague), pro který byla položka navržena/přidána
    // — čistě informační/řadicí údaj pro rozdělení "Nedokončeno z minula"
    // vs. "Dnešní volání" na straně pracovníka, NENÍ identifikátor seznamu.
    // Skutečný DB typ `date` (schváleno explicitně) — mode: "string" jen
    // určuje, jak Drizzle hodnotu mapuje v JS (string "YYYY-MM-DD", ne
    // Date objekt), ne typ sloupce v Postgresu. Původní `text` byl omyl,
    // bez technického důvodu (opraveno na základě revize).
    addedForDate: date("added_for_date", { mode: "string" }).notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    publishedBy: text("published_by"),
    doneAt: timestamp("done_at", { withTimezone: true }),
    doneBy: text("done_by"),
    removedAt: timestamp("removed_at", { withTimezone: true }),
    removedBy: text("removed_by"),
    // Security Phase 21 (Denní volání 1.1 — historie a "Dnes vyřízeno") —
    // ukazatel na PRÁVĚ TEN lead_activity záznam, který vznikl vyřízením
    // téhle konkrétní položky fronty. Nullable (staré `done` řádky z doby
    // před touto změnou ho nemají a zůstávají NULL, bez odhadovaného
    // zpětného dohledání). Nastavuje se výhradně uvnitř stejného
    // atomického CTE jako přechod na `done` (viz
    // dailyCallsValidation.ts:buildLogDailyCallOutcomeQuery) — nikdy
    // samostatným zápisem. Je to ČISTĚ odkaz (FK), ne kopie textu poznámky
    // — ta se čte vždy autoritativně z lead_activity. `ON DELETE SET NULL`,
    // aby případné (dnes nepoužívané) smazání aktivity nikdy nezablokovalo
    // mazání/retenci — ztráta ukazatele je bezpečná degradace (položka pak
    // jen nemá dohledatelný detail, ne chyba).
    resultingActivityId: uuid("resulting_activity_id").references(() => leadActivity.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("daily_call_queue_status_position_idx").on(table.status, table.position),
    uniqueIndex("daily_call_queue_lead_pending_idx")
      .on(table.leadId)
      .where(sql`${table.status} = 'pending'`),
    uniqueIndex("daily_call_queue_position_pending_idx")
      .on(table.position)
      .where(sql`${table.status} = 'pending'`),
    check("daily_call_queue_status_check", sql`${table.status} IN ('pending','done','removed')`),
    check("daily_call_queue_source_check", sql`${table.source} IN ('auto','manual')`),
    check(
      "daily_call_queue_published_pair_check",
      sql`(${table.publishedAt} IS NULL) = (${table.publishedBy} IS NULL)`
    ),
    check("daily_call_queue_done_pair_check", sql`(${table.doneAt} IS NULL) = (${table.doneBy} IS NULL)`),
    check(
      "daily_call_queue_removed_pair_check",
      sql`(${table.removedAt} IS NULL) = (${table.removedBy} IS NULL)`
    ),
    check("daily_call_queue_done_status_check", sql`(${table.status} = 'done') = (${table.doneAt} IS NOT NULL)`),
    check(
      "daily_call_queue_removed_status_check",
      sql`(${table.status} = 'removed') = (${table.removedAt} IS NOT NULL)`
    ),
    check(
      "daily_call_queue_done_implies_published_check",
      sql`${table.status} <> 'done' OR ${table.publishedAt} IS NOT NULL`
    ),
  ]
);

// Security Phase 20 (Google Kalendář 1.0) — propojení Blahoutova Google
// účtu s appkou, schváleno výhradně pro Blahouta samotného (nikdy Viner
// jménem Blahouta — gate v googleCalendarAuth.ts kontroluje konkrétní
// userId, ne jen roli, stejný princip jako dailyCallsAuth.ts).
// `googleCalendarId` je sekundární kalendář "MojeBegina – volání",
// založený appkou při prvním propojení (scope `calendar.app.created` —
// appka smí spravovat jen kalendáře, které sama vytvořila, nikdy
// Blahoutův osobní primární kalendář).
// `refreshTokenEncrypted` je base64 (IV + ciphertext + auth tag z
// AES-256-GCM, klíč jen ve Vercel env, nikdy v DB) — text sloupec, ne
// bytea, kvůli jednoduššímu a spolehlivějšímu zacházení přes
// @neondatabase/serverless (stejný princip jako jsonb.metadata jinde v
// schématu — binární data se v týhle appce nikdy neukládají přímo).
// UNIQUE(userId), ne primární klíč na userId — opětovné propojení po
// odpojení musí jít přes UPDATE existujícího řádku (ON CONFLICT), ne
// založení druhého řádku pro stejného uživatele.
export const googleCalendarConnections = pgTable("google_calendar_connections", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull().unique(),
  googleAccountEmail: text("google_account_email").notNull(),
  googleCalendarId: text("google_calendar_id").notNull(),
  refreshTokenEncrypted: text("refresh_token_encrypted").notNull(),
  grantedScopes: text("granted_scopes").notNull(),
  connectedAt: timestamp("connected_at", { withTimezone: true }).notNull().defaultNow(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
});

// Security Phase 20 — 1:1 na leads (jeden lead má nejvýš jednu "aktivní"
// připomínku dalšího kontaktu, tedy nejvýš jednu kalendářovou událost).
// `syncedNextFollowUpAt`/`googleEventId` odrážejí stav, který NAPOSLEDY
// úspěšně odpovídal Google kalendáři — "reconcile" mechanismus
// (googleCalendar.ts:reconcileLeadCalendarEvent) porovnává tohle se
// skutečným (efektivním) stavem leadu a podle rozdílu rozhoduje
// create/update/delete/noop. `googleEventId` je DETERMINISTICKY odvozené
// z leadId (ne přidělené Googlem) — řeší pád mezi vytvořením v Googlu a
// zápisem sem (viz komentář u buildGoogleEventId v
// googleCalendarValidation.ts).
export const leadCalendarSync = pgTable("lead_calendar_sync", {
  leadId: uuid("lead_id")
    .primaryKey()
    .references(() => leads.id),
  googleEventId: text("google_event_id"),
  // Čí kalendář událost drží (20. 11. 2026: každý obchodník má vlastní
  // propojení) — při změně vlastníka leadu se stará událost smaže.
  syncedUserId: text("synced_user_id"),
  syncedNextFollowUpAt: timestamp("synced_next_follow_up_at", { withTimezone: true }),
  syncStatus: text("sync_status").notNull().default("pending"), // "pending" | "synced" | "failed"
  lastError: text("last_error"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
},
(table) => [
  check("lead_calendar_sync_status_check", sql`${table.syncStatus} IN ('pending','synced','failed')`),
]);

// Stejný vzor jako company_node_activity/lead_activity — jeden sdílený
// timeline pro poznámky i systémové události, authorName jako snapshot.
export const focusProjectActivity = pgTable(
  "focus_project_activity",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => focusProjects.id),
    authorUserId: text("author_user_id").notNull(),
    authorName: text("author_name"),
    // "created" | "updated" (kombinovaný zápis — stav/priorita/popis/další
    // krok/poznámka, stejný princip jako "call_logged" v CRM) |
    // "owner_assigned" | "activated"
    kind: text("kind").notNull(),
    body: text("body"),
    metadata: jsonb("metadata"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("focus_project_activity_project_id_idx").on(table.projectId, table.createdAt)]
);

// Čtení iDokladu (lib/idoklad-read) — auditní záznam KAŽDÉHO přístupu
// k údajům z iDokladu přes MojeBegina (UI i asistenti ChatGPT / Claude přes
// MCP). Zapíše se PŘED čtením (bez zápisu se nic nepřečte) a doplní po
// něm. Argumenty jen bez osobních údajů (jméno zákazníka jen délka); žádné
// tokeny ani výsledky. Nic se nemaže automaticky.
export const idokladReadLog = pgTable(
  "idoklad_read_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    userId: text("user_id").notNull(),
    // "ui" | "mcp:<klient>" (např. mcp:chatgpt, mcp:claude)
    channel: text("channel").notNull(),
    tool: text("tool").notNull(),
    args: jsonb("args").notNull(),
    // started → ok | error; denied / rate_limited / invalid se zapisují rovnou
    status: text("status").notNull(),
    resultCount: integer("result_count"),
    idokladRequests: integer("idoklad_requests"),
    durationMs: integer("duration_ms"),
    error: text("error"),
  },
  (table) => [
    index("idoklad_read_log_user_created_idx").on(table.userId, table.createdAt),
    check("idoklad_read_log_status_check", sql`${table.status} IN ('started', 'ok', 'error', 'denied', 'rate_limited', 'invalid')`),
    check("idoklad_read_log_channel_check", sql`${table.channel} ~ '^(ui|mcp:[a-z0-9_-]{1,40})$'`),
  ]
);

export const organizationActivity = pgTable(
  "organization_activity",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id),
    authorUserId: text("author_user_id").notNull(),
    authorName: text("author_name"),
    kind: text("kind").notNull(),
    body: text("body"),
    metadata: jsonb("metadata"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("organization_activity_org_id_idx").on(table.organizationId, table.createdAt)]
);

export const agentGrants = pgTable(
  "agent_grants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull(),
    systemRole: text("system_role").notNull(),
    clientId: text("client_id").notNull(),
    scope: text("scope").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    revokedReason: text("revoked_reason"),
  },
  (table) => [index("agent_grants_user_id_idx").on(table.userId)]
);

export const agentTokens = pgTable(
  "agent_tokens",
  {
    tokenHash: text("token_hash").primaryKey(),
    grantId: uuid("grant_id").notNull().references(() => agentGrants.id),
    kind: text("kind").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    redirectUri: text("redirect_uri"),
    codeChallenge: text("code_challenge"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("agent_tokens_grant_id_idx").on(table.grantId),
    check("agent_tokens_kind_check", sql`${table.kind} IN ('code','access','refresh')`),
    check("agent_tokens_code_fields_check", sql`${table.kind} <> 'code' OR (${table.redirectUri} IS NOT NULL AND ${table.codeChallenge} IS NOT NULL)`),
  ]
);

export const agentAuditLog = pgTable(
  "agent_audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    grantId: uuid("grant_id").notNull().references(() => agentGrants.id),
    userId: text("user_id").notNull(),
    tool: text("tool").notNull(),
    isWrite: boolean("is_write").notNull(),
    idempotencyKey: text("idempotency_key"),
    argsHash: text("args_hash"),
    args: jsonb("args"),
    status: text("status").notNull(),
    result: jsonb("result"),
    error: text("error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (table) => [
    index("agent_audit_log_grant_created_idx").on(table.grantId, table.createdAt),
    uniqueIndex("agent_audit_log_idempotency_idx").on(table.userId, table.idempotencyKey).where(sql`${table.idempotencyKey} IS NOT NULL`),
    check("agent_audit_log_status_check", sql`${table.status} IN ('pending','ok','error','denied')`),
  ]
);

// Práce 1.0 (MVP pracovní obrazovky /prace, 27. 10. 2026) — provozní úkoly
// zadané vedoucím konkrétnímu člověku. Samostatné tabulky, nezávislé na
// company_nodes (strategická mapa firmy) i Denním volání. Termín je jen DEN
// (Europe/Prague) — vedení výslovně nechce vymýšlet hodinové termíny.
// Nic se nemaže; splnění/vrácení nese čas a uživatele a zapisuje se do
// work_task_activity (append-only historie).
export const workTasks = pgTable(
  "work_tasks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    description: text("description"),
    assigneeUserId: text("assignee_user_id").notNull(),
    createdBy: text("created_by").notNull(),
    dueDate: date("due_date", { mode: "string" }),
    priority: text("priority").notNull().default("normal"), // "normal" | "urgent"
    // "open" | "done" | "cancelled" | Práce 2.0: "submitted" (čeká na schválení) | "returned" (vráceno k opravě)
    status: text("status").notNull().default("open"),
    doneAt: timestamp("done_at", { withTimezone: true }),
    doneBy: text("done_by"),
    // Práce 1.1 (migrace 0026) — zrušení: úkol se nikdy nemaže, jen označí.
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    cancelledBy: text("cancelled_by"),
    // Práce 2.0 (migrace 0027) — fotografie a schvalování vedoucím.
    photoRequirement: text("photo_requirement").notNull().default("none"), // "none" | "optional" | "required"
    requiresApproval: boolean("requires_approval").notNull().default(false),
    submittedAt: timestamp("submitted_at", { withTimezone: true }), // poslední odeslání ke kontrole
    submittedBy: text("submitted_by"),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    approvedBy: text("approved_by"),
    returnReason: text("return_reason"), // poslední důvod vrácení (celá historie je ve work_task_activity)
    // Lucie 11. 12. 2026 (migrace 0103): komu přijde upozornění při splnění — "jarin" | "lucie" | "oba".
    notifyOnDone: text("notify_on_done").notNull().default("jarin"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("work_tasks_assignee_status_idx").on(table.assigneeUserId, table.status, table.dueDate),
    check("work_tasks_priority_check", sql`${table.priority} IN ('normal','urgent')`),
    check("work_tasks_status_check", sql`${table.status} IN ('open','submitted','returned','done','cancelled')`),
    check("work_tasks_photo_requirement_check", sql`${table.photoRequirement} IN ('none','optional','required')`),
    check("work_tasks_submit_pair_check", sql`(${table.submittedAt} IS NULL) = (${table.submittedBy} IS NULL)`),
    check("work_tasks_approve_pair_check", sql`(${table.approvedAt} IS NULL) = (${table.approvedBy} IS NULL)`),
    check("work_tasks_submitted_status_check", sql`${table.status} <> 'submitted' OR ${table.submittedAt} IS NOT NULL`),
    check("work_tasks_returned_status_check", sql`${table.status} <> 'returned' OR ${table.returnReason} IS NOT NULL`),
    check("work_tasks_done_pair_check", sql`(${table.doneAt} IS NULL) = (${table.doneBy} IS NULL)`),
    check("work_tasks_done_status_check", sql`(${table.status} = 'done') = (${table.doneAt} IS NOT NULL)`),
    check("work_tasks_cancel_pair_check", sql`(${table.cancelledAt} IS NULL) = (${table.cancelledBy} IS NULL)`),
    check("work_tasks_cancel_status_check", sql`(${table.status} = 'cancelled') = (${table.cancelledAt} IS NOT NULL)`),
  ]
);

export const workTaskActivity = pgTable(
  "work_task_activity",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    taskId: uuid("task_id")
      .notNull()
      .references(() => workTasks.id),
    actorUserId: text("actor_user_id").notNull(),
    actorName: text("actor_name"),
    // "created" | "done" | "reopened" | Práce 1.1: "updated" | "priority_changed" | "reassigned" | "cancelled"
    kind: text("kind").notNull(),
    // Práce 1.1 — co se změnilo (from/to po polích, důvod zrušení).
    metadata: jsonb("metadata"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("work_task_activity_task_idx").on(table.taskId, table.createdAt),
    check(
      "work_task_activity_kind_check",
      sql`${table.kind} IN ('created','done','reopened','updated','priority_changed','reassigned','cancelled','photo_added','photo_removed','submitted','approved','returned')`
    ),
  ]
);

// Práce 2.0 (migrace 0027) — fotografie u úkolu. Soubor je v soukromém
// úložišti (Cloudflare R2, EU) pod náhodným klíčem; tady jen metadata.
// Nic se nemaže: odstranění před odesláním = deleted_at/by (objekt v
// úložišti se smaže hned), po odeslání/dokončení je fotka zamčená
// (locked_at) a zůstává jako doklad v historii.
export const workTaskPhotos = pgTable(
  "work_task_photos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    taskId: uuid("task_id")
      .notNull()
      .references(() => workTasks.id),
    storageKey: text("storage_key").notNull().unique(),
    contentType: text("content_type").notNull(), // vždy "image/jpeg" (po kontrole a vyčištění)
    sizeBytes: integer("size_bytes").notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    sha256: text("sha256").notNull(),
    uploadedBy: text("uploaded_by").notNull(),
    uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
    lockedAt: timestamp("locked_at", { withTimezone: true }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    deletedBy: text("deleted_by"),
  },
  (table) => [
    index("work_task_photos_task_idx").on(table.taskId, table.uploadedAt),
    check("work_task_photos_content_type_check", sql`${table.contentType} = 'image/jpeg'`),
    check("work_task_photos_delete_pair_check", sql`(${table.deletedAt} IS NULL) = (${table.deletedBy} IS NULL)`),
    check("work_task_photos_size_check", sql`${table.sizeBytes} > 0 AND ${table.sizeBytes} <= 4194304`),
  ]
);

// Karty spolupracovníků 1.0 — samostatná provozní karta člověka, který
// kombinuje práci placenou za výkon a provizní prodej svěřeného sortimentu.
// Není to zákaznická organizace ani strategický uzel Živé mapy firmy.
export const collaboratorCards = pgTable(
  "collaborator_cards",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    displayName: text("display_name").notNull(),
    assigneeUserId: text("assignee_user_id").unique(),
    supplierContactName: text("supplier_contact_name"),
    defaultCommissionPercent: integer("default_commission_percent").notNull().default(20),
    createdBy: text("created_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      "collaborator_cards_commission_percent_check",
      sql`${table.defaultCommissionPercent} BETWEEN 0 AND 100`
    ),
  ]
);

// Karta spolupracovnice — úprava/smazání zápisu práce (zadání Lucie
// Vymyslická přes Jaroslava 12. 11. 2026). `rewardType`/`rateKc` se ukládají
// NATRVALO k záznamu (sazba se časem mění a liší se příspěvek od
// příspěvku — žádné jedno pravidlo), aby šel vždy zpětně dohledat výpočet
// částky. „flat“ = starší záznamy odsud (jen ručně zapsaná částka, bez
// sazby) — nikdy se nedomýšlí sazba, kterou reálný zápis neměl. Mazání jen
// „soft“ (deleted_at/by), stejný vzor jako jinde v appce — nikdy hard delete.
export const WORK_REWARD_TYPES = ["hourly", "per_post", "flat"] as const;

export const collaboratorWorkEntries = pgTable(
  "collaborator_work_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cardId: uuid("card_id").notNull().references(() => collaboratorCards.id),
    description: text("description").notNull(),
    postCount: integer("post_count").notNull().default(1),
    durationMinutes: integer("duration_minutes").notNull(),
    rewardType: text("reward_type").notNull().default("flat"),
    rateKc: integer("rate_kc"),
    earnedKc: integer("earned_kc").notNull().default(0),
    occurredOn: date("occurred_on", { mode: "string" }).notNull(),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedBy: text("updated_by"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedBy: text("deleted_by"),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("collaborator_work_entries_card_date_idx").on(table.cardId, table.occurredOn),
    check("collaborator_work_entries_post_count_check", sql`${table.postCount} >= 0`),
    check("collaborator_work_entries_duration_check", sql`${table.durationMinutes} >= 0`),
    check("collaborator_work_entries_earned_check", sql`${table.earnedKc} >= 0`),
    check("collaborator_work_entries_reward_type_check", sql`${table.rewardType} IN ('hourly','per_post','flat')`),
    check("collaborator_work_entries_rate_consistent", sql`(${table.rewardType} = 'flat') = (${table.rateKc} IS NULL)`),
    check("collaborator_work_entries_rate_positive", sql`${table.rateKc} IS NULL OR ${table.rateKc} > 0`),
    check("collaborator_work_entries_deleted_consistent", sql`(${table.deletedAt} IS NULL) = (${table.deletedBy} IS NULL)`),
  ]
);

export const collaboratorProducts = pgTable(
  "collaborator_products",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cardId: uuid("card_id").notNull().references(() => collaboratorCards.id),
    name: text("name").notNull(),
    commissionPercent: integer("commission_percent").notNull().default(20),
    lowStockThreshold: integer("low_stock_threshold").notNull().default(10),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("collaborator_products_card_name_idx").on(table.cardId, table.name),
    check("collaborator_products_commission_check", sql`${table.commissionPercent} BETWEEN 0 AND 100`),
    check("collaborator_products_low_stock_check", sql`${table.lowStockThreshold} >= 0`),
  ]
);

export const collaboratorProductMovements = pgTable(
  "collaborator_product_movements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id").notNull().references(() => collaboratorProducts.id),
    kind: text("kind").notNull(), // "stock_in" | "sale" | "adjustment"
    quantity: integer("quantity").notNull(),
    unitSalePriceKc: integer("unit_sale_price_kc"),
    commissionPercentSnapshot: integer("commission_percent_snapshot"),
    commissionKc: integer("commission_kc").notNull().default(0),
    note: text("note"),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("collaborator_product_movements_product_date_idx").on(table.productId, table.occurredAt),
    check("collaborator_product_movements_kind_check", sql`${table.kind} IN ('stock_in','sale','adjustment')`),
    check("collaborator_product_movements_quantity_check", sql`${table.quantity} <> 0`),
    check("collaborator_product_movements_price_check", sql`${table.unitSalePriceKc} IS NULL OR ${table.unitSalePriceKc} >= 0`),
    check("collaborator_product_movements_commission_check", sql`${table.commissionKc} >= 0`),
  ]
);

// Jardova karta — evidence zákazníka a typu odměňování prodejce PŘED
// oslovením (Dohoda o odměňování prodejce ze dne 14. 11. 2026, bod 4).
// Jedna platná evidence na kontakt (provize se nesčítají). basis:
// "contract" = evidováno podle dohody před oslovením; "confirmed_at_signing" =
// rozpracovaný kontakt potvrzený při podpisu (bod 6). Nic se nemaže — zrušení
// nastaví cancelled_at.
export const sellerRewardAssignments = pgTable(
  "seller_reward_assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    leadId: uuid("lead_id").notNull().references(() => leads.id),
    sellerUserId: text("seller_user_id").notNull(),
    rewardType: text("reward_type").notNull(), // "new" | "renewed" | "upsell"
    basis: text("basis").notNull().default("contract"), // "contract" | "confirmed_at_signing"
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(),
    upsellProductIds: uuid("upsell_product_ids").array().notNull().default(sql`'{}'::uuid[]`),
    note: text("note"),
    recordedBy: text("recorded_by").notNull(),
    // Prodejce typ jen NAVRHUJE; počítá se až po potvrzení vedením (rozhodnutí
    // Jaroslava Vinera 15. 11. 2026). Zapíše-li typ přímo vedení, potvrzeno hned.
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    confirmedBy: text("confirmed_by"),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    cancelledBy: text("cancelled_by"),
  },
  (table) => [
    uniqueIndex("seller_reward_assignments_one_active").on(table.leadId).where(sql`${table.cancelledAt} IS NULL`),
    check("seller_reward_assignments_type_check", sql`${table.rewardType} IN ('new', 'renewed', 'upsell')`),
    check("seller_reward_assignments_basis_check", sql`${table.basis} IN ('contract', 'confirmed_at_signing')`),
    check("seller_reward_assignments_confirmed_pair", sql`(${table.confirmedAt} IS NULL) = (${table.confirmedBy} IS NULL)`),
    check(
      "seller_reward_assignments_upsell_products",
      sql`(${table.rewardType} = 'upsell') = (cardinality(${table.upsellProductIds}) > 0)`
    ),
  ]
);

// Svěřené peníze spolupracovníka (21. 11. 2026). Soukromé — vidí jen daný
// spolupracovník, vedení a Lucie; zapisují vedení a Lucie. Nic se nemaže:
// oprava = zrušení záznamu (cancelled_at) a nový záznam.
//   kind: "deposit" = vklad (svěřeno), "withdrawal" = jednorázová platba/výběr.
export const trustEntries = pgTable(
  "trust_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cardId: uuid("card_id").notNull().references(() => collaboratorCards.id),
    entryDate: date("entry_date", { mode: "string" }).notNull(),
    kind: text("kind").notNull(),
    amountKc: integer("amount_kc").notNull(),
    description: text("description").notNull(),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    cancelledBy: text("cancelled_by"),
  },
  (table) => [
    index("trust_entries_card_date_idx").on(table.cardId, table.entryDate),
    check("trust_entries_kind_check", sql`${table.kind} IN ('deposit', 'withdrawal')`),
    check("trust_entries_amount_check", sql`${table.amountKc} > 0`),
  ]
);

// Pravidelná platba ze svěřených peněz: odečítá se automaticky
// k danému dni každého měsíce od start_month (YYYY-MM) do end_month včetně
// (NULL = bez konce, dokud peníze stačí). Změna výše = ukončit pravidlo
// a založit nové od dalšího měsíce — historie zůstane.
export const trustRecurring = pgTable(
  "trust_recurring",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cardId: uuid("card_id").notNull().references(() => collaboratorCards.id),
    label: text("label").notNull(),
    amountKc: integer("amount_kc").notNull(),
    dayOfMonth: integer("day_of_month").notNull(),
    startMonth: text("start_month").notNull(),
    endMonth: text("end_month"),
    note: text("note"),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("trust_recurring_card_idx").on(table.cardId),
    check("trust_recurring_amount_check", sql`${table.amountKc} > 0`),
    check("trust_recurring_day_check", sql`${table.dayOfMonth} BETWEEN 1 AND 28`),
    check("trust_recurring_months_check", sql`${table.startMonth} ~ '^[0-9]{4}-(0[1-9]|1[0-2])$' AND (${table.endMonth} IS NULL OR (${table.endMonth} ~ '^[0-9]{4}-(0[1-9]|1[0-2])$' AND ${table.endMonth} >= ${table.startMonth}))`),
  ]
);

// Vlastní prodeje prodejce (Jarda, rozhodnutí Jaroslava Vinera 2. 12. 2026):
// Jarda zapíše, co sám prodal (Begina, kapsička…); zákazník platí Begině nebo
// v bistru (Jarda peníze nedrží). Prodej se hned odepíše ze skladu (u balení
// s hlídaným počtem kusů — stock_deducted = kolik se skutečně odepsalo), odměna
// (10 %) se počítá jen z prodejů potvrzených vedením. Zamítnutí, stažení nebo
// zrušení (rejected_at — i u potvrzeného prodeje, oprava chyby) vrátí
// kusy na sklad. Nic se nemaže.
export const sellerSales = pgTable(
  "seller_sales",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sellerUserId: text("seller_user_id").notNull(),
    soldOn: date("sold_on", { mode: "string" }).notNull(),
    variantId: uuid("variant_id").references(() => productVariants.id),
    itemName: text("item_name").notNull(),
    quantity: integer("quantity").notNull(),
    unitPriceKc: integer("unit_price_kc").notNull(),
    totalKc: integer("total_kc").notNull(),
    paidTo: text("paid_to").notNull(), // "begina" | "bistro"
    leadId: uuid("lead_id").references(() => leads.id),
    customerNote: text("customer_note"),
    note: text("note"),
    stockDeducted: integer("stock_deducted").notNull().default(0),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    confirmedBy: text("confirmed_by"),
    rejectedAt: timestamp("rejected_at", { withTimezone: true }),
    rejectedBy: text("rejected_by"),
  },
  (table) => [
    index("seller_sales_seller_date_idx").on(table.sellerUserId, table.soldOn),
    check("seller_sales_quantity_check", sql`${table.quantity} > 0`),
    check("seller_sales_price_check", sql`${table.unitPriceKc} >= 0 AND ${table.totalKc} = ${table.unitPriceKc} * ${table.quantity}`),
    check("seller_sales_paid_to_check", sql`${table.paidTo} IN ('begina', 'bistro')`),
    check("seller_sales_stock_check", sql`${table.stockDeducted} >= 0 AND ${table.stockDeducted} <= ${table.quantity}`),
  ]
);

// Požadavky týmu pro vedení (Jaroslav Viner 2. 12. 2026): kdo z týmu něco
// potřebuje (Jarda typicky přes svého Clauda — konektor MojeBegina), zadá
// požadavek; Viner a Lucie dostanou upozornění v MojeBegina a e-mail, jejich
// asistent ho vidí (list_requests, my_overview). Vyřízení / zamítnutí se
// oznámí zpět žadateli. Nic se nemaže.
export const teamRequests = pgTable(
  "team_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    requesterUserId: text("requester_user_id").notNull(),
    requesterName: text("requester_name").notNull(),
    title: text("title").notNull(),
    body: text("body"),
    leadId: uuid("lead_id").references(() => leads.id),
    via: text("via").notNull().default("app"), // "app" | "assistant"
    status: text("status").notNull().default("open"), // "open" | "done" | "declined"
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    resolvedBy: text("resolved_by"),
    resolvedByName: text("resolved_by_name"),
    resolutionNote: text("resolution_note"),
  },
  (table) => [
    index("team_requests_status_created_idx").on(table.status, table.createdAt),
    index("team_requests_requester_idx").on(table.requesterUserId, table.createdAt),
    check("team_requests_status_check", sql`${table.status} IN ('open', 'done', 'declined')`),
    check("team_requests_via_check", sql`${table.via} IN ('app', 'assistant')`),
    check("team_requests_resolved_check", sql`(${table.status} = 'open') = (${table.resolvedAt} IS NULL)`),
  ]
);

export const collaboratorPayouts = pgTable(
  "collaborator_payouts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cardId: uuid("card_id").notNull().references(() => collaboratorCards.id),
    amountKc: integer("amount_kc").notNull(),
    note: text("note"),
    paidAt: timestamp("paid_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("collaborator_payouts_card_date_idx").on(table.cardId, table.paidAt),
    check("collaborator_payouts_amount_check", sql`${table.amountKc} > 0`),
  ]
);


// Security Phase 22 (Sklad 1.0 — bezpečný základ) — schváleno vedením
// 9.–10. 10. 2026, viz audit "MojeBegina – skladové hospodářství 1.0".
// Tahle etapa je ČISTĚ datový/účetní základ (lokace, dodavatelé, karty,
// ruční příjemky, atomické potvrzení/storno) — focení, Vercel Blob a
// OCR/AI jsou výslovně odloženy na další etapu a nic v tomhle souboru na
// ně nezávisí (viz lib/data/skladExtraction.ts — jen rozhraní, žádná
// implementace).
//
// "Budoucí receptury, výroba a sklad budou ukazovat NA tyto tabulky, ne
// naopak" (komentář u productCategories výš) — stock_items je proto NOVÝ,
// odlišný koncept od products/productVariants (nakoupená surovina/zboží/
// materiál, ne prodejní katalog), s nepovinnou vazbou tam, kde nakoupená
// položka skutečně JE prodejní zboží z e-shopu. Žádný duplicitní katalog.

// Skladové lokace — MVP má jednu výchozí (seedovanou v migraci), ale
// schéma musí bez další migrace unést výrobu/bistro/chladicí sklad/Farmu
// Hole. `code` je stabilní strojový klíč (ne `name`, který se může
// přejmenovat), format-checked jako jinde v projektu.
export const stockLocations = pgTable(
  "stock_locations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("stock_locations_code_key").on(table.code),
    check("stock_locations_code_format", sql`${table.code} ~ '^[a-z][a-z0-9_]*$'`),
  ]
);

// Dodavatelé — minimální tabulka už v MVP (schváleno explicitně, revize
// návrhu). IČO je silný identifikátor (unikátní, pokud vyplněné);
// normalizovaný název je jen fallback dedup klíč, POUZE pokud IČO chybí —
// stejný vzor jako invoiceCustomers (kind="company", ico/email partial
// unique indexy) o pár set řádků výš.
export const suppliers = pgTable(
  "suppliers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    nameNormalized: text("name_normalized").notNull(),
    ico: text("ico"),
    dic: text("dic"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("suppliers_ico_key").on(table.ico).where(sql`${table.ico} IS NOT NULL`),
    uniqueIndex("suppliers_name_normalized_key").on(table.nameNormalized).where(sql`${table.ico} IS NULL`),
    check("suppliers_ico_format", sql`${table.ico} IS NULL OR ${table.ico} ~ '^[0-9]{8}$'`),
  ]
);

// Skladové karty. `kind` = PŘESNĚ stejné hodnoty jako goodsReceiptLines.lineKind MINUS
// "non_stock_private" (soukromá/nefiremní položka se do skladu nikdy
// nezapisuje, nemá tedy ani kartu). `linkedProductVariantId` je
// nepovinná vazba na prodejní katalog (viz komentář výš) — jen tam, kde
// nakoupené zboží JE k dalšímu prodeji.
export const STOCK_ITEM_KINDS = ["stock_material", "resale_goods", "operating_supply"] as const;

export const stockItems = pgTable(
  "stock_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    canonicalUnit: text("canonical_unit").notNull(), // "ks" | "l" | "kg" | "m" | …
    kind: text("kind").notNull(),
    linkedProductVariantId: uuid("linked_product_variant_id").references(() => productVariants.id, {
      onDelete: "set null",
    }),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("stock_items_kind_check", sql`${table.kind} IN ('stock_material','resale_goods','operating_supply')`),
    check("stock_items_canonical_unit_format", sql`${table.canonicalUnit} ~ '^[a-z][a-z0-9_]*$'`),
  ]
);

// Mapování dodavatelské položky → skladová karta, zapamatované z prvního
// ručního přiřazení (schváleno — "nikdy nic neslučuje sama", jen
// zrychluje opakovaný výskyt). PRIMÁRNÍ klíč je supplier_id +
// supplier_item_code (skutečné číslo zboží/EAN/SKU) — normalizovaný popis
// je jen FALLBACK, použitý výhradně když kód na dokladu chybí (revize
// návrhu, bod 4). `unitsPerPackage` je konverzní faktor z dokladu (např.
// "6 kusů v balení" u Makra) — schválený vzor, ne odhad.
export const supplierItemMappings = pgTable(
  "supplier_item_mappings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    supplierId: uuid("supplier_id")
      .notNull()
      .references(() => suppliers.id, { onDelete: "restrict" }),
    supplierItemCode: text("supplier_item_code"),
    descriptionNormalized: text("description_normalized"),
    stockItemId: uuid("stock_item_id")
      .notNull()
      .references(() => stockItems.id, { onDelete: "restrict" }),
    unitsPerPackage: numeric("units_per_package", { precision: 14, scale: 6, mode: "number" }).notNull(),
    packageUnitLabel: text("package_unit_label"),
    lineKind: text("line_kind").notNull(),
    createdByUserId: text("created_by_user_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("supplier_item_mappings_by_code_key")
      .on(table.supplierId, table.supplierItemCode)
      .where(sql`${table.supplierItemCode} IS NOT NULL`),
    uniqueIndex("supplier_item_mappings_by_description_key")
      .on(table.supplierId, table.descriptionNormalized)
      .where(sql`${table.supplierItemCode} IS NULL AND ${table.descriptionNormalized} IS NOT NULL`),
    check(
      "supplier_item_mappings_line_kind_check",
      sql`${table.lineKind} IN ('stock_material','resale_goods','operating_supply','non_stock_private')`
    ),
    check("supplier_item_mappings_units_positive", sql`${table.unitsPerPackage} > 0`),
    check(
      "supplier_item_mappings_has_key",
      sql`${table.supplierItemCode} IS NOT NULL OR ${table.descriptionNormalized} IS NOT NULL`
    ),
  ]
);

// Příjemka — hlavička. `status`: draft → confirmed → voided, nikdy zpět
// (vynucuje datová vrstva, ne DB). `supplierNameSnapshot` je text PŘESNĚ
// tak, jak byl na dokladu/zadaný — dodavatel (supplierId) se může později
// přejmenovat, snapshot ne (revize návrhu, bod 2). `extractionStatus`
// zůstává pro ruční příjemky (tahle etapa) vždy 'not_applicable' — AI
// vytěžování přijde až v další etapě (lib/data/skladExtraction.ts).
export const goodsReceipts = pgTable(
  "goods_receipts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // NULL = dodavatel zatím neznámý — příjemka se smí založit i bez něj
    // (fotka jde první, appka ho dohledá/založí podle vytěžení, viz
    // resolveSupplierId v skladExtraction.ts). Draft bez dodavatele nejde
    // potvrdit (blocker "no_supplier", skladConfirmationChecks.ts) — jen
    // založit a vyfotit.
    supplierId: uuid("supplier_id").references(() => suppliers.id, { onDelete: "restrict" }),
    // Placeholder text, dokud supplierId je NULL (DRAFT_SUPPLIER_PLACEHOLDER,
    // sklad.ts) — sloupec zůstává NOT NULL, aby žádné zobrazení v appce
    // nemuselo nově řešit null (karty příjemek, nadpis detailu…).
    supplierNameSnapshot: text("supplier_name_snapshot").notNull(),
    stockLocationId: uuid("stock_location_id")
      .notNull()
      .references(() => stockLocations.id, { onDelete: "restrict" }),
    documentNumber: text("document_number"),
    documentDate: date("document_date", { mode: "string" }),
    dueDate: date("due_date", { mode: "string" }),
    paymentMethod: text("payment_method"), // volný text — různí dodavatelé, žádný enum zatím
    totalWithoutVatHal: bigint("total_without_vat_hal", { mode: "number" }),
    totalVatHal: bigint("total_vat_hal", { mode: "number" }),
    totalWithVatHal: bigint("total_with_vat_hal", { mode: "number" }),
    // Celková částka s DPH, jak stojí NA DOKLADU (z vytěžení nebo ručně) —
    // nezávislá na součtu řádků výš; potvrzení je porovná a nesoulad musí
    // výslovně odsouhlasit člověk. NULL = na dokladu nenalezena.
    documentTotalWithVatHal: bigint("document_total_with_vat_hal", { mode: "number" }),
    status: text("status").notNull().default("draft"), // "draft" | "confirmed" | "voided"
    extractionStatus: text("extraction_status").notNull().default("not_applicable"),
    extractionRaw: jsonb("extraction_raw"),
    // "Znovu přečíst doklad" (opakované AI vytěžení draft příjemky, co už
    // může mít řádky) — ZCELA NEZÁVISLÉ na extractionStatus/extractionRaw
    // výš, aby chyba nebo probíhající nové čtení nikdy nemohlo poškodit
    // nebo jen signalizovat změnu u už existujících řádků. Nový výsledek
    // čeká v reextractionRaw ve stavu 'ready' k porovnání — teprve
    // explicitní převzetí (acceptGoodsReceiptReextraction, sklad.ts)
    // přepíše goods_receipt_lines a vrátí stav na 'none'. Selhání
    // (truncatedReextractionResult/markReextractionFailed, skladExtraction.ts)
    // nechá 'failed' a NEZAPISUJE nic do extractionStatus ani lines.
    reextractionStatus: text("reextraction_status").notNull().default("none"),
    reextractionRaw: jsonb("reextraction_raw"),
    reextractionClaimedAt: timestamp("reextraction_claimed_at", { withTimezone: true }),
    createdByUserId: text("created_by_user_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    confirmedByUserId: text("confirmed_by_user_id"),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    voidedByUserId: text("voided_by_user_id"),
    voidedAt: timestamp("voided_at", { withTimezone: true }),
    voidReason: text("void_reason"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("goods_receipts_supplier_document_idx").on(table.supplierId, table.documentNumber),
    // Tvrdá DB pojistka proti dvojímu potvrzení TÉHOŽ dokladu: dodavatel +
    // číslo + datum + celková částka (součet řádků při potvrzení). Samotné
    // číslo nestačí — pokladní účtenky čísla opakují (nový den, nová
    // pokladna); shoda jen čísla, nebo jen data a částky je proto VAROVÁNÍ,
    // které musí výslovně odsouhlasit člověk (confirmGoodsReceipt). Platí
    // jen mezi POTVRZENÝMI příjemkami — oprava jde přes storno původní a
    // potvrzení nové náhrady, ne přes bypass flag. Doklad bez data index
    // nepokryje (NULL); tam drží úplnou shodu kontrola při potvrzení.
    uniqueIndex("goods_receipts_confirmed_document_once_key")
      .on(table.supplierId, table.documentNumber, table.documentDate, table.totalWithVatHal)
      .where(
        sql`${table.status} = 'confirmed' AND ${table.documentNumber} IS NOT NULL AND ${table.documentDate} IS NOT NULL`
      ),
    check("goods_receipts_status_check", sql`${table.status} IN ('draft','confirmed','voided')`),
    check(
      "goods_receipts_document_total_nonnegative",
      sql`${table.documentTotalWithVatHal} IS NULL OR ${table.documentTotalWithVatHal} >= 0`
    ),
    check(
      "goods_receipts_extraction_status_check",
      sql`${table.extractionStatus} IN ('not_applicable','pending','succeeded','failed','needs_review')`
    ),
    // "Znovu přečíst doklad": 'none' (nic neběží/nečeká) → 'pending'
    // (claim, AI volání běží) → 'ready' (nový výsledek čeká na porovnání
    // a explicitní převzetí/zahození) nebo 'failed' (chyba, zpátky na
    // 'none' smí jen nové spuštění). Nikdy nenahrazuje extractionStatus.
    check("goods_receipts_reextraction_status_check", sql`${table.reextractionStatus} IN ('none','pending','ready','failed')`),
    check(
      "goods_receipts_confirmed_pair_check",
      sql`(${table.confirmedByUserId} IS NULL) = (${table.confirmedAt} IS NULL)`
    ),
    check("goods_receipts_voided_pair_check", sql`(${table.voidedByUserId} IS NULL) = (${table.voidedAt} IS NULL)`),
    check("goods_receipts_voided_has_reason", sql`${table.voidedAt} IS NULL OR ${table.voidReason} IS NOT NULL`),
    // Post-implementační audit (druhé kolo, empiricky nalezeno nad PGlite,
    // ne jen staticky) — PŮVODNÍ dvousměrná rovnost "status='confirmed' ⟺
    // confirmed_at IS NOT NULL" byla chybná: storno POTVRZENÉ příjemky
    // záměrně nemaže confirmed_at (zůstává historický záznam, KDY byla
    // potvrzena, před stornem) — status se změní na 'voided', ale
    // confirmed_at zůstává vyplněné, což dvousměrnou rovnost porušuje a
    // voidGoodsReceipt by na reálné DB vždy spadl na porušení CHECKu.
    // Oprava: jednosměrná implikace — potvrzeno VYŽADUJE časové razítko,
    // ale časové razítko NEVYŽADUJE aktuální stav 'confirmed' (umožňuje mu
    // přežít přechod do 'voided').
    check(
      "goods_receipts_confirmed_status_check",
      sql`${table.status} <> 'confirmed' OR ${table.confirmedAt} IS NOT NULL`
    ),
    check("goods_receipts_voided_status_check", sql`(${table.status} = 'voided') = (${table.voidedAt} IS NOT NULL)`),
  ]
);

// Jedna příjemka může mít VÍC dokumentů (faktura + samostatný dodací list)
// — vazba proto vede odtud na goods_receipts, ne naopak (revize návrhu,
// bod 3). `kind` zahrnuje "invoice_delivery_note" pro dodavatele (Makro),
// co fakturu a dodací list kombinují do jednoho dokumentu. Tahle etapa
// (bez uploadu) do téhle tabulky nic nezapisuje — existuje pro příští
// etapu, beze změny účetní logiky.
export const goodsReceiptDocuments = pgTable(
  "goods_receipt_documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    receiptId: uuid("receipt_id")
      .notNull()
      .references(() => goodsReceipts.id, { onDelete: "restrict" }),
    kind: text("kind").notNull(), // "invoice" | "receipt" | "delivery_note" | "invoice_delivery_note"
    position: integer("position").notNull().default(0),
    uploadedByUserId: text("uploaded_by_user_id").notNull(),
    uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("goods_receipt_documents_receipt_idx").on(table.receiptId, table.position),
    check(
      "goods_receipt_documents_kind_check",
      sql`${table.kind} IN ('invoice','receipt','delivery_note','invoice_delivery_note')`
    ),
  ]
);

// Jeden dokument může mít víc stran, pořadí jednoznačné přes
// (document_id, page_number). `sha256` je základ pro duplicitní ochranu
// (viz trigger na konci migrace 0023, revize návrhu bod 6) — index tady,
// skutečná "nesmí vzniknout druhý AKTIVNÍ doklad" kontrola běží jako
// databázová pojistka (trigger), ne jen tady v indexu. "Aktivní" = draft
// NEBO confirmed (jen voided je vyloučené) — post-implementační audit,
// bod 7: duplicita nesmí vzniknout ani vůči už POTVRZENÉ příjemce, ne jen
// mezi dvěma drafty.
export const goodsReceiptDocumentPages = pgTable(
  "goods_receipt_document_pages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => goodsReceiptDocuments.id, { onDelete: "restrict" }),
    pageNumber: integer("page_number").notNull(),
    storageKey: text("storage_key").notNull(),
    sha256: text("sha256").notNull(),
    mimeType: text("mime_type").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("goods_receipt_document_pages_order_key").on(table.documentId, table.pageNumber),
    index("goods_receipt_document_pages_sha256_idx").on(table.sha256),
    check("goods_receipt_document_pages_page_number_positive", sql`${table.pageNumber} > 0`),
  ]
);

// Řádek příjemky. Rozlišuje skutečné číslo zboží (supplierItemCode) od
// NEZNÁMÉHO pomocného dodavatelského kódu (supplierAuxiliaryCode, např.
// Makro 23/6) — ten se nikdy nepoužívá jako DPH ani jako identifikátor
// (revize návrhu, bod 4). Množství: rawPackageQuantity (kolik balení/MJ
// bylo na dokladu) × rawUnitsPerPackage (kolik kanonických jednotek je
// v balení) = normalizedQuantity — obě raw hodnoty se zachovávají pro
// audit nezávisle na výsledku (revize návrhu, bod 5). Ceny: jednotková
// cena je numeric (Kč, ne haléře) s dostatečnou přesností pro vážené zboží
// a dodavatelské jednotkové ceny na víc než 2 desetinná místa; VÝSLEDNÉ
// částky zůstávají bigint haléře jako jinde v projektu (payments.amountHal).
// computedVatRatePercent je vždy DOPOČÍTANÁ z částek (cena s DPH / cena
// bez DPH − 1), nikdy přečtená z nejasného sloupce — viz reálný nález na
// faktuře Makro, kde sloupec vedle ceny byl kód oddělení, ne sazba DPH.
export const goodsReceiptLines = pgTable(
  "goods_receipt_lines",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    receiptId: uuid("receipt_id")
      .notNull()
      .references(() => goodsReceipts.id, { onDelete: "restrict" }),
    position: integer("position").notNull(),
    rawDescription: text("raw_description").notNull(),
    supplierItemCode: text("supplier_item_code"),
    supplierAuxiliaryCode: text("supplier_auxiliary_code"),
    rawPackageQuantity: numeric("raw_package_quantity", { precision: 14, scale: 6, mode: "number" }).notNull(),
    rawUnitsPerPackage: numeric("raw_units_per_package", { precision: 14, scale: 6, mode: "number" }).notNull(),
    rawUnit: text("raw_unit").notNull(),
    normalizedQuantity: numeric("normalized_quantity", { precision: 14, scale: 6, mode: "number" }).notNull(),
    normalizedUnit: text("normalized_unit").notNull(),
    unitPriceWithoutVat: numeric("unit_price_without_vat", { precision: 14, scale: 6, mode: "number" }).notNull(),
    totalWithoutVatHal: bigint("total_without_vat_hal", { mode: "number" }).notNull(),
    vatHal: bigint("vat_hal", { mode: "number" }).notNull(),
    totalWithVatHal: bigint("total_with_vat_hal", { mode: "number" }).notNull(),
    computedVatRatePercent: numeric("computed_vat_rate_percent", {
      precision: 6,
      scale: 3,
      mode: "number",
    }).notNull(),
    vatConfirmed: boolean("vat_confirmed").notNull().default(false),
    stockItemId: uuid("stock_item_id").references(() => stockItems.id, { onDelete: "restrict" }),
    lineKind: text("line_kind").notNull(),
    mappingSource: text("mapping_source"), // "auto" | "manual" | NULL (zatím nenamapováno)
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("goods_receipt_lines_position_key").on(table.receiptId, table.position),
    index("goods_receipt_lines_stock_item_idx").on(table.stockItemId),
    check(
      "goods_receipt_lines_line_kind_check",
      sql`${table.lineKind} IN ('stock_material','resale_goods','operating_supply','non_stock_private')`
    ),
    check(
      "goods_receipt_lines_mapping_source_check",
      sql`${table.mappingSource} IS NULL OR ${table.mappingSource} IN ('auto','manual')`
    ),
    check(
      "goods_receipt_lines_total_consistent",
      sql`${table.totalWithVatHal} = ${table.totalWithoutVatHal} + ${table.vatHal}`
    ),
    check("goods_receipt_lines_amounts_nonnegative", sql`${table.totalWithoutVatHal} >= 0 AND ${table.vatHal} >= 0`),
    check(
      "goods_receipt_lines_quantities_positive",
      sql`${table.rawPackageQuantity} > 0 AND ${table.rawUnitsPerPackage} > 0 AND ${table.normalizedQuantity} > 0`
    ),
    check(
      "goods_receipt_lines_non_stock_has_no_item",
      sql`${table.lineKind} <> 'non_stock_private' OR ${table.stockItemId} IS NULL`
    ),
  ]
);

// Skladový pohyb — append-only ledger, NIKDY update/delete (revize návrhu,
// bod 7). Storno vytváří NOVÝ pohyb s opačným směrem a correctsMovementId
// ukazujícím na původní (stejný vzor jako payments.refundOfPaymentId) —
// databázová pojistka proti dvojímu stornu stejného pohybu je
// uniqueIndex níž (ne jen status na goods_receipts). Zůstatek se počítá
// za kombinaci (stock_item_id, stock_location_id) — viz stockItemBalances
// pohled na konci souboru — nikdy jen globálně za položku (revize návrhu,
// bod 1).
export const stockMovements = pgTable(
  "stock_movements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    stockItemId: uuid("stock_item_id")
      .notNull()
      .references(() => stockItems.id, { onDelete: "restrict" }),
    stockLocationId: uuid("stock_location_id")
      .notNull()
      .references(() => stockLocations.id, { onDelete: "restrict" }),
    receiptId: uuid("receipt_id").references(() => goodsReceipts.id, { onDelete: "restrict" }),
    receiptLineId: uuid("receipt_line_id").references(() => goodsReceiptLines.id, { onDelete: "restrict" }),
    direction: text("direction").notNull(), // "in" | "out"
    quantity: numeric("quantity", { precision: 14, scale: 6, mode: "number" }).notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().defaultNow(),
    recordedByUserId: text("recorded_by_user_id").notNull(),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(),
    correctsMovementId: uuid("corrects_movement_id").references((): AnyPgColumn => stockMovements.id, {
      onDelete: "restrict",
    }),
    reason: text("reason"),
  },
  (table) => [
    index("stock_movements_item_location_idx").on(table.stockItemId, table.stockLocationId),
    index("stock_movements_receipt_idx").on(table.receiptId),
    uniqueIndex("stock_movements_corrects_once_key")
      .on(table.correctsMovementId)
      .where(sql`${table.correctsMovementId} IS NOT NULL`),
    check("stock_movements_direction_check", sql`${table.direction} IN ('in','out')`),
    check("stock_movements_quantity_positive", sql`${table.quantity} > 0`),
    check("stock_movements_correction_has_reason", sql`${table.correctsMovementId} IS NULL OR ${table.reason} IS NOT NULL`),
    check("stock_movements_not_self_corrected", sql`${table.correctsMovementId} IS DISTINCT FROM ${table.id}`),
  ]
);

// Audit log příjemky — stejný vzor jako order_activity/lead_activity.
export const goodsReceiptActivity = pgTable(
  "goods_receipt_activity",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    receiptId: uuid("receipt_id")
      .notNull()
      .references(() => goodsReceipts.id, { onDelete: "restrict" }),
    actorType: text("actor_type").notNull().default("user"), // "user" | "system"
    authorUserId: text("author_user_id"),
    authorName: text("author_name"),
    kind: text("kind").notNull(), // "created" | "line_added" | "line_mapped" | "confirmed" | "voided"
    body: text("body"),
    metadata: jsonb("metadata"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("goods_receipt_activity_receipt_idx").on(table.receiptId, table.createdAt),
    check("goods_receipt_activity_actor_type_check", sql`${table.actorType} IN ('user','system')`),
    check(
      "goods_receipt_activity_user_has_author",
      sql`${table.actorType} <> 'user' OR ${table.authorUserId} IS NOT NULL`
    ),
  ]
);

// Zůstatek za (stock_item_id, stock_location_id) — POHLED, ne ukládaný
// sloupec, stejný vzor jako orderPaymentBalance výš. Definice (CREATE
// VIEW) je ručně připsaná v migraci 0023 za vygenerovanými tabulkami —
// `.existing()` říká Drizzle Kitu, ať ji nespravuje jako tabulku.
export const stockItemBalances = pgView("stock_item_balances", {
  stockItemId: uuid("stock_item_id").notNull(),
  stockLocationId: uuid("stock_location_id").notNull(),
  currentQuantity: numeric("current_quantity", { precision: 18, scale: 6, mode: "number" }).notNull(),
}).existing();

// Karta výroby (Petr Königsberg — kuchař, výroba) — stejný vzor jako
// collaboratorCards výš, bez provizních polí (výroba nic neprodává).
// Fronta k výrobě i stav surovin se čtou ze stávajících dat (orders/
// order_items, stock_items/stock_item_balances) — jediná nová potřeba
// zápisu je žádost o doplnění/přípravu suroviny.
export const productionCards = pgTable(
  "production_cards",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    displayName: text("display_name").notNull(),
    assigneeUserId: text("assignee_user_id").unique(),
    createdBy: text("created_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  }
);

// Žádost o doplnění/přípravu suroviny — volitelně na konkrétní skladovou
// kartu (stock_items, kind "stock_material"); bez ní jde jen o text pro
// surovinu, která ve skladu ještě není. `resolved*` vyplní jen admin.
export const productionStockRequests = pgTable(
  "production_stock_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cardId: uuid("card_id")
      .notNull()
      .references(() => productionCards.id),
    stockItemId: uuid("stock_item_id").references(() => stockItems.id, { onDelete: "set null" }),
    note: text("note").notNull(),
    status: text("status").notNull().default("open"), // "open" | "done"
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    resolvedBy: text("resolved_by"),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  },
  (table) => [
    index("production_stock_requests_card_status_idx").on(table.cardId, table.status, table.createdAt),
    check("production_stock_requests_status_check", sql`${table.status} IN ('open','done')`),
    check(
      "production_stock_requests_resolved_consistent",
      sql`(${table.status} = 'done') = (${table.resolvedAt} IS NOT NULL)`
    ),
  ]
);

// Předplatná webového push oznámení (zadání Jaroslav 12. 11. 2026 — ranní
// upozornění na domluvené hovory). Jeden prohlížeč/telefon = jeden řádek;
// endpoint je od prohlížeče jedinečný, takže opakované přihlášení ze
// STEJNÉHO telefonu přepíše klíče, ne založí duplicitu. Víc telefonů na
// jednoho uživatele je v pořádku (víc řádků se stejným user_id).
export const pushSubscriptions = pgTable(
  "push_subscriptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull(),
    endpoint: text("endpoint").notNull(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("push_subscriptions_endpoint_key").on(table.endpoint),
    index("push_subscriptions_user_idx").on(table.userId),
  ]
);

// EKONOMIKA 1.0 (15. 11. 2026) — příjmy a náklady firmy. Jedna tabulka,
// kind = 'income' | 'cost'. Vidí a zapisují jen Jaroslav a Lucie
// (isInvoiceIssuer). source: 'manual' (formulář), 'import' (staré řádky
// z Google tabulek), 'idoklad' (faktura); source_ref drží původ řádku,
// aby se nic nezapsalo dvakrát. Mazání je měkké (deleted_at).
export const economyEntries = pgTable(
  "economy_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kind: text("kind").notNull(),
    entryDate: date("entry_date", { mode: "string" }).notNull(),
    title: text("title").notNull(),
    counterparty: text("counterparty"),
    amountHal: bigint("amount_hal", { mode: "number" }).notNull(),
    amountNoShippingHal: bigint("amount_no_shipping_hal", { mode: "number" }),
    paymentForm: text("payment_form"),
    invoiceNumber: text("invoice_number"),
    note: text("note"),
    source: text("source").notNull().default("manual"),
    sourceRef: text("source_ref"),
    createdByUserId: text("created_by_user_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    unique("economy_entries_source_ref_key").on(table.source, table.sourceRef),
    index("economy_entries_kind_date_idx").on(table.kind, table.entryDate),
    check("economy_entries_kind_check", sql`${table.kind} IN ('income','cost')`),
  ]
);

// DOKLADY (Lucie 19. 11. 2026, migrace 0057) — PDF / fotky dokladů nákladů
// v privátním Blobu (storage_key = pathname, nikdy veřejná URL), po
// měsících; entry_id = přiřazený řádek Ekonomiky (NULL = nepřiřazený).
// Mazání jen měkké (deleted_at).
export const economyDocuments = pgTable(
  "economy_documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entryId: uuid("entry_id").references(() => economyEntries.id, { onDelete: "set null" }),
    month: text("month").notNull(),
    storageKey: text("storage_key").notNull(),
    filename: text("filename").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    sha256: text("sha256").notNull(),
    uploadedByUserId: text("uploaded_by_user_id"),
    uploadedByName: text("uploaded_by_name"),
    uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    unique("economy_documents_storage_key_key").on(table.storageKey),
    index("economy_documents_month_idx").on(table.month),
    index("economy_documents_entry_idx").on(table.entryId),
    check("economy_documents_month_check", sql`${table.month} ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'`),
  ]
);

// EKONOMIKA 1.1 (17. 11. 2026) — historie úprav a smazání řádků Ekonomiky
// (kdo, kdy, co: stará a nová hodnota, u smazání důvod), aby šlo cokoli
// dohledat a vrátit. Jen přibývá, nic se v ní nemění ani nemaže.
export const economyEntryChanges = pgTable(
  "economy_entry_changes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entryId: uuid("entry_id")
      .notNull()
      .references(() => economyEntries.id, { onDelete: "restrict" }),
    action: text("action").notNull(),
    changes: jsonb("changes").notNull(),
    reason: text("reason"),
    source: text("source").notNull().default("agent"),
    changedByUserId: text("changed_by_user_id"),
    changedByName: text("changed_by_name"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("economy_entry_changes_entry_idx").on(table.entryId, table.createdAt),
    check("economy_entry_changes_action_check", sql`${table.action} IN ('update','delete')`),
  ]
);

// MĚŘENÍ E-SHOPU 1.0 (15. 11. 2026) — anonymní denní počítadla kroků nákupu
// (návštěva → produkt → košík → pokladna). Jen součty po dnech: žádná IP
// adresa, žádný identifikátor návštěvníka, nic se neukládá do zařízení.
export const eshopFunnelDaily = pgTable(
  "eshop_funnel_daily",
  {
    day: date("day", { mode: "string" }).notNull(),
    step: text("step").notNull(),
    count: integer("count").notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.day, table.step] })]
);

// RECEPTURY A NÁKLADY 1.0 (16. 11. 2026) — přesné složení výrobků na 3l
// dávku, ceník surovin a obalů a z něj počítané náklady a marže. Přístup
// JEN Jaroslav a Lucie (isInvoiceIssuer); receptury jsou výrobní tajemství
// a samotná data (množství) se do repozitáře neukládají — nahrávají se
// skriptem přímo do databáze. Cena v ceníku je jedna pro všechny receptury:
// po její změně se přepočítají všechny výrobky.
export const recipeIngredients = pgTable(
  "recipe_ingredients",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kind: text("kind").notNull(),
    code: text("code").notNull().unique("recipe_ingredients_code_key"),
    name: text("name").notNull(),
    priceUnit: text("price_unit").notNull(),
    priceKc: numeric("price_kc", { precision: 12, scale: 4 }).notNull(),
    note: text("note"),
    updatedByUserId: text("updated_by_user_id"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("recipe_ingredients_kind_check", sql`${table.kind} IN ('surovina','obal')`),
    check("recipe_ingredients_unit_check", sql`${table.priceUnit} IN ('kg','l','ks','kapka')`),
    check("recipe_ingredients_price_check", sql`${table.priceKc} >= 0`),
  ]
);

export const recipes = pgTable("recipes", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique("recipes_slug_key"),
  category: text("category").notNull(),
  name: text("name").notNull(),
  batchMl: integer("batch_ml").notNull(),
  note: text("note"),
  archived: boolean("archived").notNull().default(false),
  sort: integer("sort").notNull().default(0),
  // postup a kontrolní body výroby (0070, Lucie 27. 11. 2026)
  procedureSteps: text("procedure_steps").array(),
  procedureChecks: text("procedure_checks").array(),
});

// Várky – rozpracované vaření v databázi (0071, Jarin 27. 11. 2026). Suroviny
// a postup se při založení zkopírují, aby se rozdělaná várka nezměnila, když
// se mezitím upraví recept.
export const productionRuns = pgTable(
  "production_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    recipeSlug: text("recipe_slug").notNull(),
    recipeName: text("recipe_name").notNull(),
    category: text("category").notNull(),
    batchCount: integer("batch_count").notNull(),
    batchMl: integer("batch_ml").notNull(),
    items: jsonb("items").$type<{ name: string; quantity: number; unit: string }[]>().notNull(),
    steps: text("steps").array().notNull().default(sql`'{}'::text[]`),
    checks: text("checks").array().notNull().default(sql`'{}'::text[]`),
    doneItems: integer("done_items").array().notNull().default(sql`'{}'::integer[]`),
    doneSteps: integer("done_steps").array().notNull().default(sql`'{}'::integer[]`),
    startedBy: text("started_by").notNull(),
    startedByName: text("started_by_name"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    // Balení (0096, Lucie 7. 12. 2026): [{ volumeMl, count }], NULL = jen beginy.
    packaging: jsonb("packaging").$type<{ volumeMl: number; count: number }[]>(),
    totalMl: integer("total_ml"),
  },
  (table) => [check("production_runs_batch_count_check", sql`${table.batchCount} BETWEEN 1 AND 100`)]
);

export const recipeItems = pgTable(
  "recipe_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    recipeId: uuid("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    ingredientId: uuid("ingredient_id")
      .notNull()
      .references(() => recipeIngredients.id, { onDelete: "restrict" }),
    quantity: numeric("quantity", { precision: 12, scale: 3 }).notNull(),
    unit: text("unit").notNull(),
    sort: integer("sort").notNull().default(0),
  },
  (table) => [index("recipe_items_recipe_idx").on(table.recipeId), check("recipe_items_unit_check", sql`${table.unit} IN ('g','ml','l','kapka','ks')`)]
);

export const recipeVariants = pgTable(
  "recipe_variants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    recipeId: uuid("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    volumeMl: integer("volume_ml").notNull(),
    // Kódy obalů z recipe_ingredients oddělené čárkou (např. "bag-3l,krabice-3l,etiketa").
    packagingCodes: text("packaging_codes").notNull(),
    salePriceHal: integer("sale_price_hal"),
    sort: integer("sort").notNull().default(0),
  },
  (table) => [index("recipe_variants_recipe_idx").on(table.recipeId)]
);

// NÁKUPY SUROVIN 1.0 (17. 11. 2026) — nabídky dodavatelů s odkazy (dřív
// Google tabulka „Suroviny nákupy Begina“). U suroviny může být víc nabídek
// (různá balení / e-shopy); cena za jednotku = (cena + doprava) / balení.
// pack_qty je v jednotce ceny suroviny (kg / l / ks / kapka). Nabídka bez
// suroviny (ingredient_id NULL) = ostatní nákupy mimo receptury (kelímky…).
export const recipeOffers = pgTable(
  "recipe_offers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ingredientId: uuid("ingredient_id").references(() => recipeIngredients.id, { onDelete: "set null" }),
    itemName: text("item_name").notNull(),
    url: text("url"),
    packLabel: text("pack_label").notNull(),
    packQty: numeric("pack_qty", { precision: 12, scale: 4 }).notNull(),
    priceKc: numeric("price_kc", { precision: 12, scale: 2 }).notNull(),
    shippingKc: numeric("shipping_kc", { precision: 12, scale: 2 }).notNull().default("0"),
    isPromo: boolean("is_promo").notNull().default(false),
    note: text("note"),
    sort: integer("sort").notNull().default(0),
    updatedByUserId: text("updated_by_user_id"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("recipe_offers_ingredient_idx").on(table.ingredientId),
    check("recipe_offers_pack_check", sql`${table.packQty} > 0`),
    check("recipe_offers_price_check", sql`${table.priceKc} >= 0 AND ${table.shippingKc} >= 0`),
  ]
);

// LEGISLATIVNÍ AUDIT 1.0 (17. 11. 2026) — archiv právních reportů (hlídání
// zákonů ČR/SR/EU a kontrola webu begina.cz). Zapisuje je Claude (naplánované
// úlohy přes MCP nástroj legal_audit_save_report), čtou Jaroslav a Lucie
// v Řízení firmy → Legislativní audit. Nic se nepřepisuje ani nemaže.
export const legalAuditReports = pgTable(
  "legal_audit_reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reportDate: date("report_date", { mode: "string" }).notNull(),
    // mesicni = měsíční report, upozorneni = průběžné upozornění na změnu, mimoradny = jednorázová analýza
    kind: text("kind").notNull(),
    title: text("title").notNull(),
    summary: text("summary"),
    body: text("body").notNull(),
    urgentCount: integer("urgent_count").notNull().default(0),
    source: text("source").notNull().default("agent"),
    sourceRef: text("source_ref"),
    createdByUserId: text("created_by_user_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("legal_audit_reports_source_ref_key").on(table.source, table.sourceRef),
    index("legal_audit_reports_date_idx").on(table.reportDate),
    check("legal_audit_reports_kind_check", sql`${table.kind} IN ('mesicni','upozorneni','mimoradny')`),
    check("legal_audit_reports_urgent_check", sql`${table.urgentCount} >= 0`),
  ]
);

// PROJEKT BEGINA 1.0 (17. 11. 2026) — sdílená paměť firmy po oblastech
// (sociální sítě, etikety, obrázky, konkurence, web, právo, ekonomika).
// Jedna tabulka, kind = 'status' (aktuální stav — platí nejnovější řádek
// oblasti, starší zůstávají jako historie), 'decision' (rozhodnutí s datem),
// 'output' (hotový výstup s odkazem). Vidí a zapisují jen Jaroslav a Lucie
// (isInvoiceIssuer); zapisuje i asistent (Claude/ChatGPT) — source 'agent',
// source_ref = idempotency_key. Mazání je měkké (deleted_at).
export const projectEntries = pgTable(
  "project_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    area: text("area").notNull(),
    kind: text("kind").notNull(),
    entryDate: date("entry_date", { mode: "string" }).notNull(),
    title: text("title"),
    body: text("body"),
    url: text("url"),
    source: text("source").notNull().default("manual"),
    sourceRef: text("source_ref"),
    createdByUserId: text("created_by_user_id"),
    createdByName: text("created_by_name"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    unique("project_entries_source_ref_key").on(table.source, table.sourceRef),
    index("project_entries_area_kind_idx").on(table.area, table.kind, table.createdAt),
    check("project_entries_kind_check", sql`${table.kind} IN ('status','decision','output')`),
  ]
);

// Hodnocení produktů (zadání Lucie 17. 11. 2026). Hodnotit smí jen zákazník,
// který produkt koupil na begina.cz: recenze je vždy vázaná na objednávku
// (order_id) a na produkt z ní — jedna recenze na produkt a objednávku.
// Recenze se nemažou ani neskrývají (žádný stavový sloupec záměrně není).
export const productReviews = pgTable(
  "product_reviews",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "restrict" }),
    orderId: uuid("order_id").notNull().references(() => orders.id),
    rating: integer("rating").notNull(),
    body: text("body").notNull().default(""),
    authorName: text("author_name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("product_reviews_order_product_key").on(table.orderId, table.productId),
    index("product_reviews_product_idx").on(table.productId, table.createdAt),
    check("product_reviews_rating_check", sql`${table.rating} BETWEEN 1 AND 5`),
  ]
);

// Žádost o hodnocení e-mailem — nejvýš jedna na objednávku (PK = order_id).
export const reviewRequests = pgTable("review_requests", {
  orderId: uuid("order_id").primaryKey().references(() => orders.id),
  sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
});

// Kampaň Ochutnávkový set: objednávky, kterým už odešel e-mail se slevovým
// kódem (jednou na objednávku, lib/eshop/setCampaignServer.ts).
export const setCouponEmails = pgTable("set_coupon_emails", {
  orderId: uuid("order_id").primaryKey().references(() => orders.id),
  sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
});

// Odhlášení z obchodních sdělení (e-mail malými písmeny). Kdo je tady,
// nedostane žádost o hodnocení ani jiné obchodní sdělení.
export const emailOptouts = pgTable("email_optouts", {
  email: text("email").primaryKey(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  source: text("source").notNull().default("odkaz v e-mailu"),
});

// Historie nákupů kontaktu podle faktur v iDokladu (zadání Lucie 18. 11. 2026):
// obchodník před hovorem vidí, co zákazník opravdu kupoval. Plní noční běh
// /api/cron/historie-nakupu (lib/data/purchaseHistorySync.ts); kontakt bez
// faktury v iDokladu tu řádek nemá. items = [{ name, quantity, lastDay }].
export const leadPurchaseHistory = pgTable("lead_purchase_history", {
  leadId: uuid("lead_id").primaryKey().references(() => leads.id),
  matchedBy: text("matched_by").notNull(), // "email" | "phone" | "name"
  invoices: integer("invoices").notNull(),
  totalKc: numeric("total_kc", { precision: 12, scale: 2 }).notNull(),
  firstDay: date("first_day"),
  lastDay: date("last_day"),
  items: jsonb("items").notNull(),
  syncedAt: timestamp("synced_at", { withTimezone: true }).notNull().defaultNow(),
});

// Šarže (Lucie 21. 11. 2026): když Jarin uvaří, zapíše šarži — produkt,
// datum výroby a kolik kterých balení naplnil. Datum spotřeby se dopočítá
// podle trvanlivosti (lib/vyroba/batches.ts), u šarže se dá ručně změnit.
// Řádky šarže = balení (3 l, 650 ml, 500 ml, 200 ml, 100 ml).
export const productionBatches = pgTable(
  "production_batches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").notNull(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "restrict" }),
    productName: text("product_name").notNull(),
    producedOn: date("produced_on").notNull(),
    note: text("note"),
    source: text("source").notNull().default("web"),
    sourceRef: text("source_ref"),
    createdByUserId: text("created_by_user_id"),
    createdByName: text("created_by_name"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("production_batches_code_key").on(table.code),
    uniqueIndex("production_batches_source_ref_key").on(table.source, table.sourceRef).where(sql`${table.sourceRef} IS NOT NULL`),
    index("production_batches_produced_idx").on(table.producedOn),
    check("production_batches_source_check", sql`${table.source} IN ('web','agent')`),
  ]
);

export const productionBatchLines = pgTable(
  "production_batch_lines",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    batchId: uuid("batch_id")
      .notNull()
      .references(() => productionBatches.id, { onDelete: "cascade" }),
    volumeMl: integer("volume_ml").notNull(),
    quantity: integer("quantity").notNull(),
    bestBefore: date("best_before"),
    soldOutAt: timestamp("sold_out_at", { withTimezone: true }),
    // true = vyprodáno samo (všechny kusy přiřazené k objednávkám), ne ručně
    soldOutAuto: boolean("sold_out_auto").notNull().default(false),
  },
  (table) => [
    uniqueIndex("production_batch_lines_batch_volume_key").on(table.batchId, table.volumeMl),
    check("production_batch_lines_quantity_check", sql`${table.quantity} > 0`),
    check("production_batch_lines_volume_check", sql`${table.volumeMl} IN (100, 200, 500, 650, 3000)`),
  ]
);

// Šarže → objednávky (Lucie 21. 11. 2026, krok 4): při expedici se ke každé
// položce přiřadí šarže (nejdřív ty s nejbližším datem spotřeby). Kvůli
// dohledatelnosti (kdo dostal kterou šarži) a odečtu prodaných kusů.
export const productionBatchAllocations = pgTable(
  "production_batch_allocations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    batchLineId: uuid("batch_line_id")
      .notNull()
      .references(() => productionBatchLines.id, { onDelete: "cascade" }),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    orderItemId: uuid("order_item_id")
      .notNull()
      .references(() => orderItems.id, { onDelete: "cascade" }),
    quantity: integer("quantity").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("production_batch_allocations_line_item_key").on(table.batchLineId, table.orderItemId),
    index("production_batch_allocations_order_idx").on(table.orderId),
    check("production_batch_allocations_quantity_check", sql`${table.quantity} > 0`),
  ]
);

// Nastavení e-shopu měnitelné z MojeBegina (22. 11. 2026): palivový příplatek
// CoolBalík (key „fuel_surcharge_percent“), mění se každý měsíc.
export const eshopSettings = pgTable("eshop_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: text("updated_by"),
});

// Vlastní fakturace (Lucie 23. 11. 2026) — MojeBegina vystavuje faktury sama,
// JEDNA řada RRRRNNNN (navazuje na 2026xxxx z iDokladu). Počítadlo na rok:
// rok 2026 musí být založen ručně (produkční SQL = potvrzení posledního čísla
// z iDokladu), další roky vznikají samy od 1.
export const invoiceNumberCounters = pgTable("invoice_number_counters", {
  year: integer("year").primaryKey(),
  lastSerial: integer("last_serial").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  check("invoice_number_counters_year", sql`${table.year} BETWEEN 2026 AND 2099`),
  check("invoice_number_counters_serial", sql`${table.lastSerial} BETWEEN 0 AND 9999`),
]);

// Vystavený vlastní doklad: číslo + snímek obsahu (snapshot) + PDF.
// Neplátce DPH (Lucie 23. 11. 2026): fakturu lze upravit (předchozí verze se
// automaticky uloží do own_invoice_versions), stornovat (číslo zůstane,
// state = cancelled), a smazat jen poslední neodeslanou (číslo se uvolní).
// invoice_id = vazba na e-shopovou fakturu k objednávce; ruční (B2B) doklad ji nemá.
export const ownInvoiceDocuments = pgTable("own_invoice_documents", {
  id: uuid("id").primaryKey().defaultRandom(),
  number: text("number").notNull().unique(),
  kind: text("kind").notNull(), // "invoice" | "credit_note"
  invoiceId: uuid("invoice_id").references(() => invoices.id).unique(),
  orderId: uuid("order_id").references(() => orders.id),
  correctsDocumentId: uuid("corrects_document_id").references((): AnyPgColumn => ownInvoiceDocuments.id),
  issueDate: date("issue_date").notNull(),
  totalKc: integer("total_kc").notNull(),
  customerName: text("customer_name").notNull(),
  customerIco: text("customer_ico"),
  snapshot: jsonb("snapshot").notNull(),
  pdf: text("pdf_base64"),
  pdfSha256: text("pdf_sha256"),
  issuedByName: text("issued_by_name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  state: text("state").notNull().default("issued"), // "issued" | "cancelled"
  version: integer("version").notNull().default(1),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  paidAt: date("paid_on"),
  /** poděkování zákazníkovi za platbu odeslané (Lucie 5. 12. 2026, migrace 0087) */
  thanksSentAt: timestamp("thanks_sent_at", { withTimezone: true }),
  cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  cancelReason: text("cancel_reason"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedByName: text("updated_by_name"),
}, (table) => [
  check("own_invoice_documents_state", sql`${table.state} IN ('issued', 'cancelled')`),
  check("own_invoice_documents_kind", sql`${table.kind} IN ('invoice', 'credit_note')`),
  check("own_invoice_documents_number", sql`${table.number} ~ '^20[0-9]{6}$'`),
  check("own_invoice_documents_credit", sql`(${table.kind} = 'credit_note') = (${table.correctsDocumentId} IS NOT NULL)`),
  index("own_invoice_documents_order_idx").on(table.orderId),
  index("own_invoice_documents_issue_idx").on(table.issueDate),
]);

// Předchozí verze upravené vlastní faktury (ukládá trigger při každé změně obsahu).
export const ownInvoiceVersions = pgTable("own_invoice_versions", {
  id: uuid("id").primaryKey().defaultRandom(),
  documentId: uuid("document_id").notNull().references(() => ownInvoiceDocuments.id, { onDelete: "cascade" }),
  version: integer("version").notNull(),
  snapshot: jsonb("snapshot").notNull(),
  totalKc: integer("total_kc").notNull(),
  pdf: text("pdf_base64"),
  changedByName: text("changed_by_name"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [unique("own_invoice_versions_doc_version").on(table.documentId, table.version)]);

// Archiv vydaných dokladů z iDokladu (Lucie 23. 11. 2026): iDoklad končí
// 4. 12. 2026 (tarif Zdarma nemá API), proto se všechny faktury a dobropisy
// i s PDF jednou zkopírují sem. Jen čtení — nic se tu neupravuje.
export const idokladArchive = pgTable("idoklad_archive", {
  id: uuid("id").primaryKey().defaultRandom(),
  docKind: text("doc_kind").notNull(), // "invoice" | "credit_note"
  idokladId: integer("idoklad_id").notNull(),
  number: text("number").notNull(),
  issueDate: date("issue_date"),
  dueDate: date("due_date"),
  paidDate: date("paid_date"),
  payment: text("payment").notNull(), // paid | unpaid | partially_paid | overpaid | unknown
  totalKc: numeric("total_kc", { precision: 12, scale: 2 }),
  paidKc: numeric("paid_kc", { precision: 12, scale: 2 }),
  variableSymbol: text("variable_symbol"),
  partnerName: text("partner_name"),
  partnerIco: text("partner_ico"),
  partnerEmail: text("partner_email"),
  raw: jsonb("raw").notNull(),
  pdfBase64: text("pdf_base64"),
  pdfFilename: text("pdf_filename"),
  pdfFetchedAt: timestamp("pdf_fetched_at", { withTimezone: true }),
  importedAt: timestamp("imported_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  unique("idoklad_archive_kind_id").on(table.docKind, table.idokladId),
  index("idoklad_archive_number_idx").on(table.number),
  index("idoklad_archive_issue_idx").on(table.issueDate),
  index("idoklad_archive_ico_idx").on(table.partnerIco),
  check("idoklad_archive_kind", sql`${table.docKind} IN ('invoice', 'credit_note')`),
]);

// POKLADNA BISTRA (Lucie 26. 11. 2026, migrace 0068) — vlastní pokladna
// Zahradního Bistra Begina místo Storyous. Menu (pos_items), účtenky
// (pos_receipts + pos_receipt_lines) a denní uzávěrky (pos_day_closes).
// Částky v haléřích. Účtenka se nikdy nemaže — jen storno s důvodem.
// Sloupce eet_* jsou připravené pro EET 2.0 (napojení v další fázi).
export const posItems = pgTable("pos_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  category: text("category").notNull(),
  name: text("name").notNull(),
  priceHal: integer("price_hal").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("pos_items_category_idx").on(table.category, table.sortOrder),
  check("pos_items_price_check", sql`${table.priceHal} >= 0`),
]);

export const posReceipts = pgTable("pos_receipts", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** Pořadové číslo v rámci roku (1, 2, 3 …) — EET „pořadové číslo tržby“. */
  year: integer("year").notNull(),
  seq: integer("seq").notNull(),
  /** Den tržby v Europe/Prague (RRRR-MM-DD) — podle něj uzávěrka. */
  businessDate: date("business_date", { mode: "string" }).notNull(),
  paymentMethod: text("payment_method").notNull(),
  totalHal: integer("total_hal").notNull(),
  cashGivenHal: integer("cash_given_hal"),
  note: text("note"),
  cashierUserId: text("cashier_user_id").notNull(),
  cashierName: text("cashier_name"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  cancelledByName: text("cancelled_by_name"),
  cancelReason: text("cancel_reason"),
  eetStatus: text("eet_status"),
  eetSentAt: timestamp("eet_sent_at", { withTimezone: true }),
  eetResponse: jsonb("eet_response"),
}, (table) => [
  unique("pos_receipts_year_seq").on(table.year, table.seq),
  index("pos_receipts_date_idx").on(table.businessDate),
  check("pos_receipts_method_check", sql`${table.paymentMethod} IN ('cash','card','qr')`),
  check("pos_receipts_total_check", sql`${table.totalHal} >= 0`),
]);

export const posReceiptLines = pgTable("pos_receipt_lines", {
  id: uuid("id").primaryKey().defaultRandom(),
  receiptId: uuid("receipt_id").notNull().references(() => posReceipts.id, { onDelete: "cascade" }),
  itemId: uuid("item_id").references(() => posItems.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  unitPriceHal: integer("unit_price_hal").notNull(),
  quantity: integer("quantity").notNull(),
  lineTotalHal: integer("line_total_hal").notNull(),
}, (table) => [
  index("pos_receipt_lines_receipt_idx").on(table.receiptId),
  check("pos_receipt_lines_qty_check", sql`${table.quantity} > 0`),
]);

export const posDayCloses = pgTable("pos_day_closes", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessDate: date("business_date", { mode: "string" }).notNull(),
  cashHal: integer("cash_hal").notNull(),
  cardHal: integer("card_hal").notNull(),
  qrHal: integer("qr_hal").notNull(),
  receiptCount: integer("receipt_count").notNull(),
  cashCountedHal: integer("cash_counted_hal"),
  note: text("note"),
  closedByName: text("closed_by_name"),
  closedAt: timestamp("closed_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [unique("pos_day_closes_date").on(table.businessDate)]);

/** Přehled kaváren — ruční stav firemního zákazníka podle IČO (Jarin + Lucie 28. 11. 2026). */
export const b2bCustomerStatus = pgTable("b2b_customer_status", {
  ico: text("ico").primaryKey(),
  status: text("status").notNull().default("auto"),
  seasonFrom: smallint("season_from"),
  seasonTo: smallint("season_to"),
  note: text("note"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedByName: text("updated_by_name"),
});

// Brigádníci (0073, Jarin 30. 11. 2026) — karta v mobilu přes osobní odkaz
// (token), úkoly na den s fotkami, odpracované dny a výplaty.
export const helpers = pgTable("helpers", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  token: text("token").notNull().unique(),
  dailyRateKc: integer("daily_rate_kc").notNull().default(500),
  /** Odměna za hotovou beginu místo denní sazby (0090, Lucie + Jarin 5. 12. 2026); null = denní sazba. */
  payPerBeginaKc: integer("pay_per_begina_kc"),
  /** Kč za hotový sáček 500 ml (Lucie 5. 12. 2026) — drizzle/0092 */
  payPerSacekKc: integer("pay_per_sacek_kc"),
  active: boolean("active").notNull().default(true),
  /** Výchozí kontrolní osoba (0075) — uživatel MojeBegina, který odškrtnuté úkoly kontroluje. */
  supervisorUserId: text("supervisor_user_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const helperTasks = pgTable(
  "helper_tasks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    helperId: uuid("helper_id").notNull().references(() => helpers.id),
    day: date("day", { mode: "string" }).notNull(),
    title: text("title").notNull(),
    photoRequired: boolean("photo_required").notNull().default(false),
    sort: integer("sort").notNull().default(0),
    doneAt: timestamp("done_at", { withTimezone: true }),
    photoKey: text("photo_key"),
    /** Kontrolní osoba potvrdila „Zkontroloval jsem, úkol splněn“ (0075). */
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewedByName: text("reviewed_by_name"),
    /** Výroba podle receptu — várka (production_runs) s předvyplněným počtem begin (0075). */
    productionRunId: uuid("production_run_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("helper_tasks_helper_day_idx").on(table.helperId, table.day)]
);

export const helperDays = pgTable(
  "helper_days",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    helperId: uuid("helper_id").notNull().references(() => helpers.id),
    day: date("day", { mode: "string" }).notNull(),
    amountKc: integer("amount_kc").notNull(),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique("helper_days_helper_day_unique").on(table.helperId, table.day)]
);

/** Kontrolní osoba svěřená na konkrétní den (0075); bez záznamu platí helpers.supervisor_user_id. */
export const helperDaySupervisors = pgTable(
  "helper_day_supervisors",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    helperId: uuid("helper_id").notNull().references(() => helpers.id),
    day: date("day", { mode: "string" }).notNull(),
    supervisorUserId: text("supervisor_user_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique("helper_day_supervisors_helper_day_unique").on(table.helperId, table.day)]
);

export const helperPayouts = pgTable("helper_payouts", {
  id: uuid("id").primaryKey().defaultRandom(),
  helperId: uuid("helper_id").notNull().references(() => helpers.id),
  paidOn: date("paid_on", { mode: "string" }).notNull(),
  amountKc: integer("amount_kc").notNull(),
  /** "zaloha" = během měsíce na život, "vyplata" = doplatek za měsíc (vyplácí se do 15. dalšího měsíce). */
  kind: text("kind").notNull().default("zaloha"),
  /** Za který měsíc (YYYY-MM) — záloha i výplata se odečítá od výdělku tohoto měsíce. */
  forMonth: text("for_month").notNull(),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const helperTemplates = pgTable("helper_templates", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  tasks: jsonb("tasks").$type<{ title: string; photo: boolean }[]>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Nový recept z kuchyně (0079, Jarin 2. 12. 2026).
export const recipeDrafts = pgTable("recipe_drafts", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  helperTaskId: uuid("helper_task_id"),
  helperId: uuid("helper_id"),
  madeBy: text("made_by"),
  createdByName: text("created_by_name"),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  totalWeightG: integer("total_weight_g"),
  portions: integer("portions"),
  resultNote: text("result_note"),
});

export const recipeDraftLines = pgTable("recipe_draft_lines", {
  id: uuid("id").primaryKey().defaultRandom(),
  draftId: uuid("draft_id").notNull().references(() => recipeDrafts.id, { onDelete: "cascade" }),
  /** "ingredient" | "step" | "note" */
  kind: text("kind").notNull(),
  name: text("name"),
  amount: numeric("amount", { precision: 10, scale: 2 }),
  unit: text("unit"),
  text: text("text"),
  authorName: text("author_name"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  editedByName: text("edited_by_name"),
  editedAt: timestamp("edited_at", { withTimezone: true }),
});

// Osobní složka v kartě brigádníka (0081, Jarin 2. 12. 2026) — vidí jen brigádník sám.
export const helperPersonalTasks = pgTable(
  "helper_personal_tasks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    helperId: uuid("helper_id").notNull().references(() => helpers.id),
    title: text("title").notNull(),
    doneAt: timestamp("done_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("helper_personal_tasks_helper_idx").on(table.helperId)]
);

// Týdenní menu bistra (0083, Jarin 2. 12. 2026) — kuchařka fotí a přidává, vedení upravuje.
export const weeklyMenus = pgTable(
  "weekly_menus",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    weekStart: date("week_start", { mode: "string" }).notNull(),
    helperTaskId: uuid("helper_task_id").references(() => helperTasks.id),
    helperId: uuid("helper_id").references(() => helpers.id),
    cookName: text("cook_name"),
    createdByName: text("created_by_name"),
    status: text("status").notNull().default("navrh"),
    aiStatus: text("ai_status"),
    aiError: text("ai_error"),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    approvedByName: text("approved_by_name"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("weekly_menus_task_idx").on(table.helperTaskId)]
);

export const weeklyMenuPhotos = pgTable("weekly_menu_photos", {
  id: uuid("id").primaryKey().defaultRandom(),
  menuId: uuid("menu_id").notNull().references(() => weeklyMenus.id, { onDelete: "cascade" }),
  photoKey: text("photo_key").notNull(),
  uploadedByName: text("uploaded_by_name"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const weeklyMenuItems = pgTable(
  "weekly_menu_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    menuId: uuid("menu_id").notNull().references(() => weeklyMenus.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }), // null = celý týden
    course: text("course").notNull(),
    text: text("text").notNull(),
    priceKc: numeric("price_kc", { precision: 10, scale: 2 }),
    source: text("source").notNull(),
    authorName: text("author_name"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    editedByName: text("edited_by_name"),
    editedAt: timestamp("edited_at", { withTimezone: true }),
  },
  (table) => [index("weekly_menu_items_menu_idx").on(table.menuId)]
);

// Zápisník bistra (0084, Jarin 2. 12. 2026) — poznámky, údaje, úkoly, hlas, fotky, dokumenty.
export const bistroNotes = pgTable("bistro_notes", {
  id: uuid("id").primaryKey().defaultRandom(),
  kind: text("kind").notNull(),
  title: text("title"),
  body: text("body"),
  pinned: boolean("pinned").notNull().default(false),
  doneAt: timestamp("done_at", { withTimezone: true }),
  authorName: text("author_name"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }),
  updatedByName: text("updated_by_name"),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
});

export const bistroNoteFiles = pgTable(
  "bistro_note_files",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    noteId: uuid("note_id").notNull().references(() => bistroNotes.id, { onDelete: "cascade" }),
    storageKey: text("storage_key").notNull(),
    filename: text("filename").notNull(),
    mimeType: text("mime_type").notNull(),
    bytes: integer("bytes").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("bistro_note_files_note_idx").on(table.noteId)]
);

// Soubory k úkolu brigádníka (0085, Jarin 3. 12. 2026) — videa a fotky v plném rozlišení, po částech v Blobu.
export const helperTaskFiles = pgTable(
  "helper_task_files",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    taskId: uuid("task_id").notNull().references(() => helperTasks.id),
    helperId: uuid("helper_id").notNull().references(() => helpers.id),
    fileKey: text("file_key").notNull(),
    parts: integer("parts").notNull(),
    filename: text("filename").notNull(),
    mimeType: text("mime_type").notNull(),
    bytes: bigint("bytes", { mode: "number" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("helper_task_files_task_idx").on(table.taskId)]
);

// Smlouvy a dohody (Lucie 5. 12. 2026, migrace 0089). Jen Jaroslav a Lucie.
export const contracts = pgTable("contracts", {
  id: uuid("id").primaryKey().defaultRandom(),
  folder: text("folder").notNull(),
  title: text("title").notNull(),
  party: text("party"),
  status: text("status").notNull().default("signed"),
  validFrom: date("valid_from", { mode: "string" }),
  validTo: date("valid_to", { mode: "string" }),
  payment: text("payment"),
  noticePeriod: text("notice_period"),
  note: text("note"),
  /** Předmět smlouvy (Škoda Octavia, Konvektomat…) – podle něj se karty seskupí (Lucie 6. 12. 2026), drizzle/0093. */
  item: text("item"),
  storageKey: text("storage_key"),
  filename: text("filename"),
  mimeType: text("mime_type"),
  externalUrl: text("external_url"),
  projectEntryId: uuid("project_entry_id"),
  remindedAt: timestamp("reminded_at", { withTimezone: true }),
  createdByName: text("created_by_name"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// Fotky na e-shop nahrané asistentem (Lucie 5. 12. 2026) — drizzle/0091.
export const mediaUploads = pgTable(
  "media_uploads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    groupKey: text("group_key").notNull(),
    filename: text("filename").notNull(),
    storageKey: text("storage_key").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    sha256: text("sha256").notNull(),
    uploadedByUserId: text("uploaded_by_user_id"),
    uploadedByName: text("uploaded_by_name"),
    uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
  },
  (table) => [
    unique("media_uploads_storage_key_key").on(table.storageKey),
    index("media_uploads_group_idx").on(table.groupKey),
    uniqueIndex("media_uploads_group_sha_key").on(table.groupKey, table.sha256),
  ]
);

// EET 2.0 (Lucie 11. 12. 2026, migrace 0102) — pokladní certifikát a odeslané
// tržby. Soukromý klíč jen šifrovaně (lib/eet/cert.ts), heslo k .p12 se
// neukládá. Nic se nemaže: starý certifikát se jen archivuje.
export const eetCertificates = pgTable("eet_certificates", {
  id: uuid("id").primaryKey().defaultRandom(),
  eic: text("eic").notNull(),
  idJednotky: text("id_jednotky").notNull(),
  certPem: text("cert_pem").notNull(),
  keyEnc: text("key_enc").notNull(),
  subject: text("subject"),
  notBefore: timestamp("not_before", { withTimezone: true }),
  notAfter: timestamp("not_after", { withTimezone: true }).notNull(),
  active: boolean("active").notNull().default(true),
  uploadedByName: text("uploaded_by_name"),
  uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
}, (table) => [index("eet_certificates_active_idx").on(table.active)]);

export const eetTrzby = pgTable("eet_trzby", {
  id: uuid("id").primaryKey().defaultRandom(),
  source: text("source").notNull(),
  sourceId: text("source_id").notNull(),
  eic: text("eic").notNull(),
  idJednotky: text("id_jednotky").notNull(),
  idPokl: text("id_pokl").notNull(),
  poradCis: text("porad_cis").notNull(),
  datTrzby: timestamp("dat_trzby", { withTimezone: true }).notNull(),
  celkTrzbaHal: integer("celk_trzba_hal").notNull(),
  status: text("status").notNull().default("pending"),
  pok: text("pok"),
  attempts: integer("attempts").notNull().default(0),
  lastError: text("last_error"),
  response: jsonb("response"),
  firstSentAt: timestamp("first_sent_at", { withTimezone: true }),
  confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  unique("eet_trzby_source_unique").on(table.source, table.sourceId),
  index("eet_trzby_status_idx").on(table.status, table.createdAt),
  check("eet_trzby_status_check", sql`${table.status} IN ('pending','confirmed','error')`),
]);

// Lucie 11. 12. 2026 (migrace 0104): poslední nasazená verze pro samo-obnovení otevřených stránek.
export const appRelease = pgTable("app_release", {
  id: integer("id").primaryKey().default(1),
  version: text("version").notNull(),
  deployedAt: timestamp("deployed_at", { withTimezone: true }).notNull().defaultNow(),
});
