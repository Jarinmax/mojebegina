// Týdenní menu bistra — z fotky ručně psaného menu udělá návrh po dnech.
// Stejné modely a stejná cesta (Vercel AI Gateway přes OIDC) jako vytěžení
// účtenek: 1) obrazový model přepíše fotku do textu, 2) textový model ho
// rozdělí na dny a chody. Nic se nevymýšlí — co nejde přečíst, vynechá se.
import "server-only";
import { generateText, Output } from "ai";
import { gateway } from "@ai-sdk/gateway";
import { z } from "zod";
import { OCR_MODEL_ID } from "@/lib/data/receiptOcrModel";
import { EXTRACTION_MODEL_ID } from "@/lib/data/receiptExtractionModel";
import { AI_CALL_TIMEOUT_MS, isTruncatedByOutputLimit, logAiCallOutcome } from "@/lib/data/aiCallDiagnostics";
import { DAY_CODES } from "./menuShared";

const OCR_PROMPT = `Na fotce je ručně psané nebo vytištěné týdenní menu bistra v češtině (polévky, hlavní jídla, dezerty, případně ceny).
Přepiš PŘESNĚ všechen text, který na fotce vidíš, řádek po řádku, včetně dnů v týdnu, nadpisů a cen. Nic nepřidávej a nevysvětluj.
Slovo, které nejde přečíst, nahraď značkou (nečitelné).`;

const STRUCT_PROMPT = `Dostaneš přepis fotky týdenního menu bistra. Rozděl ho na jednotlivá jídla.
Pro každé jídlo vrať:
- day: den v týdnu jako kód po, ut, st, ct, pa, so, ne (podle toho, pod kterým dnem v menu jídlo je; když menu den neuvádí nebo platí celý týden, vrať "tyden"),
- course: "polevka" (polévka), "hlavni" (hlavní jídlo, i bezmasé), "dezert" (dezert, zákusek, sladké) nebo "jine" (cokoli jiného, např. salát, příloha zvlášť, nápoj),
- text: název jídla přesně jak je v přepisu, jen oprav zjevné překlepy z přepisu; bez ceny a bez gramáže na začátku,
- priceKc: cena v Kč jako číslo, jen když je u jídla napsaná, jinak null.
Nevymýšlej jídla, která v přepisu nejsou. Řádky jen s nadpisem (např. "Polévky", "Pondělí") nejsou jídla. Úplně nečitelné řádky vynech.`;

const itemSchema = z.object({
  day: z.enum([...DAY_CODES, "tyden"]),
  course: z.enum(["polevka", "hlavni", "dezert", "jine"]),
  text: z.string(),
  priceKc: z.number().nullable(),
});
const menuSchema = z.object({ items: z.array(itemSchema) });
export type ExtractedMenuItem = z.infer<typeof itemSchema>;

export async function extractMenuFromPhoto(jpeg: Uint8Array, menuId: string): Promise<ExtractedMenuItem[]> {
  const ocr = await generateText({
    model: gateway(OCR_MODEL_ID),
    maxRetries: 0,
    maxOutputTokens: 4_000,
    timeout: { totalMs: AI_CALL_TIMEOUT_MS },
    providerOptions: { gateway: { has: ["vision"] } },
    messages: [{ role: "user", content: [{ type: "text", text: OCR_PROMPT }, { type: "file", mediaType: "image/jpeg", data: { type: "data", data: jpeg } }] }],
  });
  logAiCallOutcome({ receiptId: `menu:${menuId}`, phase: "ocr", modelId: OCR_MODEL_ID, finishReason: ocr.finishReason, usage: ocr.usage });
  if (isTruncatedByOutputLimit(ocr.finishReason)) throw new Error("Přepis fotky se nevešel – vyfoť menu po částech.");
  const text = ocr.text.trim();
  if (!text) return [];

  const res = await generateText({
    model: gateway(EXTRACTION_MODEL_ID),
    maxRetries: 0,
    maxOutputTokens: 8_000,
    timeout: { totalMs: AI_CALL_TIMEOUT_MS },
    output: Output.object({ schema: menuSchema, name: "WeeklyMenu" }),
    providerOptions: { gateway: { has: ["structured-output"] } },
    messages: [{ role: "user", content: `${STRUCT_PROMPT}\n\n--- PŘEPIS ---\n${text}` }],
  });
  logAiCallOutcome({ receiptId: `menu:${menuId}`, phase: "structuring", modelId: EXTRACTION_MODEL_ID, finishReason: res.finishReason, usage: res.usage });
  if (isTruncatedByOutputLimit(res.finishReason)) throw new Error("Menu je moc dlouhé – vyfoť ho po částech.");
  return res.output.items.filter((i) => i.text.trim().length > 1 && !/^\(nečitelné\)$/i.test(i.text.trim()));
}
