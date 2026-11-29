import ShopLink from "./ShopLink";
import { REGULAR_ORDER_LINKS } from "@/lib/eshop/homeContent";

// „Už od nás objednáváte? Polévky · Sirupy · Nápoje“ (29. 11. 2026, nápad Lucie):
// stálá kavárna nemusí přes stránku se vzorky, jde rovnou do kategorie.
export default function RegularOrderLinks({ className = "", linkClassName = "" }: { className?: string; linkClassName?: string }) {
  return (
    <p className={`text-base text-[#2A2622] ${className}`}>
      {REGULAR_ORDER_LINKS.lead}{" "}
      <span className="whitespace-nowrap">Objednat rovnou:</span>{" "}
      {REGULAR_ORDER_LINKS.links.map((l, i) => (
        <span key={l.href}>
          {i > 0 && <span aria-hidden="true"> · </span>}
          <ShopLink href={l.href} className={`font-semibold text-[#4A5527] underline underline-offset-4 ${linkClassName}`}>
            {l.label}
          </ShopLink>
        </span>
      ))}
    </p>
  );
}
