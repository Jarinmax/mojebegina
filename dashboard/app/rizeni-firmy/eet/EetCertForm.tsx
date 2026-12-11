"use client";
// EET 2.0 (Lucie 11. 12. 2026): Jarin sem nahraje pokladní certifikát z CA EET (.p12)
// a napíše číslo evidenční jednotky „Prodej na místě“. Heslo zadá jen on, neukládá se.
// Velká tlačítka pro iPhone i iPad.
import { useState } from "react";
import type { EetCertStatus } from "@/lib/eet/certServer";
import { saveEetCertAction } from "./actions";

const fmt = (iso: string) => new Date(iso).toLocaleDateString("cs-CZ", { timeZone: "Europe/Prague" });

export default function EetCertForm({ initial, save = saveEetCertAction }: { initial: EetCertStatus; save?: typeof saveEetCertAction }) {
  const [status, setStatus] = useState(initial);
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [idJednotky, setIdJednotky] = useState(initial?.idJednotky ?? "");
  const [eic, setEic] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function submit() {
    if (!file) return setError("Vyberte soubor certifikátu (.p12).");
    setBusy(true);
    setError(null);
    const f = new FormData();
    f.set("cert", file);
    f.set("password", password);
    f.set("idJednotky", idJednotky);
    f.set("eic", eic);
    const r = await save(f);
    setBusy(false);
    setPassword("");
    if (!r.ok) return setError(r.error);
    setStatus(r.status);
    setSaved(true);
    setFile(null);
  }

  return (
    <div className="mx-auto max-w-xl space-y-5 p-4">
      <h1 className="text-2xl font-bold">🧾 EET – pokladní certifikát</h1>
      <p className="text-base opacity-80">
        Díky certifikátu MojeBegina sama pošle do EET každou platbu z <b>Prodeje na místě</b> (hotově, kartou, QR).
        Certifikát se nikdy neposílá e-mailem ani WhatsAppem – nahrává se jen sem.
      </p>

      {status ? (
        <div className="rounded-2xl border border-green-600/40 bg-green-600/10 p-4 text-base">
          <div className="font-semibold">✅ Certifikát je nahraný</div>
          <div>Evidenční jednotka: <b>{status.idJednotky}</b></div>
          <div>DIČ (EIČ): {status.eic}</div>
          <div>Platí do: <b>{fmt(status.notAfter)}</b></div>
          <div className="opacity-70">Nahrál(a) {status.uploadedByName ?? "—"} {fmt(status.uploadedAt)}</div>
        </div>
      ) : (
        <div className="rounded-2xl border border-amber-500/50 bg-amber-500/10 p-4 text-base">
          ⚠️ Certifikát zatím není nahraný – tržby se do EET neposílají.
        </div>
      )}
      {saved && <div className="rounded-2xl bg-green-600/15 p-3 font-semibold">Uloženo. Heslo jsme nikam neukládali.</div>}

      <div className="space-y-4 rounded-2xl border border-black/10 p-4 dark:border-white/15">
        <div className="font-semibold">{status ? "Nahrát nový certifikát" : "Nahrát certifikát"}</div>
        <label className="block">
          <span className="mb-1 block text-sm opacity-80">1. Číslo evidenční jednotky „Prodej na místě“ (z DIS+)</span>
          <input inputMode="numeric" value={idJednotky} onChange={(e) => setIdJednotky(e.target.value.replace(/\D/g, ""))}
            className="h-14 w-full rounded-2xl border border-black/15 bg-transparent px-4 text-lg dark:border-white/20" placeholder="např. 201300" />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm opacity-80">2. Soubor certifikátu (.p12) stažený z CA EET</span>
          <input type="file" accept=".p12,.pfx,application/x-pkcs12" onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="block w-full rounded-2xl border border-black/15 p-3 text-base dark:border-white/20" />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm opacity-80">3. Heslo, které jste zadal při stahování certifikátu</span>
          <input type="password" autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)}
            className="h-14 w-full rounded-2xl border border-black/15 bg-transparent px-4 text-lg dark:border-white/20" />
        </label>
        <details className="text-sm opacity-80">
          <summary>DIČ se nenačetlo z certifikátu?</summary>
          <input value={eic} onChange={(e) => setEic(e.target.value)} placeholder="CZ…"
            className="mt-2 h-12 w-full rounded-xl border border-black/15 bg-transparent px-3 dark:border-white/20" />
        </details>
        {error && <div className="rounded-xl bg-red-600/15 p-3 font-semibold text-red-700 dark:text-red-300">{error}</div>}
        <button type="button" disabled={busy} onClick={submit}
          className="h-14 w-full rounded-2xl bg-black text-lg font-semibold text-white disabled:opacity-50 dark:bg-white dark:text-black">
          {busy ? "Ukládám…" : "Uložit certifikát"}
        </button>
      </div>
    </div>
  );
}
