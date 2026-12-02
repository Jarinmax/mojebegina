"use client";
// E-maily zákazníkům píše kancelář (Lucie 2. 12. 2026): obchodníci psát neumějí a šablony
// byly obecné. Obchodník napíše nebo nadiktuje jednu větu, co má zákazník dostat (co slíbil),
// a klikne Připravit. Do historie leadu se zapíše žádost; e-mail připraví Claude, schválí Lucie
// a odejde z info@ jménem obchodníka. Denní přehled leadů žádosti hledá podle REQUEST_PREFIX.
import { useState, useTransition } from "react";
import DictateButton from "./DictateButton";
import { requestLeadEmailAction } from "./emailActions";

export default function LeadEmailRequest({ leadId, pending: initialPending }: { leadId: string; pending: { text: string; at: string } | null }) {
  const [text, setText] = useState("");
  const [pendingReq, setPendingReq] = useState(initialPending);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-begina-primary-200 bg-white p-3">
      <p className="text-sm font-medium text-begina-primary-900">📤 E-mail zákazníkovi</p>
      {pendingReq && (
        <p className="rounded-md bg-amber-50 px-2 py-1.5 text-xs text-amber-900">
          ⏳ <b>E-mail se připravuje</b> ({pendingReq.at}): „{pendingReq.text}“. Odejde z info@ tvým jménem, v leadu pak uvidíš „E-mail odeslán“.
        </p>
      )}
      <div className="text-xs text-neutral-600">
        <p>Nadiktuj klidně celou domluvu, čím víc, tím lepší e-mail. Řekni hlavně:</p>
        <ul className="mt-1 list-disc pl-4">
          <li>co ochutnal a co mu chutnalo,</li>
          <li>co a kolik chce (polévky, sirupy, jak často),</li>
          <li>co jsi slíbil poslat (video, cenu, vzorky, leták),</li>
          <li>na co se ptal a co ho trápí (cena, doprava, porce),</li>
          <li>kdy se ozveš nebo co se domluvilo dál.</li>
        </ul>
        <p className="mt-1">E-mail z toho připravíme a pošleme za tebe.</p>
      </div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={5}
        placeholder="např. Ochutnal dýňovou a kulajdu, chutnalo. Chce zkusit 2 × 3 l týdně. Slíbil jsem video, jak se ohřívá párou, a cenu za porci. Ptal se na dopravu. Zavolám v pondělí."
        className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm text-begina-primary-900"
      />
      <div className="flex flex-wrap items-center gap-2">
        <DictateButton onText={(t) => setText((prev) => (prev ? `${prev} ${t}` : t))} />
        <button
          type="button"
          disabled={text.trim().length < 20 || busy}
          onClick={() =>
            start(async () => {
              setError(null);
              const res = await requestLeadEmailAction(leadId, text.trim());
              if (res.ok) {
                setPendingReq({ text: text.trim(), at: "teď" });
                setText("");
              } else setError(res.error);
            })
          }
          className="rounded-lg bg-begina-primary-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-40"
        >
          {busy ? "Ukládám…" : "Připravit e-mail"}
        </button>
      </div>
      {error && <p className="text-xs text-begina-accent-700">{error}</p>}
    </div>
  );
}
