import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { checkZapisnikBytes, signZapisnikUploadLink, verifyZapisnikUploadLink, type ZapisnikUploadClaims } from "../uploadLink";

const bytes = new TextEncoder().encode("PDF obsah");
const claims: ZapisnikUploadClaims = {
  userId: "u1", systemRole: "admin", uploaderName: "Lucie (asistent)", kind: "soubor", title: "Prodej v bistru", body: null,
  filename: "prodej.pdf", mimeType: "application/pdf", sizeBytes: bytes.byteLength, sha256: createHash("sha256").update(bytes).digest("hex"), issuedAt: 1_000_000,
};

describe("odkaz pro nahrání do Zápisníku", () => {
  it("platný odkaz projde a vrátí údaje", () => {
    const t = signZapisnikUploadLink(claims, "tajne");
    const v = verifyZapisnikUploadLink(t, "tajne", 1_000_000 + 60_000);
    expect(v.ok && v.claims.title).toBe("Prodej v bistru");
  });
  it("jiný klíč nebo starý odkaz neprojde", () => {
    const t = signZapisnikUploadLink(claims, "tajne");
    expect(verifyZapisnikUploadLink(t, "jine", 1_000_000).ok).toBe(false);
    expect(verifyZapisnikUploadLink(t, "tajne", 1_000_000 + 16 * 60_000).ok).toBe(false);
  });
  it("kontroluje velikost a otisk souboru", () => {
    expect(checkZapisnikBytes(claims, bytes).ok).toBe(true);
    expect(checkZapisnikBytes(claims, new TextEncoder().encode("PDF obsaX")).ok).toBe(false);
  });
});
