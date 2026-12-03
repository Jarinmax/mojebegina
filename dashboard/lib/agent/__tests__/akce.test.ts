import { describe, expect, it } from "vitest";
import { AKCE_DEFINITION, listAkce, parseAkce } from "../mcp/akce";

const def = (name: string, readOnly = true) => ({
  name,
  title: name,
  description: `popis ${name}`,
  inputSchema: { type: "object" },
  annotations: { readOnlyHint: readOnly, destructiveHint: false, idempotentHint: readOnly, openWorldHint: false },
});

describe("begina_akce", () => {
  it("parse: akce a parametry", () => {
    expect(parseAkce({ akce: "jarda_add_task", parametry: { title: "x" } })).toEqual({ akce: "jarda_add_task", parametry: { title: "x" } });
    expect(parseAkce({ akce: "seznam" })).toEqual({ akce: "seznam", parametry: {} });
    expect(parseAkce({})).toHaveProperty("error");
    expect(parseAkce({ akce: "begina_akce" })).toHaveProperty("error");
    expect(parseAkce({ akce: "x", parametry: [1] })).toHaveProperty("error");
  });
  it("seznam: bez sebe sama, s filtrem a příznakem zápisu", () => {
    const out = listAkce([AKCE_DEFINITION, def("get_price_list"), def("jarda_add_task", false)]);
    expect(out.akce.map((a) => a.akce)).toEqual(["get_price_list", "jarda_add_task"]);
    expect(out.akce[1].zapis).toBe(true);
    expect(listAkce([def("get_price_list"), def("jarda_add_task", false)], "jarda").pocet).toBe(1);
  });
});
