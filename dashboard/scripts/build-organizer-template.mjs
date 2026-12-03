// Vygeneruje lib/organizer/template.ts z Mise HTML (artefakt) + shim. Spouští se ručně při změně vzhledu Mise.
import { readFileSync, writeFileSync } from "node:fs";
const [src] = process.argv.slice(2);
let html = readFileSync(src, "utf8");
const shim = readFileSync(new URL("../lib/organizer/shim.js", import.meta.url), "utf8");
html = html.replace("<script>", `<script>${shim}</script>\n<script>`);
html = html.replace("<title>Jarinovy mise dne</title>", "<title>Organizér – Begina</title>");
html = html.replace("Mise se zobrazí po přihlášení do Claude.", "Mise se zobrazí po přihlášení do MojeBegina.");
// Ikona na ploše iPhonu (Lucie 2. 12. 2026: místo loga se ukazovalo šedé „O“).
html = html.replace("</title>", `</title>
<link rel="apple-touch-icon" href="/apple-icon.png">
<link rel="icon" href="/icon.png">
<meta name="apple-mobile-web-app-title" content="Mise">
<meta name="theme-color" content="#fff8f2">`);
// Přepínač nástěnek Jarin / Lucie (Lucie 2. 12.: „jak se překlepnu do svého“).
html = html.replace('<div class="wrap">', `<div class="wrap">
<nav id="boardsw" style="display:flex;gap:8px;margin:0 0 6px"><a data-b="jarin" href="?pro=jarin" style="flex:1;text-align:center;min-height:44px;line-height:44px;border-radius:14px;border:2px solid var(--line);background:var(--card);color:var(--ink);font:800 17px 'Baloo 2',sans-serif;text-decoration:none">Mise Jarin</a><a data-b="lucie" href="?pro=lucie" style="flex:1;text-align:center;min-height:44px;line-height:44px;border-radius:14px;border:2px solid var(--line);background:var(--card);color:var(--ink);font:800 17px 'Baloo 2',sans-serif;text-decoration:none">Mise Lucie</a></nav><nav id="quicklinks" style="display:flex;gap:8px;margin:0 0 6px"><a href="https://moje.begina.cz/rizeni-firmy" style="flex:1;text-align:center;min-height:44px;line-height:44px;border-radius:14px;border:2px solid var(--line);background:var(--card);color:var(--ink);font:800 17px 'Baloo 2',sans-serif;text-decoration:none">🏢 Řízení firmy</a><a href="https://claude.ai/recents" style="flex:1;text-align:center;min-height:44px;line-height:44px;border-radius:14px;border:2px solid var(--line);background:var(--card);color:var(--ink);font:800 17px 'Baloo 2',sans-serif;text-decoration:none">🤖 Asistent</a></nav><a id="harvey" href="https://claude.ai/recents" aria-label="Harvey – Jarinův asistent" style="position:fixed;right:18px;bottom:22px;z-index:50;width:78px;height:78px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:#c8102e;color:#fff;font:800 17px 'Baloo 2',sans-serif;text-decoration:none;box-shadow:0 6px 18px rgba(0,0,0,.45);border:3px solid #fff">Harvey</a>
<script>(function(){var b=new URLSearchParams(location.search).get("pro")||"";document.querySelectorAll("#boardsw a").forEach(function(a){if(a.dataset.b===b){a.style.borderColor="#22d3ee";a.style.boxShadow="0 0 0 2px rgba(34,211,238,.25)"}})})();</script>`);
writeFileSync(new URL("../lib/organizer/template.ts", import.meta.url),
  `// VYGENEROVÁNO scripts/build-organizer-template.mjs — needitovat ručně.\nexport const ORGANIZER_HTML = ${JSON.stringify(html)};\n`);
console.log("template.ts", html.length);
