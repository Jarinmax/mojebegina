// Smlouvy a dohody (Lucie 5. 12. 2026) – složky, typy a výpočty bez databáze.
export const CONTRACT_FOLDERS = [
  { slug: "najem", label: "Nájmy a podnájmy", icon: "🏠" },
  { slug: "spoluprace", label: "Spolupráce a provize", icon: "🤝" },
  { slug: "brigadnici", label: "Brigádníci a DPP", icon: "👷" },
  { slug: "dodavatele", label: "Dodavatelé a služby", icon: "🚚" },
  { slug: "fillette", label: "FILLETTE", icon: "🐝" },
  { slug: "ostatni", label: "Ostatní", icon: "📁" },
] as const;
export type ContractFolder = (typeof CONTRACT_FOLDERS)[number]["slug"];

export type ContractStatus = "draft" | "signed" | "ended";
export const STATUS_LABEL: Record<ContractStatus, string> = { draft: "Návrh", signed: "Podepsaná", ended: "Ukončená" };

export type Contract = {
  id: string;
  folder: ContractFolder;
  title: string;
  party: string | null;
  status: ContractStatus;
  /** RRRR-MM-DD */
  validFrom: string | null;
  validTo: string | null;
  payment: string | null;
  noticePeriod: string | null;
  note: string | null;
  /** Předmět smlouvy (Škoda Octavia, Konvektomat…), podle něj se karty seskupí. */
  item?: string | null;
  fileUrl: string | null;
  /** project = uložilo vlákno do Projektu, upload = nahráno ručně */
  source: "project" | "upload";
  /** id řádku v contracts (null = zatím jen v Projektu) */
  rowId: string | null;
  projectEntryId: string | null;
  /** Starší verze dokumentu z Projektu – zobrazí se jen v Archivu. */
  superseded?: boolean;
};

export function czDate(iso: string | null): string {
  return iso ? iso.split("-").reverse().map(Number).join(". ") : "";
}

/** Dní do konce platnosti (záporné = po konci); null, když konec není. */
export function daysToEnd(c: Pick<Contract, "validTo">, todayIso: string): number | null {
  if (!c.validTo) return null;
  return Math.round((Date.parse(c.validTo) - Date.parse(todayIso)) / 86_400_000);
}

/** Upozornit měsíc předem (Lucie 5. 12. 2026). */
export function endsSoon(c: Pick<Contract, "validTo" | "status">, todayIso: string): boolean {
  const d = daysToEnd(c, todayIso);
  return c.status !== "ended" && d !== null && d >= 0 && d <= 31;
}

/** Složka pro smlouvu z Projektu podle názvu (dá se pak změnit). */
export function guessFolder(title: string): ContractFolder {
  const t = title.toLowerCase();
  if (/fillette/.test(t)) return "fillette";
  if (/\bdpp\b|brigád|pracovní/.test(t)) return "brigadnici";
  if (/odměň|proviz|spoluprác|prodejce/.test(t)) return "spoluprace";
  if (/nájem|nájm|podnáj|sklad|bistro|jandl/.test(t)) return "najem";
  if (/storyous|coolbal|vodafone|dodavatel/.test(t)) return "dodavatele";
  return "ostatni";
}

// Lucie 5. 12. 2026: „FINÁLNÍ k podpisu“ ještě není podepsaná smlouva.
export function guessStatus(title: string): ContractStatus {
  const t = title.toLowerCase();
  if (/nepodepsan/.test(t)) return "draft";
  if (/podepsan|\bsken\b/.test(t)) return "signed";
  if (/návrh|navrh|finální|finalni|k podpisu|k tisku|verze|\bv\d+\b/.test(t)) return "draft";
  return "signed";
}

/** Bez diakritiky, malými písmeny. */
function plain(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

/**
 * Jedna karta za dokument (Lucie 5. 12. 2026: „chaos, nevyznám se“): vlákno ukládá do
 * Projektu každou verzi zvlášť. Verze stejného dokumentu mají stejný klíč – na kartě
 * zůstane nejnovější, starší jdou do Archivu (nic se nemaže).
 */
export function documentKey(title: string): string {
  const t = plain(title);
  if (/podnajem/.test(t)) {
    if (/marek/.test(t)) return "podnajem-marek";
    if (/jard|blahout/.test(t)) return "podnajem-jarda";
  }
  if (/dodatek c\. ?1/.test(t) && /bistro/.test(t)) return "jandl-dodatek-1-bistro";
  if (/sklad/.test(t) && /(najem|najm|navrhy smluv)/.test(t) && !/srovnani/.test(t)) return "jandl-najem-sklady";
  if (/najemni smlouva/.test(t) && /bistro/.test(t)) return "jandl-najem-bistro";
  if (/smlouva o spolupraci/.test(t) && /jard|blahout/.test(t)) return "spoluprace-jarda";
  // Nepodepsaný dodatek k dohodě o odměňování nahradila smlouva o spolupráci (5. 12. 2026).
  if (/dodatek/.test(t) && /dohod/.test(t) && /odmen/.test(t) && /jard|blahout/.test(t)) return "spoluprace-jarda";
  return t
    .replace(/\(.*?\)/g, " ")
    .replace(/\b(finalni|navrh|k podpisu|k tisku|opravena|upravena|citelna|verze|v\d+)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Označí starší verze téhož dokumentu (vstup od nejnovějšího). Vrací ids starších verzí. */
export function supersededIds(items: { id: string; title: string }[]): Set<string> {
  const seen = new Set<string>();
  const old = new Set<string>();
  for (const it of items) {
    const key = documentKey(it.title);
    if (seen.has(key)) old.add(it.id);
    else seen.add(key);
  }
  return old;
}

export const FOLDER_SLUGS = CONTRACT_FOLDERS.map((f) => f.slug) as readonly string[];
export const CONTRACT_MIME = ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"] as const;
export const CONTRACT_MAX_BYTES = 20 * 1024 * 1024;
export const CONTRACT_PATH = /^smlouvy\/[0-9a-f-]{36}\.(pdf|jpg|png|webp|heic|heif)$/;

/**
 * Seskupení karet podle předmětu (Lucie 6. 12. 2026: „rozděl to podle toho, co to je za přístroj“).
 * Ve skupině nejdřív smlouva, pak dodatky podle data. Bez předmětu = jedna skupina bez nadpisu.
 */
export function groupByItem<T extends Pick<Contract, "item" | "title" | "validFrom">>(items: T[]): { item: string | null; items: T[] }[] {
  const order: (string | null)[] = [];
  const map = new Map<string | null, T[]>();
  for (const c of items) {
    const key = c.item?.trim() || null;
    if (!map.has(key)) {
      map.set(key, []);
      order.push(key);
    }
    map.get(key)!.push(c);
  }
  const isAddendum = (t: string) => /dodatek/i.test(t);
  const sorted = order
    .filter((k) => k !== null)
    .sort((a, b) => a!.localeCompare(b!, "cs"))
    .map((k) => ({
      item: k,
      items: [...map.get(k)!].sort((a, b) => Number(isAddendum(a.title)) - Number(isAddendum(b.title)) || (a.validFrom ?? "").localeCompare(b.validFrom ?? "") || a.title.localeCompare(b.title, "cs")),
    }));
  return map.has(null) ? [...sorted, { item: null, items: map.get(null)! }] : sorted;
}
