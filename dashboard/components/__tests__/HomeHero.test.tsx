// @vitest-environment jsdom
// Úvod e-shopu podle návrhu 8. 11. 2026: texty, dvě funkční tlačítka na
// kategorie, skutečná fotografie (žádná krabice), bez slova „poctivé“.
import { existsSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

vi.mock("next/image", () => ({
  // eslint-disable-next-line @next/next/no-img-element, @typescript-eslint/no-explicit-any
  default: ({ priority: _p, ...props }: any) => <img {...props} />,
}));

import HomeHero, { HERO_PHOTO } from "../eshop/HomeHero";
import { HOME_CATEGORIES } from "@/lib/eshop/homeNav";

afterEach(() => cleanup());

describe("úvod e-shopu", () => {
  it("texty a odkazy nové úvodní stránky (28. 11. 2026)", () => {
    render(<HomeHero />);
    const text = (s: string | null) => (s ?? "").replace(/\u00a0/g, " ");
    const h1 = screen.getByRole("heading", { level: 1 });
    expect(text(h1.textContent)).toBe("Hotové polévky a nápoje do kavárny i domů");
    const body = text(document.body.textContent);
    expect(body).toContain("Polévku stačí ohřát. Z našich bylinkových sirupů si připravíte limonádu i horký nápoj.");
    expect(screen.getByRole("link", { name: /Pro kavárny a bistra/ }).getAttribute("href")).toBe("/eshop/pro-kavarny");
    expect(screen.getByRole("link", { name: /Nakoupit domů/ }).getAttribute("href")).toBe("/eshop/nakupuji-domu");
    // dvě tlačítka, nic dalšího
    expect(screen.getAllByRole("link")).toHaveLength(5); // 2 tlačítka + 3 odkazy pro stálé zákazníky (29. 11. 2026)
    expect(body).not.toMatch(/Bez vaření|hosté to pochválí/);
    // 30. 11. 2026: na fotce je begina, ne krabice → věta o krabici pod fotkou už není
    expect(body).not.toContain("Krabici k begině si můžete přikoupit");
    expect(body).not.toMatch(/poctiv|bag-in-box|dovážíme/i);
  });

  it.skip("rychlý nákup: Vybrat polévku a Objevit sirupy (odebráno 22. 11. 2026 — dělají to dlaždice kategorií)", () => {
    render(<HomeHero />);
    expect(screen.getByRole("link", { name: /Vybrat polévku/ }).getAttribute("href")).toBe("/eshop/kategorie/polevky");
    expect(screen.getByRole("link", { name: "Objevit sirupy" }).getAttribute("href")).toBe("/eshop/kategorie/sirupy");
    const slugs = HOME_CATEGORIES.map((c) => c.slug);
    expect(slugs).toContain("polevky");
    expect(existsSync(path.join(__dirname, "../../app/eshop/kategorie/[slug]/page.tsx"))).toBe(true);
  });

  it("fotografie úvodu (v15, 28. 11. 2026) v plném poměru, existuje v public", () => {
    render(<HomeHero />);
    const img = screen.getByRole("img", { name: HERO_PHOTO.alt });
    expect(img.getAttribute("src")).toBe("/eshop/hero/dynova-z-beginy-kavarna-v19.webp");
    expect(HERO_PHOTO.width / HERO_PHOTO.height).toBeCloseTo(1672 / 933);
    expect(img.className).toContain("h-auto");
    // od v13 (19. 11. 2026) je fotka v rámečku se zaoblenými rohy, ale nikdy se neořezává
    // na mobilu celá fotka (h-auto); na počítači nižší pruh 26rem s ořezem jen nahoře a dole (Lucie 28. 11. 2026)
    expect(img.className).not.toMatch(/object-cover/);
    expect(img.className).toContain("lg:rounded-2xl");
    expect(existsSync(path.join(__dirname, "../../public", HERO_PHOTO.src))).toBe(true);
  });
});
