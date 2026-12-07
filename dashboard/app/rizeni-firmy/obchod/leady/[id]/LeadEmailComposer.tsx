"use client";
// Jarin 2. 12. 2026: e-mail se upraví a odešle přímo v kartě (z info@begina.cz)
// a jeho celý text se uloží do historie leadu. Žádné otevírání Gmailu.
import { useState, useTransition } from "react";
import { emailTemplates, type EmailTemplateKind } from "@/lib/obchod/emailTemplates";
import { sendLeadEmailAction } from "./emailActions";

function newKey(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
}

export default function LeadEmailComposer({
  leadId,
  email,
  salesName,
  salesPhone,
  contactName = null,
  only,
}: {
  leadId: string;
  email: string;
  salesName: string | null;
  salesPhone: string | null;
  contactName?: string | null;
  only?: EmailTemplateKind;
}) {
  const templates = emailTemplates(salesName, salesPhone, contactName ?? null).filter((t) => !only || t.kind === only);
  const [open, setOpen] = useState<EmailTemplateKind | null>(null);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [key, setKey] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (sentTo) {
    return (
      <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
        ✅ E-mail odeslán na {sentTo} a uložen do historie leadu.
        <button type="button" onClick={() => setSentTo(null)} className="ml-2 text-xs underline underline-offset-2">
          poslat další
        </button>
      </div>
    );
  }

  if (!open) {
    return (
      <div className="flex flex-wrap gap-2">
        {templates.map((t) => (
          <button
            key={t.kind}
            type="button"
            onClick={() => {
              setOpen(t.kind);
              setSubject(t.subject);
              setBody(t.body);
              setKey(newKey());
              setError(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-begina-primary-900 bg-white px-3 py-2 text-sm font-medium text-begina-primary-900"
          >
            ✉️ {t.label}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-neutral-200 bg-white p-3">
      <p className="text-xs text-neutral-500">
        Komu: <span className="font-medium text-begina-primary-900">{email}</span> · odejde z info@begina.cz, kopie do info@
      </p>
      <input
        value={subject}
        onChange={(e) => setSubject(e.target.value)}
        aria-label="Předmět"
        className="rounded-lg border border-neutral-200 px-3 py-2 text-sm font-medium text-begina-primary-900"
      />
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        aria-label="Text e-mailu"
        rows={12}
        className="rounded-lg border border-neutral-200 px-3 py-2 text-sm text-begina-primary-900"
      />
      {error && <p className="text-sm text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              setError(null);
              const res = await sendLeadEmailAction(leadId, { subject, body, templateKind: open, key });
              if (res.ok) {
                setOpen(null);
                setSentTo(res.to);
              } else setError(res.error);
            })
          }
          className="flex-1 rounded-xl bg-begina-primary-900 px-4 py-3 text-base font-semibold text-white disabled:opacity-50"
        >
          {pending ? "Odesílám…" : "Odeslat e-mail"}
        </button>
        <button type="button" disabled={pending} onClick={() => setOpen(null)} className="rounded-xl border border-neutral-300 px-4 py-3 text-sm">
          Zrušit
        </button>
      </div>
    </div>
  );
}
