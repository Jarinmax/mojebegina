"use client";

import { couponDisplayName } from "@/lib/eshop/coupons";
import { useActionState, useEffect, useRef, useState } from "react";
import { REMEMBER_KEY, parseRemembered, pickRemembered, type RememberedDetails } from "@/lib/eshop/rememberedDetails";
import { checkoutAresAction } from "./aresAction";
import ContactInput from "./ContactInput";
import ShopLink from "@/components/eshop/ShopLink";
import { useEshopHref } from "@/components/eshop/EshopBase";
import { ChevronLeft, CircleCheck, Coffee, House } from "lucide-react";
import { AGE_RESTRICTION_NOTICE, isOrderable, NOT_ORDERABLE_NOTICE } from "@/lib/eshop/productRules";
import { resolveCartLines } from "@/lib/eshop/cart";
import { saveCheckoutDraftAction } from "./draftAction";
import { useCatalog } from "@/components/eshop/CatalogProvider";
import { shippingDestination, slovakiaDeliveryZone,
  shippingMethodsFor,
  DEFAULT_SHIPPING_METHOD_ID,
  paymentMethodsFor,
  slovakPayer,
  SLOVAKIA_CARD_ONLY_NOTE,
  SLOVAKIA_SELF_TRANSPORT,
  slovakiaSelfTransport,
  SLOVAKIA_SELF_TRANSPORT_PRICE_LABEL,
  SLOVAKIA_SELF_TRANSPORT_SUMMARY,
  SLOVAKIA_SELF_TRANSPORT_METHOD_LABEL,
  SLOVAKIA_SELF_TRANSPORT_SUMMARY_LABEL,
  SLOVAKIA_SELF_TRANSPORT_METHOD_NOTE,
  defaultPaymentMethodId,
  quoteLabel,
  quoteShipping,
  quoteZasilkovnaShipping,
  ZASILKOVNA_METHOD_ID,
  type ShippingMode,
} from "@/lib/eshop/shipping";
import {
  ZASILKOVNA_WIDGET_KEY,
  ZASILKOVNA_WIDGET_SCRIPT,
  pointFromWidget,
  type ZasilkovnaPoint,
} from "@/lib/eshop/zasilkovna";
import { choiceLine, isTastingSet } from "@/lib/eshop/tastingSet";
import { isCafeTasting, isCafeTastingAlcohol, CAFE_TASTING_BEGINA_REMOVED, CAFE_TASTING_CHECKOUT_NOTE, CAFE_TASTING_GIFT_USED_NOTE, cartHasCafeTasting, cartHasTastingBegina, isCafeTastingSku } from "@/lib/eshop/cafeTasting";
import { checkTastingGiftAction } from "@/app/eshop/pro-kavarny/tastingActions";
import { VAT_NOTE, VAT_NOTE_SHORT } from "@/lib/eshop/cafePage";
import { SYRUP_BOX_INCLUDED_NOTE, isSyrup3l, zasilkovnaCartNote } from "@/lib/eshop/zasilkovna";
import { BOX_NAME, BOX_PRICE_KC, boxCount, boxesFromSelection, boxWeightLines, clampBoxes, isBoxEligible } from "@/lib/eshop/boxOption";
import { useCartBoxes } from "@/components/eshop/useCartBoxes";
import { formatKc, formatPrice } from "@/lib/format";
import { useCart, useHydrated } from "@/components/eshop/useCart";
import { submitCheckoutAction, type CheckoutState } from "./actions";
import { INFO_PAGES, OPERATOR, SLOVAKIA_ORDER_NOTE } from "@/lib/eshop/infoPages";
import { checkoutMetaSignals, trackMeta } from "@/lib/eshop/metaPixel";
import { trackCompanyCheckout, trackOrderSource } from "@/lib/eshop/funnelClient";
import CouponBox from "@/components/eshop/CouponBox";
import { clearStoredCoupons, rememberCheckoutEmail, useCoupons } from "@/components/eshop/useCoupons";
import PendingOrderNotice from "@/components/eshop/PendingOrderNotice";
import { rememberPendingOrder } from "@/components/eshop/usePendingOrder";
import { storeHandoff, useCustomerHandoff } from "@/components/eshop/useCustomerHandoff";
import { handoffPrefillAction } from "@/app/eshop/kosik/handoffActions";
import type { HandoffPrefill } from "@/lib/eshop/customerHandoff";
import SellerSharePanel from "./SellerSharePanel";
import { normalizeIco, type CheckoutValue } from "@/lib/eshop/checkout";
import GoogleReviewsOptIn from "@/components/eshop/GoogleReviewsOptIn";
import { googleReviewsPayload } from "@/lib/eshop/googleReviews";
import {
  BILLING_COUNTRIES,
  DELIVERY_COUNTRY,
  orderPartyBlocks,
  shippingMethodText,
  type PartyBlock,
  type BillingCountry,
} from "@/lib/eshop/orderParties";

const initialState: CheckoutState = null;

const inputClass =
  "w-full px-3 py-3 border border-neutral-300 rounded-lg text-base text-begina-primary-900 bg-white focus:outline-none focus:border-begina-primary-700";
// 5. 12. 2026 (Lucie): popisky a políčka čitelně – ne menší než patička webu
const labelClass = "text-sm font-medium text-neutral-700 mb-1 block";

// Pole jsou řízená (controlled) — React 19 po dokončení form action
// resetuje neřízené inputy, a zákazník by po chybové hlášce přišel
// o všechno, co vyplnil.
type Values = {
  name: string;
  email: string;
  phone: string;
  companyPurchase: boolean;
  billingCompany: string;
  billingIco: string;
  billingDic: string;
  billingStreet: string;
  billingCity: string;
  billingZip: string;
  billingCountry: string;
  deliverySameAsBilling: boolean;
  recipientName: string;
  recipientCompany: string;
  street: string;
  city: string;
  zip: string;
  recipientPhone: string;
  note: string;
  shippingMethodId: string;
  paymentMethodId: string;
  termsAccepted: boolean;
  ageConfirmed: boolean;
  boxes: number;
};

const emptyValues: Values = {
  name: "",
  email: "",
  phone: "",
  companyPurchase: false,
  billingCompany: "",
  billingIco: "",
  billingDic: "",
  billingStreet: "",
  billingCity: "",
  billingZip: "",
  billingCountry: BILLING_COUNTRIES[0],
  deliverySameAsBilling: true,
  recipientName: "",
  recipientCompany: "",
  street: "",
  city: "",
  zip: "",
  recipientPhone: "",
  note: "",
  shippingMethodId: DEFAULT_SHIPPING_METHOD_ID,
  paymentMethodId: "prevod",
  termsAccepted: false,
  ageConfirmed: false,
  boxes: 0,
};

export default function CheckoutForm({
  cardPaymentAvailable = false,
  shippingMode = "flat",
  zasilkovna = false,
  slovakia = false,
  accountDetails = null,
}: {
  cardPaymentAvailable?: boolean;
  shippingMode?: ShippingMode;
  /** Zásilkovna zapnutá (ESHOP_ZASILKOVNA=on) — nabídne se jen u košíku s kapsičkami sirupu */
  zasilkovna?: boolean;
  /** Doručení na Slovensko zapnuté (ESHOP_SLOVAKIA=on) */
  slovakia?: boolean;
  /** údaje přihlášeného zákazníka z Můj účet (Lucie 8. 12. 2026) – mají přednost před pamětí prohlížeče */
  accountDetails?: RememberedDetails | null;
}) {
  const allShippingMethods = shippingMethodsFor(shippingMode, { zasilkovna });
  // Zásilkovna: dokud zákazník sám nezvolí doručení, předvybere se (je nejlevnější).
  const [shippingChosen, setShippingChosen] = useState(false);
  const [pickupPoint, setPickupPoint] = useState<ZasilkovnaPoint | null>(null);
  const [widgetError, setWidgetError] = useState<string | null>(null);
  // chyba ze serveru, kterou zákazník mezitím napravil výběrem výdejního místa
  const [resolvedError, setResolvedError] = useState<string | null>(null);
  const { cart, clear } = useCart();
  const cartBoxes = useCartBoxes();
  const catalog = useCatalog();
  const href = useEshopHref();
  const hydrated = useHydrated();
  const [state, formAction, pending] = useActionState(submitCheckoutAction, initialState);
  const [values, setValues] = useState<Values>(() => ({
    ...emptyValues,
    paymentMethodId: defaultPaymentMethodId(cardPaymentAvailable),
  }));
  // Slevové kódy z košíku (localStorage) — e-mail se k ověření omezení
  // předá až chvíli po dopsání, ne po každém písmenu.
  const [couponEmail, setCouponEmail] = useState<string | undefined>(undefined);
  useEffect(() => {
    const email = values.email.trim();
    const timer = setTimeout(() => setCouponEmail(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : undefined), 600);
    return () => clearTimeout(timer);
  }, [values.email]);
  const coupons = useCoupons(cart, couponEmail);
  // Opuštěný košík (30. 11. 2026): e-mail + položky se uloží chvíli po dopsání,
  // aby stávající zákazník mohl dostat připomínku, když objednávku nedokončí.
  useEffect(() => {
    if (!couponEmail || cart.length === 0) return;
    const timer = setTimeout(() => {
      saveCheckoutDraftAction(couponEmail, values.name, cart.map((line) => ({ sku: line.sku, quantity: line.quantity }))).catch(() => {});
    }, 1500);
    return () => clearTimeout(timer);
  }, [couponEmail, values.name, cart]);
  // e-mail si prohlížeč zapamatuje, aby příště nabídl partnerskou slevu už v košíku
  useEffect(() => {
    if (couponEmail) rememberCheckoutEmail(couponEmail);
  }, [couponEmail]);
  // Nákup za kartu z MojeBegina („Objednat znovu“): údaje karty se načtou
  // ze serveru podle podepsaného pasu a předvyplní se. Zákazník je může
  // upravit — faktura se vystaví podle toho, co v pokladně potvrdí.
  const handoff = useCustomerHandoff();
  // Zapamatované údaje (29. 11. 2026, Lucie): stálý zákazník nic znovu nevyplňuje.
  const [rememberMe, setRememberMe] = useState(false); // Lucie 12. 12. 2026: aktivní volba zákazníka
  const [loadedFromMemory, setLoadedFromMemory] = useState(false);
  // Pokladna krok za krokem (5. 12. 2026, Lucie): 1 údaje → 2 doprava, platba a Objednat (co nejmíň kroků).
  const [step, setStep] = useState<1 | 2>(1);
  const [buyerChosen, setBuyerChosen] = useState(false);
  const [editDetails, setEditDetails] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);
  const step1Ref = useRef<HTMLDivElement>(null);
  const step2Ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (handoff) return; // pas z MojeBegina má přednost
    let saved: RememberedDetails | null = accountDetails;
    if (!saved) {
      try {
        saved = parseRemembered(window.localStorage.getItem(REMEMBER_KEY));
      } catch {
        saved = null;
      }
    }
    if (!saved) return;
    const remembered = saved;
    let cancelled = false;
    // až po vykreslení (údaje jsou jen v prohlížeči, server je nezná)
    Promise.resolve().then(() => {
      if (cancelled) return;
      setValues((prev) => {
        const next = { ...prev } as Record<string, unknown>;
        for (const [k, v] of Object.entries(remembered)) {
          const cur = next[k];
          if (typeof v === "boolean" || cur === "" || cur === undefined) next[k] = v;
        }
        return next as typeof prev;
      });
      setLoadedFromMemory(true);
    });
    return () => {
      cancelled = true;
    };
  }, [handoff, accountDetails]);
  function forgetMe() {
    try {
      window.localStorage.removeItem(REMEMBER_KEY);
    } catch {
      // úložiště nedostupné
    }
    setRememberMe(false);
    setLoadedFromMemory(false);
    setValues((prev) => ({ ...emptyValues, shippingMethodId: prev.shippingMethodId, paymentMethodId: prev.paymentMethodId, boxes: prev.boxes, note: prev.note }));
  }
  // Firma podle IČO z ARES (29. 11. 2026): po napsání 8 číslic se doplní název, DIČ a sídlo.
  const [aresNote, setAresNote] = useState<string | null>(null);
  const aresAsked = useRef<string>("");
  function onIcoChange(raw: string) {
    setValues((prev) => ({ ...prev, billingIco: raw }));
    (document.getElementById("billingIco") as HTMLInputElement | null)?.setCustomValidity("");
    const ico = raw.replace(/\s+/g, "");
    // ARES jen pro české firmy – slovenské IČO by v ARES našlo cizí českou firmu (5. 12. 2026, Kreativ gang)
    if (values.billingCountry !== "Česká republika") return;
    if (!/^\d{8}$/.test(ico) || aresAsked.current === ico) return;
    aresAsked.current = ico;
    setAresNote("Hledám firmu v ARES…");
    checkoutAresAction(ico)
      .then((r) => {
        if (!r.ok) {
          setAresNote(r.reason === "not_found" ? "IČO jsme v ARES nenašli – vyplňte údaje ručně." : null);
          return;
        }
        setValues((prev) => ({
          ...prev,
          billingCompany: r.name,
          billingDic: prev.billingDic || r.dic || "",
          billingStreet: r.street,
          billingCity: r.city,
          billingZip: r.zip,
          billingCountry: "Česká republika",
        }));
        setAresNote(`Doplněno z ARES: ${r.name}. Zkontrolujte prosím adresu.`);
      })
      .catch(() => setAresNote(null));
  }
  const [prefill, setPrefill] = useState<HandoffPrefill | null>(null);
  const [locationId, setLocationId] = useState<string>("");
  useEffect(() => {
    let cancelled = false;
    if (!handoff) {
      setPrefill(null);
      return;
    }
    handoffPrefillAction(handoff)
      .then((result) => {
        if (cancelled) return;
        if (!result.ok) {
          storeHandoff(null);
          setPrefill(null);
          return;
        }
        const p = result.prefill;
        setPrefill(p);
        const location = p.locations[0] ?? null;
        setLocationId(location?.id ?? "");
        setValues((prev) => ({
          ...prev,
          name: prev.name || p.contact.name || "",
          email: prev.email || p.contact.email || "",
          phone: prev.phone || p.contact.phone || location?.contactPhone || "",
          // objednávka za zákazníka bez IČO (Jarin 7. 12. 2026) = nákup na jméno
          ...(p.company
            ? { companyPurchase: true, billingCompany: p.company.name, billingIco: p.company.ico, billingDic: p.company.dic ?? "" }
            : {}),
          billingStreet: prev.billingStreet || p.registered?.street || "",
          billingCity: prev.billingCity || p.registered?.city || "",
          billingZip: prev.billingZip || p.registered?.zip || "",
          billingCountry: "Česká republika",
          ...(location ? locationValues(location, p) : {}),
        }));
      })
      .catch(() => {
        if (!cancelled) setPrefill(null);
      });
    return () => {
      cancelled = true;
    };
  }, [handoff]);

  // Vzorky k první begině (24. 11. 2026): pro všechny, bez IČO. Dárek jednou na
  // zákazníka — jakmile je vyplněný e-mail, zeptáme se serveru, jestli ho už čerpal.
  const hasTasting = cartHasCafeTasting(cart);
  const tastingEmail = values.email.trim().toLowerCase();
  const tastingEmailValid = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(tastingEmail);
  // 2. 12. 2026: kontrola i podle telefonu a IČO
  const tastingPhone = values.phone.replace(/\D/g, "");
  const tastingIco = values.billingIco.replace(/\s/g, "");
  const tastingKey = `${tastingEmail}|${tastingPhone}|${tastingIco}`;
  const [giftCheck, setGiftCheck] = useState<{ email: string; eligible: boolean } | null>(null);
  useEffect(() => {
    if (!hasTasting || !tastingEmailValid) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      checkTastingGiftAction(tastingEmail, tastingPhone, tastingIco)
        .then((eligible) => {
          if (!cancelled) setGiftCheck({ email: tastingKey, eligible });
        })
        .catch(() => undefined);
    }, 500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [hasTasting, tastingEmail, tastingEmailValid, tastingPhone, tastingIco, tastingKey]);
  // server odmítl vzorky zdarma (dárek už čerpal) → hned ukázat cenu 49 Kč
  const giftRefused = state !== null && state !== undefined && "error" in state && state.tastingGiftUsed === true;
  const tastingGift = !giftRefused && !(tastingEmailValid && giftCheck?.email === tastingKey && !giftCheck.eligible);

  function chooseLocation(id: string) {
    setLocationId(id);
    const location = prefill?.locations.find((l) => l.id === id);
    if (location && prefill) setValues((prev) => ({ ...prev, ...locationValues(location, prefill) }));
  }

  function leaveHandoff() {
    storeHandoff(null);
    setPrefill(null);
    setValues((prev) => ({ ...prev, companyPurchase: false, billingCompany: "", billingIco: "", billingDic: "", deliverySameAsBilling: true }));
  }

  // Token = budoucí id objednávky. Dvojí odeslání (dvojklik, opakování po
  // výpadku sítě) tak na serveru nevytvoří dvě objednávky.
  const [orderToken] = useState(() =>
    typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : ""
  );

  const confirmation = state && "confirmation" in state ? state.confirmation : null;
  const savedOrderId = state && "confirmation" in state ? state.savedOrderId : null;
  const email = state && "confirmation" in state ? state.email : "off";
  const orderNumber = state && "confirmation" in state ? state.orderNumber : null;
  const sellerShare = state && "confirmation" in state ? state.sellerShare ?? null : null;

  const redirect = state && "redirectTo" in state ? state : null;
  const redirectTo = redirect?.redirectTo ?? null;

  // Meta Pixel (jen se souhlasem): zahájení pokladny jednou za návštěvu stránky.
  const checkoutTracked = useRef(false);
  useEffect(() => {
    if (checkoutTracked.current || !hydrated) return;
    const cartLines = resolveCartLines(cart, catalog);
    if (cartLines.length === 0) return;
    checkoutTracked.current = true;
    trackMeta("InitiateCheckout", {
      content_type: "product",
      content_ids: cartLines.map((line) => line.sku),
      num_items: cartLines.reduce((sum, line) => sum + line.quantity, 0),
    });
  }, [hydrated, cart, catalog]);

  // Měření: pokladna na firmu (kavárny a bistra) — zaškrtnuto ručně,
  // předvyplněno z účtu kavárny nebo povinně u ochutnávky do podniku.
  useEffect(() => {
    if (values.companyPurchase) trackCompanyCheckout();
  }, [values.companyPurchase]);

  useEffect(() => {
    if (confirmation) {
      trackOrderSource();
      // objednávka za zákazníka hotová — pas obchodníka v tomto prohlížeči končí (Jarin 7. 12. 2026)
      if (sellerShare) storeHandoff(null);
      clear();
      cartBoxes.clear();
      clearStoredCoupons();
    }
  }, [confirmation, clear, cartBoxes, sellerShare]);

  // Platba kartou: objednávka je uložená (server vrátil její id). Nejdřív si
  // ji prohlížeč zapamatuje, teprve pak vyprázdní košík a otevře Stripe —
  // návrat ze Stripe (Zpět, obnovení, nová návštěva) tak nabídne „Zaplatit
  // objednávku“ místo nové objednávky (PendingOrderNotice).
  useEffect(() => {
    if (redirect) {
      trackOrderSource();
      rememberPendingOrder(redirect.orderId, redirect.orderNumber);
      clear();
      cartBoxes.clear();
      clearStoredCoupons();
      window.location.assign(redirect.redirectTo);
    }
  }, [redirect, clear, cartBoxes]);

  // Meta: souhlas s reklamními cookies a _fbp/_fbc se odešlou s objednávkou;
  // nákup (Purchase) pak pošle server až po úplném zaplacení.
  // Hodnoty se doplní těsně před odesláním (souhlas se mohl změnit).
  function fillMetaSignals(event: React.FormEvent<HTMLFormElement>) {
    try {
      // za zákazníka si údaje nepamatujeme — patří zákazníkovi, ne obchodníkovi
      if (prefill?.seller) {
        // nic
      } else if (rememberMe) window.localStorage.setItem(REMEMBER_KEY, JSON.stringify(pickRemembered(values)));
      else window.localStorage.removeItem(REMEMBER_KEY);
    } catch {
      // úložiště nedostupné — údaje se jen nezapamatují
    }
    const signals = checkoutMetaSignals({ window, document });
    const form = event.currentTarget;
    for (const [name, value] of Object.entries(signals)) {
      const input = form.elements.namedItem(name);
      if (input instanceof HTMLInputElement) input.value = value;
    }
  }

  if (redirectTo) {
    // Po návratu tlačítkem Zpět zůstane stránka v tomto stavu — nabídka
    // zaplatit tutéž objednávku se ukáže pod textem.
    return (
      <div className="max-w-xl mx-auto">
        <p className="text-sm text-neutral-600 mb-4">Přesměrovávám na platbu kartou…</p>
        <PendingOrderNotice />
      </div>
    );
  }

  if (confirmation) {
    return (
      <div className="max-w-xl mx-auto">
        <div className="flex items-center gap-2 mb-2">
          <CircleCheck className="w-6 h-6 text-begina-primary-900" />
          <h1 className="text-2xl font-semibold tracking-tight">Děkujeme za objednávku</h1>
        </div>
        {sellerShare && <SellerSharePanel share={sellerShare} email={confirmation.email} />}
        {savedOrderId ? (
          <p className="text-sm text-begina-accent-900 bg-begina-accent-100 rounded-lg px-3 py-2 mb-6">
            Testovací provoz: objednávka je uložená v Objednávkách Moje Begina ({orderNumber !== null ? "číslo" : "reference"}{" "}
            <span className="font-mono">{orderNumber ?? savedOrderId.slice(0, 8)}</span>).{" "}
            {email === "sent"
              ? "Potvrzení jsme poslali e-mailem (v testovacím provozu jen na testovací adresy)."
              : email === "failed"
                ? "Potvrzovací e-mail se nepodařilo odeslat — objednávka je i tak uložená."
                : "Potvrzovací e-mail se v tomto prostředí neposílá."}
          </p>
        ) : (
          <p className="text-sm text-begina-accent-900 bg-begina-accent-100 rounded-lg px-3 py-2 mb-6">
            Náhled: objednávka nebyla nikam odeslána. V ostré verzi se uloží do Objednávek
            v Moje Begina a zákazníkovi přijde potvrzovací e-mail na {confirmation.email}.
          </p>
        )}
        <div className="border border-neutral-200 rounded-2xl p-5 text-sm">
          <ul className="divide-y divide-neutral-100">
            {confirmation.pricedCart.lines.map((line) => (
              <li key={line.sku} className="py-2 flex justify-between gap-3">
                <span>
                  {line.quantity}× {line.name}
                </span>
                <span className="tabular-nums whitespace-nowrap">{formatKc(line.lineTotalKc)}</span>
              </li>
            ))}
            {confirmation.pricedCart.discountKc > 0 && (
              <li className="py-2 flex justify-between gap-3">
                <span>Sleva ({confirmation.pricedCart.coupons.map((c) => couponDisplayName(c)).join(", ")})</span>
                <span className="tabular-nums whitespace-nowrap">−{formatKc(confirmation.pricedCart.discountKc)}</span>
              </li>
            )}
            {confirmation.pricedCart.packaging && (
              <li className="py-2 flex justify-between gap-3">
                <span>
                  {confirmation.pricedCart.packaging.quantity}× {confirmation.pricedCart.packaging.name}
                </span>
                <span className="tabular-nums whitespace-nowrap">{formatKc(confirmation.pricedCart.packaging.lineTotalKc)}</span>
              </li>
            )}
            <li className="py-2 flex justify-between gap-3">
              <span>{confirmation.delivery?.country === "Slovensko" && confirmation.pricedCart.shipping.id === "rozvoz" && slovakiaSelfTransport("sk") ? SLOVAKIA_SELF_TRANSPORT_SUMMARY_LABEL : confirmation.pricedCart.shipping.label}</span>
              <span className="tabular-nums whitespace-nowrap">
                {confirmation.delivery?.country === "Slovensko" && confirmation.pricedCart.shipping.id === "rozvoz" && slovakiaSelfTransport("sk")
                  ? SLOVAKIA_SELF_TRANSPORT_SUMMARY
                  : formatKc(confirmation.pricedCart.shippingKc)}
              </span>
            </li>
            <li className="pt-3 flex justify-between gap-3 font-semibold">
              <span>Celkem</span>
              <span className="tabular-nums whitespace-nowrap">{formatKc(confirmation.pricedCart.totalKc)}</span>
            </li>
          </ul>
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {orderPartyBlocks(partiesFromCheckout(confirmation)).map((block) => (
              <PartyCard key={block.title} block={block} />
            ))}
          </div>
          <dl className="mt-5 grid grid-cols-[7rem_1fr] gap-y-1.5 text-neutral-600">
            <dt>Doprava</dt>
            <dd className="text-begina-primary-900">{shippingMethodText(partiesFromCheckout(confirmation))}</dd>
            <dt>Platba</dt>
            <dd className="text-begina-primary-900">{confirmation.payment.label}</dd>
            {confirmation.note && (
              <>
                <dt>Poznámka</dt>
                <dd className="text-begina-primary-900">{confirmation.note}</dd>
              </>
            )}
          </dl>
        </div>
        {/* Zákaznické recenze Google — Googlu se nic nepošle, dokud zákazník neklikne */}
        {savedOrderId && orderNumber !== null && (
          <GoogleReviewsOptIn
            getPayload={async () =>
              googleReviewsPayload({
                orderNumber,
                email: confirmation.email,
                country: confirmation.delivery?.country ?? confirmation.billing.country,
                orderedAt: new Date(),
              })
            }
          />
        )}
        {savedOrderId && confirmation.payment.id === "prevod" && (
          <ShopLink
            href={`/objednavka/${savedOrderId}`}
            className="mt-6 flex w-full justify-center bg-begina-primary-900 text-white text-sm font-medium rounded-lg px-4 py-2.5"
          >
            Platební údaje a QR kód
          </ShopLink>
        )}
        <ShopLink href="/" className="mt-6 inline-block text-sm font-medium underline underline-offset-2">
          Zpět do e-shopu
        </ShopLink>
      </div>
    );
  }

  if (!hydrated) {
    return <p className="text-sm text-neutral-500">Načítám košík…</p>;
  }

  const lines = resolveCartLines(cart, catalog, { tastingGiftEligible: tastingGift });
  const tastingWithoutBegina = hasTasting && !cartHasTastingBegina(cart.map((line) => line.sku), (sku) => catalog.getVariant(sku));
  const tastingGiftShown = lines.some((line) => isCafeTasting(line.product) && line.lineTotalKc === 0);
  const containsAgeRestricted = lines.some((line) => line.product.isAgeRestricted || isCafeTastingAlcohol(line.variant.sku));
  // Server objednávku s neověřenými alergeny odmítne (priceCart); tady jen
  // zákazníkovi řekneme proč, ještě před vyplněním formuláře.
  const blockedLines = lines.filter((line) => !isOrderable(line.product));

  if (lines.length === 0) {
    return (
      <>
        <PendingOrderNotice />
        <div className="border border-dashed border-neutral-300 rounded-2xl p-8 text-center">
          <p className="text-neutral-600 mb-4">V košíku nic není.</p>
          <ShopLink href="/" className="inline-flex bg-begina-primary-900 text-white text-sm font-medium rounded-lg px-4 py-2.5">
            Prohlédnout nabídku
          </ShopLink>
        </div>
      </>
    );
  }

  // Cena dopravy jen pro zobrazení — server ji spočítá znovu (priceCart).
  // Volitelné krabice (boxOption.ts): jedna na každé balení 3 l mimo sirupy.
  const boxesMax = boxCount(lines);
  // 22. 11. 2026 (Lucie): krabice se volí v košíku u každého balení (useCartBoxes).
  const boxes = clampBoxes(boxesFromSelection(lines, cartBoxes.boxed), boxesMax);
  const boxesKc = boxes * BOX_PRICE_KC;
  // Ochutnávkový set sirupů se do chlazeného balíku přibaluje (hmotnost dopravu
  // nezdražuje); samotný set chlazenou přepravou nejde (tastingSet.ts).
  const onlyTastingSets = lines.length > 0 && lines.every((line) => isTastingSet(line.product));
  const quoteLines = lines.filter((line) => !isTastingSet(line.product) && !line.free && !isCafeTastingSku(line.sku)).map((line) => ({
    sku: line.sku,
    name: line.name,
    quantity: line.quantity,
    weightGrams: line.variant.weightGrams,
  })).concat(boxWeightLines(boxes));
  // Zásilkovna se nabízí jen u košíku, kde jsou pouze kapsičky sirupu (zasilkovna.ts);
  // jinak ji zákazník vůbec nevidí. Když ji nabídnout jde, je první.
  const zasilkovnaQuote = quoteZasilkovnaShipping(lines);
  const destination = shippingDestination({ enabled: slovakia, sameAsBilling: values.deliverySameAsBilling, billingCountry: values.billingCountry, zip: values.zip });
  // Zásilkovna jen v Česku — při doručení na Slovensko se vůbec nenabízí.
  const zasilkovnaOffered = zasilkovna && zasilkovnaQuote.available && destination !== "sk";
  const shippingMethods = [
    ...allShippingMethods.filter((method) => method.id === ZASILKOVNA_METHOD_ID && zasilkovnaOffered),
    ...allShippingMethods.filter((method) => method.id !== ZASILKOVNA_METHOD_ID && !(onlyTastingSets && method.id === "rozvoz")),
  ];
  const deliveryCountryLabel = destination === "sk" ? "Slovensko" : DELIVERY_COUNTRY;
  // Slovensko: jen platba kartou (bankovní převod se nenabízí).
  const fromSlovakia = slovakPayer({ billingCountry: values.billingCountry, destination });
  const paymentMethods = paymentMethodsFor(cardPaymentAvailable, { slovakPayer: fromSlovakia });
  const selectedPaymentId = paymentMethods.some((m) => m.id === values.paymentMethodId && m.available)
    ? values.paymentMethodId
    : (paymentMethods.find((m) => m.available)?.id ?? values.paymentMethodId);
  const quotes = new Map(
    shippingMethods.map((method) => [
      method.id,
      method.id === ZASILKOVNA_METHOD_ID ? zasilkovnaQuote : quoteShipping(method, quoteLines, shippingMode, OPERATOR, method.id === "rozvoz" ? destination : "cz"),
    ])
  );
  const selectedShippingId =
    zasilkovnaOffered && !shippingChosen
      ? ZASILKOVNA_METHOD_ID
      : shippingMethods.some((method) => method.id === values.shippingMethodId)
        ? values.shippingMethodId
        : shippingMethods[0].id;
  const shipping = shippingMethods.find((method) => method.id === selectedShippingId) ?? shippingMethods[0];
  const quote = quotes.get(shipping.id)!;

  function openZasilkovnaWidget() {
    setWidgetError(null);
    type PacketaWindow = Window & { Packeta?: { Widget: { pick: (key: string, cb: (point: unknown) => void, options?: object) => void } } };
    const pick = () => {
      const packeta = (window as PacketaWindow).Packeta;
      if (!packeta) {
        setWidgetError("Mapu výdejních míst se nepodařilo načíst. Zkuste to prosím znovu.");
        return;
      }
      packeta.Widget.pick(
        ZASILKOVNA_WIDGET_KEY,
        (raw) => {
          if (raw === null || raw === undefined) return; // zákazník okno zavřel
          const point = pointFromWidget(raw);
          if (point) {
            setPickupPoint(point);
            setStepError(null);
            setResolvedError(state && "error" in state ? state.error : null);
          }
          else setWidgetError("Toto výdejní místo nejde použít — vyberte prosím jiné v České republice.");
        },
        {
          country: "cz",
          language: "cs",
          vendors: [{ country: "cz" }, { country: "cz", group: "zbox" }],
          weight: zasilkovnaQuote.available && zasilkovnaQuote.weightGrams ? zasilkovnaQuote.weightGrams / 1000 : undefined,
        }
      );
    };
    if ((window as PacketaWindow).Packeta) {
      pick();
      return;
    }
    const script = document.createElement("script");
    script.src = ZASILKOVNA_WIDGET_SCRIPT;
    script.async = true;
    script.onload = pick;
    script.onerror = () => setWidgetError("Mapu výdejních míst se nepodařilo načíst. Zkuste to prosím znovu.");
    document.head.appendChild(script);
  }
  const subtotalKc = lines.reduce((sum, line) => sum + line.lineTotalKc, 0);
  // Sleva a doprava zdarma ze slevových kódů (ověřené serverem; při
  // odeslání je server spočítá znovu).
  const discountKc = Math.min(coupons.preview.discountKc, subtotalKc);
  const shippingKc = quote.available && !coupons.preview.freeShipping ? quote.priceKc : 0;
  const appliedCodes = coupons.preview.applied.map((a) => a.code);

  function set<K extends keyof Values>(key: K, value: Values[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  const totalKc = subtotalKc - discountKc + shippingKc + boxesKc;
  const buyerKnown = buyerChosen || loadedFromMemory || prefill !== null;
  const detailsComplete =
    [values.name, values.email, values.phone, values.billingStreet, values.billingCity, values.billingZip].every((v) => v.trim() !== "") &&
    (!values.companyPurchase || (values.billingIco.trim() !== "" && values.billingCompany.trim() !== ""));
  // stálý zákazník: místo 10 políček jen kartička s údaji a „Upravit“
  const showDetailsCard = (loadedFromMemory || prefill !== null) && !editDetails && detailsComplete;
  const nextButtonClass = "w-full h-12 rounded-lg bg-[#A51C1C] hover:bg-[#8A1616] text-white text-base font-semibold shadow-md shadow-[#A51C1C]/20";

  function chooseBuyer(company: boolean) {
    setBuyerChosen(true);
    set("companyPurchase", company);
    // hned na první políčko (IČO / jméno), ať je jasné, co vyplnit dál
    window.setTimeout(() => {
      const el = document.getElementById(company ? "billingIco" : "name") as HTMLInputElement | null;
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      el?.focus({ preventScroll: true });
    }, 50);
  }
  function goToStep(next: 1 | 2) {
    setStepError(null);
    setStep(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  // Další krok až po kontrole viditelných povinných polí kroku 1.
  function goNext() {
    const fields = step1Ref.current ? Array.from(step1Ref.current.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input, select, textarea")) : [];
    // Re-audit Muse 12. 12. 2026: neplatné IČO (kontrolní číslice) nepustit do 2. kroku
    const icoField = document.getElementById("billingIco") as HTMLInputElement | null;
    if (icoField) {
      const bad = values.companyPurchase && values.billingIco.trim() !== "" && normalizeIco(values.billingIco, values.billingCountry as BillingCountry) === null;
      icoField.setCustomValidity(bad ? "Zkontrolujte IČO, toto číslo neexistuje." : "");
    }
    for (const field of fields) {
      if (field.type === "hidden" || field.closest("[hidden]")) continue;
      if (!field.checkValidity()) {
        field.reportValidity();
        return;
      }
    }
    goToStep(2);
  }
  // Zásilkovna bez výdejního místa: upozornit hned, ne až chybou ze serveru
  function checkBeforeSubmit(event: React.FormEvent<HTMLFormElement>) {
    if (shipping.requiresPickupPoint && !pickupPoint) {
      event.preventDefault();
      setStepError("Vyberte prosím výdejní místo Zásilkovny.");
      return;
    }
    fillMetaSignals(event);
  }

  const billingCountryField = (
      <div>
        <label htmlFor="billingCountry" className={labelClass}>{values.companyPurchase ? "Sídlo firmy" : "Země"}</label>
        <select id="billingCountry" name="billingCountry" autoComplete="billing country-name" value={values.billingCountry} onChange={(e) => set("billingCountry", e.target.value)} className={inputClass}>
          {BILLING_COUNTRIES.map((country) => (
            <option key={country} value={country}>{country}</option>
          ))}
        </select>
      </div>
  );
  const billingAddressFields = (
    <>
      <div>
        <label htmlFor="billingStreet" className={labelClass}>{values.companyPurchase ? "Sídlo – ulice a číslo domu" : "Ulice a číslo domu"}</label>
        <input id="billingStreet" name="billingStreet" autoComplete="billing street-address" required value={values.billingStreet} onChange={(e) => set("billingStreet", e.target.value)} className={inputClass} />
      </div>
      <div className="grid grid-cols-[1fr_8rem] gap-3">
        <div>
          <label htmlFor="billingCity" className={labelClass}>Město</label>
          <input id="billingCity" name="billingCity" autoComplete="billing address-level2" required value={values.billingCity} onChange={(e) => set("billingCity", e.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="billingZip" className={labelClass}>PSČ</label>
          <input id="billingZip" name="billingZip" autoComplete="billing postal-code" inputMode="numeric" required value={values.billingZip} onChange={(e) => set("billingZip", e.target.value)} className={inputClass} />
        </div>
      </div>
      {!values.companyPurchase && billingCountryField}
    </>
  );

  return (
    <>
    <PendingOrderNotice />
    <form action={formAction} onSubmitCapture={checkBeforeSubmit} className="grid grid-cols-1 lg:grid-cols-[1fr_20rem] gap-8 lg:gap-10 items-start">
      <input type="hidden" name="cart" value={JSON.stringify(cart)} />
      <input type="hidden" name="tastingGiftShown" value={tastingGiftShown ? "1" : "0"} />
      <input type="hidden" name="couponCodes" value={JSON.stringify(appliedCodes)} />
      <input type="hidden" name="orderToken" value={orderToken} />
      {prefill && handoff && <input type="hidden" name="handoff" value={handoff} />}
      <input type="hidden" name="adConsent" defaultValue="0" />
      <input type="hidden" name="fbp" defaultValue="" />
      <input type="hidden" name="fbc" defaultValue="" />
      {/* Past na roboty — člověk pole nevidí ani na něj neskočí tabulátorem. */}
      <div aria-hidden="true" className="absolute -left-[9999px] w-px h-px overflow-hidden">
        <label htmlFor="website">Web (nevyplňujte)</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>

      <div className="flex flex-col gap-6 min-w-0">
        <div>
          {/* 5. 12. 2026 (Lucie): krok zpět vždy nahoře – do košíku, nebo k údajům */}
          {step === 1 ? (
            <ShopLink href="/kosik" className="mb-2 inline-flex items-center gap-1 h-9 text-sm text-neutral-600 hover:text-[#2A2622]">
              <ChevronLeft className="w-4 h-4" aria-hidden="true" /> Zpět do košíku
            </ShopLink>
          ) : (
            <button type="button" onClick={() => goToStep(1)} className="mb-2 inline-flex items-center gap-1 h-9 text-sm text-neutral-600 hover:text-[#2A2622]">
              <ChevronLeft className="w-4 h-4" aria-hidden="true" /> Zpět k údajům
            </button>
          )}
          <h1 className="text-2xl font-semibold tracking-tight">Objednávka</h1>
          <CheckoutSteps step={step} onGo={goToStep} />
        </div>
        {step === 1 && (
          <p className="lg:hidden -mt-2 flex justify-between gap-3 rounded-lg border border-[#E3D9C9] bg-[#FAF6EF] px-3 py-2.5 text-sm">
            <span className="text-neutral-600">Celkem k úhradě <span className="block text-xs">{VAT_NOTE_SHORT}</span></span>
            <span className="font-semibold tabular-nums">{formatKc(totalKc)}</span>
          </p>
        )}

        {/* KROK 1 – kdo nakupuje (5. 12. 2026, Lucie: pokladna krok za krokem) */}
        <div ref={step1Ref} hidden={step !== 1} className="flex flex-col gap-5">
          {prefill ? (
            <div className="rounded-lg border border-begina-primary-700/30 bg-begina-primary-50 px-3 py-2 text-sm">
              {prefill.seller ? (
                <p className="text-begina-primary-900">
                  🛒 Objednávka <strong>za zákazníka</strong>
                  {prefill.company ? (
                    <> {prefill.company.name} (IČO {prefill.company.ico})</>
                  ) : prefill.contact.name ? (
                    <> {prefill.contact.name}</>
                  ) : null}
                  {prefill.seller.name ? <> — zadává {prefill.seller.name}</> : null}. Zvolte platbu <strong>převodem</strong> — zákazníkovi přijde e-mail s QR kódem.
                </p>
              ) : (
                <p className="text-begina-primary-900">
                  Nakupujete za <strong>{prefill.company?.name}</strong> (IČO {prefill.company?.ico}) — údaje z MojeBegina.
                </p>
              )}
              <p className="text-xs text-neutral-600 mt-0.5">
                Pokud je něco jinak, opravte to — faktura se vystaví podle formuláře.{" "}
                <button type="button" onClick={leaveHandoff} className="underline">Nakupovat bez údajů firmy</button>
              </p>
              {/* Lucie 7. 12. 2026: objednávka za zákazníka bez IČO v MojeBegina – IČO a fakturační údaje jde doplnit tady */}
              {prefill.seller && !prefill.company && (
                <button
                  type="button"
                  onClick={() => {
                    if (values.companyPurchase) {
                      set("companyPurchase", false);
                    } else {
                      setEditDetails(true);
                      chooseBuyer(true);
                    }
                  }}
                  className="mt-2 inline-flex items-center rounded-lg border-2 border-[#A51C1C] bg-white px-3 h-10 text-sm font-semibold text-[#A51C1C]"
                >
                  {values.companyPurchase ? "Zákazník nakupuje na jméno (bez IČO)" : "+ Zákazník nakupuje na firmu – zadat IČO"}
                </button>
              )}
            </div>
          ) : (
            <fieldset>
              <legend className="text-lg font-semibold mb-3">Pro koho nakupujete?</legend>
              <div className="grid grid-cols-2 gap-2">
                {([
                  [true, "Pro firmu", "Kavárna, bistro – stačí IČO", Coffee],
                  [false, "Domů", "Nakupuji jako osoba", House],
                ] as const).map(([company, title, hint, Icon]) => {
                  const active = buyerKnown && values.companyPurchase === company;
                  return (
                    <button
                      key={title}
                      type="button"
                      aria-pressed={active}
                      onClick={() => chooseBuyer(company)}
                      className={`flex items-center gap-2.5 text-left rounded-xl border-2 px-3 py-2.5 ${active ? "border-[#A51C1C] bg-[#FBF3E6]" : "border-neutral-300 bg-white"}`}
                    >
                      {/* 5. 12. 2026 (Lucie): menší dlaždice, ať jsou pod nimi hned vidět políčka */}
                      <Icon className={`w-6 h-6 shrink-0 ${active ? "text-[#A51C1C]" : "text-neutral-500"}`} aria-hidden="true" />
                      <span className="min-w-0">
                        <span className="block text-base font-semibold leading-tight text-[#2A2622]">{title}</span>
                        <span className="block text-xs text-neutral-600 leading-snug">{hint}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}
          {values.companyPurchase && <input type="hidden" name="companyPurchase" value="on" />}

          {buyerKnown && showDetailsCard && (
            <div className="rounded-xl border border-begina-primary-700/30 bg-begina-primary-50 p-4 text-sm">
              <p className="font-medium text-begina-primary-900 mb-1">{accountDetails ? "Vaše údaje z účtu" : "Vaše údaje z minulé objednávky"}</p>
              {values.companyPurchase && <p className="text-[#2A2622]">{values.billingCompany} · IČO {values.billingIco}</p>}
              <p className="text-[#2A2622]">{values.name}</p>
              <p className="text-neutral-600">{values.billingStreet}, {values.billingZip} {values.billingCity}</p>
              <p className="text-neutral-600">{values.email} · {values.phone}</p>
              <div className="mt-2 flex gap-4">
                <button type="button" onClick={() => setEditDetails(true)} className="underline underline-offset-2 text-begina-primary-900">Upravit údaje</button>
                {loadedFromMemory && !accountDetails && <button type="button" onClick={forgetMe} className="underline underline-offset-2 text-neutral-600">Smazat je</button>}
              </div>
            </div>
          )}

          <div hidden={!buyerKnown || showDetailsCard} className="flex flex-col gap-3">
            {values.companyPurchase && (
              <>
                {/* IČO první; ARES jen pro české firmy, slovenská firma se přepne odkazem (5. 12. 2026) */}
                <input type="hidden" name="billingCountry" value={values.billingCountry} />
                <div className="grid grid-cols-[1fr_7.5rem] gap-3">
                  <div>
                    <label htmlFor="billingIco" className={labelClass}>IČO {values.billingCountry === "Česká republika" && <span className="font-normal">– firmu doplníme z ARES</span>}</label>
                    <input id="billingIco" name="billingIco" inputMode="numeric" autoComplete="off" required value={values.billingIco} onChange={(e) => onIcoChange(e.target.value)} className={inputClass} />
                  </div>
                  <div>
                    <label htmlFor="billingDic" className={labelClass}>DIČ (nepovinné)</label>
                    <input id="billingDic" name="billingDic" placeholder="CZ…" value={values.billingDic} onChange={(e) => set("billingDic", e.target.value)} className={inputClass} />
                  </div>
                </div>
                {aresNote && values.billingCountry === "Česká republika" && <p className="text-sm text-begina-primary-900" role="status">{aresNote}</p>}
                <button
                  type="button"
                  onClick={() => { setAresNote(null); set("billingCountry", values.billingCountry === "Česká republika" ? "Slovensko" : "Česká republika"); }}
                  className="self-start -mt-1 text-sm text-neutral-600 underline underline-offset-2"
                >
                  {values.billingCountry === "Česká republika" ? "Firma ze Slovenska? Vyplníte údaje sami" : "Firma z Česka?"}
                </button>
                <div>
                  <label htmlFor="billingCompany" className={labelClass}>Název firmy</label>
                  <input id="billingCompany" name="billingCompany" autoComplete="billing organization" required value={values.billingCompany} onChange={(e) => set("billingCompany", e.target.value)} className={inputClass} />
                </div>
                {billingAddressFields}
              </>
            )}
            <div>
              <label htmlFor="name" className={labelClass}>{values.companyPurchase ? "Vaše jméno a příjmení" : "Jméno a příjmení"}</label>
              <input id="name" name="name" autoComplete="name" required value={values.name} onChange={(e) => set("name", e.target.value)} className={inputClass} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <ContactInput kind="email" id="email" name="email" label="E-mail" autoComplete="email" value={values.email} onChange={(v) => set("email", v)} inputClass={inputClass} labelClass={labelClass} />
              <ContactInput kind="phone" id="phone" name="phone" label="Telefon" autoComplete="tel" value={values.phone} onChange={(v) => set("phone", v)} inputClass={inputClass} labelClass={labelClass} />
            </div>
            {!values.companyPurchase && billingAddressFields}
          </div>
          {hasTasting && buyerKnown && (
            <p className="rounded-lg border border-begina-primary-700/30 bg-begina-primary-50 px-3 py-2 text-sm text-begina-primary-900">
              {tastingGift ? CAFE_TASTING_CHECKOUT_NOTE : CAFE_TASTING_GIFT_USED_NOTE}
            </p>
          )}
          {buyerKnown && (
            <button type="button" onClick={goNext} className={nextButtonClass}>
              Pokračovat na dopravu a platbu
            </button>
          )}
        </div>

        {/* KROK 2 – doprava, platba a souhrn s tlačítkem Objednat */}
        <div ref={step2Ref} hidden={step !== 2} className="flex flex-col gap-6">
        <fieldset>
          <legend className="font-medium mb-3">Doručení</legend>
          <div className="flex flex-col gap-2">
            {shippingMethods.map((method) => {
              const methodQuote = quotes.get(method.id)!;
              return (
                <label
                  key={method.id}
                  className={`flex items-start gap-3 border rounded-xl p-3.5 ${
                    methodQuote.available ? "cursor-pointer" : "cursor-not-allowed"
                  } ${selectedShippingId === method.id ? "border-begina-primary-900" : "border-neutral-200"}`}
                >
                  <input
                    type="radio"
                    name="shippingMethodId"
                    value={method.id}
                    disabled={!methodQuote.available}
                    checked={selectedShippingId === method.id}
                    onChange={() => {
                      set("shippingMethodId", method.id);
                      setShippingChosen(true);
                    }}
                    className="mt-1 accent-begina-primary-900"
                  />
                  <span className="flex-1">
                    <span className="flex justify-between gap-3 text-sm font-medium">
                      {method.id === "rozvoz" && slovakiaSelfTransport(destination) ? SLOVAKIA_SELF_TRANSPORT_METHOD_LABEL : method.label}
                      <span className={`tabular-nums whitespace-nowrap ${method.id === "rozvoz" && slovakiaSelfTransport(destination) ? "font-semibold text-begina-accent-900" : ""}`}>
                        {method.id === "rozvoz" && slovakiaSelfTransport(destination) ? SLOVAKIA_SELF_TRANSPORT_PRICE_LABEL : quoteLabel(methodQuote)}
                      </span>
                    </span>
                    <span className={`block mt-0.5 ${method.id === "rozvoz" && slovakiaSelfTransport(destination) ? "text-sm font-medium text-begina-accent-900" : "text-xs text-neutral-500"}`}>
                      {method.id === "rozvoz" && slovakiaSelfTransport(destination)
                        ? SLOVAKIA_SELF_TRANSPORT_METHOD_NOTE
                        : method.id === "rozvoz" && destination === "sk"
                          ? method.description.replace("v České republice", "na Slovensku")
                          : method.id === ZASILKOVNA_METHOD_ID
                            ? (zasilkovnaCartNote(lines) ?? method.description)
                            : method.description}
                    </span>
                    {!methodQuote.available && (
                      <span className="block text-xs text-begina-accent-900 bg-begina-accent-100 rounded-lg px-2.5 py-1.5 mt-2" role="note">
                        {methodQuote.message}
                      </span>
                    )}
                  </span>
                </label>
              );
            })}
          </div>

          {shipping.requiresPickupPoint && (
            <div className="mt-4 flex flex-col gap-3">
              <p className="font-medium text-sm">Výdejní místo</p>
              <input type="hidden" name="pickupPointId" value={pickupPoint?.id ?? ""} />
              <input type="hidden" name="pickupPointName" value={pickupPoint?.name ?? ""} />
              <input type="hidden" name="pickupPointStreet" value={pickupPoint?.street ?? ""} />
              <input type="hidden" name="pickupPointCity" value={pickupPoint?.city ?? ""} />
              <input type="hidden" name="pickupPointZip" value={pickupPoint?.zip ?? ""} />
              {pickupPoint ? (
                <div className="border border-neutral-200 rounded-xl p-3.5 text-sm">
                  <p className="font-medium">{pickupPoint.name}</p>
                  <p className="text-neutral-600">
                    {[pickupPoint.street, `${pickupPoint.zip} ${pickupPoint.city}`].filter(Boolean).join(", ")}
                  </p>
                  <button type="button" onClick={openZasilkovnaWidget} className="underline text-sm mt-2">
                    Změnit výdejní místo
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={openZasilkovnaWidget}
                  className="self-start bg-begina-primary-900 text-white text-sm font-medium rounded-lg px-4 py-2.5"
                >
                  Vybrat výdejní místo nebo Z-BOX
                </button>
              )}
              {widgetError && (
                <p className="text-xs text-begina-accent-900 bg-begina-accent-100 rounded-lg px-2.5 py-1.5" role="alert">
                  {widgetError}
                </p>
              )}
              <p className="text-xs text-neutral-500">
                O uložení zásilky vám Zásilkovna pošle zprávu na telefon a e-mail uvedený výše.
              </p>
            </div>
          )}

          {shipping.requiresAddress && (
            <div className="mt-4 flex flex-col gap-3">
              <p className="font-medium text-sm">Doručovací údaje</p>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="deliverySameAsBilling"
                  checked={values.deliverySameAsBilling}
                  onChange={(e) => set("deliverySameAsBilling", e.target.checked)}
                  className="accent-begina-primary-900"
                />
                Doručit na fakturační údaje
              </label>
              {prefill && prefill.locations.length > 0 && (
                <div>
                  <label htmlFor="handoffLocation" className={labelClass}>Provozovna z MojeBegina</label>
                  <select id="handoffLocation" value={locationId} onChange={(e) => chooseLocation(e.target.value)} className={inputClass}>
                    {prefill.locations.map((location) => (
                      <option key={location.id} value={location.id}>
                        {location.label} — {location.street}, {location.zip} {location.city}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {/* 5. 12. 2026 (Lucie): bez vysvětlujících odstavců – jen upozornění, když je potřeba */}
              {values.deliverySameAsBilling ? (
                values.billingCountry !== deliveryCountryLabel ? (
                  <p className="text-xs text-begina-accent-900">
                    Doručujeme jen v České republice — zadejte prosím jinou doručovací adresu. {SLOVAKIA_ORDER_NOTE}
                  </p>
                ) : null
              ) : (
                <>
                  <div>
                    <label htmlFor="recipientName" className={labelClass}>Jméno a příjmení příjemce</label>
                    <input id="recipientName" name="recipientName" autoComplete="shipping name" required value={values.recipientName} onChange={(e) => set("recipientName", e.target.value)} className={inputClass} />
                  </div>
                  <div>
                    <label htmlFor="recipientCompany" className={labelClass}>Firma (nepovinné)</label>
                    <input id="recipientCompany" name="recipientCompany" autoComplete="shipping organization" value={values.recipientCompany} onChange={(e) => set("recipientCompany", e.target.value)} className={inputClass} />
                  </div>
                  <div>
                    <label htmlFor="street" className={labelClass}>Ulice a číslo domu</label>
                    <input id="street" name="street" autoComplete="shipping street-address" required value={values.street} onChange={(e) => set("street", e.target.value)} className={inputClass} />
                  </div>
                  <div className="grid grid-cols-[1fr_8rem] gap-3">
                    <div>
                      <label htmlFor="city" className={labelClass}>Město</label>
                      <input id="city" name="city" autoComplete="shipping address-level2" required value={values.city} onChange={(e) => set("city", e.target.value)} className={inputClass} />
                    </div>
                    <div>
                      <label htmlFor="zip" className={labelClass}>PSČ</label>
                      <input id="zip" name="zip" autoComplete="shipping postal-code" inputMode="numeric" required value={values.zip} onChange={(e) => set("zip", e.target.value)} className={inputClass} />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="deliveryCountry" className={labelClass}>Země</label>
                    <input id="deliveryCountry" value={deliveryCountryLabel} readOnly className={`${inputClass} bg-neutral-50 text-neutral-500`} />
                  </div>
                  <ContactInput kind="phone" id="recipientPhone" name="recipientPhone" label="Telefon pro doručení" autoComplete="shipping tel" value={values.recipientPhone} onChange={(v) => set("recipientPhone", v)} inputClass={inputClass} labelClass={labelClass} />
                </>
              )}
              {slovakia && destination === "sk" && !slovakiaSelfTransport(destination) ? (
                <p className="text-xs text-neutral-500">
                  {SLOVAKIA_SELF_TRANSPORT
                    ? "Doručujeme v České republice. Zákazníci ze Slovenska si chlazenou přepravu objednají sami, alkoholické nápoje na Slovensko neprodáváme; zemi určíme podle PSČ."
                    : "Doručujeme v České republice a na Slovensko. Na Slovensko neposíláme alkoholické nápoje; zemi a cenu dopravy určíme podle PSČ."}
                </p>
              ) : null}
              {slovakia && destination === "sk" && slovakiaSelfTransport(destination) ? null : slovakia && destination === "sk" ? (
                slovakiaDeliveryZone(values.deliverySameAsBilling ? values.billingZip : values.zip) === "daily" ? (
                  <p role="note" className="text-xs text-neutral-600">Do vaší oblasti na Slovensku doručujeme chlazenou přepravou jen od úterý do pátku. V pondělí a o víkendu se nedoručuje, zásilka odeslaná na konci týdne proto dorazí až v úterý.</p>
                ) : (
                  <div role="note" className="text-sm rounded-lg bg-amber-50 text-amber-900 px-3 py-2 flex flex-col gap-2">
                    <p>
                      Do vaší oblasti na Slovensku doručujeme chlazenou přepravou jen ve dvou dnech v týdnu, přeprava proto může trvat až 6 dní. Zboží je po celou dobu v chladu. Čerstvé polévky a čaje k vám mohou dorazit s kratší zbývající trvanlivostí.
                    </p>
                    <label className="flex items-start gap-2 font-medium">
                      <input type="checkbox" name="slovakiaTransitAccepted" required className="mt-1" />
                      <span>Souhlasím s tím, že doručení může trvat až 6 dní.</span>
                    </label>
                  </div>
                )
              ) : null}

            </div>
          )}
        </fieldset>

        <fieldset>
          <legend className="font-medium mb-3">Platba</legend>
          <div className="flex flex-col gap-2">
            {paymentMethods.map((method) => (
              <label
                key={method.id}
                className={`flex items-start gap-3 border rounded-xl p-3.5 ${
                  method.available ? "cursor-pointer" : "opacity-50 cursor-not-allowed"
                } ${selectedPaymentId === method.id ? "border-begina-primary-900" : "border-neutral-200"}`}
              >
                <input
                  type="radio"
                  name="paymentMethodId"
                  value={method.id}
                  disabled={!method.available}
                  checked={selectedPaymentId === method.id}
                  onChange={() => set("paymentMethodId", method.id)}
                  className="mt-1 accent-begina-primary-900"
                />
                <span>
                  <span className="block text-sm font-medium">
                    {method.label}
                    {method.badge ? (
                      <span className="ml-2 inline-block rounded-full bg-begina-accent-100 px-2 py-0.5 text-[11px] font-semibold text-begina-accent-900 align-middle">
                        {method.badge}
                      </span>
                    ) : null}
                  </span>
                  <span className="block text-xs text-neutral-500 mt-0.5">{method.description}</span>
                </span>
              </label>
            ))}
            {fromSlovakia ? (
              <p role="note" className="text-xs text-neutral-600">{SLOVAKIA_CARD_ONLY_NOTE} Částka se platí v Kč, přepočet na eura provede vaše banka.</p>
            ) : null}
          </div>
        </fieldset>

        {/* Krabice: vybrané v košíku (22. 11. 2026, Lucie) */}
        <input type="hidden" name="boxes" value={boxes} />

        {noteOpen || values.note ? (
          <div>
            <label htmlFor="note" className={labelClass}>Poznámka k objednávce (nepovinné)</label>
            <textarea id="note" name="note" rows={3} value={values.note} onChange={(e) => set("note", e.target.value)} className={inputClass} />
          </div>
        ) : (
          <button type="button" onClick={() => setNoteOpen(true)} className="self-start text-sm text-neutral-600 underline underline-offset-2">
            + Přidat poznámku k objednávce
          </button>
        )}
        </div>
      </div>

      {/* 22. 11. 2026 (Lucie): souhrn hezčí — bílá karta, vzorky čitelně, krabice zaškrtnutím přímo tady
          (formulář pro kavárny jde rovnou do pokladny a košík přeskočí). */}
      <aside className={`bg-[#FAF6EF] border-2 border-[#E3D9C9] rounded-2xl shadow-[0_4px_16px_rgba(60,40,20,0.08)] lg:sticky lg:top-20 overflow-hidden ${step === 1 ? "hidden lg:block" : ""}`}>
        <h2 className="font-serif text-xl text-[#2A2622] px-5 py-3.5 bg-[#F4EEE2] border-b border-[#E3D9C9]">Vaše objednávka</h2>
        <div className="p-5">
        {tastingWithoutBegina && (
          <p role="alert" className="mb-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">{CAFE_TASTING_BEGINA_REMOVED}</p>
        )}
        <ul className="text-sm divide-y divide-[#E3D9C9]">
          {lines.map((line) => {
            const sample = isCafeTasting(line.product);
            const free = line.lineTotalKc === 0 && line.variant.priceKc > 0;
            return (
              <li key={line.sku} className="py-2.5">
                <div className="flex justify-between gap-3">
                  <span className="text-[#2A2622]">
                    {sample ? (
                      <>
                        <span className="text-neutral-500">Vzorek · </span>
                        {line.variant.label}
                      </>
                    ) : (
                      <>
                        <span className="font-medium">{line.quantity}× {line.product.name}</span>
                        {line.variant.label ? <span className="text-neutral-500 whitespace-nowrap"> · {line.variant.label}</span> : null}
                      </>
                    )}
                  </span>
                  {free ? (
                    <span className="shrink-0 self-start rounded-full bg-[#A51C1C] px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-white">Zdarma</span>
                  ) : (
                    <span className="tabular-nums whitespace-nowrap">{formatKc(line.lineTotalKc)}</span>
                  )}
                </div>
                {choiceLine(line.sku) && <p className="mt-0.5 text-[13px] text-neutral-600">{choiceLine(line.sku)}</p>}
                {isSyrup3l(line.product, line.variant) && (
                  <p className="mt-1.5 text-[13px] text-neutral-600">📦 {SYRUP_BOX_INCLUDED_NOTE}</p>
                )}
                {isBoxEligible(line.product, line.variant) && (
                  <label className="mt-1.5 flex items-center gap-2 text-[13px] text-neutral-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cartBoxes.boxed.includes(line.sku)}
                      onChange={(e) => cartBoxes.toggle(line.sku, e.target.checked)}
                      className="w-4 h-4 accent-[#A51C1C]"
                    />
                    Zabalit do kartonové krabice <span className="text-neutral-500">+{formatPrice(BOX_PRICE_KC)}{line.quantity > 1 ? " / ks" : ""}</span>
                  </label>
                )}
              </li>
            );
          })}
          {discountKc > 0 && (
            <li className="py-2 flex justify-between gap-3">
              <span>Sleva ({coupons.preview.applied.filter((a) => a.discountKc > 0).map((a) => couponDisplayName(a)).join(", ")})</span>
              <span className="tabular-nums whitespace-nowrap">−{formatKc(discountKc)}</span>
            </li>
          )}
          {boxes > 0 && (
            <li className="py-2 flex justify-between gap-3">
              <span>
                {boxes}× {BOX_NAME}
              </span>
              <span className="tabular-nums whitespace-nowrap">{formatKc(boxesKc)}</span>
            </li>
          )}
          <li className="py-2.5 flex justify-between gap-3 text-neutral-700">
            <span>{shipping.id === "rozvoz" && slovakiaSelfTransport(destination) ? SLOVAKIA_SELF_TRANSPORT_SUMMARY_LABEL : shipping.label}</span>
            <span className="tabular-nums whitespace-nowrap">
              {shipping.id === "rozvoz" && slovakiaSelfTransport(destination)
                ? SLOVAKIA_SELF_TRANSPORT_SUMMARY
                : coupons.preview.freeShipping && quote.available && quote.priceKc > 0 ? "zdarma (slevový kód)" : formatKc(shippingKc)}
            </span>
          </li>
          <li className="pt-3 flex justify-between gap-3 font-semibold text-lg text-[#2A2622]">
            <span>Celkem</span>
            <span className="tabular-nums whitespace-nowrap">{formatKc(subtotalKc - discountKc + shippingKc + boxesKc)}</span>
          </li>
        </ul>
        <p className="mt-2 text-xs text-neutral-600">{VAT_NOTE}</p>

        {/* 5. 12. 2026 (Lucie): kolonka na kupon v pokladně není – partnerská sleva se odečte sama podle e-mailu */}
        <CouponBox coupons={coupons} codeEntry="none" className="mt-4" />

        {step === 1 && <p className="mt-4 text-xs text-neutral-500">Dopravu, platbu a objednání vyberete v dalším kroku.</p>}
        <div hidden={step !== 2}>

        {containsAgeRestricted && (
          <label className="mt-5 flex items-start gap-2 text-xs text-neutral-600">
            <input
              type="checkbox"
              name="ageConfirmed"
              required
              checked={values.ageConfirmed}
              onChange={(e) => set("ageConfirmed", e.target.checked)}
              className="mt-0.5 accent-begina-primary-900"
            />
            <span>
              Potvrzuji, že je mi alespoň 18 let. {AGE_RESTRICTION_NOTICE} Věk ověříme i při předání.
            </span>
          </label>
        )}

        <label className="mt-3 flex items-start gap-2 text-xs text-neutral-600">
          <input
            type="checkbox"
            name="termsAccepted"
            required
            checked={values.termsAccepted}
            onChange={(e) => set("termsAccepted", e.target.checked)}
            className="mt-0.5 accent-begina-primary-900"
          />
          <span>
            Souhlasím s{" "}
            <a href={href(INFO_PAGES.terms.path)} target="_blank" rel="noopener" className="underline underline-offset-2">
              obchodními podmínkami
            </a>{" "}
            a beru na vědomí{" "}
            <a href={href(INFO_PAGES.privacy.path)} target="_blank" rel="noopener" className="underline underline-offset-2">
              zpracování osobních údajů
            </a>
            .
          </span>
        </label>

        <label className="mt-3 flex items-start gap-2 text-xs text-neutral-600">
          <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} className="mt-0.5 accent-begina-primary-900" />
          <span>Zapamatovat moje údaje v tomto prohlížeči pro příští objednávku (platba se neukládá).</span>
        </label>

        {/* Možnost odmítnout obchodní sdělení už při objednávce (zákon č. 480/2004 Sb., § 7 odst. 3).
            5. 12. 2026 (Lucie): schované pod „Nastavení e-mailů“, ať pokladna není plná zaškrtávátek.
            11. 12. 2026 (Lucie): totéž odmítnutí platí i pro SMS se slevovým kódem. */}
        <details className="mt-3 text-xs text-neutral-600">
          <summary className="cursor-pointer underline underline-offset-2 select-none">Nastavení e-mailů a SMS od Beginy</summary>
        <label className="mt-2 flex items-start gap-2 text-xs text-neutral-600">
          <input type="checkbox" name="noMarketingEmails" className="mt-0.5 accent-begina-primary-900" />
          <span>Nepřeji si dostávat nabídky, slevové kódy a novinky Beginy e-mailem ani SMS ani žádosti o hodnocení nákupu.</span>
        </label>
        <label className="mt-2 flex items-start gap-2 text-xs text-neutral-600">
          <input type="checkbox" name="noPartnerEmails" className="mt-0.5 accent-begina-primary-900" />
          <span>Nepřeji si e-mail o své partnerské slevě (přijde nejvýš jednou měsíčně, jen když na slevu dosáhnu).</span>
        </label>
        </details>

        {blockedLines.length > 0 && (
          <p className="mt-4 text-sm text-begina-accent-900 bg-begina-accent-100 rounded-lg px-3 py-2" role="alert">
            {blockedLines.map((line) => line.product.name).join(", ")}: {NOT_ORDERABLE_NOTICE} Upravte prosím košík.
          </p>
        )}

        {stepError && (
          <p className="mt-4 text-sm text-begina-accent-900 bg-begina-accent-100 rounded-lg px-3 py-2" role="alert">{stepError}</p>
        )}

        {state && "error" in state && state.error !== resolvedError && (
          <p className="mt-4 text-sm text-begina-accent-900 bg-begina-accent-100 rounded-lg px-3 py-2" role="alert">
            {state.error}
          </p>
        )}

        <button
          type="submit"
          disabled={pending || blockedLines.length > 0 || !quote.available || tastingWithoutBegina}
          className="mt-4 w-full bg-[#A51C1C] hover:bg-[#8A1616] disabled:opacity-60 text-white text-base font-semibold rounded-lg h-12 shadow-md shadow-[#A51C1C]/20"
        >
          {pending ? "Odesílám…" : "Objednat s povinností platby"}
        </button>
        </div>
        <ShopLink href="/kosik" className="mt-3 block text-center text-sm text-neutral-600 hover:underline">
          Upravit košík
        </ShopLink>
      </div>
      </aside>
    </form>
    </>
  );
}

/** Potvrzení v pokladně: stejné bloky jako v e-mailech a v MojeBegina. */
function partiesFromCheckout(value: CheckoutValue) {
  const { billing, delivery } = value;
  return {
    contactName: value.name,
    contactEmail: value.email,
    contactPhone: value.phone,
    recipientName: delivery?.name ?? value.name,
    recipientCompany: delivery?.company ?? null,
    recipientAddress: delivery ? `${delivery.street}, ${delivery.zip} ${delivery.city}` : null,
    recipientPhone: delivery?.phone ?? value.phone,
    shippingMethodCode: value.pricedCart.shipping.id,
    shippingMethodLabel: value.pricedCart.shipping.label,
    billingName: billing.name,
    billingCompany: billing.company?.name ?? null,
    billingIco: billing.company?.ico ?? null,
    billingDic: billing.company?.dic ?? null,
    billingStreet: billing.street,
    billingCity: billing.city,
    billingZip: billing.zip,
    billingCountry: billing.country,
    deliverySameAsBilling: delivery ? delivery.sameAsBilling : null,
  };
}

function PartyCard({ block }: { block: PartyBlock }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-neutral-500 mb-1">{block.title}</p>
      {block.lines.map((line, i) => (
        <p key={i} className="text-begina-primary-900">{line}</p>
      ))}
      {block.note && <p className="text-xs text-neutral-500 mt-1">{block.note}</p>}
    </div>
  );
}

/** Provozovna z karty → doručovací údaje (jiný příjemce než fakturační). */
function locationValues(location: HandoffPrefill["locations"][number], prefill: HandoffPrefill) {
  return {
    deliverySameAsBilling: false,
    recipientName: location.contactName ?? prefill.contact.name ?? "",
    recipientCompany: location.label,
    street: location.street,
    city: location.city,
    zip: location.zip,
    recipientPhone: location.contactPhone ?? prefill.contact.phone ?? "",
  };
}

/** Kroky pokladny nahoře: hotové kroky jdou rozkliknout zpět. */
function CheckoutSteps({ step, onGo }: { step: 1 | 2; onGo: (step: 1 | 2) => void }) {
  const items = [
    [1, "Údaje"],
    [2, "Doprava, platba a objednat"],
  ] as const;
  return (
    <ol className="mt-3 grid grid-cols-2 gap-1.5 text-xs">
      {items.map(([n, label]) => {
        const done = n < step;
        const current = n === step;
        return (
          <li key={n}>
            <button
              type="button"
              disabled={!done}
              onClick={() => onGo(n)}
              aria-current={current ? "step" : undefined}
              className={`w-full flex flex-col items-start gap-1 border-t-4 pt-1.5 text-left ${current ? "border-[#A51C1C] text-[#2A2622] font-semibold" : done ? "border-begina-primary-900 text-begina-primary-900 underline-offset-2 hover:underline" : "border-neutral-200 text-neutral-400"}`}
            >
              <span>{done ? "✓ " : `${n}. `}{label}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
