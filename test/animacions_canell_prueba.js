/* PadelDS v6.4.2 — port de paràmetres aprovats del harness
 * padelds-animacions-joc/joc.html (taula SHOTS) al sistema
 * SWING_POSES/posePlayer de producció. NO és retarget Cosindra.
 * Canell SEMPRE: retard -> fuetada a l'impacte -> acompanyament,
 * un sol cop per swing. */
import fs from 'node:fs';
const s = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let ok = 0;
const t = (n, c) => { if (!c) throw new Error('FAIL ' + n); ok++; console.log('ok', n); };

// Extreu i executa el bloc real de poses (POSE0..samplePose)
const a = s.indexOf('var POSE0');
const b = s.indexOf('function springPose');
t('bloc de poses trobat', a > 0 && b > a);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const { SWING_POSES, SHOT_WRIST, SWING_DUR, READY, samplePose } =
  new Function('clamp', s.slice(a, b) +
    ';return {SWING_POSES,SHOT_WRIST,SWING_DUR,READY,samplePose};')(clamp);

t('versió 6.4.2 a la UI', s.includes('<title>PadelDS v6.4.2'));
t('READY amb canell en retard', READY.rWrist < -0.1);
t('xiquita existeix amb durada pròpia', !!SWING_POSES.xiquita && SWING_DUR.xiquita > 0.5);
t('xiquita connectada al contacte curt/baix', s.includes("? 'xiquita'"));
t('split-step cicle 1.15s', s.includes('Math.sin(tNow * 5.46'));
t('sostre de cadència Run/Strafe', s.includes('1.9 + 0.2 * strafeAmt'));
t('canell esquerrans en swing', s.includes('tp.lWrist = tp.rWrist'));

for (const [kind, w] of Object.entries(SHOT_WRIST)) {
  const keys = SWING_POSES[kind];
  t(kind + ' té pose', !!keys);
  const wrist = keys.map(k => k[1] === READY ? READY.rWrist : k[1].rWrist);
  const [iLag, iImp, iFol] = [w[4], w[5], w[6]];
  t(kind + ' retard < espera', wrist[iLag] < wrist[0] - 0.05);
  t(kind + ' fuetada: impacte > retard', wrist[iImp] > wrist[iLag] + 0.1);
  t(kind + ' acompanyament > impacte', wrist[iFol] > wrist[iImp] + 0.03);
  // un sol mínim (un sol cop): el mínim global és la clau de retard
  const minI = wrist.indexOf(Math.min(...wrist));
  t(kind + ' un sol cop (mínim únic al retard)', minI === iLag);
  // mostrejat fi: el canell puja monòton de retard a acompanyament
  let prev = -Infinity, mono = true;
  const tLag = keys[iLag][0], tFol = keys[iFol][0];
  for (let i = 0; i <= 20; i++) {
    const v = samplePose(keys, tLag + (tFol - tLag) * i / 20).rWrist;
    if (v < prev - 0.02) mono = false;
    prev = v;
  }
  t(kind + ' fuetada monòtona retard->acompanyament', mono);
}
// valors clau del harness (graus, escala 0.65 a producció)
const deg = r => r / 0.65 * 180 / Math.PI;
t('víbora retard -42° un sol cop', Math.abs(deg(SWING_POSES.vibora[2][1].rWrist) + 42) < 1);
t('bandeja acompanyament +50°', Math.abs(deg(SWING_POSES.bandeja[4][1].rWrist) - 50) < 1);
t('volea canell acceptable -36°->+28°',
  Math.abs(deg(SWING_POSES.volley[1][1].rWrist) + 36) < 1 &&
  Math.abs(deg(SWING_POSES.volley[3][1].rWrist) - 28) < 1);
t('dormilona toc suau (acompanyament curt)',
  SWING_POSES.dormilona[3][1].rWrist < SWING_POSES.volley[3][1].rWrist);
console.log('animacions_canell: ' + ok + ' assertions OK');
