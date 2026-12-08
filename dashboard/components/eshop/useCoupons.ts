"use client";

// Slevové kódy zákazníka: seznam kódů v localStorage (přežije přechod
// z košíku do pokladny i obnovení stránky) a jejich ověření na serveru
// (previewCouponsAction) při každé změně košíku, kódů nebo e-mailu.
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { normalizeCouponCode, parseCouponCodes, MAX_COUPONS, PARTNER_CODE } from "@/lib/eshop/coupons";
import type { CartLine } from "@/lib/eshop/cart";
import { previewCouponsAction, type CouponPreview } from "@/app/eshop/kosik/couponActions";
import { isReferralCode, REWARD_CODE } from "@/lib/eshop/referral";

const STORAGE_KEY = "begina-eshop-coupons-v1";
const EMPTY: string[] = [];
const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedCodes: string[] = EMPTY;

function readCodes(): string[] {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return cachedCodes;
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedCodes = parseCouponCodes(raw);
  }
  return cachedCodes;
}

function writeCodes(codes: string[]) {
  const raw = JSON.stringify(codes);
  cachedRaw = raw;
  cachedCodes = codes;
  try {
    window.localStorage.setItem(STORAGE_KEY, raw);
  } catch {
    // zablokované úložiště — kódy žijí v paměti do obnovení stránky
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

// E-mail z poslední pokladny (jen v tomto prohlížeči) — aby e-shop mohl
// partnerskou slevu nabídnout už v košíku.
const EMAIL_KEY = "begina-eshop-email-v1";

export function rememberCheckoutEmail(email: string) {
  try {
    window.localStorage.setItem(EMAIL_KEY, email.trim().toLowerCase());
  } catch {
    // úložiště nedostupné — nabídka se ukáže až v pokladně
  }
}

function storedEmail(): string | undefined {
  try {
    return window.localStorage.getItem(EMAIL_KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

/** Po odeslání objednávky se kódy zapomenou (příští nákup začíná bez nich). */
export function clearStoredCoupons() {
  writeCodes(EMPTY);
}

const noopSubscribe = () => () => {};

const NO_PREVIEW: CouponPreview = { applied: [], rejected: [], discountKc: 0, freeShipping: false, emailCheckPending: false, pendingEmail: [] };

export type PartnerOffer = { percent: number; discountKc: number };

export function useCoupons(cart: CartLine[], checkoutEmail?: string) {
  const codes = useSyncExternalStore(subscribe, readCodes, () => EMPTY);
  const remembered = useSyncExternalStore(noopSubscribe, storedEmail, () => undefined);
  const email = checkoutEmail ?? remembered;
  // Partnerská úroveň zákazníka podle e-mailu — sleva se pak přidá automaticky.
  const [offer, setOffer] = useState<PartnerOffer | null>(null);
  const [preview, setPreview] = useState<CouponPreview>(NO_PREVIEW);
  const [pending, setPending] = useState(false);
  // chyba právě zadaného kódu (ten se do seznamu neuloží)
  const [inputError, setInputError] = useState<string | null>(null);
  const cartKey = JSON.stringify(cart);
  // partnerská sleva už je uplatněná (automaticky, nebo kuponem ze starého e-shopu)
  const hasPartner = codes.includes(PARTNER_CODE) || preview.applied.some((a) => a.partnerPercent);

  useEffect(() => {
    let cancelled = false;
    if (!email || hasPartner || cart.length === 0) {
      setOffer(null);
      return;
    }
    previewCouponsAction({ cart: cartKey, codes: [PARTNER_CODE], email })
      .then((result) => {
        const partner = result.applied.find((a) => a.code === PARTNER_CODE);
        if (cancelled) return;
        const eligible = partner && partner.discountKc > 0 && partner.partnerPercent ? { percent: partner.partnerPercent, discountKc: partner.discountKc } : null;
        setOffer(eligible);
        // Partnerská sleva se odečte sama (Lucie 20. 11. 2026) — žádné „Uplatnit“.
        const current = readCodes();
        if (eligible && !current.includes(PARTNER_CODE) && current.length < MAX_COUPONS) writeCodes([...current, PARTNER_CODE]);
      })
      .catch(() => {
        if (!cancelled) setOffer(null);
      });
    return () => {
      cancelled = true;
    };
  }, [cartKey, email, hasPartner, cart.length]);

  // Odkaz z doporučení (begina.cz/kosik?kod=DOP-…): kód se do košíku vloží sám (8. 12. 2026).
  useEffect(() => {
    let code: string;
    try {
      code = normalizeCouponCode(new URLSearchParams(window.location.search).get("kod") ?? "");
    } catch {
      return;
    }
    if (!isReferralCode(code)) return;
    const current = readCodes();
    if (!current.includes(code) && current.length < MAX_COUPONS) writeCodes([...current, code]);
  }, []);

  // Odměna za doporučení se odečte sama (jako partnerská sleva), když ji e-mail má.
  const hasReward = codes.includes(REWARD_CODE);
  useEffect(() => {
    let cancelled = false;
    if (!email || hasReward || cart.length === 0) return;
    previewCouponsAction({ cart: cartKey, codes: [REWARD_CODE], email })
      .then((result) => {
        if (cancelled) return;
        const reward = result.applied.find((a) => a.code === REWARD_CODE);
        const current = readCodes();
        if (reward && reward.discountKc > 0 && !current.includes(REWARD_CODE) && current.length < MAX_COUPONS) writeCodes([...current, REWARD_CODE]);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [cartKey, email, hasReward, cart.length]);

  useEffect(() => {
    let cancelled = false;
    if (codes.length === 0) {
      setPreview(NO_PREVIEW);
      return;
    }
    setPending(true);
    previewCouponsAction({ cart: cartKey, codes, email })
      .then((result) => {
        if (cancelled) return;
        // partnerská sleva, na kterou e-mail nárok nemá (jiný e-mail v pokladně), se tiše odebere
        if (codes.includes(PARTNER_CODE) && result.rejected.some((r) => r.code === PARTNER_CODE)) {
          writeCodes(codes.filter((c) => c !== PARTNER_CODE));
          return;
        }
        // odměna za doporučení, která tomuto e-mailu nepatří (nebo už je využitá), se tiše odebere
        if (codes.includes(REWARD_CODE) && result.rejected.some((r) => r.code === REWARD_CODE)) {
          writeCodes(codes.filter((c) => c !== REWARD_CODE));
          return;
        }
        setPreview(result);
      })
      .catch(() => {
        if (!cancelled) setPreview({ ...NO_PREVIEW, rejected: codes.map((code) => ({ code, error: "Slevový kód se teď nepodařilo ověřit. Zkuste to prosím znovu." })) });
      })
      .finally(() => {
        if (!cancelled) setPending(false);
      });
    return () => {
      cancelled = true;
    };
  }, [cartKey, codes, email]);

  const apply = useCallback(
    async (raw: string): Promise<boolean> => {
      const code = normalizeCouponCode(raw);
      setInputError(null);
      if (!code) {
        setInputError("Zadejte slevový kód.");
        return false;
      }
      const current = readCodes();
      if (current.includes(code)) {
        setInputError(`Slevový kód „${code.toUpperCase()}“ už je uplatněný.`);
        return false;
      }
      if (current.length >= MAX_COUPONS) {
        setInputError(`Najednou lze uplatnit nejvýše ${MAX_COUPONS} slevových kódů.`);
        return false;
      }
      setPending(true);
      try {
        const next = [...current, code];
        const result = await previewCouponsAction({ cart: cartKey, codes: next, email });
        // kupon ze starého e-shopu se v košíku (bez e-mailu) uloží a ověří v pokladně
        const failure = result.rejected.find((r) => r.code === code);
        if (failure) {
          setInputError(failure.error);
          return false;
        }
        writeCodes(next);
        setPreview(result);
        return true;
      } catch {
        setInputError("Slevový kód se teď nepodařilo ověřit. Zkuste to prosím znovu.");
        return false;
      } finally {
        setPending(false);
      }
    },
    [cartKey, email]
  );

  const remove = useCallback((code: string) => {
    setInputError(null);
    writeCodes(readCodes().filter((c) => c !== code));
  }, []);

  return { codes, preview, pending, inputError, apply, remove, offer, email };
}
