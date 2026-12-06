// Certifikáty a specifikace surovin (Lucie 6. 12. 2026): druh suroviny → surovina →
// dokumenty se šarží a trvanlivostí. Starší verze jsou dole v Archivu, nic se nemaže.
import Link from "next/link";
import { daysLeft, groupCertificates, type IngredientCertificate } from "@/lib/vyroba/certificatesShared";

function czDate(iso: string | null): string {
  return iso ? iso.split("-").reverse().map(Number).join(". ") : "";
}

function Doc({ d, today }: { d: IngredientCertificate; today: string }) {
  const left = daysLeft(d.bestBefore, today);
  const warn = left !== null && left <= 60;
  return (
    <li className="rounded-lg border border-neutral-200 bg-white p-3">
      <p className="text-sm font-medium text-begina-primary-900">{d.title}</p>
      <p className="mt-0.5 text-xs text-neutral-600">
        {[d.supplier, d.batch ? `šarže ${d.batch}` : null].filter(Boolean).join(" · ")}
      </p>
      {d.bestBefore && (
        <p className={`mt-1 text-xs ${warn ? "font-semibold text-red-700" : "text-neutral-600"}`}>
          Trvanlivost do {czDate(d.bestBefore)}
          {left !== null && left < 0 ? " – prošlé" : warn ? ` – zbývá ${left} dní` : ""}
        </p>
      )}
      {d.note && <p className="mt-1 text-xs text-neutral-500">{d.note}</p>}
      <a href={d.fileUrl} target="_blank" rel="noopener" className="mt-2 inline-flex h-10 items-center rounded-lg border border-neutral-300 px-3 text-sm font-medium text-begina-primary-900">
        📄 Otevřít dokument
      </a>
    </li>
  );
}

export default function CertificatesView({ docs, today }: { docs: IngredientCertificate[]; today: string }) {
  const active = docs.filter((d) => !d.archived);
  const archived = docs.filter((d) => d.archived);
  return (
    <div className="max-w-3xl">
      <div className="mt-1 mb-1 flex items-center justify-between gap-2">
        <h1 className="text-lg font-medium text-begina-primary-900">Certifikáty a specifikace</h1>
        <Link href="/rizeni-firmy/vyroba" className="text-sm text-begina-primary-900 underline">
          ← Výroba
        </Link>
      </div>
      <p className="mb-4 text-sm text-neutral-600">Dokumenty od dodavatelů k surovinám (certifikáty, specifikace, technické listy). Nové pošlete do chatu, uložím je sem.</p>
      {active.length === 0 ? (
        <p className="rounded-xl border border-dashed border-neutral-300 bg-white px-3 py-6 text-center text-sm text-neutral-500">Zatím tu nic není.</p>
      ) : (
        groupCertificates(active).map((c) => (
          <section key={c.category} className="mb-5">
            <h2 className="mb-2 text-base font-semibold text-begina-primary-900">{c.category}</h2>
            <div className="flex flex-col gap-3">
              {c.items.map((it) => (
                <div key={it.item}>
                  <h3 className="mb-1.5 text-sm font-semibold text-neutral-800">{it.item}</h3>
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {it.docs.map((d) => (
                      <Doc key={d.id} d={d} today={today} />
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        ))
      )}
      {archived.length > 0 && (
        <details className="mt-6">
          <summary className="cursor-pointer text-sm font-medium text-neutral-600">🗄️ Archiv – starší verze ({archived.length})</summary>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {archived.map((d) => (
              <Doc key={d.id} d={d} today={today} />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
