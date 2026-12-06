"use client";
// Nahrání nové smlouvy / úprava údajů (Lucie 5. 12. 2026). Soubor (PDF nebo
// fotka z telefonu) jde přímo do privátního Blobu, pak se zapíšou údaje.
// Ukončení = stav „Ukončená“ (smlouva přejde do Archivu), nic se nemaže.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { uploadPresigned } from "@vercel/blob/client";
import { CONTRACT_FOLDERS, STATUS_LABEL, type Contract, type ContractFolder } from "@/lib/smlouvy/shared";
import { saveContractAction } from "./actions";

const EXT: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
};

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

export default function ContractForm({ contract, defaultFolder, onClose }: { contract: Contract | null; defaultFolder: ContractFolder; onClose: () => void }) {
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
        const ext = EXT[mime];
        if (!ext) throw new Error("Nahrát jde jen PDF nebo fotku.");
        if (file.size > 20 * 1024 * 1024) throw new Error("Soubor je větší než 20 MB.");
        const pathname = `smlouvy/${crypto.randomUUID()}.${ext}`;
        try {
          await uploadPresigned(pathname, file, { access: "private", handleUploadUrl: "/api/smlouvy/upload-token", contentType: mime });
        } catch {
          throw new Error("Nahrání souboru selhalo, zkuste to znovu.");
        }
        uploaded = { pathname, filename: file.name, mimeType: mime };
      }
      const r = await saveContractAction({
        rowId: contract?.rowId ?? null,
        projectEntryId: contract?.rowId ? null : (contract?.projectEntryId ?? null),
        folder: val("folder"),
        title: val("title"),
        party: val("party"),
        status: val("status"),
        validFrom: val("validFrom"),
        validTo: val("validTo"),
        payment: val("payment"),
        noticePeriod: val("noticePeriod"),
        note: val("note"),
        item: val("item"),
        file: uploaded,
        externalUrl: !contract?.rowId && contract?.source === "project" ? contract.fileUrl : null,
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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40" onClick={onClose}>
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full sm:max-w-lg overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white p-4"
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 className="text-lg font-semibold text-begina-primary-900">{contract ? "Upravit smlouvu" : "Nahrát smlouvu"}</h2>
          <button type="button" onClick={onClose} className="-mr-1 -mt-1 h-10 w-10 shrink-0 rounded-full text-xl text-neutral-500" aria-label="Zavřít">
            ✕
          </button>
        </div>
        <div className="flex flex-col gap-3">
          <div>
            <span className={label}>Soubor (PDF nebo fotka)</span>
            <input type="file" accept="application/pdf,image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block w-full text-sm" />
            {contract?.fileUrl && !file && <p className="mt-1 text-xs text-neutral-500">Smlouva už soubor má – nový ho nahradí.</p>}
          </div>
          <label>
            <span className={label}>Název</span>
            <input name="title" required defaultValue={contract?.title ?? ""} className={input} placeholder="Např. Nájemní smlouva – bistro" />
          </label>
          <label>
            <span className={label}>Předmět (podle něj se smlouvy seskupí)</span>
            <input name="item" defaultValue={contract?.item ?? ""} className={input} placeholder="Např. Škoda Octavia, Konvektomat" />
          </label>
          <label>
            <span className={label}>S kým</span>
            <input name="party" defaultValue={contract?.party ?? ""} className={input} placeholder="Např. Ing. Jaroslav Jandl" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className={label}>Složka</span>
              <select name="folder" defaultValue={contract?.folder ?? defaultFolder} className={input}>
                {CONTRACT_FOLDERS.map((f) => (
                  <option key={f.slug} value={f.slug}>
                    {f.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className={label}>Stav</span>
              <select name="status" defaultValue={contract?.status ?? "signed"} className={input}>
                {(["draft", "signed", "ended"] as const).map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABEL[s]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className={label}>Platí od</span>
              <input type="date" name="validFrom" defaultValue={contract?.validFrom ?? ""} className={input} />
            </label>
            <label>
              <span className={label}>Platí do</span>
              <input type="date" name="validTo" defaultValue={contract?.validTo ?? ""} className={input} />
            </label>
          </div>
          <label>
            <span className={label}>Platba</span>
            <input name="payment" defaultValue={contract?.payment ?? ""} className={input} placeholder="Např. 4 800 Kč měsíčně" />
          </label>
          <label>
            <span className={label}>Výpovědní lhůta</span>
            <input name="noticePeriod" defaultValue={contract?.noticePeriod ?? ""} className={input} placeholder="Např. 3 měsíce" />
          </label>
          <label>
            <span className={label}>Poznámka</span>
            <textarea name="note" rows={2} defaultValue={contract?.note ?? ""} className={input} />
          </label>
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
          <button type="submit" disabled={busy} className="h-12 rounded-xl bg-begina-primary-900 text-base font-semibold text-white disabled:opacity-60">
            {busy ? "Ukládám…" : "Uložit"}
          </button>
        </div>
      </form>
    </div>
  );
}
