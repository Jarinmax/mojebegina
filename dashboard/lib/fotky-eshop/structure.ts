// Fotky na e-shop (11. 11. 2026) — finální produktové fotky, kategorie a skupiny.
// Soubory leží v public/fotky-eshop/<kategorie>/<skupina>/<produkt>.jpg|png.
// Seznam souborů generuje scripts/fotky-eshop/build-manifest.mjs do manifest.ts.
import { ETIKETY_NAMES } from "@/lib/etikety/structure";

export type FotkyGroup = { slug: string; label: string };
export type FotkyCategory = { slug: string; label: string; groups: FotkyGroup[] };

const HLAVNI: FotkyGroup = { slug: "hlavni", label: "Hlavní fotka" };
const BEGINA: FotkyGroup = { slug: "begina-3l", label: "S beginou 3 l" };

export const FOTKY_CATEGORIES: FotkyCategory[] = [
  {
    slug: "logo",
    label: "Logo a sociální sítě",
    groups: [
      { slug: "logo", label: "Logo Begina (originál 5906 × 5906 px)" },
      { slug: "profilovka", label: "Profilovka Facebook / Instagram" },
      { slug: "facebook-uvodni", label: "Úvodní fotka Facebooku" },
      { slug: "povedene", label: "Povedené fotky pro sociální sítě" },
      { slug: "reels", label: "Schválené Reels a videa (s hudbou na IG/FB, bez hudby na web)" },
      { slug: "reels/zdroje", label: "Podklady k videím" },
      { slug: "vzor-beginy", label: "Skutečná begina – vzor obalu a kohoutku (pro AI obrázky)" },
    ],
  },
  {
    slug: "uvodni-fotka",
    label: "Úvodní fotka",
    groups: [
      { slug: "aktualni", label: "Aktuální úvodní fotka webu" },
      { slug: "atmosfera", label: "Atmosférické fotky (nová úvodní stránka)" },
      { slug: "od-kavaren", label: "Fotky od kaváren (se souhlasem k použití na webu)" },
      { slug: "tisk", label: "Předchozí úvodní fotka – pro tisk (5400 × 4200 px)" },
    ],
  },
  { slug: "o-nas", label: "O nás", groups: [{ slug: "fotka", label: "Fotka Jarina a Lucie (stránka O nás)" }] },
  { slug: "ikonky", label: "Ikonky", groups: [{ slug: "kategorie", label: "Ikonky kategorií na úvodní stránce" }] },
  {
    slug: "polevky",
    label: "Polévky",
    groups: [
      HLAVNI,
      BEGINA,
      { slug: "utulna", label: "Atmosférická fotka (3. fotka)" },
      { slug: "nalevani", label: "Nalévání z beginy v kavárně" },
      { slug: "ochutnavka", label: "Ochutnávka polévek 3 × 450 ml" },
      { slug: "s-sebou", label: "Polévka s sebou" },
      { slug: "vzory", label: "Vzory pro AI fotky" },
    ],
  },
  {
    slug: "sirupy",
    label: "Sirupy",
    groups: [
      HLAVNI,
      BEGINA,
      { slug: "sacek-650ml", label: "Se stříbrným sáčkem 650 ml" },
      { slug: "set", label: "Ochutnávkový set sirupů" },
    ],
  },
  { slug: "ovocne-napoje", label: "Ovocné nápoje", groups: [HLAVNI, BEGINA] },
  {
    slug: "alkoholicke-koktejly",
    label: "Alkoholické koktejly",
    groups: [HLAVNI, BEGINA, { slug: "sacek-500ml", label: "S průhledným sáčkem 500 ml" }],
  },
  { slug: "caje", label: "Čaje", groups: [HLAVNI, BEGINA] },
];

/** Klíč pro manifest: "sirupy/hlavni". */
export function fotkyFolderKeys(): string[] {
  return FOTKY_CATEGORIES.flatMap((c) => c.groups.map((g) => `${c.slug}/${g.slug}`));
}

function groupLabel(key: string): string {
  const [cat, ...rest] = key.split("/");
  const slug = rest.join("/");
  const c = FOTKY_CATEGORIES.find((x) => x.slug === cat);
  const g = c?.groups.find((x) => x.slug === slug);
  return g ? `${c!.label} – ${g.label}` : key;
}

// Stránka „Fotky, videa a letáky“ (Lucie 5. 12. 2026): přeskupeno podle toho, k čemu
// fotky slouží. Nic se nemaže – staré produktové fotky (web už má novější na krémovém
// pozadí, ty se berou rovnou z e-shopu) a starší verze videí jsou v Archivu.
export type MediaGroup = { key: string; label: string; files?: string[]; exclude?: string[] };
export type MediaSection = { slug: string; label: string; icon: string; intro?: string; groups: MediaGroup[] };

/** Starší verze, které nahradily novější (zůstávají v Archivu). */
export const ARCHIVED_FILES: Record<string, string[]> = {
  "logo/reels": ["z-lednice-na-stul-v3-tmave-napisy.mp4"],
};

export const MEDIA_SECTIONS: MediaSection[] = [
  {
    slug: "znacka",
    label: "Logo a značka",
    icon: "🅱️",
    groups: [
      { key: "logo/logo", label: "Logo Begina – samostatné B, s nápisem a sloganem, originál – používat vždy přesně takhle" },
      { key: "logo/profilovka", label: "Profilovka Facebook / Instagram" },
      { key: "logo/facebook-uvodni", label: "Úvodní fotka Facebooku" },
      { key: "logo/vzor-beginy", label: "Skutečná begina – vzor obalu a kohoutku (pro AI obrázky)" },
    ],
  },
  {
    slug: "socialni-site",
    label: "Sociální sítě",
    icon: "📱",
    groups: [{ key: "logo/povedene", label: "Povedené fotky pro příspěvky a stories" }],
  },
  {
    slug: "videa",
    label: "Videa a Reels",
    icon: "🎬",
    intro: "S hudbou na Instagram a Facebook, bez hudby na web.",
    groups: [{ key: "logo/reels", label: "Schválená videa", exclude: ARCHIVED_FILES["logo/reels"] }],
  },
  {
    slug: "web",
    label: "Úvodní stránka a O nás",
    icon: "🏠",
    groups: [
      { key: "uvodni-fotka/aktualni", label: "Aktuální úvodní fotka webu" },
      { key: "uvodni-fotka/atmosfera", label: "Atmosférické fotky" },
      { key: "uvodni-fotka/od-kavaren", label: "Fotky od kaváren (se souhlasem)" },
      { key: "o-nas/fotka", label: "Jarin a Lucie (stránka O nás)" },
      { key: "ikonky/kategorie", label: "Ikonky kategorií" },
    ],
  },
];

/** Archiv: všechny složky, které nejsou v sekcích výše, a starší verze souborů. */
export function archiveGroups(): MediaGroup[] {
  const used = new Set(MEDIA_SECTIONS.flatMap((s) => s.groups.map((g) => g.key)));
  const folders: MediaGroup[] = fotkyFolderKeys()
    .filter((key) => !used.has(key))
    .map((key) => ({ key, label: groupLabel(key) }));
  const files: MediaGroup[] = Object.entries(ARCHIVED_FILES).map(([key, list]) => ({ key, label: `${groupLabel(key)} – starší verze`, files: list }));
  return [...files, ...folders];
}

/** Druh fotky produktu na webu podle názvu souboru. */
export function webPhotoKind(url: string, sortOrder: number): string {
  if (/-begina-/.test(url)) return "S beginou 3 l";
  if (/-doypack-/.test(url)) return "Sáček 500 ml";
  if (/-sacek-/.test(url)) return "Sáček 650 ml";
  if (/-nalevani-/.test(url)) return "Nalévání";
  if (/7-druhu/.test(url)) return "Všechny druhy";
  return sortOrder === 0 ? "Hlavní" : "Další";
}

/** Letáky a plakáty: složka v public/letaky → název. */
export const LETAKY_LABELS: Record<string, string> = { "fenster-cafe": "Fenster Café", hospody: "Pro hospody – Poctivá polévka bez vaření", kavarny: "Plakáty pro kavárny – první dva (Dýňová, Zázvorový čaj)", "plakaty-kavarny": "Plakáty pro kavárny – všechny polévky a sirupy" };

const EXTRA_NAMES: Record<string, string> = {
  "uvodni-fotka": "Úvodní fotka",
  "uvodni-fotka-tisk": "Úvodní fotka – pro tisk",
  "jarin-a-lucie": "Jarin a Lucie (na webu, čtverec)",
  "jarin-a-lucie-original": "Jarin a Lucie (originál)",
  "ochutnavkovy-set-sirupu": "Ochutnávkový set sirupů",
  "ochutnavka-polevek-3x450": "Ochutnávka polévek 3 × 450 ml",
  "logo-begina": "Logo Begina (originál 5906 × 5906 px)",
  "logo-begina-napis-slogan": "Logo s nápisem BEGINA.CZ a sloganem (jako na e-shopu)",
  "logo-begina-znacka": "Samostatné B (jako na e-shopu)",
  "profilovka-facebook-instagram": "Profilovka (FB / IG)",
  "facebook-uvodni-fotka": "Úvodní fotka Facebooku",
  "ikona-polevky": "Čerstvé polévky",
  "ikona-sirupy": "Bylinkové sirupy",
  "ikona-caje": "Čaje",
  "ikona-ovocne-napoje": "Ovocné nápoje",
  "ikona-koktejly": "Alkoholické koktejly",
  "ikona-zmrzliny": "Zmrzliny",
};

/** Hezký název produktu podle názvu souboru (bez přípony). */
export function fotkyDisplayName(file: string): string {
  const key = file.replace(/\.[a-z0-9]+$/i, "").toLowerCase();
  if (key === "rajcatova-polevka") return "Tomatová polévka";
  if (EXTRA_NAMES[key]) return EXTRA_NAMES[key];
  if (ETIKETY_NAMES[key]) return ETIKETY_NAMES[key];
  return key.replace(/[-_]+/g, " ").replace(/^./, (c) => c.toUpperCase());
}

/** Plakáty pro kavárny (Lucie 6. 12. 2026): název produktu podle souboru, pořadí = nejprodávanější první. */
export const PLAKATY_KAVARNY: { base: string; name: string; group: "Polévky" | "Sirupy" }[] = [
  { base: "polevka-dynova", name: "Dýňová polévka", group: "Polévky" },
  { base: "polevka-kulajda", name: "Kulajda", group: "Polévky" },
  { base: "polevka-tomatova", name: "Tomatová polévka", group: "Polévky" },
  { base: "polevka-gulasova-z-hlivy", name: "Gulášová polévka z hlívy ústřičné", group: "Polévky" },
  { base: "polevka-rajcatova-s-repou", name: "Rajčatová polévka s červenou řepou", group: "Polévky" },
  { base: "polevka-spenatova", name: "Špenátová polévka", group: "Polévky" },
  { base: "sirup-lipovy", name: "Lipový sirup (Lipový čaj)", group: "Sirupy" },
  { base: "sirup-zazvorovy", name: "Zázvorový sirup (Zázvorový čaj)", group: "Sirupy" },
  { base: "sirup-saman", name: "Bylinkový sirup Šaman", group: "Sirupy" },
  { base: "sirup-ibiskovy", name: "Ibiškový sirup (Ibiškový čaj)", group: "Sirupy" },
  { base: "sirup-sipkovy", name: "Šípkový sirup (Šípkový čaj)", group: "Sirupy" },
  { base: "sirup-hermankovy", name: "Heřmánkový sirup (Heřmánkový čaj)", group: "Sirupy" },
  { base: "sirup-medunkovy", name: "Meduňkový sirup s levandulí", group: "Sirupy" },
];
