// Čistá logika samo-obnovení (Lucie 11. 12. 2026) – vitest.
export function shouldReload(input: { mine: string | null | undefined; latest: string | null | undefined; alreadyReloadedFor: string | null; busy: boolean }): boolean {
  const { mine, latest, alreadyReloadedFor, busy } = input;
  if (!mine || mine === "dev" || !latest) return false;
  if (latest === mine) return false;
  if (alreadyReloadedFor === latest) return false; // max 1× za verzi – žádná smyčka
  return !busy;
}
