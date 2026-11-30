"use client";

// Košík: obnovení z odkazu v e-mailu (?obnovit=…). Prázdný košík se naplní
// uloženými položkami; když už v košíku něco je, položky se přidají.
import { useEffect, useState } from "react";
import { addToCart } from "@/lib/eshop/cart";
import { currentCart, replaceCart } from "./useCart";
import { restoreCartAction } from "@/app/eshop/kosik/restoreActions";

export default function CartRestore() {
  const [state, setState] = useState<"idle" | "done" | "error">("idle");

  useEffect(() => {
    const url = new URL(window.location.href);
    const token = url.searchParams.get("obnovit");
    if (!token) return;
    url.searchParams.delete("obnovit");
    window.history.replaceState(null, "", url.toString());
    restoreCartAction(token)
      .then((result) => {
        if (!result.ok) return setState("error");
        let next = currentCart();
        for (const line of result.lines) next = addToCart(next, line.sku, line.quantity);
        replaceCart(next);
        setState("done");
      })
      .catch(() => setState("error"));
  }, []);

  if (state === "done") return <p className="mb-4 rounded-lg border border-begina-primary-700/30 bg-begina-primary-50 px-4 py-3 text-sm text-begina-primary-900">Košík jsme obnovili. Množství můžete upravit.</p>;
  if (state === "error") return <p className="mb-4 rounded-lg border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm text-neutral-700">Uložený košík se nepodařilo obnovit. Vyberte prosím zboží znovu.</p>;
  return null;
}
