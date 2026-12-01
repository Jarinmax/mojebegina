// Brigádníci — upozornění kontrolní osoby (Jarin 1. 12. 2026): když brigádník
// odškrtne úkol, kontrolní osobě svěřené na ten den přijde push do mobilu
// (stejné odběry jako u Jardových naplánovaných hovorů). Chyba upozornění
// nikdy nezastaví odškrtnutí úkolu.
import "server-only";
import { deleteSubscriptionByEndpoint, getSubscriptionsForOwners } from "@/lib/data/pushSubscriptions";
import { sendPushNotification } from "@/lib/data/pushSend";
import { reviewTablesExist, supervisorFor } from "./server";

export async function notifySupervisorTaskDone(task: { helperId: string; day: string; title: string }, helperName: string): Promise<void> {
  try {
    if (!(await reviewTablesExist())) return;
    const supervisor = await supervisorFor(task.helperId, task.day);
    if (!supervisor) return;
    const firstLine = task.title.split("\n")[0].slice(0, 120);
    for (const sub of await getSubscriptionsForOwners([supervisor])) {
      const r = await sendPushNotification(sub, { title: `🔍 Ke kontrole – ${helperName}`, body: firstLine, url: "/prace" });
      if (!r.ok && r.gone) await deleteSubscriptionByEndpoint(sub.endpoint);
    }
  } catch (error) {
    console.error("Brigádníci: upozornění kontrolní osoby selhalo", error);
  }
}
