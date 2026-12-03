// Mise — fotky vizitek z karty schůzky (Lucie 3. 12. 2026). Soukromé úložiště fotek
// (getPhotoStorage); zobrazení buď přihlášenému Jarinovi/Lucii, nebo přes krátký
// podepsaný odkaz pro asistenta (MCP nástroj organizer_vizitka_odkaz).
import "server-only";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

export const VIZITKA_KEY_RE = /^organizer-vizitky\/(jarin|lucie)\/[0-9a-f-]{36}\.jpg$/;
export const VIZITKA_MAX_BYTES = 4 * 1024 * 1024;
export const VIZITKA_LINK_TTL_MS = 10 * 60 * 1000;

export function newVizitkaKey(board: string): string {
  return `organizer-vizitky/${board}/${randomUUID()}.jpg`;
}

function mac(key: string, exp: number): Buffer | null {
  const secret = process.env.CRON_SECRET;
  if (!secret) return null;
  return createHmac("sha256", `organizer-vizitka:${secret}`).update(`${key}.${exp}`).digest();
}

export function signVizitka(key: string, now = Date.now()): { exp: number; sig: string } | null {
  const exp = now + VIZITKA_LINK_TTL_MS;
  const m = mac(key, exp);
  return m ? { exp, sig: m.toString("base64url") } : null;
}

export function verifyVizitka(key: string, exp: number, sig: string, now = Date.now()): boolean {
  if (!VIZITKA_KEY_RE.test(key) || !Number.isFinite(exp) || exp < now) return false;
  const m = mac(key, exp);
  if (!m) return false;
  const got = Buffer.from(sig, "base64url");
  return got.length === m.length && timingSafeEqual(got, m);
}
