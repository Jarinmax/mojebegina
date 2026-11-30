// Šarže → etiketa (Lucie 21. 11. 2026, krok 2): do hotové etikety složení
// (public/etikety/…) se dopíše číslo šarže a datum spotřeby za „Šarže:“
// a „Spotřebujte do:“. Řádek se najde v obrázku sám: je to poslední řádek
// textu nad logy (etikety mají jednotné rozvržení 1420 × 696 px).
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb } from "pdf-lib";
import sharp from "sharp";
import { ETIKETY_MANIFEST } from "@/lib/etikety/manifest";
import { BEGINA_PDF_SANS_BOLD } from "@/lib/eshop/legal/fonts/beginaPdfSans";
import { formatCzDate } from "./batches";

const FOLDERS: Record<string, (volumeMl: number) => string | null> = {
  polevky: (v) => (v === 3000 ? "polevky/slozeni" : v === 450 ? "polevky/slozeni-450ml" : v === 200 ? "polevky/slozeni-200ml" : null),
  caje: (v) => (v === 3000 ? "caje/slozeni" : v === 500 ? "caje/slozeni-500ml" : v === 250 ? "caje/slozeni-250ml" : null),
  "ovocne-napoje": (v) => (v === 3000 ? "ovocne-napoje/slozeni" : v === 500 ? "ovocne-napoje/slozeni-500ml" : null),
  sirupy: (v) => (v === 3000 ? "sirupy/3l" : v === 650 ? "sirupy/650ml" : v === 500 ? "sirupy/500ml" : v === 100 ? "sirupy/100ml" : null),
  koktejly: (v) => (v === 3000 ? "alkoholicke-koktejly/3l" : v === 500 ? "alkoholicke-koktejly/500ml" : v === 200 ? "alkoholicke-koktejly/200ml" : null),
};

const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** Cesta etikety složení (relativně k /etikety/), nebo null, když pro balení etiketa není. */
export function resolveLabelFile(categorySlug: string, productSlug: string, productName: string, volumeMl: number): string | null {
  const folder = FOLDERS[categorySlug]?.(volumeMl);
  if (!folder) return null;
  const files = ETIKETY_MANIFEST[folder] ?? [];
  const wanted = new Set([normalize(productSlug), normalize(productName)]);
  const file = files.find((f) => wanted.has(normalize(f.replace(/\.[a-z0-9]+$/i, ""))));
  return file ? `${folder}/${file}` : null;
}

export type BatchLinePosition = {
  top: number;
  bottom: number;
  labelEnd: number;
  secondStart: number;
  secondEnd: number;
  /** Etikety na výšku (100 ml, 30. 11. 2026): „Minimální trvanlivost do:“ je na vlastním řádku pod „Šarže:“. */
  secondBottom?: number;
  /** Velikost dopisovaného písma v px (jinak podle výšky řádku). */
  fontPx?: number;
};

/** Najde řádek „Šarže: … Spotřebujte do:“ v šedotónovém obrázku. */
export function findBatchLine(gray: Uint8Array, width: number, height: number): BatchLinePosition | null {
  const DARK = 110;
  const rowDark: boolean[] = [];
  for (let y = 0; y < height; y++) {
    let n = 0;
    for (let x = 0; x < width; x++) if (gray[y * width + x] < DARK) n++;
    rowDark.push(n > 2);
  }
  const bands: Array<[number, number]> = [];
  let start = -1;
  for (let y = 0; y < height; y++) {
    if (rowDark[y] && start < 0) start = y;
    if (!rowDark[y] && start >= 0) {
      bands.push([start, y]);
      start = -1;
    }
  }
  if (start >= 0) bands.push([start, height]);
  if (bands.length < 2) return null;
  const segsOf = (line: [number, number]): Array<[number, number]> => {
    const segs: Array<[number, number]> = [];
    let s = -1;
    let last = -100;
    for (let x = 0; x < width; x++) {
      let dark = false;
      for (let y = line[0]; y < line[1]; y++) if (gray[y * width + x] < DARK) { dark = true; break; }
      if (!dark) continue;
      if (s < 0) s = x;
      else if (x - last > 25) {
        segs.push([s, last]);
        s = x;
      }
      last = x;
    }
    if (s >= 0) segs.push([s, last]);
    return segs;
  };
  // Etiketa na šířku (1420 × 696): řádek „Šarže: … Spotřebujte do:“ je poslední nad logy.
  const tallest = bands.reduce((a, b) => (b[1] - b[0] > a[1] - a[0] ? b : a));
  const before = bands.filter((b) => b[1] <= tallest[0]);
  const line = before[before.length - 1];
  if (line && line[1] - line[0] <= 40) {
    const segs = segsOf(line);
    if (segs.length === 2) return { top: line[0], bottom: line[1], labelEnd: segs[0][1], secondStart: segs[1][0], secondEnd: segs[1][1] };
  }
  // Etiketa na výšku (62 mm široká): poslední dva řádky jsou „Šarže:“ a „Minimální trvanlivost do:“.
  if (bands.length < 3) return null;
  const a = bands[bands.length - 2];
  const b = bands[bands.length - 1];
  if (a[1] - a[0] > 40 || b[1] - b[0] > 40) return null;
  const sa = segsOf(a);
  const sb = segsOf(b);
  if (sa.length !== 1 || sb.length !== 1) return null;
  if (sa[0][1] > width * 0.4) return null; // „Šarže:“ je krátké slovo vlevo
  return {
    top: a[0],
    bottom: a[1],
    labelEnd: sa[0][1],
    secondStart: sb[0][0],
    secondEnd: sb[0][1],
    secondBottom: b[1],
    fontPx: Math.round((a[1] - a[0]) * 1.3),
  };
}

/** Text jako křivky (SVG path) tučným písmem Beginy — sharp/librsvg nepotřebuje nainstalovaný font. */
function textPath(text: string, x: number, baseline: number, sizePx: number): string {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const font: any = (fontkit as any).create(Buffer.from(BEGINA_PDF_SANS_BOLD, "base64"));
  const run = font.layout(text);
  const s = sizePx / font.unitsPerEm;
  let cx = 0;
  const parts: string[] = [];
  run.glyphs.forEach((g: { path: { toSVG(): string } }, i: number) => {
    const p = run.positions[i];
    const d = g.path.toSVG();
    if (d) parts.push(`<path transform="translate(${(x + (cx + p.xOffset) * s).toFixed(2)} ${(baseline - p.yOffset * s).toFixed(2)}) scale(${s.toFixed(5)} ${(-s).toFixed(5)})" d="${d}"/>`);
    cx += p.xAdvance;
  });
  return parts.join("");
}

/**
 * PNG etikety se šarží (Jarin 27. 11. 2026): stejný obrázek jako „Stáhnout“ v Etiketách
 * (1420 × 696 = 120 × 58 mm při 300 dpi), jen s dopsanou šarží a datem. P-touch Editor
 * (QL-800) PNG vloží 1 : 1 jako vždycky; PDF si převádí na hrubý rastr a text je nečitelný.
 */
export async function buildBatchLabelPng(png: Uint8Array, code: string, bestBefore: string | null): Promise<Buffer | null> {
  const { data, info } = await sharp(png).greyscale().raw().toBuffer({ resolveWithObject: true });
  const pos = findBatchLine(new Uint8Array(data.buffer, data.byteOffset, data.byteLength), info.width, info.height);
  if (!pos) return null;
  const size = pos.fontPx ?? Math.max(pos.bottom - pos.top, 24) * 1.2;
  const baseline = pos.bottom - 1;
  let paths = textPath(code, pos.labelEnd + 14, baseline, size);
  if (bestBefore) paths += textPath(formatCzDate(bestBefore), pos.secondEnd + 14, (pos.secondBottom ?? pos.bottom) - 1, size);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${info.width}" height="${info.height}"><g fill="#000">${paths}</g></svg>`;
  return sharp(png)
    .composite([{ input: Buffer.from(svg), top: 0, left: 0 }])
    .withMetadata({ density: 300 })
    .png()
    .toBuffer();
}

/** PDF etiket k tisku: tolik stran, kolik kusů (nejvýš 60), na každé číslo šarže a datum spotřeby. */
export async function buildBatchLabelPdf(png: Uint8Array, code: string, bestBefore: string | null, copies: number): Promise<Uint8Array | null> {
  const { data, info } = await sharp(png).greyscale().raw().toBuffer({ resolveWithObject: true });
  const pos = findBatchLine(new Uint8Array(data.buffer, data.byteOffset, data.byteLength), info.width, info.height);
  if (!pos) return null;
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const bold = await doc.embedFont(Buffer.from(BEGINA_PDF_SANS_BOLD, "base64"), { subset: true });
  const image = await doc.embedPng(png);
  // šířka podle obrázku při 300 dpi (1420 px = 120 mm na šířku, 696 px = 62 mm na výšku)
  const mm = 72 / 25.4;
  const pageW = (info.width / 300) * 25.4 * mm;
  const scale = pageW / info.width;
  const pageH = info.height * scale;
  const size = (pos.fontPx ?? Math.max(pos.bottom - pos.top, 24) * 1.2) * scale;
  const baseline = pageH - pos.bottom * scale + 0.5;
  const baseline2 = pageH - (pos.secondBottom ?? pos.bottom) * scale + 0.5;
  const pages = Math.max(1, Math.min(60, Math.floor(copies)));
  for (let i = 0; i < pages; i++) {
    const page = doc.addPage([pageW, pageH]);
    page.drawImage(image, { x: 0, y: 0, width: pageW, height: pageH });
    page.drawText(code, { x: (pos.labelEnd + 14) * scale, y: baseline, size, font: bold, color: rgb(0, 0, 0) });
    if (bestBefore) page.drawText(formatCzDate(bestBefore), { x: (pos.secondEnd + 14) * scale, y: baseline2, size, font: bold, color: rgb(0, 0, 0) });
  }
  return doc.save();
}
