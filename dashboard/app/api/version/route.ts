// Poslední nasazená verze (Lucie 11. 12. 2026) — čte DB, takže ji uvidí i stará
// otevřená stránka, kterou Vercel drží na staré verzi.
import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import { appRelease } from "@/lib/db/schema";

export const dynamic = "force-dynamic";

export async function GET() {
  let version: string | null = null;
  try {
    const [row] = await db.select({ version: appRelease.version }).from(appRelease).limit(1);
    version = row?.version ?? null;
  } catch {
    version = null;
  }
  return NextResponse.json({ version: version ?? process.env.VERCEL_GIT_COMMIT_SHA ?? null }, { headers: { "Cache-Control": "no-store" } });
}
