// Upozornění z Misí (Lucie 5. 12. 2026): VAPID klíče z env, a když ve Vercelu nejsou,
// z tabulky app_kv (vygeneruje je build skript migrate-mise-upozorneni.mjs) –
// nikdo nemusí nic vkládat ručně.
import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { pushConfig, type PushConfig } from "./pushConfig";

let cached: PushConfig | null = null;

export async function getPushConfig(): Promise<PushConfig | null> {
  const fromEnv = pushConfig();
  if (fromEnv) return fromEnv;
  if (cached) return cached;
  try {
    const r = await db.execute(sql`SELECT key, value FROM app_kv WHERE key IN ('vapid_public', 'vapid_private')`);
    const rows = (r.rows ?? []) as { key: string; value: string }[];
    const publicKey = rows.find((x) => x.key === "vapid_public")?.value ?? "";
    const privateKey = rows.find((x) => x.key === "vapid_private")?.value ?? "";
    if (!publicKey || !privateKey) return null;
    cached = { publicKey, privateKey, subject: process.env.VAPID_SUBJECT?.trim() || "mailto:info@begina.cz" };
    return cached;
  } catch {
    return null; // tabulka ještě není (build bez migrace)
  }
}
