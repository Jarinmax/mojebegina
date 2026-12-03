"use client";

// Zápisník bistra (Jarin 2. 12. 2026): rychlý zápis (text, diktování mikrofonem
// na klávesnici, hlasová nahrávka, fotky, dokumenty), připnutí, úkoly, hledání.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { compressPhoto } from "@/lib/brigadnici/client/compressPhoto";
import { fileSize, fold, NOTE_FILE_MAX_BYTES, NOTE_KINDS, noteFileKind, noteKind } from "@/lib/bistro/notesShared";
import { createNoteAction, setNoteFlagAction, updateNoteAction } from "./actions";

type NoteView = {
  id: string; kind: string; title: string | null; body: string | null; pinned: boolean; done: boolean;
  author: string | null; created: string; updated: string | null; updatedBy: string | null;
  files: { id: string; filename: string; mimeType: string; bytes: number }[];
};

const when = (iso: string) => new Date(iso).toLocaleString("cs-CZ", { day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Prague" });
const btn = "min-h-11 rounded-xl px-3 text-sm font-semibold";

/** Před nahráním: fotky zmenšit (iPhone fotí 3–8 MB), ostatní zkontrolovat. */
async function prepare(file: File): Promise<File | string> {
  const kind = noteFileKind(file.type);
  if (!kind) return `${file.name}: tenhle typ souboru neumím uložit.`;
  if (kind === "foto" && !/heic|heif/i.test(file.type)) {
    try {
      const blob = await compressPhoto(file);
      return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
    } catch {
      /* nahraj originál */
    }
  }
  return file.size > NOTE_FILE_MAX_BYTES ? `${file.name}: je moc velký (max. 4 MB).` : file;
}

async function uploadAll(noteId: string, files: File[]): Promise<string[]> {
  const errors: string[] = [];
  for (const f of files) {
    const p = await prepare(f);
    if (typeof p === "string") {
      errors.push(p);
      continue;
    }
    const form = new FormData();
    form.set("noteId", noteId);
    form.set("file", p, p.name);
    const res = await fetch("/api/bistro/zapisnik/soubor", { method: "POST", body: form }).catch(() => null);
    if (!res || !res.ok) errors.push(`${f.name}: ${((await res?.json().catch(() => null)) as { error?: string } | null)?.error ?? "nepodařilo se nahrát"}`);
  }
  return errors;
}

/** Hlasová poznámka přes mikrofon telefonu (iPhone Safari i Chrome). */
function useRecorder() {
  const [rec, setRec] = useState<MediaRecorder | null>(null);
  const [secs, setSecs] = useState(0);
  const chunks = useRef<Blob[]>([]);
  useEffect(() => {
    if (!rec) return;
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [rec]);
  async function start(): Promise<string | null> {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const type = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"].find((t) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(t));
      const r = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      chunks.current = [];
      r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      r.start(1000);
      setSecs(0);
      setRec(r);
      return null;
    } catch {
      return "Mikrofon nejde zapnout – povol ho prohlížeči.";
    }
  }
  function stop(): Promise<File | null> {
    return new Promise((resolve) => {
      if (!rec) return resolve(null);
      rec.onstop = () => {
        rec.stream.getTracks().forEach((t) => t.stop());
        const type = (rec.mimeType || "audio/mp4").split(";")[0];
        const ext = type.includes("webm") ? "webm" : "m4a";
        const stamp = new Date().toLocaleString("cs-CZ", { timeZone: "Europe/Prague" }).replace(/[^\d]+/g, "-");
        resolve(chunks.current.length ? new File(chunks.current, `nahravka-${stamp}.${ext}`, { type }) : null);
        setRec(null);
      };
      rec.stop();
    });
  }
  return { recording: !!rec, secs, start, stop };
}

export default function NotesBoard({ notes, archived }: { notes: NoteView[]; archived: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<string>("vse");
  const shown = notes.filter((n) => (filter === "vse" || n.kind === filter) && (!q.trim() || fold([n.title, n.body, n.author, ...n.files.map((f) => f.filename)].join(" ")).includes(fold(q.trim()))));

  return (
    <>
      {!archived && <Composer onSaved={() => router.refresh()} />}

      <div className="mb-3 mt-5 flex flex-wrap items-center gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔍 Hledat v zápisníku…" className="min-h-11 min-w-0 flex-1 rounded-xl border px-3 text-base" aria-label="Hledat" />
        <Link href={archived ? "/rizeni-firmy/bistro/zapisnik" : "/rizeni-firmy/bistro/zapisnik?archiv=1"} className={`${btn} flex items-center bg-neutral-100 text-neutral-800`}>
          {archived ? "← Zpět na zápisník" : "📦 Archiv"}
        </Link>
      </div>
      <div className="mb-4 flex flex-wrap gap-1.5">
        {[{ key: "vse", label: "Vše", icon: "" }, ...NOTE_KINDS].map((k) => {
          const c = k.key === "vse" ? notes.length : notes.filter((n) => n.kind === k.key).length;
          return (
            <button key={k.key} type="button" onClick={() => setFilter(k.key)} className={`rounded-full px-3 py-1.5 text-sm font-medium ${filter === k.key ? "bg-neutral-900 text-white" : "bg-white text-neutral-700 ring-1 ring-neutral-200"}`}>
              {k.icon} {k.label} <span className="opacity-60">{c}</span>
            </button>
          );
        })}
      </div>

      {archived && <p className="mb-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Archiv: zápisky, které jste odložili. Nic se nemaže – kdykoli je vrátíš zpět.</p>}
      <ul className="grid gap-3">
        {shown.map((n) => (
          <NoteCard key={n.id} n={n} archived={archived} onChange={() => router.refresh()} />
        ))}
        {shown.length === 0 && <li className="rounded-2xl border-2 border-dashed border-neutral-200 p-6 text-center text-neutral-500">{notes.length ? "Nic neodpovídá hledání." : archived ? "Archiv je prázdný." : "Zatím tu nic není. Napiš první myšlenku nahoře."}</li>}
      </ul>
    </>
  );
}

function KindPicker({ value, onChange }: { value: string; onChange: (k: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {NOTE_KINDS.map((k) => (
        <button key={k.key} type="button" onClick={() => onChange(k.key)} className="rounded-full px-3 py-1.5 text-sm font-semibold" style={value === k.key ? { background: k.color, color: "#fff" } : { background: "#fff", color: "#3f3f46", boxShadow: "inset 0 0 0 1px #e5e5e5" }}>
          {k.icon} {k.label}
        </button>
      ))}
    </div>
  );
}

function Composer({ onSaved }: { onSaved: () => void }) {
  const [kind, setKind] = useState("myslenka");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const rec = useRecorder();

  async function save() {
    if (!title.trim() && !body.trim() && files.length === 0) {
      setMsg("Napiš něco, nahraj hlas nebo přidej soubor.");
      return;
    }
    setBusy(true);
    setMsg("");
    const id = await createNoteAction({ kind: files.length && !body.trim() && !title.trim() && kind === "myslenka" ? "soubor" : kind, title, body });
    if (!id) {
      setBusy(false);
      setMsg("Neuložilo se – zkus to znovu.");
      return;
    }
    const errors = files.length ? await uploadAll(id, files) : [];
    setBusy(false);
    setTitle("");
    setBody("");
    setFiles([]);
    setMsg(errors.length ? `Uloženo, ale: ${errors.join(" · ")}` : "Uloženo ✓");
    onSaved();
  }

  return (
    <section className="rounded-2xl bg-white p-3 ring-1 ring-neutral-200 sm:p-4">
      <KindPicker value={kind} onChange={setKind} />
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Nadpis (nepovinné)" maxLength={200} className="mt-3 min-h-11 w-full rounded-xl border px-3 text-base font-semibold" aria-label="Nadpis" />
      <textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Napiš nebo nadiktuj (🎤 na klávesnici)… např. Dodavatel zeleniny: pan Novák, 777 123 456, závoz út a pá" rows={4} className="mt-2 w-full rounded-xl border px-3 py-2 text-base" aria-label="Text" />

      {files.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {files.map((f, i) => (
            <li key={i} className="flex items-center gap-1 rounded-full bg-violet-50 px-3 py-1 text-sm text-violet-900">
              {noteFileKind(f.type) === "zvuk" ? "🎤" : noteFileKind(f.type) === "foto" ? "📷" : "📄"} {f.name}
              <button type="button" aria-label="Odebrat" onClick={() => setFiles(files.filter((_, j) => j !== i))} className="ml-1 font-bold">×</button>
            </li>
          ))}
        </ul>
      )}

      <input ref={input} type="file" multiple accept="image/*,audio/*,application/pdf,.doc,.docx,.xls,.xlsx,.txt,.csv" hidden onChange={(e) => { setFiles([...files, ...Array.from(e.target.files ?? [])]); e.target.value = ""; }} />
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        <button type="button" onClick={() => input.current?.click()} className={`${btn} bg-violet-50 text-violet-900 ring-1 ring-violet-200`}>📎 Fotka / soubor</button>
        <button
          type="button"
          onClick={async () => {
            if (rec.recording) {
              const f = await rec.stop();
              if (f) setFiles((x) => [...x, f]);
            } else {
              const err = await rec.start();
              if (err) setMsg(err);
            }
          }}
          className={`${btn} ${rec.recording ? "bg-red-600 text-white" : "bg-red-50 text-red-800 ring-1 ring-red-200"}`}
        >
          {rec.recording ? `⏹ Stop (${Math.floor(rec.secs / 60)}:${String(rec.secs % 60).padStart(2, "0")})` : "🎤 Nahrát hlas"}
        </button>
        <button type="button" disabled={busy || rec.recording} onClick={save} className={`${btn} col-span-2 bg-neutral-900 text-white sm:col-span-1`}>{busy ? "Ukládám…" : "💾 Uložit"}</button>
      </div>
      {msg && <p className="mt-2 text-sm font-medium text-neutral-700">{msg}</p>}
    </section>
  );
}

function NoteCard({ n, archived, onChange }: { n: NoteView; archived: boolean; onChange: () => void }) {
  const k = noteKind(n.kind);
  const [edit, setEdit] = useState(false);
  const [form, setForm] = useState({ kind: n.kind, title: n.title ?? "", body: n.body ?? "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const input = useRef<HTMLInputElement>(null);

  const flag = async (f: "pinned" | "done" | "archived", on: boolean) => {
    setBusy(true);
    await setNoteFlagAction(n.id, f, on);
    setBusy(false);
    onChange();
  };

  return (
    <li className={`rounded-2xl bg-white p-3 ring-1 sm:p-4 ${n.pinned ? "ring-2 ring-amber-400" : "ring-neutral-200"}`} style={{ borderLeft: `6px solid ${k.color}` }}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wide" style={{ color: k.color }}>
          {k.icon} {k.label}
          {n.pinned ? " · 📌 připnuto" : ""}
          {n.kind === "ukol" && n.done ? " · hotovo" : ""}
        </span>
      </div>

      {edit ? (
        <div className="mt-2 grid gap-2">
          <KindPicker value={form.kind} onChange={(kind) => setForm({ ...form, kind })} />
          <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Nadpis" className="min-h-11 rounded-xl border px-3 text-base font-semibold" />
          <textarea value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} rows={5} className="rounded-xl border px-3 py-2 text-base" />
          <div className="flex gap-2">
            <button type="button" disabled={busy} className={`${btn} bg-neutral-900 text-white`} onClick={async () => { setBusy(true); await updateNoteAction(n.id, form); setBusy(false); setEdit(false); onChange(); }}>Uložit</button>
            <button type="button" className={`${btn} bg-neutral-100`} onClick={() => setEdit(false)}>Zrušit</button>
          </div>
        </div>
      ) : (
        <>
          {n.title && <h3 className={`mt-1 text-lg font-bold leading-snug ${n.kind === "ukol" && n.done ? "line-through opacity-60" : ""}`}>{n.title}</h3>}
          {n.body && <p className={`mt-1 whitespace-pre-line break-words text-base text-neutral-800 ${n.kind === "ukol" && n.done ? "line-through opacity-60" : ""}`}>{n.body}</p>}
        </>
      )}

      {n.files.length > 0 && (
        <div className="mt-2 grid gap-2">
          <div className="flex flex-wrap gap-2">
            {n.files.filter((f) => noteFileKind(f.mimeType) === "foto").map((f) => (
              <a key={f.id} href={`/api/bistro/zapisnik/soubor/${f.id}`} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/bistro/zapisnik/soubor/${f.id}`} alt={f.filename} className="h-28 w-auto rounded-xl ring-1 ring-neutral-200" />
              </a>
            ))}
          </div>
          {n.files.filter((f) => noteFileKind(f.mimeType) === "zvuk").map((f) => (
            <div key={f.id} className="rounded-xl bg-red-50 p-2">
              <div className="mb-1 text-xs text-red-900">🎤 {f.filename} · {fileSize(f.bytes)}</div>
              <audio controls preload="none" src={`/api/bistro/zapisnik/soubor/${f.id}`} className="w-full" />
            </div>
          ))}
          {n.files.filter((f) => noteFileKind(f.mimeType) === "dokument").map((f) => (
            <a key={f.id} href={`/api/bistro/zapisnik/soubor/${f.id}`} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-xl bg-neutral-50 p-2 text-sm text-neutral-800 ring-1 ring-neutral-200">
              📄 <span className="min-w-0 flex-1 truncate">{f.filename}</span> <span className="text-neutral-500">{fileSize(f.bytes)}</span>
            </a>
          ))}
        </div>
      )}

      <p className="mt-2 text-xs text-neutral-500">
        {n.author ?? "—"} · {when(n.created)}
        {n.updated ? ` · upraveno ${n.updatedBy ? `(${n.updatedBy}) ` : ""}${when(n.updated)}` : ""}
      </p>
      {msg && <p className="mt-1 text-sm text-red-700">{msg}</p>}

      <input ref={input} type="file" multiple accept="image/*,audio/*,application/pdf,.doc,.docx,.xls,.xlsx,.txt,.csv" hidden onChange={async (e) => {
        const list = Array.from(e.target.files ?? []);
        e.target.value = "";
        if (!list.length) return;
        setBusy(true);
        const errors = await uploadAll(n.id, list);
        setBusy(false);
        setMsg(errors.join(" · "));
        onChange();
      }} />
      <div className="mt-2 flex flex-wrap gap-1.5">
        {n.kind === "ukol" && <button type="button" disabled={busy} onClick={() => flag("done", !n.done)} className={`${btn} ${n.done ? "bg-neutral-100" : "bg-blue-600 text-white"}`}>{n.done ? "↩︎ Nehotovo" : "✅ Hotovo"}</button>}
        <button type="button" disabled={busy} onClick={() => flag("pinned", !n.pinned)} className={`${btn} bg-amber-50 text-amber-900 ring-1 ring-amber-200`}>{n.pinned ? "Odepnout" : "📌 Připnout"}</button>
        {!edit && <button type="button" onClick={() => setEdit(true)} className={`${btn} bg-neutral-100 text-neutral-800`}>✏️ Upravit</button>}
        <button type="button" disabled={busy} onClick={() => input.current?.click()} className={`${btn} bg-violet-50 text-violet-900`}>{busy ? "…" : "📎 Přidat soubor"}</button>
        <button type="button" disabled={busy} onClick={() => flag("archived", !archived)} className={`${btn} bg-neutral-50 text-neutral-600`}>{archived ? "↩︎ Vrátit z archivu" : "📦 Do archivu"}</button>
      </div>
    </li>
  );
}

