"use client";

// Horní menu e-shopu.
//
// Počítač (xl+, od 1280 px): řádek v záhlaví; „Nápoje“ a „O nás“ jsou tlačítka
// s rozbalovacím panelem (kliknutí, dotyk, klávesnice i najetí myší; Esc,
// klepnutí mimo nebo odchod tabulátorem zavře).
//
// Mobil a tablet (do 1280 px, celé menu se do řádku nevejde) — zadání majitele 9. 11. 2026: místo vodorovného
// řádku, který přetékal mimo obrazovku, ikona ☰ vedle košíku. Otevře panel
// pod záhlavím se všemi položkami pod sebou (velké dotykové plochy, min.
// 48 px); „Nápoje“ a „O nás“ se rozbalí na místě (vždy nejvýš jedna). Panel je pevně pod záhlavím; delší menu jde posunout uvnitř panelu, stránka pod ním stojí.
// Zavře se křížkem, klepnutím na ztmavené pozadí, klávesou Esc nebo
// výběrem položky.
import { ChevronDown, Menu, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { SET_SLUG } from "@/lib/eshop/tastingSet";
import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { mobileMenuOrder, type MenuEntry, type MenuGroup, type MenuLink } from "@/lib/eshop/homeNav";
import ShopLink from "./ShopLink";
import { useCatalog } from "./CatalogProvider";

/** Rozbalovací položka na počítači — každá skupina (Nápoje, O nás) má vlastní stav. */
function useDropdown() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        rootRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
      }
    };
    // klávesnice: odchod tabulátorem mimo skupinu nabídku zavře
    const onFocus = (event: FocusEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    document.addEventListener("focusin", onFocus);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("focusin", onFocus);
    };
  }, [open]);

  return { open, setOpen, rootRef };
}

// Lucie 12. 12. 2026: v menu musí být vidět, kde zákazník je (podtržení + tučně).
const ActiveHrefContext = createContext<string | null>(null);
const ACTIVE_CLASS = " font-semibold underline decoration-[#A51C1C] decoration-2 underline-offset-8";

/** Aktivní položka menu: přesná stránka, nebo kategorie produktu, na kterém zákazník je. */
function useActiveHref(): string | null {
  const raw = usePathname() ?? "";
  const catalog = useCatalog();
  const path = raw.replace(/^\/eshop(?=\/|$)/, "") || "/";
  const product = /^\/produkt\/([^/]+)/.exec(path);
  if (product) {
    const category = catalog.getProduct(product[1])?.category;
    return category ? `/kategorie/${category}` : null;
  }
  // stránka sirupů pro kavárny patří k sirupům
  if (path === "/bylinkove-sirupy-pro-kavarny") return "/kategorie/sirupy";
  return path;
}
const isActive = (href: string, active: string | null) => active !== null && (active === href || active.startsWith(`${href}/`));

function EntryLink({ link, className, onClick, children, current }: { link: MenuLink; className: string; onClick?: () => void; children?: ReactNode; current?: boolean }) {
  if (link.external) {
    return (
      <a href={link.href} className={className} onClick={onClick}>
        {children ?? link.label}
      </a>
    );
  }
  return (
    <ShopLink href={link.href} className={className} onClick={onClick} aria-current={current ? "page" : undefined}>
      {children ?? link.label}
    </ShopLink>
  );
}

function GroupButton({
  group,
  open,
  controls,
  onToggle,
  className,
}: {
  group: MenuGroup;
  open: boolean;
  controls: string;
  onToggle: () => void;
  className: string;
}) {
  return (
    <button type="button" aria-expanded={open} aria-controls={controls} onClick={onToggle} className={className}>
      {group.label}
      <ChevronDown aria-hidden="true" className={`w-4 h-4 transition-transform ${open ? "rotate-180" : ""}`} />
    </button>
  );
}

function DesktopGroup({ group }: { group: MenuGroup }) {
  const active = useContext(ActiveHrefContext);
  const groupActive = group.items.some((item) => isActive(item.href, active));
  const { open, setOpen, rootRef } = useDropdown();
  const panelId = useId();
  const close = () => setOpen(false);
  // Myš nabídku otevírá už najetím — kliknutí ji pak nesmí hned zavřít.
  const hoveredByMouse = useRef(false);
  return (
    <li
      ref={rootRef}
      className="relative"
      onPointerEnter={(e) => {
        if (e.pointerType !== "mouse") return;
        hoveredByMouse.current = true;
        setOpen(true);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType !== "mouse") return;
        hoveredByMouse.current = false;
        setOpen(false);
      }}
    >
      <GroupButton
        group={group}
        open={open}
        controls={panelId}
        onToggle={() => setOpen((v) => (hoveredByMouse.current ? true : !v))}
        className={`flex items-center gap-1 hover:underline underline-offset-4 whitespace-nowrap${groupActive ? ACTIVE_CLASS : ""}`}
      />
      {/* pt-3 = most mezi tlačítkem a panelem, aby se při přejezdu myší nezavřel */}
      <div id={panelId} hidden={!open} className="absolute left-1/2 -translate-x-1/2 top-full pt-3 z-30">
        <ul className="min-w-[13rem] rounded-xl border border-neutral-200 bg-white shadow-lg py-2">
          {group.items.map((item) => (
            <li key={item.href}>
              <EntryLink link={item} onClick={close} current={isActive(item.href, active)} className={`block px-4 py-2.5 hover:bg-begina-primary-50 focus-visible:bg-begina-primary-50 whitespace-nowrap${isActive(item.href, active) ? " font-semibold text-[#A51C1C]" : ""}`} />
            </li>
          ))}
        </ul>
      </div>
    </li>
  );
}

function DesktopNav({ entries }: { entries: MenuEntry[] }) {
  const active = useContext(ActiveHrefContext);
  return (
    <div className="hidden lg:block min-w-0">
      <nav aria-label="Hlavní menu">
        <ul className="flex items-center gap-4 2xl:gap-9 text-[16px] 2xl:text-[18px]">
          {entries.map((entry) =>
            entry.kind === "link" ? (
              <li key={entry.href}>
                <EntryLink
                  link={entry}
                  className={
                    entry.highlight
                      ? "whitespace-nowrap rounded-full bg-[#A51C1C] px-3.5 py-1.5 font-medium text-white hover:bg-[#8A1616]"
                      : `hover:underline underline-offset-4 whitespace-nowrap${isActive(entry.href, active) ? ACTIVE_CLASS : ""}`
                  }
                  current={isActive(entry.href, active)}
                />
              </li>
            ) : (
              <DesktopGroup key={entry.label} group={entry} />
            )
          )}
        </ul>
      </nav>
    </div>
  );
}

function MobileNav({ entries }: { entries: MenuEntry[] }) {
  const [open, setOpen] = useState(false);
  // otevřená podnabídka (Nápoje / O nás) — vždy nejvýš jedna
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const panelId = useId();
  const groupIdBase = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();
  // horní okraj panelu = spodek záhlaví (nad ním může být lišta náhledu)
  const [top, setTop] = useState(64);

  const close = () => {
    setOpen(false);
    setOpenGroup(null);
  };

  // Přechod na jinou stránku menu zavře (i tlačítkem Zpět v prohlížeči).
  useEffect(() => {
    setOpen(false);
    setOpenGroup(null);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        setOpenGroup(null);
        buttonRef.current?.focus();
      }
    };
    const measure = () => {
      const header = buttonRef.current?.closest("header");
      if (header) setTop(Math.max(0, Math.round(header.getBoundingClientRect().bottom)));
    };
    measure();
    window.addEventListener("resize", measure);
    // Stránka pod otevřeným menu se neposouvá; posouvá se jen panel.
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", measure);
    };
  }, [open]);

  const row = "flex w-full items-center justify-between min-h-12 px-5 py-3 text-base text-begina-primary-900 active:bg-begina-primary-50";
  const active = useContext(ActiveHrefContext);
  // aktivní řádek v mobilním menu: tučně, červeně a červený proužek vlevo (Lucie 12. 12. 2026)
  const MOBILE_ACTIVE = " font-semibold !text-[#A51C1C] border-l-4 border-[#A51C1C]";

  return (
    <div className="lg:hidden">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? "Zavřít menu" : "Otevřít menu"}
        onClick={() => (open ? close() : setOpen(true))}
        className="relative z-30 -mr-2 flex h-12 w-12 items-center justify-center rounded-lg text-begina-primary-900 active:bg-begina-primary-50"
      >
        {open ? <X className="w-6 h-6" aria-hidden="true" /> : <Menu className="w-6 h-6" aria-hidden="true" />}
      </button>
      {open && (
        <>
          {/* ztmavené pozadí pod panelem — klepnutí menu zavře */}
          <div aria-hidden="true" onClick={close} style={{ top }} className="fixed inset-x-0 bottom-0 z-20 bg-black/30" />
          <nav
            id={panelId}
            aria-label="Menu"
            style={{ top, maxHeight: `calc(100dvh - ${top}px)` }}
            className="fixed inset-x-0 z-30 overflow-y-auto overscroll-contain border-t border-neutral-200 bg-white shadow-lg"
          >
            <ul className="divide-y divide-neutral-100 pb-[env(safe-area-inset-bottom)]">
              {entries.map((entry, i) =>
                entry.kind === "link" ? (
                  <li key={entry.href}>
                    <EntryLink link={entry} onClick={close} current={isActive(entry.href, active)} className={entry.highlight ? `${row} font-semibold text-[#2A2622] bg-[#FAF6EF]` : `${row}${isActive(entry.href, active) ? MOBILE_ACTIVE : ""}`} />
                  </li>
                ) : (
                  <li key={entry.label}>
                    <button
                      type="button"
                      aria-expanded={openGroup === entry.label}
                      aria-controls={`${groupIdBase}-g${i}`}
                      onClick={() => setOpenGroup((g) => (g === entry.label ? null : entry.label))}
                      className={row}
                    >
                      {entry.label}
                      <ChevronDown aria-hidden="true" className={`w-5 h-5 transition-transform ${openGroup === entry.label ? "rotate-180" : ""}`} />
                    </button>
                    <ul id={`${groupIdBase}-g${i}`} hidden={openGroup !== entry.label} className="bg-begina-primary-50/60 pb-1">
                      {entry.items.map((item) => (
                        <li key={item.href}>
                          <EntryLink
                            link={item}
                            onClick={close}
                            current={isActive(item.href, active)}
                            className={`flex w-full items-center min-h-12 pl-9 pr-5 py-3 text-base text-begina-primary-900 active:bg-begina-primary-50${isActive(item.href, active) ? MOBILE_ACTIVE : ""}`}
                          />
                        </li>
                      ))}
                    </ul>
                  </li>
                )
              )}
            </ul>
          </nav>
        </>
      )}
    </div>
  );
}

export default function MainNav({ entries: allEntries, variant }: { entries: MenuEntry[]; variant: "desktop" | "mobile" }) {
  const pathname = usePathname() ?? "";
  // stránka setu sirupů (sem vede kampaň pro domácnosti): bez tlačítka „Pro kavárny a bistra“,
  // ať to nevypadá, že nakoupit můžou jen podniky (Josef/Lucie 26. 11. 2026)
  const entries = pathname.endsWith(`/produkt/${SET_SLUG}`) ? allEntries.filter((entry) => !(entry.kind === "link" && entry.highlight)) : allEntries;
  const active = useActiveHref();
  return (
    <ActiveHrefContext.Provider value={active}>
      {variant === "desktop" ? <DesktopNav entries={entries} /> : <MobileNav entries={mobileMenuOrder(entries)} />}
    </ActiveHrefContext.Provider>
  );
}
