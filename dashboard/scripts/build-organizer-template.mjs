// Vygeneruje lib/organizer/template.ts z Mise HTML (artefakt) + shim. Spouští se ručně při změně vzhledu Mise.
import { readFileSync, writeFileSync } from "node:fs";
const [src] = process.argv.slice(2);
let html = readFileSync(src, "utf8");
const shim = readFileSync(new URL("../lib/organizer/shim.js", import.meta.url), "utf8");
html = html.replace("<script>", `<script>${shim}</script>\n<script>`);
html = html.replace("<title>Jarinovy mise dne</title>", "<title>Organizér – Begina</title>");
html = html.replace("Mise se zobrazí po přihlášení do Claude.", "Mise se zobrazí po přihlášení do MojeBegina.");
writeFileSync(new URL("../lib/organizer/template.ts", import.meta.url),
  `// VYGENEROVÁNO scripts/build-organizer-template.mjs — needitovat ručně.\nexport const ORGANIZER_HTML = ${JSON.stringify(html)};\n`);
console.log("template.ts", html.length);
