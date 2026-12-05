"use client";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** V košíku a pokladně malá patička, jinde plná (Lucie 5. 12. 2026). */
export default function FooterSwitch({ full, compact }: { full: ReactNode; compact: ReactNode }) {
  const path = usePathname() ?? "";
  return <>{/\/(kosik|pokladna)\/?$/.test(path) ? compact : full}</>;
}
