"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { compressPhoto } from "@/lib/brigadnici/client/compressPhoto";
import { toggleTaskAction } from "../actions";

type Task = { id: string; title: string; photoRequired: boolean; doneAt: string | null; hasPhoto: boolean };

export default function TaskList({ token, tasks }: { token: string; tasks: Task[] }) {
  return (
    <ul className="space-y-3">
      {tasks.map((t) => (
        <TaskRow key={t.id} token={token} task={t} />
      ))}
    </ul>
  );
}

function TaskRow({ token, task }: { token: string; task: Task }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const done = !!task.doneAt;

  async function upload(file: File) {
    setBusy(true);
    setError(null);
    try {
      const blob = await compressPhoto(file);
      const form = new FormData();
      form.set("token", token);
      form.set("taskId", task.id);
      form.set("photo", blob, "foto.jpg");
      const res = await fetch("/api/karta/foto", { method: "POST", body: form });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(body.error ?? "Fotku se nepodařilo nahrát.");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Fotku se nepodařilo nahrát.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  const box = `flex w-full items-center gap-3 rounded-xl p-4 text-left text-base border transition active:scale-[0.99] ${
    done ? "bg-emerald-50 border-emerald-200" : "bg-white border-stone-300"
  }`;
  const check = (
    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-lg ${done ? "border-emerald-500 bg-emerald-500 text-white" : "border-stone-300"}`}>
      {done ? "✓" : ""}
    </span>
  );
  const text = (
    <span className="flex-1">
      <TaskText title={task.title} done={done} />
      {task.photoRequired && !done && <span className="mt-1 block text-sm text-amber-700">📷 Vyfoť, až to bude hotové</span>}
      {!task.photoRequired && !done && <span className="mt-2 block text-sm font-medium text-emerald-700">👆 Hotovo? Podrž prst na úkolu, až se zazelená</span>}
      {done && <span className="mt-1 block text-sm text-emerald-700">Hotovo v {task.doneAt}</span>}
    </span>
  );

  if (task.title.startsWith("📝 Nový recept:")) {
    return (
      <li className={`flex items-center gap-3 rounded-xl border p-4 ${done ? "border-emerald-200 bg-emerald-50" : "border-violet-300 bg-violet-50"}`}>
        {check}
        <span className="flex-1">
          <span className={done ? "text-stone-500 line-through" : "font-semibold"}>{task.title}</span>
          <span className="mt-1 block text-sm text-violet-800">{done ? `Hotovo v ${task.doneAt}` : "👇 Zapisuj suroviny a postup níž v kartě receptu, na konci výsledek."}</span>
        </span>
      </li>
    );
  }

  if (task.photoRequired) {
    return (
      <li>
        <input ref={input} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        <button type="button" className={box} disabled={busy} onClick={() => input.current?.click()}>
          {check}
          {text}
          <span className="shrink-0 rounded-lg bg-amber-100 px-3 py-2 text-sm font-semibold text-amber-900">{busy ? "Nahrávám…" : done ? "Nová fotka" : "📷 Vyfotit"}</span>
        </button>
        {task.hasPhoto && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/karta/foto/${task.id}?t=${token}`} alt="Fotka k úkolu" className="mt-2 max-h-48 rounded-xl object-cover" />
        )}
        {error && <p className="mt-1 text-sm text-red-700">{error}</p>}
      </li>
    );
  }

  return (
    <li>
      <HoldButton
        className={box}
        disabled={pending}
        label={done ? "Podrž pro vrácení" : "Podrž prst, až to bude hotové"}
        onConfirm={() => {
          const f = new FormData();
          f.set("token", token);
          f.set("taskId", task.id);
          start(() => toggleTaskAction(f));
        }}
      >
        {check}
        {text}
      </HoldButton>
    </li>
  );
}

/** První řádek = název úkolu, další řádky = podrobnosti (pro koho, co, adresa). */
function TaskText({ title, done }: { title: string; done: boolean }) {
  const [head, ...rest] = title.split("\n");
  const detail = rest.join("\n").trim();
  return (
    <>
      <span className={done ? "text-stone-500 line-through" : "font-semibold"}>{head}</span>
      {detail && <span className={`mt-1 block whitespace-pre-line text-sm ${done ? "text-stone-400" : "text-stone-700"}`}>{detail}</span>}
    </>
  );
}

const HOLD_MS = 1500;

/** Odškrtnutí podržením prstu (Jarin 30. 11.): úkol se označí až po 1,5 s držení,
 *  aby si brigádník byl jistý, že ho má opravdu hotový. Puštění dřív = nic. */
function HoldButton({ className, disabled, label, onConfirm, children }: { className: string; disabled: boolean; label: string; onConfirm: () => void; children: React.ReactNode }) {
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const confirmRef = useRef(onConfirm);
  useEffect(() => {
    confirmRef.current = onConfirm;
  });

  useEffect(() => {
    if (!holding) return;
    const startAt = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const p = Math.min(1, (now - startAt) / HOLD_MS);
      setProgress(p);
      if (p >= 1) {
        if (navigator.vibrate) navigator.vibrate(40);
        confirmRef.current();
        setHolding(false);
        return;
      }
      frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(frame);
      setProgress(0);
    };
  }, [holding]);

  const begin = (e: React.PointerEvent) => {
    if (disabled) return;
    if (typeof e.pointerId === "number") e.currentTarget.setPointerCapture?.(e.pointerId);
    setHolding(true);
  };
  const stop = () => setHolding(false);

  return (
    <button
      type="button"
      disabled={disabled}
      className={`${className} relative select-none overflow-hidden [-webkit-touch-callout:none] [-webkit-tap-highlight-color:transparent] [touch-action:manipulation]`}
      onPointerDown={begin}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      // globální „stisk“ (zmenšení + ztmavení) by držení rušil — tady ukazuje průběh zelený pruh
      style={{ transform: "none", filter: "none", boxShadow: "none" }}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => (e.key === " " || e.key === "Enter") && !e.repeat && begin(e as unknown as React.PointerEvent)}
      onKeyUp={stop}
      aria-label={label}
    >
      <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 bg-emerald-200/70" style={{ width: `${progress * 100}%` }} />
      <span className="relative flex w-full items-center gap-3">{children}</span>
      {progress === 0 && !disabled && <span className="sr-only">{label}</span>}
    </button>
  );
}
