import "server-only";

// Ověření tajného odkazu pro balení jen pro Lucii (internalAccess.ts).
import { cookies } from "next/headers";
import { INTERNAL_COOKIE } from "./internalAccessShared";

// Lucie 7. 12. 2026 – kód z odkazu begina.cz/?interni=…; změnou se staré odkazy zneplatní.
const INTERNAL_CODE = "ad5793f209fdfcfbf0e199a7";

export async function hasInternalAccess(): Promise<boolean> {
  try {
    return (await cookies()).get(INTERNAL_COOKIE)?.value === INTERNAL_CODE;
  } catch {
    // mimo request (build, skript) → nikdy
    return false;
  }
}
