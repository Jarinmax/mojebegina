"use client";
// Smlouvy a dohody (Lucie 5. 12. 2026): složky nahoře, v každé karty smluv
// (s kým, od–do, platba, výpověď, stav, soubor). Ukončené jsou v Archivu,
// nic se nemaže. Data dodává page.tsx; nahrávání přes UploadContract.
import { useState } from "react";
import { CONTRACT_FOLDERS, STATUS_LABEL, czDate, endsSoon, groupByItem, type Contract, type ContractFolder } from "@/lib/smlouvy/shared";
import ContractForm from "./ContractForm";

const STATUS_STYLE = {
  draft: "bg-amber-100 text-amber-900",
  signed: "bg-emerald-100 text-emerald-900",
  ended: "bg-neutral-200 text-neutral-700",
} as const;

function ContractCard({ c, today, onEdit }: { c: Contract; today: string; onEdit: () => void }) {
  const soon = endsSoon(c, today);
  return (
    <li className={`rounded-xl border bg-white p-3 ${soon ? "border-red-300" : "border-neutral-200"}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 text-[15px] font-semibold leading-snug text-begina-primary-900">{c.title}</p>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${c.superseded ? "bg-neutral-100 text-neutral-600" : STATUS_STYLE[c.status]}`}>{c.superseded ? "Starší verze" : STATUS_LABEL[c.status]}</span>
      </div>
      {c.party && <p className="mt-0.5 text-sm text-neutral-600">{c.party}</p>}
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        {(c.validFrom || c.validTo) && (
          <>
            <dt className="text-neutral-500">Platí</dt>
            <dd className="text-neutral-800">
              {c.validFrom ? `od ${czDate(c.validFrom)}` : ""} {c.validTo ? `do ${czDate(c.validTo)}` : "na dobu neurčitou"}
            </dd>
          </>
        )}
        {c.payment && (
          <>
            <dt className="text-neutral-500">Platba</dt>
            <dd className="text-neutral-800">{c.payment}</dd>
          </>
        )}
        {c.noticePeriod && (
          <>
            <dt className="text-neutral-500">Výpověď</dt>
            <dd className="text-neutral-800">{c.noticePeriod}</dd>
          </>
        )}
      </dl>
      {soon && <p className="mt-2 rounded-lg bg-red-50 px-2 py-1 text-sm font-medium text-red-800">⏰ Končí {czDate(c.validTo)} – rozhodněte, jestli prodloužit</p>}
      <div className="mt-2 flex items-center justify-between gap-2">
        {c.fileUrl ? (
          <a href={c.fileUrl} target="_blank" rel="noopener" className="inline-flex h-10 items-center rounded-lg border border-neutral-300 px-3 text-sm font-medium text-begina-primary-900">
            📄 Otevřít smlouvu
          </a>
        ) : (
          <span className="text-sm text-neutral-400">Soubor zatím chybí</span>
        )}
        <div className="flex items-center gap-2">
          {c.source === "project" && <span className="text-xs text-neutral-400">z Projektu</span>}
          <button type="button" onClick={onEdit} className="h-10 rounded-lg px-3 text-sm font-medium text-begina-primary-900 underline underline-offset-2">
            Upravit
          </button>
        </div>
      </div>
    </li>
  );
}

export default function ContractsView({ contracts, today }: { contracts: Contract[]; today: string }) {
  // Starší verze z Projektu patří do Archivu (Lucie 5. 12. 2026).
  const active = contracts.filter((c) => c.status !== "ended" && !c.superseded);
  const archived = contracts.filter((c) => c.status === "ended" || c.superseded);
  const folders = [
    ...CONTRACT_FOLDERS.map((f) => ({ ...f, items: active.filter((c) => c.folder === f.slug) })),
    { slug: "archiv", label: "Archiv", icon: "🗄️", items: archived },
  ];
  const [folder, setFolder] = useState<string>(folders.find((f) => f.items.length > 0)?.slug ?? "najem");
  const current = folders.find((f) => f.slug === folder) ?? folders[0];
  const soon = active.filter((c) => endsSoon(c, today));
  const [editing, setEditing] = useState<Contract | "new" | null>(null);
  const defaultFolder = (CONTRACT_FOLDERS.some((f) => f.slug === current.slug) ? current.slug : "ostatni") as ContractFolder;

  return (
    <div className="min-w-0 w-full max-w-full overflow-x-hidden">
      <div className="mt-3 mb-3 flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-begina-primary-900">Smlouvy a dohody</h1>
          <p className="mt-0.5 text-sm text-neutral-600">Všechny smlouvy na jednom místě. Ukončené jsou v Archivu, nic se nemaže.</p>
        </div>
        <button type="button" onClick={() => setEditing("new")} className="h-11 shrink-0 rounded-xl bg-begina-primary-900 px-4 text-sm font-semibold text-white">+ Nahrát</button>
      </div>

      {soon.length > 0 && (
        <p className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900">
          ⏰ {soon.length === 1 ? "1 smlouva končí" : `${soon.length} smlouvy končí`} do měsíce: {soon.map((c) => c.title).join(", ")}
        </p>
      )}

      <div className="mb-4 grid min-w-0 grid-cols-1"><ul className="flex w-full min-w-0 max-w-full gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        {folders.map((f) => {
          const on = f.slug === current.slug;
          return (
            <li key={f.slug} className="shrink-0">
              <button
                type="button"
                onClick={() => setFolder(f.slug)}
                className={`inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-sm font-medium ${
                  on ? "border-begina-primary-900 bg-begina-primary-900 text-white" : "border-neutral-200 bg-white text-begina-primary-900"
                }`}
              >
                <span aria-hidden>{f.icon}</span>
                <span>{f.label}</span>
                <span className={on ? "text-white/70" : "text-neutral-400"}>{f.items.length}</span>
              </button>
            </li>
          );
        })}
      </ul></div>

      {current.items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-neutral-300 bg-white px-3 py-6 text-center text-sm text-neutral-500">V této složce zatím nic není.</p>
      ) : (
        // Lucie 6. 12. 2026: ve složce skupiny podle předmětu (Škoda Octavia, Konvektomat…), ve skupině smlouva a pod ní dodatky.
        <div className="flex flex-col gap-4">
          {groupByItem(current.items).map((g) => (
            <section key={g.item ?? "_"}>
              {g.item && (
                <h2 className="mb-2 flex items-baseline gap-2 text-base font-semibold text-begina-primary-900">
                  {g.item}
                  <span className="text-xs font-normal text-neutral-500">
                    {g.items.length} {g.items.length === 1 ? "dokument" : g.items.length < 5 ? "dokumenty" : "dokumentů"}
                  </span>
                </h2>
              )}
              <ul className="grid gap-2.5 sm:grid-cols-2">
                {g.items.map((c) => (
                  <ContractCard key={c.id} c={c} today={today} onEdit={() => setEditing(c)} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
      {editing && <ContractForm contract={editing === "new" ? null : editing} defaultFolder={defaultFolder} onClose={() => setEditing(null)} />}
    </div>
  );
}
