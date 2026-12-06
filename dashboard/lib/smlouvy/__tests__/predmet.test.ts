import { describe, expect, it } from "vitest";
import { groupByItem } from "../shared";
import { checkSmlouvaBytes, signSmlouvaUploadLink, storageKeyForSha, verifySmlouvaUploadLink } from "../uploadLink";
import { CONTRACT_PATH } from "../shared";
import { createHash } from "node:crypto";

describe("groupByItem (Lucie 6. 12. 2026)", () => {
  it("skupiny podle předmětu, smlouva před dodatkem, bez předmětu na konci", () => {
    const g = groupByItem([
      { item: "Škoda Octavia", title: "Dodatek č. 1", validFrom: "2026-11-19" },
      { item: null, title: "Jiná", validFrom: null },
      { item: "Konvektomat", title: "Smlouva", validFrom: "2026-12-01" },
      { item: "Škoda Octavia", title: "Smlouva o nájmu", validFrom: "2026-07-01" },
    ]);
    expect(g.map((x) => x.item)).toEqual(["Konvektomat", "Škoda Octavia", null]);
    expect(g[1].items.map((x) => x.title)).toEqual(["Smlouva o nájmu", "Dodatek č. 1"]);
  });
});

describe("odkaz pro nahrání smlouvy", () => {
  const bytes = new TextEncoder().encode("pdf");
  const sha = createHash("sha256").update(bytes).digest("hex");
  const claims = { userId: "u", systemRole: "ADMIN", uploaderName: "x", folder: "fillette", title: "T", item: null, party: null, status: "signed", validFrom: null, validTo: null, payment: null, noticePeriod: null, note: null, filename: "a.pdf", mimeType: "application/pdf", sizeBytes: bytes.length, sha256: sha, issuedAt: Date.now() };
  it("podpis a kontrola souboru", () => {
    const t = signSmlouvaUploadLink(claims, "s");
    expect(verifySmlouvaUploadLink(t, "s").ok).toBe(true);
    expect(verifySmlouvaUploadLink(t, "jiny").ok).toBe(false);
    expect(checkSmlouvaBytes(claims, bytes).ok).toBe(true);
    expect(checkSmlouvaBytes(claims, new Uint8Array([1])).ok).toBe(false);
  });
  it("úložiště odpovídá formátu smluv", () => {
    expect(CONTRACT_PATH.test(storageKeyForSha(sha, "application/pdf"))).toBe(true);
  });
});
