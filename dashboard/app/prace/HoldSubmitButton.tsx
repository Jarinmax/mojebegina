"use client";
// Podržení prstu = potvrzení (Jarin 3. 12. 2026): stejně jako v Misích — drž ~1,2 s,
// tlačítko se vyplní, pak cinkne, zavibruje a odešle formulář. Krátké ťuknutí nic neudělá.
import { useRef, useState } from "react";

function ding() {
  try {
    const Ctx = (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext);
    const ctx = new Ctx();
    [880, 1320].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      o.connect(g);
      g.connect(ctx.destination);
      const t = ctx.currentTime + i * 0.12;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      o.start(t);
      o.stop(t + 0.4);
    });
    navigator.vibrate?.(60);
  } catch {
    /* zvuk není podmínkou */
  }
}

const HOLD_MS = 1200;

export default function HoldSubmitButton({ label, className, disabled }: { label: string; className: string; disabled?: boolean }) {
  const ref = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [holding, setHolding] = useState(false);

  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
  };
  const start = (e: React.PointerEvent) => {
    if (disabled) return;
    e.preventDefault();
    setHolding(true);
    timer.current = setTimeout(() => {
      timer.current = null;
      setHolding(false);
      ding();
      ref.current?.form?.requestSubmit();
    }, HOLD_MS);
  };

  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      disabled={disabled}
      onPointerDown={start}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          ding();
          ref.current?.form?.requestSubmit();
        }
      }}
      style={{ WebkitUserSelect: "none", userSelect: "none", WebkitTouchCallout: "none", touchAction: "none" } as React.CSSProperties}
      className={`relative overflow-hidden ${className}`}
    >
      <span
        aria-hidden
        className="absolute inset-y-0 left-0 bg-white/30"
        style={{ width: holding ? "100%" : "0%", transition: holding ? `width ${HOLD_MS}ms linear` : "none" }}
      />
      <span className="relative">{holding ? "Drž…" : `${label} (podrž)`}</span>
    </button>
  );
}
