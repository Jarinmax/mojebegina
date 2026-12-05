// Fotky, videa a letáky (dříve „Fotky na e-shop“; přeskupeno 5. 12. 2026, Lucie).
// Přístup: celá sekce /rizeni-firmy (ADMIN + EXECUTIVE, viz layout.tsx).
// Soubory: public/fotky-eshop/… a public/letaky/…, seznam: lib/fotky-eshop/manifest.ts.
// Fotky produktů na webu se berou rovnou z e-shopu (product_images).
import MediaPage from "./MediaPage";
import { listWebPhotos } from "@/lib/fotky-eshop/webPhotos";

export const metadata = { title: "Fotky, videa a letáky — Řízení firmy" };

export default async function FotkyEshopPage() {
  const web = await listWebPhotos().catch(() => null);
  return <MediaPage web={web} />;
}
