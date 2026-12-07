// Úřady a dopisy (Lucie 7. 12. 2026) – čistá logika bez DB: složky, lhůty,
// cesty souborů. Vidí jen Jaroslav a Lucie (isInvoiceIssuer).

export const LETTER_FOLDERS = [
  { key: "socialka", label: "Sociálka (ČSSZ/PSSZ)", icon: "🏛️" },
  { key: "zdravotni", label: "Zdravotní pojišťovna (VoZP)", icon: "🩺" },
  { key: "financni", label: "Finanční úřad", icon: "💰" },
  { key: "insolvence", label: "Insolvence a soud", icon: "⚖️" },
  { key: "ostatni", label: "Ostatní úřady", icon: "📁" },
] as const;
export type LetterFolder = (typeof LETTER_FOLDERS)[number]["key"];
export const isLetterFolder = (v: string): v is LetterFolder => LETTER_FOLDERS.some((f) => f.key === v);
export const folderLabel = (k: string) => LETTER_FOLDERS.find((f) => f.key === k)?.label ?? k;

export type OfficialLetter = {
  id: string;
  folder: LetterFolder;
  title: string;
  sender: string | null;
  deliveredOn: string | null;
  reference: string | null; // č. j. / spisová značka
  vs: string | null;
  deadlineOn: string | null;
  deadlineNote: string | null; // např. „odvolání 15 dnů – nepodává se“
  note: string | null; // co z dopisu plyne
  fileUrl: string | null;
  archived: boolean;
};

/** Dní do lhůty (záporné = po lhůtě). */
export function daysTo(dateIso: string | null, todayIso: string): number | null {
  if (!dateIso) return null;
  return Math.round((Date.parse(dateIso) - Date.parse(todayIso)) / 86_400_000);
}

/** Stav lhůty pro barvu: hoří ≤ 7 dní, prošlá, v pořádku. */
export function deadlineState(dateIso: string | null, todayIso: string): "none" | "past" | "soon" | "ok" {
  const d = daysTo(dateIso, todayIso);
  if (d === null) return "none";
  if (d < 0) return "past";
  return d <= 7 ? "soon" : "ok";
}

export const czDate = (iso: string | null) => (iso ? iso.slice(0, 10).split("-").reverse().map(Number).join(". ") : "");

/** Ve složce nejdřív dopisy s nejbližší běžící lhůtou, pak podle data doručení (nejnovější nahoře). */
export function sortLetters<T extends Pick<OfficialLetter, "deadlineOn" | "deliveredOn">>(rows: T[], todayIso: string): T[] {
  const open = (r: T) => (r.deadlineOn && r.deadlineOn >= todayIso ? r.deadlineOn : null);
  return [...rows].sort((a, b) => {
    const oa = open(a), ob = open(b);
    if (oa && ob) return oa.localeCompare(ob);
    if (oa) return -1;
    if (ob) return 1;
    return (b.deliveredOn ?? "").localeCompare(a.deliveredOn ?? "");
  });
}

export const LETTER_MIME = ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"] as const;
export const LETTER_MAX_BYTES = 20 * 1024 * 1024;
export const LETTER_PATH = /^urady\/[0-9a-f-]{36}\.(pdf|jpg|png|webp|heic|heif)$/;
export const LETTER_EXT: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "image/heif": "heif" };

/** Kontrola vstupu z formuláře / asistenta. */
export function validateLetter(raw: Record<string, unknown>): { ok: true; value: Omit<OfficialLetter, "id" | "fileUrl" | "archived"> } | { ok: false; error: string } {
  const s = (k: string, max = 300) => {
    const v = typeof raw[k] === "string" ? (raw[k] as string).trim() : "";
    return v ? v.slice(0, max) : null;
  };
  const date = (k: string) => {
    const v = s(k, 10);
    return v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : null;
  };
  const folder = s("folder", 20) ?? "";
  if (!isLetterFolder(folder)) return { ok: false, error: "Vyberte složku." };
  const title = s("title", 200);
  if (!title) return { ok: false, error: "Vyplňte název dopisu." };
  if (s("deliveredOn") && !date("deliveredOn")) return { ok: false, error: "Datum doručení musí být RRRR-MM-DD." };
  if (s("deadlineOn") && !date("deadlineOn")) return { ok: false, error: "Lhůta musí být datum RRRR-MM-DD." };
  return {
    ok: true,
    value: {
      folder,
      title,
      sender: s("sender", 200),
      deliveredOn: date("deliveredOn"),
      reference: s("reference", 300),
      vs: s("vs", 30),
      deadlineOn: date("deadlineOn"),
      deadlineNote: s("deadlineNote", 300),
      note: s("note", 2000),
    },
  };
}
