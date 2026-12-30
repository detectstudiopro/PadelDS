import fs from 'node:fs';
const s = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let fail = 0;
const t = (name, ok) => { if (!ok) { console.log('FAIL', name); fail++; } };
// v6.4.3: chained score clips ("Avantatge per a" + pair + tail) must
// follow on without the long silence packed into the sprite slices.
t('voiceClipTrim present', s.includes('function voiceClipTrim(entry, clipId, offset, dur)'));
t('trim applied in playSpriteSlice', s.includes('var trim = voiceClipTrim(entry, clipId, offset, dur);'));
t('trimmed tail tiny', s.includes('trim.raw ? VOICE_TAIL : 0.02'));
t('chained gap 0.02', s.includes(': 0.02; // v6.4.3 chained clips follow on'));
t('advantage template ca', s.includes("'Avantatge per a {pair}."));
t('advantage template es', s.includes("'Ventaja para {pair}."));

// Behaviour: extract voiceClipTrim and run it on a synthetic slice
// with 1.2 s leading + 2 s trailing silence around 0.8 s of voice.
const m = s.match(/function voiceClipTrim[\s\S]*?\n      }\n      function playSpriteSlice/);
t('trim fn extractable', !!m);
if (m) {
  const fnSrc = m[0].replace(/\n      function playSpriteSlice$/, '');
  const voiceClipTrim = eval('(' + fnSrc.replace('function voiceClipTrim', 'function') + ')');
  const sr = 48000, dur = 4.0;
  const data = new Float32Array(sr * 6);
  for (let i = sr * 1.2; i < sr * 2.0; i++) data[i] = 0.5 * Math.sin(i / 20);
  const entry = { buffer: { sampleRate: sr, numberOfChannels: 1, length: data.length, duration: 6, getChannelData: () => data } };
  const trim = voiceClipTrim(entry, 'advantage_0_0', 0, dur);
  t('lead silence trimmed ~1.175', Math.abs(trim.lead - 1.175) < 0.03);
  t('audible dur ~0.895', Math.abs(trim.dur - 0.895) < 0.03);
  t('cached', voiceClipTrim(entry, 'advantage_0_0', 0, dur) === trim);
  // silent slice: raw fallback, never eaten
  const e2 = { buffer: { sampleRate: sr, numberOfChannels: 1, length: data.length, duration: 6, getChannelData: () => new Float32Array(data.length) } };
  const raw = voiceClipTrim(e2, 'x', 0, 2);
  t('silent raw fallback', raw.raw === true && raw.dur === 2 && raw.lead === 0);
}
console.log(fail ? `veus_pausa ${fail} FAIL` : 'veus_pausa OK: anuncis de marcador encadenats sense pausa de silenci');
process.exit(fail ? 1 : 0);
