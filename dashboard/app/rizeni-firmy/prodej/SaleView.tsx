"use client";
// Spojení formuláře s akcemi serveru; fotka vizitky se před odesláním zmenší (max. 1600 px).
import SaleForm, { type SaleProduct } from "./SaleForm";
import { issueSaleAction, lookupSaleCompanyAction } from "./actions";

async function shrink(file: File): Promise<Blob> {
  try {
    const img = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise((res) => canvas.toBlob((b) => res(b ?? file), "image/jpeg", 0.82));
  } catch {
    return file;
  }
}

export default function SaleView({ products }: { products: SaleProduct[] }) {
  return (
    <SaleForm
      products={products}
      lookup={lookupSaleCompanyAction}
      issue={async (input) => {
        const f = new FormData();
        f.set("ico", input.ico);
        f.set("email", input.email);
        f.set("items", JSON.stringify(input.items));
        f.set("payment", input.payment);
        if (input.cardPhoto) f.set("photo", new File([await shrink(input.cardPhoto)], "vizitka.jpg", { type: "image/jpeg" }));
        return issueSaleAction(f);
      }}
    />
  );
}
