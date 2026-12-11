import { expect, test } from "vitest";
import { salutation } from "../salutation";

test("oslovení jménem (Lucie 7. 12. 2026)", () => {
  expect(salutation("Monika Jandová")).toBe("Dobrý den, paní Jandová,");
  expect(salutation("Marek Složil")).toBe("Dobrý den, pane Složile,");
  expect(salutation("Jiří Valenta")).toBe("Dobrý den, pane Valento,");
  expect(salutation("Petr Novák")).toBe("Dobrý den, pane Nováku,");
  expect(salutation("Milan Kašpárek")).toBe("Dobrý den, pane Kašpárku,");
  expect(salutation("Tomáš Stančík")).toBe("Dobrý den, pane Stančíku,");
  expect(salutation("Jan Kovář")).toBe("Dobrý den, pane Kováři,");
  expect(salutation("Pavel Nový")).toBe("Dobrý den, pane Nový,");
  expect(salutation("Lucie Krejčí")).toBe("Dobrý den, paní Krejčí,");
  expect(salutation("Anastasia (AnsoCafé)")).toBe("Dobrý den,");
  expect(salutation(null)).toBe("Dobrý den,");
  expect(salutation("pan Valenta")).toBe("Dobrý den,");
});

test("název podniku nedá oslovení (Lucie 11. 12. 2026)", () => {
  {
    expect(salutation("Lost & Found")).toBe("Dobrý den,");
    expect(salutation("Kavárna Dobrá")).toBe("Dobrý den,");
    expect(salutation("Iurii Golanov")).toBe("Dobrý den, pane Golanove,");
  }
});
