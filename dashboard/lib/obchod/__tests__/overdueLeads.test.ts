import { describe, expect, it } from "vitest";
import { buildOverdueLeadsEmail, groupByOwner, isOverdue, sortOverdue, startOfPragueDay, type OverdueLead } from "../overdueLeads";

const lead = (over: Partial<OverdueLead>): OverdueLead => ({
  leadId: "id",
  name: "Kavárna",
  phone: null,
  city: null,
  stage: "callback_later",
  ownerUserId: "u1",
  ownerName: "Jaroslav Viner",
  nextFollowUpAt: new Date("2026-11-20T08:00:00Z"),
  nextStep: null,
  ...over,
});

describe("leady po termínu", () => {
  it("začátek pražského dne v zimě (UTC+1)", () => {
    expect(startOfPragueDay(new Date("2026-11-29T13:00:00Z")).toISOString()).toBe("2026-11-28T23:00:00.000Z");
  });

  it("začátek pražského dne v létě (UTC+2)", () => {
    expect(startOfPragueDay(new Date("2026-07-10T05:00:00Z")).toISOString()).toBe("2026-07-09T22:00:00.000Z");
  });

  it("dnešní termín není po termínu, včerejší ano", () => {
    const now = new Date("2026-11-29T13:00:00Z");
    expect(isOverdue(new Date("2026-11-29T08:00:00Z"), now)).toBe(false);
    expect(isOverdue(new Date("2026-11-28T22:30:00Z"), now)).toBe(true);
    expect(isOverdue(null, now)).toBe(false);
  });

  it("teplé leady první, pak nejstarší termín", () => {
    const sorted = sortOverdue([
      lead({ leadId: "a", nextFollowUpAt: new Date("2026-11-01T08:00:00Z") }),
      lead({ leadId: "b", stage: "interested", nextFollowUpAt: new Date("2026-11-27T08:00:00Z") }),
      lead({ leadId: "c", nextFollowUpAt: new Date("2026-10-01T08:00:00Z") }),
    ]);
    expect(sorted.map((l) => l.leadId)).toEqual(["b", "c", "a"]);
  });

  it("seskupí podle obchodníka, bez obchodníka zvlášť", () => {
    const groups = groupByOwner([lead({}), lead({ ownerUserId: null, ownerName: null }), lead({})]);
    expect(groups[0].leads).toHaveLength(2);
    expect(groups[1].ownerName).toBe("Bez obchodníka");
  });

  it("e-mail: nic po termínu = žádný e-mail", () => {
    expect(buildOverdueLeadsEmail("Jaroslav Viner", [], new Date())).toBeNull();
  });

  it("e-mail: předmět zmíní teplé leady", () => {
    const mail = buildOverdueLeadsEmail("Jaroslav Viner", [lead({ stage: "sample_offer", name: "Průcha" }), lead({})], new Date("2026-11-29T13:00:00Z"));
    expect(mail?.subject).toContain("z toho 1 se zájmem");
    expect(mail?.text).toContain("Ahoj Jaroslav");
    expect(mail?.text).toContain("Průcha");
  });
});
