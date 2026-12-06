"use client";
// Fotky, videa a letáky (Lucie 5. 12. 2026) – vzhled stránky, data dodává page.tsx.
// Lucie 5. 12. odpoledne: „musím scrollovat hodně dolů a hledat“ → nahoře výběr,
// kde se fotky používají (Na webu, Sociální sítě…), pod tím druh (Polévky, Sirupy…).
// Vidět je vždy jen jeden druh, v malých dlaždicích po 3. U fotek z webu jedna
// dlaždice = jeden produkt; klepnutím se otevřou všechny jeho fotky ke stažení.
import { useState } from "react";
import { FOTKY_MANIFEST, LETAKY_MANIFEST } from "@/lib/fotky-eshop/manifest";
import { LETAKY_LABELS, MEDIA_SECTIONS, PLAKATY_KAVARNY, archiveGroups, fotkyDisplayName, type MediaGroup } from "@/lib/fotky-eshop/structure";
import type { WebCategory, WebProduct } from "@/lib/fotky-eshop/webPhotos";
import type { ProjectLeaflet } from "@/lib/fotky-eshop/projectLeaflets";
import type { MediaUploadItem } from "@/lib/fotky-eshop/uploads";

type Sub = { id: string; label: string; count: number; render: () => React.ReactNode };
type Tab = { id: string; label: string; intro?: string; subs: Sub[] };

function groupFiles(group: MediaGroup, manifest: Record<string, string[]>): string[] {
  const all = manifest[group.key] ?? [];
  return (group.files ? all.filter((f) => group.files!.includes(f)) : all).filter((f) => !group.exclude?.includes(f));
}

function FileTile({ href, name, file }: { href: string; name: string; file: string }) {
  const isVideo = /\.mp4$/i.test(file);
  const isPdf = /\.pdf$/i.test(file);
  return (
    <div className="min-w-0">
      {isVideo ? (
        <video src={href} controls playsInline preload="metadata" className="w-full aspect-[9/16] object-contain rounded-lg bg-black" />
      ) : isPdf ? (
        <a href={href} target="_blank" rel="noopener" className="flex aspect-square items-center justify-center rounded-lg border border-neutral-200 bg-white text-3xl">📄</a>
      ) : (
        <a href={href} target="_blank" rel="noopener" className="block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={href} alt={name} loading="lazy" className="w-full aspect-square object-contain rounded-lg border border-neutral-200 bg-white" />
        </a>
      )}
      <p className="mt-1 text-xs font-medium leading-tight text-neutral-800 line-clamp-2">{name}</p>
      <a href={href} download={file} className="inline-block py-1 text-xs font-medium text-begina-primary-900 underline underline-offset-2">
        Stáhnout
      </a>
    </div>
  );
}

// Nahrané asistentem (Lucie 5. 12. 2026) jdou na začátek své složky; stejný název = novější verze nahradí stálý soubor.
function FileGrid({ group, base, manifest, extra = [] }: { group: MediaGroup; base: string; manifest: Record<string, string[]>; extra?: MediaUploadItem[] }) {
  return (
    <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
      {extra.map((u) => (
        <FileTile key={u.id} file={u.filename} href={u.href} name={fotkyDisplayName(u.filename)} />
      ))}
      {groupFiles(group, manifest).filter((file) => !extra.some((u) => u.filename === file)).map((file) => (
        <FileTile key={file} file={file} href={`${base}/${group.key}/${encodeURIComponent(file)}`} name={fotkyDisplayName(file)} />
      ))}
    </div>
  );
}

function ProductSheet({ product, onClose }: { product: WebProduct; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40" onClick={onClose}>
      <div
        role="dialog"
        aria-label={product.name}
        className="max-h-[85vh] w-full sm:max-w-lg overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white p-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <h3 className="text-base font-semibold text-begina-primary-900">{product.name}</h3>
          <button type="button" onClick={onClose} className="-mr-1 -mt-1 h-10 w-10 shrink-0 rounded-full text-xl text-neutral-500" aria-label="Zavřít">
            ✕
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {product.photos.map((ph) => {
            const file = ph.url.split("/").pop() ?? "foto.jpg";
            return (
              <div key={ph.url} className="min-w-0">
                <a href={ph.url} target="_blank" rel="noopener" className="block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={ph.url} alt={`${product.name} – ${ph.kind}`} loading="lazy" className="w-full aspect-square object-cover rounded-lg bg-neutral-50" />
                </a>
                <p className="mt-1 text-xs text-neutral-600">{ph.kind}</p>
                <a href={ph.url} download={file} className="inline-block py-1 text-sm font-medium text-begina-primary-900 underline underline-offset-2">
                  Stáhnout
                </a>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function WebGrid({ cat }: { cat: WebCategory }) {
  const [open, setOpen] = useState<WebProduct | null>(null);
  return (
    <>
      <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
        {cat.products.map((p) => (
          <button key={p.name} type="button" onClick={() => setOpen(p)} className="min-w-0 text-left">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.photos[0]?.url} alt={p.name} loading="lazy" className="w-full aspect-square object-cover rounded-lg bg-neutral-50" />
            <span className="mt-1 block text-xs font-medium leading-tight text-neutral-800 line-clamp-2">{p.name}</span>
            <span className="block text-[11px] text-neutral-500">
              {p.photos.length} {p.photos.length === 1 ? "fotka" : p.photos.length < 5 ? "fotky" : "fotek"}
            </span>
          </button>
        ))}
      </div>
      {open && <ProductSheet product={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function Chips({ items, active, onPick, size }: { items: { id: string; label: string; count?: number }[]; active: string; onPick: (id: string) => void; size: "lg" | "sm" }) {
  return (
    <ul className="flex w-full min-w-0 max-w-full gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
      {items.map((i) => {
        const on = i.id === active;
        return (
          <li key={i.id} className="shrink-0">
            <button
              type="button"
              onClick={() => onPick(i.id)}
              className={`inline-flex items-center rounded-full border whitespace-nowrap font-medium ${size === "lg" ? "h-10 px-4 text-sm" : "h-9 px-3 text-[13px]"} ${
                on ? "border-begina-primary-900 bg-begina-primary-900 text-white" : "border-neutral-300 bg-white text-begina-primary-900"
              }`}
            >
              {i.label}
              {i.count !== undefined && <span className={`ml-1.5 ${on ? "text-white/70" : "text-neutral-400"}`}>{i.count}</span>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Plakáty pro kavárny: jeden produkt = náhled (klepnutím na celou obrazovku) + PDF k tisku (Lucie 6. 12. 2026). */
function PosterGrid() {
  const files = new Set(LETAKY_MANIFEST["plakaty-kavarny"] ?? []);
  const items = PLAKATY_KAVARNY.filter((p) => files.has(`${p.base}-plakat.jpg`));
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-neutral-600">Ukažte podniku plakát k produktu, který si vybere – klepnutím na obrázek se otevře přes celou obrazovku. PDF je A4 k tisku.</p>
      {(["Polévky", "Sirupy"] as const).map((grp) => (
        <section key={grp}>
          <h3 className="mb-2 text-sm font-semibold text-neutral-700">{grp}</h3>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {items.filter((p) => p.group === grp).map((p) => (
              <li key={p.base} className="flex flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white">
                <a href={`/letaky/plakaty-kavarny/${p.base}-plakat.jpg`} target="_blank" rel="noopener" className="block bg-neutral-50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/letaky/plakaty-kavarny/${p.base}-plakat.jpg`} alt={`Plakát ${p.name}`} loading="lazy" className="aspect-[1/1.414] w-full object-cover" />
                </a>
                <div className="flex flex-1 flex-col gap-2 p-2">
                  <span className="text-sm font-medium leading-tight text-begina-primary-900">{p.name}</span>
                  {files.has(`${p.base}-plakat-A4.pdf`) && (
                    <a href={`/letaky/plakaty-kavarny/${p.base}-plakat-A4.pdf`} target="_blank" rel="noopener" className="mt-auto flex min-h-11 items-center justify-center rounded-lg border border-neutral-300 text-sm font-semibold text-neutral-800">
                      🖨️ PDF k tisku
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export default function MediaPage({ web, leaflets = [], uploads = [], initialTab, initialSub }: { web: WebCategory[] | null; leaflets?: ProjectLeaflet[]; uploads?: MediaUploadItem[]; initialTab?: string; initialSub?: string }) {
  const active = (key: string) => uploads.filter((u) => u.groupKey === key && !u.archived);
  // Počet bez dvojic: nahraná verze se stejným názvem nahrazuje stálý soubor.
  const countIn = (g: MediaGroup) => {
    const up = active(g.key);
    return up.length + groupFiles(g, FOTKY_MANIFEST).filter((f) => !up.some((u) => u.filename === f)).length;
  };
  const archivedUploads = uploads.filter((u) => u.archived);
  const tabs: Tab[] = [
    {
      id: "na-webu",
      label: "Na webu",
      intro: "Přesně tyhle fotky teď vidí zákazníci na begina.cz. Klepněte na produkt – ukážou se všechny jeho fotky ke stažení.",
      subs: (web ?? []).filter((cat) => cat.products.length > 0).map((cat) => ({ id: cat.name, label: cat.name, count: cat.products.length, render: () => <WebGrid cat={cat} /> })),
    },
    ...MEDIA_SECTIONS.map((s) => ({
      id: s.slug,
      label: s.label,
      intro: s.intro,
      subs: s.groups
        .map((g) => ({ g, n: countIn(g) }))
        .filter((x) => x.n > 0)
        .map(({ g, n }) => ({ id: g.key, label: g.label, count: n, render: () => <FileGrid group={g} base="/fotky-eshop" manifest={FOTKY_MANIFEST} extra={active(g.key)} /> })),
    })),
    {
      id: "letaky",
      label: "Letáky",
      intro: "Cedule na stánky, letáky a plakáty. Co vlákna uloží do Projektu, se tu objeví samo.",
      subs: [
        ...(leaflets.length > 0
          ? [
              {
                id: "projekt",
                label: "Cedule a letáky z Projektu",
                count: leaflets.length,
                render: () => (
                  <ul className="flex flex-col gap-2">
                    {leaflets.map((l) => (
                      <li key={l.url}>
                        <a href={l.url} target="_blank" rel="noopener" className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-white p-3">
                          <span aria-hidden="true" className="text-2xl">{/drive\/folders/.test(l.url) ? "📁" : "📄"}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-medium text-begina-primary-900">{l.title}</span>
                            <span className="block text-xs text-neutral-500">{l.date.split("-").reverse().map(Number).join(". ")} · otevřít a stáhnout</span>
                          </span>
                          <span aria-hidden="true" className="text-neutral-400">›</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                ),
              },
            ]
          : []),
        ...Object.keys(LETAKY_MANIFEST).map((key) => {
          const g = { key, label: LETAKY_LABELS[key] ?? key };
          if (key === "plakaty-kavarny") return { id: `letak-${key}`, label: g.label, count: PLAKATY_KAVARNY.length, render: () => <PosterGrid /> };
          return { id: `letak-${key}`, label: g.label, count: groupFiles(g, LETAKY_MANIFEST).length, render: () => <FileGrid group={g} base="/letaky" manifest={LETAKY_MANIFEST} /> };
        }),
      // Lucie 6. 12. 2026: plakáty pro podniky první, ať nejsou schované vpravo
      ].sort((a, b) => (a.id === "letak-plakaty-kavarny" ? -1 : b.id === "letak-plakaty-kavarny" ? 1 : 0)),
    },
    {
      id: "archiv",
      label: "Archiv",
      intro: "Starší fotky a verze, které už nepoužíváme. Zůstávají tu, kdyby byly potřeba.",
      subs: [
        ...(archivedUploads.length > 0
          ? [
              {
                id: "nahrane-starsi",
                label: "Starší verze nahraných souborů",
                count: archivedUploads.length,
                render: () => <FileGrid group={{ key: "__nahrane", label: "" }} base="" manifest={{}} extra={archivedUploads} />,
              },
            ]
          : []),
        ...archiveGroups()
          .map((g) => ({ g, n: g.files ? groupFiles(g, FOTKY_MANIFEST).length : countIn(g) }))
          .filter((x) => x.n > 0)
          .map(({ g, n }) => ({ id: `${g.key}-${g.files ? "f" : "d"}`, label: g.label, count: n, render: () => <FileGrid group={g} base="/fotky-eshop" manifest={FOTKY_MANIFEST} extra={g.files ? [] : active(g.key)} /> })),
      ],
    },
  ].filter((t) => t.subs.length > 0 || t.id === "na-webu");

  // Odkaz z Misí rovnou na Letáky → Plakáty pro kavárny (Lucie 6. 12. 2026): ?tab=letaky&sub=…
  const [tabId, setTabId] = useState(tabs.some((t) => t.id === initialTab) ? (initialTab as string) : tabs[0].id);
  const [subByTab, setSubByTab] = useState<Record<string, string>>(initialTab && initialSub ? { [initialTab]: initialSub } : {});
  const tab = tabs.find((t) => t.id === tabId) ?? tabs[0];
  const sub = tab.subs.find((s) => s.id === subByTab[tab.id]) ?? tab.subs[0];

  return (
    <div className="min-w-0 w-full max-w-full overflow-x-hidden">
      <div className="mt-3 mb-3">
        <h1 className="text-xl font-semibold text-begina-primary-900">Fotky, videa a letáky</h1>
        <p className="text-sm text-neutral-600 mt-0.5">Nahoře vyberte, kde se fotky používají, pod tím druh. Nic se nemaže – staré věci jsou v Archivu.</p>
      </div>

      <div className="sticky top-0 z-10 mb-4 grid min-w-0 grid-cols-1 gap-2 border-b border-neutral-100 bg-neutral-50/95 px-1 py-2 backdrop-blur">
        <Chips size="lg" items={tabs.map((t) => ({ id: t.id, label: t.label }))} active={tab.id} onPick={setTabId} />
        {tab.subs.length > 1 && (
          <Chips size="sm" items={tab.subs.map((s) => ({ id: s.id, label: s.label, count: s.count }))} active={sub?.id ?? ""} onPick={(id) => setSubByTab((m) => ({ ...m, [tab.id]: id }))} />
        )}
      </div>

      {tab.intro && <p className="mb-3 text-sm text-neutral-600">{tab.intro}</p>}
      {tab.id === "na-webu" && web === null ? (
        <p className="text-sm text-neutral-500">Fotky z e-shopu se teď nepodařilo načíst.</p>
      ) : sub ? (
        <section aria-label={sub.label}>
          {tab.subs.length === 1 && <h2 className="mb-2 text-sm font-semibold text-neutral-700">{sub.label}</h2>}
          {sub.render()}
        </section>
      ) : null}
    </div>
  );
}
