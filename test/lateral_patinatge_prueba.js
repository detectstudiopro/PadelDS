/* Lateral shuffle must use short planted steps, not run stride. */
import fs from 'node:fs';
const s=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
let ok=0;const t=(n,c)=>{if(!c)throw new Error(n);ok++;console.log('ok',n)};
t('strafe engages on diagonal',s.includes('smooth01(0.35, 0.65, latFrac)'));
t('lateral stride 1.05m',s.includes('var stride = runStride + (1.05 - runStride) * strafeAmt'));
t('phase locked to stride',s.includes('p.gaitPhase += dt * aSpeed / stride'));
console.log(ok+' assertions OK');
