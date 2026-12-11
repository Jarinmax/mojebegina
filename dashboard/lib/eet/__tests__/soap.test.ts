import { readFileSync } from "node:fs";
import { createHash, createVerify, generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { buildSignedTrzba, canonicalBody, canonicalSignedInfo, kcFromHal, parseEetResponse } from "../soap";

// Vzorová podepsaná zpráva Finanční správy (eet.gov.cz → Dokumenty ke stažení).
const vzor = readFileSync(new URL("./fs-vzor-CZ8551015704.xml", import.meta.url), "utf8");

describe("EET zpráva", () => {
  it("kanonický Body i SignedInfo dají stejný digest a podpis jako vzor FS", () => {
    // Vzor má navíc nepovinné atributy – ty skládáme ručně do stejného tvaru.
    const body = canonicalBody("id-DBE0538BA085C258AC177998700701663", { eicPopl: "CZ8551015704", idJednotky: "202", idPokl: "/6304/NA90", poradCis: "00/3115/SO47", datTrzby: new Date("2026-07-01T09:01:13Z"), celkTrzbaHal: 3227700 },
      { uuid: "b16b955b-5913-4edc-b3cc-51e058c70684", datOdesl: new Date("2026-07-01T09:01:15Z"), prvniZaslani: true })
      .replace('celk_trzba="32277.00"', 'celk_trzba="32277.00" cerp_zuct="302.00"')
      .replace('eic_popl="CZ8551015704"', 'eic_popl="CZ8551015704" eic_poverujiciho="CZ00000019"')
      .replace('porad_cis="00/3115/SO47"', 'porad_cis="00/3115/SO47" povereni_vice_popl="true" urceno_cerp_zuct="25.00"');
    const digest = createHash("sha256").update(body).digest("base64");
    expect(vzor).toContain(`<ds:DigestValue>${digest}</ds:DigestValue>`);
    const si = canonicalSignedInfo("id-DBE0538BA085C258AC177998700701663", digest);
    const cert = vzor.match(/X509v3" wsu:Id="[^"]+">([^<]+)</)![1];
    const sig = vzor.match(/<ds:SignatureValue>([^<]+)</)![1];
    const pem = `-----BEGIN CERTIFICATE-----\n${cert}\n-----END CERTIFICATE-----\n`;
    expect(createVerify("RSA-SHA256").update(si).verify(pem, sig, "base64")).toBe(true);
  });

  it("vlastní podepsaná zpráva má platný podpis", () => {
    const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const xml = buildSignedTrzba({ eicPopl: "CZ8005124303", idJednotky: "201300", idPokl: "MojeBegina-Prodej", poradCis: "20260123", datTrzby: new Date("2027-01-05T10:00:00Z"), celkTrzbaHal: 149700 },
      { uuid: "11111111-2222-4333-8444-555555555555", datOdesl: new Date("2027-01-05T10:00:01Z"), prvniZaslani: true },
      { certPem: "-----BEGIN CERTIFICATE-----\nAAAA\n-----END CERTIFICATE-----", keyPem: privateKey.export({ type: "pkcs8", format: "pem" }).toString() });
    expect(xml).toContain('celk_trzba="1497.00"');
    const id = xml.match(/wsu:Id="(id-[^"]+)"/)![1];
    const body = canonicalBody(id, { eicPopl: "CZ8005124303", idJednotky: "201300", idPokl: "MojeBegina-Prodej", poradCis: "20260123", datTrzby: new Date("2027-01-05T10:00:00Z"), celkTrzbaHal: 149700 },
      { uuid: "11111111-2222-4333-8444-555555555555", datOdesl: new Date("2027-01-05T10:00:01Z"), prvniZaslani: true });
    const si = canonicalSignedInfo(id, createHash("sha256").update(body).digest("base64"));
    const sig = xml.match(/<ds:SignatureValue>([^<]+)</)![1];
    expect(createVerify("RSA-SHA256").update(si).verify(publicKey, sig, "base64")).toBe(true);
  });

  it("částky a odpovědi", () => {
    expect(kcFromHal(39900)).toBe("399.00");
    expect(kcFromHal(5)).toBe("0.05");
    expect(parseEetResponse('<eet:Potvrzeni pok="abc-ff" test="true"/>')).toMatchObject({ ok: true, pok: "abc-ff", playground: true });
    expect(parseEetResponse('<eet:Chyba kod="-1">Docasna</eet:Chyba>')).toMatchObject({ ok: false, kod: "-1", temporary: true });
    expect(parseEetResponse('<eet:Chyba kod="0" test="true">overeni ok</eet:Chyba>')).toMatchObject({ ok: false, kod: "0" });
  });
});
