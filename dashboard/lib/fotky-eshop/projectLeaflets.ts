// Letáky, cedule a plakáty z Projektu Begina (výstupy s odkazem, např. Google Disk).
// Lucie 5. 12. 2026: cedule na stánky z vlákna Jarinův asistent nebyly v sekci Letáky.
// Cokoli, co vlákno uloží do Projektu jako výstup s odkazem a slovem leták/cedule/plakát/vizitka,
// se tu objeví samo.
import { and, desc, eq, isNotNull, isNull, or, ilike } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { projectEntries } from "@/lib/db/schema";

export type ProjectLeaflet = { title: string; url: string; date: string };

const WORDS = ["%leták%", "%cedul%", "%plakát%", "%vizitk%"];

export async function listProjectLeaflets(): Promise<ProjectLeaflet[]> {
  const rows = await db
    .select({ title: projectEntries.title, url: projectEntries.url, date: projectEntries.entryDate })
    .from(projectEntries)
    .where(
      and(
        eq(projectEntries.kind, "output"),
        isNull(projectEntries.deletedAt),
        isNotNull(projectEntries.url),
        or(...WORDS.map((w) => ilike(projectEntries.title, w))),
      ),
    )
    .orderBy(desc(projectEntries.createdAt))
    .limit(100);
  return dedupeLeaflets(rows);
}

/** Jeden odkaz jen jednou; soubory, které už leží v public/letaky, se neopakují. */
export function dedupeLeaflets(rows: { title: string | null; url: string | null; date: string }[]): ProjectLeaflet[] {
  const seen = new Set<string>();
  const out: ProjectLeaflet[] = [];
  for (const r of rows) {
    if (!r.url || !r.title) continue;
    const key = r.url.replace(/[?#].*$/, "").replace(/\/view$/, "");
    if (seen.has(key) || /\/letaky\//.test(r.url)) continue;
    seen.add(key);
    out.push({ title: r.title, url: r.url, date: r.date });
  }
  return out;
}
