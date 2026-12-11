// EET 2.0 – datová zpráva tržby a podpis (Lucie 11. 12. 2026).
// Podle „Popis datového rozhraní v1.2“ (FS, 25. 8. 2026): SOAP 1.1, WS-Security,
// podpis jen soap:Body, Exclusive C14N, SHA-256, RSA-SHA256, certifikát v BinarySecurityToken.
// XML skládáme rovnou v kanonickém tvaru (seřazené atributy, rozepsané prázdné elementy),
// takže digest i podpis počítáme z přesně toho textu, který odešle. Ověřeno proti vzorové
// zprávě FS CZ8551015704.eet.v4.req.xml (digest i podpis sedí – test soap.test.ts).
import { createHash, createSign, randomUUID } from "node:crypto";

export const EET_URL = {
  playground: "https://pg.trzbyeet.gov.cz/eet/services/EETServiceSOAP/v4",
  production: "https://trzbyeet.gov.cz/eet/services/EETServiceSOAP/v4",
} as const;

const NS = {
  soapenv: "http://schemas.xmlsoap.org/soap/envelope/",
  v4: "http://fs.gov.cz/eet/schema/v4",
  wsse: "http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-secext-1.0.xsd",
  wsu: "http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-utility-1.0.xsd",
  ds: "http://www.w3.org/2000/09/xmldsig#",
  ec: "http://www.w3.org/2001/10/xml-exc-c14n#",
};
const X509 = "http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-x509-token-profile-1.0#X509v3";
const B64 = "http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-soap-message-security-1.0#Base64Binary";

export type TrzbaData = {
  eicPopl: string;
  idJednotky: string;
  idPokl: string;
  poradCis: string;
  datTrzby: Date;
  celkTrzbaHal: number;
};

export type TrzbaMessage = {
  uuid: string;
  datOdesl: Date;
  prvniZaslani: boolean;
  overeni?: boolean;
  /** Pro testy: pevná Id uvnitř zprávy. */
  ids?: { body: string; token: string; sig: string; ki: string; str: string };
};

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

/** ISO 8601 v UTC bez milisekund: 2026-12-14T09:01:13Z */
export function eetDate(d: Date): string {
  return d.toISOString().replace(/\.\d{3}Z$/, "Z");
}

export function kcFromHal(hal: number): string {
  if (!Number.isInteger(hal)) throw new Error("Částka musí být v haléřích (celé číslo).");
  const sign = hal < 0 ? "-" : "";
  const a = Math.abs(hal);
  return `${sign}${Math.floor(a / 100)}.${String(a % 100).padStart(2, "0")}`;
}

const ASCII = /^[\x20-\x7e]+$/;

export function validateTrzba(d: TrzbaData): void {
  if (!/^CZ\d{8,10}$/.test(d.eicPopl)) throw new Error("EIČ musí být CZ + 8–10 číslic.");
  if (!/^\d{1,9}$/.test(d.idJednotky)) throw new Error("Číslo evidenční jednotky má 1–9 číslic.");
  if (!ASCII.test(d.idPokl) || d.idPokl.length > 20) throw new Error("Označení pokladny: 1–20 znaků bez diakritiky.");
  if (!ASCII.test(d.poradCis) || d.poradCis.length > 25) throw new Error("Pořadové číslo: 1–25 znaků bez diakritiky.");
  if (Number.isNaN(d.datTrzby.getTime())) throw new Error("Chybí datum tržby.");
}

/** soap:Body v kanonickém tvaru (exc-c14n, InclusiveNamespaces „v4“). */
export function canonicalBody(bodyId: string, d: TrzbaData, m: TrzbaMessage): string {
  const hl = [
    `dat_odesl="${eetDate(m.datOdesl)}"`,
    `overeni="${m.overeni ? "true" : "false"}"`,
    `prvni_zaslani="${m.prvniZaslani ? "true" : "false"}"`,
    `uuid_zpravy="${esc(m.uuid)}"`,
  ].join(" ");
  // Atributy Data abecedně (bez jmenného prostoru → řazení podle jména).
  const data = [
    `celk_trzba="${kcFromHal(d.celkTrzbaHal)}"`,
    `dat_trzby="${eetDate(d.datTrzby)}"`,
    `eic_popl="${esc(d.eicPopl)}"`,
    `id_jednotky="${esc(d.idJednotky)}"`,
    `id_pokl="${esc(d.idPokl)}"`,
    `porad_cis="${esc(d.poradCis)}"`,
  ].join(" ");
  return (
    `<soapenv:Body xmlns:soapenv="${NS.soapenv}" xmlns:v4="${NS.v4}" xmlns:wsu="${NS.wsu}" wsu:Id="${bodyId}">` +
    `<v4:Trzba><v4:Hlavicka ${hl}></v4:Hlavicka><v4:Data ${data}></v4:Data></v4:Trzba></soapenv:Body>`
  );
}

/** ds:SignedInfo v kanonickém tvaru (exc-c14n, InclusiveNamespaces „soapenv v4“). */
export function canonicalSignedInfo(bodyId: string, digestB64: string): string {
  return (
    `<ds:SignedInfo xmlns:ds="${NS.ds}" xmlns:soapenv="${NS.soapenv}" xmlns:v4="${NS.v4}">` +
    `<ds:CanonicalizationMethod Algorithm="${NS.ec}"><ec:InclusiveNamespaces xmlns:ec="${NS.ec}" PrefixList="soapenv v4"></ec:InclusiveNamespaces></ds:CanonicalizationMethod>` +
    `<ds:SignatureMethod Algorithm="http://www.w3.org/2001/04/xmldsig-more#rsa-sha256"></ds:SignatureMethod>` +
    `<ds:Reference URI="#${bodyId}"><ds:Transforms><ds:Transform Algorithm="${NS.ec}"><ec:InclusiveNamespaces xmlns:ec="${NS.ec}" PrefixList="v4"></ec:InclusiveNamespaces></ds:Transform></ds:Transforms>` +
    `<ds:DigestMethod Algorithm="http://www.w3.org/2001/04/xmlenc#sha256"></ds:DigestMethod><ds:DigestValue>${digestB64}</ds:DigestValue></ds:Reference></ds:SignedInfo>`
  );
}

const pemBody = (pem: string) => pem.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");

/** Celá podepsaná SOAP zpráva připravená k odeslání. */
export function buildSignedTrzba(d: TrzbaData, m: TrzbaMessage, keys: { certPem: string; keyPem: string }): string {
  validateTrzba(d);
  const id = m.ids ?? (() => {
    const s = randomUUID().replace(/-/g, "").toUpperCase();
    return { body: `id-${s}`, token: `X509-${s}`, sig: `SIG-${s}`, ki: `KI-${s}`, str: `STR-${s}` };
  })();
  const body = canonicalBody(id.body, d, m);
  const digest = createHash("sha256").update(body, "utf8").digest("base64");
  const signedInfo = canonicalSignedInfo(id.body, digest);
  const signature = createSign("RSA-SHA256").update(signedInfo, "utf8").sign(keys.keyPem, "base64");
  // V obálce mohou být elementy SignedInfo a Body zapsané stejně jako kanonicky –
  // namespace deklarace navíc v nich nevadí (kanonizace je při ověření vyřeší stejně).
  const signedInfoInDoc = signedInfo.replace(` xmlns:ds="${NS.ds}" xmlns:soapenv="${NS.soapenv}" xmlns:v4="${NS.v4}"`, "");
  const bodyInDoc = body.replace(` xmlns:soapenv="${NS.soapenv}" xmlns:v4="${NS.v4}"`, "");
  return (
    `<soapenv:Envelope xmlns:soapenv="${NS.soapenv}" xmlns:v4="${NS.v4}"><soapenv:Header>` +
    `<wsse:Security xmlns:wsse="${NS.wsse}" xmlns:wsu="${NS.wsu}">` +
    `<wsse:BinarySecurityToken EncodingType="${B64}" ValueType="${X509}" wsu:Id="${id.token}">${pemBody(keys.certPem)}</wsse:BinarySecurityToken>` +
    `<ds:Signature xmlns:ds="${NS.ds}" Id="${id.sig}">${signedInfoInDoc}<ds:SignatureValue>${signature}</ds:SignatureValue>` +
    `<ds:KeyInfo Id="${id.ki}"><wsse:SecurityTokenReference wsu:Id="${id.str}"><wsse:Reference URI="#${id.token}" ValueType="${X509}"></wsse:Reference></wsse:SecurityTokenReference></ds:KeyInfo>` +
    `</ds:Signature></wsse:Security></soapenv:Header>${bodyInDoc}</soapenv:Envelope>`
  );
}

export type EetResult =
  | { ok: true; pok: string; datPrij: string | null; warnings: { kod: string; text: string }[]; playground: boolean }
  | { ok: false; kod: string; text: string; temporary: boolean };

function attr(xml: string, el: string, name: string): string | null {
  const m = xml.match(new RegExp(`<(?:\\w+:)?${el}\\b[^>]*\\s${name}="([^"]*)"`));
  return m ? m[1] : null;
}

/** Rozbor odpovědi (Potvrzeni s POK / Chyba s kódem). Podpis odpovědi zatím neověřujeme. */
export function parseEetResponse(xml: string): EetResult {
  const pok = attr(xml, "Potvrzeni", "pok") ?? xml.match(/<(?:\w+:)?pok>([^<]+)</)?.[1] ?? null;
  if (pok) {
    const warnings = [...xml.matchAll(/<(?:\w+:)?Varovani\b[^>]*kod_varov="([^"]*)"[^>]*>([^<]*)</g)].map((m) => ({ kod: m[1], text: m[2].trim() }));
    return { ok: true, pok, datPrij: attr(xml, "Hlavicka", "dat_prij"), warnings, playground: /-ff$/i.test(pok) };
  }
  const kod = attr(xml, "Chyba", "kod") ?? xml.match(/<faultcode>([^<]+)</)?.[1] ?? "?";
  const text = (xml.match(/<(?:\w+:)?Chyba\b[^>]*>([^<]*)</)?.[1] ?? xml.match(/<faultstring>([^<]+)</)?.[1] ?? "Neznámá odpověď EET").trim();
  return { ok: false, kod, text, temporary: kod === "-1" };
}

/** Odeslání jedné zprávy (timeout 10 s). Chyba sítě = dočasná, zkusí se znovu. */
export async function sendTrzba(xml: string, env: keyof typeof EET_URL): Promise<EetResult & { raw?: string }> {
  try {
    const res = await fetch(EET_URL[env], {
      method: "POST",
      headers: { "Content-Type": "text/xml; charset=utf-8", SOAPAction: '"http://fs.gov.cz/eet/OdeslaniTrzby"' },
      body: xml,
      signal: AbortSignal.timeout(10_000),
    });
    const raw = await res.text();
    return { ...parseEetResponse(raw), raw };
  } catch (e) {
    return { ok: false, kod: "sit", text: e instanceof Error ? e.message : "Spojení s EET selhalo.", temporary: true };
  }
}

export const newUuid = () => randomUUID();
