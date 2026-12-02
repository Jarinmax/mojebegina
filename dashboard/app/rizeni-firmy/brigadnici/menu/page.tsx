import Link from "next/link";
import { notFound } from "next/navigation";
import { getAuthContext } from "@/lib/data/authContext";
import { isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { listMenus, menuTablesExist } from "@/lib/brigadnici/menu";
import { weekLabel } from "@/lib/brigadnici/menuShared";

// Týdenní menu bistra — přehled (jen Lucie a Jarin).
export const dynamic = "force-dynamic";

export default async function MenuListPage() {
  const ctx = await getAuthContext();
  if (!ctx || !isInvoiceIssuer(ctx)) notFound();
  if (!(await menuTablesExist())) notFound();
  const menus = await listMenus();
  return (
    <div className="max-w-3xl">
      <Link href="/rizeni-firmy/brigadnici" className="text-sm text-neutral-600">← Brigádníci</Link>
      <h1 className="mb-1 mt-2 text-2xl font-bold">🍽 Týdenní menu bistra</h1>
      <p className="mb-4 text-sm text-neutral-600">Kuchařka vyfotí menu ve své kartě, appka z fotky udělá návrh po dnech. Upravit a schválit ho můžeš jen ty.</p>
      <ul className="grid gap-2">
        {menus.map((m) => (
          <li key={m.id}>
            <Link href={`/rizeni-firmy/brigadnici/menu/${m.id}`} className="flex items-center justify-between rounded-2xl bg-white p-4 ring-1 ring-neutral-200 hover:shadow">
              <span>
                <b>Týden {weekLabel(m.weekStart)}</b>
                <span className="block text-sm text-neutral-600">{m.cookName ?? "—"}</span>
              </span>
              <span className={`rounded-full px-3 py-1 text-sm font-semibold ${m.status === "schvaleno" ? "bg-emerald-100 text-emerald-800" : m.submittedAt ? "bg-amber-100 text-amber-800" : "bg-neutral-100 text-neutral-700"}`}>
                {m.status === "schvaleno" ? "schváleno" : m.submittedAt ? "čeká na tebe" : "rozpracováno"}
              </span>
            </Link>
          </li>
        ))}
        {menus.length === 0 && <li className="text-neutral-500">Zatím žádné menu. Zadáš ho v kartě kuchařky (🍽 Menu na týden).</li>}
      </ul>
    </div>
  );
}
