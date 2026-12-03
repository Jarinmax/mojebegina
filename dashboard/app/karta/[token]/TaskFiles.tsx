"use client";

// Soubory k úkolu (Jarin 3. 12. 2026): brigádník nahraje do úkolu videa a fotky
// v plném rozlišení. Velký soubor jde po částech přímo do úložiště, s průběhem.
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { uploadPresigned } from "@vercel/blob/client";
import { allowedTaskFile, bigSize, PART_BYTES, partCount, partPath, TASK_FILE_MAX_BYTES } from "@/lib/brigadnici/taskFilesShared";

export type TaskFileView = { id: string; filename: string; bytes: number };

export default function TaskFiles({ token, taskId, files }: { token: string; taskId: string; files: TaskFileView[] }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<{ name: string; pct: number } | null>(null);
  const [msg, setMsg] = useState("");

  async function uploadOne(file: File) {
    const mime = file.type || "application/octet-stream";
    if (!allowedTaskFile(mime, file.name)) throw new Error(`${file.name}: tenhle typ souboru neumím uložit.`);
    if (file.size > TASK_FILE_MAX_BYTES) throw new Error(`${file.name}: je větší než 4 GB.`);
    const fileId = crypto.randomUUID();
    const parts = partCount(file.size);
    let sent = 0;
    for (let i = 1; i <= parts; i++) {
      const chunk = file.slice((i - 1) * PART_BYTES, Math.min(i * PART_BYTES, file.size));
      let attempt = 0;
      for (;;) {
        try {
          await uploadPresigned(partPath(taskId, fileId, i), chunk, {
            access: "private",
            handleUploadUrl: "/api/karta/soubor/upload-token",
            clientPayload: token,
            contentType: "application/octet-stream",
            onUploadProgress: (p) => setState({ name: file.name, pct: Math.min(99, Math.round(((sent + p.loaded) / file.size) * 100)) }),
          });
          break;
        } catch (e) {
          if (++attempt >= 3) throw new Error(`${file.name}: nahrání se přerušilo (${e instanceof Error ? e.message : "chyba sítě"}). Zkus to znovu na Wi-Fi.`);
        }
      }
      sent += chunk.size;
    }
    const res = await fetch("/api/karta/soubor", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token, taskId, fileId, filename: file.name, mimeType: mime, bytes: file.size }) });
    if (!res.ok) throw new Error(`${file.name}: ${((await res.json().catch(() => ({}))) as { error?: string }).error ?? "uložení selhalo"}`);
  }

  async function onPick(list: File[]) {
    setMsg("");
    const done: string[] = [];
    try {
      for (const f of list) {
        setState({ name: f.name, pct: 0 });
        await uploadOne(f);
        done.push(f.name);
      }
      setMsg(`Hotovo ✓ nahráno: ${done.length} ${done.length === 1 ? "soubor" : done.length < 5 ? "soubory" : "souborů"}`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Nahrání selhalo.");
    } finally {
      setState(null);
      router.refresh();
    }
  }

  return (
    <div className="photo">
      {files.length > 0 && (
        <div className="tfiles">
          {files.map((f) => (
            <a key={f.id} href={`/api/karta/soubor/${f.id}?t=${token}`} className="tfile">
              <span>🎬 {f.filename}</span>
              <small>{bigSize(f.bytes)} · ⬇️</small>
            </a>
          ))}
        </div>
      )}
      <input ref={input} type="file" multiple accept="video/*,image/*,application/pdf,application/zip,.mov,.mp4,.zip" hidden onChange={(e) => { const l = Array.from(e.target.files ?? []); e.target.value = ""; if (l.length) void onPick(l); }} />
      <button type="button" className="fbtn" disabled={!!state} onClick={() => input.current?.click()}>
        {state ? `Nahrávám ${state.pct} %…` : files.length ? "📎 Přidat další video / soubor" : "📎 Nahrát video / soubor"}
      </button>
      {state && (
        <div className="tprog" aria-live="polite">
          <i style={{ width: `${state.pct}%` }} />
          <span>{state.name}: {state.pct} % – nezavírej stránku</span>
        </div>
      )}
      {msg && <div className="hint" style={{ color: msg.startsWith("Hotovo") ? undefined : "var(--red)" }}>{msg}</div>}
    </div>
  );
}
