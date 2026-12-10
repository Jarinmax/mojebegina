"use client";

// Jarin 10. 12. 2026: místo bílé obrazovky chybová stránka s automatickým obnovením.
import ChybovaStranka from "@/components/ChybovaStranka";

export default function Error({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return <ChybovaStranka error={error} retry={retry} />;
}
