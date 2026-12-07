"use server";
// Úřady a dopisy (Lucie 7. 12. 2026) – uložení a archivace. Jen Jaroslav a Lucie.
import { revalidatePath } from "next/cache";
import { archiveLetter, saveLetter } from "@/lib/urady/letters";

export async function saveLetterAction(input: {
  id: string | null;
  folder: string;
  title: string;
  sender: string;
  deliveredOn: string;
  reference: string;
  vs: string;
  deadlineOn: string;
  deadlineNote: string;
  note: string;
  file: { pathname: string; filename: string; mimeType: string } | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const r = await saveLetter(input);
  if (r.ok) revalidatePath("/rizeni-firmy/urady");
  return r.ok ? { ok: true } : r;
}

export async function archiveLetterAction(f: FormData) {
  await archiveLetter(String(f.get("id") ?? ""));
  revalidatePath("/rizeni-firmy/urady");
}
