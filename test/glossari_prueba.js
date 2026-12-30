import fs from 'node:fs';
const s=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const terms=['Esmaixada tallada','Contraparet','Dormilona','Nevera','Ganxo','overgrip','Par 3','Par 4','paletero',"Punt d\\'or",'Rulo','Smash','Fora per la finestra','Sortida per la porta','Sorteig','Contrapared','Gancho','Counter-wall','Fridge tactic','Hook smash','Golden point','Coin toss'];
let fail=0;
for(const t of terms){ if(!s.includes(t)){console.log('FAIL term',t);fail++} }
for(const k of ['ganxo','rulo','dormilona','contraparet','nevera']){ if(!s.includes(k+': [')&&!s.includes("shotType = '"+k+"'")){console.log('FAIL shot',k);fail++} }
// v6.4.2: every shotType/swingKind that can reach the LED has a
// shot_* label in ca, es and en (SHOT_LOB raw-key bug: lob was missing).
const shotKeys=['bandeja','vibora','pared','x3','x4','smash','contraparet','dormilona','nevera','ganxo','rulo','golden','sorteig','lob','xiquita','volley','drive','backhand','serve'];
for(const k of shotKeys){
  const n=(s.match(new RegExp("shot_"+k+": '",'g'))||[]).length;
  if(n!==3){console.log('FAIL shot_'+k+' labels ca/es/en =',n);fail++}
}
for(const t of ["shot_lob: 'Globo'","shot_lob: 'Lob'","shot_xiquita: 'Xiquita'","shot_xiquita: 'Chiquita'"]){
  if(!s.includes(t)){console.log('FAIL label',t);fail++}
}
// raw-key guard + shot text ONLY on LED, nothing on screen (v6.4.2)
if(!s.includes("shotLabel !== 'shot_' + shotType")){console.log('FAIL raw-key guard');fail++}
if(s.includes('showBanner(shotLabel')){console.log('FAIL shot banner on screen');fail++}
if(s.includes('.banner.small')){console.log('FAIL small banner CSS left');fail++}
if(!s.includes('ledCelebrate(ledMain, p.def.short, ledAccent, ledIcon, 2100)')){console.log('FAIL LED label');fail++}
if(!s.includes("netQueueEvent({ k: 'led'")){console.log('FAIL LED net event');fail++}
if(!s.includes("ev.k === 'led'")){console.log('FAIL LED net handler');fail++}
console.log(fail?`glossari ${fail} FAIL`:'glossari OK 17 termes + tots els cops ca/es/en, text de cop nomes al LED, sense claus crues');
process.exit(fail?1:0);
