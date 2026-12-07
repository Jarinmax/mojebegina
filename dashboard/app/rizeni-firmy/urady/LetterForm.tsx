"use client";
// Nahrání / úprava úředního dopisu (Lucie 7. 12. 2026). Soubor jde přímo do
// privátního Blobu (jako Smlouvy), pak se zapíšou údaje.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { uploadPresigned } from "@vercel/blob/client";
import { LETTER_EXT, LETTER_FOLDERS, LETTER_MAX_BYTES, type LetterFolder, type OfficialLetter } from "@/lib/urady/shared";
import { saveLetterAction } from "./actions";

function mimeOf(file: File): string {
  if (file.type) return file.type;
  const n = file.name.toLowerCase();
  if (n.endsWith(".pdf")) return "application/pdf";
  if (n.endsWith(".heic")) return "image/heic";
  if (n.endsWith(".jpg") || n.endsWith(".jpeg")) return "image/jpeg";
  if (n.endsWith(".png")) return "image/png";
  return "";
}

const input = "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-base";
const label = "mb-1 block text-sm font-medium text-neutral-700";

export default function LetterForm({ letter, defaultFolder, onClose }: { letter: OfficialLetter | null; defaultFolder: LetterFolder; onClose: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const val = (k: string) => String(f.get(k) ?? "");
    setBusy(true);
    setError(null);
    try {
      let uploaded: { pathname: string; filename: string; mimeType: string } | null = null;
      if (file) {
        const mime = mimeOf(file);
        const ext = LETTER_EXT[mime];
        if (!ext) throw new Error("Nahrát jde jen PDF nebo fotku.");
        if (file.size > LETTER_MAX_BYTES) throw new Error("Soubor je větší než 20 MB.");
        const pathname = `urady/${crypto.randomUUID()}.${ext}`;
        try {
          await uploadPresigned(pathname, file, { access: "private", handleUploadUrl: "/api/urady/upload-token", contentType: mime });
        } catch {
          throw new Error("Nahrání souboru selhalo, zkuste to znovu.");
        }
        uploaded = { pathname, filename: file.name, mimeType: mime };
      }
      const r = await saveLetterAction({
        id: letter?.id ?? null,
        folder: val("folder"),
        title: val("title"),
        sender: val("sender"),
        deliveredOn: val("deliveredOn"),
        reference: val("reference"),
        vs: val("vs"),
        deadlineOn: val("deadlineOn"),
        deadlineNote: val("deadlineNote"),
        note: val("note"),
        file: uploaded,
      });
      if (!r.ok) throw new Error(r.error);
      onClose();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Uložení selhalo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mb-4 flex flex-col gap-3 rounded-xl bg-white p-3 ring-1 ring-emerald-300">
      <p className="text-base font-semibold text-begina-primary-900">{letter ? "Upravit dopis" : "Nový dopis"}</p>
      {!letter && (
        <div>
          <span className={label}>Soubor (PDF nebo fotka)</span>
          <input type="file" accept="application/pdf,image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block w-full text-sm" />
        </div>
      )}
      <label>
        <span className={label}>Složka</span>
        <select name="folder" defaultValue={letter?.folder ?? defaultFolder} className={input}>
          {LETTER_FOLDERS.map((f) => (
            <option key={f.key} value={f.key}>{f.label}</option>
          ))}
        </select>
      </label>
      <label>
        <span className={label}>Název *</span>
        <input name="title" required maxLength={200} defaultValue={letter?.title ?? ""} placeholder="např. Usnesení – zastavení řízení o splátkách" className={input} />
      </label>
      <label>
        <span className={label}>Od koho</span>
        <input name="sender" defaultValue={letter?.sender ?? ""} placeholder="např. ÚSSZ / PSSZ" className={input} />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label>
          <span className={label}>Doručeno</span>
          <input name="deliveredOn" type="date" defaultValue={letter?.deliveredOn ?? ""} className={input} />
        </label>
        <label>
          <span className={label}>VS</span>
          <input name="vs" inputMode="numeric" defaultValue={letter?.vs ?? ""} className={input} />
        </label>
      </div>
      <label>
        <span className={label}>Č. j. / spisová značka</span>
        <input name="reference" defaultValue={letter?.reference ?? ""} className={input} />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label>
          <span className={label}>Lhůta do</span>
          <input name="deadlineOn" type="date" defaultValue={letter?.deadlineOn ?? ""} className={input} />
        </label>
        <label>
          <span className={label}>Na co lhůta</span>
          <input name="deadlineNote" defaultValue={letter?.deadlineNote ?? ""} placeholder="např. odvolání 15 dnů" className={input} />
        </label>
      </div>
      <label>
        <span className={label}>Co z dopisu plyne</span>
        <textarea name="note" rows={3} maxLength={2000} defaultValue={letter?.note ?? ""} className={input} />
      </label>
      {error && <p className="text-sm text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button disabled={busy} className="h-12 flex-1 rounded-xl bg-emerald-700 text-base font-semibold text-white disabled:opacity-50">{busy ? "Ukládám…" : "Uložit"}</button>
        <button type="button" onClick={onClose} className="h-12 rounded-xl border border-neutral-300 px-4">Zrušit</button>
      </div>
    </form>
  );
}
