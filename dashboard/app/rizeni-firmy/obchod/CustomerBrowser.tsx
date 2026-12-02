"use client";

// Lucie 2. 12. 2026: hledání i v zákaznících.
import { useMemo, useState } from "react";
import type { CustomerCardData } from "@/lib/data/leads";
import CustomerCard from "./CustomerCard";

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

export default function CustomerBrowser({ customers }: { customers: CustomerCardData[] }) {
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const terms = norm(q.trim()).split(/\s+/).filter(Boolean);
    if (!terms.length) return customers;
    return customers.filter((c) => {
      const h = norm([c.name, c.ico, c.ownerName].filter(Boolean).join(" "));
      return terms.every((t) => h.includes(t));
    });
  }, [customers, q]);
  return (
    <div>
      <div className="sticky top-0 z-10 -mx-1 mb-3 bg-neutral-50/95 px-1 pb-2 pt-1 backdrop-blur">
        <div className="relative">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400">🔍</span>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Hledat zákazníka, IČO, obchodníka…"
            className="w-full rounded-xl border border-neutral-300 bg-white py-3 pl-10 pr-3 text-base outline-none focus:border-begina-primary-500"
            autoComplete="off"
          />
        </div>
        <p className="mt-1 text-xs text-neutral-500">
          Zobrazeno <b>{list.length}</b> z {customers.length}
        </p>
      </div>
      {list.length === 0 ? (
        <div className="rounded-xl border border-neutral-200 bg-white p-4 text-sm text-neutral-600">Nic nenalezeno.</div>
      ) : (
        <div className="flex flex-col gap-2">
          {list.map((c) => (
            <CustomerCard key={c.id} customer={c} />
          ))}
        </div>
      )}
    </div>
  );
}
