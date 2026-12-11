"use client";
// Lucie 11. 12. 2026: po nasazení nové verze se otevřená stránka sama obnoví,
// jakmile v ní nikdo nic nepíše (rozepsaný text se neztratí).
import { useEffect } from "react";
import { shouldReload } from "@/lib/version/shouldReload";

const MINE = process.env.NEXT_PUBLIC_APP_VERSION;
const KEY = "begina-reloaded-for";

function isBusy(): boolean {
  const el = document.activeElement as HTMLElement | null;
  if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable)) return true;
  // Rozepsaný (změněný) text kdekoli na stránce = nesahat.
  for (const f of Array.from(document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("textarea, input[type=text], input:not([type])"))) {
    if (f.value !== f.defaultValue) return true;
  }
  return false;
}

export default function VersionWatcher() {
  useEffect(() => {
    if (!MINE || MINE === "dev") return;
    let stopped = false;
    async function check() {
      if (stopped || document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/version", { cache: "no-store" });
        if (!res.ok) return;
        const { version } = (await res.json()) as { version: string | null };
        let done: string | null = null;
        try { done = sessionStorage.getItem(KEY); } catch {}
        if (shouldReload({ mine: MINE, latest: version, alreadyReloadedFor: done, busy: isBusy() })) {
          try { sessionStorage.setItem(KEY, version ?? ""); } catch {}
          window.location.reload();
        }
      } catch {}
    }
    const t = setInterval(check, 2 * 60 * 1000);
    const onVis = () => void check();
    document.addEventListener("visibilitychange", onVis);
    const first = setTimeout(check, 15_000);
    return () => { stopped = true; clearInterval(t); clearTimeout(first); document.removeEventListener("visibilitychange", onVis); };
  }, []);
  return null;
}
