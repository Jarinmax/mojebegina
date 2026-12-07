// Úřady a dopisy — nahrání úředního dopisu asistentem (Lucie 7. 12. 2026). Jen Jaroslav a Lucie.
import "server-only";
import { getAuthContext } from "@/lib/data/authContext";
import { INVOICE_ISSUER_NAMES, isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { getAppOrigin as appOrigin } from "@/lib/appOrigin";
import { uploadLinkSecret } from "@/lib/doklady/uploadLink";
import { LETTER_FOLDERS, validateLetter } from "@/lib/urady/shared";
import { URADY_UPLOAD_MAX_BYTES, URADY_UPLOAD_MIME, URADY_UPLOAD_MINUTES, signUradyUploadLink } from "@/lib/urady/uploadLink";
import { ArgError, optionalString, requiredString } from "../args";
import { defineTool, type AgentTool } from "../define";

const DENIED = `Úřední dopisy smí nahrávat jen ${INVOICE_ISSUER_NAMES}.`;

export const URADY_TOOLS: AgentTool[] = [
  defineTool({
    name: "urady_upload_link",
    title: "Úřady a dopisy — nahrát úřední dopis (soubor + údaje)",
    description:
      "ZÁPIS — uloží úřední dopis (PDF/JPG/PNG, max. 4 MB) do Řízení firmy → Úřady a dopisy: složka (socialka, zdravotni, financni, insolvence, ostatni), název, od koho, doručeno, č. j./sp. zn., VS, lhůta a co z dopisu plyne. " +
      "Vydá jednorázový odkaz (15 minut) vázaný na údaje, typ, velikost a SHA-256. Soubor pošli z Bashe: curl -sS -X POST --data-binary @soubor.pdf -H \"Content-Type: application/pdf\" \"<upload_url>\". Stejný soubor se nezapíše dvakrát.",
    write: true,
    visible: (ctx) => isInvoiceIssuer(ctx),
    properties: {
      folder: { type: "string", enum: LETTER_FOLDERS.map((f) => f.key), description: "socialka, zdravotni, financni, insolvence, ostatni." },
      title: { type: "string", description: "Název, např. Usnesení – zastavení řízení o splátkách." },
      sender: { type: "string", description: "Od koho, např. ÚSSZ / PSSZ." },
      delivered_on: { type: "string", description: "Doručeno RRRR-MM-DD." },
      reference: { type: "string", description: "Č. j. / spisová značka." },
      vs: { type: "string", description: "Variabilní symbol." },
      deadline_on: { type: "string", description: "Lhůta do RRRR-MM-DD." },
      deadline_note: { type: "string", description: "Na co lhůta, např. odvolání 15 dnů – nepodává se." },
      note: { type: "string", description: "Co z dopisu plyne (krátce)." },
      filename: { type: "string", description: "Název souboru." },
      mime_type: { type: "string", enum: Object.keys(URADY_UPLOAD_MIME), description: "Typ souboru." },
      size_bytes: { type: "integer", description: "Velikost v bajtech." },
      sha256: { type: "string", description: "SHA-256, 64 hex znaků." },
    },
    required: ["folder", "title", "filename", "mime_type", "size_bytes", "sha256"],
    parse: (args) => {
      const fields = {
        folder: requiredString(args, "folder", 20),
        title: requiredString(args, "title", 200),
        sender: optionalString(args, "sender", 200),
        deliveredOn: optionalString(args, "delivered_on", 10),
        reference: optionalString(args, "reference", 300),
        vs: optionalString(args, "vs", 30),
        deadlineOn: optionalString(args, "deadline_on", 10),
        deadlineNote: optionalString(args, "deadline_note", 300),
        note: optionalString(args, "note", 2000),
      };
      const v = validateLetter(fields);
      if (!v.ok) throw new ArgError(v.error);
      const mimeType = requiredString(args, "mime_type", 40);
      if (!URADY_UPLOAD_MIME[mimeType]) throw new ArgError("Typ musí být PDF, JPG nebo PNG.");
      const sizeBytes = typeof args.size_bytes === "number" ? args.size_bytes : Number.NaN;
      if (!Number.isInteger(sizeBytes) || sizeBytes <= 0 || sizeBytes > URADY_UPLOAD_MAX_BYTES) throw new ArgError("Soubor musí mít nejvýš 4 MB.");
      const sha256 = typeof args.sha256 === "string" ? args.sha256.trim().toLowerCase() : "";
      if (!/^[0-9a-f]{64}$/.test(sha256)) throw new ArgError("Argument sha256 musí být 64 hex znaků.");
      return { fields, mimeType, sizeBytes, sha256, filename: requiredString(args, "filename", 200) };
    },
    execute: async (p) => {
      const ctx = await getAuthContext();
      if (!ctx || !isInvoiceIssuer(ctx)) return { ok: false, error: DENIED };
      let secret: string;
      try {
        secret = uploadLinkSecret();
      } catch {
        return { ok: false, error: "Nahrávání dopisů asistentem není na serveru nastavené." };
      }
      const token = signUradyUploadLink({ ...p, userId: ctx.userId, systemRole: ctx.systemRole, uploaderName: `${ctx.name ?? ctx.email} (asistent)`, issuedAt: Date.now() }, secret);
      const uploadUrl = `${await appOrigin()}/api/urady/nahrat?token=${encodeURIComponent(token)}`;
      return {
        ok: true,
        summary: { linkIssued: true },
        data: { upload_url: uploadUrl, expires_in_minutes: URADY_UPLOAD_MINUTES, curl: `curl -sS -X POST --data-binary @SOUBOR -H "Content-Type: ${p.mimeType}" "${uploadUrl}"`, url: "https://moje.begina.cz/rizeni-firmy/urady" },
      };
    },
  }),
];
