"use client";
// Jarin 7. 12. 2026: obchodník nadiktuje domluvu, klikne „Připravit e-mail“ a během pár vteřin
// má na kartě hotový návrh, který upraví a sám odešle (z info@, kopie info@, celý text do historie).
// Dřív se jen uložila žádost „📤 Žádost o e-mail…“ a e-mail nikdy nevznikl (Lucie 2. 12. 2026).
import { useState, useTransition } from "react";
import DictateButton from "./DictateButton";
import { draftLeadEmailAction, proofreadLeadEmailAction, sendLeadEmailAction } from "./emailActions";
import { salutation } from "@/lib/obchod/salutation";
import { hasBareGreeting } from "@/lib/obchod/leadEmailFormat";

function newKey(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
}

export default function LeadEmailRequest({ leadId, email, contactName = null }: { leadId: string; email: string; contactName?: string | null }) {
  const [text, setText] = useState("");
  // Lucie 11. 12. 2026: oslovení vždy jménem – když ho karta nezná (např. „Lost & Found“), obchodník ho doplní.
  const [who, setWho] = useState(() => (hasBareGreeting(salutation(contactName)) ? "" : (contactName ?? "").trim()));
  const greeting = salutation(who);
  const greetingOk = !hasBareGreeting(greeting);
  const [draft, setDraft] = useState<{ subject: string; body: string; key: string } | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Lucie 11. 12. 2026: čeština se opraví před odesláním; po opravě odejde až druhým klepnutím.
  const [proofed, setProofed] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, start] = useTransition();

  if (sentTo) {
    return (
      <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
        ✅ E-mail odeslán na {sentTo} a uložen do historie leadu.
        <button type="button" onClick={() => setSentTo(null)} className="ml-2 text-xs underline underline-offset-2">
          napsat další
        </button>
      </div>
    );
  }

  if (draft) {
    return (
      <div className="flex flex-col gap-2 rounded-lg border border-begina-primary-200 bg-white p-3">
        <p className="text-sm font-medium text-begina-primary-900">📤 Návrh e-mailu – uprav a odešli</p>
        <p className="text-xs text-neutral-500">
          Komu: <span className="font-medium text-begina-primary-900">{email}</span> · odejde z info@begina.cz, kopie do info@
        </p>
        <input
          value={draft.subject}
          onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
          aria-label="Předmět"
          className="rounded-lg border border-neutral-200 px-3 py-2 text-sm font-medium text-begina-primary-900"
        />
        <textarea
          value={draft.body}
          onChange={(e) => {
            setDraft({ ...draft, body: e.target.value });
            setNotice(null);
          }}
          aria-label="Text e-mailu"
          rows={16}
          className="rounded-lg border border-neutral-200 px-3 py-2 text-sm text-begina-primary-900"
        />
        <p className="text-xs text-neutral-500">Zkontroluj hlavně čísla, jména a termíny – návrh psala AI.</p>
        {hasBareGreeting(draft.body) && (
          <p className="text-sm text-begina-accent-700">⚠️ Chybí oslovení jménem – oprav první řádek na „Dobrý den, pane …,“ / „Dobrý den, paní …,“.</p>
        )}
        {notice && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{notice}</p>}
        {error && <p className="text-sm text-begina-accent-700">{error}</p>}
        <div className="flex gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              start(async () => {
                setError(null);
                if (proofed !== draft.body) {
                  const pr = await proofreadLeadEmailAction(draft.body);
                  setProofed(pr.text);
                  if (pr.changed) {
                    setDraft({ ...draft, body: pr.text });
                    setNotice("✏️ Opravila jsem češtinu (pravopis a čárky). Zkontroluj text a klepni znovu na Odeslat.");
                    return;
                  }
                }
                setNotice(null);
                const res = await sendLeadEmailAction(leadId, { subject: draft.subject, body: draft.body, templateKind: "ai_navrh", key: draft.key });
                if (res.ok) {
                  setDraft(null);
                  setText("");
                  setSentTo(res.to);
                } else setError(res.error);
              })
            }
            className="flex-1 rounded-xl bg-begina-primary-900 px-4 py-3 text-base font-semibold text-white disabled:opacity-50"
          >
            {busy ? (proofed !== draft.body ? "Kontroluji češtinu…" : "Odesílám…") : "Odeslat e-mail"}
          </button>
          <button type="button" disabled={busy} onClick={() => setDraft(null)} className="rounded-xl border border-neutral-300 px-4 py-3 text-sm">
            Zpět
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-begina-primary-200 bg-white p-3">
      <p className="text-sm font-medium text-begina-primary-900">📤 E-mail zákazníkovi</p>
      <div className="text-xs text-neutral-600">
        <p>Nadiktuj celou domluvu, čím víc, tím lepší e-mail. Řekni hlavně:</p>
        <ul className="mt-1 list-disc pl-4">
          <li>co ochutnal a co mu chutnalo,</li>
          <li>co a kolik chce (polévky, sirupy, jak často),</li>
          <li>co jsi slíbil poslat (video, cenu, vzorky, leták),</li>
          <li>na co se ptal a co ho trápí (cena, doprava, porce),</li>
          <li>kdy se ozveš nebo co se domluvilo dál.</li>
        </ul>
        <p className="mt-1">Návrh e-mailu se ukáže hned tady – upravíš ho a odešleš.</p>
      </div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={5}
        placeholder="např. Ochutnal dýňovou a kulajdu, chutnalo. Chce zkusit 2 × 3 l týdně. Slíbil jsem video, jak se ohřívá párou, a cenu za porci. Ptal se na dopravu. Zavolám v pondělí."
        className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm text-begina-primary-900"
      />
      <label className="flex flex-col gap-1 text-xs text-neutral-600">
        Koho oslovit (jméno a příjmení zákazníka)
        <input
          value={who}
          onChange={(e) => setWho(e.target.value)}
          placeholder="např. Jana Nováková"
          autoComplete="off"
          className="rounded-lg border border-neutral-200 px-3 py-2 text-base text-begina-primary-900"
        />
        <span className={greetingOk ? "text-emerald-700" : "text-begina-accent-700"}>
          {greetingOk ? `E-mail začne: ${greeting}` : "Doplň jméno a příjmení – e-mail nesmí začínat jen „Dobrý den,“."}
        </span>
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <DictateButton onText={(t) => setText((prev) => (prev ? `${prev} ${t}` : t))} />
        <button
          type="button"
          disabled={text.trim().length < 20 || !greetingOk || busy}
          onClick={() =>
            start(async () => {
              setError(null);
              const res = await draftLeadEmailAction(leadId, text.trim(), who.trim());
              if (res.ok) setDraft({ subject: res.subject, body: res.body, key: newKey() });
              else setError(res.error);
            })
          }
          className="rounded-lg bg-begina-primary-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-40"
        >
          {busy ? "Píšu návrh… (pár vteřin)" : "Připravit e-mail"}
        </button>
      </div>
      {error && <p className="text-xs text-begina-accent-700">{error}</p>}
    </div>
  );
}
