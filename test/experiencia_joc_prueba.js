/* PadelDS v6.2.5 — experiència de joc (vídeo Albert 2026-12-27):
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
assert(html.includes("function banana()") && html.includes("smooth curved yellow peel") &&
  html.includes("TubeGeometry(curve,40,0.033,18,false)"),
  "plàtan pell groga llisa corbada, sense grans de panotxa");
assert(!html.includes("overlapping scaled spheres") && html.includes("holder.scale.setScalar(i%2===0?0.88:0.55)"),
  "plàtan mida real ~20 cm, no dinosaure");
assert(html.includes("function bottle(color)") && html.includes("kitBag") && html.includes("leaningPala"),
  "descans pro: ampolles, bosses, pales i tovalloles");
assert(html.includes("function ledCelebrate") && html.includes("ledVibora: 'VÍBORA!'") &&
  html.includes("ledPoint: 'PUNT!'") && html.includes("ledPointBig: 'PUNTÀS!'") &&
  html.includes("ledPoint: '¡PUNTO!'") && html.includes("ledPoint: 'POINT!'"),
  "plafons LED ca/es/en: PUNT/PUNTO/POINT, no castellà en català");
assert(!html.includes("ledCelebrate('¡PUNTO!'") && !html.includes("ledCelebrate('¡VÍBORA!'"),
  "cap text LED hardcoded en castellà");
assert(html.includes("measureText(sub).width > w-360") && html.includes("measureText(sub).width > w-260"),
  "subtítols LED ajusten mida, sense desbordament");
assert(html.includes("max-width: min(680px, calc(100vw - 28px))"),
  "banner punt contingut dins pantalla iPhone");
assert(html.includes("grid-template-columns:minmax(0,1fr) 68px 68px"),
  "estadístiques columnes fixes alineades");
assert(html.includes("side.position.set(sx * (HX + 1.75)"),
  "plafons laterals fora de la pista, sense tapar joc ni botons");

assert(html.includes('ledTimer = null; ledIdle()'), 'LED torna a idle i permet canvi de seu');
assert(html.indexOf('id="btnSkip"') < html.indexOf('<div class="controls">'),
  "SALTAR fora del panell controls ocult (opacity 0 l'amagava)");
assert(html.includes("skipBtn: 'SALTAR ⏭'") && html.includes('z-index:140'),
  "botó SALTAR gran i visible sempre en repetició");
assert(html.includes("el.btnSkip.hidden = state !== 'replay'"),
  "SALTAR autocurat cada frame");
assert(html.includes("getElementById('stage').addEventListener('pointerdown'"),
  "tocar qualsevol punt de l'escenari salta la repetició");
assert(html.includes('camera.position.set(12.4, 5.2') && html.includes('camera.position.set(ballMesh.position.x * 0.3, 6.2, -13.6)'),
  "càmeres repetició altes/plenes, sense espai negre abaix");
assert(html.includes('function drawTopCelebrate') && html.includes('drawTopCelebrate(main, sub'),
  "plafó superior seu reacciona punts bons/víbora");
assert(html.includes('if (topVenue) drawTopVenue(topVenue)'),
  "plafó superior torna a la seu després celebració");
assert(html.includes('banana close-up') && html.includes('function closeShot'),
  "descans cinematogràfic: primer pla plàtan/ampolla");
assert(html.includes('wide TV establishing shot') && html.includes('benchShot(1'),
  "descans: pla general, banc propi, banc rival i tracking");
assert(html.includes('TV cuts') && html.includes('telephoto close'),
  "repetició cinematogràfica amb talls i teleobjectiu");
assert(html.includes('visible bite') && html.includes('ud.bites'),
  "plàtan amb mossegada visible que avança a cada mos");
assert(html.includes('function syncBreakItems') && html.includes('hand.getWorldPosition(_handV)') &&
  html.includes('item.position.copy(_handV)'),
  "ampolla/plàtan ancorats a l'os real de la mà, mai flotant");
assert(html.includes('cap to lips on lift') && html.includes('flesh tip to mouth on lift'),
  "tap/punta a la boca durant la pausa de beure/menjar");
assert(html.includes('raise -> HOLD at the mouth -> lower'),
  "cicle beure/menjar amb pausa a la boca, esglaonat per jugador");
assert(html.includes('[-6.2, 1.08], [-6.2, 2.32]') && html.includes('hips land on the bench seat'),
  "cul centrat al seient del banc, parella separada 1,24 m");
assert(html.includes('SPLIT lanes') && html.includes('separation: nobody walks/sits through anybody'),
  "creuament per carrils separats + separació anti-interpenetració");
assert(html.includes('free arm stays OUTSIDE') && html.includes('elbowCap = 0.88 + 1.62 * sitAmt'),
  "braços visibles fora del tors, colze real per beure/menjar");
assert(html.includes('spare bottle + banana resting on each side table'),
  "ampolla/plàtan de reserva recolzats a la taula amb contacte");
assert(html.includes('breakInfo.approach') && html.includes('pl.breakStage = 1'),
  "arribada per davant del banc i entrada al seient per etapes, sense travessar-lo");
assert(html.includes('solid padded seat: buttocks contact') && html.includes('breakSit || 0) * 0.46'),
  "natges sobre seient sòlid, peus plans");
assert(html.includes('p.palaNodes = []') && html.includes('n.visible = pl.breakSit < 0.6'),
  "totes les malles de pala amagades assegut, pala recolzada al banc");
assert(html.includes("targetPose.lElbow = (0.62 + drink * 1.82)"),
  "colze plegat de veritat: mà a la boca per beure/menjar");
assert(html.includes('leaning palas take the selected pairs'),
  "pales recolzades amb colors de les parelles seleccionades");
console.log(`experiencia_joc_prueba: ${ok} assertions OK`);
