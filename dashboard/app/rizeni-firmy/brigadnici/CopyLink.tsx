"use client";

import { useState } from "react";

export default function CopyLink({ url }: { url: string }) {
  const [ok, setOk] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <code className="max-w-full truncate rounded bg-neutral-100 px-2 py-1 text-xs">{url}</code>
      <button
        type="button"
        className="rounded-lg bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setOk(true);
            setTimeout(() => setOk(false), 2000);
          } catch {
            window.prompt("Zkopíruj odkaz:", url);
          }
        }}
      >
        {ok ? "Zkopírováno ✓" : "Kopírovat odkaz"}
      </button>
      <a href={url} target="_blank" rel="noreferrer" className="rounded-lg px-3 py-1.5 text-sm font-medium ring-1 ring-neutral-300">
        Otevřít kartu
      </a>
    </div>
  );
}
