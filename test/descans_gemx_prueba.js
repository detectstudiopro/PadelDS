/* PadelDS v6.4.5 — descans aprovat per Albert («No és perfecte
 * però ho donem x bo xq de lluny a vista de dron no es veu gaire»):
 * arriben caminant diferent sense lliscar, s'asseuen SOBRE el banc,
 * ampolla Ø5,9 cm amb la mà per fora (pinça), plàtan a la boca,
 * càmera tipus dron que s'acosta i s'enlaira. Port de paràmetres de
 * la prèvia GEM-X aprovada, no retarget complet. */
import fs from 'node:fs';
const s = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let ok = 0;
function t(name, cond) {
  if (!cond) { console.error('FALLO ' + name); process.exit(1); }
  ok++; console.log('  OK   ' + name);
}
t('versió 6.4.6 a la UI', s.includes('<title>PadelDS v6.4.6'));
t('ampolla Ø~5,9 cm (escala x/z 0,60, y 0,92)',
  s.includes('holder.scale.set(0.60,0.92,0.60)'));
t('plàtan intacte 0,72', s.includes('holder.scale.setScalar(0.72)'));
t('ampolla 4 cm darrere el puny, mà sencera davant',
  s.includes('item.position.x -= fx * 0.04; item.position.z -= fz * 0.04;'));
t('pinça ampolla: curl dits 75%, polze ple',
  s.includes("if (grip && p.breakItemKind === 'bottle' && !fb.thumb) curl *= 0.75;"));
t('boca ampolla .12/.08 i plàtan .11/.15',
  s.includes("var mfwd = pl.breakItemKind === 'bottle' ? 0.12 : 0.11, mdown = pl.breakItemKind === 'bottle' ? 0.08 : 0.15;"));
t('caminar diferent: stride/ritme/fase per jugador',
  s.includes('pl.breakStrideK = [0.86, 1.10, 0.94, 1.16][i];') &&
  s.includes('pl.breakPaceK = [0.92, 1.08, 0.97, 1.12][i];') &&
  s.includes('pl.gaitPhase = [0.12, 0.63, 0.38, 0.81][i];') &&
  s.includes('stride *= p.breakStrideK;'));
t('asseure escalonat per jugador',
  s.includes('pl.breakSitRate = [2.4, 1.9, 2.1, 1.7][i];'));
t('cul SOBRE el banc (caiguda 0,46)',
  s.includes('(p.breakSit || 0) * 0.46'));
t('càmera dron: baixa orbitant, push-in i s\'enlaira',
  s.includes('pos: [-0.6 - wk * 1.6, 5.2 - wk * 2.2, 10.8 - wk * 3.0]') &&
  s.includes('benchShot(0, 1.12 - 0.24 * segK)') &&
  s.includes('+ ck * 1.6'));
console.log(`descans_gemx_prueba: ${ok} assertions OK`);
