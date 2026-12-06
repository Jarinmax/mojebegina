// Letáky a plakáty po složkách (Lucie 6. 12. 2026): „když klikne na Letáky, bude tam
// Kavárny a Jarin si tam stáhne všechny letáky pro kavárny; má to být rozdělené zvlášť
// plakát A3, plakát A4“. Jeden plakát = jedna karta s tlačítky A4 / A3 / obrázek.
// Soubory leží v public/letaky/<složka>/, cedule na trhy na Google Disku (Projekt 5. 12.).
// Kavárny = 13 plakátů z public/letaky/plakaty-kavarny (PR #888), první dva staré plakáty v Archivu.
import { PLAKATY_KAVARNY } from "./structure";

// kind: print = PDF k tisku (velké tlačítko), preview = obrázek jen k ukázání v mobilu (Lucie 6. 12.: „aby Jarin nevytiskl obrázek“).
// printText = přesná věta, kterou Jarin řekne v tiskárně (Lucie 6. 12. 2026), s tlačítkem Kopírovat.
export type LeafletLink = { label: string; href: string; download?: string; kind?: "print" | "preview"; printText?: string };

/** Věta pro tiskárnu (Lucie 6. 12. 2026): barevně, 100 %, matný papír 200 g/m², zalaminovat. */
export function printSentence(format: "A4" | "A3", orientation: "na výšku" | "na šířku" = "na výšku"): string {
  return `Dobrý den, prosím barevný tisk, ${format} ${orientation}, 1 kus, ve 100% velikosti (nezmenšovat), na silnější matný papír 200 g/m² a zalaminovat. Děkuji.`;
}
export type Leaflet = { name: string; note?: string; preview?: string; group?: string; links: LeafletLink[] };
export type LeafletFolder = { key: string; label: string; parent?: string; intro?: string; items: Leaflet[]; usedFiles: string[] };

type FileSpec = { name: string; group?: string; note?: string; preview?: string; a4?: string; a3?: string; extra?: { label: string; file: string }[]; orientation?: "na výšku" | "na šířku" };

const drive = (id: string) => `https://drive.google.com/uc?export=download&id=${id}`;

const FOLDERS: { key: string; dir?: string; parent?: string; label: string; intro?: string; files: FileSpec[]; drive?: Leaflet[] }[] = [
  {
    key: "kavarny",
    dir: "plakaty-kavarny",
    label: "Kavárny",
    intro: "Plakát ke každé polévce a sirupu. Ukažte podniku plakát k produktu, který si vybere. A4 do stojánku nebo na pult, A3 na zeď nebo do okna.",
    files: PLAKATY_KAVARNY.map((p) => ({ name: p.name, group: p.group, preview: `${p.base}-plakat.jpg`, a4: `${p.base}-plakat-A4.pdf`, a3: `${p.base}-plakat-A3.pdf` })),
  },
  {
    key: "hospody",
    label: "Hospody",
    files: [{ name: "Poctivá polévka bez vaření", preview: "poctiva-polevka-bez-vareni.jpg", a4: "poctiva-polevka-bez-vareni.pdf", a3: "poctiva-polevka-bez-vareni-A3.pdf" }],
  },
  {
    key: "trhy",
    label: "Trhy a stánky",
    intro: "Cedule s cenou na stánek. Otevřou se z Google Disku.",
    files: [],
    drive: [
      { name: "Dýňová polévka 89 Kč", links: [{ label: "Cedule A4", href: drive("1yzCHpdPxcF6xi7VJi_7GHS1i2xKPG7cM"), kind: "print", printText: printSentence("A4", "na šířku") }, { label: "Cedule A3", href: drive("1W-9DHA_3hvw-DhjExUrkJaG3rdSxy2gf"), kind: "print", printText: printSentence("A3", "na šířku") }] },
      { name: "Zázvorový čaj 59 Kč", links: [{ label: "Cedule A4", href: drive("1YRnIysvowm-zmNirpdKCQ9bPE_xRsUlT"), kind: "print", printText: printSentence("A4", "na šířku") }, { label: "Cedule A3", href: drive("1SV_gv3x6KqZPI7_O8FC-kcHYC3eL0bWd"), kind: "print", printText: printSentence("A3", "na šířku") }] },
      { name: "Sirupy 199 Kč", links: [{ label: "Cedule A4", href: drive("1LhcrI6e5YubtF3R4KlMTiSKfHGHH5okw"), kind: "print", printText: printSentence("A4", "na šířku") }, { label: "Cedule A3", href: drive("1z0rSycGrTxfZFcWm-gzNE1Izq_fRbt50"), kind: "print", printText: printSentence("A3", "na šířku") }] },
    ],
  },
  {
    key: "fenster-cafe",
    parent: "na-miru",
    label: "Fenster Café",
    intro: "Na míru pro Fenster Café (okýnko, Malostranské náměstí).",
    files: [
      { name: "Plakát do okna Hot Soup", preview: "fenster-plakat-nahled.png", a4: "fenster-plakat-A4.pdf", a3: "fenster-plakat-A3.pdf" },
      { name: "Návrh reklamy Begina", preview: "begina-navrh-reklamy.jpg", a4: "begina-navrh-reklamy-A4.pdf", a3: "begina-navrh-reklamy-A3.pdf" },
      { name: "Výměnné proužky s polévkami", note: "A4 na šířku, rozstříhat", extra: [{ label: "Proužky A4", file: "fenster-vymenne-prouzky-A4.pdf" }] },
    ],
  },
];

/** Starší soubory, které už nejsou potřeba v kartách (zůstávají v Archivu). */
export const LETAKY_ARCHIVE: Record<string, { label: string; files?: string[] }> = {
  kavarny: { label: "Letáky – první dva plakáty pro kavárny (Dýňová, Zázvorový čaj)" },
  "plakaty-kavarny": { label: "Letáky – Kavárny – přehled všech plakátů", files: ["plakaty-prehled.jpg"] },
};

/** Odkazy z Projektu, které už mají svou kartu (aby se neopakovaly ve „Další“). */
export const KNOWN_PROJECT_URLS = ["1vQb_goqEeG3Q3lZ838gtdpxa_QHD19gz", "1mPr3-VEgqZe_aXi-MjT8LElL_j9o6njb"];

const LABELS: Record<string, string> = Object.fromEntries(FOLDERS.map((f) => [f.key, f.label]));

/** Složky letáků. Soubory, které v kartách nejsou, se ukážou jako „Další soubor“, nic se neztratí. */
export function leafletFolders(manifest: Record<string, string[]>): LeafletFolder[] {
  const dirs = new Set(FOLDERS.map((f) => f.dir ?? f.key));
  const keys = [...FOLDERS.map((f) => f.key), ...Object.keys(manifest).filter((k) => !LABELS[k] && !dirs.has(k) && !(k in LETAKY_ARCHIVE && !LETAKY_ARCHIVE[k].files))];
  return keys.map((key) => {
    const def = FOLDERS.find((f) => f.key === key);
    const dir = def?.dir ?? key;
    const have = new Set(manifest[dir] ?? []);
    const url = (file: string) => `/letaky/${dir}/${encodeURIComponent(file)}`;
    const items: Leaflet[] = [];
    const used: string[] = [];
    for (const spec of def?.files ?? []) {
      const links: LeafletLink[] = [];
      if (spec.a4 && have.has(spec.a4)) links.push({ label: "Plakát A4", href: url(spec.a4), download: spec.a4, kind: "print", printText: printSentence("A4", spec.orientation) });
      if (spec.a3 && have.has(spec.a3)) links.push({ label: "Plakát A3", href: url(spec.a3), download: spec.a3, kind: "print", printText: printSentence("A3", spec.orientation) });
      for (const e of spec.extra ?? []) if (have.has(e.file)) links.push({ label: e.label, href: url(e.file), download: e.file, kind: /\.pdf$/i.test(e.file) ? "print" : undefined });
      const preview = spec.preview && have.has(spec.preview) ? url(spec.preview) : undefined;
      if (preview) links.push({ label: "Náhled do mobilu", href: preview, kind: "preview" });
      if (links.length === 0) continue;
      used.push(...[spec.a4, spec.a3, spec.preview, ...(spec.extra ?? []).map((e) => e.file)].filter((f): f is string => !!f));
      items.push({ name: spec.name, group: spec.group, note: spec.note, preview, links });
    }
    items.push(...(def?.drive ?? []));
    const archived = LETAKY_ARCHIVE[dir]?.files ?? [];
    for (const file of manifest[dir] ?? []) {
      if (used.includes(file) || archived.includes(file)) continue;
      const isImg = /\.(jpe?g|png|webp)$/i.test(file);
      items.push({ name: file.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " "), preview: isImg ? url(file) : undefined, links: [{ label: isImg ? "Obrázek" : "Soubor", href: url(file), download: file }] });
    }
    return { key, label: def?.label ?? key, parent: def?.parent, intro: def?.intro, items, usedFiles: used };
  }).filter((f) => f.items.length > 0);
}

/** Starý odkaz z Misí (?tab=letaky&sub=letak-plakaty-kavarny) vede na Letáky → Kavárny. */
export function normalizeLoc(q: { sekce?: string; slozka?: string; tab?: string; sub?: string }): { sekce?: string; slozka?: string } {
  if (q.sekce) return { sekce: q.sekce, slozka: q.slozka };
  if (q.tab === "letaky") return { sekce: "letaky", slozka: q.sub === "letak-plakaty-kavarny" || q.sub === "letak-kavarny" ? "kavarny" : undefined };
  if (q.tab === "archiv") return { sekce: "archiv" };
  if (q.tab === "videa") return { sekce: "videa" };
  if (q.tab) return { sekce: "fotky" };
  return {};
}

