// Žádost obchodníka „připravte e-mail zákazníkovi“ (Lucie 2. 12. 2026) – poznámka v historii leadu.
export const EMAIL_REQUEST_PREFIX = "📤 Žádost o e-mail zákazníkovi: ";

type Activity = { kind: string; body: string | null; createdAt: Date };

/** Poslední žádost, po které ještě neodešel žádný e-mail z leadu (kind email_sent). */
export function pendingEmailRequest(activity: Activity[]): { text: string; createdAt: Date } | null {
  const sorted = [...activity].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  for (const a of sorted) {
    if (a.kind === "email_sent") return null;
    if (a.kind === "note_added" && a.body?.startsWith(EMAIL_REQUEST_PREFIX)) {
      return { text: a.body.slice(EMAIL_REQUEST_PREFIX.length), createdAt: a.createdAt };
    }
  }
  return null;
}
