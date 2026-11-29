"use client";

import { useRouter } from "next/navigation";
import { replaceCart } from "@/components/eshop/useCart";
import { useEshopHref } from "@/components/eshop/EshopBase";

// „Objednat znovu stejné“ (29. 11. 2026, Lucie – rychlý nákup pro stálé
// kavárny): naplní košík položkami téhle objednávky (dnešní ceny) a otevře
// košík. Co dnes koupit nejde, se do košíku nedá.
export default function ReorderButton({ lines, skipped }: { lines: { sku: string; quantity: number }[]; skipped: string[] }) {
  const router = useRouter();
  const href = useEshopHref();
  if (lines.length === 0) return null;
  return (
    <div className="mb-6">
      <button
        type="button"
        onClick={() => {
          replaceCart(lines);
          router.push(href("/kosik"));
        }}
        className="w-full rounded-full bg-[#A51C1C] hover:bg-[#8A1616] px-6 py-3 text-base font-semibold text-white"
      >
        Objednat znovu stejné →
      </button>
      {skipped.length > 0 && <p className="mt-2 text-xs text-neutral-500">Dnes nejde objednat: {skipped.join(", ")}.</p>}
    </div>
  );
}
