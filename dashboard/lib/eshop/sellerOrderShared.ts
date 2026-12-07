/** Další pracovní den (Po–Pá) jako RRRR-MM-DD v pražském čase. */
export function nextWorkingDay(now: Date): string {
  const prague = new Date(now.toLocaleString("en-US", { timeZone: "Europe/Prague" }));
  const d = new Date(Date.UTC(prague.getFullYear(), prague.getMonth(), prague.getDate()));
  do d.setUTCDate(d.getUTCDate() + 1);
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6);
  return d.toISOString().slice(0, 10);
}
