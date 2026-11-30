import { describe, expect, it } from "vitest";
import { abandonedCartEmail, cleanDraftLines, draftIdFromRestoreToken, normalizeDraftEmail, restoreToken } from "../abandonedCart";

describe("opuštěný košík", () => {
  it("e-mail jen platný, malými písmeny", () => {
    expect(normalizeDraftEmail(" Jana@Example.CZ ")).toBe("jana@example.cz");
    expect(normalizeDraftEmail("jana@")).toBeNull();
    expect(normalizeDraftEmail(5)).toBeNull();
  });
  it("řádky jen sku + rozumné množství", () => {
    expect(cleanDraftLines([{ sku: "dynova-polevka", quantity: 2 }, { sku: "x y", quantity: 1 }, { sku: "a", quantity: 0 }, { sku: "b", quantity: 1.7 }, "nic"])).toEqual([
      { sku: "dynova-polevka", quantity: 2 },
      { sku: "b", quantity: 1 },
    ]);
    expect(cleanDraftLines(null)).toEqual([]);
  });
  it("odkaz na obnovení jde ověřit jen se stejným klíčem", () => {
    const id = "00000000-0000-4000-8000-000000000001";
    const token = restoreToken(id, "tajne");
    expect(draftIdFromRestoreToken(token, "tajne")).toBe(id);
    expect(draftIdFromRestoreToken(token, "jine")).toBeNull();
    expect(draftIdFromRestoreToken("nesmysl", "tajne")).toBeNull();
  });
  it("e-mail obsahuje položky, tlačítko a odhlášení", () => {
    const email = abandonedCartEmail({ customerName: "Jana Nováková", items: [{ name: "Dýňová polévka – 3 l", quantity: 1 }], restoreUrl: "https://begina.cz/kosik?obnovit=x", optoutUrl: "https://begina.cz/odhlaseni/y" });
    expect(email.subject).toBe("Váš košík na begina.cz na vás počká");
    expect(email.text).toContain("Dobrý den, paní Nováková,");
    expect(email.text).toContain("• Dýňová polévka – 3 l, 1×");
    expect(email.html).toContain("Dokončit objednávku");
    expect(email.html).toContain("Odhlásit se");
  });
});
