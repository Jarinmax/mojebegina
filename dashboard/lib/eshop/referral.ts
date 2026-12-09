// Doporučení kavárny kavárně (Lucie + Jarin 8. 12. 2026).
// Každý zákazník má v „Můj účet“ svůj kód (DOP-XXXXXX). Nová kavárna ho zadá
// v košíku (nebo otevře odkaz) a jednu polévku 3 l dle výběru má zdarma (Lucie 8. 12.:
// místo slev polévka oběma). Doporučující po zaplacení té objednávky dostane také
// jednu polévku zdarma do další objednávky — odečte se sama v košíku
// (vyhrazený kód „odmena“, stejně jako partnerská sleva), jedna na objednávku.
// Pojistky: jen první objednávka úplně nového zákazníka (e-mail, telefon ani IČO
// u nás nikdy nenakoupily), vlastní kód nejde, odměna až po zaplacení.

/** dárek oběma: jedna polévka z kategorie polévek (3 l), dle výběru zákazníka */
export const REFERRAL_GIFT_CATEGORY = "polevky";
export const REFERRAL_GIFT_LABEL = "polévka 3 l dle výběru zdarma";
/** minimum zboží v první objednávce nové kavárny (bez dopravy) */
export const REFERRAL_MIN_GOODS_KC = 1500;
/** vyhrazený „kód“ pro odměnu doporučujícího – zákazník ho nezadává, přidá se sám */
export const REWARD_CODE = "odmena";
export const REFERRAL_PREFIX = "dop-";

// bez 0/O/1/I/L, aby se kód dal přečíst a přepsat z telefonu
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export function newReferralCode(random: () => number = Math.random): string {
  let out = "";
  for (let i = 0; i < 6; i += 1) out += ALPHABET[Math.floor(random() * ALPHABET.length)];
  return `${REFERRAL_PREFIX}${out.toLowerCase()}`;
}

/** Vypadá kód jako doporučovací? (porovnává se normalizovaný, malými písmeny) */
export function isReferralCode(code: string): boolean {
  return /^dop-[2-9a-z]{6}$/.test(code);
}

/** Jak kód ukázat zákazníkovi. */
export function referralCodeLabel(code: string): string {
  return code.toUpperCase();
}

/** Kolik polévek zdarma má doporučující k dispozici: jedna za každou zaplacenou přivedenou kavárnu, minus už uplatněné. */
export function availableRewards(earnedCount: number, usedCount: number): number {
  return Math.max(0, earnedCount - Math.max(0, usedCount));
}

/** Odkaz, který kavárna pošle kolegům (kód se v košíku vyplní sám). */
export function referralLink(origin: string, code: string): string {
  return `${origin.replace(/\/$/, "")}/kosik?kod=${encodeURIComponent(referralCodeLabel(code))}`;
}
