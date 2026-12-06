// Fotky, videa a letáky (dříve „Fotky na e-shop“; přeskupeno 5. 12. 2026, Lucie).
// Přístup: celá sekce /rizeni-firmy (ADMIN + EXECUTIVE, viz layout.tsx).
// Soubory: public/fotky-eshop/… a public/letaky/…, seznam: lib/fotky-eshop/manifest.ts.
// Fotky produktů na webu se berou rovnou z e-shopu (product_images).
import MediaPage from "./MediaPage";
import { listWebPhotos } from "@/lib/fotky-eshop/webPhotos";
import { listProjectLeaflets } from "@/lib/fotky-eshop/projectLeaflets";
import { listMediaUploads } from "@/lib/fotky-eshop/uploads";

export const metadata = { title: "Fotky, videa a letáky — Řízení firmy" };

export default async function FotkyEshopPage(props: PageProps<"/rizeni-firmy/fotky-eshop">) {
  const sp = await props.searchParams;
  const pick = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
  const [web, leaflets, uploads] = await Promise.all([
    listWebPhotos().catch(() => null),
    listProjectLeaflets().catch(() => []),
    listMediaUploads().catch(() => []),
  ]);
  return <MediaPage web={web} leaflets={leaflets} uploads={uploads} initialTab={pick(sp.tab)} initialSub={pick(sp.sub)} />;
}
