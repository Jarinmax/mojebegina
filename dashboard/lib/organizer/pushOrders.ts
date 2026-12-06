// Pípnutí Jarinovi na zamčený telefon, když přijde nová objednávka K VÝROBĚ
// (Lucie 6. 12. 2026): zaplacená, nebo „platí při předání“ u stálého zákazníka –
// přesně to, co ukazuje Výroba. Nezaplacené objednávky Jarina nezajímají.
// Každá objednávka pípne jen jednou (mise_push_log, kind „vyroba“). Při úplně
// prvním běhu se stávající objednávky jen zapíšou jako známé, ať nepřijde 10 pípnutí najednou.
import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { BOARDS } from "./store";
import { listProductionOrdersForCron, type ProductionOrder } from "@/lib/data/productionBoard";
import { getSubscriptionsForOwners, deleteSubscriptionByEndpoint } from "@/lib/data/pushSubscriptions";
import { sendPushNotification } from "@/lib/data/pushSend";
import { orderPushText } from "./pushOrdersShared";

const KIND = "vyroba";
const DAY = "objednavky";

export async function runNewOrderPush(): Promise<{ sent: number; newOrders: number; seeded?: number }> {
  const board = BOARDS.jarin;
  if (!board) return { sent: 0, newOrders: 0 };
  const list: ProductionOrder[] = await listProductionOrdersForCron();

  const known = await db.execute(sql`SELECT count(*)::int AS n FROM mise_push_log WHERE board = ${board} AND kind = ${KIND}`);
  const first = Number((known.rows?.[0] as { n?: number } | undefined)?.n ?? 0) === 0;
  if (first) {
    for (const o of list) {
      await db.execute(sql`INSERT INTO mise_push_log (board, day, task_id, kind) VALUES (${board}, ${DAY}, ${o.id}, ${KIND}) ON CONFLICT DO NOTHING`);
    }
    // značka, že seed proběhl, i když je Výroba zrovna prázdná
    await db.execute(sql`INSERT INTO mise_push_log (board, day, task_id, kind) VALUES (${board}, ${DAY}, ${"_seed"}, ${KIND}) ON CONFLICT DO NOTHING`);
    return { sent: 0, newOrders: 0, seeded: list.length };
  }

  let sent = 0;
  let newOrders = 0;
  const subs = await getSubscriptionsForOwners([board]);
  for (const o of list) {
    const ins = await db.execute(sql`INSERT INTO mise_push_log (board, day, task_id, kind) VALUES (${board}, ${DAY}, ${o.id}, ${KIND}) ON CONFLICT DO NOTHING RETURNING task_id`);
    if (!ins.rows?.length) continue; // už pípla
    newOrders++;
    const { title, body } = orderPushText(o);
    for (const s of subs) {
      const res = await sendPushNotification(s, { title, body, url: `/rizeni-firmy/vyroba/${o.id}`, tag: `objednavka-${o.id}` });
      if (res.ok) sent++;
      else if (res.gone) await deleteSubscriptionByEndpoint(s.endpoint);
    }
  }
  return { sent, newOrders };
}
