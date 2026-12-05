import Link from "next/link";
import { BOARDS } from "@/lib/organizer/store";
import { notFound } from "next/navigation";
import { getAuthContext } from "@/lib/data/authContext";
import { isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { pragueToday } from "@/lib/data/callActivityValidation";
import { WORK_ASSIGNEES } from "@/lib/data/workTasksAuth";
import { listOpenTasksForAssignee } from "@/lib/data/workTasks";
import { helpersTablesExist, listHelpers, reviewTablesExist } from "@/lib/brigadnici/server";
import BrigadniciKontrola from "@/app/prace/BrigadniciKontrola";
import { setSupervisedHelpersAction } from "../../actions";

// Karta kontrolní osoby v Brigádnících (Jarin 1. 12. 2026): vedení vidí to samé,
// co Jarda v Moje práce — svěřené brigádníky, jejich úkoly a kontrolu — a tady
// mu brigádníky přiděluje. Jeho vlastní úkoly a volání zůstávají v jedné kartě (Moje práce).
export const dynamic = "force-dynamic";

const btn = "rounded-lg px-3 py-2 text-sm font-medium";

export default async function KontrolorPage({ params }: { params: Promise<{ userId: string }> }) {
  const ctx = await getAuthContext();
  if (!ctx || !isInvoiceIssuer(ctx)) notFound();
  if (!(await helpersTablesExist()) || !(await reviewTablesExist())) notFound();
  const { userId } = await params;
  const person = WORK_ASSIGNEES.find((a) => a.userId === userId);
  if (!person) notFound();
  const today = pragueToday(new Date());
  const helpers = (await listHelpers()).filter((h) => h.active);
  const mine = await listOpenTasksForAssignee(userId).catch(() => []);

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        {/* Zpět do vlastních Misí (Lucie 5. 12. 2026) */}
        <a href={(() => { const m = Object.entries(BOARDS).find(([, uid]) => uid === ctx.userId)?.[0]; return m ? `/rizeni-firmy/organizer?pro=${m}` : "/rizeni-firmy/organizer"; })()} className="mb-2 inline-flex min-h-[44px] items-center rounded-xl bg-neutral-900 px-4 font-semibold text-white">
          ← Zpět do Misí
        </a>
        <Link href="/rizeni-firmy/brigadnici" className="text-sm text-neutral-600">
          ← Brigádníci
        </Link>
        <h1 className="text-2xl font-bold">🧑‍💼 {person.name}</h1>
        <p className="text-sm text-neutral-600">Kontrolní osoba. Všechno níže vidí ve své kartě Moje práce.</p>
      </div>

      <section className="rounded-2xl bg-white p-4 ring-1 ring-neutral-200">
        <h2 className="mb-2 font-semibold">👷 Má na starosti (obvykle)</h2>
        <form action={setSupervisedHelpersAction} className="space-y-2">
          <input type="hidden" name="userId" value={userId} />
          {helpers.map((h) => (
            <label key={h.id} className="flex items-center gap-2 text-base">
              <input type="checkbox" name="helper" value={h.id} defaultChecked={h.supervisorUserId === userId} className="h-5 w-5" />
              {h.name}
              {h.supervisorUserId && h.supervisorUserId !== userId && <span className="text-xs text-neutral-500">(teď kontroluje někdo jiný)</span>}
            </label>
          ))}
          <button className={`${btn} bg-neutral-900 text-white`}>Uložit</button>
        </form>
        <p className="mt-2 text-xs text-neutral-500">Změnu jen na jeden den nastavíš v kartě brigádníka.</p>
      </section>

      <section className="rounded-2xl bg-white p-4 ring-1 ring-neutral-200">
        <h2 className="mb-3 font-semibold">👀 Takhle to dnes vidí v Moje práce</h2>
        <BrigadniciKontrola userId={userId} today={today} />
        <p className="mt-2 text-xs text-neutral-500">Když tu nic není, nemá dnes svěřeného žádného brigádníka.</p>
      </section>

      <section className="rounded-2xl bg-white p-4 ring-1 ring-neutral-200">
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="font-semibold">📋 Jeho úkoly</h2>
          <Link href="/prace" className="text-sm text-blue-700 underline">
            Zadat úkol → Práce týmu
          </Link>
        </div>
        <ul className="space-y-1 text-sm">
          {mine.map((t) => (
            <li key={t.id}>
              {t.status === "submitted" ? "🟡" : "⬜"} {t.title}
              {t.dueDate && <span className="text-neutral-500"> · do {t.dueDate.split("-").reverse().join(". ")}</span>}
            </li>
          ))}
          {mine.length === 0 && <li className="text-neutral-500">Žádné otevřené úkoly.</li>}
        </ul>
      </section>
    </div>
  );
}
