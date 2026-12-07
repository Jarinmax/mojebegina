"use client";
// Úřady a dopisy (Lucie 7. 12. 2026): složky Sociálka, VoZP, FÚ, Insolvence
// a soud, Ostatní. U dopisu od koho, doručeno, č. j., VS, lhůta a co z něj
// plyne. Nic se nemaže – vyřízené jde do Archivu.
import { useState } from "react";
import { LETTER_FOLDERS, czDate, daysTo, deadlineState, sortLetters, type LetterFolder, type OfficialLetter } from "@/lib/urady/shared";
import LetterForm from "./LetterForm";

function Deadline({ d, today }: { d: OfficialLetter; today: string }) {
  if (!d.deadlineOn && !d.deadlineNote) return null;
  const st = deadlineState(d.deadlineOn, today);
  const left = daysTo(d.deadlineOn, today);
  const cls = st === "soon" ? "bg-red-50 text-red-800 ring-red-200" : st === "past" ? "bg-neutral-100 text-neutral-600 ring-neutral-200" : "bg-amber-50 text-amber-900 ring-amber-200";
  return (
    <p className={`mt-2 rounded-lg px-2.5 py-1.5 text-sm ring-1 ${cls}`}>
      ⏰ Lhůta{d.deadlineOn ? ` do ${czDate(d.deadlineOn)}` : ""}
      {left !== null && (left < 0 ? " – uplynula" : left === 0 ? " – dnes!" : ` – zbývá ${left} ${left === 1 ? "den" : left <= 4 ? "dny" : "dní"}`)}
      {d.deadlineNote ? ` · ${d.deadlineNote}` : ""}
    </p>
  );
}

function Letter({ d, today, onEdit, archiveAction }: { d: OfficialLetter; today: string; onEdit: () => void; archiveAction?: (f: FormData) => Promise<void> }) {
  const meta = [d.sender, d.deliveredOn ? `doručeno ${czDate(d.deliveredOn)}` : null].filter(Boolean).join(" · ");
  return (
    <li className="rounded-xl border border-neutral-200 bg-white p-3">
      <p className="text-base font-semibold text-begina-primary-900">{d.title}</p>
      {meta && <p className="mt-0.5 text-sm text-neutral-600">{meta}</p>}
      {(d.reference || d.vs) && (
        <p className="mt-1 text-sm text-neutral-700">
          {d.reference && <span className="block">č. j. / sp. zn.: {d.reference}</span>}
          {d.vs && <span className="block">VS: <strong>{d.vs}</strong></span>}
        </p>
      )}
      <Deadline d={d} today={today} />
      {d.note && <p className="mt-2 text-sm text-neutral-800">📝 {d.note}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {d.fileUrl && (
          <a href={d.fileUrl} target="_blank" rel="noopener" className="inline-flex h-11 items-center rounded-lg bg-begina-primary-900 px-4 text-sm font-medium text-white">
            📄 Otevřít dopis
          </a>
        )}
        <button type="button" onClick={onEdit} className="h-11 rounded-lg border border-neutral-300 px-4 text-sm font-medium">
          Upravit
        </button>
        {!d.archived && archiveAction && (
          <form action={archiveAction}>
            <input type="hidden" name="id" value={d.id} />
            <button className="h-11 rounded-lg border border-neutral-300 px-4 text-sm text-neutral-600">🗄️ Vyřízeno – do archivu</button>
          </form>
        )}
      </div>
    </li>
  );
}

export default function LettersView({ letters, today, initialFolder = "socialka", archiveAction }: { letters: OfficialLetter[]; today: string; initialFolder?: LetterFolder; archiveAction?: (f: FormData) => Promise<void> }) {
  const [folder, setFolder] = useState<LetterFolder>(initialFolder);
  const [editing, setEditing] = useState<OfficialLetter | "new" | null>(null);
  const active = letters.filter((l) => !l.archived);
  const archived = letters.filter((l) => l.archived && l.folder === folder);
  const inFolder = sortLetters(active.filter((l) => l.folder === folder), today);
  const urgent = sortLetters(active.filter((l) => deadlineState(l.deadlineOn, today) === "soon"), today);

  return (
    <div className="max-w-3xl">
      <h1 className="mt-1 text-lg font-medium text-begina-primary-900">Úřady a dopisy</h1>
      <p className="mb-3 text-sm text-neutral-600">Úřední dopisy a rozhodnutí. Vidí jen Jarin a Lucie. PDF můžete poslat i do chatu, uložím je sem.</p>

      {urgent.length > 0 && (
        <div className="mb-3 rounded-xl bg-red-50 p-3 ring-1 ring-red-200">
          <p className="text-sm font-semibold text-red-800">⏰ Lhůty do 7 dní</p>
          <ul className="mt-1 text-sm text-red-900">
            {urgent.map((l) => (
              <li key={l.id}>
                {czDate(l.deadlineOn)} – {l.title}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {LETTER_FOLDERS.map((f) => {
          const n = active.filter((l) => l.folder === f.key).length;
          const on = f.key === folder;
          return (
            <button
              key={f.key}
              type="button"
              onClick={() => setFolder(f.key)}
              className={`min-h-14 rounded-xl px-3 py-2 text-left text-sm font-medium ring-1 ${on ? "bg-begina-primary-900 text-white ring-begina-primary-900" : "bg-white text-begina-primary-900 ring-neutral-200"}`}
            >
              {f.icon} {f.label}
              <span className={`block text-xs ${on ? "text-white/80" : "text-neutral-500"}`}>{n} {n === 1 ? "dopis" : n >= 2 && n <= 4 ? "dopisy" : "dopisů"}</span>
            </button>
          );
        })}
      </div>

      <button type="button" onClick={() => setEditing("new")} className="mb-3 h-12 w-full rounded-xl bg-emerald-700 text-base font-semibold text-white">
        + Nahrát dopis
      </button>

      {editing && <LetterForm letter={editing === "new" ? null : editing} defaultFolder={folder} onClose={() => setEditing(null)} />}

      {inFolder.length === 0 ? (
        <p className="rounded-xl border border-dashed border-neutral-300 bg-white px-3 py-6 text-center text-sm text-neutral-500">V této složce zatím nic není.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {inFolder.map((d) => (
            <Letter key={d.id} d={d} today={today} onEdit={() => setEditing(d)} archiveAction={archiveAction} />
          ))}
        </ul>
      )}

      {archived.length > 0 && (
        <details className="mt-5">
          <summary className="cursor-pointer text-sm font-medium text-neutral-600">🗄️ Archiv – vyřízené ({archived.length})</summary>
          <ul className="mt-2 flex flex-col gap-3">
            {archived.map((d) => (
              <Letter key={d.id} d={d} today={today} onEdit={() => setEditing(d)} />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
