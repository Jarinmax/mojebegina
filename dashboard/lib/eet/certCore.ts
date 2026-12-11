// EET 2.0 – pokladní certifikát (Lucie 11. 12. 2026).
// Čistá logika bez databáze (testuje se vitestem):
//  • parseP12 – z .p12/.pfx a hesla vytáhne certifikát + soukromý klíč a ověří, že k sobě patří,
//  • sealKey / openKey – soukromý klíč se ukládá jen šifrovaně (AES-256-GCM, klíč z tajemství serveru).
// Heslo k .p12 se nikam neukládá ani neloguje.
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import forge from "node-forge";

export type ParsedCert = {
  certPem: string;
  keyPem: string;
  subject: string;
  eic: string | null;
  notBefore: Date;
  notAfter: Date;
};

const EIC_RE = /CZ\d{8,10}/;

export function parseP12(file: Uint8Array, password: string): ParsedCert {
  let p12: forge.pkcs12.Pkcs12Pfx;
  try {
    const asn1 = forge.asn1.fromDer(forge.util.createBuffer(Buffer.from(file).toString("binary")));
    p12 = forge.pkcs12.pkcs12FromAsn1(asn1, false, password);
  } catch {
    throw new Error("Soubor nejde otevřít – špatné heslo, nebo to není certifikát .p12/.pfx.");
  }
  const keyBags = [
    ...(p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })[forge.pki.oids.pkcs8ShroudedKeyBag] ?? []),
    ...(p12.getBags({ bagType: forge.pki.oids.keyBag })[forge.pki.oids.keyBag] ?? []),
  ];
  const certBags = p12.getBags({ bagType: forge.pki.oids.certBag })[forge.pki.oids.certBag] ?? [];
  const key = keyBags.find((b) => b.key)?.key as forge.pki.rsa.PrivateKey | undefined;
  if (!key) throw new Error("V souboru chybí soukromý klíč – je potřeba soubor .p12 přímo z CA EET.");
  // Certifikát, který patří ke klíči (v souboru může být i certifikát autority).
  const cert = certBags
    .map((b) => b.cert)
    .find((c): c is forge.pki.Certificate => {
      if (!c) return false;
      const pub = c.publicKey as forge.pki.rsa.PublicKey;
      return pub.n?.equals?.(key.n) === true;
    });
  if (!cert) throw new Error("Certifikát a klíč v souboru k sobě nepatří.");

  const subject = cert.subject.attributes.map((a) => `${a.shortName ?? a.name}=${a.value}`).join(", ");
  const eicMatch = cert.subject.attributes.map((a) => String(a.value)).join(" ").match(EIC_RE);
  return {
    certPem: forge.pki.certificateToPem(cert),
    keyPem: forge.pki.privateKeyToPem(key),
    subject,
    eic: eicMatch ? eicMatch[0] : null,
    notBefore: cert.validity.notBefore,
    notAfter: cert.validity.notAfter,
  };
}

function sealingKey(secret: string): Buffer {
  if (!secret || secret.length < 16) throw new Error("Chybí tajemství serveru pro šifrování certifikátu.");
  return Buffer.from(hkdfSync("sha256", secret, "begina-eet", "eet-private-key-v1", 32));
}

/** "v1.<iv>.<tag>.<data>" v base64url. */
export function sealKey(keyPem: string, secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", sealingKey(secret), iv);
  const data = Buffer.concat([cipher.update(keyPem, "utf8"), cipher.final()]);
  return ["v1", iv, cipher.getAuthTag(), data].map((p) => (typeof p === "string" ? p : p.toString("base64url"))).join(".");
}

export function openKey(sealed: string, secret: string): string {
  const [v, iv, tag, data] = sealed.split(".");
  if (v !== "v1" || !iv || !tag || !data) throw new Error("Uložený klíč má neznámý formát.");
  const decipher = createDecipheriv("aes-256-gcm", sealingKey(secret), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
}

/** Tajemství pro šifrování: vlastní EET_KEY_SECRET, jinak BETTER_AUTH_SECRET. */
export function eetSecret(): string {
  return process.env.EET_KEY_SECRET || process.env.BETTER_AUTH_SECRET || "";
}

export function validIdJednotky(v: string): boolean {
  return /^\d{1,9}$/.test(v);
}
