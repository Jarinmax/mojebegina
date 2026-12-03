import { describe, expect, it } from "vitest";
import { allowedTaskFile, bigSize, PART_BYTES, PART_RE, partCount, partPath } from "../taskFilesShared";

describe("soubory k úkolu", () => {
  it("části", () => {
    const t = "1d2be688-3aa0-4034-84ed-02930e6b2433";
    const f = "3a11967d-073f-4d5f-b6f3-e5f677457154";
    expect(partPath(t, f, 3)).toBe(`karta-soubory/${t}/${f}/part-0003`);
    expect(partPath(t, f, 3).match(PART_RE)?.[1]).toBe(t);
    expect(PART_RE.test(`karta-soubory/${t}/../x/part-0001`)).toBe(false);
    expect(partCount(1)).toBe(1);
    expect(partCount(PART_BYTES * 2 + 1)).toBe(3);
  });
  it("typy a velikost", () => {
    expect(allowedTaskFile("video/quicktime", "IMG_1.MOV")).toBe(true);
    expect(allowedTaskFile("", "klip.mp4")).toBe(true);
    expect(allowedTaskFile("application/x-msdownload", "a.exe")).toBe(false);
    expect(bigSize(1.5 * 1024 ** 3)).toBe("1,50 GB");
  });
});
