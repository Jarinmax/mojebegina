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
      <p className="text-xs text-neutral-600">Napiš nebo nadiktuj jednou větou, co má zákazník dostat (co jsi slíbil). E-mail připravíme a pošleme za tebe.</p>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={2}
        placeholder="např. slíbil jsem video, cenu za porci a vzorky k první begině"
        className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm text-begina-primary-900"
      />
      <div className="flex flex-wrap items-center gap-2">
        <DictateButton onText={(t) => setText((prev) => (prev ? `${prev} ${t}` : t))} />
        <button
          type="button"
          disabled={text.trim().length < 3 || busy}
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
