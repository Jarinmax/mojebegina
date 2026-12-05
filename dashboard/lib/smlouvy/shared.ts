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
  fileUrl: string | null;
  /** project = uložilo vlákno do Projektu, upload = nahráno ručně */
  source: "project" | "upload";
  /** id řádku v contracts (null = zatím jen v Projektu) */
  rowId: string | null;
  projectEntryId: string | null;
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

export function guessStatus(title: string): ContractStatus {
  return /návrh|navrh/i.test(title) ? "draft" : "signed";
}

export const FOLDER_SLUGS = CONTRACT_FOLDERS.map((f) => f.slug) as readonly string[];
export const CONTRACT_MIME = ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"] as const;
export const CONTRACT_MAX_BYTES = 20 * 1024 * 1024;
export const CONTRACT_PATH = /^smlouvy\/[0-9a-f-]{36}\.(pdf|jpg|png|webp|heic|heif)$/;
