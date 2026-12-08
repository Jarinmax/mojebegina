"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import ShopLink from "@/components/eshop/ShopLink";
import { replaceCart } from "@/components/eshop/useCart";
import { useEshopHref } from "@/components/eshop/EshopBase";
import type { RememberedDetails } from "@/lib/eshop/rememberedDetails";
import { logoutAction, saveDetailsAction } from "./actions";

export type OrderRow = {
  id: string;
  reference: string;
  date: string;
  total: string;
  status: { label: string; tone: "ok" | "wait" | "off" };
  summary: string;
  hasInvoice: boolean;
  eshop: boolean;
  reorder: { sku: string; quantity: number }[];
};

const toneClass = { ok: "bg-[#E6F2E6] text-[#256B2C]", wait: "bg-[#FFF3D6] text-[#8A5A00]", off: "bg-neutral-200 text-neutral-600" };
const smallButton = "inline-flex items-center justify-center h-10 px-3.5 rounded-lg border-2 border-[#A51C1C] text-[#A51C1C] bg-white text-sm font-semibold";
// Detail jako stejně velké tlačítko (šedé), aby řádek seděl i bez „Objednat znovu“ (Lucie 8. 12. 2026).
const detailButton = "inline-flex items-center justify-center h-10 px-3.5 rounded-lg border-2 border-neutral-300 text-neutral-700 bg-white text-sm font-semibold";

export function OrdersList({ orders }: { orders: OrderRow[] }) {
  const [all, setAll] = useState(false);
  const router = useRouter();
  const href = useEshopHref();
  const shown = all ? orders : orders.slice(0, 3);
  return (
    <div>
      <ul className="divide-y divide-[#E3D9C9]">
        {shown.map((o) => (
          <li key={o.id} className="py-3">
            <div className="flex justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium">{o.reference} · {o.date}</p>
                {o.summary && <p className="text-sm text-neutral-600">{o.summary}</p>}
              </div>
              <div className="text-right shrink-0">
                <p className="text-sm font-semibold whitespace-nowrap tabular-nums">{o.total}</p>
                <span className={`inline-block mt-0.5 rounded-full px-2 py-0.5 text-xs ${toneClass[o.status.tone]}`}>{o.status.label}</span>
              </div>
            </div>
            {(o.reorder.length > 0 || o.hasInvoice || o.eshop) && (
            <div className="flex flex-wrap gap-2 mt-2">
              {o.reorder.length > 0 && (
                <button
                  type="button"
                  className={smallButton}
                  onClick={() => {
                    replaceCart(o.reorder);
                    router.push(href("/kosik"));
                  }}
                >
                  Objednat znovu
                </button>
              )}
              {o.hasInvoice && (
                <a href={href(`/ucet/faktura/${o.id}`)} target="_blank" rel="noopener" className={smallButton}>Faktura PDF</a>
              )}
              {o.eshop && <ShopLink href={`/objednavka/${o.id}`} className={detailButton}>Detail</ShopLink>}
            </div>
            )}
          </li>
        ))}
      </ul>
      {orders.length > 3 && (
        <button type="button" onClick={() => setAll(!all)} className="mt-1 text-sm font-semibold underline text-[#A51C1C]">
          {all ? "Zobrazit méně" : `Všechny objednávky (${orders.length})`}
        </button>
      )}
    </div>
  );
}

const inputClass = "w-full h-11 rounded-lg border border-neutral-300 bg-white px-3 text-base";
const labelClass = "block text-xs text-neutral-600 mb-1";

function text(v: unknown): string {
  return typeof v === "string" ? v : "";
}

export function DetailsCard({ details, email }: { details: RememberedDetails; email: string }) {
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState<RememberedDetails>(details);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  const set = (key: keyof RememberedDetails, value: string | boolean) => setValues((prev) => ({ ...prev, [key]: value }));
  const company = values.companyPurchase === true;
  const sameDelivery = values.deliverySameAsBilling !== false;
  const billing = [text(values.billingStreet), [text(values.billingZip), text(values.billingCity)].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const delivery = sameDelivery ? "stejná jako fakturační" : [text(values.recipientName), text(values.street), [text(values.zip), text(values.city)].filter(Boolean).join(" ")].filter(Boolean).join(", ");

  const field = (key: keyof RememberedDetails, label: string, extra: { type?: string; inputMode?: "numeric" | "tel" } = {}) => (
    <div>
      <label className={labelClass} htmlFor={`acc-${key}`}>{label}</label>
      <input id={`acc-${key}`} type={extra.type ?? "text"} inputMode={extra.inputMode} value={text(values[key])} onChange={(e) => set(key, e.target.value)} className={inputClass} />
    </div>
  );

  if (!editing) {
    return (
      <section className="rounded-2xl border border-[#E3D9C9] bg-[#FAF6EF] p-4 sm:p-5">
        <h2 className="font-serif text-xl mb-2">Moje údaje</h2>
        <p className="text-sm leading-relaxed">
          {[text(values.name), text(values.phone)].filter(Boolean).join(" · ") || email}
          {company && <><br />Firma: {text(values.billingCompany)}{text(values.billingIco) ? ` · IČO ${text(values.billingIco)}` : ""}</>}
          {billing && <><br />Fakturace: {billing}</>}
          <br />Doručení: {delivery || "—"}
        </p>
        {saved && <p className="text-sm text-[#256B2C] mt-2">Uloženo.</p>}
        <div className="flex items-center gap-3 mt-3">
          <button type="button" className={smallButton} onClick={() => { setEditing(true); setSaved(false); }}>Upravit údaje</button>
          <span className="text-xs text-neutral-500">V pokladně se vyplní samy.</span>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-[#E3D9C9] bg-[#FAF6EF] p-4 sm:p-5">
      <h2 className="font-serif text-xl mb-3">Moje údaje</h2>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          start(async () => {
            const result = await saveDetailsAction(values);
            if (!result.ok) return setError(result.error);
            setEditing(false);
            setSaved(true);
          });
        }}
      >
        {field("name", "Jméno a příjmení")}
        {field("phone", "Telefon", { type: "tel", inputMode: "tel" })}
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={company} onChange={(e) => set("companyPurchase", e.target.checked)} className="accent-[#A51C1C] w-4 h-4" />
          Nakupuji na firmu (IČO)
        </label>
        {company && (
          <>
            {field("billingIco", "IČO", { inputMode: "numeric" })}
            {field("billingCompany", "Název firmy")}
            {field("billingDic", "DIČ (nepovinné)")}
          </>
        )}
        {field("billingStreet", company ? "Sídlo – ulice a číslo domu" : "Ulice a číslo domu")}
        <div className="grid grid-cols-[1fr_7rem] gap-3">
          {field("billingCity", "Město")}
          {field("billingZip", "PSČ", { inputMode: "numeric" })}
        </div>
        <label className="flex items-center gap-2 text-sm mt-1">
          <input type="checkbox" checked={sameDelivery} onChange={(e) => set("deliverySameAsBilling", e.target.checked)} className="accent-[#A51C1C] w-4 h-4" />
          Doručovat na fakturační adresu
        </label>
        {!sameDelivery && (
          <>
            {field("recipientName", "Příjemce")}
            {field("recipientCompany", "Firma příjemce (nepovinné)")}
            {field("street", "Doručovací ulice a číslo domu")}
            <div className="grid grid-cols-[1fr_7rem] gap-3">
              {field("city", "Město")}
              {field("zip", "PSČ", { inputMode: "numeric" })}
            </div>
            {field("recipientPhone", "Telefon pro doručení", { type: "tel", inputMode: "tel" })}
          </>
        )}
        {error && <p role="alert" className="text-sm text-[#A51C1C]">{error}</p>}
        <div className="flex gap-3">
          <button type="submit" disabled={pending} className="h-11 px-5 rounded-lg bg-[#A51C1C] text-white font-semibold disabled:opacity-60">{pending ? "Ukládám…" : "Uložit"}</button>
          <button type="button" onClick={() => { setValues(details); setEditing(false); }} className="h-11 px-3 text-sm underline">Zrušit</button>
        </div>
      </form>
    </section>
  );
}

export function LogoutButton() {
  const router = useRouter();
  const href = useEshopHref();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await logoutAction();
          router.replace(href("/"));
          router.refresh();
        })
      }
      className="underline font-semibold text-[#A51C1C]"
    >
      Odhlásit
    </button>
  );
}

export type InvoiceRow = { key: string; href: string | null; number: string; date: string; total: string; paid: boolean };

// Faktury z MojeBegina (Lucie 8. 12. 2026).
export function InvoicesList({ invoices }: { invoices: InvoiceRow[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? invoices : invoices.slice(0, 5);
  return (
    <div>
      <ul className="divide-y divide-[#E3D9C9]">
        {shown.map((f) => (
          <li key={f.key} className="py-2.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium">Faktura {f.number}</p>
              <p className="text-xs text-neutral-600">{f.date} · <span className="tabular-nums">{f.total}</span>{f.paid ? "" : " · neuhrazeno"}</p>
            </div>
            {f.href ? (
              <a href={f.href} target="_blank" rel="noopener" className={detailButton}>PDF</a>
            ) : (
              <span className="text-xs text-neutral-500">PDF na vyžádání</span>
            )}
          </li>
        ))}
      </ul>
      {invoices.length > 5 && (
        <button type="button" onClick={() => setAll(!all)} className="mt-1 text-sm font-semibold underline text-[#A51C1C]">
          {all ? "Zobrazit méně" : `Všechny faktury (${invoices.length})`}
        </button>
      )}
    </div>
  );
}

export type ReferralInfo = { code: string; link: string; earned: number; pending: number; available: number; hasReward: boolean };

// Doporučte nás kolegům (Lucie + Jarin 8. 12. 2026): kód + odkaz, kopírování a sdílení z mobilu.
export function ReferralCard({ referral, minKc }: { referral: ReferralInfo; minKc: string }) {
  const [copied, setCopied] = useState(false);
  const message = `Zkuste polévky a sirupy Begina. S mým kódem ${referral.code} máte k první objednávce polévku 3 l zdarma: ${referral.link}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(referral.link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };
  const share = async () => {
    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await navigator.share({ title: "Begina – doporučení", text: message });
        return;
      } catch {
        return;
      }
    }
    await copy();
  };
  return (
    <div>
      <p className="text-sm text-neutral-700">
        Pošlete svůj kód jiné kavárně nebo bistru. <strong>Nová kavárna dostane polévku 3 l dle výběru zdarma</strong> k první objednávce (zboží od {minKc}).{" "}
        Jakmile zaplatí, <strong>vy dostanete polévku zdarma</strong> k další objednávce.
      </p>
      <div className="mt-3 rounded-xl border-2 border-dashed border-[#A51C1C] bg-white px-4 py-3 text-center">
        <p className="text-xs text-neutral-500">Váš kód</p>
        <p className="font-mono text-2xl font-semibold tracking-wider text-[#A51C1C]">{referral.code}</p>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={share} className="inline-flex items-center justify-center h-11 px-4 rounded-lg bg-[#A51C1C] text-white text-sm font-semibold">
          Poslat kolegům
        </button>
        <button type="button" onClick={copy} className={detailButton + " h-11"}>
          {copied ? "Odkaz zkopírován ✓" : "Zkopírovat odkaz"}
        </button>
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-white p-2">
          <dt className="text-[11px] text-neutral-500">Přivedené kavárny</dt>
          <dd className="text-lg font-semibold tabular-nums">{referral.earned}</dd>
        </div>
        <div className="rounded-lg bg-white p-2">
          <dt className="text-[11px] text-neutral-500">Čeká na zaplacení</dt>
          <dd className="text-lg font-semibold tabular-nums">{referral.pending}</dd>
        </div>
        <div className="rounded-lg bg-white p-2">
          <dt className="text-[11px] text-neutral-500">Polévky zdarma</dt>
          <dd className="text-lg font-semibold tabular-nums whitespace-nowrap">{referral.available}</dd>
        </div>
      </dl>
      {referral.hasReward && <p className="mt-2 text-xs text-neutral-600">Vložte do košíku polévku 3 l – jedna se odečte sama, když objednáte se stejným e-mailem (jedna na objednávku).</p>}
    </div>
  );
}
