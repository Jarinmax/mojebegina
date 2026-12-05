"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateLeadStageAction } from "../../actions";
import { STAGE_LABELS } from "../../leadLabels";
import { LEAD_STAGES, type LeadStage } from "@/lib/data/leadValidation";

// Lucie 5. 12. 2026: „Tam žádný Více možností nevidím… celá karta je strašně
// složitá.“ Fáze se proto mění nahoře na kartě jedním výběrem a hned se
// uloží — bez hovoru, bez dalších polí. „Zákazník“ tu není: na zákazníka se
// lead převádí tlačítkem „Převést na zákazníka“ (propojení s firmou).
const CHOICES = LEAD_STAGES.filter((s) => s !== "converted" && s !== "new");

export default function LeadStageSelect({ leadId, stage }: { leadId: string; stage: LeadStage }) {
  const router = useRouter();
  const [value, setValue] = useState<string>(stage);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const options: LeadStage[] = (CHOICES as LeadStage[]).includes(stage) ? CHOICES : [stage, ...CHOICES];

  return (
    <div className="flex-1 min-w-[10rem]">
      <label htmlFor={`stage-${leadId}`} className="block text-[11px] text-neutral-500 mb-0.5">
        Fáze {pending ? "· ukládám…" : ""}
      </label>
      <select
        id={`stage-${leadId}`}
        value={value}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.value;
          const prev = value;
          setValue(next);
          setMsg(null);
          startTransition(async () => {
            const fd = new FormData();
            fd.set("stage", next);
            const res = await updateLeadStageAction(leadId, null, fd);
            if (res && "error" in res) {
              setValue(prev);
              setMsg({ ok: false, text: res.error });
            } else {
              setMsg({ ok: true, text: `Uloženo: ${STAGE_LABELS[next as LeadStage] ?? next}` });
              router.refresh();
            }
          });
        }}
        className="w-full rounded-xl border-2 border-begina-primary-900 bg-white px-3 py-2.5 text-base font-semibold text-begina-primary-900 disabled:opacity-60"
      >
        {options.map((s) => (
          <option key={s} value={s}>
            {STAGE_LABELS[s]}
          </option>
        ))}
      </select>
      {msg && <p className={`mt-1 text-xs ${msg.ok ? "text-emerald-700" : "text-red-700"}`}>{msg.text}</p>}
    </div>
  );
}
