"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import ShopLink from "./ShopLink";
import { useCart } from "./useCart";

// 2. 12. 2026 (Lucie): po kliknutí na „Do košíku“ nebylo vidět, že se něco stalo.
// Krátké oznámení dole na obrazovce s počtem kusů v košíku a odkazem do košíku.
const EVENT = "begina:cart-added";

export function notifyAddedToCart(name: string, quantity: number) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { name, quantity } }));
}

export default function CartToast() {
  const { cart } = useCart();
  const [message, setMessage] = useState<{ name: string; quantity: number; key: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    function onAdded(event: Event) {
      const detail = (event as CustomEvent<{ name: string; quantity: number }>).detail;
      setMessage({ ...detail, key: Date.now() });
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setMessage(null), 4500);
    }
    window.addEventListener(EVENT, onAdded);
    return () => window.removeEventListener(EVENT, onAdded);
  }, []);

  if (!message) return null;
  const items = cart.reduce((sum, line) => sum + line.quantity, 0);
  return (
    <div role="status" aria-live="polite" className="fixed inset-x-0 bottom-4 z-50 flex justify-center px-4 print:hidden">
      <div key={message.key} className="begina-toast flex w-full max-w-md items-center gap-3 rounded-2xl bg-[#2A2622] px-4 py-3 text-white shadow-xl">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#A51C1C]">
          <Check className="h-5 w-5" aria-hidden="true" />
        </span>
        <span className="flex-1 text-sm leading-snug">
          <strong className="font-semibold">Přidáno do košíku:</strong> {message.quantity > 1 ? `${message.quantity} × ` : ""}{message.name}
          <span className="block text-white/75">V košíku máte {items} ks</span>
        </span>
        <ShopLink href="/kosik" className="shrink-0 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-[#A51C1C]">
          Košík →
        </ShopLink>
      </div>
      <style>{`.begina-toast{animation:begina-toast-in .25s ease-out}@keyframes begina-toast-in{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}`}</style>
    </div>
  );
}
