"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateLeadProfileAction } from "../../actions";
import { VENUE_TYPE_LABELS } from "../../leadLabels";
import { VENUE_TYPES, type VenueType } from "@/lib/data/leadValidation";
import {
  KITCHEN_LABELS,
  KITCHEN_VALUES,
  SOUP_NOW_LABELS,
  SOUP_NOW_VALUES,
  VENUE_ICONS,
  missingProfileQuestions,
  profileSummaryParts,
  venueUnknown,
  type LeadProfile,
} from "@/lib/data/leadProfile";

// Jarin 7. 12. 2026: „Potřebuju vědět, s kým mluvím. Ať nás systém při hovoru
// vyzve: zeptej se, jaký je to podnik, kolik míst, jestli mají kuchyň.“
// Odpověď = jedno klepnutí, ukládá se hned.
type Props = { leadId: string; profile: LeadProfile; cityLabel: string | null; sourceLabel: string };

const chip = (on: boolean) =>
  `rounded-full border px-3 py-1.5 text-sm ${
    on ? "border-begina-primary-900 bg-begina-primary-900 text-begina-primary-50" : "border-neutral-300 bg-white text-begina-primary-900"
  }`;

export default function LeadProfilePanel({ leadId, profile, cityLabel, sourceLabel }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [edit, setEdit] = useState(false);
  const [seats, setSeats] = useState(profile.seats !== null ? String(profile.seats) : "");
  const [supplier, setSupplier] = useState(profile.soupSupplier ?? "");

  const save = (input: Record<string, string>) => {
    setError(null);
    startTransition(async () => {
      const res = await updateLeadProfileAction(leadId, input);
      if (res && "error" in res) setError(res.error);
      else router.refresh();
    });
  };

  const missing = missingProfileQuestions(profile);
  const show = (key: string) => edit || missing.some((m) => m.key === key);
  const venueLabel = profile.venueType ? (VENUE_TYPE_LABELS[profile.venueType as VenueType] ?? profile.venueType) : null;
  const parts = profileSummaryParts(profile, venueLabel);
  const icon = venueUnknown(profile) ? "❓" : (VENUE_ICONS[profile.venueType ?? ""] ?? "🏷️");

  return (
    <div className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2">
      <div className="flex items-start justify-between gap-2">
        <p className="text-base font-semibold text-begina-primary-900">
          {icon} {parts.length ? parts.join(" · ") : "Podnik zatím neznámý"}
          {cityLabel ? ` · ${cityLabel}` : ""}
        </p>
        <button type="button" onClick={() => setEdit((e) => !e)} className="text-xs underline underline-offset-2 text-neutral-600 shrink-0">
          {edit ? "hotovo" : "upravit"}
        </button>
      </div>
      <p className="text-xs text-neutral-500">Kontakt přišel z: {sourceLabel}</p>

      {(missing.length > 0 || edit) && (
        <div className="mt-2 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-2 flex flex-col gap-3">
          {missing.length > 0 && !edit && (
            <p className="text-sm font-semibold text-amber-900">💬 Zeptej se: {missing.map((m) => m.question).join(" ")}</p>
          )}

          {show("venueType") && (
            <div>
              <p className="text-xs font-medium text-neutral-700 mb-1">Jaký je to podnik?</p>
              <div className="flex flex-wrap gap-1.5">
                {VENUE_TYPES.map((v) => (
                  <button key={v} type="button" disabled={pending} onClick={() => save({ venueType: v })} className={chip(profile.venueType === v)}>
                    {VENUE_ICONS[v]} {VENUE_TYPE_LABELS[v]}
                  </button>
                ))}
              </div>
            </div>
          )}

          {profile.venueType !== "soukroma_osoba" && show("seats") && (
            <div>
              <p className="text-xs font-medium text-neutral-700 mb-1">Kolik mají míst k sezení?</p>
              <div className="flex gap-2">
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={seats}
                  onChange={(e) => setSeats(e.target.value)}
                  placeholder="např. 40"
                  className="w-28 px-3 py-2 border border-neutral-300 rounded-lg text-base bg-white"
                />
                <button type="button" disabled={pending || seats.trim() === ""} onClick={() => save({ seats })} className="rounded-lg bg-begina-primary-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-40">
                  Uložit
                </button>
              </div>
            </div>
          )}

          {profile.venueType !== "soukroma_osoba" && show("kitchen") && (
            <div>
              <p className="text-xs font-medium text-neutral-700 mb-1">Mají vlastní kuchyň?</p>
              <div className="flex flex-wrap gap-1.5">
                {KITCHEN_VALUES.map((k) => (
                  <button key={k} type="button" disabled={pending} onClick={() => save({ kitchen: k })} className={chip(profile.kitchen === k)}>
                    {KITCHEN_LABELS[k]}
                  </button>
                ))}
              </div>
            </div>
          )}

          {profile.venueType !== "soukroma_osoba" && show("soupNow") && (
            <div>
              <p className="text-xs font-medium text-neutral-700 mb-1">Polévka teď?</p>
              <div className="flex flex-wrap gap-1.5">
                {SOUP_NOW_VALUES.map((k) => (
                  <button key={k} type="button" disabled={pending} onClick={() => save({ soupNow: k })} className={chip(profile.soupNow === k)}>
                    {SOUP_NOW_LABELS[k]}
                  </button>
                ))}
              </div>
            </div>
          )}

          {profile.soupNow === "kupuji" && (edit || !profile.soupSupplier) && (
            <div>
              <p className="text-xs font-medium text-neutral-700 mb-1">Od koho polévku kupují?</p>
              <div className="flex gap-2">
                <input
                  value={supplier}
                  onChange={(e) => setSupplier(e.target.value)}
                  placeholder="např. Bidfood, Makro…"
                  className="flex-1 px-3 py-2 border border-neutral-300 rounded-lg text-base bg-white"
                />
                <button type="button" disabled={pending || supplier.trim() === ""} onClick={() => save({ soupSupplier: supplier })} className="rounded-lg bg-begina-primary-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-40">
                  Uložit
                </button>
              </div>
            </div>
          )}
          {pending && <p className="text-xs text-neutral-500">Ukládám…</p>}
          {error && <p className="text-xs text-red-700">{error}</p>}
        </div>
      )}
    </div>
  );
}
