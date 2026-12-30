/* PadelDS v6.4.4 — descans: mans sense tremolar i plàtan llegible.
 * Albert forçant el descans: «Les mans tremolen com si tinguessin
 * parkinson i el plàtan... tot un desastre».
 * Causa: el curl dels dits assegut s'aplicava després del mixer cada
 * fotograma però els ossos dels dits NO eren a _basePose, així que la
 * rotació s'acumulava fotograma a fotograma. */
import fs from 'node:fs';
const s = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let ok = 0;
function t(name, cond) {
  if (!cond) { console.error('FALLO ' + name); process.exit(1); }
  ok++; console.log('  OK   ' + name);
}
t('versió 6.4.4 a la UI', s.includes('<title>PadelDS v6.4.4'));
t('dits inclosos a _basePose (restaurats cada fotograma)',
  /\(p\.fingerBones \|\| \[\]\)\.forEach\(function \(fb\) \{\s*\n\s*if \(fb\.bone && seenBone\.indexOf\(fb\.bone\) < 0\)/.test(s));
t('curl graduat per articulació, ambdues mans',
  s.includes('fb.joint === 1 ? 0.8 : fb.joint === 2 ? 0.95 : 0.65') &&
  s.includes('-curl * (grip ? 1 : 0.38) * sitAmt'));
t('vida/respiració esmorteïda assegut',
  s.includes('settle *= 1 - 0.85 * (p.breakSit || 0);'));
t('clip Idle alentit assegut',
  s.includes("p.actions.idle.timeScale = 0.9 * (1 - 0.85 *"));
t('mà a la boca de front en beure/menjar',
  s.includes('targetPose.lFwd = (0.58 - drink * 0.2)') &&
  s.includes('targetPose.lElbow = (0.62 + drink * 1.7)'));
t('plàtan llegible ~25 cm agafat per la pell',
  s.includes('holder.scale.setScalar(i%2===0?0.88:0.72)'));
t('plàtan amb roll perquè la corba miri a pista',
  s.includes('_q2.setFromAxisAngle(_dirV.set(1, 0, 0), 0.85);'));
t('objecte orgullós del palmell, no enterrat al canell',
  s.includes('item.position.x += fx * 0.035;'));
t('primer pla ancorat al seient, no a l\'objecte que tremola',
  s.includes('var tx = pl.x + 0.3, ty = 1.02, tz = pl.z;'));
t('peus asseguts arriben a terra',
  s.includes('(p.breakSit || 0) * 0.49') &&
  s.includes('rotAxis(p, B.RightLeg, 1, 0, 0, 1.02 * sitAmt);'));
t('vector de grip separat: no corromp la direcció de la punta del plàtan',
  s.includes('_gripV = new THREE.Vector3()') &&
  !s.includes('? _tipV.set(0,-0.02,0)'));
console.log(`descans_mans_prueba: ${ok} assertions OK`);
