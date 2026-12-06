import { describe, expect, it } from "vitest";
import { orderPushText } from "../pushOrdersShared";

describe("orderPushText", () => {
  it("číslo, zákazník, položky a termín", () => {
    const r = orderPushText({
      orderNumber: 1234,
      customer: "Café Academia",
      items: [{ name: "Dýňová polévka 3 l", quantity: 2 }],
      deadline: new Date("2026-12-11T10:00:00Z"),
      payLater: false,
    });
    expect(r.title).toBe("🧾 Nová objednávka k výrobě č. 1234");
    expect(r.body).toBe("Café Academia · 2× Dýňová polévka 3 l · vyrobit a odeslat do 11. 12.");
  });
  it("víc než 3 položky se zkrátí, platba při předání", () => {
    const r = orderPushText({
      orderNumber: null,
      customer: "X",
      items: [1, 2, 3, 4, 5].map((n) => ({ name: `P${n}`, quantity: 1 })),
      deadline: null,
      payLater: true,
    });
    expect(r.title).toBe("🧾 Nová objednávka k výrobě");
    expect(r.body).toBe("X · 1× P1, 1× P2, 1× P3 a další (2) · platí při předání");
  });
});
