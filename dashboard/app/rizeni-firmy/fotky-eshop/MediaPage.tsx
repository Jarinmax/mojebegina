"use client";
// Fotky, videa a letáky (Lucie 5. 12. 2026) – vzhled stránky, data dodává page.tsx.
// Lucie 5. 12. odpoledne: „musím scrollovat hodně dolů a hledat“ → nahoře výběr,
// kde se fotky používají (Na webu, Sociální sítě…), pod tím druh (Polévky, Sirupy…).
// Vidět je vždy jen jeden druh, v malých dlaždicích po 3. U fotek z webu jedna
// dlaždice = jeden produkt; klepnutím se otevřou všechny jeho fotky ke stažení.
// Lucie 6. 12. 2026: „zvlášť Fotky, Videa a Letáky, pod tím složky; nejde tam krok zpět“
// → tři velké dlaždice, pod nimi složky, v každé složce tlačítko ← Zpět; adresa se mění
// (?sekce=…&slozka=…), takže funguje i zpět v prohlížeči / gestem na iPhonu.
import { useEffect, useState } from "react";
import { KNOWN_PROJECT_URLS, LETAKY_ARCHIVE, leafletFolders, normalizeLoc, type Leaflet } from "@/lib/fotky-eshop/letakyCatalog";
import { FOTKY_MANIFEST, LETAKY_MANIFEST } from "@/lib/fotky-eshop/manifest";
import { MEDIA_SECTIONS, archiveGroups, fotkyDisplayName, type MediaGroup } from "@/lib/fotky-eshop/structure";
import type { WebCategory, WebProduct } from "@/lib/fotky-eshop/webPhotos";
import type { ProjectLeaflet } from "@/lib/fotky-eshop/projectLeaflets";
import type { MediaUploadItem } from "@/lib/fotky-eshop/uploads";

type Folder = { id: string; label: string; count: number; unit: string; heading?: string; thumb?: string; intro?: string; children?: Folder[]; render: () => React.ReactNode };
type Section = { id: string; label: string; icon: string; hint: string; folders: Folder[] };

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


/** Věta pro tiskárnu s tlačítkem Kopírovat (Lucie 6. 12. 2026: „co se má říct v tiskárně, přesně“). */
function PrintSentence({ label, text }: { label: string; text: string }) {
  const [ok, setOk] = useState(false);
  return (
    <div className="mt-2 rounded-lg bg-neutral-50 p-2">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500">Co říct v tiskárně – {label}</p>
      <p className="mt-1 text-sm leading-snug text-neutral-800">{text}</p>
      <button
        type="button"
        className="mt-1.5 min-h-10 rounded-lg border border-begina-primary-900 px-3 text-sm font-semibold text-begina-primary-900"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setOk(true);
            setTimeout(() => setOk(false), 2000);
          } catch {
            window.prompt("Zkopírujte text:", text);
          }
        }}
      >
        {ok ? "Zkopírováno ✓" : "Kopírovat"}
      </button>
    </div>
  );
}

function LeafletList({ items }: { items: Leaflet[] }) {
  return (
    <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {items.map((l) => (
        <li key={l.name} className="flex gap-3 rounded-xl border border-neutral-200 bg-white p-3">
          {l.preview ? (
            <a href={l.preview} target="_blank" rel="noopener" className="shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={l.preview} alt={l.name} loading="lazy" className="h-28 w-20 rounded-md border border-neutral-200 object-cover" />
            </a>
          ) : (
            <span aria-hidden="true" className="flex h-28 w-20 shrink-0 items-center justify-center rounded-md border border-neutral-200 bg-neutral-50 text-3xl">📄</span>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold leading-tight text-begina-primary-900">{l.name}</p>
            {l.note && <p className="mt-0.5 text-xs text-neutral-500">{l.note}</p>}
            <div className="mt-2 flex flex-wrap gap-2">
              {l.links.filter((k) => k.kind !== "preview").map((k) => (
                <a
                  key={k.label}
                  href={k.href}
                  target="_blank"
                  rel="noopener"
                  {...(k.download ? { download: k.download } : {})}
                  className={`inline-flex min-h-12 flex-col justify-center rounded-lg px-3 py-1 leading-tight ${k.kind === "print" ? "bg-begina-primary-900 text-white" : "border border-begina-primary-900 text-begina-primary-900"}`}
                >
                  <span className="text-sm font-semibold">{k.kind === "print" ? "🖨️ " : "⬇ "}{k.label}</span>
                  {k.kind === "print" && <span className="text-[11px] opacity-80">k tisku (PDF)</span>}
                </a>
              ))}
            </div>
            {l.links.filter((k) => k.printText).map((k) => (
              <PrintSentence key={`t-${k.label}`} label={k.label.replace(/^(Plakát|Cedule) /, "")} text={k.printText as string} />
            ))}
            {l.links.filter((k) => k.kind === "preview").map((k) => (
              <a key={k.label} href={k.href} target="_blank" rel="noopener" className="mt-1.5 inline-block py-1 text-xs text-neutral-500 underline underline-offset-2">
                {k.label} – jen k ukázání, netisknout
              </a>
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Karty letáků; když mají skupiny (Polévky, Sirupy), s nadpisem nad každou. */
function LeafletCards({ items }: { items: Leaflet[] }) {
  const groups = [...new Set(items.map((i) => i.group ?? ""))];
  if (groups.length <= 1) return <LeafletList items={items} />;
  return (
    <div className="flex flex-col gap-4">
      {groups.map((g) => (
        <section key={g}>
          {g && <h3 className="mb-2 text-sm font-semibold text-neutral-700">{g}</h3>}
          <LeafletList items={items.filter((i) => (i.group ?? "") === g)} />
        </section>
      ))}
    </div>
  );
}

function plural(n: number, unit: string): string {
  if (unit === "produkt") return `${n} ${n === 1 ? "produkt" : n < 5 ? "produkty" : "produktů"}`;
  if (unit === "kavárna") return `${n} ${n === 1 ? "kavárna" : n < 5 ? "kavárny" : "kaváren"}`;
  if (unit === "leták") return `${n} ${n === 1 ? "leták" : n < 5 ? "letáky" : "letáků"}`;
  return `${n} ${n === 1 ? "soubor" : n < 5 ? "soubory" : "souborů"}`;
}

function readUrl(): { sekce?: string; slozka?: string } {
  if (typeof window === "undefined") return {};
  const q = new URLSearchParams(window.location.search);
  const g = (k: string) => q.get(k) ?? undefined;
  return normalizeLoc({ sekce: g("sekce"), slozka: g("slozka"), tab: g("tab"), sub: g("sub") });
}

export default function MediaPage({
  web,
  leaflets = [],
  uploads = [],
  initial = {},
}: {
  web: WebCategory[] | null;
  leaflets?: ProjectLeaflet[];
  uploads?: MediaUploadItem[];
  initial?: { sekce?: string; slozka?: string };
}) {
  const active = (key: string) => uploads.filter((u) => u.groupKey === key && !u.archived);
  // Počet bez dvojic: nahraná verze se stejným názvem nahrazuje stálý soubor.
  const countIn = (g: MediaGroup) => {
    const up = active(g.key);
    return up.length + groupFiles(g, FOTKY_MANIFEST).filter((f) => !up.some((u) => u.filename === f)).length;
  };
  const firstFile = (g: MediaGroup) => {
    const up = active(g.key).find((u) => /^image\//.test(u.mimeType));
    if (up) return up.href;
    const f = groupFiles(g, FOTKY_MANIFEST).find((x) => /\.(jpe?g|png|webp)$/i.test(x));
    return f ? `/fotky-eshop/${g.key}/${encodeURIComponent(f)}` : undefined;
  };
  const fileFolders = (slug: string, heading?: string): Folder[] => {
    const s = MEDIA_SECTIONS.find((x) => x.slug === slug);
    if (!s) return [];
    return s.groups
      .map((g) => ({ g, n: countIn(g) }))
      .filter((x) => x.n > 0)
      .map(({ g, n }) => ({
        id: g.key,
        label: g.label,
        count: n,
        unit: "soubor",
        heading: heading ?? s.label,
        thumb: firstFile(g),
        intro: s.intro,
        render: () => <FileGrid group={g} base="/fotky-eshop" manifest={FOTKY_MANIFEST} extra={active(g.key)} />,
      }));
  };

  const webFolders: Folder[] = (web ?? [])
    .filter((cat) => cat.products.length > 0)
    .map((cat) => ({
      id: `web-${cat.name}`,
      label: cat.name,
      count: cat.products.length,
      unit: "produkt",
      heading: "Na webu – co teď vidí zákazníci",
      thumb: cat.products[0]?.photos[0]?.url,
      intro: "Přesně tyhle fotky teď vidí zákazníci na begina.cz. Klepněte na produkt – ukážou se všechny jeho fotky ke stažení.",
      render: () => <WebGrid cat={cat} />,
    }));

  const folderList = leafletFolders(LETAKY_MANIFEST);
  const otherProject = leaflets.filter((l) => !KNOWN_PROJECT_URLS.some((id) => l.url.includes(id)));
  const toFolder = (f: (typeof folderList)[number]): Folder => ({
    id: f.key,
    label: f.label,
    count: f.items.length,
    unit: "leták",
    thumb: f.items.find((i) => i.preview)?.preview,
    intro: f.intro,
    render: () => <LeafletCards items={f.items} />,
  });
  // Lucie 6. 12. 2026: letáky pro jednu konkrétní kavárnu (Fenster Café…) pod jednou složkou,
  // aby v Letácích nebyl milion kaváren pod sebou.
  const naMiru = folderList.filter((f) => f.parent === "na-miru").map(toFolder);
  const letakyFolders: Folder[] = [
    ...folderList.filter((f) => !f.parent).map(toFolder),
    ...(naMiru.length > 0
      ? [
          {
            id: "na-miru",
            label: "Na míru konkrétním kavárnám",
            count: naMiru.length,
            unit: "kavárna",
            thumb: naMiru[0]?.thumb,
            intro: "Letáky a plakáty dělané pro jeden konkrétní podnik.",
            children: naMiru,
            render: () => null,
          },
        ]
      : []),
    ...(otherProject.length > 0
      ? [
          {
            id: "projekt",
            label: "Další z Projektu",
            count: otherProject.length,
            unit: "leták",
            intro: "Co vlákna nově uložila do Projektu a ještě nemá svou složku.",
            render: () => <LeafletCards items={otherProject.map((l) => ({ name: l.title, note: l.date.split("-").reverse().map(Number).join(". "), links: [{ label: "Otevřít", href: l.url }] }))} />,
          },
        ]
      : []),
  ];

  const archivedUploads = uploads.filter((u) => u.archived);
  const archivFolders: Folder[] = [
    ...(archivedUploads.length > 0
      ? [{ id: "nahrane-starsi", label: "Starší verze nahraných souborů", count: archivedUploads.length, unit: "soubor", render: () => <FileGrid group={{ key: "__nahrane", label: "" }} base="" manifest={{}} extra={archivedUploads} /> }]
      : []),
    ...Object.entries(LETAKY_ARCHIVE)
      .map(([key, a]) => ({ key, a, n: groupFiles({ key, label: "", files: a.files }, LETAKY_MANIFEST).length }))
      .filter((x) => x.n > 0)
      .map(({ key, a, n }) => ({
        id: `letaky-${key}`,
        label: a.label,
        count: n,
        unit: "soubor",
        render: () => <FileGrid group={{ key, label: "", files: a.files }} base="/letaky" manifest={LETAKY_MANIFEST} />,
      })),
    ...archiveGroups()
      .map((g) => ({ g, n: g.files ? groupFiles(g, FOTKY_MANIFEST).length : countIn(g) }))
      .filter((x) => x.n > 0)
      .map(({ g, n }) => ({ id: `${g.key}-${g.files ? "f" : "d"}`, label: g.label, count: n, unit: "soubor", render: () => <FileGrid group={g} base="/fotky-eshop" manifest={FOTKY_MANIFEST} extra={g.files ? [] : active(g.key)} /> })),
  ];

  const sections: Section[] = [
    { id: "fotky", label: "Fotky", icon: "📷", hint: "Web, logo, sociální sítě", folders: [...webFolders, ...fileFolders("znacka"), ...fileFolders("socialni-site"), ...fileFolders("web")] },
    { id: "videa", label: "Videa", icon: "🎬", hint: "Reels a videa", folders: fileFolders("videa", "Videa") },
    { id: "letaky", label: "Letáky", icon: "🗒️", hint: "Plakáty A4 a A3, cedule", folders: letakyFolders },
  ];
  const archiv: Section = { id: "archiv", label: "Archiv", icon: "🗄️", hint: "Starší věci, nic se nemaže", folders: archivFolders };
  const all = [...sections, archiv];

  const [loc, setLoc] = useState<{ sekce?: string; slozka?: string }>(initial);
  useEffect(() => {
    const onPop = () => setLoc(readUrl());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const go = (next: { sekce?: string; slozka?: string }) => {
    const q = new URLSearchParams();
    if (next.sekce) q.set("sekce", next.sekce);
    if (next.slozka) q.set("slozka", next.slozka);
    const qs = q.toString();
    window.history.pushState(null, "", qs ? `?${qs}` : window.location.pathname);
    setLoc(next);
    window.scrollTo({ top: 0 });
  };

  const section = all.find((s) => s.id === loc.sekce);
  // Sekce s jedinou složkou (Videa) se otevře rovnou.
  // Podsložka se píše jako „na-miru/fenster-cafe“.
  const [topId, childId] = (loc.slozka ?? "").split("/");
  const top = section ? section.folders.find((f) => f.id === topId) ?? (section.folders.length === 1 ? section.folders[0] : undefined) : undefined;
  const child = top?.children?.find((c) => c.id === childId);
  const folder = child ?? top;
  const backTo = child && top ? { sekce: section!.id, slozka: top.id } : folder && section && section.folders.length > 1 ? { sekce: section.id } : {};

  const folderRow = (f: Folder, onOpen: () => void) => (
    <button key={f.id} type="button" onClick={onOpen} className="mb-2 flex w-full items-center gap-3 rounded-xl border border-neutral-200 bg-white p-2.5 text-left">
      {f.thumb ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={f.thumb} alt="" loading="lazy" className="h-14 w-14 shrink-0 rounded-lg bg-neutral-50 object-cover" />
      ) : (
        <span aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-neutral-50 text-2xl">📁</span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold leading-tight text-begina-primary-900">{f.label}</span>
        <span className="block text-xs text-neutral-500">{plural(f.count, f.unit)}</span>
      </span>
      <span aria-hidden="true" className="text-xl text-neutral-400">›</span>
    </button>
  );
  const back = (label: string) => (
    <button type="button" onClick={() => go(backTo)} className="mb-3 inline-flex h-10 items-center gap-1 rounded-lg border border-neutral-300 bg-white px-3 text-sm font-medium text-begina-primary-900">
      ← {label}
    </button>
  );
  const crumbs = ["Fotky, videa a letáky", section?.label, top && section && section.folders.length > 1 ? top.label : undefined, child?.label].filter(Boolean).join(" › ");

  return (
    <div className="min-w-0 w-full max-w-full overflow-x-hidden">
      <div className="mt-3 mb-4">
        <h1 className="text-xl font-semibold text-begina-primary-900">{folder ? folder.label : section ? section.label : "Fotky, videa a letáky"}</h1>
        <p className="text-sm text-neutral-600 mt-0.5">{section ? crumbs : "Vyberte, co hledáte. Nic se nemaže – staré věci jsou v Archivu."}</p>
      </div>

      {!section && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {sections.map((s) => (
              <button key={s.id} type="button" onClick={() => go({ sekce: s.id })} className="flex items-center gap-4 rounded-2xl border border-neutral-200 bg-white p-4 text-left sm:flex-col sm:items-start">
                <span aria-hidden="true" className="text-4xl">{s.icon}</span>
                <span className="min-w-0">
                  <span className="block text-lg font-semibold text-begina-primary-900">{s.label}</span>
                  <span className="block text-sm text-neutral-500">{s.hint}</span>
                </span>
              </button>
            ))}
          </div>
          {archiv.folders.length > 0 && (
            <button type="button" onClick={() => go({ sekce: "archiv" })} className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg px-1 text-sm font-medium text-neutral-600 underline underline-offset-2">
              🗄️ Archiv – starší věci
            </button>
          )}
        </>
      )}

      {section && !folder && (
        <>
          {back("Zpět")}
          {section.folders.length === 0 ? (
            <p className="text-sm text-neutral-500">{section.id === "fotky" && web === null ? "Fotky z e-shopu se teď nepodařilo načíst." : "Zatím tu nic není."}</p>
          ) : (
            section.folders.map((f, i) => (
              <div key={f.id}>
                {f.heading && f.heading !== section.folders[i - 1]?.heading && <h2 className="mt-4 mb-2 text-sm font-semibold text-neutral-700 first:mt-0">{f.heading}</h2>}
                {folderRow(f, () => go({ sekce: section.id, slozka: f.id }))}
              </div>
            ))
          )}
        </>
      )}

      {section && folder && (
        <section aria-label={folder.label}>
          {back(child && top ? `Zpět na ${top.label}` : section.folders.length > 1 ? `Zpět na ${section.label}` : "Zpět")}
          {folder.intro && <p className="mb-3 text-sm text-neutral-600">{folder.intro}</p>}
          {folder.children ? folder.children.map((c) => folderRow(c, () => go({ sekce: section.id, slozka: `${folder.id}/${c.id}` }))) : folder.render()}
        </section>
      )}
    </div>
  );
}
