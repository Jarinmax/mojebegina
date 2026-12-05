// Jarin 5. 12. 2026: odkaz na kartu leadu → přihlášení → skončil na úvodní
// stránce místo na kartě. Layouty teď posílají na /login?next=<původní cesta>,
// login stránka `next` ověří (safeNextPath) a po přihlášení vrátí zpět.
import { headers } from "next/headers";
import { PATH_HEADER } from "@/lib/site/hosts";

export async function loginUrlForCurrentPath(): Promise<string> {
  const path = (await headers()).get(PATH_HEADER) ?? "";
  if (!path || path === "/" || path.startsWith("/login")) return "/login";
  return `/login?next=${encodeURIComponent(path)}`;
}
