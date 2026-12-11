import { describe, expect, it } from "vitest";
import forge from "node-forge";
import { openKey, parseP12, sealKey, validIdJednotky } from "../certCore";

function makeP12(password: string, cn = "CZ8005124303") {
  const keys = forge.pki.rsa.generateKeyPair(1024);
  const cert = forge.pki.createCertificate();
  cert.publicKey = keys.publicKey;
  cert.serialNumber = "01";
  cert.validity.notBefore = new Date("2026-12-01T00:00:00Z");
  cert.validity.notAfter = new Date("2027-12-01T00:00:00Z");
  const attrs = [{ name: "commonName", value: cn }];
  cert.setSubject(attrs);
  cert.setIssuer(attrs);
  cert.sign(keys.privateKey, forge.md.sha256.create());
  const asn1 = forge.pkcs12.toPkcs12Asn1(keys.privateKey, [cert], password, { algorithm: "3des" });
  return Buffer.from(forge.asn1.toDer(asn1).getBytes(), "binary");
}

describe("EET certifikát", () => {
  const file = makeP12("tajne-heslo");

  it("načte certifikát a EIČ se správným heslem", () => {
    const p = parseP12(file, "tajne-heslo");
    expect(p.eic).toBe("CZ8005124303");
    expect(p.notAfter.toISOString()).toBe("2027-12-01T00:00:00.000Z");
    expect(p.certPem).toContain("BEGIN CERTIFICATE");
    expect(p.keyPem).toContain("PRIVATE KEY");
  });

  it("se špatným heslem odmítne", () => {
    expect(() => parseP12(file, "spatne")).toThrow(/heslo/);
  });

  it("klíč zašifruje a zase otevře; s jiným tajemstvím ne", () => {
    const sealed = sealKey("PEM-KLIC", "a".repeat(32));
    expect(sealed).not.toContain("PEM-KLIC");
    expect(openKey(sealed, "a".repeat(32))).toBe("PEM-KLIC");
    expect(() => openKey(sealed, "b".repeat(32))).toThrow();
  });

  it("číslo evidenční jednotky 1–9 číslic", () => {
    expect(validIdJednotky("201263")).toBe(true);
    expect(validIdJednotky("12a")).toBe(false);
    expect(validIdJednotky("1234567890")).toBe(false);
  });
});
