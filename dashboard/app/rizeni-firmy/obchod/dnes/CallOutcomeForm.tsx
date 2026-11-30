"use client";

import { useActionState, useEffect, useState } from "react";
import { logDailyCallOutcomeAction, type LogCallOutcomeActionState } from "./actions";
import { useDailyCallOutcomeContext } from "./DailyCallOutcomeContext";
import { CALL_RESULTS } from "@/lib/data/dailyCallsValidation";
import { CALL_RESULT_LABELS } from "./dailyCallLabels";
import { LEAD_STAGES } from "@/lib/data/leadValidation";
import { STAGE_LABELS } from "../leadLabels";
import type { CallResult } from "@/lib/data/dailyCallsValidation";
import type { LeadStage } from "@/lib/data/leadValidation";
import HeardFromField from "../leady/[id]/HeardFromField";
import { isHeardFrom, type HeardFrom } from "@/lib/data/heardFrom";

const initialState: LogCallOutcomeActionState = { status: "idle" };

// Security Phase 19 (Denní volání 1.0) — zápis výsledku hovoru. Výsledek
// (CALL_RESULTS) i poznámka jsou povinné (žádná prázdná/"beze změny"
// možnost u výsledku — schváleno explicitně, výsledek hovoru NENÍ obchodní
// fáze). Posun fáze je samostatný, nepovinný select s výchozí "Fázi
// neměnit" — stejná konvence jako CallLogForm. Datum dalšího kontaktu je
// nepovinné, KROMĚ výsledku "Zavolat později" — vynucení je na serveru
// (validateDailyCallOutcomeInput), UI to jen napovídá.
//
// Etapa 0 (rozhodnutí 3 a 6): čas je nepovinný (bez času = 09:00
// Europe/Prague), nevyplněný termín zachová stávající a smazání je
// výslovná volba "Smazat naplánovaný kontakt".
export default function CallOutcomeForm({
  itemId,
  heardFrom = null,
  suggestedHeardFrom = null,
}: {
  itemId: string;
  heardFrom?: string | null;
  suggestedHeardFrom?: HeardFrom | null;
}) {
  const knownHeardFrom = heardFrom !== null && isHeardFrom(heardFrom);
  const [heardValue, setHeardValue] = useState<string>(knownHeardFrom ? "" : (suggestedHeardFrom ?? ""));
  const [heardDetail, setHeardDetail] = useState("");
  const boundAction = logDailyCallOutcomeAction.bind(null, itemId);
  const [state, formAction, pending] = useActionState(boundAction, initialState);
  const [expanded, setExpanded] = useState(false);
  const [result, setResult] = useState("");
  const outcomeCtx = useDailyCallOutcomeContext();

  // Security Phase 21 (Denní volání 1.1) — bod 3 schváleného zadání:
  // potvrzení musí žít MIMO tuhle komponentu (karta i tenhle formulář
  // samy zmizí ze serverových dat, jakmile revalidace uvidí položku jako
  // `done`), proto se úspěch jen OZNÁMÍ nahoru přes Context, nevykresluje
  // se tady lokálně.
  useEffect(() => {
    if (state.status === "saved") {
      outcomeCtx?.notifySaved(state);
    }
  }, [state, outcomeCtx]);

  if (!expanded) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        className="text-sm font-medium text-begina-primary-50 bg-begina-primary-900 rounded-lg px-4 py-2 self-start"
      >
        Zapsat výsledek
      </button>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-3 pt-2 border-t border-neutral-100">
      <div>
        <label htmlFor={`result-${itemId}`} className="text-xs text-neutral-500 mb-1 block">
          Výsledek hovoru
        </label>
        <select
          id={`result-${itemId}`}
          name="result"
          value={result}
          onChange={(e) => setResult(e.target.value)}
          className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm text-begina-primary-900 bg-white"
        >
          <option value="" disabled>
            Vyberte výsledek…
          </option>
          {CALL_RESULTS.map((r: CallResult) => (
            <option key={r} value={r}>
              {CALL_RESULT_LABELS[r]}
            </option>
          ))}
        </select>
      </div>

      {(result === "reached_interested" || result === "reached_not_interested") && (
        <HeardFromField
          idPrefix={`dc-${itemId}`}
          required={!knownHeardFrom && result === "reached_interested"}
          known={knownHeardFrom}
          value={heardValue}
          detail={heardDetail}
          onChange={(next) => {
            if (next.value !== undefined) setHeardValue(next.value);
            if (next.detail !== undefined) setHeardDetail(next.detail);
          }}
        />
      )}

      <textarea
        name="note"
        rows={2}
        placeholder="Co bylo domluveno…"
        className="w-full px-3 py-2.5 border border-neutral-200 rounded-lg text-sm text-begina-primary-900"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor={`stageChange-${itemId}`} className="text-xs text-neutral-500 mb-1 block">
            Posunout fázi na
          </label>
          <select
            id={`stageChange-${itemId}`}
            name="stageChange"
            defaultValue=""
            className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm text-begina-primary-900 bg-white"
          >
            <option value="">Fázi neměnit</option>
            {LEAD_STAGES.map((stage: LeadStage) => (
              <option key={stage} value={stage}>
                {STAGE_LABELS[stage]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`nextFollowUpAtDate-${itemId}`} className="text-xs text-neutral-500 mb-1 block">
            Další kontakt{result === "no_answer" ? " (prázdné = naplánuje se samo: den 3/10/20)" : result === "invalid_contact" ? "" : " (povinné u aktivního leadu)"}
          </label>
          <div className="flex gap-2">
            <input
              id={`nextFollowUpAtDate-${itemId}`}
              name="nextFollowUpAtDate"
              type="date"
              required={result === "call_back_later"}
              className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm text-begina-primary-900"
            />
            <input
              id={`nextFollowUpAtTime-${itemId}`}
              name="nextFollowUpAtTime"
              type="time"
              aria-label="Čas dalšího kontaktu"
              className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm text-begina-primary-900"
            />
          </div>
          <p className="text-xs text-neutral-400 mt-1">Bez času = 9:00. Nevyplněno = termín zůstane beze změny.</p>
        </div>
      </div>

      {result !== "call_back_later" && (
        <label className="flex items-center gap-2 text-sm text-neutral-600">
          <input type="checkbox" name="clearFollowUp" className="h-4 w-4" />
          Smazat naplánovaný další kontakt
        </label>
      )}

      {state.status === "error" && <p className="text-sm text-begina-accent-700">{state.error}</p>}

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={pending}
          className="text-sm font-medium text-begina-primary-50 bg-begina-primary-900 rounded-lg px-4 py-2 disabled:opacity-50"
        >
          {pending ? "Ukládám…" : "Uložit výsledek"}
        </button>
        <button
          type="button"
          onClick={() => setExpanded(false)}
          className="text-sm font-medium text-neutral-500 px-4 py-2"
        >
          Zrušit
        </button>
      </div>
    </form>
  );
}
