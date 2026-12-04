// Soubory k úkolu brigádníka (Jarin 3. 12. 2026): brigádník nahraje do úkolu
// videa / fotky v plném rozlišení. Soubor jde z telefonu přímo do privátního
// Blobu po částech (48 MB), stažení je spojí zpátky do jednoho souboru.
// Nahrát smí jen brigádník svým odkazem do svého úkolu; stáhnout on a vedení.
import "server-only";
import { get, head } from "@vercel/blob";
import { and, asc, eq, gt, inArray, isNull, ne } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { helperTaskFiles, helperTasks } from "@/lib/db/schema";
import { getHelperByToken } from "./server";
import { allowedTaskFile, bigSize, partCount, partPath, TASK_FILE_MAX_BYTES } from "./taskFilesShared";
import { insertProjectEntry } from "@/lib/projekt/projectServer";
import { emailConfig, invoiceCopyRecipients, invoiceEmailSender, resolveRecipients } from "@/lib/eshop/email/config";
import { buildInfoMail } from "@/lib/eshop/email/infoMail";
import { resendTransport } from "@/lib/eshop/email/resend";

const UUID = /^[0-9a-f-]{36}$/i;
export type TaskFile = { id: string; taskId: string; filename: string; mimeType: string; bytes: number; createdAt: Date };

/** Úkol patří brigádníkovi s tímto odkazem? */
export async function taskOfToken(token: string, taskId: string) {
  const helper = await getHelperByToken(token);
  if (!helper || !UUID.test(taskId)) return null;
  const [task] = await db.select().from(helperTasks).where(and(eq(helperTasks.id, taskId), eq(helperTasks.helperId, helper.id))).limit(1);
  return task ? { helper, task } : null;
}

export async function filesForTasks(taskIds: string[]): Promise<Map<string, TaskFile[]>> {
  const ids = taskIds.filter((t) => UUID.test(t));
  const out = new Map<string, TaskFile[]>();
  if (!ids.length) return out;
  const rows = await db
    .select({ id: helperTaskFiles.id, taskId: helperTaskFiles.taskId, filename: helperTaskFiles.filename, mimeType: helperTaskFiles.mimeType, bytes: helperTaskFiles.bytes, createdAt: helperTaskFiles.createdAt })
    .from(helperTaskFiles)
    .where(inArray(helperTaskFiles.taskId, ids))
    .orderBy(asc(helperTaskFiles.createdAt))
    .catch(() => []);
  for (const r of rows) out.set(r.taskId, [...(out.get(r.taskId) ?? []), r]);
  return out;
}

/** Po nahrání všech částí: ověří je v Blobu a zapíše soubor k úkolu. */
export async function registerTaskFile(input: { token: string; taskId: string; fileId: string; filename: string; mimeType: string; bytes: number }): Promise<{ ok: true } | { ok: false; error: string }> {
  const own = await taskOfToken(input.token, input.taskId);
  if (!own) return { ok: false, error: "Úkol nenalezen." };
  if (!UUID.test(input.fileId)) return { ok: false, error: "Neplatný soubor." };
  if (!allowedTaskFile(input.mimeType, input.filename)) return { ok: false, error: "Tenhle typ souboru neumím uložit." };
  if (!Number.isFinite(input.bytes) || input.bytes <= 0 || input.bytes > TASK_FILE_MAX_BYTES) return { ok: false, error: "Soubor je prázdný nebo větší než 4 GB." };
  const parts = partCount(input.bytes);
  let total = 0;
  for (let i = 1; i <= parts; i++) {
    const meta = await head(partPath(input.taskId, input.fileId, i)).catch(() => null);
    if (!meta) return { ok: false, error: `Chybí část ${i} z ${parts} – nahraj soubor znovu.` };
    total += meta.size;
  }
  if (total !== input.bytes) return { ok: false, error: "Soubor se nenahrál celý – zkus to znovu." };
  const filename = input.filename.replace(/[\\/:*?"<>|\x00-\x1f]/g, "_").slice(0, 160) || "soubor";
  const [saved] = await db
    .insert(helperTaskFiles)
    .values({ taskId: input.taskId, helperId: own.helper.id, fileKey: `karta-soubory/${input.taskId}/${input.fileId}`, parts, filename, mimeType: input.mimeType || "application/octet-stream", bytes: input.bytes })
    .returning({ id: helperTaskFiles.id });
  await announceTaskFile({ fileId: saved.id, taskId: input.taskId, helperName: own.helper.name, taskTitle: own.task.title, filename, bytes: input.bytes, mimeType: input.mimeType }).catch((e) => console.error("Karta: oznámení souboru selhalo", e));
  // Úkol s povinnou fotkou splní i nahrané video / fotka.
  if (own.task.photoRequired && !own.task.doneAt && /^(video|image)\//i.test(input.mimeType)) {
    await db.update(helperTasks).set({ doneAt: new Date() }).where(and(eq(helperTasks.id, input.taskId), isNull(helperTasks.doneAt)));
  }
  return { ok: true };
}

/** Stažení: části za sebou jako jeden soubor. */
export async function openTaskFile(fileId: string, access: { token?: string; manager?: boolean }) {
  if (!UUID.test(fileId)) return null;
  const [row] = await db.select().from(helperTaskFiles).where(eq(helperTaskFiles.id, fileId)).limit(1);
  if (!row) return null;
  if (!access.manager) {
    const helper = access.token ? await getHelperByToken(access.token) : null;
    if (!helper || helper.id !== row.helperId) return null;
  }
  let i = 0;
  let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      for (;;) {
        if (!reader) {
          i += 1;
          if (i > row.parts) return controller.close();
          const blob = await get(`${row.fileKey}/part-${String(i).padStart(4, "0")}`, { access: "private" });
          if (!blob || blob.statusCode !== 200 || !blob.stream) return controller.error(new Error("Část souboru chybí."));
          reader = blob.stream.getReader();
        }
        const { done, value } = await reader.read();
        if (done) {
          reader = null;
          continue;
        }
        controller.enqueue(value);
        return;
      }
    },
    cancel() {
      void reader?.cancel();
    },
  });
  return { filename: row.filename, mimeType: row.mimeType, bytes: row.bytes, stream };
}

// Jarin 3. 12. 2026: nahrané video se samo zapíše do Projektu → Obrázky a fotky
// a Lucie dostane e-mail na info@begina.cz s odkazem ke stažení originálu.
async function announceTaskFile(f: { fileId: string; taskId: string; helperName: string; taskTitle: string; filename: string; bytes: number; mimeType: string }) {
  const url = `https://moje.begina.cz/api/karta/soubor/${f.fileId}`;
  const what = f.mimeType.startsWith("video/") ? "video" : f.mimeType.startsWith("image/") ? "fotku" : "soubor";
  const icon = f.mimeType.startsWith("video/") ? "🎬" : f.mimeType.startsWith("image/") ? "📷" : "📎";
  const task = f.taskTitle.split("\n")[0].slice(0, 150);
  const when = new Date().toLocaleString("cs-CZ", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Prague" });
  await insertProjectEntry(
    { area: "obrazky", kind: "output", title: `${icon} ${f.filename} (${bigSize(f.bytes)}) – od ${f.helperName}`, body: `Nahráno z karty brigádníka ${when} k úkolu „${task}“. Originál v plném rozlišení – stáhneš po přihlášení do MojeBegina.`, url },
    { userId: "karta-brigadnika", name: f.helperName, source: "agent", sourceRef: `task-file:${f.fileId}` },
  ).catch((e) => console.error("Karta: zápis do Projektu selhal", e));
  // Lucie 4. 12. 2026: 8 videí = 8 e-mailů je spam. E-mail jen za první soubor
  // k úkolu v rámci 30 minut; další soubory se jen zapíšou do Projektu.
  const recent = await db
    .select({ id: helperTaskFiles.id })
    .from(helperTaskFiles)
    .where(and(eq(helperTaskFiles.taskId, f.taskId), ne(helperTaskFiles.id, f.fileId), gt(helperTaskFiles.createdAt, new Date(Date.now() - 30 * 60_000))))
    .limit(1);
  if (recent.length) return;
  const config = emailConfig();
  if (!config) return;
  const sender = invoiceEmailSender(config);
  const resolved = resolveRecipients(["info@begina.cz"], config);
  if (!resolved.to.length) return;
  const bcc = invoiceCopyRecipients(config, resolved.to);
  const body = [
    `Ahoj Lucie,`,
    ``,
    `${f.helperName} nahrál ${what} v plném rozlišení:`,
    ``,
    `- Soubor: ${f.filename} (${bigSize(f.bytes)})`,
    `- Úkol: ${task}`,
    `- Nahráno: ${when}`,
    ``,
    `Stáhnout originál (po přihlášení do MojeBegina): ${url}`,
    `Uloženo i v MojeBegina → Projekt → Obrázky a fotky.`,
    ``,
    `Když nahraje další soubory k tomuto úkolu, e-mail už nepřijde – najdeš je všechny v Projektu → Obrázky a fotky a u úkolu brigádníka.`,
  ].join("\n");
  const mail = buildInfoMail(body, "jaroslav");
  await resendTransport(config.apiKey)(
    { from: sender.from, to: resolved.to, ...(bcc.length ? { bcc } : {}), replyTo: sender.replyTo, subject: `${icon} ${f.helperName} nahrál ${what}: ${f.filename}`, ...mail },
    `task-file-${f.fileId}`,
  );
}
