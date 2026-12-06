// Upozornění z Misí na zamčený telefon (Lucie 5. 12. 2026). Cron každých 5 minut:
// projde dnešní Mise Jarina a Lucie a pošle push 10 min předem a v čas úkolu.
// Každé upozornění jen jednou (mise_push_log).
import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { BOARDS, loadDoc } from "./store";
import { dueBlocks, dueReminders, pragueNow, type MiseTask } from "./pushRemindersShared";
import { getSubscriptionsForOwners, deleteSubscriptionByEndpoint } from "@/lib/data/pushSubscriptions";
import { sendPushNotification } from "@/lib/data/pushSend";

export async function runMiseReminders(now: Date): Promise<{ sent: number; checked: number }> {
  const { day, minute } = pragueNow(now);
  let sent = 0;
  let checked = 0;
  for (const [name, board] of Object.entries(BOARDS)) {
    const doc = (await loadDoc(board, `days/${day}`)) as { tasks?: MiseTask[]; done?: Record<string, unknown>; snooze?: Record<string, string> } | null;
    if (!doc?.tasks?.length) continue;
    const due = [
      ...dueReminders(doc.tasks, doc.done ?? {}, minute),
      ...dueBlocks(doc.tasks, doc.done ?? {}, minute, doc.snooze ?? {}).map((b) => ({ taskId: b.logId, kind: "blok" as const, title: b.title, body: b.body })),
    ];
    checked += due.length;
    if (!due.length) continue;
    const subs = await getSubscriptionsForOwners([board]);
    if (!subs.length) continue;
    for (const r of due) {
      const ins = await db.execute(sql`INSERT INTO mise_push_log (board, day, task_id, kind) VALUES (${board}, ${day}, ${r.taskId}, ${r.kind}) ON CONFLICT DO NOTHING RETURNING task_id`);
      if (!ins.rows?.length) continue; // už odesláno
      for (const s of subs) {
        const res = await sendPushNotification(s, { title: r.title, body: r.body, url: `/rizeni-firmy/organizer?pro=${name}`, tag: `mise-${r.taskId}-${r.kind}` });
        if (res.ok) sent++;
        else if (res.gone) await deleteSubscriptionByEndpoint(s.endpoint);
      }
    }
  }
  return { sent, checked };
}
