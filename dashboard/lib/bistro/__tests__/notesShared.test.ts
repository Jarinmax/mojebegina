import { describe, expect, it } from "vitest";
import { fileSize, fold, noteFileKind } from "../notesShared";

describe("zápisník bistra", () => {
  it("typy souborů", () => {
    expect(noteFileKind("image/jpeg")).toBe("foto");
    expect(noteFileKind("audio/mp4")).toBe("zvuk");
    expect(noteFileKind("audio/webm;codecs=opus")).toBe("zvuk");
    expect(noteFileKind("application/pdf")).toBe("dokument");
    expect(noteFileKind("application/x-msdownload")).toBeNull();
  });
  it("velikost a hledání", () => {
    expect(fileSize(2048)).toBe("2 kB");
    expect(fileSize(1.5 * 1024 * 1024)).toBe("1,5 MB");
    expect(fold("Žlutý KŮŇ")).toBe("zluty kun");
  });
});
