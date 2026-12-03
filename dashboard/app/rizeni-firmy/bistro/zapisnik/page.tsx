import Link from "next/link";
import { notFound } from "next/navigation";
import { listNotes, notesTablesExist, requireNotesAccess } from "@/lib/bistro/notes";
import NotesBoard from "./NotesBoard";

// Zápisník bistra (Jarin 2. 12. 2026) — jen Jaroslav a Lucie.
export const dynamic = "force-dynamic";
export const metadata = { title: "Zápisník bistra — MojeBegina" };

export default async function ZapisnikPage({ searchParams }: { searchParams: Promise<{ archiv?: string }> }) {
  const ctx = await requireNotesAccess();
  if (!ctx) notFound();
  if (!(await notesTablesExist())) return <p className="text-sm text-neutral-600">Zápisník se připravuje – zkus to za chvíli.</p>;
  const archived = (await searchParams).archiv === "1";
  const notes = await listNotes(archived);
  return (
    <div className="max-w-3xl">
      <Link href="/rizeni-firmy" className="text-sm text-neutral-600">← Řízení firmy</Link>
      <h1 className="mb-1 mt-2 text-2xl font-bold">📒 Zápisník bistra</h1>
      <p className="mb-4 text-sm text-neutral-600">Myšlenky, důležité údaje, úkoly, kontakty, hlasové poznámky, fotky a dokumenty k Zahradnímu Bistru Begina. Vidíš jen ty a Lucie.</p>
      <NotesBoard
        archived={archived}
        notes={notes.map((n) => ({
          id: n.id, kind: n.kind, title: n.title, body: n.body, pinned: n.pinned, done: n.doneAt !== null,
          author: n.authorName, created: n.createdAt.toISOString(), updated: n.updatedAt?.toISOString() ?? null, updatedBy: n.updatedByName,
          files: n.files,
        }))}
      />
    </div>
  );
}
