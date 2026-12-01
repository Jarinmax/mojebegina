import { helpersTablesExist, helpersToReview, reviewTablesExist, tasksFor } from "@/lib/brigadnici/server";

// Červený pruh nahoře v kartě (Jarin 1. 12. 2026): Jarda musí vždycky vidět,
// kolik brigádníků má ten den na starosti. Detail a kontrola úkolů jsou níž (#brigadnici).
function brigadnikuLabel(n: number): string {
  if (n === 1) return "1 brigádníka";
  return `${n} brigádníky`;
}

type BannerData = { names: string[]; open: number; pending: number };

async function loadBanner(userId: string, today: string): Promise<BannerData | null> {
  try {
    if (!(await helpersTablesExist()) || !(await reviewTablesExist())) return null;
    const helpers = await helpersToReview(userId, today, false);
    if (helpers.length === 0) return null;
    const tasks = (await Promise.all(helpers.map((h) => tasksFor(h.id, today)))).flat();
    return {
      names: helpers.map((h) => h.name),
      open: tasks.filter((t) => !t.doneAt).length,
      pending: tasks.filter((t) => t.doneAt && !t.reviewedAt).length,
    };
  } catch {
    return null;
  }
}

export default async function BrigadniciBanner({ userId, today }: { userId: string; today: string }) {
  const data = await loadBanner(userId, today);
  if (!data) return null;
  return (
    <a href="#brigadnici" className="flex min-h-11 items-center justify-between gap-3 rounded-xl border-2 border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900">
      <span>
        👷 <b>Dnes máš na starosti {brigadnikuLabel(data.names.length)}:</b> {data.names.join(", ")}
        <span className="block text-xs text-red-800">
          {data.open} úkolů rozpracovaných{data.pending > 0 ? ` · ${data.pending} čeká na tvoji kontrolu` : ""}
        </span>
      </span>
      <span aria-hidden>›</span>
    </a>
  );
}
