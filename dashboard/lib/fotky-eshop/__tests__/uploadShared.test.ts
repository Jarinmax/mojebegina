import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { checkFotkyBytes, safeMediaFilename, signFotkyUploadLink, verifyFotkyUploadLink, fotkyUploadFolders } from "../uploadShared";

const secret = "x".repeat(40);
const claims = { userId: "u", systemRole: "ADMIN", uploaderName: "Lucie", groupKey: "logo/logo", filename: "logo.png", mimeType: "image/png", sizeBytes: 3, sha256: createHash("sha256").update(new Uint8Array([1, 2, 3])).digest("hex"), issuedAt: 1000 };

describe("fotky upload", () => {
  it("názvy souborů", () => {
    expect(safeMediaFilename("Dýňová polévka.JPEG", "image/jpeg")).toBe("dynova-polevka.jpg");
    expect(safeMediaFilename("logo-begina-napis-slogan.png", "image/png")).toBe("logo-begina-napis-slogan.png");
    expect(safeMediaFilename("x.exe", "application/x-msdownload")).toBeNull();
  });
  it("složky obsahují logo/logo", () => expect(fotkyUploadFolders()).toContain("logo/logo"));
  it("odkaz: podpis, platnost, otisk", () => {
    const t = signFotkyUploadLink(claims, secret);
    expect(verifyFotkyUploadLink(t, secret, 2000).ok).toBe(true);
    expect(verifyFotkyUploadLink(t, secret, 1000 + 16 * 60_000).ok).toBe(false);
    expect(verifyFotkyUploadLink(t, "y".repeat(40), 2000).ok).toBe(false);
    expect(checkFotkyBytes(claims, new Uint8Array([1, 2, 3])).ok).toBe(true);
    expect(checkFotkyBytes(claims, new Uint8Array([1, 2, 4])).ok).toBe(false);
  });
});
