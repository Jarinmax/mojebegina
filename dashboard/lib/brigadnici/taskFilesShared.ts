// Soubory k úkolu brigádníka — sdílené (klient i server).
export const PART_BYTES = 48 * 1024 * 1024; // velké video se nahraje po 48MB částech
export const TASK_FILE_MAX_BYTES = 4 * 1024 * 1024 * 1024; // 4 GB na soubor
export const PART_RE = /^karta-soubory\/([0-9a-f-]{36})\/([0-9a-f-]{36})\/part-(\d{4})$/i;
export const partPath = (taskId: string, fileId: string, i: number) => `karta-soubory/${taskId}/${fileId}/part-${String(i).padStart(4, "0")}`;
export const partCount = (bytes: number) => Math.max(1, Math.ceil(bytes / PART_BYTES));

/** Povolené soubory: videa, fotky, PDF, ZIP. */
export function allowedTaskFile(mime: string, name: string): boolean {
  const m = mime.toLowerCase();
  if (m.startsWith("video/") || m.startsWith("image/")) return true;
  if (["application/pdf", "application/zip", "application/x-zip-compressed"].includes(m)) return true;
  return /\.(mov|mp4|m4v|hevc|heic|jpe?g|png|pdf|zip)$/i.test(name);
}

export function bigSize(bytes: number): string {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2).replace(".", ",")} GB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1).replace(".", ",")} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} kB`;
}
