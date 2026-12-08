import { describe, expect, it } from "vitest";
import { codeHash, loginCodeEmail, newLoginCode, normalizeCode, normalizeEmail } from "../shared";

describe("zákaznický účet – čistá logika", () => {
  it("e-mail se normalizuje a neplatný odmítne", () => {
    expect(normalizeEmail("  Petra@Kavarna.CZ ")).toBe("petra@kavarna.cz");
    expect(normalizeEmail("bez-zavinace")).toBeNull();
    expect(normalizeEmail(42)).toBeNull();
  });
  it("kód: jen 6 číslic, mezery a pomlčky nevadí", () => {
    expect(normalizeCode("482 173")).toBe("482173");
    expect(normalizeCode("48-21-73")).toBe("482173");
    expect(normalizeCode("12345")).toBeNull();
    expect(newLoginCode()).toMatch(/^\d{6}$/);
  });
  it("otisk kódu je svázaný s e-mailem", () => {
    expect(codeHash("a@b.cz", "123456")).not.toBe(codeHash("c@d.cz", "123456"));
    expect(codeHash("a@b.cz", "123456")).toBe(codeHash("a@b.cz", "123456"));
  });
  it("e-mail s kódem má telefon v podpisu", () => {
    const mail = loginCodeEmail("482173");
    expect(mail.subject).toContain("482173");
    expect(mail.text).toContain("+420 774 199 975");
  });
});

import { parseAddress } from "../shared";
describe("adresa z objednávky", () => {
  it("rozdělí ulici, PSČ a město", () => {
    expect(parseAddress("Skrýšov 11, 257 56 Křečovice")).toEqual({ street: "Skrýšov 11", zip: "257 56", city: "Křečovice" });
    expect(parseAddress("Lipová 5")).toEqual({ street: "Lipová 5", zip: "", city: "" });
  });
});
