// Kontrola e-mailu obchodníka přes asistenta — co se neodešle a na co upozornit.
import { describe, expect, it } from "vitest";
import { checkSellerEmail } from "../sellerEmailCheck";

const ok = "Dobrý den,\n\nděkuji za dnešní hovor. Ve čtvrtek dopoledne vám přivezu vzorky polévek na ochutnávku.";

describe("checkSellerEmail", () => {
  it("korektní e-mail zákazníkovi projde bez problémů i varování", () => {
    expect(checkSellerEmail({ subject: "Vzorky Begina ve čtvrtek", body: ok, toTeam: false })).toEqual({ problems: [], warnings: [] });
  });

  it("nedokončený text, vlastní podpis, velká písmena a prázdný předmět se neodešlou", () => {
    expect(checkSellerEmail({ subject: "Vzorky", body: "Dobrý den paní [jméno], posílám nabídku pro vaši kavárnu.", toTeam: false }).problems).toEqual([
      "V textu zůstal nedoplněný údaj „[jméno]“ — doplň ho.",
    ]);
    expect(checkSellerEmail({ subject: "Vzorky", body: `${ok}\n\nS pozdravem\nJarda`, toTeam: false }).problems[0]).toMatch(/vlastní pozdrav a podpis/);
    expect(checkSellerEmail({ subject: "Vzorky", body: "DOBRÝ DEN, POSÍLÁM NABÍDKU PRO VAŠI KAVÁRNU HNED TEĎ.", toTeam: false }).problems).toContain("Text je celý velkými písmeny.");
    expect(checkSellerEmail({ subject: "", body: ok, toTeam: false }).problems).toContain("Chybí předmět.");
    expect(checkSellerEmail({ subject: "Pro XY", body: ok, toTeam: false }).problems[0]).toMatch(/„XY“/);
  });

  it("u zákazníka upozorní na slevu, cenu, tykání, chybějící oslovení a interní informace", () => {
    const w = checkSellerEmail({ subject: "Nabídka", body: "posílám ti slevu 10 % a cenu 499 Kč, receptura je naše.", toTeam: false }).warnings;
    expect(w).toEqual([
      "Chybí oslovení na začátku (např. „Dobrý den, …“).",
      "Zákazníkovi se vyká — text vypadá, že tyká.",
      "Zmiňuje slevu / akci / zdarma — slevu musí předem schválit vedení (Jarin, Lucie).",
      "Obsahuje cenu — ověř, že odpovídá ceníku na begina.cz.",
      "Zmiňuje interní informace (receptura, nákupní cena, marže, provize, odměny) — zákazníkovi je neposílej.",
    ]);
  });

  it("kolegům se smí tykat a nemusí se oslovovat", () => {
    expect(checkSellerEmail({ subject: "Vzorky na čtvrtek", body: "Jarine, potřeboval bych na čtvrtek 10 vzorků zázvorového sirupu.", toTeam: true })).toEqual({ problems: [], warnings: [] });
  });
});
