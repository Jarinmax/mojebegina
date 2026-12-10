// Zápisník bistra — uložení dokumentu asistentem (Lucie 10. 12. 2026). Jen Jaroslav a Lucie.
import "server-only";
import { getAuthContext } from "@/lib/data/authContext";
import { INVOICE_ISSUER_NAMES, isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { getAppOrigin as appOrigin } from "@/lib/appOrigin";
import { uploadLinkSecret } from "@/lib/doklady/uploadLink";
import { NOTE_KINDS, isNoteKind } from "@/lib/bistro/notesShared";
import { ZAPISNIK_UPLOAD_MAX_BYTES, ZAPISNIK_UPLOAD_MIME, ZAPISNIK_UPLOAD_MINUTES, signZapisnikUploadLink } from "@/lib/bistro/uploadLink";
import { ArgError, optionalString, requiredString } from "../args";
import { defineTool, type AgentTool } from "../define";

const DENIED = `Do Zápisníku bistra smí ukládat jen ${INVOICE_ISSUER_NAMES}.`;
const URL_ZAPISNIK = "https://moje.begina.cz/rizeni-firmy/bistro/zapisnik";

export const ZAPISNIK_TOOLS: AgentTool[] = [
  defineTool({
    name: "zapisnik_upload_link",
    title: "Zápisník bistra — uložit dokument (PDF, fotka, Excel) jako nový záznam",
    description:
      "ZÁPIS — založí v Řízení firmy → Zápisník bistra nový záznam (title = název, body = krátký popis, kind = soubor/udaj/myslenka/ukol/kontakt, výchozí soubor) a přiloží k němu soubor (PDF, JPG, PNG, CSV, XLSX, DOCX; max. 4 MB). " +
      "Vydá jednorázový odkaz (15 minut) vázaný na záznam, typ, velikost a SHA-256. Soubor pak pošli z Bashe: curl -sS -X POST --data-binary @soubor.pdf -H \"Content-Type: application/pdf\" \"<upload_url>\". Stejný soubor se nezapíše dvakrát. Ukládej jen dokumenty k bistru, které uživatel schválil.",
    write: true,
    visible: (ctx) => isInvoiceIssuer(ctx),
    properties: {
      title: { type: "string", description: "Název záznamu, např. Prodej Begina produktů v bistru 2026." },
      body: { type: "string", description: "Krátký popis (nepovinné)." },
      kind: { type: "string", enum: NOTE_KINDS.map((k) => k.key), description: "Druh záznamu, výchozí soubor." },
      filename: { type: "string", description: "Název souboru." },
      mime_type: { type: "string", enum: [...ZAPISNIK_UPLOAD_MIME], description: "Typ souboru." },
      size_bytes: { type: "integer", description: "Velikost v bajtech (stat -c%s)." },
      sha256: { type: "string", description: "SHA-256, 64 hex znaků (sha256sum)." },
    },
    required: ["title", "filename", "mime_type", "size_bytes", "sha256"],
    parse: (args) => {
      const kindRaw = optionalString(args, "kind", 20) ?? "soubor";
      if (!isNoteKind(kindRaw)) throw new ArgError("Neznámý druh záznamu.");
      const mimeType = requiredString(args, "mime_type", 100);
      if (!(ZAPISNIK_UPLOAD_MIME as readonly string[]).includes(mimeType)) throw new ArgError("Typ musí být PDF, JPG, PNG, CSV, XLSX nebo DOCX.");
      const sizeBytes = typeof args.size_bytes === "number" ? args.size_bytes : Number.NaN;
      if (!Number.isInteger(sizeBytes) || sizeBytes <= 0 || sizeBytes > ZAPISNIK_UPLOAD_MAX_BYTES) throw new ArgError("Soubor musí mít nejvýš 4 MB.");
      const sha256 = typeof args.sha256 === "string" ? args.sha256.trim().toLowerCase() : "";
      if (!/^[0-9a-f]{64}$/.test(sha256)) throw new ArgError("Argument sha256 musí být 64 hex znaků.");
      return {
        kind: kindRaw,
        title: requiredString(args, "title", 200),
        body: optionalString(args, "body", 2000),
        filename: requiredString(args, "filename", 200),
        mimeType,
        sizeBytes,
        sha256,
      };
    },
    execute: async (p) => {
      const ctx = await getAuthContext();
      if (!ctx || !isInvoiceIssuer(ctx)) return { ok: false, error: DENIED };
      let secret: string;
      try {
        secret = uploadLinkSecret();
      } catch {
        return { ok: false, error: "Nahrávání do Zápisníku asistentem není na serveru nastavené." };
      }
      const token = signZapisnikUploadLink({ ...p, userId: ctx.userId, systemRole: ctx.systemRole, uploaderName: `${ctx.name ?? ctx.email} (asistent)`, issuedAt: Date.now() }, secret);
      const uploadUrl = `${await appOrigin()}/api/bistro/zapisnik/nahrat?token=${encodeURIComponent(token)}`;
      return {
        ok: true,
        summary: { linkIssued: true },
        data: { upload_url: uploadUrl, expires_in_minutes: ZAPISNIK_UPLOAD_MINUTES, curl: `curl -sS -X POST --data-binary @SOUBOR -H "Content-Type: ${p.mimeType}" "${uploadUrl}"`, url: URL_ZAPISNIK },
      };
    },
  }),
];
