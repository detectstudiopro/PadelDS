/* PadelDS v6.2.3 — experiència de joc (vídeo Albert 2026-12-27):
 * botons tapats, plàtans de descans, vidre, pilota de futbol,
 * repetició impossible de saltar i plafons LED que reaccionen. */
import { readFileSync } from "node:fs";
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
let ok = 0;
function assert(c, m) { if (!c) { console.error("FAIL:", m); process.exit(1); } ok++; }

assert(html.includes("var BALL_R = 0.04"), "pilota de mida pàdel, no futbol");
assert(html.includes("bottom:calc(92px + max(env(safe-area-inset-bottom"),
  "repetició/comparteix per sobre de la fila d'acció");
assert(html.includes("bottom:calc(154px + max(env(safe-area-inset-bottom"),
  "estadístiques per sobre de botons i repetició");
assert(html.includes("body.in-match.replaying .point-actions"),
  "cap overlay sobre el botó de saltar repetició");
assert(html.includes("if (state === 'replay') { endReplay(); return; }"),
  "tocar la pantalla salta la repetició");
assert(html.includes("code === 'Space') && state === 'replay'"),
  "Espai/Enter/Esc salten la repetició");
assert(html.includes("ball.bounces >= 1 && !ball.afterGlass && lastBallPred && lastBallPred.glass"),
  "no es colpeja abans que la pilota surti del vidre");
assert(html.includes("glassNow: 'ARA! Colpeja'"), "feedback ARA després del vidre");
assert(html.includes("you.faceT = Math.atan2(lastBallPred.glass.x - you.x"),
  "el jugador es gira cap al vidre");
assert(html.includes("function banana()") && html.includes("peel strips folded back"),
  "plàtan detallat amb pell oberta, no un tub");
assert(html.includes("function bottle(color)") && html.includes("kitBag") && html.includes("leaningPala"),
  "descans pro: ampolles, bosses, pales i tovalloles");
assert(html.includes("function ledCelebrate") && html.includes("¡VÍBORA!") &&
  html.includes("¡SMASH!") && html.includes("¡PUNTAZO!"),
  "plafons LED reaccionen a víbora/smash/puntàs");
assert(html.includes("side.position.set(sx * (HX + 1.75)"),
  "plafons laterals fora de la pista, sense tapar joc ni botons");

assert(html.includes('ledTimer = null; ledIdle()'), 'LED torna a idle i permet canvi de seu');
console.log(`experiencia_joc_prueba: ${ok} assertions OK`);
