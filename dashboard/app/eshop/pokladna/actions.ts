"use server";

// E-shop 1.0 — odeslání objednávky. Cena se počítá výhradně na serveru
// z katalogu (validateCheckoutInput → priceCart), z formuláře se bere jen
// obsah košíku (sku + množství), kontaktní údaje a token objednávky.
//
// Uložení do Objednávek MojeBegina (lib/eshop/orderWrite.ts) běží JEN mimo
// Vercel Production (isOrderWriteEnabled). Platba kartou (Stripe Checkout)
// jen se Stripe nastaveným podle lib/eshop/stripe/config.ts — objednávka
// se nejdřív uloží jako nezaplacená, pak se zákazník přesměruje na Stripe.
// E-maily (lib/eshop/email/orderEmails.ts): u převodu hned po uložení,
// u karty až po potvrzení platby webhookem Stripe.
import { REWARD_CODE } from "@/lib/eshop/referral";
import { getAccountEmail, saveAccountDetails } from "@/lib/eshop/account/server";
import { REMEMBERED_FIELDS, pickRemembered } from "@/lib/eshop/rememberedDetails";
import { clearCheckoutDraft } from "@/lib/eshop/abandonedCartServer";
import { randomUUID } from "crypto";
import { headers } from "next/headers";
import { db } from "@/lib/db/client";
import { getCatalogIndex } from "@/lib/eshop/catalogServer";
import { shippingModeFromEnv, zasilkovnaEnabledFromEnv, slovakiaEnabledFromEnv } from "@/lib/eshop/shipping";
import { validateCheckoutInput, type CheckoutValue } from "@/lib/eshop/checkout";
import { MAX_COUPONS, parseCouponCodes, PARTNER_CODE } from "@/lib/eshop/coupons";
import { loadCouponContext } from "@/lib/eshop/couponsServer";
import { addDiscountOptOut, addMarketingOptOut } from "@/lib/eshop/partnerMonthlyServer";
import { eshopAbsoluteUrl, eshopHref, orderStatusPath } from "@/lib/eshop/paths";
import { eshopBase } from "@/lib/eshop/siteServer";
import { isOrderWriteEnabled, parseOrderToken, saveEshopOrder } from "@/lib/eshop/orderWrite";
import { stripeConfig } from "@/lib/eshop/stripe/config";
import { getStripe } from "@/lib/eshop/stripe/client";
import { CARD_PAYMENT_METHOD, startCardPayment } from "@/lib/eshop/stripe/payment";
import { sendOrderEmails } from "@/lib/eshop/email/orderEmails";
import { isEshopPublic } from "@/lib/eshop/storeMode";
import { metaConsentFromCheckout } from "@/lib/eshop/metaPurchase";
import { isAgentRequest } from "@/lib/site/hosts";
import { CAFE_TASTING_GIFT_USED, cartHasCafeTasting, isCafeTastingSku } from "@/lib/eshop/cafeTasting";
import { parseStoredCart } from "@/lib/eshop/cart";
import { cafeTastingGiftAvailable, recordCafeTastingLead } from "@/lib/eshop/cafeTastingServer";
import { findCardByIco, findCardByMemberEmail } from "@/lib/eshop/customerHandoff";
import { resolveHandoffToken } from "@/lib/eshop/handoffResolve";
import { recordSellerOrder } from "@/lib/eshop/sellerOrder";
import { sellerShareLinks, sellerShareText, type SellerShareLinks } from "@/lib/eshop/sellerShare";
import { bankConfig } from "@/lib/eshop/bankTransfer";
import { salesPhoneFor } from "@/lib/obchod/emailTemplates";
import { DAILY_CALL_LEAD_OWNER_USER_ID } from "@/lib/data/dailyCallsAuth";

export type CheckoutState =
  | { error: string; /** vzorky zdarma už na tento e-mail čerpal — pokladna přepočítá na 49 Kč */ tastingGiftUsed?: boolean }
  | {
      confirmation: CheckoutValue;
      /** id uložené objednávky; null = neuloženo (Production bez povolení) */
      savedOrderId: string | null;
      /** číslo objednávky; null = číslování vypnuté nebo neuloženo */
      orderNumber: number | null;
      /** potvrzení e-mailem: odešlo / selhalo (objednávka je i tak uložená) / e-maily vypnuté */
      email: "sent" | "failed" | "off";
      /** objednávka za zákazníka: zpráva s QR pro WhatsApp / SMS (Jarin 7. 12. 2026) */
      sellerShare?: SellerShareLinks;
    }
  | {
      /** platba kartou: platební stránka Stripe (nebo stránka objednávky, když Stripe nejde otevřít) */
      redirectTo: string;
      /** uložená objednávka — prohlížeč si ji zapamatuje dřív, než vyprázdní košík */
      orderId: string;
      orderNumber: number | null;
    }
  | null;

/** Adresa aplikace pro návrat ze Stripe (Preview/Production má každý svou). */
async function currentBaseUrl(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function submitCheckoutAction(
  _prevState: CheckoutState,
  formData: FormData
): Promise<CheckoutState> {
  // Skrytý e-shop (Production před spuštěním): server action jde zavolat
  // i bez stránky — nic nezpracovat.
  if (!isEshopPublic()) {
    return { error: "E-shop zatím není spuštěný." };
  }
  // Pilotní doména asistenta (gpt-pilot.begina.cz): e-shop tam nemá co
  // dělat. Proxy ho blokuje 404 už na vstupu; tohle je samostatná pojistka
  // pro případ, že by se serverová akce zavolala jinou cestou.
  const requestHeaders = await headers();
  if (isAgentRequest(requestHeaders.get("host"), requestHeaders.get("x-forwarded-host"))) {
    return { error: "Objednávku se nepodařilo odeslat." };
  }
  const field = (key: string) => String(formData.get(key) ?? "");

  // Past na roboty: pole je pro lidi skryté. Vyplněné = nic neukládat.
  if (field("website").trim() !== "") {
    return { error: "Objednávku se nepodařilo odeslat." };
  }

  const stripe = stripeConfig();
  const requestedCouponCodes = field("couponCodes");
  const couponEmail = field("email").trim() || null;
  // Karta zákazníka k objednávce (8. 11. 2026):
  //   1) pas z MojeBegina („Objednat znovu“) — ověří se znovu (podpis,
  //      platnost, členství),
  //   2) jinak e-mail objednávky = e-mail člena právě jedné karty (účty
  //      zakládá Begina, e-mail patří klientovi) — objednávka z jiného
  //      počítače se tak ke kartě zapíše taky.
  // IČO ve formuláři samo kartu nepřiřadí. Přiřazení nic neprozrazuje:
  // údaje karty se do pokladny předvyplní jen s pasem přihlášeného člena.
  // Fakturační údaje (i firma, IČO, DIČ) jsou vždy ty, které zákazník
  // v pokladně potvrdil.
  const handoffToken = field("handoff");
  // pas člena karty (Objednat znovu) nebo pas obchodníka (Objednat za zákazníka, Jarin 7. 12. 2026)
  const resolvedHandoff = handoffToken ? await resolveHandoffToken(db, handoffToken) : null;
  const card = resolvedHandoff?.prefill ?? null;
  const seller = resolvedHandoff?.kind === "seller" ? resolvedHandoff.prefill.seller ?? null : null;
  if (handoffToken && !card) {
    return { error: "Odkaz z MojeBegina už neplatí. Otevřete prosím „Objednat znovu“ v MojeBegina ještě jednou, nebo zvolte „Nakupovat bez údajů firmy“." };
  }
  const catalogIndex = await getCatalogIndex();
  const now = new Date();
  // Vzorky zdarma k první begině jednou na zákazníka podle e-mailu, telefonu nebo IČO (2. 12. 2026).
  // Když kontrolu nejde provést (výpadek DB), dárek se nechá — Begina objednávku uvidí.
  const tastingInCart = cartHasCafeTasting(parseStoredCart(field("cart")));
  const tastingGiftEligible = tastingInCart ? (await cafeTastingGiftAvailable(db, field("email"), { phone: field("phone"), ico: field("billingIco") })) !== false : true;
  // Partnerská sleva se odečte automaticky (Lucie 20. 11. 2026): zákazník nic
  // neuplatňuje. Pokud ji e-mail z pokladny nemá nebo nejde zkombinovat
  // s jiným kódem, objednávka projde bez ní (druhý pokus níže).
  const requestedCodes = parseCouponCodes(requestedCouponCodes);
  const autoPartnerCodes =
    couponEmail && !requestedCodes.includes(PARTNER_CODE) && requestedCodes.length < MAX_COUPONS ? JSON.stringify([...requestedCodes, PARTNER_CODE]) : null;
  const validate = async (couponCodes: string) => {
    const coupons = await loadCouponContext(db, parseCouponCodes(couponCodes), now, { email: couponEmail, phone: field("phone"), ico: field("billingIco") });
    return validateCheckoutInput(
    {
      cart: field("cart"),
      name: field("name"),
      email: field("email"),
      phone: field("phone"),
      shippingMethodId: field("shippingMethodId"),
      paymentMethodId: field("paymentMethodId"),
      billingStreet: field("billingStreet"),
      billingCity: field("billingCity"),
      billingZip: field("billingZip"),
      billingCountry: field("billingCountry"),
      companyPurchase: formData.get("companyPurchase") === "on",
      billingCompany: field("billingCompany"),
      billingIco: field("billingIco"),
      billingDic: field("billingDic"),
      // zaškrtnuté „Doručit na fakturační údaje“ (výchozí); jiný příjemce = vlastní údaje
      deliverySameAsBilling: formData.get("deliverySameAsBilling") === "on",
      recipientName: field("recipientName"),
      recipientCompany: field("recipientCompany"),
      street: field("street"),
      city: field("city"),
      zip: field("zip"),
      recipientPhone: field("recipientPhone"),
      note: field("note"),
      termsAccepted: formData.get("termsAccepted") === "on",
      slovakiaTransitAccepted: formData.get("slovakiaTransitAccepted") === "on",
      ageConfirmed: formData.get("ageConfirmed") === "on",
      boxes: field("boxes"),
      couponCodes,
      pickupPointId: field("pickupPointId"),
      pickupPointName: field("pickupPointName"),
      pickupPointStreet: field("pickupPointStreet"),
      pickupPointCity: field("pickupPointCity"),
      pickupPointZip: field("pickupPointZip"),
    },
    catalogIndex,
    { cardPaymentAvailable: stripe !== null, shippingMode: shippingModeFromEnv(), coupons, zasilkovna: zasilkovnaEnabledFromEnv(), slovakia: slovakiaEnabledFromEnv(), tastingGiftEligible }
    );
  };
  let result = autoPartnerCodes ? await validate(autoPartnerCodes) : await validate(requestedCouponCodes);
  if (autoPartnerCodes && !result.ok) result = await validate(requestedCouponCodes);
  // Odměna za doporučení (8. 12. 2026) se přidává sama; když mezitím propadla, objednávka projde bez ní.
  if (!result.ok && requestedCodes.includes(REWARD_CODE)) {
    result = await validate(JSON.stringify(requestedCodes.filter((code) => code !== REWARD_CODE)));
  }

  if (!result.ok) {
    return { error: result.error };
  }
  // Za zákazníka jen převodem — kartou by platbu otevřel obchodník u sebe.
  if (seller && result.value.payment.id === CARD_PAYMENT_METHOD) {
    return { error: "Objednávka za zákazníka: zvolte prosím platbu převodem — zákazníkovi přijde e-mail s QR kódem." };
  }
  // karta: pas MojeBegina → e-mail člena karty → IČO (jediná karta s tím IČO, Lucie 29. 11. 2026)
  result.value.buyerOrganizationId =
    card?.organizationId ?? (await findCardByMemberEmail(db, result.value.email)) ?? (await findCardByIco(db, result.value.billing.company?.ico));

  // Zákazník v souhrnu viděl vzorky zdarma, ale dárek už na tento e-mail čerpal:
  // objednávku neuložíme, ať před odesláním vidí správnou cenu (pokladna přepočítá).
  const tasting = result.value.pricedCart.lines.some((line) => isCafeTastingSku(line.sku));
  if (tasting && !tastingGiftEligible && field("tastingGiftShown") === "1") {
    return { error: CAFE_TASTING_GIFT_USED, tastingGiftUsed: true };
  }

  if (!isOrderWriteEnabled()) {
    return { confirmation: result.value, savedOrderId: null, orderNumber: null, email: "off" };
  }

  const orderId = parseOrderToken(field("orderToken")) ?? randomUUID();
  try {
    // Souhlas s reklamními cookies v okamžiku objednávky (Meta Purchase až po zaplacení).
    const metaConsent = metaConsentFromCheckout(
      { adConsent: field("adConsent"), fbp: field("fbp"), fbc: field("fbc"), userAgent: (await headers()).get("user-agent") },
      new Date()
    );
    const saved = await saveEshopOrder(db, orderId, result.value, { metaConsent });
    if (!saved.ok) {
      return { error: saved.error };
    }
    // Rozpracovaný košík pro připomínku už není potřeba.
    await clearCheckoutDraft(result.value.email).catch(() => {});
    // Přihlášený zákazník (Lucie 8. 12. 2026): údaje z objednávky = jeho údaje v Můj účet.
    await rememberAccountDetails(result.value.email, formData).catch((error) => console.error("Pokladna: údaje do Můj účet se nepodařilo uložit", error));
    // Zákazník si v pokladně nepřeje obchodní sdělení (partnerský program) —
    // možnost odmítnout už při získání e-mailu vyžaduje § 7 zákona č. 480/2004 Sb.
    if (formData.get("noMarketingEmails") === "on") {
      await addMarketingOptOut(db, result.value.email).catch((error) => console.error("Pokladna: odhlášení nabídek se nepodařilo uložit", error));
    }
    if (formData.get("noPartnerEmails") === "on") {
      await addDiscountOptOut(db, result.value.email).catch((error) => console.error("Pokladna: odhlášení e-mailu o partnerské slevě se nepodařilo uložit", error));
    }
    const baseUrl = await currentBaseUrl();
    // Ochutnávka do provozu: lead v MojeBegina + upozornění na info@begina.cz (jen u nové objednávky).
    if (tasting && !saved.alreadySaved) {
      const value = result.value;
      await recordCafeTastingLead(
        db,
        {
          orderId: saved.orderId,
          orderNumber: saved.orderNumber,
          venue: value.billing.company?.name ?? "",
          company: value.billing.company?.name ?? value.billing.name,
          ico: value.billing.company?.ico ?? null,
          name: value.name,
          email: value.email,
          phone: value.phone,
          city: value.billing.city || null,
          items: value.pricedCart.lines.map((line) => ({ sku: line.sku, name: line.name })),
          shippingLabel: value.pricedCart.shipping.label,
          totalKc: value.pricedCart.totalKc,
        },
        { baseUrl }
      ).catch((error) => console.error("Ochutnávka do provozu: lead/upozornění selhalo", error));
    }
    if (result.value.payment.id === CARD_PAYMENT_METHOD && stripe) {
      // Objednávka je uložená i když platbu nejde otevřít (výpadek Stripe) —
      // zákazník ji zaplatí znovu ze stránky objednávky.
      const fallback = eshopHref(await eshopBase(), `${orderStatusPath(saved.orderId)}?platba=chyba`);
      try {
        const payment = await startCardPayment(
          db,
          getStripe(stripe).checkout.sessions,
          saved.orderId,
          baseUrl
        );
        const pending = { orderId: saved.orderId, orderNumber: saved.orderNumber };
        return { redirectTo: payment.ok ? payment.url : fallback, ...pending };
      } catch (error) {
        console.error("E-shop: platební stránku Stripe se nepodařilo otevřít", saved.orderId, error);
        return { redirectTo: fallback, orderId: saved.orderId, orderNumber: saved.orderNumber };
      }
    }
    // Jen u nově vzniklé objednávky (dvojí odeslání formuláře = žádný druhý
    // e-mail). Nikdy nevyhazuje výjimku — objednávka je už uložená.
    // Objednávka za zákazníka: zapsat obchodníka k objednávce a leadu (provize) — dřív než e-maily.
    if (seller && !saved.alreadySaved) {
      await recordSellerOrder({ orderId: saved.orderId, orderNumber: saved.orderNumber, seller, customerLabel: result.value.billing.company?.name ?? result.value.name, totalKc: result.value.pricedCart.totalKc }).catch((error) =>
        console.error("Objednávka za zákazníka: zápis obchodníka selhal", error instanceof Error ? error.message.slice(0, 200) : error)
      );
    }
    const emails = saved.alreadySaved ? [] : await sendOrderEmails(db, saved.orderId, "order_created", baseUrl);
    const customerEmail = emails.find((e) => e.template === "customer_confirmation");
    const email = customerEmail?.status === "sent" ? "sent" : customerEmail ? "failed" : "off";
    const share = seller
      ? sellerShareLinks(
          result.value.phone,
          sellerShareText({
            orderNumber: saved.orderNumber,
            totalKc: result.value.pricedCart.totalKc,
            variableSymbol: saved.paymentVs,
            account: bankConfig().account,
            statusUrl: eshopAbsoluteUrl(baseUrl, orderStatusPath(saved.orderId)),
            sellerName: seller.name,
            sellerPhone: salesPhoneFor(seller.userId),
          })
        )
      : null;
    return {
      confirmation: result.value,
      savedOrderId: saved.orderId,
      orderNumber: saved.orderNumber,
      email,
      ...(share && seller ? { sellerShare: { ...share, callTask: seller.userId === DAILY_CALL_LEAD_OWNER_USER_ID } } : {}),
    };
  } catch (error) {
    console.error("E-shop: uložení objednávky selhalo", error);
    return { error: "Objednávku se nepodařilo uložit. Zkuste to prosím znovu za chvíli." };
  }
}

async function rememberAccountDetails(orderEmail: string, formData: FormData): Promise<void> {
  const email = await getAccountEmail();
  if (!email || email !== orderEmail.trim().toLowerCase()) return;
  const raw: Record<string, unknown> = {};
  for (const key of REMEMBERED_FIELDS) {
    const v = formData.get(key);
    if (key === "companyPurchase" || key === "deliverySameAsBilling") raw[key] = v === "on";
    else if (typeof v === "string") raw[key] = v;
  }
  await saveAccountDetails(email, pickRemembered(raw));
}
