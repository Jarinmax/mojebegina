// Fotky produktů, které teď vidí zákazníci na begina.cz (Lucie 5. 12. 2026).
// Bere se rovnou z e-shopu (product_images), takže se seznam mění sám.
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { webPhotoKind } from "./structure";

export type WebPhoto = { url: string; kind: string };
export type WebProduct = { name: string; photos: WebPhoto[] };
export type WebCategory = { name: string; products: WebProduct[] };

export async function listWebPhotos(): Promise<WebCategory[]> {
  const { productImages, products, productCategories } = schema;
  const rows = await db
    .select({
      category: productCategories.name,
      product: products.name,
      url: productImages.url,
      sort: productImages.sortOrder,
    })
    .from(productImages)
    .innerJoin(products, eq(products.id, productImages.productId))
    .innerJoin(productCategories, eq(productCategories.id, products.categoryId))
    .where(and(eq(products.isActive, true), eq(productCategories.isActive, true)))
    .orderBy(asc(productCategories.sortOrder), asc(products.sortOrder), asc(products.name), asc(productImages.sortOrder));
  return groupWebPhotos(rows);
}

export function groupWebPhotos(rows: { category: string; product: string; url: string; sort: number }[]): WebCategory[] {
  const out: WebCategory[] = [];
  for (const r of rows) {
    let cat = out.find((c) => c.name === r.category);
    if (!cat) out.push((cat = { name: r.category, products: [] }));
    let prod = cat.products.find((p) => p.name === r.product);
    if (!prod) cat.products.push((prod = { name: r.product, photos: [] }));
    prod.photos.push({ url: r.url, kind: webPhotoKind(r.url, r.sort) });
  }
  return out;
}
