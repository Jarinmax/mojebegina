"use server";

// Přihlášení zákazníků a Můj účet (Lucie 8. 12. 2026).
import { revalidatePath } from "next/cache";
import { normalizeCode, normalizeEmail } from "@/lib/eshop/account/shared";
import { getAccountEmail, logoutAccount, requestLoginCode, saveAccountDetails, verifyLoginCode } from "@/lib/eshop/account/server";
import type { RememberedDetails } from "@/lib/eshop/rememberedDetails";

export type ActionResult = { ok: true } | { ok: false; error: string };

export async function requestCodeAction(rawEmail: string): Promise<ActionResult> {
  const email = normalizeEmail(rawEmail);
  if (!email) return { ok: false, error: "Zkontrolujte prosím e-mail." };
  try {
    return await requestLoginCode(email);
  } catch (error) {
    console.error("Přihlášení: chyba při odeslání kódu", error);
    return { ok: false, error: "Něco se pokazilo. Zkuste to prosím znovu." };
  }
}

export async function verifyCodeAction(rawEmail: string, rawCode: string): Promise<ActionResult> {
  const email = normalizeEmail(rawEmail);
  const code = normalizeCode(rawCode);
  if (!email) return { ok: false, error: "Zkontrolujte prosím e-mail." };
  if (!code) return { ok: false, error: "Kód má 6 číslic." };
  try {
    return await verifyLoginCode(email, code);
  } catch (error) {
    console.error("Přihlášení: chyba při ověření kódu", error);
    return { ok: false, error: "Něco se pokazilo. Zkuste to prosím znovu." };
  }
}

export async function logoutAction(): Promise<void> {
  await logoutAccount();
}

export async function saveDetailsAction(details: RememberedDetails): Promise<ActionResult> {
  const email = await getAccountEmail();
  if (!email) return { ok: false, error: "Přihlášení vypršelo. Přihlaste se prosím znovu." };
  await saveAccountDetails(email, details);
  revalidatePath("/eshop/ucet");
  return { ok: true };
}
