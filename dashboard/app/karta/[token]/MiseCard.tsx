"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { compressPhoto } from "@/lib/brigadnici/client/compressPhoto";
import { daysLabel, points } from "@/lib/brigadnici/mise";
import { personalAddAction, personalDeleteAction, personalToggleAction, toggleTaskAction } from "../actions";
import { burst, chime, undoSound, unlockAudio } from "./fx";
import TaskFiles, { type TaskFileView } from "./TaskFiles";

export type MiseTask = { id: string; title: string; photoRequired: boolean; doneAt: string | null; hasPhoto: boolean; kind: Kind; files?: TaskFileView[] };
export type MisePersonal = { id: string; title: string; done: boolean };
type Kind = "vyroba" | "recept" | "menu" | "expedice" | "foto" | "ostatni";

const KIND: Record<Kind, string> = { vyroba: "Výroba", recept: "Nový recept", menu: "Menu na týden", expedice: "Expedice", foto: "📷 S fotkou", ostatni: "Úkol" };
const PRAISE = ["Stabilita!", "Disciplína!", "Úspěch!", "Paráda!", "Jedeš!", "Tak se to dělá.", "Šampión!", "Krok za krokem!", "Další dole!"];
const HOLD_MS = 1500;
const praise = () => PRAISE[Math.floor(Math.random() * PRAISE.length)];

const Check = () => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

type Props = {
  token: string;
  first: string;
  mode: "prace" | "osobni";
  hrefs: { prace: string; osobni: string; prev: string | null; next: string | null };
  dayText: string;
  tasks: MiseTask[];
  personal: MisePersonal[];
  streak: number;
  production?: React.ReactNode;
  pay?: React.ReactNode;
  initialTab?: "ted" | "vyroba" | "vyplata" | "hotovo";
};

export default function MiseCard(p: Props) {
  const router = useRouter();
  const [, start] = useTransition();
  const [tab, setTab] = useState<"ted" | "vyroba" | "vyplata" | "hotovo">(p.initialTab ?? "ted");
  const [over, setOver] = useState<Record<string, boolean>>({});
  const [gone, setGone] = useState<Record<string, true>>({});
  const [cheer, setCheer] = useState("");
  const [win, setWin] = useState(false);
  const fx = useRef<HTMLCanvasElement>(null);

  const isDone = (id: string, server: boolean) => over[id] ?? server;
  const work = p.tasks.map((t) => ({ ...t, done: isDone(t.id, !!t.doneAt) }));
  const mine = p.personal.filter((t) => !gone[t.id]).map((t) => ({ ...t, done: isDone(t.id, t.done) }));
  const os = p.mode === "osobni";

  const list = os ? mine : work;
  const n = list.filter((t) => t.done).length;
  const all = list.length;
  const pct = all ? Math.round((n / all) * 100) : 0;

  function celebrate(level: 1 | 2 | 3 | 4, nextDone: number) {
    chime(level);
    setCheer(praise());
    burst(fx.current, 18);
    if (!os && nextDone === all && all > 0)
      setTimeout(() => {
        chime(4);
        burst(fx.current, 90, true);
        setWin(true);
      }, 450);
  }

  function toggleWork(t: (typeof work)[number]) {
    if (t.kind === "recept" || t.kind === "menu") {
      setCheer(t.kind === "menu" ? "Menu odevzdáš dole v kartě menu." : "Recept se dokončí v kartě receptu dole.");
      return;
    }
    const now = !t.done;
    setOver((o) => ({ ...o, [t.id]: now }));
    if (now) celebrate(t.kind === "vyroba" || t.kind === "expedice" ? 3 : 2, n + 1);
    else {
      undoSound();
      setCheer("");
    }
    const f = new FormData();
    f.set("token", p.token);
    f.set("taskId", t.id);
    start(async () => {
      await toggleTaskAction(f);
      router.refresh();
    });
  }

  function togglePersonal(t: (typeof mine)[number]) {
    const now = !t.done;
    setOver((o) => ({ ...o, [t.id]: now }));
    if (now) celebrate(2, n + 1);
    else undoSound();
    start(async () => {
      await personalToggleAction(p.token, t.id);
      router.refresh();
    });
  }

  const tabs: [typeof tab, string, number | null][] = [
    ["ted", "🎯 Teď", work.filter((t) => !t.done).length],
    ["vyroba", "Výroba", work.filter((t) => !t.done && (t.kind === "vyroba" || t.kind === "recept" || t.kind === "menu")).length],
    ["vyplata", "💰 Výplata", null],
    ["hotovo", "✅ Hotové", work.filter((t) => t.done).length],
  ];
  const vis = work.filter((t) => (tab === "hotovo" ? t.done : tab === "ted" ? !t.done : tab === "vyroba" ? !t.done && (t.kind === "vyroba" || t.kind === "recept" || t.kind === "menu") : false));

  return (
    <div className="mise" onPointerDownCapture={unlockAudio}>
      <div className="wrap">
        <h1>{os ? `Moje osobní` : `Mise dne · ${p.first}`}</h1>
        <p className="sub">{os ? "Co potřebuješ zařídit ve svém životě. Zapiš si to a hlava je volná na práci." : "Podrž prst na úkolu, dokud se nezaplní. Pak zezelená a cinkne."}</p>
        <p className="motto">
          <span>Stabilita</span> · <span>Disciplína</span> · <span>Úspěch</span>
        </p>

        <nav className="mode" aria-label="Přepnout složku">
          <a href={p.hrefs.prace} className={!os ? "on" : ""}>💼 Práce</a>
          <a href={p.hrefs.osobni} className={os ? "on os" : ""}>🏠 Osobní</a>
        </nav>

        {!os && (
          <div className="daynav">
            {p.hrefs.prev ? <a href={p.hrefs.prev} aria-label="Předchozí den">‹</a> : <span className="dis">‹</span>}
            <b>{p.dayText}</b>
            {p.hrefs.next ? <a href={p.hrefs.next} aria-label="Další den">›</a> : <span className="dis">›</span>}
          </div>
        )}

        <div className="hero">
          <div className="mring">
            <svg viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="42" fill="none" stroke="var(--line)" strokeWidth="12" />
              <circle cx="50" cy="50" r="42" fill="none" stroke={pct === 100 ? "var(--ok)" : os ? "#8b3fd1" : "var(--red)"} strokeWidth="12" strokeLinecap="round" strokeDasharray="264" strokeDashoffset={264 - (264 * pct) / 100} style={{ transition: "stroke-dashoffset .5s, stroke .5s" }} />
            </svg>
            <div className="num">
              <div>
                {pct} %<small>{n} z {all}</small>
              </div>
            </div>
          </div>
          <div className="stats">
            {os ? (
              <>
                <div className="stat"><span>Hotovo</span><b>{n}</b></div>
                <div className="stat"><span>Zbývá</span><b>{all - n}</b></div>
              </>
            ) : (
              <>
                <div className="stat"><span>Body dnes</span><b>{points(n, all)}</b></div>
                <div className="stat"><span>Série dní</span><b>{daysLabel(p.streak)}</b></div>
              </>
            )}
            <div className="cheer" aria-live="polite">{cheer}</div>
          </div>
        </div>

        {os ? (
          <Personal token={p.token} items={mine} onToggle={togglePersonal} onDelete={(id) => {
            setGone((g) => ({ ...g, [id]: true }));
            start(async () => {
              await personalDeleteAction(p.token, id);
              router.refresh();
            });
          }} onAdded={() => router.refresh()} />
        ) : (
          <>
            <div className="tabs" role="tablist">
              {tabs.map(([k, l, c]) => (
                <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>
                  {l}
                  {c ? <i>{c}</i> : null}
                </button>
              ))}
            </div>
            {tab === "vyplata" ? (
              p.pay
            ) : (
              <>
                <div className="list">
                  {vis.length === 0 ? (
                    <div className="empty">{all === 0 ? "Na tenhle den zatím nemáš žádné úkoly." : tab === "hotovo" ? "Zatím nic hotového. Jdeme na to!" : "Všechno hotovo. Paráda! 🎉"}</div>
                  ) : (
                    vis.map((t) => <WorkTask key={t.id} token={p.token} t={t} onToggle={() => toggleWork(t)} onPhotoDone={() => {
                      celebrate(2, n + 1);
                      router.refresh();
                    }} />)
                  )}
                </div>
                {(tab === "ted" || tab === "vyroba") && p.production && <div className="prod">{p.production}</div>}
              </>
            )}
          </>
        )}
      </div>

      <div className={`win${win ? " on" : ""}`} onClick={() => setWin(false)}>
        <div className="winc">
          <div className="trophy" aria-hidden>🏆</div>
          <h2>Všechno hotovo!</h2>
          <p><b>Díky, {p.first}!</b><br />Dneska jsi to dal{p.first.endsWith("a") ? "a" : ""} celý. Zasloužíš si odpočinek.</p>
          <button type="button">Díky, jdu si odpočinout</button>
        </div>
      </div>
      <canvas ref={fx} className="fx" aria-hidden />
    </div>
  );
}

/** Karta úkolu s potvrzením podržením prstu (1,5 s), jako v Misích. */
function Holdable({ className, onConfirm, disabled, children, label }: { className: string; onConfirm: () => void; disabled?: boolean; children: React.ReactNode; label: string; }) {
  const el = useRef<HTMLDivElement>(null);
  const hold = useRef<{ t: ReturnType<typeof setTimeout>; x: number; y: number } | null>(null);
  const cancel = () => {
    if (!hold.current) return;
    clearTimeout(hold.current.t);
    hold.current = null;
    el.current?.classList.remove("holding");
  };
  return (
    <div
      ref={el}
      role="checkbox"
      aria-checked={className.includes(" done")}
      aria-label={label}
      tabIndex={0}
      className={className}
      onPointerDown={(e) => {
        if (disabled || (e.target as HTMLElement).closest("button,a,input,textarea")) return;
        if (e.button !== undefined && e.button !== 0) return;
        const node = el.current;
        if (!node) return;
        void node.offsetWidth;
        node.classList.add("holding");
        hold.current = {
          x: e.clientX,
          y: e.clientY,
          t: setTimeout(() => {
            hold.current = null;
            node.classList.remove("holding");
            if (navigator.vibrate) try { navigator.vibrate(30); } catch {}
            node.classList.remove("pop");
            void node.offsetWidth;
            node.classList.add("pop");
            onConfirm();
          }, HOLD_MS),
        };
      }}
      onPointerUp={cancel}
      onPointerCancel={cancel}
      onPointerLeave={cancel}
      onPointerMove={(e) => {
        if (hold.current && (Math.abs(e.clientX - hold.current.x) > 12 || Math.abs(e.clientY - hold.current.y) > 12)) cancel();
      }}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (!disabled && (e.key === " " || e.key === "Enter")) {
          e.preventDefault();
          onConfirm();
        }
      }}
    >
      {children}
      <div className="hold-fill" />
    </div>
  );
}

function TitleBlock({ title }: { title: string }) {
  const [head, ...rest] = title.split("\n");
  const detail = rest.join("\n").trim();
  return (
    <>
      <div className="tt">{head}</div>
      {detail && <div className="dt">{detail}</div>}
    </>
  );
}

function WorkTask({ token, t, onToggle, onPhotoDone }: { token: string; t: MiseTask & { done: boolean }; onToggle: () => void; onPhotoDone: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cls = `task c-${t.kind}${t.done ? " done" : ""}`;
  const tag = (
    <div className="tag">
      {KIND[t.kind]}
      {t.photoRequired && t.kind !== "foto" ? " · 📷 s fotkou" : ""}
      {t.done && t.doneAt ? ` · hotovo v ${t.doneAt}` : ""}
    </div>
  );
  const box = <div className="box"><Check /></div>;

  async function upload(file: File) {
    setBusy(true);
    setError(null);
    try {
      const blob = await compressPhoto(file);
      const form = new FormData();
      form.set("token", token);
      form.set("taskId", t.id);
      form.set("photo", blob, "foto.jpg");
      const res = await fetch("/api/karta/foto", { method: "POST", body: form });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(body.error ?? "Fotku se nepodařilo nahrát.");
      onPhotoDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Fotku se nepodařilo nahrát.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  if (t.photoRequired)
    return (
      <div className={cls}>
        {box}
        <div>
          {tag}
          <TitleBlock title={t.title} />
          {!t.done && <div className="hint" style={{ color: "#d48a00" }}>📷 Až to bude hotové, vyfoť to – tím je úkol splněný.</div>}
        </div>
        <div className="photo">
          <input ref={input} type="file" accept="image/*" capture="environment" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
          <button type="button" className="pbtn" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? "Nahrávám…" : t.done ? "📷 Nová fotka" : "📷 Vyfotit"}
          </button>
          {t.hasPhoto && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/karta/foto/${t.id}?t=${token}`} alt="Fotka k úkolu" />
          )}
          {error && <div className="err">{error}</div>}
        </div>
        <TaskFiles token={token} taskId={t.id} files={t.files ?? []} />
      </div>
    );

  if (t.kind === "menu")
    return (
      <div className={cls}>
        {box}
        <div>
          {tag}
          <TitleBlock title={t.title} />
          {!t.done && <div className="hint" style={{ color: "#0f766e" }}>👇 Karta menu je níž – nejdřív 📷 vyfoť menu.</div>}
        </div>
      </div>
    );

  if (t.kind === "recept")
    return (
      <div className={cls}>
        {box}
        <div>
          {tag}
          <TitleBlock title={t.title} />
          {!t.done && <div className="hint" style={{ color: "#8b3fd1" }}>👇 Zapisuj suroviny a postup níž v kartě receptu, na konci výsledek.</div>}
        </div>
      </div>
    );

  return (
    <Holdable className={cls} onConfirm={onToggle} label={t.done ? "Podrž pro vrácení" : "Podrž prst, až to bude hotové"}>
      {box}
      <div>
        {tag}
        <TitleBlock title={t.title} />
        {!t.done && <div className="hint">👆 Hotovo? Podrž prst, dokud se nezaplní.</div>}
      </div>
      <TaskFiles token={token} taskId={t.id} files={t.files ?? []} />
    </Holdable>
  );
}

function Personal({ token, items, onToggle, onDelete, onAdded }: { token: string; items: (MisePersonal & { done: boolean })[]; onToggle: (t: MisePersonal & { done: boolean }) => void; onDelete: (id: string) => void; onAdded: () => void }) {
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const open = items.filter((t) => !t.done);
  const done = items.filter((t) => t.done);
  async function add() {
    if (!text.trim()) {
      setErr("Nejdřív něco napiš nebo nadiktuj.");
      return;
    }
    setSaving(true);
    setErr("");
    const ok = await personalAddAction(token, text);
    setSaving(false);
    if (!ok) {
      setErr("Neuložilo se – zkus to znovu.");
      return;
    }
    setText("");
    onAdded();
  }
  const row = (t: MisePersonal & { done: boolean }) => (
    <Holdable key={t.id} className={`task c-osobni${t.done ? " done" : ""}`} onConfirm={() => onToggle(t)} label={t.done ? "Podrž pro vrácení" : "Podrž prst, až to bude hotové"}>
      <div className="box"><Check /></div>
      <div style={{ paddingRight: 36 }}>
        <div className="tag">Osobní</div>
        <TitleBlock title={t.title} />
      </div>
      <button type="button" className="del" aria-label="Smazat" onClick={() => onDelete(t.id)}>✕</button>
    </Holdable>
  );
  return (
    <>
      <div className="lock">🔒 <span>Tuhle složku vidíš <b>jen ty</b>. Jarin ani nikdo jiný ji nevidí a do výplaty se nepočítá.</span></div>
      <div className="add">
        <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Např.: Zavolat k doktorovi, koupit dárek mámě…" aria-label="Nový osobní úkol" />
        <button type="button" disabled={saving} onClick={add}>{saving ? "Ukládám…" : "➕ Přidat osobní úkol"}</button>
        {err && <div className="err">{err}</div>}
      </div>
      <div className="list">
        {open.length === 0 && done.length === 0 && <div className="empty">Zatím tu nic nemáš. Napiš si první věc nahoře.</div>}
        {open.map(row)}
        {done.length > 0 && <div className="tag" style={{ color: "var(--mut)", marginTop: 6 }}>✅ Hotové za poslední týden</div>}
        {done.map(row)}
      </div>
    </>
  );
}
