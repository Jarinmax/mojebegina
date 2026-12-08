// Security Phase 9 — testy čisté logiky výběru aktivní role
// (resolveActiveRole, isSystemRole). Žádné cookies()/DB volání — přesně
// proto je tahle logika vytažená z authContext.ts do samostatného souboru
// bez "server-only" (stejný vzor jako adminAuth.ts/organizationAdminValidation.ts).
import { describe, expect, it } from "vitest";
import { isSystemRole, resolveActiveRole } from "../activeRole";

describe("resolveActiveRole — jedna role (zadání, bod 2: chování jako dnes)", () => {
  it("CUSTOMER only → aktivní CUSTOMER, žádný výběr, bez ohledu na cookie", () => {
    expect(resolveActiveRole(["CUSTOMER"], undefined)).toEqual({
      systemRole: "CUSTOMER",
      roleSelectionRequired: false,
    });
    expect(resolveActiveRole(["CUSTOMER"], "EXECUTIVE")).toEqual({
      systemRole: "CUSTOMER",
      roleSelectionRequired: false,
    });
  });

  it("EXECUTIVE only → aktivní EXECUTIVE, žádný výběr", () => {
    expect(resolveActiveRole(["EXECUTIVE"], undefined)).toEqual({
      systemRole: "EXECUTIVE",
      roleSelectionRequired: false,
    });
  });

  it("ADMIN only → aktivní ADMIN, žádný výběr", () => {
    expect(resolveActiveRole(["ADMIN"], undefined)).toEqual({
      systemRole: "ADMIN",
      roleSelectionRequired: false,
    });
  });

  it("podvržená cookie ADMIN u uživatele bez ADMIN role → ignorována, DENY (zůstává jeho jediná skutečná role)", () => {
    expect(resolveActiveRole(["CUSTOMER"], "ADMIN")).toEqual({
      systemRole: "CUSTOMER",
      roleSelectionRequired: false,
    });
  });

  it("podvržená cookie EXECUTIVE u CUSTOMER-only uživatele → ignorována, DENY", () => {
    expect(resolveActiveRole(["CUSTOMER"], "EXECUTIVE")).toEqual({
      systemRole: "CUSTOMER",
      roleSelectionRequired: false,
    });
  });
});

describe("resolveActiveRole — CUSTOMER + další role (zákaznická část zrušena 8. 12. 2026)", () => {
  it("CUSTOMER + EXECUTIVE → rovnou EXECUTIVE, bez výběru", () => {
    expect(resolveActiveRole(["CUSTOMER", "EXECUTIVE"], undefined)).toEqual({ systemRole: "EXECUTIVE", roleSelectionRequired: false });
  });
  it("stará cookie CUSTOMER se ignoruje", () => {
    expect(resolveActiveRole(["CUSTOMER", "EXECUTIVE"], "CUSTOMER")).toEqual({ systemRole: "EXECUTIVE", roleSelectionRequired: false });
  });
  it("ADMIN + CUSTOMER + EXECUTIVE → výběr jen mezi ADMIN a EXECUTIVE", () => {
    expect(resolveActiveRole(["ADMIN", "CUSTOMER", "EXECUTIVE"], "CUSTOMER").roleSelectionRequired).toBe(true);
    expect(resolveActiveRole(["ADMIN", "CUSTOMER", "EXECUTIVE"], "EXECUTIVE")).toEqual({ systemRole: "EXECUTIVE", roleSelectionRequired: false });
  });
  it("podvržená cookie ADMIN u CUSTOMER + EXECUTIVE → EXECUTIVE", () => {
    expect(resolveActiveRole(["CUSTOMER", "EXECUTIVE"], "ADMIN")).toEqual({ systemRole: "EXECUTIVE", roleSelectionRequired: false });
  });
});
describe("resolveActiveRole — okrajové vstupy", () => {
  it("prázdné grantedRoles je programátorská chyba, ne tichý fallback", () => {
    expect(() => resolveActiveRole([], undefined)).toThrow();
  });
});

describe("isSystemRole", () => {
  it("uznává jen skutečné role", () => {
    expect(isSystemRole("ADMIN")).toBe(true);
    expect(isSystemRole("EXECUTIVE")).toBe(true);
    expect(isSystemRole("CUSTOMER")).toBe(true);
    expect(isSystemRole("EMPLOYEE")).toBe(true);
  });

  it("odmítá neznámé/prázdné hodnoty", () => {
    expect(isSystemRole("SUPERUSER")).toBe(false);
    expect(isSystemRole("")).toBe(false);
    expect(isSystemRole(undefined)).toBe(false);
    expect(isSystemRole(null)).toBe(false);
  });
});
