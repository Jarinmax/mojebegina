// Security Phase 19 (Denní volání 1.0) — datová vrstva. Stejný princip
// jako leads.ts/ceoFocus.ts: kontrola a dotaz jsou neoddělitelné, každá
// exportovaná funkce si sama volá požadovanou dailyCallsAuth kontrolu.
//
// Zápis výsledku hovoru (logDailyCallOutcome) NEreuse-uje leads.ts:
// logCallOutcome — schváleno explicitně (revize návrhu, bod 4): potřebná
// atomičnost "jen přechod pending→done smí zapsat lead + lead_activity"
// nejde bezpečně vyjádřit jako dva nezávislé db.batch() volání ani jako
// tři statementy v jednom db.batch() (ty by se sice provedly v jedné
// transakci, ale bez PODMÍNKY na sobě navzájem — souběžný/dvojitý submit
// by mohl obě volání nechat "projít" a vytvořit dva lead_activity záznamy
// dřív, než druhé z nich uvidí položku jako 'done'). Řešení je jeden
// atomický SQL příkaz s řetězenými CTE, kde UPDATE položky na 'done' s
// podmínkou `WHERE status='pending'` je JEDINÝ gate — navazující UPDATE
// leadu i INSERT do lead_activity běží jen `WHERE EXISTS (SELECT 1 FROM
// claimed)`. Postgres provede všechny data-měnící CTE v jedné transakci
// přesně jednou (dokumentované chování, ne optimalizace, která by je mohla
// přeskočit) — viz komentář přímo u logDailyCallOutcome.
import "server-only";
import { claimUnownedLeadOnReach } from "./leadClaim";
import { suggestHeardFrom, validateHeardFromInput, type HeardFrom } from "./heardFrom";
import { planNoAnswer, requireNextContactError } from "./callAttempts";
import { randomUUID } from "crypto";
import { and, asc, desc, eq, inArray, notInArray, sql, type SQL } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { dailyCallQueue, leadActivity, leads } from "@/lib/db/schema";
import { getAuthContext } from "./authContext";
import {
  requireDailyCallCuratorAccess,
  requireDailyCallWorkerAccess,
  DAILY_CALL_LEAD_OWNER_USER_ID,
} from "./dailyCallsAuth";
import { ACTIVE_LEAD_STAGES, leadDisplayName, type LeadStage } from "./leadValidation";
import {
  autoCandidatesToAdd,
  buildLogDailyCallOutcomeQuery,
  canAddManualCandidate,
  interpretCallLogOutcome,
  isRelevantActivityEntry,
  pragueDateString,
  swapAdjacent,
  validateDailyCallOutcomeInput,
  MAX_QUEUE_SIZE,
  type CallResult,
  type DailyCallOutcomeInput,
} from "./dailyCallsValidation";
import { reconcileLeadCalendarEvent } from "./googleCalendar";
import type { AuthContext } from "./types";

export async function requireDailyCallCuratorContext(): Promise<NonNullable<AuthContext>> {
  const ctx = await getAuthContext();
  return requireDailyCallCuratorAccess(ctx);
}

export async function requireDailyCallWorkerContext(): Promise<NonNullable<AuthContext>> {
  const ctx = await getAuthContext();
  return requireDailyCallWorkerAccess(ctx);
}

// --- Nezájem ----------------------------------------------------------------

// Kontakt s nezájmem se v Denním volání nenavrhuje ani nezobrazuje
// pracovníkovi (zadání vedení 6. 11. 2026). Nezájem je:
//   • fáze leadu „Nezájem“ (not_interested), nebo
//   • poslední uložený hovor má výsledek „Dovoláno – bez zájmu“ a po něm už
//     nikdo nezměnil fázi. Rozhoduje výsledek, ne fáze zvolená u téhož
//     hovoru (v ostrých datech je „bez zájmu“ i s fází „Kontaktován“).
// Rozhoduje jen to, co je uložené výslovně (fáze, výsledek hovoru), ne text
// poznámky. CRM ani data se nemění — jen se podle toho filtruje.
// `leadId` je vždy kvalifikovaný sloupec ("tabulka"."sloupec").
export function notInterestedLeadSql(leadId: SQL): SQL {
  return sql`(
    EXISTS (SELECT 1 FROM leads nl WHERE nl.id = ${leadId} AND nl.stage = 'not_interested')
    OR EXISTS (
      SELECT 1 FROM lead_activity c
       WHERE c.lead_id = ${leadId}
         AND c.kind = 'call_logged'
         AND c.metadata->>'callResult' = 'reached_not_interested'
         AND NOT EXISTS (
           SELECT 1 FROM lead_activity x
            WHERE x.lead_id = c.lead_id
              AND x.kind IN ('call_logged', 'stage_changed')
              AND (x.created_at, x.id) > (c.created_at, c.id)
         )
    )
  )`;
}

const LEADS_ID = sql.raw(`"leads"."id"`);

async function notInterestedLeadIds(leadIds: string[]): Promise<Set<string>> {
  if (leadIds.length === 0) return new Set();
  const rows = await db
    .select({ id: leads.id })
    .from(leads)
    .where(and(inArray(leads.id, leadIds), notInterestedLeadSql(LEADS_ID)));
  return new Set(rows.map((r) => r.id));
}

// --- Zobrazovací karty -------------------------------------------------

// Security Phase 21 (Denní volání 1.1) — minimální výřez lead_activity pro
// přípravu na hovor přímo v Denním volání. `metadata` zůstává `unknown`
// (JSONB bez pevného typu v DB) — čtecí strana (dnes dailyCallLabels
// a/nebo UI komponenty) si ho bezpečně přetypuje jen pro `kind==='call_logged'`.
export type ActivityPreviewEntry = {
  id: string;
  kind: string;
  authorName: string | null;
  body: string | null;
  metadata: unknown;
  createdAt: Date;
};

export type QueueItemCardData = {
  id: string;
  position: number;
  source: "auto" | "manual";
  isDraft: boolean;
  addedForDate: string;
  leadId: string;
  displayName: string;
  contactPhone: string | null;
  stage: LeadStage;
  /** Kdy byl kontakt naposledy skutečně obvolán (leads.lastContactedAt) — null = nikdy. */
  lastContactedAt: Date | null;
  /** Nezájem — pracovníkovi se nezobrazuje, kurátor ho vidí označený. */
  notInterested: boolean;
  nextFollowUpAt: Date | null;
  /** „Odkud nás zná“ — uložené (null = nezjištěno) a návrh podle zdroje leadu. */
  heardFrom: string | null;
  suggestedHeardFrom: HeardFrom | null;
  // Relevantní historie (viz RELEVANT_ACTIVITY_KINDS), nejnovější první,
  // BEZE stropu — UI si sama zobrazí posledních N vždy vidět a zbytek za
  // rozbalením. Žádný strop tady schválně, ať se rozhodnutí "kolik je
  // vždy vidět" nepromítne do datové vrstvy.
  activity: ActivityPreviewEntry[];
};

type QueueRow = typeof dailyCallQueue.$inferSelect;

// Jeden dotaz pro všechny leady najednou (ne N+1 smyčka jako dřív u
// "poslední poznámky") — výsledek se seřadí a rozdělí až v JS. Sdíleno
// mezi pending kartami (buildQueueCards) i "Dnes vyřízeno" (getDoneTodayItems),
// aby obě zobrazení četla historii stejným pravidlem.
async function fetchRelevantActivityByLead(leadIds: string[]): Promise<Map<string, ActivityPreviewEntry[]>> {
  const byLead = new Map<string, ActivityPreviewEntry[]>();
  if (leadIds.length === 0) {
    return byLead;
  }

  const rows = await db
    .select({
      id: leadActivity.id,
      leadId: leadActivity.leadId,
      kind: leadActivity.kind,
      authorName: leadActivity.authorName,
      body: leadActivity.body,
      metadata: leadActivity.metadata,
      createdAt: leadActivity.createdAt,
    })
    .from(leadActivity)
    .where(inArray(leadActivity.leadId, leadIds))
    .orderBy(desc(leadActivity.createdAt));

  for (const row of rows) {
    if (!isRelevantActivityEntry(row)) {
      continue;
    }
    const entry: ActivityPreviewEntry = {
      id: row.id,
      kind: row.kind,
      authorName: row.authorName,
      body: row.body,
      metadata: row.metadata,
      createdAt: row.createdAt,
    };
    const existing = byLead.get(row.leadId);
    if (existing) {
      existing.push(entry);
    } else {
      byLead.set(row.leadId, [entry]);
    }
  }
  return byLead;
}

async function buildQueueCards(rows: QueueRow[]): Promise<QueueItemCardData[]> {
  if (rows.length === 0) {
    return [];
  }
  const leadIds = [...new Set(rows.map((r) => r.leadId))];
  const leadRows = await db
    .select({
      id: leads.id,
      companyName: leads.companyName,
      contactName: leads.contactName,
      contactPhone: leads.contactPhone,
      contactEmail: leads.contactEmail,
      stage: leads.stage,
      lastContactedAt: leads.lastContactedAt,
      nextFollowUpAt: leads.nextFollowUpAt,
      heardFrom: leads.heardFrom,
      leadSource: leads.source,
    })
    .from(leads)
    .where(inArray(leads.id, leadIds));
  const leadById = new Map(leadRows.map((l) => [l.id, l]));

  const activityByLead = await fetchRelevantActivityByLead(leadIds);
  const notInterested = await notInterestedLeadIds(leadIds);

  return rows.map((r) => {
    const lead = leadById.get(r.leadId);
    return {
      id: r.id,
      position: r.position,
      source: r.source as "auto" | "manual",
      isDraft: r.publishedAt === null,
      addedForDate: r.addedForDate,
      leadId: r.leadId,
      displayName: lead ? leadDisplayName(lead) : "Neznámý lead",
      contactPhone: lead?.contactPhone ?? null,
      stage: (lead?.stage as LeadStage) ?? "new",
      lastContactedAt: lead?.lastContactedAt ?? null,
      notInterested: notInterested.has(r.leadId),
      nextFollowUpAt: lead?.nextFollowUpAt ?? null,
      heardFrom: lead?.heardFrom ?? null,
      suggestedHeardFrom: suggestHeardFrom(lead?.leadSource),
      activity: activityByLead.get(r.leadId) ?? [],
    };
  });
}

// --- "Dnes vyřízeno" ------------------------------------------------------

// Security Phase 21 (Denní volání 1.1) — výsledek/poznámka/změna fáze/další
// kontakt se čtou ze SNAPSHOTU té KONKRÉTNÍ aktivity, kterou vyřízení téhle
// queue položky vytvořilo (metadata zapsaná v okamžiku zápisu, viz
// buildLogDailyCallOutcomeQuery) — NE z aktuálního stavu leadu, který může
// mezitím ujet dál (další hovor, další posun fáze). Jméno a telefon naopak
// čteme aktuální (bod 6 schváleného zadání) — tam naopak chceme "teď platný"
// údaj, ne zamrzlý.
export type DoneTodayItem = {
  id: string; // daily_call_queue.id
  leadId: string;
  displayName: string;
  contactPhone: string | null;
  doneAt: Date;
  result: CallResult | null;
  note: string | null;
  stageFrom: LeadStage | null;
  stageTo: LeadStage | null;
  nextFollowUpAt: Date | null;
  /** Etapa 0 — v tomto zápisu byl termín výslovně smazán. */
  followUpCleared: boolean;
  activity: ActivityPreviewEntry[];
};

type DoneTodayRow = {
  queueItemId: string;
  leadId: string;
  doneAt: Date;
  activityBody: string | null;
  activityMetadata: unknown;
};

// Gatováno requireDailyCallWorkerContext() — stejná allowlist (Viner i
// Blahout) jako getWorkerQueueView/getCuratorQueueView, oba ji už volají
// dřív v řetězci. Dotaz NEBERE leadId ani žádný jiný vstup od klienta —
// je vždy odvozen jen z daily_call_queue (status='done' + dnešní den
// v Europe/Prague), takže žádné cizí leadId zvenku nemůže rozšířit, co se
// vrátí (bod 11/4 schváleného zadání). Fronta je koncepčně jedna sdílená
// (pro Blahouta), ne rozdělená po jednotlivých pracovnících — proto tu
// není (a nemůže být) filtr na konkrétního "vlastníka řádku" nad rámec
// samotné role/allowlistu v requireDailyCallWorkerContext(): to je jediná
// hranice, kterou dnešní schéma fronty vůbec umožňuje vyjádřit.
export async function getDoneTodayItems(): Promise<DoneTodayItem[]> {
  await requireDailyCallWorkerContext();

  const rows = await db.execute<DoneTodayRow>(sql`
    SELECT q.id AS "queueItemId", q.lead_id AS "leadId", q.done_at AS "doneAt",
           a.body AS "activityBody", a.metadata AS "activityMetadata"
    FROM daily_call_queue q
    JOIN lead_activity a ON a.id = q.resulting_activity_id
    WHERE q.status = 'done'
      AND (q.done_at AT TIME ZONE 'Europe/Prague')::date = (now() AT TIME ZONE 'Europe/Prague')::date
    ORDER BY q.done_at DESC
  `);
  if (rows.rows.length === 0) {
    return [];
  }

  const leadIds = [...new Set(rows.rows.map((r) => r.leadId))];
  const leadRows = await db
    .select({ id: leads.id, companyName: leads.companyName, contactName: leads.contactName, contactPhone: leads.contactPhone, contactEmail: leads.contactEmail })
    .from(leads)
    .where(inArray(leads.id, leadIds));
  const leadById = new Map(leadRows.map((l) => [l.id, l]));
  const activityByLead = await fetchRelevantActivityByLead(leadIds);

  return rows.rows.map((r) => {
    const lead = leadById.get(r.leadId);
    const meta = (r.activityMetadata ?? {}) as Record<string, unknown>;
    const stageTo = typeof meta.stageChangedTo === "string" ? (meta.stageChangedTo as LeadStage) : null;
    const stageFrom = typeof meta.from === "string" ? (meta.from as LeadStage) : null;
    const nextFollowUpAtRaw = meta.nextFollowUpAt;
    const nextFollowUpAt =
      typeof nextFollowUpAtRaw === "string" || nextFollowUpAtRaw instanceof Date
        ? new Date(nextFollowUpAtRaw)
        : null;
    const resultRaw = meta.callResult;
    return {
      id: r.queueItemId,
      leadId: r.leadId,
      displayName: lead ? leadDisplayName(lead) : "Neznámý lead",
      contactPhone: lead?.contactPhone ?? null,
      doneAt: r.doneAt,
      result: typeof resultRaw === "string" ? (resultRaw as CallResult) : null,
      note: r.activityBody,
      stageFrom,
      stageTo,
      nextFollowUpAt: nextFollowUpAt && !Number.isNaN(nextFollowUpAt.getTime()) ? nextFollowUpAt : null,
      followUpCleared: meta.followUpCleared === true,
      activity: activityByLead.get(r.leadId) ?? [],
    };
  });
}

// --- Kurátorský pohled ---------------------------------------------------

export type CuratorQueueView = {
  draft: QueueItemCardData[];
  published: QueueItemCardData[];
  doneTodayItems: DoneTodayItem[];
};

export async function getCuratorQueueView(): Promise<CuratorQueueView> {
  await requireDailyCallCuratorContext();

  const rows = await db
    .select()
    .from(dailyCallQueue)
    .where(eq(dailyCallQueue.status, "pending"))
    .orderBy(asc(dailyCallQueue.position));

  const [cards, doneTodayItems] = await Promise.all([buildQueueCards(rows), getDoneTodayItems()]);
  return {
    draft: cards.filter((c) => c.isDraft),
    published: cards.filter((c) => !c.isDraft),
    doneTodayItems,
  };
}

// --- Pracovní pohled (Blahout) -------------------------------------------

export type WorkerQueueView = {
  carriedOver: QueueItemCardData[];
  today: QueueItemCardData[];
  doneToday: number;
  totalToday: number;
  doneTodayItems: DoneTodayItem[];
};

// Progress = dokončeno dnes / (dokončeno dnes + aktuálně publikované
// pending) — schváleno explicitně (revize návrhu, bod 1). Drafty ani
// odstraněné položky se nepočítají. Hranice dne je Europe/Prague.
export async function getWorkerQueueView(): Promise<WorkerQueueView> {
  await requireDailyCallWorkerContext();

  const todayStr = pragueDateString();

  const publishedPendingRows = await db
    .select()
    .from(dailyCallQueue)
    .where(and(eq(dailyCallQueue.status, "pending"), sql`${dailyCallQueue.publishedAt} IS NOT NULL`))
    .orderBy(asc(dailyCallQueue.position));

  // Kontakty s nezájmem se pracovníkovi nezobrazují (ani v počtu na dnes).
  const [allCards, doneTodayItems] = await Promise.all([buildQueueCards(publishedPendingRows), getDoneTodayItems()]);
  // Jarin 2. 12. 2026: kontakt s termínem dalšího kontaktu AŽ PO DNEŠKU do dnešního
  // volání nepatří (např. „ozvat se v březnu“) — hovor mohl být zapsaný mimo frontu
  // (na kartě leadu) a položka ve frontě zůstala viset. Ukáže se zase v den termínu.
  const cards = allCards.filter(
    (c) => !c.notInterested && !(c.nextFollowUpAt && pragueDateString(c.nextFollowUpAt) > todayStr)
  );
  const doneToday = doneTodayItems.length;

  return {
    carriedOver: cards.filter((c) => c.addedForDate < todayStr),
    today: cards.filter((c) => c.addedForDate >= todayStr),
    doneToday,
    totalToday: doneToday + cards.length,
    doneTodayItems,
  };
}

// --- Sestavení a úprava fronty (kurátor) ----------------------------------

async function currentPendingCount(): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(dailyCallQueue)
    .where(eq(dailyCallQueue.status, "pending"));
  return row?.count ?? 0;
}

async function nextPosition(): Promise<number> {
  const [row] = await db
    .select({ maxPosition: sql<number>`coalesce(max(${dailyCallQueue.position}), -1)` })
    .from(dailyCallQueue)
    .where(eq(dailyCallQueue.status, "pending"));
  return (row?.maxPosition ?? -1) + 1;
}

// Automatický návrh — vybírá leady přiřazené Blahoutovi, v aktivní
// pipeline (ACTIVE_LEAD_STAGES), s telefonem, ještě ne ve frontě.
// Dřívější kontakt leada NEVYLUČUJE (schváleno explicitně, Security Phase
// 19.2 — pořád potenciální zákazník, smí se oslovit znovu), ale třídí ho
// do vrstvy podle naplánovaného termínu/historie kontaktu a chrání ho
// 30denní lhůtou před okamžitým opětovným zařazením — viz
// classifyAutoCandidate/orderAutoCandidates v dailyCallsValidation.ts pro
// přesné, nezávisle testované pravidlo. Doplní jen do MAX_QUEUE_SIZE
// dohromady se vším, co je už `pending` (staré nedokončené i drafty).
// Nové položky vznikají VŽDY jako draft (published_at NULL) — schváleno
// explicitně, bod 2.
export async function generateDraftCandidates(): Promise<{ ok: true; added: number }> {
  const ctx = await requireDailyCallCuratorContext();

  const pendingCount = await currentPendingCount();
  if (pendingCount >= MAX_QUEUE_SIZE) {
    return { ok: true, added: 0 };
  }

  const candidateRows = await db
    .select({
      id: leads.id,
      lastContactedAt: leads.lastContactedAt,
      nextFollowUpAt: leads.nextFollowUpAt,
      createdAt: leads.createdAt,
    })
    .from(leads)
    .where(
      and(
        eq(leads.ownerUserId, DAILY_CALL_LEAD_OWNER_USER_ID),
        inArray(leads.stage, ACTIVE_LEAD_STAGES),
        sql`${leads.contactPhone} IS NOT NULL AND btrim(${leads.contactPhone}) <> ''`,
        sql`NOT ${notInterestedLeadSql(LEADS_ID)}`,
        notInArray(
          leads.id,
          db.select({ id: dailyCallQueue.leadId }).from(dailyCallQueue).where(eq(dailyCallQueue.status, "pending"))
        )
      )
    );

  const toAdd = autoCandidatesToAdd(pendingCount, candidateRows, new Date());
  if (toAdd.length === 0) {
    return { ok: true, added: 0 };
  }

  const startPosition = await nextPosition();
  const todayStr = pragueDateString();

  const inserts = toAdd.map((lead, i) =>
    db.insert(dailyCallQueue).values({
      leadId: lead.id,
      position: startPosition + i,
      status: "pending",
      source: "auto",
      addedBy: ctx.userId,
      addedForDate: todayStr,
    })
  );
  const [first, ...rest] = inserts;
  await db.batch([first, ...rest]);

  return { ok: true, added: toAdd.length };
}

export type DailyCallResult = { ok: true } | { ok: false; error: string };

export type LeadOption = { id: string; displayName: string };

// Nabídka pro ruční přidání — JAKÝKOLI aktivní lead s telefonem, ještě ne
// ve frontě (schváleno explicitně: kurátor může přidat i leada mimo
// Blahoutovo vlastnictví, na rozdíl od automatického návrhu).
export async function listManualCandidateOptions(): Promise<LeadOption[]> {
  await requireDailyCallCuratorContext();

  const rows = await db
    .select({
      id: leads.id,
      companyName: leads.companyName,
      contactName: leads.contactName,
      contactPhone: leads.contactPhone,
      contactEmail: leads.contactEmail,
    })
    .from(leads)
    .where(
      and(
        inArray(leads.stage, ACTIVE_LEAD_STAGES),
        sql`${leads.contactPhone} IS NOT NULL AND btrim(${leads.contactPhone}) <> ''`,
        sql`NOT ${notInterestedLeadSql(LEADS_ID)}`,
        notInArray(
          leads.id,
          db.select({ id: dailyCallQueue.leadId }).from(dailyCallQueue).where(eq(dailyCallQueue.status, "pending"))
        )
      )
    );

  return rows
    .map((r) => ({ id: r.id, displayName: leadDisplayName(r) }))
    .sort((a, b) => a.displayName.localeCompare(b.displayName));
}

// Ruční přidání kurátorem — jako draft (published_at NULL), stejně jako
// automatický návrh (schváleno explicitně, bod 2: oprava zveřejněné fronty
// je "odebrat → přidat náhradu do draftu → zveřejnit", ne okamžité
// zviditelnění).
export async function addManualCandidate(leadId: string): Promise<DailyCallResult> {
  const ctx = await requireDailyCallCuratorContext();

  // Bug nahlášený na Preview: automatický návrh limit MAX_QUEUE_SIZE
  // respektoval (candidatesToAdd), ruční přidání ne — fronta mohla
  // přerůst 10/10. Kontrola v datové vrstvě, ne jen vypnuté tlačítko v UI.
  const pendingCount = await currentPendingCount();
  const capCheck = canAddManualCandidate(pendingCount);
  if (!capCheck.ok) {
    return capCheck;
  }

  const [lead] = await db
    .select({ id: leads.id, stage: leads.stage, contactPhone: leads.contactPhone })
    .from(leads)
    .where(eq(leads.id, leadId))
    .limit(1);
  if (!lead) {
    return { ok: false, error: "Lead nebyl nalezen." };
  }
  if (!ACTIVE_LEAD_STAGES.includes(lead.stage as LeadStage)) {
    return { ok: false, error: "Lead není v aktivní pipeline." };
  }
  if (!lead.contactPhone || lead.contactPhone.trim() === "") {
    return { ok: false, error: "Lead nemá použitelné telefonní číslo." };
  }
  if ((await notInterestedLeadIds([leadId])).size > 0) {
    return { ok: false, error: "Kontakt má zapsaný nezájem — do Denního volání se nepřidává." };
  }

  const [existing] = await db
    .select({ id: dailyCallQueue.id })
    .from(dailyCallQueue)
    .where(and(eq(dailyCallQueue.leadId, leadId), eq(dailyCallQueue.status, "pending")))
    .limit(1);
  if (existing) {
    return { ok: false, error: "Lead je už ve frontě." };
  }

  const position = await nextPosition();
  await db.insert(dailyCallQueue).values({
    leadId,
    position,
    status: "pending",
    source: "manual",
    addedBy: ctx.userId,
    addedForDate: pragueDateString(),
  });

  return { ok: true };
}

// Odebrání nevyřízené položky — kdykoliv, draft i zveřejněná (schváleno
// explicitně, bod 5). Podmínka `status='pending'` v UPDATE je zároveň
// ochrana: dokončenou/už odebranou položku nelze "odebrat" podruhé.
export async function removeQueueItem(itemId: string): Promise<DailyCallResult> {
  const ctx = await requireDailyCallCuratorContext();

  const updated = await db
    .update(dailyCallQueue)
    .set({ status: "removed", removedAt: new Date(), removedBy: ctx.userId, updatedAt: new Date() })
    .where(and(eq(dailyCallQueue.id, itemId), eq(dailyCallQueue.status, "pending")))
    .returning({ id: dailyCallQueue.id });

  if (updated.length === 0) {
    return { ok: false, error: "Položku nelze odebrat (možná už byla vyřízena nebo odebrána)." };
  }
  return { ok: true };
}

// Zveřejní všechny aktuální drafty najednou — jediné místo, kde se
// `published_at`/`published_by` nastavuje pro nové (auto i manual)
// položky.
export async function publishDraft(): Promise<{ ok: true; published: number }> {
  const ctx = await requireDailyCallCuratorContext();

  const updated = await db
    .update(dailyCallQueue)
    .set({ publishedAt: new Date(), publishedBy: ctx.userId, updatedAt: new Date() })
    .where(and(eq(dailyCallQueue.status, "pending"), sql`${dailyCallQueue.publishedAt} IS NULL`))
    .returning({ id: dailyCallQueue.id });

  return { ok: true, published: updated.length };
}

// --- Přeřazení pořadí (jen mezi nevyřízenými položkami) -------------------

async function currentPendingIds(): Promise<string[]> {
  const rows = await db
    .select({ id: dailyCallQueue.id })
    .from(dailyCallQueue)
    .where(eq(dailyCallQueue.status, "pending"))
    .orderBy(asc(dailyCallQueue.position));
  return rows.map((r) => r.id);
}

const REORDER_OFFSET = 100000;

// Dvoufázové přečíslování (schváleno explicitně, bod 5) — nutné, protože
// unikátní index na `position` je partial (WHERE status='pending') a
// Postgres partial unique index nejde deklarovat jako DEFERRABLE, takže se
// kontroluje ihned po KAŽDÉM jednotlivém UPDATE v rámci transakce, ne až
// na COMMIT. Fáze 1 posune VŠECHNY nevyřízené položky jedním UPDATE do
// bezpečného vysokého rozsahu (nemůže kolidovat samo se sebou — všechny
// hodnoty se posunou o stejné číslo, pořadí mezi nimi se nezmění).
// Fáze 2 pak zapisuje finální pozice jednu po druhé do už prázdné cílové
// oblasti (0..N-1) — nikdy nekoliduje, protože zdrojové řádky čekají
// v posunutém rozsahu, dokud na ně nepřijde řada.
async function applyQueueReorder(orderedIds: string[]): Promise<void> {
  const shiftAll = db
    .update(dailyCallQueue)
    .set({ position: sql`${dailyCallQueue.position} + ${REORDER_OFFSET}` })
    .where(eq(dailyCallQueue.status, "pending"));

  const finalUpdates = orderedIds.map((id, index) =>
    db
      .update(dailyCallQueue)
      .set({ position: index, updatedAt: new Date() })
      .where(eq(dailyCallQueue.id, id))
  );

  await db.batch([shiftAll, ...finalUpdates]);
}

async function moveQueueItem(itemId: string, direction: "up" | "down"): Promise<DailyCallResult> {
  await requireDailyCallCuratorContext();

  const ids = await currentPendingIds();
  const index = ids.indexOf(itemId);
  const reordered = swapAdjacent(ids, index, direction);
  if (!reordered) {
    return {
      ok: false,
      error: direction === "up" ? "Položku nelze posunout výš." : "Položku nelze posunout níž.",
    };
  }

  await applyQueueReorder(reordered);
  return { ok: true };
}

export async function moveQueueItemUp(itemId: string): Promise<DailyCallResult> {
  return moveQueueItem(itemId, "up");
}

export async function moveQueueItemDown(itemId: string): Promise<DailyCallResult> {
  return moveQueueItem(itemId, "down");
}

// --- Zápis výsledku hovoru (pracovník) ------------------------------------

// Security Phase 21 (Denní volání 1.1) — bod 3 schváleného zadání:
// potvrzení po uložení musí žít MIMO mizející pending kartu, takže server
// akce (actions.ts) potřebuje dost informací k jeho vykreslení BEZ
// dalšího čtení. `note`/`result`/`nextFollowUpAt` jsou přesně ty hodnoty,
// které se právě zapsaly (po validaci/trimu) — autoritativní zdroj pro
// text poznámky zůstává lead_activity, tohle je jen echo TÉHOŽ zápisu ve
// stejném requestu, ne nová kopie žijící jinde.
//
// Etapa 0 — `nextFollowUpAt` je SKUTEČNÝ termín leadu po zápisu (nový,
// zachovaný, nebo null po výslovném smazání), `followUpChange` říká, co se
// s ním v tomhle zápisu stalo — potvrzení tak neukáže "žádný termín", když
// byl jen zachovaný.
export type FollowUpChange = "set" | "kept" | "cleared";

export type LogCallOutcomeResult =
  | {
      ok: true;
      itemId: string;
      note: string;
      result: CallResult;
      nextFollowUpAt: Date | null;
      followUpChange: FollowUpChange;
    }
  | { ok: false; error: string };

// Atomický zápis: jediný SQL příkaz s řetězenými CTE. `claimed` je jediný
// gate (UPDATE ... WHERE status='pending') — `lead_upd` i finální INSERT
// běží jen `WHERE EXISTS (SELECT 1 FROM claimed)`. Postgres provede
// VŠECHNY data-měnící CTE v jedné transakci přesně jednou, bez ohledu na
// to, jestli je hlavní příkaz čte (dokumentované chování, ne volitelná
// optimalizace) — proto `lead_upd` doopravdy proběhne (nebo neproběhne)
// přesně podle toho, jestli `claimed` zasáhla řádek. Nemůže tedy vzniknout
// stav, kdy se zapíše `lead_activity`, ale položka fronty zůstane
// `pending`, ani naopak — a dvojitý/souběžný submit na stejné položce
// zaručeně "vyhraje" jen jednou (druhý pokus dostane 0 řádků zpátky).
export async function logDailyCallOutcome(
  itemId: string,
  rawInput: DailyCallOutcomeInput
): Promise<LogCallOutcomeResult> {
  const ctx = await requireDailyCallWorkerContext();

  const validated = validateDailyCallOutcomeInput(rawInput);
  if (!validated.ok) {
    return validated;
  }
  const value = validated.value;

  const [item] = await db
    .select({ leadId: dailyCallQueue.leadId, status: dailyCallQueue.status })
    .from(dailyCallQueue)
    .where(eq(dailyCallQueue.id, itemId))
    .limit(1);
  if (!item) {
    return { ok: false, error: "Položka nebyla nalezena." };
  }
  // Předběžná kontrola jen kvůli lepší chybové hlášce v běžném případě —
  // skutečnou bezpečnost proti souběžnému/dvojitému zápisu zaručuje až
  // atomický CTE níže, ne tenhle SELECT.
  if (item.status !== "pending") {
    return { ok: false, error: "Tento kontakt už je vyřízený nebo odebraný." };
  }

  // „Odkud nás zná“ — po dovolání povinné, dokud ho lead nemá (20. 11. 2026).
  // „Odkud nás zná“ povinné jen u zájmu — kdo nemá zájem, často to říct odmítne (Jarin 30. 11. 2026).
  const reached = value.result === "reached_interested" && value.stageChange !== "not_interested";
  const [leadRow] = await db
    .select({ heardFrom: leads.heardFrom, stage: leads.stage, nextFollowUpAt: leads.nextFollowUpAt })
    .from(leads)
    .where(eq(leads.id, item.leadId))
    .limit(1);
  const heard = validateHeardFromInput(
    { heardFrom: rawInput.heardFrom ?? "", heardFromDetail: rawInput.heardFromDetail ?? "" },
    { reached, alreadyKnown: (leadRow?.heardFrom ?? null) !== null }
  );
  if (!heard.ok) {
    return { ok: false, error: heard.error };
  }

  // Nezvedá bez vlastního termínu → další pokus podle žebříčku (callAttempts.ts).
  let nextFollowUpAt = value.nextFollowUpAt;
  let stageChange = value.stageChange;
  let plannedNextStepNote: string | null = null;
  if (value.result === "no_answer" && !nextFollowUpAt && !value.clearFollowUp) {
    const [leadInfo] = await db.select({ createdAt: leads.createdAt }).from(leads).where(eq(leads.id, item.leadId)).limit(1);
    const history = await db
      .select({ kind: leadActivity.kind, metadata: leadActivity.metadata, createdAt: leadActivity.createdAt })
      .from(leadActivity)
      .where(and(eq(leadActivity.leadId, item.leadId), eq(leadActivity.kind, "call_logged")))
      .orderBy(desc(leadActivity.createdAt))
      .limit(30);
    // Jarin 7. 12. 2026: 1.–2. nezvednutí v den = zkusit za 5 minut, 3. = posun podle kadence.
    const plan = planNoAnswer({
      history: history as { kind: string; metadata: Record<string, unknown> | null; createdAt: Date }[],
      leadCreatedAt: leadInfo?.createdAt ?? new Date(),
    });
    nextFollowUpAt = plan.nextAt;
    plannedNextStepNote = plan.nextStepNote;
    // Po 4. marném pokusu (den 20) → Newsletter (Jarin 26. 11. 2026).
    if (plan.stop && !stageChange) stageChange = "newsletter";
  }

  // „Dovolal jsem se, nemá zájem“ bez zvolené fáze → Nezájem (aby nezůstal aktivní bez termínu).
  if (value.result === "reached_not_interested" && !stageChange) stageChange = "not_interested";

  // Jarin 26. 11. 2026: žádný aktivní lead bez dalšího termínu. Výjimka:
  // „Neplatný kontakt“ (tam se dál nevolá, fázi si obchodník zvolí sám).
  if (value.result !== "invalid_contact") {
    const finalStage = (stageChange ?? leadRow?.stage ?? "new") as LeadStage;
    const nextContactError = requireNextContactError({
      finalStageActive: ACTIVE_LEAD_STAGES.includes(finalStage),
      effectiveNextFollowUpAt: value.clearFollowUp ? null : (nextFollowUpAt ?? leadRow?.nextFollowUpAt ?? null),
    });
    if (nextContactError) {
      return { ok: false, error: nextContactError };
    }
  }

  const result = await db.execute<{ id: string; effectiveNextFollowUpAt: Date | string | null }>(
    buildLogDailyCallOutcomeQuery({
      itemId,
      leadId: item.leadId,
      authorUserId: ctx.userId,
      authorName: ctx.name,
      activityId: randomUUID(),
      note: value.note,
      stageChange,
      nextFollowUpAt,
      clearFollowUp: value.clearFollowUp,
      result: value.result,
    })
  );

  const outcome = interpretCallLogOutcome(result.rows.length);
  if (!outcome.ok) {
    return outcome;
  }

  if (heard.value) {
    await db
      .update(leads)
      .set({ heardFrom: heard.value.heardFrom, heardFromDetail: heard.value.heardFromDetail })
      .where(eq(leads.id, item.leadId));
  }
  if (plannedNextStepNote) {
    await db.update(leads).set({ nextStepNote: plannedNextStepNote }).where(eq(leads.id, item.leadId));
  }

  // Security Phase 20 (Google Kalendář 1.0) — AŽ PO úspěšném commitu výše
  // (ten už je nevratný). Selhání tady nesmí vrátit zpět správně uložený
  // zápis hovoru — stejný princip jako logDailyCallOutcomeAction (try/catch
  // obalující jen best-effort vedlejší účinek, ne hlavní zápis).
  try {
    await reconcileLeadCalendarEvent(item.leadId);
  } catch {
    // Stav synchronizace (pending/failed) zůstává v lead_calendar_sync —
    // uživatel uvidí "synchronizace kalendáře selhala" a může zopakovat,
    // CRM zápis výše je v pořádku bez ohledu na tohle.
  }

  // Dovoláno u kontaktu bez vlastníka → přiřadit volajícímu (16. 11. 2026).
  if (value.result === "reached_interested" || value.result === "reached_not_interested") {
    try {
      const claimed = await claimUnownedLeadOnReach(item.leadId, { userId: ctx.userId, name: ctx.name }, "daily_call");
      if (claimed) await reconcileLeadCalendarEvent(item.leadId).catch(() => {});
    } catch (error) {
      console.error("claimUnownedLeadOnReach (daily call)", error);
    }
  }

  const effectiveRaw = result.rows[0]?.effectiveNextFollowUpAt ?? null;
  return {
    ok: true,
    itemId,
    note: value.note,
    result: value.result,
    nextFollowUpAt: effectiveRaw === null ? null : new Date(effectiveRaw),
    followUpChange: value.clearFollowUp ? "cleared" : nextFollowUpAt ? "set" : "kept",
  };
}
