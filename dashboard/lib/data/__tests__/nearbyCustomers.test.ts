import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/client", () => ({ db: {} }));
import { addressHasCity, normalizeCity } from "../nearbyCustomers";

describe("nearbyCustomers", () => {
  it("bez diakritiky a velikosti písmen", () => {
    expect(normalizeCity("Černčice")).toBe("cerncice");
  });
  it("najde město v adrese", () => {
    expect(addressHasCity("Hlavní 61, 250 90 Jirny – Nové Jirny", "jirny")).toBe(true);
    expect(addressHasCity("Klášterní 68, 285 05 Sázava", "Sázava")).toBe(true);
    expect(addressHasCity("Ovocný trh 572/11, 110 00 Praha 1", "Praha 6")).toBe(true);
  });
  it("nenajde jiné město s podobným začátkem", () => {
    expect(addressHasCity("Dlouhá 113, 254 01 Radlík-Jílové", "Jíloviště")).toBe(false);
    expect(addressHasCity("Klášterní 68, 285 05 Sázava", "Brod")).toBe(false);
  });
});
