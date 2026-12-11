// Lucie 7. 12. 2026: e-maily zákazníkům mají oslovovat jménem („Dobrý den, paní Jandová,“),
// ne jen „Dobrý den,“. Oslovení se odhadne z jména kontaktu na kartě; v náhledu jde opravit.
// Když jméno chybí nebo je jen jedno slovo (křestní jméno / název podniku), zůstane „Dobrý den,“.

const FEMALE_FIRST_EXCEPTIONS = new Set(["nikola", "saša", "jiří", "jirka"]);

function cap(s: string): string {
  return s.charAt(0).toLocaleUpperCase("cs") + s.slice(1);
}

/** 5. pád mužského příjmení (nejčastější vzory; neznámé tvary nechá beze změny). */
export function maleSurnameVocative(raw: string): string {
  const s = raw.trim();
  const low = s.toLocaleLowerCase("cs");
  if (/[ýíoeiu]$/.test(low)) return s; // Nový, Krejčí, Šimko, Jirásek? (ne), Bartoš? (ne)
  if (/[^aeiouyáéíóúůýě]ek$/.test(low)) return `${s.slice(0, -2)}ku`; // Marek → Marku, Horáček → Horáčku
  if (/ec$/.test(low)) return `${s.slice(0, -2)}če`; // Němec → Němče
  if (/[^aeiouyáéíóúůýě]el$/.test(low)) return `${s.slice(0, -2)}le`; // Havel → Havle
  if (/a$/.test(low)) return `${s.slice(0, -1)}o`; // Svoboda → Svobodo, Valenta → Valento
  if (/(k|h|g|ch)$/.test(low)) return `${s}u`; // Novák → Nováku
  if (/[šžčřcjťďň]$/.test(low)) return `${s}i`; // Kovář → Kováři, Hrubeš → Hrubeši
  if (/[bdflmnprstvz]$/.test(low)) return `${s}e`; // Složil → Složile, Blahout → Blahoute
  return s;
}

// Lucie 11. 12. 2026: název podniku místo jména („Lost & Found“) nesmí dát „pane Founde“.
const BUSINESS_RE = /[&@\d/+]|\b(kavárn|kavarn|café|cafe|caffe|coffee|bistr|restaura|hospod|pivnic|bar|s\.?\s?r\.?\s?o|a\.s|spol|studio|shop|food|deli|bakery|pekárn|cukrárn|vinárn|hotel|penzion|club|klub|lounge|kitchen|house|family|garden)/i;

export function salutation(contactName: string | null | undefined): string {
  if (BUSINESS_RE.test(contactName ?? "")) return "Dobrý den,";
  const clean = (contactName ?? "")
    .replace(/\(.*?\)/g, " ")
    .replace(/\b(pan|paní|pani|pane|p\.)\s+/gi, " ")
    .replace(/[^\p{L}\s-]/gu, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (clean.length < 2) return "Dobrý den,";
  const first = clean[0].toLocaleLowerCase("cs");
  const surname = cap(clean[clean.length - 1]);
  const sLow = surname.toLocaleLowerCase("cs");
  const female = /(ová|á)$/.test(sLow) || (/[ae]$/.test(first) && !FEMALE_FIRST_EXCEPTIONS.has(first));
  return female ? `Dobrý den, paní ${surname},` : `Dobrý den, pane ${maleSurnameVocative(surname)},`;
}
