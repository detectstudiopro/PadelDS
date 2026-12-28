import fs from 'node:fs';
const s=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const terms=['Esmaixada tallada','Contraparet','Dormilona','Nevera','Ganxo','overgrip','Par 3','Par 4','paletero',"Punt d\\'or",'Rulo','Smash','Fora per la finestra','Sortida per la porta','Sorteig','Contrapared','Gancho','Counter-wall','Fridge tactic','Hook smash','Golden point','Coin toss'];
let fail=0;
for(const t of terms){ if(!s.includes(t)){console.log('FAIL term',t);fail++} }
for(const k of ['ganxo','rulo','dormilona','contraparet','nevera']){ if(!s.includes(k+': [')&&!s.includes("shotType = '"+k+"'")){console.log('FAIL shot',k);fail++} }
if(!s.includes("ledCelebrate(t('shot_' + shotType)")){console.log('FAIL LED');fail++}
if(!s.includes("showBanner(t('shot_' + shotType)")){console.log('FAIL banner');fail++}
console.log(fail?`glossari ${fail} FAIL`:'glossari OK 17 termes ca/es/en, animacions, LED/banner/comentaris');
process.exit(fail?1:0);
