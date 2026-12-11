// Oprava češtiny e-mailu před odesláním (Lucie 11. 12. 2026). AI Gateway jako leadEmailDraft.ts.
import "server-only";
import { generateText, Output } from "ai";
import { gateway } from "@ai-sdk/gateway";
import { z } from "zod";
import { LEAD_EMAIL_MODEL_ID } from "./leadEmailDraft";
import { buildProofreadPrompt, safeCorrection, sameText } from "./czechProofreadPrompt";

export type ProofreadResult = { changed: boolean; text: string; checked: boolean };

export async function proofreadCzech(text: string): Promise<ProofreadResult> {
  try {
    const result = await generateText({
      model: gateway(LEAD_EMAIL_MODEL_ID),
      maxRetries: 1,
      maxOutputTokens: 6000,
      timeout: { totalMs: 40_000 },
      output: Output.object({ schema: z.object({ text: z.string() }), name: "Proofread" }),
      messages: [{ role: "user", content: buildProofreadPrompt(text) }],
    });
    const out = result.output?.text?.trim();
    if (!out || sameText(out, text) || !safeCorrection(text, out)) return { changed: false, text, checked: Boolean(out) };
    return { changed: true, text: out, checked: true };
  } catch (e) {
    console.error("[czechProofread]", e);
    return { changed: false, text, checked: false };
  }
}
