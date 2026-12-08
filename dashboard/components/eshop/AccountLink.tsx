import { UserRound } from "lucide-react";
import ShopLink from "./ShopLink";

// Přihlášení / Můj účet v záhlaví e-shopu (Lucie 8. 12. 2026).
export default function AccountLink({ loggedIn }: { loggedIn: boolean }) {
  const label = loggedIn ? "Můj účet" : "Přihlásit";
  return (
    <ShopLink
      href={loggedIn ? "/ucet" : "/prihlaseni"}
      aria-label={label}
      className="hidden sm:flex items-center justify-center gap-1.5 sm:px-1 text-sm font-medium text-begina-primary-900"
    >
      <UserRound className="w-5 h-5" />
      <span className="hidden sm:inline xl:hidden 2xl:inline">{label}</span>
    </ShopLink>
  );
}
