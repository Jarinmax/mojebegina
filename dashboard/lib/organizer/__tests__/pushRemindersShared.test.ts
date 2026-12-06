import { describe, expect, it } from "vitest";
import { blockKey, dueBlocks, dueReminders, parseStartMinutes, pragueNow } from "../pushRemindersShared";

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

describe("dueBlocks (hodinové bloky)", () => {
  const tasks = [
    { id: "a", text: "Potvrdit fakturu", time: "10:00, 3 min", blok: true },
    { id: "b", text: "Zaplatit VoZP", time: "10:00, 5 min", blok: true },
    { id: "c", text: "Hovor Milan", time: "10:00" },
  ];
  it("jedno pípnutí za blok, ne za každý úkol", () => {
    const r = dueBlocks(tasks, {}, 600);
    expect(r).toHaveLength(1);
    expect(r[0].title).toBe("⏰ Blok 10:00: 2 krátké úkoly (cca 10 min)");
    expect(r[0].body).toBe("Potvrdit fakturu · Zaplatit VoZP");
  });
  it("odložený blok pípne v novém čase", () => {
    expect(dueBlocks(tasks, {}, 600, { "10:00": "10:30" })).toHaveLength(0);
    const r = dueBlocks(tasks, {}, 630, { "10:00": "10:30" });
    expect(r[0].logId).toBe("blok-10:00-10:30");
  });
  it("hotové úkoly se nepočítají; klíč bez nuly", () => {
    expect(dueBlocks(tasks, { a: 1, b: 1 }, 600)).toHaveLength(0);
    expect(blockKey("09:00 doma")).toBe("9:00");
  });
});
