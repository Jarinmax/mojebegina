// Znění obchodních podmínek a jejich PDF: uchování znění platného při
// objednávce (neměnné otisky), formulář pro odstoupení, deterministické
// a čitelné PDF, trvalé adresy ke stažení.
import { describe, expect, it, vi } from "vitest";
import { PDFDocument } from "pdf-lib";
import {
  CURRENT_TERMS,
  LEGACY_TERMS,
  TERMS_VERSIONS,
  findTermsVersion,
  termsPdfFilename,
  termsPdfPath,
  termsVersionForOrder,
} from "../content/termsVersions";
import { WITHDRAWAL_FORM_SENTENCE } from "../content/obchodniPodminky";
import { termsPdf, termsPlainText, termsTextSha256, withdrawalFormPlainText } from "../legal/termsPdf";
import { publicEshopPath, route } from "@/lib/site/routing";

vi.mock("server-only", () => ({}));

/**
 * Otisky VŠECH znění, která kdy platila. Změna už platného znění = selhání:
 * zákazníci s ním souhlasili a jejich objednávky na něj odkazují. Nový text
 * patří do NOVÉHO znění (termsVersions.ts) s vlastním datem účinnosti — sem
 * se pak doplní jeho otisky.
 */
const FROZEN: Record<string, { text: string; pdf: string }> = {
  "2026-09-22": {
    text: "0b63a137c058a96afb212504bd41c79d68a828c2e932b44471a0380e64d40505",
    pdf: "551b7c877b446b258a310b8a145ffbcad42279e0b9f4c93d61f49c2f5369c6c0",
  },
  "2026-10-27": {
    text: "a876d0fd64c2e78edcb47de662f5f21cee336bed92ba487d9da6f6bd4260ae85",
    pdf: "3d6697668cfb642afc9873f342c9a5fd028317f3df0ce66b2fb0ab46a0a7ebda",
  },
  "2026-11-06": {
    text: "e715d45f08811efe6606a682b24fb2bb17801ba0571dd93bd73d5b3bbdfa4a2c",
    pdf: "7928be8402b56b88a885f0425645e0b16521c6dc84c642bbafae4eb9787b5eca",
  },
  "2026-11-08": {
    text: "3a7b5efd4fda223d68a41889cb91ac3cc7f25523c587521da4125bc4ade6004b",
    pdf: "8a3e01f88f7b2e1c3b895a8c4e2c41044834f47d45d6efde6220b22739867cd6",
  },
  "2026-11-17": {
    text: "81a19c9b6a9418bf815f2553faa5c92c07a39a04006740be91dbbf93c35ed206",
    pdf: "a056f9f8190886c44f26e813b694af687333feb84cca074f8198b34c1b8c966c",
  },
  "2026-11-18": {
    text: "f6f005d9ddcad0a3aadf23ea73c9cd4eec9e23947e1321fa002224ca0b77d3c2",
    pdf: "2820558875df035ab9ca37d0c7d3ff72dcf4617171fd29e10b542b06b331f651",
  },
  "2026-12-12": {
    text: "e6c0b66debd23ddb2d667aefe467888538949fcef25c5b6379d9e4a21695d2ec",
    pdf: "2f59c8e95f9ef8d71a16ff07455aca1ef860fd49f8d20959de68213dd6e5c2df",
  },
};

describe("znění obchodních podmínek", () => {
  it("id = datum účinnosti, vzestupně, jedinečná; platné = poslední, bez záznamu = první", () => {
    const ids = TERMS_VERSIONS.map((v) => v.id);
    expect(ids).toEqual([...ids].sort());
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(CURRENT_TERMS).toBe(TERMS_VERSIONS[TERMS_VERSIONS.length - 1]);
    expect(LEGACY_TERMS.id).toBe("2026-09-22");
    expect(CURRENT_TERMS.withWithdrawalForm).toBe(true);
  });

  it("každé znění má zapsaný otisk textu i PDF a otisky sedí (už platné znění se nemění)", async () => {
    expect(Object.keys(FROZEN)).toEqual(TERMS_VERSIONS.map((v) => v.id));
    for (const version of TERMS_VERSIONS) {
      expect(termsTextSha256(version), `text ${version.id}`).toBe(FROZEN[version.id].text);
      expect((await termsPdf(version)).sha256, `PDF ${version.id}`).toBe(FROZEN[version.id].pdf);
    }
  });

  it("1. znění je beze změny proti dodanému textu: bez formuláře, účinnost 22. září 2026", () => {
    const text = termsPlainText(LEGACY_TERMS);
    expect(text).toContain("Tyto obchodní podmínky jsou platné a účinné od 22. září 2026.");
    expect(text).not.toContain("Vzorový formulář");
    expect(text).not.toContain(WITHDRAWAL_FORM_SENTENCE);
  });

  it("2. znění (27. 10. 2026) beze změny: věta v čl. VII a formulář s adresou sídla", () => {
    const v2 = findTermsVersion("2026-10-27")!;
    expect(v2.edition).toBe(2);
    const text = termsPlainText(v2);
    expect(text).toContain(WITHDRAWAL_FORM_SENTENCE);
    expect(text).toContain("Adresát: Jaroslav Viner, Mostecká 273/21, 118 00 Praha 1, IČO: 74337297, e-mail: info@begina.cz");
  });

  it("7. vydání (Lucie 12. 12. 2026): Zásilkovna u sirupů, odeslání do 5 pracovních dnů, Slovensko s vlastní dopravou", () => {
    expect(CURRENT_TERMS.edition).toBe(7);
    const text = termsPlainText(CURRENT_TERMS);
    expect(text).toContain("přes Zásilkovnu na výdejní místo v České republice");
    expect(text).toContain("nejpozději však do pěti pracovních dnů od připsání platby");
    expect(text).toContain("chlazenou přepravu CoolBalík si kupující objedná a zaplatí sám přímo dopravci");
    expect(text).not.toContain("kupující ji vidí před odesláním objednávky");
    expect(termsPlainText(findTermsVersion("2026-11-18")!)).toContain("kupující ji vidí před odesláním objednávky");
  });

  it("6. vydání a novější: hodnocení zákazníků v čl. II", () => {
    expect(CURRENT_TERMS.edition).toBeGreaterThanOrEqual(6);
    expect(termsPlainText(CURRENT_TERMS)).toContain("Hodnocení mohou psát jen zákazníci, kteří produkt zakoupili na begina.cz. Ověřujeme to podle čísla objednávky.");
    expect(termsPlainText(findTermsVersion("2026-11-17")!)).not.toContain("Hodnocení mohou psát");
  });

  it("5. vydání a novější: doručení na Slovensko v čl. VI", () => {
    expect(CURRENT_TERMS.edition).toBeGreaterThanOrEqual(5);
    const current = termsPlainText(CURRENT_TERMS);
    expect(termsPlainText(findTermsVersion("2026-11-17")!)).toContain("také na území Slovenské republiky. Na Slovensko prodávající nedoručuje alkoholické nápoje.");
    expect(current).toContain("Slovenské republiky, s výjimkou alkoholických nápojů");
    expect(current).toContain("není tím dotčena ochrana, kterou mu poskytují předpisy státu jeho bydliště");
    expect(termsPlainText(findTermsVersion("2026-11-08")!)).not.toContain("Slovenské republiky");
  });

  it("4. vydání a novější: online odstoupení tlačítkem v čl. VII (§ 1830a OZ)", () => {
    expect(CURRENT_TERMS.edition).toBeGreaterThanOrEqual(4);
    const text = termsPlainText(CURRENT_TERMS);
    expect(text).toContain("online tlačítkem „Odstoupit od smlouvy“ na stránce www.begina.cz/odstoupeni-od-smlouvy");
    expect(text).toContain("tlačítkem „Potvrdit odstoupení od smlouvy“");
    expect(text).toContain("s jeho obsahem a datem a časem odeslání");
    // zbytek jako 3. vydání
    expect(text.replace(/online tlačítkem[^\n]*\n/, "")).toContain("e-mailem na adresu info@begina.cz,");
  });

  it("3. vydání (6. 11. 2026): sídlo odlišené od doručovací adresy ve Viticích, nový čl. VII, formulář s adresou ve Viticích", () => {
    const v3 = findTermsVersion("2026-11-06")!;
    expect(v3.edition).toBe(3);
    const text = termsPlainText(v3);
    expect(text).toContain(`Tyto obchodní podmínky jsou platné a účinné od ${v3.effectiveLabel}.`);
    // čl. I: sídlo a fakturační adresa vs. doručovací adresa
    expect(text).toContain("sídlo a fakturační adresa: Mostecká 273/21, 118 00 Praha 1");
    expect(text).toContain("Adresa pro doručování odstoupení od smlouvy, reklamací a vraceného zboží (provozovna):");
    expect(text).toContain("Jaroslav Viner – Zahradní Bistro Begina");
    expect(text).toContain("Vitice 119, 281 06 Vitice (okr. Kolín)");
    // čl. VII: výjimky podle § 1837, žádný plošný zákaz, odlišení od reklamace
    expect(text).toContain("§ 1837 písm. e) občanského zákoníku");
    expect(text).toContain("§ 1837 písm. g) občanského zákoníku");
    expect(text).toContain("prodávající nevylučuje vrácení všech potravin plošně");
    expect(text).toContain("Odstoupení od smlouvy bez udání důvodu není reklamace.");
    expect(text).toContain("Použití formuláře není podmínkou odstoupení od smlouvy.");
    expect(text).toContain("Zboží nezasílejte na dobírku ani na adresu sídla.");
    expect(text).not.toContain("písemně na adrese prodávajícího");
    // čl. VIII: reklamace na doručovací adresu
    expect(text).toContain(
      "písemně nebo osobně na doručovací adrese: Jaroslav Viner – Zahradní Bistro Begina (areál Zahradnictví Jandl), Vitice 119, 281 06 Vitice (okr. Kolín)."
    );
    const form = text.slice(text.indexOf("Příloha: Vzorový formulář pro odstoupení od smlouvy"));
    for (const line of [
      "(vyplňte tento formulář a pošlete jej zpět pouze v případě, že chcete odstoupit od smlouvy)",
      "Oznámení o odstoupení od smlouvy",
      "Adresát: Jaroslav Viner – Zahradní Bistro Begina (areál Zahradnictví Jandl), Vitice 119, 281 06 Vitice (okr. Kolín), e-mail: info@begina.cz; sídlo: Mostecká 273/21, 118 00 Praha 1, IČO: 74337297",
      "Oznamuji/oznamujeme (*), že tímto odstupuji/odstupujeme (*) od smlouvy o nákupu tohoto zboží (název výrobku, balení, počet kusů):",
      "Číslo objednávky (nepovinné):",
      "Datum objednání:",
      "Datum obdržení (převzetí) zboží:",
      "Jméno a příjmení spotřebitele/spotřebitelů:",
      "Adresa spotřebitele/spotřebitelů:",
      "Podpis spotřebitele/spotřebitelů (pouze pokud je tento formulář zasílán na listině):",
      "Datum:",
      "(*) Nehodící se škrtněte nebo údaje doplňte.",
      "Použití tohoto formuláře není podmínkou odstoupení od smlouvy",
    ]) {
      expect(form, line).toContain(line);
    }
  });

  it("znění k objednávce: zapsané id; bez záznamu nebo s neznámým id 1. znění", () => {
    expect(termsVersionForOrder(CURRENT_TERMS.id)).toBe(CURRENT_TERMS);
    expect(termsVersionForOrder("2026-09-22")).toBe(LEGACY_TERMS);
    expect(termsVersionForOrder(null)).toBe(LEGACY_TERMS);
    expect(termsVersionForOrder("2099-01-01")).toBe(LEGACY_TERMS);
    expect(findTermsVersion("../../etc/passwd")).toBeNull();
    expect(findTermsVersion("2026-10-27.pdf")).toBeNull();
  });
});

describe("PDF obchodních podmínek", () => {
  it("deterministické: stejné znění = stejné bajty i po novém načtení modulu", async () => {
    const first = await termsPdf(CURRENT_TERMS);
    vi.resetModules();
    const fresh = await import("../legal/termsPdf");
    const freshVersions = await import("../content/termsVersions");
    const second = await fresh.termsPdf(freshVersions.CURRENT_TERMS);
    expect(Buffer.from(second.bytes).equals(Buffer.from(first.bytes))).toBe(true);
  });

  it("platné PDF: hlavička, metadata, vložený font s češtinou, formulář na poslední straně", async () => {
    const pdf = await termsPdf(CURRENT_TERMS);
    expect(pdf.filename).toBe(`obchodni-podminky-begina-${CURRENT_TERMS.id}.pdf`);
    expect(Buffer.from(pdf.bytes).subarray(0, 5).toString("latin1")).toBe("%PDF-");
    expect(Buffer.from(pdf.contentBase64, "base64").equals(Buffer.from(pdf.bytes))).toBe(true);
    expect(pdf.bytes.length).toBeLessThan(200_000);
    const doc = await PDFDocument.load(pdf.bytes, { updateMetadata: false });
    expect(doc.getTitle()).toBe(`Obchodní podmínky e-shopu Begina.cz (znění účinné od ${CURRENT_TERMS.effectiveLabel})`);
    expect(doc.getSubject()).toContain("vzorového formuláře pro odstoupení");
    expect(doc.getPageCount()).toBeGreaterThanOrEqual(4);
    const raw = Buffer.from(pdf.bytes).toString("latin1");
    expect(raw).toContain("/FontFile2"); // font je vložený (ne jen odkaz) — čte se všude stejně
    expect(raw).toContain("BeginaPDFSans-Regular");
    expect(raw).toContain("BeginaPDFSans-Bold");
    expect(raw).not.toMatch(/Liberation/); // upravený font nesmí nést vyhrazené jméno (OFL)
  });

  it("1. znění má svoje PDF (bez formuláře) — i starší objednávka dostane přesně svoje znění", async () => {
    const pdf = await termsPdf(LEGACY_TERMS);
    expect(pdf.filename).toBe("obchodni-podminky-begina-2026-09-22.pdf");
    const doc = await PDFDocument.load(pdf.bytes, { updateMetadata: false });
    expect(doc.getSubject()).toBe("Obchodní podmínky");
    expect(pdf.sha256).not.toBe((await termsPdf(CURRENT_TERMS)).sha256);
  });
});

describe("PDF ke stažení: /obchodni-podminky/<znění>.pdf", () => {
  const call = async (soubor: string) => {
    const { GET } = await import("@/app/eshop/obchodni-podminky/[soubor]/route");
    return GET(new Request(`https://begina.cz/obchodni-podminky/${soubor}`), {
      params: Promise.resolve({ soubor }),
    } as RouteContext<"/eshop/obchodni-podminky/[soubor]">);
  };

  it("každé znění: 200, application/pdf, otisk v hlavičce, trvalá cache", async () => {
    for (const version of TERMS_VERSIONS) {
      const response = await call(`${version.id}.pdf`);
      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toBe("application/pdf");
      expect(response.headers.get("x-content-sha256")).toBe(FROZEN[version.id].pdf);
      expect(response.headers.get("cache-control")).toContain("immutable");
      expect(response.headers.get("content-disposition")).toContain(termsPdfFilename(version));
    }
  });

  it("formulář pro odstoupení: samostatné PDF na jednu stranu A4 s adresou ve Viticích", async () => {
    const response = await call("formular-pro-odstoupeni-od-smlouvy.pdf");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(response.headers.get("content-disposition")).toContain("formular-pro-odstoupeni-od-smlouvy-begina.pdf");
    const bytes = new Uint8Array(await response.arrayBuffer());
    const doc = await PDFDocument.load(bytes, { updateMetadata: false });
    expect(doc.getPageCount()).toBe(1);
    expect(doc.getTitle()).toBe("Vzorový formulář pro odstoupení od smlouvy — Begina.cz");
    const text = withdrawalFormPlainText(CURRENT_TERMS);
    expect(text).toContain("Vitice 119, 281 06 Vitice (okr. Kolín), e-mail: info@begina.cz");
    expect(text).toContain("Datum obdržení (převzetí) zboží:");
    expect(text).toContain("Použití tohoto formuláře není podmínkou odstoupení od smlouvy");
    expect(publicEshopPath("/obchodni-podminky/formular-pro-odstoupeni-od-smlouvy.pdf")).toBe(
      "/eshop/obchodni-podminky/formular-pro-odstoupeni-od-smlouvy.pdf"
    );
    expect(publicEshopPath("/odstoupeni-od-smlouvy")).toBe("/eshop/odstoupeni-od-smlouvy");
  });

  it("neznámé znění nebo jiný soubor → 404", async () => {
    for (const soubor of ["2099-01-01.pdf", "2026-10-27", "2026-10-27.txt", "..%2F..%2Fetc.pdf"]) {
      expect((await call(soubor)).status, soubor).toBe(404);
    }
  });

  it("begina.cz: adresa PDF se přepíše na route handler; jiné tvary ne", () => {
    expect(publicEshopPath(termsPdfPath(CURRENT_TERMS))).toBe(`/eshop/obchodni-podminky/${CURRENT_TERMS.id}.pdf`);
    expect(route({ host: "begina.cz", pathname: termsPdfPath(CURRENT_TERMS), search: "", method: "GET" }, {})).toEqual({
      kind: "rewrite",
      path: `/eshop/obchodni-podminky/${CURRENT_TERMS.id}.pdf`,
    });
    expect(publicEshopPath("/obchodni-podminky/neco.pdf")).toBeNull();
    expect(publicEshopPath("/obchodni-podminky/2026-10-27.pdf/x")).toBeNull();
  });
});
