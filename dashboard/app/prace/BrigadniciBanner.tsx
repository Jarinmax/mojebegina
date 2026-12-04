import { helpersTablesExist, helpersToReview, reviewTablesExist, tasksFor } from "@/lib/brigadnici/server";

// Červený pruh nahoře v kartě (Jarin 1. 12., dodělán 4. 12. 2026): Jarda musí hned
// vidět, kolik brigádníků má ten den na starosti a kolik jejich úkolů čeká na
// kontrolu. Klepnutím skočí na sekci Brigádníci níž (#brigadnici).
function brigadnikuLabel(n: number): string {
  if (n === 1) return "1 brigádníka";
  if (n >= 2 && n <= 4) return `${n} brigádníky`;
  return `${n} brigádníků`;
}
const ukolu = (n: number) => (n === 1 ? "1 úkol" : n >= 2 && n <= 4 ? `${n} úkoly` : `${n} úkolů`);

export type BannerData = { names: string[]; open: number; pending: number };

async function loadBanner(userId: string, today: string): Promise<BannerData | null> {
  try {
    if (!(await helpersTablesExist()) || !(await reviewTablesExist())) return null;
    const helpers = await helpersToReview(userId, today, false);
    if (helpers.length === 0) return null;
    const tasks = (await Promise.all(helpers.map((h) => tasksFor(h.id, today)))).flat();
    return { names: helpers.map((h) => h.name), open: tasks.filter((t) => !t.doneAt).length, pending: tasks.filter((t) => t.doneAt && !t.reviewedAt).length };
  } catch {
    return null;
  }
}

export function BrigadniciBannerView({ data }: { data: BannerData }) {
  return (
    <a href="#brigadnici" className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border-2 border-red-400 bg-red-50 px-4 py-3 text-red-900 shadow-sm">
      <span className="min-w-0">
        <span className="block text-base font-bold">👷 Dnes máš na starosti {brigadnikuLabel(data.names.length)}</span>
        <span className="block text-sm">{data.names.join(", ")}</span>
        <span className="mt-0.5 block text-sm font-semibold">
          Rozpracováno: {ukolu(data.open)}
          {data.pending > 0 ? <span className="mt-1.5 block w-fit whitespace-nowrap rounded-full bg-red-600 px-2.5 py-0.5 text-white">{ukolu(data.pending)} {data.pending === 1 ? "čeká" : data.pending < 5 ? "čekají" : "čeká"} na tvoji kontrolu</span> : " · nic nečeká na kontrolu"}
        </span>
      </span>
      <span aria-hidden className="text-2xl">›</span>
    </a>
  );
}

export default async function BrigadniciBanner({ userId, today }: { userId: string; today: string }) {
  const data = await loadBanner(userId, today);
  return data ? <BrigadniciBannerView data={data} /> : null;
}
