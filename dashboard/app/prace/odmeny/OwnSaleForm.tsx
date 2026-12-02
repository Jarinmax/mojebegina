"use client";

import { useActionState, useState } from "react";
import { recordOwnSaleAction, type OwnSaleActionState } from "./actions";

const input = "w-full min-h-11 px-3 border border-neutral-200 rounded-lg bg-white text-sm text-begina-primary-900";

type Variant = { id: string; name: string; priceKc: number; stockQty: number | null };

/** Zápis vlastního prodeje (Jarda i vedení). Cena se předvyplní z e-shopu, jde upravit. */
export default function OwnSaleForm({
  today,
  variants,
  customers,
  isManager,
}: {
  today: string;
  variants: Variant[];
  customers: { id: string; name: string }[];
  isManager: boolean;
}) {
  const [state, action, pending] = useActionState<OwnSaleActionState, FormData>(recordOwnSaleAction, null);
  const [variantId, setVariantId] = useState("");
  const [price, setPrice] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [leadId, setLeadId] = useState("");
  const selected = variants.find((v) => v.id === variantId) ?? null;
  const total = Number(price) * Number(quantity);

  return (
    <form action={action} className="flex flex-col gap-2 rounded-xl border border-neutral-200 bg-white p-4">
      <p className="text-sm font-medium text-begina-primary-900">Zapsat prodej</p>
      <select
        name="variantId"
        required
        value={variantId}
        onChange={(e) => {
          setVariantId(e.target.value);
          const v = variants.find((x) => x.id === e.target.value);
          if (v) setPrice(String(v.priceKc));
        }}
        className={input}
        aria-label="Co jste prodal/a"
      >
        <option value="" disabled>Co jste prodal/a…</option>
        {variants.map((v) => (
          <option key={v.id} value={v.id}>
            {v.name} · {v.priceKc} Kč{v.stockQty !== null ? ` · skladem ${v.stockQty} ks` : ""}
          </option>
        ))}
        <option value="jine">Jiná položka…</option>
      </select>
      {variantId === "jine" && <input name="itemName" type="text" required maxLength={200} placeholder="Název položky" className={input} />}
      <div className="grid grid-cols-3 gap-2">
        <label className="text-xs text-neutral-500">
          Kusů
          <input name="quantity" type="number" min={1} max={1000} step={1} required value={quantity} onChange={(e) => setQuantity(e.target.value)} className={input} />
        </label>
        <label className="text-xs text-neutral-500">
          Cena/ks (Kč)
          <input name="unitPriceKc" type="number" min={0} step={1} required value={price} onChange={(e) => setPrice(e.target.value)} className={input} />
        </label>
        <label className="text-xs text-neutral-500">
          Datum
          <input name="soldOn" type="date" required max={today} defaultValue={today} className={input} />
        </label>
      </div>
      {selected?.stockQty !== null && selected && Number(quantity) > selected.stockQty && (
        <p className="text-xs text-amber-700">Skladem je jen {selected.stockQty} ks — odepíše se, co zbývá.</p>
      )}
      <fieldset className="flex flex-wrap gap-4 text-sm text-begina-primary-900">
        <legend className="text-xs text-neutral-500 mb-1">Zákazník zaplatil</legend>
        <label className="flex min-h-11 items-center gap-2">
          <input type="radio" name="paidTo" value="begina" required defaultChecked /> Begině (převodem / na účet)
        </label>
        <label className="flex min-h-11 items-center gap-2">
          <input type="radio" name="paidTo" value="bistro" /> V bistru
        </label>
      </fieldset>
      <select name="leadId" value={leadId} onChange={(e) => setLeadId(e.target.value)} className={input} aria-label="Zákazník">
        <option value="">Zákazník — není v mém seznamu</option>
        {customers.map((c) => (
          <option key={c.id} value={c.id}>{c.name}</option>
        ))}
      </select>
      {!leadId && <input name="customerNote" type="text" maxLength={200} placeholder="Komu (nepovinné)" className={input} />}
      <input name="note" type="text" maxLength={500} placeholder="Poznámka (nepovinné)" className={input} />
      {Number.isFinite(total) && total > 0 && <p className="text-xs text-neutral-600">Celkem {total.toLocaleString("cs-CZ")} Kč.</p>}
      {state && "error" in state && <p className="text-sm text-red-700">{state.error}</p>}
      {state && "success" in state && <p className="text-sm text-emerald-700">{state.success}</p>}
      <button type="submit" disabled={pending} className="self-start min-h-11 rounded-lg bg-begina-primary-900 px-4 text-sm font-medium text-begina-primary-50 disabled:opacity-50">
        {pending ? "Ukládám…" : isManager ? "Zapsat a potvrdit" : "Zapsat prodej"}
      </button>
    </form>
  );
}
