/* PadelDS v6.2.1 — regressió: botons d'acció després de repetició+descans.
 * Bug (Albert, iPhone, 2026-12-27): a partir del tercer joc els botons
 * SERVEIX/COLPEJA desapareixien i no era jugable. Causa: endReplay()
 * entrava al descans sense treure body.replaying, i a mòbil
 * body.replaying .actions{display:none} els amagava la resta del partit.
 * Reproduït jugant punts fins al quart joc (display:none permanent).
 */
import { readFileSync } from "node:fs";
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
let ok = 0;
function assert(cond, msg) { if (!cond) { console.error("FAIL:", msg); process.exit(1); } ok++; }

// endReplay neteja la classe ABANS de startBreak
const endReplay = html.slice(html.indexOf("function endReplay()"));
const breakBranch = endReplay.slice(0, endReplay.indexOf("startBreak(pb2)"));
assert(breakBranch.includes("classList.remove('replaying')"),
  "endReplay ha de treure body.replaying abans del descans");
assert(breakBranch.includes("el.btnSkip.hidden = true"),
  "endReplay ha d'amagar el botó d'ometre repetició abans del descans");

// syncMatchChrome s'autocura cada frame
assert(html.includes("classList.toggle('replaying', state === 'replay')"),
  "syncMatchChrome ha de sincronitzar body.replaying amb l'estat");

// endBreak també la treu (cinturó i tirants)
const endBreak = html.slice(html.indexOf("function endBreak()"));
assert(endBreak.slice(0, 600).includes("classList.remove('replaying')"),
  "endBreak ha de treure body.replaying");

console.log(`botons_descans_prueba: ${ok} assertions OK`);
