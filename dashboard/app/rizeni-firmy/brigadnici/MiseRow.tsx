import { daysLabel, points } from "@/lib/brigadnici/mise";

/** Mini „Mise“ v přehledu: kroužek % za dnešek, body a série dní. */
export default function MiseRow({ tasks, done, streak }: { tasks: number; done: number; streak: number }) {
  const pct = tasks ? Math.round((done / tasks) * 100) : 0;
  const color = pct === 100 ? "#1f9d55" : "#d7263d";
  return (
    <div className="mt-2 flex items-center gap-3">
      <svg viewBox="0 0 100 100" className="h-14 w-14 shrink-0 -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r="40" fill="none" stroke="#eee5df" strokeWidth="14" />
        <circle cx="50" cy="50" r="40" fill="none" stroke={color} strokeWidth="14" strokeLinecap="round" strokeDasharray="251" strokeDashoffset={251 - (251 * pct) / 100} />
      </svg>
      <div className="text-sm leading-tight text-neutral-700">
        {tasks > 0 ? (
          <>
            <div><b className="text-lg" style={{ color }}>{pct} %</b> dnes · {done} z {tasks}</div>
            <div>⭐ {points(done, tasks)} bodů · 🔥 série {daysLabel(streak)}</div>
          </>
        ) : (
          <>
            <div>Dnes bez úkolů</div>
            <div>🔥 série {daysLabel(streak)}</div>
          </>
        )}
      </div>
    </div>
  );
}
