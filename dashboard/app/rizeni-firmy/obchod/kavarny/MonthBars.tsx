import { kc0, monthLabel } from "./format";

/** Jednoduchý sloupcový graf po měsících (posledních nejvýš 18 měsíců). */
export default function MonthBars({ data, height = 110 }: { data: { month: string; kc: number }[]; height?: number }) {
  const shown = data.slice(-18);
  const max = Math.max(1, ...shown.map((d) => d.kc));
  if (shown.length === 0) return <p className="text-sm text-neutral-500">Zatím žádné nákupy.</p>;
  return (
    <div>
      <div className="flex items-end gap-1" style={{ height }}>
        {shown.map((d) => (
          <div key={d.month} className="flex-1 flex flex-col items-center justify-end h-full" title={`${monthLabel(d.month)}: ${kc0(d.kc)}`}>
            <div className="w-full bg-begina-primary-900 rounded-t" style={{ height: `${Math.max(2, (d.kc / max) * (height - 4))}px` }} />
          </div>
        ))}
      </div>
      <div className="flex gap-1 mt-1">
        {shown.map((d, i) => (
          <span key={d.month} className="flex-1 text-center text-[10px] text-neutral-500 tabular-nums">
            {i === 0 || i === shown.length - 1 || shown.length <= 8 || i % 3 === 0 ? monthLabel(d.month) : ""}
          </span>
        ))}
      </div>
    </div>
  );
}
