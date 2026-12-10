import { describe, expect, it } from "vitest";
import { checkStatusOverwrite } from "../areas";

const cur = { id: "11111111-1111-1111-1111-111111111111", url: "https://drive.google.com/x", createdAt: new Date("2026-12-10T19:00:00Z"), createdByName: "Harvey" };

describe("checkStatusOverwrite", () => {
  it("bez stavu projde", () => {
    expect(checkStatusOverwrite(null, { url: null, baseStatusId: null, reason: null })).toEqual({ ok: true, note: null });
  });
  it("doložený stav bez dokladu a bez důvodu odmítne", () => {
    const r = checkStatusOverwrite(cur, { url: null, baseStatusId: null, reason: null });
    expect(r.ok).toBe(false);
  });
  it("s důvodem projde a připíše poznámku", () => {
    const r = checkStatusOverwrite(cur, { url: null, baseStatusId: null, reason: "omyl" });
    expect(r).toEqual({ ok: true, note: expect.stringContaining("důvod: omyl") });
  });
  it("s novým dokladem projde", () => {
    expect(checkStatusOverwrite(cur, { url: "https://a.cz", baseStatusId: null, reason: null }).ok).toBe(true);
  });
  it("změněný stav (jiné base id) odmítne", () => {
    const r = checkStatusOverwrite({ ...cur, url: null }, { url: null, baseStatusId: "22222222-2222-2222-2222-222222222222", reason: null });
    expect(r.ok).toBe(false);
  });
  it("nedoložený stav se stejným base id projde", () => {
    expect(checkStatusOverwrite({ ...cur, url: null }, { url: null, baseStatusId: cur.id, reason: null })).toEqual({ ok: true, note: null });
  });
});
