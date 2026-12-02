// Kontrola e-mailu, který obchodník posílá přes svého asistenta (Jaroslav
// Viner 2. 12. 2026: „jeho Claude to musí zkontrolovat, aby to bylo opravdu
// korektní“). Čisté funkce bez DB. Dvě úrovně:
//   • problems — e-mail se NEODEŠLE (nedokončený text, zástupné znaky…),
//   • warnings — asistent je musí ukázat obchodníkovi a nechat ho rozhodnout
//     (sleva, cena, chybí oslovení…).
// Jazykovou a věcnou kontrolu dělá asistent sám podle REVIEW_CHECKLIST.

export const REVIEW_CHECKLIST = [
  "Pravopis a čeština bez chyb (háčky, čárky, i/y, velká písmena).",
  "Zákazníkovi vykej a začni oslovením („Dobrý den, …“); kolegům můžeš tykat.",
  "Fakta sedí s MojeBegina (jméno, provozovna, co bylo domluveno v historii leadu) — nic si nevymýšlej.",
  "Žádné ceny, slevy, termíny dodání ani sliby, které uživatel výslovně neřekl; slevu musí schválit vedení.",
  "Žádné interní informace (receptury, nákupní ceny, odměny, jiní zákazníci).",
  "Krátce, zdvořile, věcně; podpis doplní server — do textu ho nepiš.",
] as const;

export type EmailCheck = { problems: string[]; warnings: string[] };

const PLACEHOLDER_RE = /\[[^\]\n]{1,40}\]|\{\{[^}]*\}\}|<[^>\n]{1,30}>|\bXY\b|\bTODO\b|\bdoplnit\b|\bdoplň\b|\bxxx\b|\?\?\?/i;
const GREETING_RE = /^(dobrý den|dobré (ráno|odpoledne|dopoledne)|vážen[áéý]|ahoj|zdravím|milá|milý|čau)/i;
const SIGNOFF_RE = /\n\s*(s pozdravem|s přátelským pozdravem|děkuji a přeji|hezký den)[^\n]*\n\s*\S/i;
const DISCOUNT_RE = /\bslev[auyě]|\bzdarma\b|\d+\s?%|\bakce\b|\bakční/i;
const PRICE_RE = /\d[\d\s.,]*\s?(kč|czk|,-)/i;
const SECRET_RE = /receptur|nákupní cen|marž|provize|odměn[auy]/i;

export function checkSellerEmail(input: { subject: string; body: string; toTeam: boolean }): EmailCheck {
  const subject = input.subject.replace(/\s+/g, " ").trim();
  const body = input.body.replace(/\r\n/g, "\n").trim();
  const problems: string[] = [];
  const warnings: string[] = [];

  if (subject.length < 3) problems.push("Chybí předmět.");
  if (subject.length > 150) problems.push("Předmět je moc dlouhý (max. 150 znaků).");
  if (body.length < 20) problems.push("Text e-mailu je moc krátký.");
  if (body.length > 5000) problems.push("Text e-mailu je moc dlouhý (max. 5000 znaků).");
  const placeholder = PLACEHOLDER_RE.exec(`${subject}\n${body}`);
  if (placeholder) problems.push(`V textu zůstal nedoplněný údaj „${placeholder[0]}“ — doplň ho.`);
  const letters = body.replace(/[^A-Za-zÁ-ž]/g, "");
  if (letters.length > 20 && letters === letters.toUpperCase()) problems.push("Text je celý velkými písmeny.");
  if (SIGNOFF_RE.test(`\n${body}`)) problems.push("Text obsahuje vlastní pozdrav a podpis — server je doplní sám, smaž je z textu.");

  if (!input.toTeam && !GREETING_RE.test(body)) warnings.push("Chybí oslovení na začátku (např. „Dobrý den, …“).");
  if (!input.toTeam && /\btě\b|\btvůj\b|\btvoje\b|\bmáš\b|\bjsi\b|\bposílám ti\b/i.test(body)) warnings.push("Zákazníkovi se vyká — text vypadá, že tyká.");
  if (!input.toTeam && DISCOUNT_RE.test(body)) warnings.push("Zmiňuje slevu / akci / zdarma — slevu musí předem schválit vedení (Jarin, Lucie).");
  if (!input.toTeam && PRICE_RE.test(body)) warnings.push("Obsahuje cenu — ověř, že odpovídá ceníku na begina.cz.");
  if (!input.toTeam && SECRET_RE.test(body)) warnings.push("Zmiňuje interní informace (receptura, nákupní cena, marže, provize, odměny) — zákazníkovi je neposílej.");
  if (/(.)\1{4,}/.test(body) || /!{3,}/.test(body)) warnings.push("Opakované znaky nebo „!!!“ — působí nekorektně.");
  return { problems, warnings };
}
