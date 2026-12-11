"use client";
// Prodej na místě (Lucie 7. 12. 2026): Jarin na ochutnávce rovnou prodá beginy.
// Zadá IČO (ARES doplní firmu), vybere zboží a způsob platby:
//  • Zaplatil hotově → faktura „uhrazeno“, pošle se na e-mail zákazníka
//  • Zaplatí QR teď → faktura převodem, na displeji velký QR kód ke skenování
// Vše jedním palcem na telefonu; před vystavením rekapitulace.
import { useState } from "react";
import { SALE_GROUPS, type SaleProduct } from "@/lib/prodej/saleShared";

export type { SaleProduct };
export type SaleCompany = { ico: string; name: string; address: string; known: boolean; email: string | null };
export type SalePayment = "cash" | "card" | "qr";
export type SaleResult = {
  invoiceNumber: string;
  totalKc: number;
  paid: boolean;
  qrDataUrl: string | null;
  pdfUrl: string;
  emailedTo: string | null;
  stock?: { recorded: boolean; withoutBatch: Array<{ name: string; quantity: number }> };
  eet?: { status: "confirmed"; pok: string } | { status: "pending" | "skipped"; reason: string } | null;
};

const kc = (n: number) => `${n.toLocaleString("cs-CZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Kč`;
const big = "h-14 w-full rounded-2xl text-lg font-semibold";

export default function SaleForm({
  products,
  lookup,
  issue,
  initial,
}: {
  products: SaleProduct[];
  lookup: (ico: string) => Promise<{ ok: true; company: SaleCompany } | { ok: false; error: string }>;
  issue: (input: { ico: string; email: string; items: { sku: string; qty: number }[]; payment: SalePayment; cardPhoto: File | null }) => Promise<{ ok: true; result: SaleResult } | { ok: false; error: string }>;
  initial?: { company?: SaleCompany; qty?: Record<string, number>; payment?: SalePayment; result?: SaleResult; step?: "form" | "confirm" | "done" };
}) {
  const [ico, setIco] = useState(initial?.company?.ico ?? "");
  const [company, setCompany] = useState<SaleCompany | null>(initial?.company ?? null);
  const [email, setEmail] = useState(initial?.company?.email ?? "");
  const [qty, setQty] = useState<Record<string, number>>(initial?.qty ?? {});
  const [payment, setPayment] = useState<SalePayment | null>(initial?.payment ?? null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [step, setStep] = useState<"form" | "confirm" | "done">(initial?.step ?? "form");
  const [result, setResult] = useState<SaleResult | null>(initial?.result ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lines = products.filter((p) => (qty[p.sku] ?? 0) > 0).map((p) => ({ ...p, qty: qty[p.sku], total: p.unitPriceKc * qty[p.sku] }));
  const total = lines.reduce((s, l) => s + l.total, 0);
  const ready = company && lines.length > 0 && payment;

  async function findCompany() {
    setError(null);
    setBusy(true);
    const r = await lookup(ico.replace(/\s/g, ""));
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setCompany(r.company);
    if (r.company.email && !email) setEmail(r.company.email);
  }

  async function doIssue() {
    if (!company || !payment) return;
    setBusy(true);
    setError(null);
    const r = await issue({ ico: company.ico, email: email.trim(), items: lines.map((l) => ({ sku: l.sku, qty: l.qty })), payment, cardPhoto: photo });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setResult(r.result);
    setStep("done");
  }

  if (step === "done" && result) {
    return (
      <div className="mx-auto max-w-md px-4 py-4 text-center">
        <p className="text-3xl">{result.paid ? "✅" : "📱"}</p>
        <h1 className="mt-1 text-xl font-bold text-begina-primary-900">Faktura {result.invoiceNumber}</h1>
        <p className="mt-1 text-2xl font-bold">{kc(result.totalKc)}</p>
        {result.paid ? (
          <p className="mt-2 text-base text-emerald-800">Zaplaceno na místě – faktura je označená „uhrazeno“.</p>
        ) : (
          <>
            <p className="mt-2 text-base font-medium">Ať zákazník naskenuje QR v bankovní aplikaci:</p>
            {result.qrDataUrl && <img src={result.qrDataUrl} alt="QR platba" className="mx-auto mt-3 w-72 max-w-full rounded-xl bg-white p-3 ring-1 ring-neutral-200" />}
            <p className="mt-2 text-sm text-neutral-600">Platbu ve Fio spáruje automat sám.</p>
          </>
        )}
        <p className="mt-3 text-sm text-neutral-700">{result.emailedTo ? `📧 Faktura odešla na ${result.emailedTo} (kopie info@).` : "📧 E-mail nebyl zadaný – faktura je v MojeBegina, pošleme ji dodatečně."}</p>
        {/* EET 2.0 (Lucie 11. 12. 2026) */}
        {result.eet?.status === "confirmed" && <p className="mt-2 text-sm text-neutral-700">🧾 EET: tržba zaevidována (kód {result.eet.pok.slice(0, 13)}…).</p>}
        {result.eet?.status === "pending" && <p className="mt-2 text-sm text-amber-700">🧾 EET: {result.eet.reason}.</p>}
        {result.stock && !result.stock.recorded && (
          <p className="mt-2 rounded-lg bg-amber-50 p-2 text-sm text-amber-900">⚠️ Faktura je v pořádku, ale sklad se neodepsal – dáme vědět a dopíšeme.</p>
        )}
        {result.stock?.recorded && (
          <p className="mt-2 text-sm text-neutral-600">
            📦 Odepsáno ze skladu.
            {result.stock.withoutBatch.length > 0 && ` Bez šarže: ${result.stock.withoutBatch.map((m) => `${m.name} ${m.quantity} ks`).join(", ")}.`}
          </p>
        )}
        <a href={result.pdfUrl} target="_blank" rel="noopener" className="mt-4 inline-flex h-12 items-center rounded-xl border border-neutral-300 px-5 text-base">📄 Otevřít fakturu</a>
        <button type="button" onClick={() => location.reload()} className={`${big} mt-3 bg-begina-primary-900 text-white`}>+ Další prodej</button>
      </div>
    );
  }

  if (step === "confirm" && company && payment) {
    return (
      <div className="mx-auto max-w-md px-4 py-4">
        <h1 className="text-xl font-bold text-begina-primary-900">Zkontrolujte a vystavte</h1>
        <div className="mt-3 rounded-2xl bg-white p-4 ring-1 ring-neutral-200">
          <p className="font-semibold">{company.name}</p>
          <p className="text-sm text-neutral-600">IČO {company.ico} · {company.address}</p>
          <ul className="mt-3 divide-y divide-neutral-100 text-base">
            {lines.map((l) => (
              <li key={l.sku} className="flex justify-between gap-2 py-1.5">
                <span>{l.qty}× {l.name}</span>
                <span className="whitespace-nowrap">{kc(l.total)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 flex justify-between border-t pt-2 text-lg font-bold"><span>Celkem</span><span>{kc(total)}</span></p>
          <p className="mt-2 text-sm">{payment === "cash" ? "💵 Zaplaceno hotově – faktura „uhrazeno“" : payment === "card" ? "💳 Zaplaceno kartou (SumUp) – faktura „uhrazeno“" : "📱 Zaplatí QR kódem teď (převodem)"}</p>
          <p className="text-sm text-neutral-600">{email ? `📧 Poslat na ${email}` : "📧 Bez e-mailu"}</p>
        </div>
        {error && <p className="mt-3 rounded-lg bg-red-50 p-2 text-sm text-red-800">{error}</p>}
        <button type="button" disabled={busy} onClick={doIssue} className={`${big} mt-4 bg-emerald-700 text-white disabled:opacity-50`}>{busy ? "Vystavuji…" : `Vystavit fakturu ${kc(total)}`}</button>
        <button type="button" onClick={() => setStep("form")} className="mt-2 h-12 w-full rounded-xl border border-neutral-300 text-base">← Zpět</button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-4 py-4">
      <h1 className="text-xl font-bold text-begina-primary-900">🧾 Prodej na místě</h1>

      <section className="mt-3 rounded-2xl bg-white p-4 ring-1 ring-neutral-200">
        <p className="text-sm font-semibold text-neutral-700">1. Odběratel</p>
        <div className="mt-2 flex gap-2">
          <input value={ico} onChange={(e) => { setIco(e.target.value); setCompany(null); }} inputMode="numeric" placeholder="IČO" className="h-12 min-w-0 flex-1 rounded-xl border border-neutral-300 px-3 text-lg tracking-wider" />
          <button type="button" onClick={findCompany} disabled={busy || ico.replace(/\s/g, "").length !== 8} className="h-12 rounded-xl bg-begina-primary-900 px-4 font-semibold text-white disabled:opacity-40">Najít</button>
        </div>
        {company && (
          <p className="mt-2 rounded-lg bg-emerald-50 p-2 text-sm text-emerald-900">
            <strong>{company.name}</strong><br />{company.address}{company.known ? "" : " · nový zákazník – kartu založím"}
          </p>
        )}
        <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" inputMode="email" placeholder="E-mail na fakturu (nepovinné)" className="mt-2 h-12 w-full rounded-xl border border-neutral-300 px-3 text-base" />
        <label className="mt-2 flex h-12 items-center justify-center gap-2 rounded-xl border border-dashed border-neutral-300 text-sm text-neutral-700">
          📷 {photo ? `Vizitka: ${photo.name}` : "Vyfotit vizitku (nepovinné)"}
          <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
        </label>
      </section>

      <section className="mt-3 rounded-2xl bg-white p-4 ring-1 ring-neutral-200">
        <p className="text-sm font-semibold text-neutral-700">2. Zboží</p>
        {SALE_GROUPS.map((g) => {
          const list = products.filter((p) => p.group === g.key);
          if (!list.length) return null;
          const picked = list.reduce((n, p) => n + (qty[p.sku] ?? 0), 0);
          return (
            <details key={g.key} open={picked > 0 || g.key === "polevky"} className="mt-2 rounded-xl bg-neutral-50 px-3 py-1">
              <summary className="cursor-pointer py-2 text-base font-semibold">{g.label}{picked ? ` · ${picked} ks` : ""}</summary>
              <ul className="divide-y divide-neutral-200">
                {list.map((p) => {
                  const n = qty[p.sku] ?? 0;
                  return (
                    <li key={p.sku} className="flex items-center gap-2 py-2">
                      <span className="min-w-0 flex-1 text-[15px] leading-tight">{p.name}<span className="block text-xs text-neutral-500">{kc(p.unitPriceKc)}</span></span>
                      <button type="button" onClick={() => setQty((q) => ({ ...q, [p.sku]: Math.max(0, n - 1) }))} className="h-11 w-11 rounded-full border border-neutral-300 bg-white text-xl">−</button>
                      <span className={`w-6 text-center text-lg ${n ? "font-bold" : "text-neutral-400"}`}>{n}</span>
                      <button type="button" onClick={() => setQty((q) => ({ ...q, [p.sku]: n + 1 }))} className="h-11 w-11 rounded-full bg-begina-primary-900 text-xl text-white">+</button>
                    </li>
                  );
                })}
              </ul>
            </details>
          );
        })}
        <p className="mt-2 flex justify-between border-t pt-2 text-lg font-bold"><span>Celkem</span><span>{kc(total)}</span></p>
      </section>

      <section className="mt-3 rounded-2xl bg-white p-4 ring-1 ring-neutral-200">
        <p className="text-sm font-semibold text-neutral-700">3. Platba</p>
        <div className="mt-2 grid grid-cols-3 gap-2">
          <button type="button" onClick={() => setPayment("cash")} className={`min-h-16 rounded-xl px-2 text-base font-semibold ring-2 ${payment === "cash" ? "bg-emerald-700 text-white ring-emerald-700" : "bg-white ring-neutral-200"}`}>💵 Hotově</button>
          <button type="button" onClick={() => setPayment("card")} className={`min-h-16 rounded-xl px-2 text-base font-semibold ring-2 ${payment === "card" ? "bg-emerald-700 text-white ring-emerald-700" : "bg-white ring-neutral-200"}`}>💳 Kartou SumUp</button>
          <button type="button" onClick={() => setPayment("qr")} className={`min-h-16 rounded-xl px-2 text-base font-semibold ring-2 ${payment === "qr" ? "bg-emerald-700 text-white ring-emerald-700" : "bg-white ring-neutral-200"}`}>📱 QR teď</button>
        </div>
      </section>

      {error && <p className="mt-3 rounded-lg bg-red-50 p-2 text-sm text-red-800">{error}</p>}
      <button type="button" disabled={!ready} onClick={() => setStep("confirm")} className={`${big} mt-4 bg-emerald-700 text-white disabled:opacity-40`}>Pokračovat →</button>
    </div>
  );
}
