// Zapamatované údaje v pokladně (29. 11. 2026, Lucie – stálé kavárny nemají
// pokaždé vyplňovat 10 políček). Ukládá se jen v prohlížeči zákazníka
// (localStorage), jen kontakt a adresy — nikdy platba, souhlasy ani košík.
export const REMEMBER_KEY = "begina-eshop-udaje-v1";

export const REMEMBERED_FIELDS = [
  "name",
  "email",
  "phone",
  "companyPurchase",
  "billingCompany",
  "billingIco",
  "billingDic",
  "billingStreet",
  "billingCity",
  "billingZip",
  "billingCountry",
  "deliverySameAsBilling",
  "recipientName",
  "recipientCompany",
  "street",
  "city",
  "zip",
  "recipientPhone",
] as const;

export type RememberedField = (typeof REMEMBERED_FIELDS)[number];
export type RememberedDetails = Partial<Record<RememberedField, string | boolean>>;

const BOOLEAN_FIELDS: ReadonlySet<string> = new Set(["companyPurchase", "deliverySameAsBilling"]);

/** Vybere z hodnot formuláře jen pole k zapamatování. */
export function pickRemembered(values: Record<string, unknown>): RememberedDetails {
  const out: RememberedDetails = {};
  for (const key of REMEMBERED_FIELDS) {
    const v = values[key];
    if (BOOLEAN_FIELDS.has(key) ? typeof v === "boolean" : typeof v === "string") out[key] = v as string | boolean;
  }
  return out;
}

/** Bezpečně přečte uložený JSON — cokoli podezřelého zahodí. */
export function parseRemembered(raw: string | null): RememberedDetails | null {
  if (!raw) return null;
  try {
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== "object") return null;
    const picked = pickRemembered(data as Record<string, unknown>);
    for (const k of Object.keys(picked) as RememberedField[]) {
      const v = picked[k];
      if (typeof v === "string" && v.length > 200) delete picked[k];
    }
    return typeof picked.email === "string" && picked.email.includes("@") ? picked : null;
  } catch {
    return null;
  }
}
