// Text pípnutí o nové objednávce k výrobě (Lucie 6. 12. 2026) – čistá funkce kvůli testům.
export type OrderPushInput = {
  orderNumber: number | null;
  customer: string;
  items: { name: string; quantity: number }[];
  deadline: Date | null;
  payLater: boolean;
};

export function orderPushText(o: OrderPushInput): { title: string; body: string } {
  const num = o.orderNumber ? ` č. ${o.orderNumber}` : "";
  const items = o.items.map((i) => `${i.quantity}× ${i.name}`);
  const shown = items.slice(0, 3).join(", ") + (items.length > 3 ? ` a další (${items.length - 3})` : "");
  const dl = o.deadline
    ? new Intl.DateTimeFormat("cs-CZ", { day: "numeric", month: "numeric", timeZone: "Europe/Prague" }).format(o.deadline)
    : null;
  const parts = [o.customer, shown || "bez položek"];
  if (dl) parts.push(`vyrobit a odeslat do ${dl}`);
  if (o.payLater) parts.push("platí při předání");
  return { title: `🧾 Nová objednávka k výrobě${num}`, body: parts.join(" · ") };
}
