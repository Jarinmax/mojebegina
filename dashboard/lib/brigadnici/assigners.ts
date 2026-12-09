// Kdo smí zadávat úkoly do karet brigádníků mimo vedení (Lucie 8. 12. 2026):
// Jarda Blahout — vede bistro, potřebuje zadávat úkoly Dominice i Jirkovi.
// Smí jen PŘIDAT úkol (žádné mazání, výplaty, šablony ani nastavení karet).
import type { AuthContext } from "@/lib/data/types";
import { DAILY_CALL_LEAD_OWNER_USER_ID } from "@/lib/data/dailyCallsAuth";

export const HELPER_TASK_ASSIGNERS: ReadonlySet<string> = new Set([
  DAILY_CALL_LEAD_OWNER_USER_ID, // Jaroslav Blahout
]);

export function canAssignHelperTasks(ctx: AuthContext): boolean {
  return ctx !== null && !ctx.roleSelectionRequired && HELPER_TASK_ASSIGNERS.has(ctx.userId);
}

/** Úkol jde zadat na dnešek až 30 dní dopředu (RRRR-MM-DD, pražský den). */
export function helperTaskDayAllowed(day: string, today: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day < today) return false;
  const max = new Date(`${today}T12:00:00Z`);
  max.setUTCDate(max.getUTCDate() + 30);
  return day <= max.toISOString().slice(0, 10);
}
