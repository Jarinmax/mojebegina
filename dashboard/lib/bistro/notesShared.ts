// Zápisník bistra — sdílené (bez serveru): druhy záznamů a souborů.
export const NOTE_KINDS = [
  { key: "myslenka", label: "Myšlenka", icon: "💡", color: "#d48a00" },
  { key: "udaj", label: "Důležitý údaj", icon: "📌", color: "#d7263d" },
  { key: "ukol", label: "Úkol", icon: "✅", color: "#1f6feb" },
  { key: "kontakt", label: "Kontakt", icon: "📇", color: "#0f766e" },
  { key: "soubor", label: "Soubor / nahrávka", icon: "📎", color: "#8b3fd1" },
] as const;
export type NoteKind = (typeof NOTE_KINDS)[number]["key"];
export const isNoteKind = (k: string): k is NoteKind => NOTE_KINDS.some((x) => x.key === k);
export const noteKind = (k: string) => NOTE_KINDS.find((x) => x.key === k) ?? NOTE_KINDS[0];

export const NOTE_FILE_MAX_BYTES = 4 * 1024 * 1024; // limit těla požadavku na Vercelu je ~4,5 MB

/** Povolené soubory: fotky, nahrávky, PDF a běžné dokumenty. */
export function noteFileKind(mime: string): "foto" | "zvuk" | "dokument" | null {
  const m = mime.toLowerCase().split(";")[0].trim();
  if (/^image\/(jpeg|png|webp|heic|heif)$/.test(m)) return "foto";
  if (/^audio\/(mp4|m4a|x-m4a|aac|mpeg|mp3|webm|ogg|wav|x-wav)$/.test(m)) return "zvuk";
  if (["application/pdf", "text/plain", "text/csv", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/msword", "application/vnd.ms-excel"].includes(m)) return "dokument";
  return null;
}

export function fileSize(bytes: number): string {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} kB` : `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
}

/** Hledání bez diakritiky a velikosti písmen. */
export const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
