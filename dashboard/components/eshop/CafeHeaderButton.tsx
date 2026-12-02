"use client";
// 2. 12. 2026 (Lucie): na mobilu a tabletu je „Pro kavárny a bistra“ schované pod ☰ a obchodníci
// ani zákazníci ho nenašli. Malé červené tlačítko v záhlaví vedle košíku (jen pod lg — na počítači je
// tlačítko v menu). Nezobrazuje se na stránce Pro kavárny ani na setu sirupů (kampaň pro domácnosti).
import { usePathname } from "next/navigation";
import ShopLink from "./ShopLink";
import { SET_SLUG } from "@/lib/eshop/tastingSet";

export default function CafeHeaderButton() {
  const pathname = usePathname() ?? "";
  if (pathname.endsWith("/pro-kavarny") || pathname.endsWith(`/produkt/${SET_SLUG}`)) return null;
  return (
    <ShopLink
      href="/pro-kavarny"
      className="hidden min-[360px]:inline-flex lg:hidden items-center rounded-full bg-[#A51C1C] px-2.5 h-8 text-[13px] min-[400px]:px-3 min-[400px]:h-9 min-[400px]:text-sm font-semibold text-white whitespace-nowrap active:bg-[#8C1717]"
    >
      Pro kavárny
    </ShopLink>
  );
}
