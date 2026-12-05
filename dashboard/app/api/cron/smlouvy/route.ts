// Smlouvy a dohody (Lucie 5. 12. 2026): měsíc před koncem platnosti smlouvy
// přijde upozornění na info@begina.cz – každá smlouva jednou (reminded_at;
// po změně data konce se upozornění pošle znovu). Vercel Cron 11:13.
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { getAppOrigin } from "@/lib/appOrigin";
import { emailConfig } from "@/lib/eshop/email/config";
import { resendTransport } from "@/lib/eshop/email/resend";
import { contractsTableExists } from "@/lib/smlouvy/contracts";
import { czDate } from "@/lib/smlouvy/shared";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  if (!(await contractsTableExists())) return Response.json({ skipped: "chybí tabulka" });
  const rows = (await db.execute(sql`
    SELECT id, title, party, valid_to::text AS valid_to, notice_period FROM contracts
    WHERE status <> 'ended' AND reminded_at IS NULL AND valid_to IS NOT NULL
      AND valid_to BETWEEN (now() AT TIME ZONE 'Europe/Prague')::date AND (now() AT TIME ZONE 'Europe/Prague')::date + 31
    ORDER BY valid_to`)).rows as Array<{ id: string; title: string; party: string | null; valid_to: string; notice_period: string | null }>;
  if (rows.length === 0) return Response.json({ sent: 0 });
  const config = emailConfig(process.env);
  if (!config || config.internalTo.length === 0) return Response.json({ skipped: "e-maily vypnuté", due: rows.length });
  const link = `${await getAppOrigin()}/rizeni-firmy/smlouvy`;
  const lines = rows.map((r) => `• ${r.title}${r.party ? ` (${r.party})` : ""} – končí ${czDate(r.valid_to)}${r.notice_period ? `, výpověď ${r.notice_period}` : ""}`);
  const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const res = await resendTransport(config.apiKey)(
    {
      from: config.from,
      to: config.internalTo,
      replyTo: config.replyTo,
      subject: rows.length === 1 ? `Smlouva končí do měsíce: ${rows[0].title}` : `${rows.length} smlouvy končí do měsíce`,
      text: `Do měsíce končí:\n${lines.join("\n")}\n\nRozhodněte, jestli prodloužit, nebo ukončit: ${link}`,
      html: `<p>Do měsíce končí:</p><ul>${rows.map((r, i) => `<li>${esc(lines[i].slice(2))}</li>`).join("")}</ul><p><strong>Rozhodněte, jestli prodloužit, nebo ukončit:</strong> <a href="${link}">Smlouvy a dohody</a></p>`,
    },
    `smlouvy-konci-${rows.map((r) => r.id).join("-").slice(0, 200)}`
  );
  if (!res.ok) return Response.json({ error: res.error.slice(0, 200) }, { status: 502 });
  await db.execute(sql`UPDATE contracts SET reminded_at = now() WHERE id IN (${sql.join(rows.map((r) => sql`${r.id}::uuid`), sql`, `)})`);
  return Response.json({ sent: rows.length });
}
