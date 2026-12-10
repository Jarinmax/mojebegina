"use client";

// Jarin 10. 12. 2026: chyba i v hlavním rozložení – místo bílé obrazovky chybová stránka.
import ChybovaStranka from "@/components/ChybovaStranka";

export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <html lang="cs">
      <body style={{ margin: 0, background: "#f5f5f4" }}>
        <ChybovaStranka error={error} retry={retry} />
      </body>
    </html>
  );
}
