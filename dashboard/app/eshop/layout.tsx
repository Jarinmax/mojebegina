import CafeHeaderButton from "@/components/eshop/CafeHeaderButton";
import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import logoMark from "@/public/logo-begina-mark.png";
import CartLink from "@/components/eshop/CartLink";
import AccountLink from "@/components/eshop/AccountLink";
import { hasAccountCookie } from "@/lib/eshop/account/server";
import CartToast from "@/components/eshop/CartToast";
import CatalogProvider from "@/components/eshop/CatalogProvider";
import CzechTypography from "@/components/eshop/CzechTypography";
import { EshopBaseProvider } from "@/components/eshop/EshopBase";
import ShopLink from "@/components/eshop/ShopLink";
import { currentSite, eshopBase } from "@/lib/eshop/siteServer";
import { indexingEnabled } from "@/lib/site/flags";
import { PUBLIC_ORIGIN } from "@/lib/site/hosts";
import PreviewBanner from "@/components/eshop/PreviewBanner";
import ShippingNoticeBanner from "@/components/eshop/ShippingNoticeBanner";
import EshopFooter from "@/components/eshop/EshopFooter";
import FooterSwitch from "@/components/eshop/FooterSwitch";
import { isEshopPublic, storeMode } from "@/lib/eshop/storeMode";
import { availableHomeCategories, mainMenu } from "@/lib/eshop/homeNav";
import MainNav from "@/components/eshop/MainNav";
import SampleOfferBar from "@/components/eshop/SampleOfferBar";
import { CAFE_MENU_LABEL, CAFE_PATH } from "@/lib/eshop/cafePage";
import { INFO_PAGES } from "@/lib/eshop/infoPages";
import { FAQ_PATH } from "@/lib/eshop/faq";
import { getCatalog } from "@/lib/eshop/catalogServer";
import CatalogUnavailable from "@/components/eshop/CatalogUnavailable";
import Marketing from "@/components/eshop/Marketing";
import FunnelBeacon from "@/components/eshop/FunnelBeacon";
import InternalAccessCookie from "@/components/eshop/InternalAccessCookie";
import { marketingConfig } from "@/lib/eshop/marketing";
import { SHARE_DESCRIPTION, SHARE_TITLE, brandShareMeta } from "@/lib/eshop/shareMeta";

// E-shop — veřejná část bez přihlášení. Žádná stránka pod /eshop nevolá
// requireCustomerContext ani nečte session. Na begina.cz běží tytéž stránky
// bez prefixu /eshop (proxy.ts). Indexovat smí vyhledávač jen begina.cz
// a jen s ESHOP_INDEXING=on; kanonické adresy vždy na https://begina.cz.
export async function generateMetadata(): Promise<Metadata> {
  const index = (await currentSite()) === "public" && indexingEnabled();
  return {
    metadataBase: new URL(PUBLIC_ORIGIN),
    title: {
      default: SHARE_TITLE,
      template: "%s | Begina",
    },
    description: SHARE_DESCRIPTION,
    // náhled při sdílení: logo Begina (lib/eshop/shareMeta.ts); produkty mají vlastní
    ...brandShareMeta(),
    robots: index ? { index: true, follow: true } : { index: false, follow: false },
  };
}

// Katalog se čte z DB při každém požadavku — build DB nepotřebuje a změna
// v katalogu se projeví hned.
export const dynamic = "force-dynamic";

const EMPTY_CATALOG = { categories: [], products: [] };

export default async function EshopLayout({ children }: LayoutProps<"/eshop">) {
  // Production do spuštění: celý /eshop jako neexistující (404), bez dotazu do DB.
  if (!isEshopPublic()) {
    notFound();
  }
  // error.tsx chytá chyby stránek, ne tohoto layoutu — nedostupnou DB (nebo
  // chybějící migrace 0013/0014 na dané větvi) proto řeší layout sám:
  // zákazník uvidí zprávu, chyba jde do serverového logu.
  const catalog = await getCatalog().catch((error: unknown) => {
    console.error("E-shop: katalog z DB se nepodařilo načíst", error);
    return null;
  });
  // Menu podle zadání Lucie (6. 11. 2026): kategorie z katalogu, nápoje
  // v rozbalovací nabídce, za nimi rozbalovací „O nás“ (Náš příběh, O vodě,
  // O balení) a MojeBegina (9. 11. 2026).
  // 29. 11. 2026 (Lucie, audit TOP 5): kategorie bez jediného výrobku (zatím
  // Zmrzliny) do horního menu nedáváme — byl to mrtvý konec. Pruh ikon na úvodu
  // ji dál ukazuje se štítkem „Připravujeme“ (zadání 22. 11.).
  const stockedSlugs = new Set((catalog?.products ?? []).map((p) => p.category));
  const menu = mainMenu(availableHomeCategories((catalog ?? EMPTY_CATALOG).categories.map((c) => c.slug).filter((slug) => stockedSlugs.has(slug))), [
    {
      kind: "group",
      label: "O nás",
      items: [
        { kind: "link", href: INFO_PAGES.about.path, label: "Náš příběh" },
        { kind: "link", href: INFO_PAGES.water.path, label: "O vodě" },
        { kind: "link", href: INFO_PAGES.packaging.path, label: "O balení" },
        // 22. 11. 2026 (Lucie): Doprava a platba nejen v patičce
        { kind: "link", href: INFO_PAGES.shipping.path, label: "Doprava a platba" },
        // 14. 11. 2026 (Lucie): partnerský program má být vidět v horním menu, ne jen v patičce
        { kind: "link", href: INFO_PAGES.partner.path, label: "Partnerský program" },
        // 22. 11. 2026 (Lucie): časté otázky nejen v patičce, ale i nahoře v menu
        { kind: "link", href: FAQ_PATH, label: "Časté otázky" },
      ],
    },
    // 8. 12. 2026 (Jarin): MojeBegina z menu pryč – zákazník má jedno přihlášení (Přihlásit / Můj účet).
  ], [
    // 18. 11. 2026 (Lucie): hlavní zákazníci jsou kavárny a bistra — vlastní položka v menu;
    // od 20. 11. 2026 první a zvýrazněná: Pro kavárny a bistra · Čerstvé polévky · Bylinkové sirupy · Nápoje · Zmrzliny · O nás · MojeBegina · Košík
    { kind: "link", href: CAFE_PATH, label: CAFE_MENU_LABEL, mobileFirst: true, highlight: true },
  ]);
  // Cookie lišta a Meta Pixel — jen se zapnutým přepínačem (výchozí vypnuto).
  const marketing = marketingConfig();
  const loggedIn = await hasAccountCookie();
  return (
    <EshopBaseProvider base={await eshopBase()}>
    <CatalogProvider catalog={catalog ?? EMPTY_CATALOG}>
    <div data-eshop className="min-h-screen flex flex-col bg-white text-begina-primary-900">
      <PreviewBanner mode={storeMode()} />
      <ShippingNoticeBanner />
      <SampleOfferBar />
      <CartToast />
      <header className="border-b border-neutral-200 bg-white sticky top-0 z-20 print:hidden">
        <div className="max-w-7xl mx-auto px-4 h-16 xl:h-[5.25rem] flex items-center justify-between gap-4 xl:gap-6">
          {/* Počítač (xl+): logo větší (9. 11. 2026: +20 %, pak značka ještě +15 %;
              soubor loga nemá prázdné okraje, zvětšuje se skutečná značka).
              Mobil a tablet beze změny. */}
          <ShopLink href="/" className="flex items-center gap-2.5 xl:gap-3 min-w-0" aria-label="Begina.cz — úvod">
            <Image src={logoMark} alt="" className="h-9 xl:h-[3.1rem] w-auto shrink-0" priority />
            <span className="flex flex-col leading-tight min-w-0">
              <span className="font-serif text-lg xl:text-[1.55rem] tracking-wide uppercase">Begina.cz</span>
              <span className="text-[11px] xl:text-[15px] italic text-neutral-500">Když rozhoduje chuť</span>
            </span>
          </ShopLink>
          <MainNav entries={menu} variant="desktop" />
          <div className="flex items-center gap-1 sm:gap-4 shrink-0">
            <CafeHeaderButton />
            {/* Přihlášení: na mobilu (pod 640 px) v menu ☰, ikona by vytlačila ☰ ze záhlaví (Lucie 8. 12. 2026). */}
            <AccountLink loggedIn={loggedIn} />
            <CartLink />
            {/* Mobil a tablet: menu pod ikonou ☰ (košík zůstává v záhlaví). */}
            <MainNav entries={[...menu, { kind: "link", href: loggedIn ? "/ucet" : "/prihlaseni", label: loggedIn ? "Můj účet" : "Přihlásit se", mobileFirst: true }]} variant="mobile" />
          </div>
        </div>
      </header>

      <main className="flex-1">{catalog ? children : <CatalogUnavailable />}</main>

      <FooterSwitch full={<EshopFooter cookieSettings={marketing !== null} />} compact={<EshopFooter compact cookieSettings={marketing !== null} />} />
      {marketing && <Marketing config={marketing} />}
      <FunnelBeacon />
      <InternalAccessCookie />
      <CzechTypography />
    </div>
    </CatalogProvider>
    </EshopBaseProvider>
  );
}
