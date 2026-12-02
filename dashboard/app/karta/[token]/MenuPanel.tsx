"use client";

// Týdenní menu v kartě kuchařky (Jarin 2. 12. 2026): vyfotí menu, appka z fotky
// udělá návrh po dnech. Kuchařka smí jen přidávat — upravuje a maže jen vedení.
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { compressPhoto } from "@/lib/brigadnici/client/compressPhoto";
import { COURSES, courseLabel, weekDays, weekLabel } from "@/lib/brigadnici/menuShared";
import { menuAddItemAction, menuSubmitAction } from "../actions";

export type MenuView = {
  taskId: string;
  id: string;
  weekStart: string;
  status: string;
  aiStatus: string | null;
  submitted: boolean;
  photos: string[];
  items: { id: string; day: string | null; course: string; text: string; priceKc: number | null; source: string; authorName: string | null; edited: boolean }[];
};

const kc = (n: number) => `${n.toLocaleString("cs-CZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Kč`;
const order = (c: string) => COURSES.findIndex((x) => x.key === c);

export default function MenuPanel({ token, menus }: { token: string; menus: MenuView[] }) {
  return (
    <>
      {menus.map((m) => (
        <OneMenu key={m.id} token={token} m={m} />
      ))}
    </>
  );
}

function OneMenu({ token, m }: { token: string; m: MenuView }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState({ day: "", course: "hlavni", text: "", price: "" });
  const locked = m.status === "schvaleno";
  const days = weekDays(m.weekStart);
  const groups = [{ date: null as string | null, label: "Celý týden", short: "" }, ...days.map((d) => ({ date: d.date as string | null, label: d.name, short: d.short }))]
    .map((g) => ({ ...g, items: m.items.filter((i) => i.day === g.date).sort((a, b) => order(a.course) - order(b.course)) }))
    .filter((g) => g.items.length > 0 || g.date !== null);

  async function upload(file: File) {
    setBusy(true);
    setMsg("");
    try {
      const blob = await compressPhoto(file);
      const f = new FormData();
      f.set("token", token);
      f.set("menuId", m.id);
      f.set("photo", blob, "menu.jpg");
      const res = await fetch("/api/karta/menu-foto", { method: "POST", body: f });
      const body = (await res.json().catch(() => ({}))) as { error?: string; added?: number };
      if (!res.ok) throw new Error(body.error ?? "Fotku se nepodařilo nahrát.");
      setMsg(body.added ? `Hotovo – z fotky jsem přečetl ${body.added} jídel. Zkontroluj je níž.` : "Fotka je uložená, ale jídla se z ní přečíst nepodařilo. Jarin to uvidí, nebo je dopiš níž.");
      router.refresh();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Fotku se nepodařilo nahrát.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function add() {
    if (form.text.trim().length < 2) {
      setMsg("Napiš název jídla.");
      return;
    }
    setBusy(true);
    const price = Number(form.price.replace(",", "."));
    const ok = await menuAddItemAction(token, m.id, { day: form.day || null, course: form.course, text: form.text, priceKc: form.price && Number.isFinite(price) ? price : null });
    setBusy(false);
    setMsg(ok ? "Přidáno." : "Neuložilo se – zkus to znovu.");
    if (ok) {
      setForm((x) => ({ ...x, text: "", price: "" }));
      router.refresh();
    }
  }

  return (
    <section className="panel menu">
      <h2>
        🍽 Menu na týden {weekLabel(m.weekStart)}
        {locked ? <span className="badge ok">schváleno</span> : m.submitted ? <span className="badge">odevzdáno</span> : null}
      </h2>
      <p className="msub">{locked ? "Jarin menu schválil. Změny už dělá jen on." : "Vyfoť menu, appka z něj udělá návrh po dnech. Zapsané už neměníš – chybí-li něco, přidej to. Opravy dělá Jarin."}</p>

      {m.photos.length > 0 && (
        <div className="mphotos">
          {m.photos.map((id) => (
            // eslint-disable-next-line @next/next/no-img-element
            <a key={id} href={`/api/karta/menu-foto/${id}?t=${token}`} target="_blank" rel="noreferrer"><img src={`/api/karta/menu-foto/${id}?t=${token}`} alt="Fotka menu" /></a>
          ))}
        </div>
      )}

      {!locked && (
        <>
          <input ref={input} type="file" accept="image/*" capture="environment" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
          <button type="button" className="mbtn" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? "Pracuju…" : m.photos.length ? "📷 Přidat další fotku" : "📷 Vyfotit menu"}
          </button>
          {busy && <div className="reading">⏳ Čtu menu z fotky… může to trvat až minutu, nezavírej stránku.</div>}
        </>
      )}
      {m.aiStatus === "chyba" && !busy && <div className="err" style={{ marginTop: 8 }}>Poslední fotku se nepodařilo přečíst. Zkus ji vyfotit znovu, rovně a se světlem.</div>}
      {msg && <div className="hint" style={{ color: "#0f766e" }}>{msg}</div>}

      {groups.map((g) => (
        <div key={g.date ?? "tyden"} className="mday">
          <h3>
            {g.label} <small>{g.short}</small>
          </h3>
          {g.items.length === 0 ? (
            <div className="foot" style={{ marginTop: 0 }}>Zatím nic.</div>
          ) : (
            g.items.map((i) => (
              <div key={i.id} className="mfood">
                <span className="co">{courseLabel(i.course)}</span>
                <span>{i.text}</span>
                <span className="pr">{i.priceKc != null ? kc(i.priceKc) : ""}</span>
                <small>
                  {i.source === "foto" ? "📷 z fotky" : `✍️ ${i.authorName ?? ""}`}
                  {i.edited ? " · upravil Jarin" : ""}
                </small>
              </div>
            ))
          )}
        </div>
      ))}

      {!locked && (
        <div className="mform">
          <b>➕ Přidat jídlo</b>
          <div className="row">
            <select value={form.day} onChange={(e) => setForm({ ...form, day: e.target.value })} aria-label="Den">
              <option value="">Celý týden</option>
              {days.map((d) => (
                <option key={d.date} value={d.date}>{d.name} {d.short}</option>
              ))}
            </select>
            <select value={form.course} onChange={(e) => setForm({ ...form, course: e.target.value })} aria-label="Chod">
              {COURSES.map((c) => (
                <option key={c.key} value={c.key}>{c.label}</option>
              ))}
            </select>
          </div>
          <input value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} placeholder="Název jídla, např. Kuřecí řízek, bramborová kaše" aria-label="Jídlo" />
          <input value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} inputMode="decimal" placeholder="Cena v Kč (nepovinné)" aria-label="Cena" />
          <button type="button" className="mbtn" disabled={busy} onClick={add}>Přidat</button>
        </div>
      )}

      {!locked && !m.submitted && m.items.length > 0 && (
        <button
          type="button"
          className="mbtn sec"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            const ok = await menuSubmitAction(token, m.id);
            setBusy(false);
            setMsg(ok ? "Menu je odevzdané Jarinovi. Díky!" : "Nepodařilo se – zkus znovu.");
            router.refresh();
          }}
        >
          🏁 Hotovo – odevzdat menu Jarinovi
        </button>
      )}
    </section>
  );
}
