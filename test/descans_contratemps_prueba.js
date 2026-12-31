/* PadelDS v6.4.7 — contraris a contratemps (Albert 2026-12-30:
 * «I la parella de l'equip contrari? I q faran aigua igual i
 * platan? A contratemps q no es vegi a l'unisono»): parella
 * pròpia ampolla/plàtan, contraris INVERTITS plàtan/ampolla, i
 * pics escalonats amb els contraris després dels propis, mai a
 * l'uníson. Port dels paràmetres de la prèvia de 2 parelles
 * (Galan plàtan / Chingotto aigua, actionDelay 1,4/2,3). */
import fs from 'node:fs';
const s = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let ok = 0;
function t(name, cond) {
  if (!cond) { console.error('FALLO ' + name); process.exit(1); }
  ok++; console.log('  OK   ' + name);
}
t('versió 6.4.7 a la UI', s.includes('<title>PadelDS v6.4.7'));
t('objectes invertits als contraris (ampolla/plàtan/plàtan/ampolla)',
  s.includes("var breakKinds=['bottle','banana','banana','bottle'];") &&
  s.includes("pl.breakItemKind = ['bottle', 'banana', 'banana', 'bottle'][i];"));
t('escala per tipus, no per paritat',
  s.includes("if(breakKinds[i]==='bottle') holder.scale.set(0.60,0.92,0.60)"));
t('boca/grip/offset per tipus, no per paritat',
  s.includes("var mfwd = pl.breakItemKind === 'bottle' ? 0.12 : 0.11") &&
  s.includes("if (pl.breakItemKind === 'bottle') { // bottle: upright") &&
  s.includes("var grip = pl.breakItemKind === 'bottle'") &&
  s.includes("if (pl.breakItemKind === 'banana' && item.userData)"));
t('cicle ancorat al temps del descans, offsets contratemps',
  s.includes('pl.breakCycleOff = [0.45, 0.35, 0.93, 0.80][i];') &&
  s.includes('var cyc = (t / 5.2 + (pl.breakCycleOff || 0)) % 1;'));
t('porta contratemps: contraris en repòs fins després dels propis',
  s.includes('if (i >= 2 && t < walkEnd + 2.4) lift = 0;'));
t('primer pla rival a l\'ampolla invertida (jugador 3)',
  s.includes('else shot = closeShot(3, 1.14 - 0.26 * segK);'));
// Timing math: normal break walkEnd=2.6, drink until 7.8.
// Peak starts must be staggered, rivals after own pair.
const offs = [0.45, 0.35, 0.93, 0.80];
const smooth = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const peakStart = offs.map((o, i) => {
  for (let ti = 260; ti <= 780; ti++) {
    const tt = ti / 100, c = (tt / 5.2 + o) % 1;
    let lift = c < 0.16 ? smooth(0, 0.16, c) : c < 0.34 ? 1 : c < 0.5 ? 1 - smooth(0.34, 0.5, c) : 0;
    if (i >= 2 && tt < 2.6 + 2.4) lift = 0;
    if (lift > 0.95) return tt;
  }
  return -1;
});
t('pics escalonats, mai a l\'uníson (' + peakStart.join('/') + ')',
  peakStart.every(v => v > 0) &&
  peakStart[1] - peakStart[0] >= 0.4 &&
  peakStart[2] - peakStart[1] >= 1.5 &&
  peakStart[3] - peakStart[2] >= 0.4);
t('contraris actuen després dels propis',
  peakStart[2] > peakStart[1] && peakStart[3] > peakStart[2]);
console.log(`descans_contratemps_prueba: ${ok} assertions OK`);
