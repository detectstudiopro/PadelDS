// v6.4.8: doble falta = punto para el otro equipo y saque desde el otro
// lado (paridad de puntos); tocar la red y entrar es «net», no «let».
import fs from 'node:fs';
const s = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let ok = 0, ko = 0;
const t = (name, cond) => { cond ? ok++ : (ko++, console.log('KO', name)); };
// segunda falta: punto al equipo contrario al servidor
t('doble falta punto rival', /endPoint\(serveInfo\.server === 'you' \? 'rival' : 'you', 'Doble falta'\)/.test(s));
// primera falta: segundo servicio, sin punto
t('primera falta segundo servei', /ball\.serveNum = 2; ball\.live = false;/.test(s));
// lado de saque por paridad: tras el punto (también doble falta) cambia de lado
t('cantó per paritat', /var even = totalPts\(\) % 2 === 0;/.test(s) && /spotX = rightSign \* \(even \? 2\.3 : -2\.3\)/.test(s));
// net, no let, en banner/árbitro/ayuda/comentarios ca-es-en
t('banner Net', s.includes("showBanner('Net', t('netSub'), 1300)"));
t('àrbitre net', s.includes("judgeCall('net')") && !s.includes("judgeCall('let')"));
t('ajuda ca net', s.includes('és «net» i es repeteix'));
t('ayuda es net', s.includes('es «net» y se repite'));
t('help en net', s.includes('it is a net and the serve is replayed'));
t('comentaris Net', s.includes("'Net. Toca la xarxa") && s.includes("'Net. Toca la red") && s.includes("'Net. It clips the net"));
t('sense Let de xarxa', !/showBanner\('Let'/.test(s) && !s.includes('«let» i es repeteix'));
console.log(`doble_falta_net: ${ok} ok, ${ko} ko`);
process.exit(ko ? 1 : 0);
