export const kc0 = (n: number) => `${new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 0 }).format(Math.round(n))} Kč`;
export const num0 = (n: number) => new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 0 }).format(Math.round(n));
export function agoText(days: number): string {
  if (days <= 0) return "dnes";
  if (days === 1) return "včera";
  if (days < 5) return `před ${days} dny`;
  return `před ${days} dny`;
}
export function monthLabel(ym: string): string {
  const [y, m] = ym.split("-");
  return `${Number(m)}/${y.slice(2)}`;
}
export const STATE_CLASS: Record<string, string> = {
  active: "bg-emerald-100 text-emerald-800",
  quiet: "bg-red-50 text-red-800",
  seasonal: "bg-indigo-100 text-indigo-800",
  paused: "bg-neutral-100 text-neutral-700",
  renew: "bg-amber-100 text-amber-800",
  ended: "bg-neutral-100 text-neutral-500",
};
export const TREND_TEXT: Record<string, string> = { up: "↑", down: "↓", flat: "→" };
