// Výroba → Certifikáty a specifikace surovin — nahrání dokumentu od dodavatele asistentem
// (Lucie 6. 12. 2026: „ve výrobě dej certifikáty a specifikace a tam to vlož“). Jen Jaroslav a Lucie.
import "server-only";
import { getAuthContext } from "@/lib/data/authContext";
import { INVOICE_ISSUER_NAMES, isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { getAppOrigin as appOrigin } from "@/lib/appOrigin";
import { uploadLinkSecret } from "@/lib/doklady/uploadLink";
import { CERT_MIME, CERT_UPLOAD_MAX_BYTES, CERT_UPLOAD_MINUTES, signCertUploadLink } from "@/lib/vyroba/certificatesShared";
import { ArgError, optionalString, requiredString } from "../args";
import { defineTool, type AgentTool } from "../define";

const PAGE = "https://moje.begina.cz/rizeni-firmy/vyroba/certifikaty";

export const CERTIFIKATY_TOOLS: AgentTool[] = [
  defineTool({
    name: "certifikaty_upload_link",
    title: "Výroba — nahrát certifikát nebo specifikaci suroviny",
    description:
      "ZÁPIS — uloží dokument od dodavatele (certifikát, COA, TDS, specifikace; PDF/JPG/PNG, max. 4 MB) do Řízení firmy → Výroba → Certifikáty a specifikace. " +
      "category = druh suroviny (např. Esenciální oleje), item = surovina (např. Mandarinka červená BIO), supplier = dodavatel, batch = šarže, best_before = trvanlivost RRRR-MM-DD. " +
      "Vydá jednorázový odkaz (15 minut); soubor pošli z Bashe: curl -sS -X POST --data-binary @soubor.pdf -H \"Content-Type: application/pdf\" \"<upload_url>\". Stejný soubor se nezapíše dvakrát, starší dokument se stejnou surovinou a názvem jde do archivu.",
    write: true,
    visible: (ctx) => isInvoiceIssuer(ctx),
    properties: {
      category: { type: "string", description: "Druh suroviny, např. Esenciální oleje." },
      item: { type: "string", description: "Surovina, např. Mandarinka červená BIO." },
      supplier: { type: "string", description: "Dodavatel, např. Terpenic / Aromatics.cz." },
      title: { type: "string", description: "Název dokumentu, např. Technický list (TDS)." },
      batch: { type: "string", description: "Šarže." },
      best_before: { type: "string", description: "Trvanlivost RRRR-MM-DD." },
      note: { type: "string", description: "Poznámka." },
      filename: { type: "string", description: "Název souboru." },
      mime_type: { type: "string", enum: Object.keys(CERT_MIME), description: "Typ souboru." },
      size_bytes: { type: "integer", description: "Velikost v bajtech." },
      sha256: { type: "string", description: "SHA-256, 64 hex znaků." },
    },
    required: ["category", "item", "title", "filename", "mime_type", "size_bytes", "sha256"],
    parse: (args) => {
      const mimeType = requiredString(args, "mime_type", 40);
      if (!CERT_MIME[mimeType]) throw new ArgError("Typ musí být PDF, JPG nebo PNG.");
      const sizeBytes = typeof args.size_bytes === "number" ? args.size_bytes : Number.NaN;
      if (!Number.isInteger(sizeBytes) || sizeBytes <= 0 || sizeBytes > CERT_UPLOAD_MAX_BYTES) throw new ArgError("Soubor musí mít nejvýš 4 MB.");
      const sha256 = typeof args.sha256 === "string" ? args.sha256.trim().toLowerCase() : "";
      if (!/^[0-9a-f]{64}$/.test(sha256)) throw new ArgError("Argument sha256 musí být 64 hex znaků.");
      const bestBefore = optionalString(args, "best_before", 10);
      if (bestBefore && !/^\d{4}-\d{2}-\d{2}$/.test(bestBefore)) throw new ArgError("best_before musí být RRRR-MM-DD.");
      return {
        category: requiredString(args, "category", 80),
        item: requiredString(args, "item", 120),
        supplier: optionalString(args, "supplier", 120),
        title: requiredString(args, "title", 200),
        batch: optionalString(args, "batch", 60),
        bestBefore,
        note: optionalString(args, "note", 500),
        filename: requiredString(args, "filename", 200),
        mimeType,
        sizeBytes,
        sha256,
      };
    },
    execute: async (p) => {
      const ctx = await getAuthContext();
      if (!ctx || !isInvoiceIssuer(ctx)) return { ok: false, error: `Certifikáty smí nahrávat jen ${INVOICE_ISSUER_NAMES}.` };
      let secret: string;
      try {
        secret = uploadLinkSecret();
      } catch {
        return { ok: false, error: "Nahrávání asistentem není na serveru nastavené." };
      }
      const token = signCertUploadLink({ ...p, userId: ctx.userId, systemRole: ctx.systemRole, uploaderName: `${ctx.name ?? ctx.email} (asistent)`, issuedAt: Date.now() }, secret);
      const uploadUrl = `${await appOrigin()}/api/vyroba/certifikaty/nahrat?token=${encodeURIComponent(token)}`;
      return { ok: true, summary: { linkIssued: true }, data: { upload_url: uploadUrl, expires_in_minutes: CERT_UPLOAD_MINUTES, url: PAGE } };
    },
  }),
];
