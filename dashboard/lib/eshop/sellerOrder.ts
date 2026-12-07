import "server-only";
// Objednávka za zákazníka (Jarin 7. 12. 2026): po uložení objednávky z pasu
// obchodníka zapíše, kdo ji zadal — k objednávce (odpovědná osoba + poznámka),
// k leadu (provize: orders.source_lead_id, poznámka v historii) a Jardovi
// úkol zavolat zákazníkovi, jestli mu e-mail s QR došel.
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { DAILY_CALL_LEAD_OWNER_USER_ID } from "@/lib/data/dailyCallsAuth";
import { nextWorkingDay } from "./sellerOrderShared";

export async function recordSellerOrder(
  input: {
    orderId: string;
    orderNumber: number | null;
    seller: { userId: string; name: string | null; leadId: string | null };
    customerLabel: string;
    totalKc: number;
  },
  now: Date = new Date()
): Promise<void> {
  const { seller } = input;
  const who = seller.name ?? "obchodník";
  const num = input.orderNumber ? `č. ${input.orderNumber}` : "";
  const orderUpdate = db
    .update(schema.orders)
    .set({ responsibleUserId: seller.userId, ...(seller.leadId ? { sourceLeadId: seller.leadId } : {}) })
    .where(eq(schema.orders.id, input.orderId));
  const orderNote = db.insert(schema.orderActivity).values({
    orderId: input.orderId,
    authorUserId: seller.userId,
    authorName: who,
    kind: "note_added",
    body: `Objednávku zadal(a) za zákazníka ${who} (obchodník) z MojeBegina. Zákazníkovi odešel e-mail s QR kódem k platbě převodem.`,
  });
  if (seller.leadId) {
    await db.batch([
      orderUpdate,
      orderNote,
      db.insert(schema.leadActivity).values({
        leadId: seller.leadId,
        authorUserId: seller.userId,
        authorName: who,
        kind: "note_added",
        body: `🛒 Zadal(a) objednávku ${num} za zákazníka (${input.totalKc} Kč) — zákazníkovi odešel e-mail s QR kódem.`,
      }),
      // lead bez obchodníka dostane toho, kdo objednávku zadal
      db
        .update(schema.leads)
        .set({ ownerUserId: seller.userId, updatedAt: now })
        .where(and(eq(schema.leads.id, seller.leadId), isNull(schema.leads.ownerUserId))),
    ]);
  } else {
    await db.batch([orderUpdate, orderNote]);
  }

  // Úkol zavolat a ověřit, že e-mail došel — jen Jardovi (úkoly má jen on).
  if (seller.userId === DAILY_CALL_LEAD_OWNER_USER_ID) {
    // dynamicky: úkoly táhnou přihlášení (Neon Auth), pokladna ho jinak nepotřebuje
    const { createWorkTaskForJarda } = await import("@/lib/data/workTasks");
    await createWorkTaskForJarda(
      { userId: seller.userId, name: who },
      {
        title: `Zavolej ${input.customerLabel}: došel e-mail s QR k objednávce ${num}?`.slice(0, 200),
        description: `Objednávku ${num} (${input.totalKc} Kč) jsi zadal za zákazníka. Ověř, že mu přišel e-mail s QR kódem, případně mu ho pošli WhatsAppem nebo SMS z objednávky.`,
        dueDate: nextWorkingDay(now),
        priority: "normal",
        photoRequired: false,
        requiresApproval: false,
      }
    );
  }
}
