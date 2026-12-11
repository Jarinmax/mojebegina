"use server";
// EET 2.0 – nahrání pokladního certifikátu (Lucie 11. 12. 2026). Jen Jaroslav a Lucie.
import { revalidatePath } from "next/cache";
import { saveEetCert } from "@/lib/eet/certServer";

export async function saveEetCertAction(f: FormData) {
  try {
    const file = f.get("cert");
    if (!(file instanceof File) || file.size === 0) return { ok: false as const, error: "Vyberte soubor certifikátu (.p12)." };
    const status = await saveEetCert({
      file: new Uint8Array(await file.arrayBuffer()),
      password: String(f.get("password") ?? ""),
      idJednotky: String(f.get("idJednotky") ?? ""),
      eic: String(f.get("eic") ?? ""),
    });
    revalidatePath("/rizeni-firmy/eet");
    return { ok: true as const, status };
  } catch (e) {
    return { ok: false as const, error: e instanceof Error ? e.message : "Certifikát se neuložil." };
  }
}

// Ověřovací režim EET – zkontroluje certifikát a spojení, nic nezaeviduje.
export async function verifyEetAction() {
  try {
    const { requireEetAdmin } = await import("@/lib/eet/certServer");
    await requireEetAdmin();
    const { verifyEetConnection } = await import("@/lib/eet/send");
    return await verifyEetConnection();
  } catch (e) {
    return { ok: false, text: e instanceof Error ? e.message : "Ověření se nepovedlo." };
  }
}
