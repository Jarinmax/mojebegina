"use server";
// Prodej na místě (Lucie 7. 12. 2026) – akce pro formulář. Jen Jaroslav a Lucie.
import { issueSale, lookupSaleCompany } from "@/lib/prodej/sale";

export async function lookupSaleCompanyAction(ico: string) {
  try {
    return await lookupSaleCompany(ico);
  } catch (e) {
    return { ok: false as const, error: e instanceof Error ? e.message : "Chyba." };
  }
}

export async function issueSaleAction(f: FormData) {
  try {
    const photo = f.get("photo");
    const file = photo instanceof File && photo.size > 0 ? photo : null;
    if (file && file.size > 4 * 1024 * 1024) return { ok: false as const, error: "Fotka vizitky je moc velká." };
    return await issueSale({
      ico: String(f.get("ico") ?? ""),
      email: String(f.get("email") ?? ""),
      items: JSON.parse(String(f.get("items") ?? "[]")) as { sku: string; qty: number }[],
      payment: f.get("payment") === "cash" ? "cash" : f.get("payment") === "card" ? "card" : "qr",
      cardPhoto: file ? { bytes: new Uint8Array(await file.arrayBuffer()), mimeType: file.type === "image/png" ? "image/png" : "image/jpeg" } : null,
    });
  } catch (e) {
    return { ok: false as const, error: e instanceof Error ? e.message : "Faktura se nevystavila." };
  }
}
