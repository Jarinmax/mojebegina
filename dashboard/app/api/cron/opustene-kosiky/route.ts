// Opuštěný košík (Lucie 30. 11. 2026) — Vercel Cron každou hodinu. Jednou
// připomínka 24 h po rozpracované pokladně, jen stávajícím zákazníkům, ne
// odhlášeným. Autorizace jako u ostatních cronů: "Authorization: Bearer $CRON_SECRET".
import { emailConfig, invoiceCopyRecipients, resolveRecipients } from "@/lib/eshop/email/config";
import { resendTransport } from "@/lib/eshop/email/resend";
import { ABANDONED_CART_EMAILS_ENABLED, abandonedCartEmail, restoreToken } from "@/lib/eshop/abandonedCart";
import { claimAbandonedCart, dueAbandonedCarts, purgeOldDrafts, releaseAbandonedCart } from "@/lib/eshop/abandonedCartServer";
import { optoutToken, reviewSecret } from "@/lib/eshop/reviews";
import { PUBLIC_ORIGIN } from "@/lib/site/hosts";

const SAMPLE_CODE = "ukazka-k7r2p9w3";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  // Ukázka pro Beginu: přesně ten e-mail, jen na info@begina.cz (nejvýš jednou za hodinu).
  const nahled = new URL(request.url).searchParams.get("nahled");
  const cronSecret = process.env.CRON_SECRET;
  const authorized = Boolean(cronSecret) && request.headers.get("authorization") === `Bearer ${cronSecret}`;
  if (nahled === SAMPLE_CODE || (authorized && nahled === "1")) {
    const config = emailConfig();
    const secret = reviewSecret();
    if (!config || !secret || config.internalTo.length === 0) return Response.json({ nahled: false, reason: "e-mail není nastaven" });
    const email = abandonedCartEmail({
      customerName: "Jana Nováková",
      items: [
        { name: "Dýňová polévka – 3 l", quantity: 1 },
        { name: "Lipový sirup – 500 ml", quantity: 2 },
      ],
      restoreUrl: `${PUBLIC_ORIGIN}/kosik`,
      optoutUrl: `${PUBLIC_ORIGIN}/odhlaseni/${optoutToken("ukazka@begina.cz", secret)}`,
      test: true,
    });
    const result = await resendTransport(config.apiKey)(
      { from: config.from, to: config.internalTo, replyTo: config.replyTo, subject: email.subject, html: email.html, text: email.text },
      `opusteny-kosik-nahled-${new Date().toISOString().slice(0, 13)}`,
    );
    return Response.json({ nahled: result.ok, error: result.ok ? undefined : result.error.slice(0, 200) });
  }
  if (!authorized) return new Response("Unauthorized", { status: 401 });
  await purgeOldDrafts().catch((error) => console.error("Opuštěný košík: mazání starých košíků selhalo", error));
  if (!ABANDONED_CART_EMAILS_ENABLED) return Response.json({ sent: 0, reason: "odesílání ještě není zapnuté" });
  const config = emailConfig();
  const secret = reviewSecret();
  if (!config || !secret) return Response.json({ sent: 0, reason: "e-mail není nastaven" });
  const due = await dueAbandonedCarts();
  const send = resendTransport(config.apiKey);
  let sent = 0;
  let failed = 0;
  for (const item of due) {
    if (!(await claimAbandonedCart(item.id))) continue;
    const { to, withheld } = resolveRecipients([item.email], config);
    const email = abandonedCartEmail({
      customerName: item.name,
      items: item.items,
      restoreUrl: `${PUBLIC_ORIGIN}/kosik?obnovit=${encodeURIComponent(restoreToken(item.id, secret))}`,
      optoutUrl: `${PUBLIC_ORIGIN}/odhlaseni/${encodeURIComponent(optoutToken(item.email, secret))}`,
      test: config.testRecipients !== null || withheld.length > 0,
    });
    const result = await send(
      { from: config.from, to, bcc: invoiceCopyRecipients(config, to), replyTo: config.replyTo, subject: email.subject, html: email.html, text: email.text },
      `opusteny-kosik-${item.id}`,
    );
    if (result.ok) sent += 1;
    else {
      failed += 1;
      await releaseAbandonedCart(item.id);
      console.error("Opuštěný košík: připomínku se nepodařilo odeslat", result.error.slice(0, 200));
    }
  }
  return Response.json({ sent, failed, due: due.length });
}
