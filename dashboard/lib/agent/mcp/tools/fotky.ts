// Fotky na e-shop — nahrávání fotek, log a videí asistentem (Lucie 5. 12. 2026:
// „přidej do konektoru nástroj nahrát fotku do Fotky na e-shop (soubor + složka),
// ať můžou fotky a loga ukládat všechna vlákna samy“).
import "server-only";
import { getAuthContext } from "@/lib/data/authContext";
import { INVOICE_ISSUER_NAMES, isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { getAppOrigin as appOrigin } from "@/lib/appOrigin";
import { uploadLinkSecret } from "@/lib/doklady/uploadLink";
import {
  FOTKY_MIME,
  FOTKY_UPLOAD_MAX_BYTES,
  FOTKY_UPLOAD_MINUTES,
  fotkyUploadFolders,
  safeMediaFilename,
  signFotkyUploadLink,
} from "@/lib/fotky-eshop/uploadShared";
import { listMediaUploads } from "@/lib/fotky-eshop/uploads";
import { FOTKY_MANIFEST } from "@/lib/fotky-eshop/manifest";
import { ArgError, optionalString, requiredString } from "../args";
import { defineTool, type AgentTool } from "../define";

const DENIED = `Fotky na e-shop smí nahrávat jen ${INVOICE_ISSUER_NAMES}.`;
const issuerOnly = (ctx: Parameters<typeof isInvoiceIssuer>[0]) => isInvoiceIssuer(ctx);
const PAGE = "https://moje.begina.cz/rizeni-firmy/fotky-eshop";

export const FOTKY_TOOLS: AgentTool[] = [
  defineTool({
    name: "fotky_list",
    title: "Fotky na e-shop — složky a soubory",
    description:
      "JEN ČTENÍ — vypíše složky Řízení firmy → Fotky na e-shop (klíč kategorie/skupina, např. logo/logo, polevky/hlavni) a soubory v nich (stálé i nahrané asistentem). folder = jen jedna složka. " +
      "Použij před fotky_upload_link, ať víš, do které složky soubor patří a jestli tam už není.",
    write: false,
    properties: { folder: { type: "string", description: "Nepovinné: klíč složky, např. logo/logo." } },
    required: [],
    visible: issuerOnly,
    parse: (args) => ({ folder: optionalString(args, "folder", 80) }),
    execute: async ({ folder }) => {
      const ctx = await getAuthContext();
      if (!ctx || !isInvoiceIssuer(ctx)) return { ok: false, error: DENIED };
      const uploads = await listMediaUploads();
      const folders = fotkyUploadFolders()
        .filter((k) => !folder || k === folder)
        .map((key) => ({
          folder: key,
          files: FOTKY_MANIFEST[key] ?? [],
          uploaded: uploads.filter((u) => u.groupKey === key && !u.archived).map((u) => ({ id: u.id, filename: u.filename, uploadedAt: u.uploadedAt })),
        }));
      return { ok: true, summary: { folders: folders.length }, data: { folders, url: PAGE } };
    },
  }),
  defineTool({
    name: "fotky_upload_link",
    title: "Fotky na e-shop — nahrát fotku, logo nebo video (soubor + složka)",
    description:
      "ZÁPIS — uloží soubor (PNG, JPG, WEBP, PDF, MP4; max. 4 MB) do Řízení firmy → Fotky na e-shop do zvolené složky. Vydá jednorázový odkaz (platí 15 minut) vázaný na složku, název, typ, velikost a SHA-256 souboru. " +
      "Soubor pak pošli přímo z Bashe: curl -sS -X POST --data-binary @soubor.png -H \"Content-Type: image/png\" \"<upload_url>\" — odpověď JSON řekne uploaded / duplicate. " +
      "size_bytes zjisti přes stat -c%s, sha256 přes sha256sum. Složku vyber přes fotky_list. Stejný soubor se nezapíše dvakrát; nový soubor se stejným názvem ve stejné složce nahradí starší a ten jde do Archivu (nic se nemaže). " +
      "Nahrávej jen schválené finální verze; název souboru čitelný (např. logo-begina-napis-slogan.png).",
    write: true,
    visible: issuerOnly,
    properties: {
      folder: { type: "string", enum: fotkyUploadFolders(), description: "Složka (kategorie/skupina), např. logo/logo." },
      filename: { type: "string", description: "Název souboru, např. dynova-polevka.jpg (diakritika a mezery se převedou)." },
      mime_type: { type: "string", enum: Object.keys(FOTKY_MIME), description: "Typ souboru." },
      size_bytes: { type: "integer", description: "Velikost v bajtech (stat -c%s soubor)." },
      sha256: { type: "string", description: "SHA-256 otisk, 64 hex znaků (sha256sum soubor)." },
    },
    required: ["folder", "filename", "mime_type", "size_bytes", "sha256"],
    parse: (args) => {
      const folder = requiredString(args, "folder", 80);
      if (!fotkyUploadFolders().includes(folder)) throw new ArgError("Neznámá složka — vyber ji přes fotky_list.");
      const mimeType = requiredString(args, "mime_type", 40);
      const filename = safeMediaFilename(requiredString(args, "filename", 200), mimeType);
      if (!filename) throw new ArgError("Argument mime_type musí být PNG, JPG, WEBP, PDF nebo MP4 a filename neprázdný.");
      const sizeBytes = typeof args.size_bytes === "number" ? args.size_bytes : Number.NaN;
      if (!Number.isInteger(sizeBytes) || sizeBytes <= 0 || sizeBytes > FOTKY_UPLOAD_MAX_BYTES) throw new ArgError("Soubor musí mít nejvýš 4 MB (size_bytes v bajtech).");
      const sha256 = typeof args.sha256 === "string" ? args.sha256.trim().toLowerCase() : "";
      if (!/^[0-9a-f]{64}$/.test(sha256)) throw new ArgError("Argument sha256 musí být 64 hex znaků (výstup sha256sum).");
      return { folder, filename, mimeType, sizeBytes, sha256 };
    },
    execute: async ({ folder, filename, mimeType, sizeBytes, sha256 }) => {
      const ctx = await getAuthContext();
      if (!ctx || !isInvoiceIssuer(ctx)) return { ok: false, error: DENIED };
      let secret: string;
      try {
        secret = uploadLinkSecret();
      } catch {
        return { ok: false, error: "Nahrávání fotek asistentem není na serveru nastavené." };
      }
      const token = signFotkyUploadLink(
        { userId: ctx.userId, systemRole: ctx.systemRole, uploaderName: `${ctx.name ?? ctx.email} (asistent)`, groupKey: folder, filename, mimeType, sizeBytes, sha256, issuedAt: Date.now() },
        secret
      );
      const uploadUrl = `${await appOrigin()}/api/fotky/nahrat?token=${encodeURIComponent(token)}`;
      return {
        ok: true,
        summary: { linkIssued: true },
        data: {
          upload_url: uploadUrl,
          expires_in_minutes: FOTKY_UPLOAD_MINUTES,
          folder,
          filename,
          curl: `curl -sS -X POST --data-binary @SOUBOR -H "Content-Type: ${mimeType}" "${uploadUrl}"`,
          url: PAGE,
        },
      };
    },
  }),
];
