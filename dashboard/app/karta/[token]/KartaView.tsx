import { dayLabel, dayShort, kc } from "@/lib/brigadnici/format";
import { monthName, type Earnings, type MonthSummary } from "@/lib/brigadnici/money";
import MiseCard, { type MisePersonal, type MiseTask } from "./MiseCard";
import "./mise.css";

type Pay = { id: string; paidOn: string; amountKc: number; kind: string; forMonth: string };
type Day = { id: string; day: string; amountKc: number; note: string | null };

const DOW = ["neděle", "pondělí", "úterý", "středa", "čtvrtek", "pátek", "sobota"];
function navLabel(day: string, today: string) {
  const [y, m, d] = day.split("-").map(Number);
  const dow = DOW[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${day === today ? "Dnes · " : ""}${dow} ${d}. ${m}.`;
}

export default function KartaView(props: {
  token: string;
  name: string;
  today: string;
  day: string;
  mode: "prace" | "osobni";
  hrefs: { prace: string; osobni: string; prev: string | null; next: string | null };
  tasks: MiseTask[];
  personal: MisePersonal[];
  streak: number;
  days: Day[];
  payouts: Pay[];
  months: MonthSummary[];
  e: Earnings;
  /** Placený za hotovou beginu (Lucie + Jarin 5. 12. 2026) */
  perBeginaKc?: number | null;
  /** Kč za hotový sáček 500 ml (Lucie 5. 12. 2026) */
  perSacekKc?: number | null;
  production?: React.ReactNode;
  initialTab?: "ted" | "vyroba" | "vyplata" | "hotovo";
}) {
  const { months, e, days, payouts } = props;
  const [current, ...rest] = months;
  const older = rest.slice(0, 3);
  const first = props.name.split(" ")[0];

  const pay = (
    <>
      <section className="panel" style={{ marginTop: 0 }}>
        <h2>💰 Moje výplata</h2>
        <p className="msub">Výplata za měsíc chodí do 15. dalšího měsíce. Zálohy se z ní odečtou.</p>
        {props.perBeginaKc ? (
          <>
            <p className="msub">
              <b>Dostáváš {props.perBeginaKc} Kč za každou hotovou beginu 3 l{props.perSacekKc ? ` a ${props.perSacekKc} Kč za každý hotový sáček 500 ml` : ""}.</b> Za den bez hotových kusů se nic nepřipisuje.
            </p>
            {/* Lucie 5. 12. 2026 */}
            <p className="msub">
              <b>V den, kdy pracuješ, máš v ceně 1 teplé jídlo a 4 nealko nápoje z produktů Beginy</b> – čaj, sirup nebo limonádu, jeden z nich může být káva. Plechovky a jiné nápoje ne. V den, kdy nepracuješ, na jídlo ani nápoje nárok nemáš.
            </p>
          </>
        ) : null}
        <div className="mrow"><span>Dnes</span><span>{e.todayKc === null ? "—" : kc(e.todayKc)}</span></div>
        <div className="mrow"><span>Tento týden</span><span>{kc(e.weekKc)}</span></div>
        <div className="mline" />
        <div className="mrow" style={{ fontWeight: 800, textTransform: "capitalize" }}><span>{monthName(current.month)} {current.month.slice(0, 4)}</span><span /></div>
        <div className="mrow"><span>Odpracováno (započítá se do výplaty)</span><span>{kc(current.earnedKc)}</span></div>
        <div className="mrow"><span>Zálohy</span><span>{current.advancesKc ? `− ${kc(current.advancesKc)}` : kc(0)}</span></div>
        {current.settledKc > 0 && <div className="mrow"><span>Už vyplaceno</span><span>− {kc(current.settledKc)}</span></div>}
        <div className="mbig"><span>Výplata {dayShort(current.payDay)}</span><b>{kc(current.toPayKc)}</b></div>
        {older.length > 0 && (
          <div className="mlist">
            {older.map((m) => (
              <div key={m.month} className="mitem">
                <span style={{ textTransform: "capitalize" }}>
                  {monthName(m.month)} {m.month.slice(0, 4)}
                  <small style={{ textTransform: "none" }}>odpracováno {kc(m.earnedKc)}{m.advancesKc ? ` · zálohy ${kc(m.advancesKc)}` : ""}</small>
                </span>
                {m.toPayKc > 0 ? (
                  <b>{kc(m.toPayKc)}<small>výplata {dayShort(m.payDay)}</small></b>
                ) : (
                  <span className="ok">vyplaceno ✓</span>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="panel">
        <h2>📅 Odpracované dny</h2>
        {days.length === 0 ? (
          <p className="msub">Zatím žádné.</p>
        ) : (
          <div className="mlist">
            {days.slice(0, 14).map((d) => (
              <div key={d.id} className="mitem">
                <span>{dayLabel(d.day)}{d.note && <small>{d.note}</small>}</span>
                <b>{kc(d.amountKc)}</b>
              </div>
            ))}
          </div>
        )}
        {payouts.length > 0 && (
          <>
            <h2 style={{ fontSize: 20, marginTop: 16 }}>Co jsem už dostal</h2>
            <div className="mlist">
              {payouts.slice(0, 10).map((p) => (
                <div key={p.id} className="mitem">
                  <span>{dayLabel(p.paidOn)}<small>{p.kind === "vyplata" ? `výplata za ${monthName(p.forMonth)}` : "záloha"}</small></span>
                  <b>{kc(p.amountKc)}</b>
                </div>
              ))}
            </div>
          </>
        )}
        <p className="foot">{props.perBeginaKc ? "Hotové beginy a sáčky se připíšou, až je Jarin potvrdí." : "Den se připíše, až ho Jarin potvrdí jako odpracovaný."}</p>
      </section>
    </>
  );

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@500;700;800&family=Nunito:wght@400;600;800&display=swap" precedence="default" />
      <MiseCard
        token={props.token}
        first={first}
        mode={props.mode}
        hrefs={props.hrefs}
        dayText={navLabel(props.day, props.today)}
        tasks={props.tasks}
        personal={props.personal}
        streak={props.streak}
        production={props.production}
        pay={pay}
        initialTab={props.initialTab}
      />
    </>
  );
}
