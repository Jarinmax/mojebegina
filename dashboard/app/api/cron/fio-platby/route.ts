// Fio banka — párování příchozích plateb s objednávkami e-shopu (Vercel Cron,
// viz vercel.json; každých 15 minut 7–20 h, Jarin 27. 11. 2026). Logika a pravidla: lib/eshop/fioSync.ts.
// Autorizace jako u ostatních cronů: "Authorization: Bearer $CRON_SECRET".
import { db } from "@/lib/db/client";
import { getAppOrigin } from "@/lib/appOrigin";
import { syncFioPayments } from "@/lib/eshop/fioSync";
import type { FioTransaction } from "@/lib/eshop/fio";
import { sendInvoicePaidThanks } from "@/lib/eshop/invoicePaidThanks";
import { settleMoneyFromFio } from "@/lib/organizer/moneyFio";
import { sendReferralRewardNotices } from "@/lib/eshop/referralServer";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const baseUrl = await getAppOrigin();
  let transactions: FioTransaction[] | null = null;
  const result = await syncFioPayments(db, new Date(), { baseUrl, onTransactions: (t) => (transactions = t) });
  // Kasička plateb: odchozí platba z Fio → položka se odškrtne sama (Lucie 6. 12. 2026).
  const kasicka = transactions
    ? await settleMoneyFromFio(transactions, new Date()).catch((error) => {
        console.error("Kasička z Fio selhala", error instanceof Error ? error.message.slice(0, 200) : "neznámá chyba");
        return null;
      })
    : null;
  // Poděkování zákazníkům za zaplacené faktury (Lucie 5. 12. 2026) — jen v pracovní dny 9–18.
  const thanks = await sendInvoicePaidThanks(db, new Date(), { baseUrl }).catch((error) => {
    console.error("Poděkování za platbu selhalo", error instanceof Error ? error.message.slice(0, 200) : "neznámá chyba");
    return null;
  });
  // Odměna za doporučení (Lucie + Jarin 8. 12. 2026): přivedená kavárna zaplatila → e-mail doporučujícímu.
  const doporuceni = await sendReferralRewardNotices(db, new Date(), { baseUrl }).catch((error) => {
    console.error("E-maily o odměně za doporučení selhaly", error instanceof Error ? error.message.slice(0, 200) : "neznámá chyba");
    return null;
  });
  return Response.json({ ...result, thanks, kasicka, doporuceni });
}
