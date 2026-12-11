// Podpis e-mailů (Lucie 10. 12. 2026): víc vzduchu – ~2 prázdné řádky nad
// „S přátelským pozdravem“, jméno tučně, kontakty menší a šedé.
// Jméno a telefon dává volající (Jaroslav / Lucie / tým Begina).

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Podpis jako bloky <p> (pro e-maily psané odstavci). */
export function signatureHtml(name: string, contacts: readonly string[], closing = "S přátelským pozdravem"): string {
  return (
    `<p style="margin:42px 0 0"><em>${esc(closing)}</em></p>` +
    `<p style="margin:10px 0 0"><strong>${esc(name)}</strong></p>` +
    (contacts.length ? `<p style="margin:6px 0 0;font-size:13px;line-height:1.6;color:#666666">${contacts.map(esc).join("<br>")}</p>` : "")
  );
}

/** Totéž jako řádek tabulky (pro e-maily skládané z <tr><td>). */
export function signatureRow(name: string, contacts: readonly string[]): string {
  return `<tr><td style="padding:26px 0 18px;">${signatureHtml(name, contacts)}</td></tr>`;
}
