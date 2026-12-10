"use client";

// Chybová stránka místo bílé obrazovky (Jarin 10. 12. 2026): Jarda po potvrzení
// úkolu viděl bílou stránku – telefon držel starou verzi aplikace z rána a po
// nasazení nové verze odpověď serveru nezvládl. Teď se stránka při chybě jednou
// sama obnoví (načte novou verzi); když chyba trvá, ukáže srozumitelnou hlášku.
import { useEffect, useState } from "react";

const KEY = "begina-auto-obnoveni";

export default function ChybovaStranka({ error, retry }: { error: Error & { digest?: string }; retry?: () => void }) {
  const [obnovuji, setObnovuji] = useState(true);

  useEffect(() => {
    console.error(error);
    let last = 0;
    try {
      last = Number(sessionStorage.getItem(KEY) ?? 0);
    } catch {}
    // Jedno automatické obnovení za 30 s – žádná nekonečná smyčka.
    if (Date.now() - last > 30_000) {
      try {
        sessionStorage.setItem(KEY, String(Date.now()));
      } catch {}
      window.location.reload();
      return;
    }
    const t = setTimeout(() => setObnovuji(false), 0);
    return () => clearTimeout(t);
  }, [error]);

  return (
    <div style={{ minHeight: "60vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24, fontFamily: "system-ui, sans-serif" }}>
      <div style={{ maxWidth: 420, width: "100%", textAlign: "center", background: "#fff", borderRadius: 16, padding: 24, boxShadow: "0 1px 4px rgba(0,0,0,.12)" }}>
        {obnovuji ? (
          <>
            <div style={{ fontSize: 40 }}>🔄</div>
            <h1 style={{ fontSize: 20, margin: "12px 0 6px" }}>Je nová verze, načítám…</h1>
            <p style={{ color: "#555", fontSize: 15 }}>Chvilku strpení, stránka se sama obnoví.</p>
          </>
        ) : (
          <>
            <div style={{ fontSize: 40 }}>⚠️</div>
            <h1 style={{ fontSize: 20, margin: "12px 0 6px" }}>Něco se nepovedlo</h1>
            <p style={{ color: "#555", fontSize: 15 }}>Obnovte stránku – když jste něco potvrzovali, po obnovení uvidíte, jestli se to uložilo. Když to nepomůže, zavřete aplikaci a otevřete ji znovu.</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 18 }}>
              <button
                onClick={() => window.location.reload()}
                style={{ minHeight: 48, borderRadius: 12, border: 0, background: "#111", color: "#fff", fontSize: 16, fontWeight: 600 }}
              >
                Obnovit stránku
              </button>
              {retry && (
                <button onClick={() => retry()} style={{ minHeight: 48, borderRadius: 12, border: "1px solid #ccc", background: "#fff", fontSize: 16 }}>
                  Zkusit znovu
                </button>
              )}
              {/* Celé načtení stránky (ne Link) – kvůli nové verzi aplikace. */}
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a href="/" style={{ minHeight: 48, lineHeight: "48px", borderRadius: 12, border: "1px solid #ccc", color: "#111", fontSize: 16, textDecoration: "none" }}>
                Zpět na úvod
              </a>
            </div>
            {error.digest && <p style={{ color: "#999", fontSize: 12, marginTop: 14 }}>Kód chyby: {error.digest}</p>}
          </>
        )}
      </div>
    </div>
  );
}
