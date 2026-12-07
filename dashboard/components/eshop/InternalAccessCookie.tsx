"use client";

// Tajný odkaz pro balení jen pro Lucii (Lucie 7. 12. 2026, lib/eshop/internalAccess.ts):
// begina.cz/?interni=<kód> uloží cookie na 400 dní (celé begina.cz), ?interni=0 ji smaže.
// Kód se tu neověřuje – porovná ho jen server. Po uložení se adresa vyčistí
// a stránka obnoví, ať server balení hned ukáže.
import { useEffect } from "react";
import { INTERNAL_COOKIE, INTERNAL_PARAM } from "@/lib/eshop/internalAccessShared";

export default function InternalAccessCookie() {
  useEffect(() => {
    const url = new URL(window.location.href);
    const value = url.searchParams.get(INTERNAL_PARAM);
    if (value === null) return;
    const domain = url.hostname.endsWith("begina.cz") ? "; Domain=.begina.cz" : "";
    document.cookie =
      value === "0" || value === ""
        ? `${INTERNAL_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax; Secure${domain}`
        : `${INTERNAL_COOKIE}=${encodeURIComponent(value)}; Max-Age=${60 * 60 * 24 * 400}; Path=/; SameSite=Lax; Secure${domain}`;
    url.searchParams.delete(INTERNAL_PARAM);
    window.location.replace(url.toString());
  }, []);
  return null;
}
