/* Lateral shuffle must use short planted steps, not run stride.
 * v6.4.7: measured Strafe support-foot travel is only ~0.30 m per
 * cycle, so the shuffle stride is 0.62 m and the clip fades out
 * above 1.7-3.1 m/s (faster lateral = turn and run, no skating). */
import fs from 'node:fs';
const s=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
let ok=0;const t=(n,c)=>{if(!c)throw new Error(n);ok++;console.log('ok',n)};
t('strafe engages on diagonal',s.includes('smooth01(0.35, 0.65, latFrac)'));
t('lateral stride 0.62m',s.includes('(0.62 * hK - runStride) * strafeAmt'));
t('strafe fades 1.7-3.1 m/s',s.includes('(1 - smooth01(1.7, 3.1, aSpeed))'));
t('phase locked to real speed / stride',s.includes('p.gaitPhase += dt * speed / stride * cadenceK'));
console.log(ok+' assertions OK');
