import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAccountEmail } from "@/lib/eshop/account/server";
import { eshopBase } from "@/lib/eshop/siteServer";
import { eshopHref } from "@/lib/eshop/paths";
import LoginFlow from "./LoginFlow";

// Přihlášení zákazníka kódem z e-mailu (Lucie 8. 12. 2026).
export const metadata: Metadata = { title: "Přihlášení", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await getAccountEmail()) redirect(eshopHref(await eshopBase(), "/ucet"));
  return (
    <div className="max-w-md mx-auto px-4 py-8 sm:py-12">
      <LoginFlow />
    </div>
  );
}
