import type { Metadata } from "next";
import CartView from "@/components/eshop/CartView";
import HandoffIntake from "@/components/eshop/HandoffIntake";
import CartRestore from "@/components/eshop/CartRestore";
import ShopLink from "@/components/eshop/ShopLink";
import { ChevronLeft } from "lucide-react";
import { shippingModeFromEnv, zasilkovnaEnabledFromEnv } from "@/lib/eshop/shipping";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Košík" };

export default function CartPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 py-8 sm:py-10">
      {/* 5. 12. 2026 (Lucie): krok zpět do obchodu */}
      <ShopLink href="/" className="mb-2 inline-flex items-center gap-1 h-9 text-sm text-neutral-600 hover:text-[#2A2622]">
        <ChevronLeft className="w-4 h-4" aria-hidden="true" /> Zpět do obchodu
      </ShopLink>
      <h1 className="text-2xl font-semibold tracking-tight mb-6">Košík</h1>
      <HandoffIntake />
      <CartRestore />
      <CartView weightShipping={shippingModeFromEnv() === "weight"} zasilkovna={zasilkovnaEnabledFromEnv()} />
    </div>
  );
}
