"use client";
// E-mail zákazníkovi vždy viditelný v leadu (Lucie 2. 12. 2026) – dřív se tlačítko
// ukázalo jen po uložení zpětné vazby a jen s vyplněným e-mailem.
import { useState, useTransition } from "react";
import { emailTemplates, mailtoHref } from "@/lib/obchod/emailTemplates";
import { logEmailAction, saveLeadEmailAction } from "./emailActions";

export default function LeadEmailPanel({ leadId, email, salesName, salesPhone }: { leadId: string; email: string | null; salesName: string | null; salesPhone: string | null }) {
  const [value, setValue] = useState(email ?? "");
  const [saved, setSaved] = useState<string | null>(email);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

  if (!saved) {
    return (
      <div className="mt-1 flex flex-col gap-1.5">
        <p className="text-xs text-neutral-600">Lead nemá e-mail. Doplň ho a hned můžeš poslat e-mail:</p>
        <div className="flex flex-wrap gap-2">
          <input
            type="email"
            inputMode="email"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="email@kavarna.cz"
            className="min-w-0 flex-1 rounded-lg border border-neutral-200 px-3 py-2 text-sm text-begina-primary-900"
          />
          <button
            type="button"
            disabled={!valid || pending}
            onClick={() =>
              start(async () => {
                setError(null);
                const res = await saveLeadEmailAction(leadId, value.trim());
                if (res.ok) setSaved(value.trim());
                else setError(res.error ?? "E-mail se nepodařilo uložit.");
              })
            }
            className="rounded-lg bg-begina-primary-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-40"
          >
            {pending ? "Ukládám…" : "Uložit e-mail"}
          </button>
        </div>
        {error && <p className="text-xs text-begina-accent-700">{error}</p>}
      </div>
    );
  }

  return (
    <div className="mt-1 flex flex-wrap gap-2">
      {emailTemplates(salesName, salesPhone).map((t) => (
        <a
          key={t.kind}
          href={mailtoHref(saved, t)}
          onClick={() => {
            void logEmailAction(leadId, t.kind).catch(() => undefined);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-begina-primary-900 bg-white px-3 py-2 text-sm font-medium text-begina-primary-900 hover:bg-begina-primary-50"
        >
          ✉️ {t.label}
        </a>
      ))}
    </div>
  );
}
