import { canAssignHelperTasks } from "@/lib/brigadnici/assigners";
import { helpersTablesExist, listHelpers, tasksFor } from "@/lib/brigadnici/server";
import type { AuthContext } from "@/lib/data/types";
import AssignHelperTaskForm from "./AssignHelperTaskForm";

const addDays = (day: string, n: number) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const czDay = (day: string) => new Intl.DateTimeFormat("cs-CZ", { weekday: "short", day: "numeric", month: "numeric", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`));

// Moje práce → Zadat úkol brigádníkovi (Lucie 8. 12. 2026): jen pro Jardu.
// Pod formulářem přehled zadaných úkolů na 7 dní, ať vidí, co už mají.
export default async function ZadatBrigadnikum({ ctx, today }: { ctx: AuthContext; today: string }) {
  if (!canAssignHelperTasks(ctx)) return null;
  try {
    if (!(await helpersTablesExist())) return null;
  } catch {
    return null;
  }
  const helpers = (await listHelpers()).filter((h) => h.active);
  if (helpers.length === 0) return null;
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  const plan = await Promise.all(
    helpers.map(async (h) => ({ h, days: (await Promise.all(days.map(async (d) => ({ d, tasks: await tasksFor(h.id, d) })))).filter((x) => x.tasks.length > 0) }))
  );
  return (
    <section id="zadat-brigadnikum" className="flex flex-col gap-3 rounded-xl border border-neutral-200 bg-white px-4 py-3">
      <h2 className="text-sm font-medium text-begina-primary-900">👷 Zadat úkol brigádníkovi</h2>
      <AssignHelperTaskForm helpers={helpers.map((h) => ({ id: h.id, name: h.name }))} today={today} />
      <details className="text-sm">
        <summary className="min-h-11 cursor-pointer py-2 font-medium text-neutral-700">📅 Zadané úkoly na 7 dní</summary>
        <div className="flex flex-col gap-3">
          {plan.map(({ h, days: ds }) => (
            <div key={h.id}>
              <div className="font-medium">{h.name}</div>
              {ds.length === 0 && <p className="text-neutral-500">Nic zadaného.</p>}
              {ds.map(({ d, tasks }) => (
                <div key={d} className="mt-1">
                  <div className="text-xs text-neutral-500">{czDay(d)}</div>
                  <ul className="ml-1">
                    {tasks.map((t) => (
                      <li key={t.id} className="whitespace-pre-line">
                        {t.doneAt ? "✅" : "⬜"} {t.title}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ))}
        </div>
      </details>
    </section>
  );
}
