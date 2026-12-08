// Doporučení kavárny kavárně (Lucie + Jarin 8. 12. 2026).
// Každý zákazník má v „Můj účet“ svůj kód (DOP-XXXXXX). Nová kavárna ho zadá
// v košíku (nebo otevře odkaz) a dostane 200 Kč z první objednávky. Doporučující
// po zaplacení té objednávky dostane 300 Kč — odečtou se mu samy v košíku
// (vyhrazený kód „odmena“, stejně jako partnerská sleva).
// Pojistky: jen první objednávka úplně nového zákazníka (e-mail, telefon ani IČO
// u nás nikdy nenakoupily), vlastní kód nejde, odměna až po zaplacení.

export const REFERRAL_NEW_CUSTOMER_KC = 200;
export const REFERRAL_REWARD_KC = 300;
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

/**
 * Kolik Kč odměny má doporučující k dispozici: 300 Kč za každou zaplacenou
 * první objednávku přivedené kavárny, minus to, co už z odměny využil.
 */
export function availableRewardKc(earnedCount: number, usedKc: number): number {
  return Math.max(0, earnedCount * REFERRAL_REWARD_KC - Math.max(0, usedKc));
}

/** Odkaz, který kavárna pošle kolegům (kód se v košíku vyplní sám). */
export function referralLink(origin: string, code: string): string {
  return `${origin.replace(/\/$/, "")}/kosik?kod=${encodeURIComponent(referralCodeLabel(code))}`;
}
