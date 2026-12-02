"use client";
// Jarin 2. 12. 2026: „Máte ještě někoho s kavárnou nebo bistrem…?“ — nový lead zdarma.
import { useState, useTransition } from "react";
import { createReferralAction } from "./referralActions";

const TYPES = [
  ["kavarna", "Kavárna"],
  ["bistro", "Bistro"],
  ["restaurace", "Restaurace"],
  ["hotel", "Hotel"],
  ["jine", "Jiné"],
] as const;

export default function ReferralPanel({ leadId }: { leadId: string }) {
  const empty = { contactName: "", contactPhone: "", companyName: "", city: "", venueType: "kavarna" };
  const [open, setOpen] = useState(false);
  const [f, setF] = useState(empty);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; id?: string } | null>(null);
  const [pending, start] = useTransition();
  const input = "rounded-lg border border-neutral-200 px-3 py-2 text-sm text-begina-primary-900";

  return (
    <div className="rounded-xl border border-violet-200 bg-violet-50 p-4">
      <p className="text-sm font-semibold text-violet-900">🤝 Zeptej se na doporučení</p>
      <p className="mt-1 text-sm text-violet-900">
        „Neznáte ještě někoho, kdo má kavárnu nebo bistro a hodily by se mu naše polévky a sirupy? Můžete mi na něj dát číslo — a můžu se na vás odkázat?“
      </p>
      {msg && (
        <p className={`mt-2 text-sm ${msg.ok ? "text-emerald-800" : "text-red-700"}`}>
          {msg.text}{" "}
          {msg.id && (
            <a href={`/rizeni-firmy/obchod/leady/${msg.id}`} className="underline underline-offset-2">
              otevřít nový lead
            </a>
          )}
        </p>
      )}
      {!open ? (
        <button type="button" onClick={() => { setOpen(true); setMsg(null); }} className="mt-2 rounded-lg border border-violet-400 bg-white px-3 py-2 text-sm font-medium text-violet-900">
          ＋ Zapsat doporučený kontakt
        </button>
      ) : (
        <div className="mt-2 flex flex-col gap-2">
          <input className={input} placeholder="Jméno" value={f.contactName} onChange={(e) => setF({ ...f, contactName: e.target.value })} />
          <input className={input} placeholder="Telefon *" inputMode="tel" value={f.contactPhone} onChange={(e) => setF({ ...f, contactPhone: e.target.value })} />
          <input className={input} placeholder="Podnik (název kavárny/bistra)" value={f.companyName} onChange={(e) => setF({ ...f, companyName: e.target.value })} />
          <div className="flex gap-2">
            <input className={`${input} min-w-0 flex-1`} placeholder="Město" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} />
            <select className={input} value={f.venueType} onChange={(e) => setF({ ...f, venueType: e.target.value })}>
              {TYPES.map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={pending || !f.contactPhone.trim()}
              onClick={() =>
                start(async () => {
                  const res = await createReferralAction(leadId, f);
                  if (res.ok) {
                    setMsg({ ok: true, text: "✅ Nový lead uložen, zavolat další pracovní den 9:30.", id: res.id });
                    setF(empty);
                    setOpen(false);
                  } else setMsg({ ok: false, text: res.error });
                })
              }
              className="flex-1 rounded-xl bg-violet-800 px-4 py-3 text-base font-semibold text-white disabled:opacity-50"
            >
              {pending ? "Ukládám…" : "Uložit nový lead"}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="rounded-xl border border-neutral-300 px-4 py-3 text-sm">Zrušit</button>
          </div>
        </div>
      )}
    </div>
  );
}
