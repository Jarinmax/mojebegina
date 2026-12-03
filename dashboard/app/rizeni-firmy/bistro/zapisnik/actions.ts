"use server";

import { revalidatePath } from "next/cache";
import { createNote, requireNotesAccess, setFlag, updateNote } from "@/lib/bistro/notes";

const PATH = "/rizeni-firmy/bistro/zapisnik";

export async function createNoteAction(input: { kind: string; title: string; body: string }): Promise<string | null> {
  const ctx = await requireNotesAccess();
  if (!ctx) return null;
  const id = await createNote(input, ctx.name ?? null);
  revalidatePath(PATH);
  return id;
}

export async function updateNoteAction(id: string, input: { kind: string; title: string; body: string }): Promise<boolean> {
  const ctx = await requireNotesAccess();
  if (!ctx) return false;
  const ok = await updateNote(id, input, ctx.name ?? null);
  revalidatePath(PATH);
  return ok;
}

export async function setNoteFlagAction(id: string, flag: "pinned" | "done" | "archived", on: boolean): Promise<boolean> {
  if (!(await requireNotesAccess())) return false;
  const ok = await setFlag(id, flag, on);
  revalidatePath(PATH);
  return ok;
}
