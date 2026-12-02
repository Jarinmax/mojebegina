import Link from "next/link";
import { notFound } from "next/navigation";
import { getAuthContext } from "@/lib/data/authContext";
import { isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { draftsTablesExist, listDrafts } from "@/lib/brigadnici/drafts";

// Seznam nových receptů z kuchyně (Jarin 2. 12. 2026).
export const dynamic = "force-dynamic";

export default async function DraftsPage() {
  const ctx = await getAuthContext();
  if (!ctx || !isInvoiceIssuer(ctx)) notFound();
  const list = (await draftsTablesExist()) ? await listDrafts() : [];
  return (
    <div className="max-w-3xl">
      <h1 className="mb-1 text-2xl font-bold">📝 Nové recepty z kuchyně</h1>
      <p className="mb-4 text-sm text-neutral-600">Recepty, které brigádníci zapsali při vaření (suroviny, postup, porce). Zadává se v Brigádníci → úkoly na den → „Nový recept“.</p>
      <ul className="space-y-2">
        {list.map((d) => (
          <li key={d.id}>
            <Link href={`/rizeni-firmy/recepty/navrh/${d.id}`} className="block rounded-xl bg-white p-3 ring-1 ring-neutral-200 hover:shadow">
              <span className="font-semibold">{d.name}</span>
              <span className="block text-sm text-neutral-600">
                {d.startedAt.toLocaleDateString("cs-CZ", { timeZone: "Europe/Prague" })} · {d.madeBy ?? "?"} · {d.portions ? `${d.portions} porcí` : "rozpracováno"}
              </span>
            </Link>
          </li>
        ))}
        {list.length === 0 && <li className="text-neutral-500">Zatím žádné.</li>}
      </ul>
    </div>
  );
}
