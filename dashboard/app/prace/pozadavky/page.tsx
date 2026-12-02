import Link from "next/link";
import { listTeamRequests, REQUEST_STATUS_LABEL } from "@/lib/data/teamRequests";
import { fmtDateTime } from "../workTaskLabels";
import { ResolveRequestForm, SubmitRequestForm } from "./RequestForms";

export const dynamic = "force-dynamic";

const leadHref = (id: string) => `/rizeni-firmy/obchod/leady/${id}?zpet=prace`;

// Požadavky týmu pro vedení (2. 12. 2026): vedení (Viner, Lucie) vidí a vyřizuje
// požadavky celého týmu, ostatní zadávají a sledují své. Totéž umí asistent.
export default async function PozadavkyPage() {
  const { isHandler, requests } = await listTeamRequests({ status: "all", limit: 100 });
  const open = requests.filter((r) => r.status === "open");
  const closed = requests.filter((r) => r.status !== "open");

  return (
    <div className="flex flex-col gap-5">
      <Link href="/prace" className="text-sm text-neutral-500 min-h-8">← Moje práce</Link>
      <div>
        <h1 className="text-xl font-medium text-begina-primary-900">{isHandler ? "Požadavky týmu" : "Moje požadavky"}</h1>
        <p className="text-sm text-neutral-500">
          {isHandler
            ? "Co tým potřebuje od vedení. Žadatel dostane upozornění a e-mail, když požadavek vyřídíte nebo zamítnete."
            : "Co potřebujete od vedení (Jaroslav Viner, Lucie). Požadavek můžete zadat i svému Claudovi — stačí mu říct, co potřebujete."}
        </p>
      </div>

      {!isHandler && <SubmitRequestForm />}

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-medium text-begina-primary-900">Čeká na vyřízení ({open.length})</h2>
        {open.length === 0 && <p className="text-sm text-neutral-500">Nic nečeká.</p>}
        {open.map((r) => (
          <article key={r.id} className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm flex flex-col gap-2">
            <div>
              <p className="text-xs text-neutral-600">
                {r.requesterName} · {fmtDateTime(r.createdAt)}
                {r.via === "assistant" ? " · přes asistenta" : ""}
              </p>
              <p className="font-medium text-begina-primary-900">{r.title}</p>
              {r.body && <p className="whitespace-pre-line text-neutral-700">{r.body}</p>}
              {r.lead && (
                <Link href={leadHref(r.lead.id)} className="text-xs text-blue-700 underline">
                  Kontakt: {r.lead.name}
                </Link>
              )}
            </div>
            {isHandler && <ResolveRequestForm id={r.id} />}
          </article>
        ))}
      </section>

      {closed.length > 0 && (
        <details className="rounded-xl border border-neutral-200 bg-white px-4 py-3">
          <summary className="cursor-pointer text-sm font-medium text-begina-primary-900">Vyřízené ({closed.length})</summary>
          <ul className="mt-2 flex flex-col gap-2">
            {closed.map((r) => (
              <li key={r.id} className="text-sm">
                <p className="text-xs text-neutral-500">
                  {r.requesterName} · {fmtDateTime(r.createdAt)} ·{" "}
                  <span className={r.status === "done" ? "text-emerald-700" : "text-red-700"}>{REQUEST_STATUS_LABEL[r.status]}</span>
                  {r.resolvedByName ? ` (${r.resolvedByName}${r.resolvedAt ? `, ${fmtDateTime(r.resolvedAt)}` : ""})` : ""}
                </p>
                <p className="text-begina-primary-900">{r.title}</p>
                {r.resolutionNote && <p className="text-xs text-neutral-600">Odpověď: {r.resolutionNote}</p>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
