"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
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

  const box = `flex w-full items-center gap-3 rounded-xl p-4 text-left text-base ring-1 transition active:scale-[0.99] ${
    done ? "bg-emerald-50 ring-emerald-200" : "bg-white ring-stone-300"
  }`;
  const check = (
    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-lg ${done ? "border-emerald-500 bg-emerald-500 text-white" : "border-stone-300"}`}>
      {done ? "✓" : ""}
    </span>
  );
  const text = (
    <span className="flex-1">
      <span className={done ? "text-stone-500 line-through" : "font-medium"}>{task.title}</span>
      {task.photoRequired && !done && <span className="mt-1 block text-sm text-amber-700">📷 Vyfoť, až to bude hotové</span>}
      {done && <span className="mt-1 block text-sm text-emerald-700">Hotovo v {task.doneAt}</span>}
    </span>
  );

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
      <form action={(f) => start(() => toggleTaskAction(f))}>
        <input type="hidden" name="token" value={token} />
        <input type="hidden" name="taskId" value={task.id} />
        <button type="submit" className={box} disabled={pending}>
          {check}
          {text}
        </button>
      </form>
    </li>
  );
}
