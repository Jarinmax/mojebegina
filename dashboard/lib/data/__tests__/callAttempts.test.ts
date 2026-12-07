import { describe, expect, it } from "vitest";
import { countConsecutiveNoAnswers, planNextAttempt, requireNextContactError, smsText , planNoAnswer, smsQuickRetryText } from "../callAttempts";

// Kadence 26. 11. 2026: den 1 → 3 → 10 → 20 → Newsletter (CET = UTC+1)
const at = (iso: string) => new Date(iso);

describe("planNextAttempt (den 1/3/10/20)", () => {
  it("1. pokus ráno → za 2 dny odpoledne 14:00", () => {
    const now = at("2026-11-25T09:00:00Z"); // st 10:00
    const p = planNextAttempt({ failedAttempt: 1, now });
    expect(p.nextAt?.toISOString()).toBe("2026-11-27T13:00:00.000Z"); // pá 14:00
    expect(p.nextStepNote).toContain("pokus 2/4 (den 3)");
    expect(p.stop).toBe(false);
  });

  it("odpoledne → další pokus ráno 9:30, víkend se přeskočí", () => {
    const now = at("2026-11-26T14:00:00Z"); // čt 15:00 → +2 = so → po
    const p = planNextAttempt({ failedAttempt: 1, now });
    expect(p.nextAt?.toISOString()).toBe("2026-11-30T08:30:00.000Z"); // po 9:30
  });

  it("2. pokus → za 7 dní (den 10)", () => {
    const now = at("2026-11-27T13:00:00Z"); // pá 14:00
    const p = planNextAttempt({ failedAttempt: 2, now });
    expect(p.nextAt?.toISOString()).toBe("2026-12-04T08:30:00.000Z"); // pá 9:30
  });

  it("3. pokus → za 10 dní (den 20) + poslední e-mail", () => {
    const now = at("2026-12-04T08:30:00Z");
    const p = planNextAttempt({ failedAttempt: 3, now });
    expect(p.nextAt?.toISOString()).toBe("2026-12-14T13:00:00.000Z"); // po 14:00
    expect(p.suggestEmail).toBe(true);
    expect(p.nextStepNote).toContain("poslední e-mail");
  });

  it("4. pokus → konec, Newsletter, žádný termín", () => {
    const p = planNextAttempt({ failedAttempt: 4, now: at("2026-12-14T13:00:00Z") });
    expect(p.stop).toBe(true);
    expect(p.nextAt).toBeNull();
    expect(p.remindAt).toBeNull();
    expect(p.label).toContain("Nedovoláno");
  });
});

describe("requireNextContactError", () => {
  const now = at("2026-11-26T10:00:00Z");
  it("aktivní lead bez termínu → chyba", () => {
    expect(requireNextContactError({ finalStageActive: true, effectiveNextFollowUpAt: null, now })).toMatch(/Doplňte datum/);
  });
  it("aktivní lead s termínem v minulosti → chyba", () => {
    expect(requireNextContactError({ finalStageActive: true, effectiveNextFollowUpAt: at("2026-11-26T08:00:00Z"), now })).not.toBeNull();
  });
  it("aktivní lead s budoucím termínem → OK", () => {
    expect(requireNextContactError({ finalStageActive: true, effectiveNextFollowUpAt: at("2026-11-27T08:00:00Z"), now })).toBeNull();
  });
  it("neaktivní lead (Nezájem, Zákazník, Newsletter) → OK i bez termínu", () => {
    expect(requireNextContactError({ finalStageActive: false, effectiveNextFollowUpAt: null, now })).toBeNull();
  });
});

describe("countConsecutiveNoAnswers", () => {
  it("počítá jen nezvednuté od posledního hovoru", () => {
    expect(
      countConsecutiveNoAnswers([
        { kind: "call_logged", metadata: { callResult: "no_answer" } },
        { kind: "call_logged", metadata: { callResult: "no_answer" } },
        { kind: "call_logged", metadata: { callResult: "reached_interested" } },
        { kind: "call_logged", metadata: { callResult: "no_answer" } },
      ])
    ).toBe(2);
  });
});

it("SMS s křestním jménem", () => {
  expect(smsText("Jaroslav Viner")).toContain("tady Jarda z Beginy");
  expect(smsQuickRetryText("Jaroslav Blahout")).toBe("Dobrý den, tady Jarda z Beginy. Volal jsem vám ohledně polévek a sirupů do vašeho provozu. Zkusím zavolat znovu asi za 5 minut, případně se mi ozvěte.");
  expect(smsQuickRetryText("Lucie Königsbergová")).toContain("tady Lucie z Beginy");
});

describe("planNoAnswer – obsazeno / nezvedá, 5 minut (Jarin 7. 12. 2026)", () => {
  const now = new Date("2026-12-07T09:30:00Z"); // po 10:30 Praha
  const na = (iso: string) => ({ kind: "call_logged", metadata: { callResult: "no_answer" }, createdAt: new Date(iso) });

  it("1. nezvednutí dnes → za 5 minut, lead se nepřesouvá", () => {
    const p = planNoAnswer({ history: [], now });
    expect(p.quickRetry).toBe(true);
    expect(p.nextAt?.toISOString()).toBe("2026-12-07T09:35:00.000Z");
    expect(p.stop).toBe(false);
  });

  it("2. nezvednutí dnes → znovu za 5 minut", () => {
    const p = planNoAnswer({ history: [na("2026-12-07T09:25:00Z")], now });
    expect(p.quickRetry).toBe(true);
    expect(p.label).toContain("2/3");
  });

  it("3. nezvednutí dnes → posun podle kadence (pokus 1/4, den 3)", () => {
    const p = planNoAnswer({ history: [na("2026-12-07T09:25:00Z"), na("2026-12-07T09:20:00Z")], now });
    expect(p.quickRetry).toBeFalsy();
    expect(p.failedAttempt).toBe(1);
    expect(p.nextStepNote).toContain("pokus 2/4");
  });

  it("předchozí marný den se započte → 3. dnes = pokus 2/4", () => {
    const p = planNoAnswer({
      history: [na("2026-12-07T09:25:00Z"), na("2026-12-07T09:20:00Z"), na("2026-12-04T13:00:00Z")],
      now,
    });
    expect(p.failedAttempt).toBe(2);
  });

  it("dovolání přeruší řadu", () => {
    const p = planNoAnswer({
      history: [{ kind: "call_logged", metadata: { callResult: "reached" }, createdAt: new Date("2026-12-07T09:25:00Z") }, na("2026-12-07T09:20:00Z")],
      now,
    });
    expect(p.quickRetry).toBe(true);
    expect(p.label).toContain("1/3");
  });
});
