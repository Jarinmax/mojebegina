// Fio banka — párování příchozích plateb s objednávkami e-shopu (Vercel Cron,
// viz vercel.json; každých 15 minut 7–20 h, Jarin 27. 11. 2026). Logika a pravidla: lib/eshop/fioSync.ts.
// Autorizace jako u ostatních cronů: "Authorization: Bearer $CRON_SECRET".
import { db } from "@/lib/db/client";
import { getAppOrigin } from "@/lib/appOrigin";
import { syncFioPayments } from "@/lib/eshop/fioSync";
import { sendInvoicePaidThanks } from "@/lib/eshop/invoicePaidThanks";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const baseUrl = await getAppOrigin();
  const result = await syncFioPayments(db, new Date(), { baseUrl });
  // Poděkování zákazníkům za zaplacené faktury (Lucie 5. 12. 2026) — jen v pracovní dny 9–18.
  const thanks = await sendInvoicePaidThanks(db, new Date(), { baseUrl }).catch((error) => {
    console.error("Poděkování za platbu selhalo", error instanceof Error ? error.message.slice(0, 200) : "neznámá chyba");
    return null;
  });
  return Response.json({ ...result, thanks });
}
