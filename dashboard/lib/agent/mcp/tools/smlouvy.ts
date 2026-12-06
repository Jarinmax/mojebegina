// Smlouvy a dohody — nahrání naskenované smlouvy asistentem (Lucie 6. 12. 2026:
// „smlouvy o pronájmu movitých věcí nahraj a rozděl podle přístroje“). Jen Jaroslav a Lucie.
import "server-only";
import { getAuthContext } from "@/lib/data/authContext";
import { INVOICE_ISSUER_NAMES, isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { getAppOrigin as appOrigin } from "@/lib/appOrigin";
import { uploadLinkSecret } from "@/lib/doklady/uploadLink";
import { FOLDER_SLUGS } from "@/lib/smlouvy/shared";
import { SMLOUVY_UPLOAD_MAX_BYTES, SMLOUVY_UPLOAD_MIME, SMLOUVY_UPLOAD_MINUTES, signSmlouvaUploadLink } from "@/lib/smlouvy/uploadLink";
import { ArgError, optionalString, requiredString } from "../args";
import { defineTool, type AgentTool } from "../define";

const DENIED = `Smlouvy smí nahrávat jen ${INVOICE_ISSUER_NAMES}.`;
const issuerOnly = (ctx: Parameters<typeof isInvoiceIssuer>[0]) => isInvoiceIssuer(ctx);
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function optDate(args: Record<string, unknown>, key: string): string | null {
  const v = optionalString(args, key, 10);
  if (v && !DATE.test(v)) throw new ArgError(`Argument ${key} musí být datum RRRR-MM-DD.`);
  return v;
}

export const SMLOUVY_TOOLS: AgentTool[] = [
  defineTool({
    name: "smlouvy_upload_link",
    title: "Smlouvy a dohody — nahrát podepsanou smlouvu (soubor + údaje)",
    description:
      "ZÁPIS — uloží naskenovanou smlouvu nebo dodatek (PDF/JPG/PNG, max. 4 MB) do Řízení firmy → Smlouvy a dohody i s údaji (složka, název, předmět, s kým, stav, od–do, platba, výpověď). " +
      "item = předmět smlouvy (např. Škoda Octavia, Konvektomat) – karty se podle něj seskupí. Vydá jednorázový odkaz (15 minut) vázaný na údaje, typ, velikost a SHA-256. " +
      "Soubor pak pošli z Bashe: curl -sS -X POST --data-binary @soubor.pdf -H \"Content-Type: application/pdf\" \"<upload_url>\". Stejný soubor se nezapíše dvakrát. Nahrávej jen dokumenty, které uživatel poslal.",
    write: true,
    visible: issuerOnly,
    properties: {
      folder: { type: "string", enum: [...FOLDER_SLUGS], description: "Složka: najem, spoluprace, brigadnici, dodavatele, fillette, ostatni." },
      title: { type: "string", description: "Název karty, např. Smlouva o nájmu motorového vozidla." },
      item: { type: "string", description: "Předmět smlouvy (podle něj skupina), např. Škoda Octavia." },
      party: { type: "string", description: "S kým, např. FILLETTE s.r.o." },
      status: { type: "string", enum: ["draft", "signed", "ended"], description: "draft = návrh, signed = podepsaná, ended = ukončená." },
      valid_from: { type: "string", description: "Platí od RRRR-MM-DD." },
      valid_to: { type: "string", description: "Platí do RRRR-MM-DD (prázdné = doba neurčitá)." },
      payment: { type: "string", description: "Platba, např. 4 000 Kč měsíčně na fakturu." },
      notice_period: { type: "string", description: "Výpovědní lhůta, např. 12 měsíců." },
      note: { type: "string", description: "Poznámka." },
      filename: { type: "string", description: "Název souboru." },
      mime_type: { type: "string", enum: Object.keys(SMLOUVY_UPLOAD_MIME), description: "Typ souboru." },
      size_bytes: { type: "integer", description: "Velikost v bajtech (stat -c%s)." },
      sha256: { type: "string", description: "SHA-256, 64 hex znaků (sha256sum)." },
    },
    required: ["folder", "title", "status", "filename", "mime_type", "size_bytes", "sha256"],
    parse: (args) => {
      const folder = requiredString(args, "folder", 20);
      if (!FOLDER_SLUGS.includes(folder)) throw new ArgError("Neznámá složka.");
      const status = requiredString(args, "status", 10);
      if (!["draft", "signed", "ended"].includes(status)) throw new ArgError("Neznámý stav.");
      const mimeType = requiredString(args, "mime_type", 40);
      if (!SMLOUVY_UPLOAD_MIME[mimeType]) throw new ArgError("Typ musí být PDF, JPG nebo PNG.");
      const sizeBytes = typeof args.size_bytes === "number" ? args.size_bytes : Number.NaN;
      if (!Number.isInteger(sizeBytes) || sizeBytes <= 0 || sizeBytes > SMLOUVY_UPLOAD_MAX_BYTES) throw new ArgError("Soubor musí mít nejvýš 4 MB.");
      const sha256 = typeof args.sha256 === "string" ? args.sha256.trim().toLowerCase() : "";
      if (!/^[0-9a-f]{64}$/.test(sha256)) throw new ArgError("Argument sha256 musí být 64 hex znaků.");
      return {
        folder,
        status,
        mimeType,
        sizeBytes,
        sha256,
        title: requiredString(args, "title", 200),
        item: optionalString(args, "item", 120),
        party: optionalString(args, "party", 200),
        validFrom: optDate(args, "valid_from"),
        validTo: optDate(args, "valid_to"),
        payment: optionalString(args, "payment", 300),
        noticePeriod: optionalString(args, "notice_period", 100),
        note: optionalString(args, "note", 500),
        filename: requiredString(args, "filename", 200),
      };
    },
    execute: async (p) => {
      const ctx = await getAuthContext();
      if (!ctx || !isInvoiceIssuer(ctx)) return { ok: false, error: DENIED };
      let secret: string;
      try {
        secret = uploadLinkSecret();
      } catch {
        return { ok: false, error: "Nahrávání smluv asistentem není na serveru nastavené." };
      }
      const token = signSmlouvaUploadLink({ ...p, userId: ctx.userId, systemRole: ctx.systemRole, uploaderName: `${ctx.name ?? ctx.email} (asistent)`, issuedAt: Date.now() }, secret);
      const uploadUrl = `${await appOrigin()}/api/smlouvy/nahrat?token=${encodeURIComponent(token)}`;
      return {
        ok: true,
        summary: { linkIssued: true },
        data: {
          upload_url: uploadUrl,
          expires_in_minutes: SMLOUVY_UPLOAD_MINUTES,
          curl: `curl -sS -X POST --data-binary @SOUBOR -H "Content-Type: ${p.mimeType}" "${uploadUrl}"`,
          url: "https://moje.begina.cz/rizeni-firmy/smlouvy",
        },
      };
    },
  }),
];
