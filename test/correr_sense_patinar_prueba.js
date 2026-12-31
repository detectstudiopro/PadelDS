/* v6.4.7 — Albert: «Els jugadors patinen no corren».
 * Measured by FK over the Ara GLBs (Tapia/Coello/Galán): in the Run
 * clip the support foot travels back 0.41-0.48 m during ~19% of the
 * cycle, so it plants only if the body covers ~2.32 m per cycle.
 * The old stride (1.35->3.05 m by speed, cadence capped at
 * 1.9 cycles/s, phase locked to the smoothed animSpeed) planted
 * only near 2.9 m/s and skated ~3 m/s at sprint speed.
 * This test pins the calibrated formula and its ground-speed math. */
import fs from 'node:fs';
const s = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let ok = 0;
const t = (n, c) => { if (!c) throw new Error(n); ok++; console.log('ok', n); };

t('run weight reaches 1 by 0.95 m/s (idle no longer dilutes swing)',
  s.includes('smooth01(0.22, 0.95, aSpeed)'));
t('strafe fades out 1.7-3.1 m/s (slow shuffle clip cannot plant faster)',
  s.includes('(1 - smooth01(1.7, 3.1, aSpeed))'));
t('run stride = measured clip cycle 2.32 m', s.includes('var runStride = 2.32 * hK'));
t('strafe stride 0.62 m compromise', s.includes('(0.62 * hK - runStride) * strafeAmt'));
t('phase locked to REAL speed, not smoothed animSpeed',
  s.includes('p.gaitPhase += dt * speed / stride * cadenceK'));
t('cadence cap 2.6 cycles/s', s.includes('(2.6 - 0.3 * strafeAmt) * stride'));
t('no faceVel phase addition (skated through turns)',
  !s.includes('Math.abs(p.faceVel) * dt * 0.13'));
t('lite players phase locked to distance',
  s.includes('p.runPh += dt * (p.speedNow || 0) / 1.74'));

// Ground-speed math: foot backward speed vs body speed.
const CLIP_CYCLE = 2.32; // m of body travel per Run cycle for planting
function skate(speed, stride, cap) {
  const cadence = Math.min(speed / stride, cap);
  return Math.abs(CLIP_CYCLE * cadence - speed); // m/s of foot glide
}
for (const v of [1, 2, 3, 4, 5, 6])
  t(`run plants at ${v} m/s (glide < 0.05 m/s)`, skate(v, 2.32, 2.6) < 0.05);
t('sprint 7.4 m/s glide < 1.5 m/s (was ~3.0)', skate(7.4, 2.32, 2.6) < 1.5);
t('old formula skated > 2.5 m/s at sprint (regression witness)',
  Math.abs(CLIP_CYCLE * Math.min(7.4 / 3.05, 1.9) - 7.4) > 2.5);
t('old formula churned at 1.5 m/s (glide > 0.8 m/s)',
  Math.abs(CLIP_CYCLE * (1.5 / 1.35) - 1.5) > 0.8);

console.log(ok + ' assertions OK');
