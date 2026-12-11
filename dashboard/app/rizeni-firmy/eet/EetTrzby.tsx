"use client";
// EET 2.0 (Lucie 11. 12. 2026): tlačítko „Ověřit spojení s EET“ a přehled odeslaných tržeb.
import { useState } from "react";
import type { EetTrzbaRow } from "@/lib/eet/send";

const kc = (hal: number) => `${(hal / 100).toLocaleString("cs-CZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Kč`;
const dt = (iso: string) => new Date(iso).toLocaleString("cs-CZ", { timeZone: "Europe/Prague", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });
const STATUS: Record<string, string> = { confirmed: "✅ zaevidováno", pending: "⏳ čeká na odeslání", error: "❌ odmítnuto" };

export default function EetTrzby({ rows, hasCert, verify }: { rows: EetTrzbaRow[]; hasCert: boolean; verify: () => Promise<{ ok: boolean; text: string }> }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <div className="mx-auto max-w-xl space-y-4 px-4 pb-10">
      {hasCert && (
        <div className="space-y-2">
          <button type="button" disabled={busy} onClick={async () => { setBusy(true); setMsg(await verify()); setBusy(false); }}
            className="h-14 w-full rounded-2xl border-2 border-black/20 text-lg font-semibold disabled:opacity-50 dark:border-white/30">
            {busy ? "Ověřuji…" : "🔌 Ověřit spojení s EET"}
          </button>
          <p className="text-sm opacity-70">Pošle do EET zkušební zprávu v ověřovacím režimu – nic se nezaeviduje.</p>
          {msg && <div className={`rounded-xl p-3 font-semibold ${msg.ok ? "bg-green-600/15" : "bg-red-600/15 text-red-700 dark:text-red-300"}`}>{msg.text}</div>}
        </div>
      )}
      <div className="rounded-2xl border border-black/10 p-4 dark:border-white/15">
        <div className="mb-2 font-semibold">Tržby odeslané do EET</div>
        {rows.length === 0 ? (
          <p className="text-sm opacity-70">Zatím žádné. Eviduje se od 1. 1. 2027 každý Prodej na místě zaplacený hotově, kartou nebo QR na místě.</p>
        ) : (
          <ul className="divide-y divide-black/10 dark:divide-white/10">
            {rows.map((r) => (
              <li key={r.id} className="py-2 text-sm">
                <div className="flex justify-between gap-2"><span>Faktura {r.poradCis} · {dt(r.datTrzby)}</span><b className="whitespace-nowrap">{kc(r.celkTrzbaHal)}</b></div>
                <div className="opacity-80">{STATUS[r.status] ?? r.status}{r.pok ? ` · kód ${r.pok.slice(0, 13)}…` : ""}</div>
                {r.status !== "confirmed" && r.lastError && <div className="text-amber-700 dark:text-amber-300">{r.lastError}</div>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
