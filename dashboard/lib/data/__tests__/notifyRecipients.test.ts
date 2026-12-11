import { expect, test } from "vitest";
import { LUCIE_USER_ID, WORK_MANAGER_USER_ID, notifyRecipients } from "../workTasksAuth";

test("komu upozornění při splnění úkolu (Lucie 11. 12. 2026)", () => {
  expect(notifyRecipients("lucie")).toEqual([LUCIE_USER_ID]);
  expect(notifyRecipients("jarin")).toEqual([WORK_MANAGER_USER_ID]);
  expect(notifyRecipients("oba")).toEqual([WORK_MANAGER_USER_ID, LUCIE_USER_ID]);
  expect(notifyRecipients(null)).toEqual([WORK_MANAGER_USER_ID]);
});
