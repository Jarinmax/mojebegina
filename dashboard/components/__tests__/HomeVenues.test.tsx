// @vitest-environment jsdom
import { describe, expect, it, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import HomeVenues from "@/components/eshop/HomeVenues";

afterEach(() => cleanup());

describe("Kde nás ochutnáte", () => {
  it("do 4 podniků dlaždice bez karuselu a bez odkazu", () => {
    render(<HomeVenues venues={[{ name: "A", city: "X" }, { name: "B" }, { name: "C" }, { name: "D" }]} />);
    expect(screen.getByRole("heading", { name: "Kde nás ochutnáte" })).toBeTruthy();
    expect(screen.queryByTestId("venues-carousel")).toBeNull();
    expect(screen.queryByText("Zobrazit všechny podniky")).toBeNull();
  });
  it("od 5 podniků karusel, odkaz na všechny až nad 12 podniků (Lucie 1. 12. 2026)", () => {
    render(<HomeVenues venues={["A", "B", "C", "D", "E"].map((name) => ({ name }))} />);
    expect(screen.getByTestId("venues-carousel")).toBeTruthy();
    expect(screen.queryByText("Zobrazit všechny podniky")).toBeNull();
    cleanup();
    render(<HomeVenues venues={Array.from({ length: 13 }, (_, i) => ({ name: `P${i}` }))} />);
    expect(screen.getByRole("link", { name: "Zobrazit všechny podniky" }).getAttribute("href")).toBe("/eshop/pro-kavarny#vsechny-podniky");
  });
});
