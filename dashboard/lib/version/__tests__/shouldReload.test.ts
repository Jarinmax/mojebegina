import { expect, test } from "vitest";
import { shouldReload } from "../shouldReload";

test("samo-obnovení po nové verzi (Lucie 11. 12. 2026)", () => {
  expect(shouldReload({ mine: "a", latest: "b", alreadyReloadedFor: null, busy: false })).toBe(true);
  expect(shouldReload({ mine: "a", latest: "a", alreadyReloadedFor: null, busy: false })).toBe(false);
  expect(shouldReload({ mine: "a", latest: "b", alreadyReloadedFor: null, busy: true })).toBe(false);
  expect(shouldReload({ mine: "a", latest: "b", alreadyReloadedFor: "b", busy: false })).toBe(false);
  expect(shouldReload({ mine: "dev", latest: "b", alreadyReloadedFor: null, busy: false })).toBe(false);
  expect(shouldReload({ mine: "a", latest: null, alreadyReloadedFor: null, busy: false })).toBe(false);
});
