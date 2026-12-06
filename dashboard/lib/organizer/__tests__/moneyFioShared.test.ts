import { describe, expect, it } from "vitest";
import { expandMonth, settleFromFio, type MoneyDoc } from "../moneyFioShared";

const tx = (id: string, date: string, amountKc: number, text: string, vs: string | null = null) => ({ id, date, amountKc, vs, account: null, text });

describe("expandMonth", () => {
  it("rozvine pravidelnou platbu na měsíc", () => {
    const r = expandMonth([{ id: "spravce", text: "Správce", amount: 9000, repeat: { day: 3, from: "2027-01-01" } }], "2027-02");
    expect(r[0]).toMatchObject({ id: "spravce@2027-02", dueDate: "2027-02-03" });
    expect(expandMonth([{ id: "s", text: "S", amount: 1, repeat: { day: 3, from: "2027-01-01" } }], "2026-12")).toEqual([]);
    expect(expandMonth([{ id: "s", text: "S", amount: 1, repeat: { day: 31 } }], "2027-02")[0].dueDate).toBe("2027-02-28");
  });
});

describe("settleFromFio", () => {
  const doc: MoneyDoc = {
    items: [
      { id: "spravce-prosinec", text: "Správce prosinec", amount: 9000, dueDate: "2026-12-15", fio: { text: "insolvence" } },
      { id: "fillette-24", text: "FILLETTE 24", amount: 4000, dueDate: "2027-02-15", fio: { vs: "20260024" } },
      { id: "vozp", text: "VoZP", amount: 3306, repeat: { day: 1 }, fio: { vs: "7433729700" } },
      { id: "bez", text: "Bez Fio", amount: 100, dueDate: "2026-12-10" },
    ],
    paid: {},
  };
  it("odškrtne podle textu, VS a pravidelnou platbu; každý pohyb jen jednou", () => {
    const r = settleFromFio(doc, [tx("a", "2026-12-03", 9000, "Insolvence Jaroslav Viner"), tx("b", "2026-12-04", 4000, "FILLETTE", "20260024"), tx("c", "2026-12-01", 3306, "VoZP", "7433729700"), tx("d", "2026-12-05", 100, "Bez Fio")], ["2026-12"], "now");
    expect(Object.keys(r.doc.paid ?? {}).sort()).toEqual(["fillette-24", "spravce-prosinec", "vozp@2026-12"]);
    expect(r.ticked).toHaveLength(3);
    const again = settleFromFio(r.doc, [tx("a", "2026-12-03", 9000, "Insolvence Jaroslav Viner")], ["2026-12"], "now");
    expect(again.ticked).toHaveLength(0);
    expect(again.changed).toBe(false);
  });
  it("menší platba se sčítá a odškrtne až při plné částce", () => {
    const r1 = settleFromFio(doc, [tx("a", "2026-12-03", 7000, "Insolvence")], ["2026-12"], "now");
    expect(r1.doc.paid?.["spravce-prosinec"]).toBeUndefined();
    expect(r1.doc.fioPart?.["spravce-prosinec"]).toBe(7000);
    const r2 = settleFromFio(r1.doc, [tx("a", "2026-12-03", 7000, "Insolvence"), tx("e", "2026-12-10", 2000, "Insolvence")], ["2026-12"], "now");
    expect(r2.doc.paid?.["spravce-prosinec"]).toBe("now");
  });
  it("starou platbu z minulého měsíce k pravidelné nepočítá", () => {
    const r = settleFromFio(doc, [tx("c", "2026-11-28", 3306, "VoZP", "7433729700")], ["2026-12"], "now");
    expect(r.doc.paid?.["vozp@2026-12"]).toBeUndefined();
  });
});
