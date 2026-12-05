import { describe, expect, it } from "vitest";
import { dueReminders, parseStartMinutes, pragueNow } from "../pushRemindersShared";

describe("parseStartMinutes", () => {
  it.each([
    ["10:40, 15 minut – zavolat", 640],
    ["8:30, 5 minut", 510],
    ["cca 11:00", 660],
    ["9.15", 555],
    ["do 12:00", null],
    ["večer", null],
    [undefined, null],
    ["25:00", null],
  ])("%s → %s", (t, m) => expect(parseStartMinutes(t as string | undefined)).toBe(m));
});

describe("dueReminders", () => {
  const tasks = [
    { id: "a", text: "📞 Novotný", time: "10:40, 15 minut", steps: ["Zavolat", "Zeptat se"] },
    { id: "b", text: "Hotový", time: "10:40" },
    { id: "c", text: "Bez času" },
  ];
  it("10 minut předem", () => {
    const r = dueReminders(tasks, { b: "x" }, 630);
    expect(r).toEqual([{ taskId: "a", kind: "pred10", title: "⏰ Za 10 minut: 📞 Novotný", body: "Zavolat" }]);
  });
  it("v čas, první nehotový krok", () => {
    const r = dueReminders(tasks, { b: "x", "a::0": "x" }, 642);
    expect(r).toEqual([{ taskId: "a", kind: "ted", title: "🔔 Teď: 📞 Novotný", body: "Zeptat se" }]);
  });
  it("mimo okno nic, hotový úkol nic", () => {
    expect(dueReminders(tasks, {}, 646)).toEqual([]);
    expect(dueReminders(tasks, { a: "x", b: "x" }, 630)).toEqual([]);
  });
});

describe("pragueNow", () => {
  it("zimní čas UTC+1", () => {
    expect(pragueNow(new Date("2026-12-07T09:40:00Z"))).toEqual({ day: "2026-12-07", minute: 640 });
  });
});
