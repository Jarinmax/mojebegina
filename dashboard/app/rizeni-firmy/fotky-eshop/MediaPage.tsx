// Fotky, videa a letáky (Lucie 5. 12. 2026) – vzhled stránky, data dodává page.tsx.
import { FOTKY_MANIFEST, LETAKY_MANIFEST } from "@/lib/fotky-eshop/manifest";
import { LETAKY_LABELS, MEDIA_SECTIONS, archiveGroups, fotkyDisplayName, type MediaGroup } from "@/lib/fotky-eshop/structure";
import type { WebCategory } from "@/lib/fotky-eshop/webPhotos";
import type { ProjectLeaflet } from "@/lib/fotky-eshop/projectLeaflets";

function FileCard({ href, name, file }: { href: string; name: string; file: string }) {
  const isVideo = /\.mp4$/i.test(file);
  const isPdf = /\.pdf$/i.test(file);
  return (
    <div className="bg-white border border-neutral-200 rounded-xl p-2 flex flex-col gap-2 min-w-0">
      {isVideo ? (
        <video src={href} controls playsInline preload="metadata" className="w-full aspect-[9/16] object-contain rounded bg-black" />
      ) : isPdf ? (
        <a href={href} target="_blank" rel="noopener" className="flex aspect-square items-center justify-center rounded bg-neutral-50 text-4xl">📄</a>
      ) : (
        <a href={href} target="_blank" rel="noopener" className="block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={href} alt={name} loading="lazy" className="w-full aspect-square object-contain rounded bg-white" />
        </a>
      )}
      <p className="px-1 text-sm font-medium text-begina-primary-900 line-clamp-2">{name}</p>
      <a href={href} download={file} className="px-1 pb-1 text-sm font-medium text-begina-primary-900 underline underline-offset-2">
        Stáhnout
      </a>
    </div>
  );
}

function Group({ group, base = "/fotky-eshop", manifest = FOTKY_MANIFEST }: { group: MediaGroup; base?: string; manifest?: Record<string, string[]> }) {
  const all = manifest[group.key] ?? [];
  const files = (group.files ? all.filter((f) => group.files!.includes(f)) : all).filter((f) => !group.exclude?.includes(f));
  if (files.length === 0) return null;
  return (
    <div>
      <h3 className="text-sm font-semibold text-neutral-700 mb-2">{group.label} <span className="font-normal text-neutral-500">({files.length})</span></h3>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        {files.map((file) => (
          <FileCard key={file} file={file} href={`${base}/${group.key}/${encodeURIComponent(file)}`} name={fotkyDisplayName(file)} />
        ))}
      </div>
    </div>
  );
}

function SectionHead({ id, icon, label, intro }: { id: string; icon: string; label: string; intro?: string }) {
  return (
    <div id={id} className="scroll-mt-24 mb-3">
      <h2 className="flex items-center gap-2 rounded-xl border border-[#A8DCD6] bg-[#E3F4F2] px-3 py-2.5 text-lg font-bold text-[#0F5E5A]">
        <span aria-hidden="true">{icon}</span> {label}
      </h2>
      {intro && <p className="mt-1.5 text-sm text-neutral-600">{intro}</p>}
    </div>
  );
}

export default function MediaPage({ web, leaflets = [] }: { web: WebCategory[] | null; leaflets?: ProjectLeaflet[] }) {
  const archive = archiveGroups();
  const letaky = Object.keys(LETAKY_MANIFEST);
  const nav = [
    { id: "na-webu", label: "Na webu" },
    ...MEDIA_SECTIONS.map((s) => ({ id: s.slug, label: s.label })),
    { id: "letaky", label: "Letáky" },
    { id: "archiv", label: "Archiv" },
  ];
  return (
    <div className="min-w-0 w-full">
      <div className="mt-3 mb-3">
        <h1 className="text-xl font-semibold text-begina-primary-900">Fotky, videa a letáky</h1>
        <p className="text-sm text-neutral-600 mt-0.5">Vše na jednom místě, seřazené podle toho, k čemu to slouží. Nic se nemaže – staré věci jsou v Archivu.</p>
      </div>
      <nav aria-label="Sekce" className="sticky top-0 z-10 max-w-full py-2 mb-4 bg-white/95 backdrop-blur border-b border-neutral-100 overflow-x-auto">
        <ul className="flex gap-2">
          {nav.map((n) => (
            <li key={n.id}>
              <a href={`#${n.id}`} className="inline-flex h-9 items-center rounded-full border border-neutral-300 bg-white px-3.5 text-sm font-medium text-begina-primary-900 whitespace-nowrap">
                {n.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="flex flex-col gap-10">
        <section>
          <SectionHead id="na-webu" icon="🛒" label="Fotky produktů na webu" intro="Přesně tyhle fotky teď vidí zákazníci na begina.cz. Seznam se mění sám podle e-shopu." />
          {web === null ? (
            <p className="text-sm text-neutral-500">Fotky z e-shopu se teď nepodařilo načíst.</p>
          ) : (
            <div className="flex flex-col gap-6">
              {web.map((cat) => (
                <div key={cat.name}>
                  <h3 className="text-base font-semibold text-neutral-800 mb-2">{cat.name}</h3>
                  <div className="flex flex-col gap-2.5">
                    {cat.products.map((p) => (
                      <div key={p.name} className="rounded-xl border border-neutral-200 bg-white p-2.5">
                        <p className="text-sm font-semibold text-begina-primary-900 mb-2">{p.name}</p>
                        <div className="grid grid-cols-3 gap-2">
                          {p.photos.map((ph) => {
                            const file = ph.url.split("/").pop() ?? "foto.jpg";
                            return (
                              <div key={ph.url} className="min-w-0">
                                <a href={ph.url} target="_blank" rel="noopener" className="block">
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img src={ph.url} alt={`${p.name} – ${ph.kind}`} loading="lazy" className="w-full aspect-square object-cover rounded-lg bg-neutral-50" />
                                </a>
                                <p className="mt-1 text-xs text-neutral-600 leading-tight">{ph.kind}</p>
                                <a href={ph.url} download={file} className="inline-block py-1 text-xs font-medium text-begina-primary-900 underline underline-offset-2">Stáhnout</a>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {MEDIA_SECTIONS.map((s) => (
          <section key={s.slug}>
            <SectionHead id={s.slug} icon={s.icon} label={s.label} intro={s.intro} />
            <div className="flex flex-col gap-5">
              {s.groups.map((g) => <Group key={g.key} group={g} />)}
            </div>
          </section>
        ))}

        <section>
          <SectionHead id="letaky" icon="📰" label="Letáky a plakáty" intro="Cedule na stánky, letáky a plakáty. Co vlákna uloží do Projektu, se tu objeví samo." />
          <div className="flex flex-col gap-5">
            {leaflets.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-neutral-700 mb-2">Z Projektu (Google Disk) <span className="font-normal text-neutral-500">({leaflets.length})</span></h3>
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
              </div>
            )}
            {letaky.map((key) => (
              <Group key={key} group={{ key, label: LETAKY_LABELS[key] ?? key }} base="/letaky" manifest={LETAKY_MANIFEST} />
            ))}
          </div>
        </section>

        <section>
          <SectionHead id="archiv" icon="🗄️" label="Archiv" intro="Starší fotky a verze, které už nepoužíváme. Zůstávají tu, kdyby byly potřeba." />
          <details className="rounded-xl border border-neutral-200 bg-white">
            <summary className="cursor-pointer select-none px-3 py-3 text-sm font-semibold text-begina-primary-900">
              Zobrazit archiv ({archive.reduce((n, g) => n + (g.files?.length ?? (FOTKY_MANIFEST[g.key]?.length ?? 0)), 0)} souborů)
            </summary>
            <div className="flex flex-col gap-5 p-3 pt-1">
              {archive.map((g) => <Group key={`${g.key}-${g.files ? "f" : "d"}`} group={g} />)}
            </div>
          </details>
        </section>
      </div>
    </div>
  );
}
