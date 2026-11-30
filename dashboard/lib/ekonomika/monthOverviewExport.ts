// Měsíc v kostce — export do Excelu a PDF (Lucie 30. 11. 2026).
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import * as XLSX from "xlsx";
import { MONTH_NAMES, formatCzDate } from "./economy";
import type { MonthOverview } from "./monthOverviewData";
import { BEGINA_PDF_SANS_BOLD, BEGINA_PDF_SANS_REGULAR } from "@/lib/eshop/legal/fonts/beginaPdfSans";

const kc = (hal: number) => Math.round(hal) / 100;
const title = (d: MonthOverview) => `${MONTH_NAMES[d.month - 1]} ${d.year}`;
const nextName = (d: MonthOverview) => MONTH_NAMES[d.month % 12];

export function monthOverviewXlsx(d: MonthOverview): Uint8Array {
  const wb = XLSX.utils.book_new();
  const summary: (string | number)[][] = [
    [`Měsíc v kostce – ${title(d)}`],
    [],
    ["Příjmy (Kč)", kc(d.incomeHal)],
    ["Náklady (Kč)", kc(d.costHal)],
    ["Rozdíl (Kč)", kc(d.incomeHal - d.costHal)],
    ["Zisk Beginy (Kč)", d.profit ? Math.round(d.profit.profitKc) : ""],
    [],
    ["PŘÍJMY podle skupin", "Kč"],
    ...d.income.map((g) => [g.label, kc(g.totalHal)]),
    ["Begina – zboží bez dopravy", kc(d.begina.goodsHal)],
    ["Begina – doprava", kc(d.begina.shippingHal)],
    [],
    ["NÁKLADY podle skupin", "Kč"],
    ...d.costs.map((g) => [g.label, kc(g.totalHal)]),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summary), "Souhrn");

  // Lucie 30. 11.: příjmy a náklady zvlášť, ne v jedné tabulce
  for (const [sheet, groups] of [["Příjmy", d.income], ["Náklady", d.costs]] as const) {
    const items: (string | number)[][] = [["Skupina", "Datum", "Protistrana", "Popis", "Číslo dokladu", "Kč"]];
    for (const g of groups) for (const r of [...g.rows].sort((a, b) => a.entryDate.localeCompare(b.entryDate))) items.push([g.label, formatCzDate(r.entryDate), r.counterparty ?? "", r.title, r.invoiceNumber ?? "", kc(r.amountHal)]);
    items.push(["Celkem", "", "", "", "", kc(groups.reduce((s, g) => s + g.totalHal, 0))]);
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(items), sheet);
  }

  const cust: (string | number)[][] = [["#", "Zákazník", "E-mail", "Faktur", "S dopravou (Kč)", "Zboží bez dopravy (Kč)", "Doprava (Kč)", `Úroveň na ${nextName(d)}`]];
  d.customers.forEach((c, i) => cust.push([i + 1, c.name, c.email ?? "", c.invoices.length, Math.round(c.totalKc), Math.round(c.goodsKc), Math.round(c.shippingKc), c.tier]));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(cust), "Zákazníci");

  const prod: (string | number)[][] = [["#", "Produkt", "Balení", "Kusů", "Tržba (Kč)"]];
  d.products.forEach((p, i) => prod.push([i + 1, p.product, p.pack, p.quantity, Math.round(p.totalKc)]));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(prod), "Produkty");

  return new Uint8Array(XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer);
}

const fmt = (v: number) => `${Math.round(v).toLocaleString("cs-CZ").replace(/ /g, " ")} Kč`;

/** cast = jen jedna tabulka (Lucie 30. 11.: Zákazníci / Prodané produkty samostatně do PDF). */
export type PdfPart = "zakaznici" | "produkty";
export async function monthOverviewPdf(d: MonthOverview, cast?: PdfPart): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const regular = await doc.embedFont(Buffer.from(BEGINA_PDF_SANS_REGULAR, "base64"), { subset: true });
  const bold = await doc.embedFont(Buffer.from(BEGINA_PDF_SANS_BOLD, "base64"), { subset: true });
  const have = new Set(regular.getCharacterSet());
  const safe = (s: string) => [...s].map((ch) => (/\s/.test(ch) || have.has(ch.codePointAt(0)!) ? ch : ch === "×" ? "x" : "?")).join("");
  doc.setTitle(`Měsíc v kostce – ${title(d)}`);
  doc.setProducer("MojeBegina");

  const W = 595.28, H = 841.89, M = 40;
  let page: PDFPage = doc.addPage([W, H]);
  let y = H - M;
  const ensure = (h: number) => {
    if (y - h < M) {
      page = doc.addPage([W, H]);
      y = H - M;
    }
  };
  const text = (s: string, x: number, size: number, font: PDFFont = regular, right = false, color = rgb(0.13, 0.13, 0.13)) => {
    const t = safe(s);
    const w = font.widthOfTextAtSize(t, size);
    page.drawText(t, { x: right ? x - w : x, y, size, font, color });
  };
  const fit = (s: string, font: PDFFont, size: number, max: number) => {
    let t = safe(s);
    while (t.length > 3 && font.widthOfTextAtSize(t, size) > max) t = t.slice(0, -2);
    return t === safe(s) ? t : `${t.trimEnd()}…`;
  };
  const heading = (s: string) => {
    ensure(80); // nadpis nezůstane sám dole na stránce
    y -= 16;
    text(s, M, 13, bold);
    y -= 20;
  };
  // tabulka: sloupce [šířka, zarovnání vpravo?]
  const table = (head: string[], cols: [number, boolean][], rows: string[][]) => {
    const row = (cells: string[], font: PDFFont, fill?: boolean) => {
      ensure(16);
      if (fill) page.drawRectangle({ x: M, y: y - 4, width: W - 2 * M, height: 15, color: rgb(0.18, 0.5, 0.51) });
      let x = M + 3;
      cells.forEach((c, i) => {
        const [w, right] = cols[i];
        const t = fit(c, font, 8.5, w - 6);
        text(t, right ? x + w - 6 : x, 8.5, font, right, fill ? rgb(1, 1, 1) : rgb(0.13, 0.13, 0.13));
        x += w;
      });
      y -= 15;
      if (!fill) page.drawLine({ start: { x: M, y: y + 10 }, end: { x: W - M, y: y + 10 }, thickness: 0.3, color: rgb(0.85, 0.85, 0.85) });
    };
    row(head, bold, true);
    rows.forEach((r) => row(r, regular));
  };

  const customersTable = () =>
    table(
      ["#", "Zákazník", "Faktur", "S dopravou", "Zboží", "Doprava", `Úroveň na ${nextName(d)}`],
      [[22, false], [150, false], [38, true], [66, true], [66, true], [58, true], [115, false]],
      d.customers.map((c, i) => [String(i + 1), c.name, String(c.invoices.length), fmt(c.totalKc), fmt(c.goodsKc), fmt(c.shippingKc), c.tier]),
    );
  const productsTable = () =>
    table(["#", "Produkt", "Balení", "Kusů", "Tržba"], [[22, false], [290, false], [60, false], [50, true], [93, true]], d.products.map((p, i) => [String(i + 1), p.product, p.pack, p.quantity.toLocaleString("cs-CZ"), fmt(p.totalKc)]));

  if (cast) {
    text(`${cast === "zakaznici" ? "Zákazníci" : "Prodané produkty"} – ${title(d)}`, M, 17, bold);
    y -= 22;
    const goods = d.customers.reduce((s, c) => s + c.goodsKc, 0);
    const invoices = d.customers.reduce((s, c) => s + c.invoices.length, 0);
    const sub =
      cast === "zakaznici"
        ? `${d.customers.length} zákazníků · ${invoices} faktur · zboží ${fmt(goods)} · s dopravou ${fmt(d.customers.reduce((s, c) => s + c.totalKc, 0))}`
        : `${d.products.length} produktů · ${d.products.reduce((s, p) => s + p.quantity, 0).toLocaleString("cs-CZ")} ks · tržba ${fmt(d.products.reduce((s, p) => s + p.totalKc, 0))}`;
    text(`Begina · podle faktur · ${sub}`, M, 9, regular, false, rgb(0.4, 0.4, 0.4));
    y -= 20;
    if (cast === "zakaznici") customersTable();
    else productsTable();
    y -= 8;
    ensure(14);
    text(
      cast === "zakaznici" ? "Úroveň počítá partnerský program jen z objednávek přes e-shop (zboží bez dopravy)." : "Ochutnávky zdarma a slevy nejsou v tabulce produktů (slevy jsou odečtené u zákazníků).",
      M, 8, regular, false, rgb(0.4, 0.4, 0.4),
    );
    return doc.save();
  }

  text(`Měsíc v kostce – ${title(d)}`, M, 17, bold);
  y -= 22;
  text("Begina · Jaroslav Viner · IČO 74337297", M, 9, regular, false, rgb(0.4, 0.4, 0.4));
  y -= 18;
  const diff = d.incomeHal - d.costHal;
  table(
    ["Příjmy", "Náklady", "Rozdíl", "Zisk Beginy"],
    [[128.8, true], [128.8, true], [128.8, true], [128.8, true]],
    [[fmt(d.incomeHal / 100), fmt(d.costHal / 100), `${diff > 0 ? "+" : ""}${fmt(diff / 100)}`, d.profit ? fmt(d.profit.profitKc) : "–"]],
  );

  heading("Příjmy");
  table(["Skupina", "Položek", "Kč"], [[355, false], [60, true], [100, true]], [
    ...d.income.map((g) => [g.label, String(g.rows.length), fmt(g.totalHal / 100)]),
    ["Begina – zboží bez dopravy / doprava", "", `${fmt(d.begina.goodsHal / 100)} / ${fmt(d.begina.shippingHal / 100)}`],
  ]);
  heading("Náklady");
  table(["Skupina", "Položek", "Kč"], [[355, false], [60, true], [100, true]], d.costs.map((g) => [g.label, String(g.rows.length), fmt(g.totalHal / 100)]));

  heading("Zákazníci");
  customersTable();

  heading("Prodané produkty");
  productsTable();

  // Lucie 30. 11.: jednotlivé příjmy a jednotlivé náklady zvlášť, náklady po skupinách
  const desc = (r: { counterparty: string | null; title: string }) => [r.counterparty, r.title && r.title !== "Faktura" ? r.title : null].filter(Boolean).join(" – ");
  heading("Jednotlivé příjmy");
  const incomeRows = d.income.flatMap((g) => g.rows).sort((a, b) => a.entryDate.localeCompare(b.entryDate));
  table(["Datum", "Klient / popis", "Kč"], [[70, false], [355, false], [90, true]], [...incomeRows.map((r) => [formatCzDate(r.entryDate), desc(r), fmt(r.amountHal / 100)]), ["", "Celkem", fmt(d.incomeHal / 100)]]);
  for (const g of d.costs) {
    heading(`Náklady – ${g.label}`);
    const rows = [...g.rows].sort((a, b) => a.entryDate.localeCompare(b.entryDate));
    table(["Datum", "Prodávající / co", "Kč"], [[70, false], [355, false], [90, true]], [...rows.map((r) => [formatCzDate(r.entryDate), desc(r), fmt(r.amountHal / 100)]), ["", "Celkem", fmt(g.totalHal / 100)]]);
  }

  return doc.save();
}
