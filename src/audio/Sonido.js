/* PadelDS — SONIDO sintetizado (sin un solo fichero de audio).
 *
 * Todo se genera con la Web Audio API: osciladores y ruido blanco filtrado.
 * Coste cero en disco y en memoria, y se puede apagar con un botón.
 *
 *   - pala:   "thwack" seco (ruido corto + golpe de graves)
 *   - bote:   pelota contra el suelo (ruido filtrado, agudo)
 *   - red:    pelota contra la red (mas suave)
 *   - punto:  silbato y aplauso del público
 *   - fondo:  murmullo de la grada (ruido muy filtrado, sin molestar)
 *
 * El navegador no deja sonar nada hasta que la persona toca la pantalla: por eso
 * `activar()` se llama en el primer clic/tecla.
 */
"use strict";

var _ctx = null;
var _listo = false;
var _mudo = false;
var _nodoFondo = null;

function ctx() {
  if (_ctx) return _ctx;
  /* En Node (las pruebas) no hay web audio: el juego sigue igual, en silencio. */
  if (typeof window === "undefined") return null;
  var C = window.AudioContext || window.webkitAudioContext;
  if (!C) return null;
  try {
    _ctx = new C();
  } catch (e) {
    return null;
  }
  return _ctx;
}

/** Enchufa el audio. Se llama con un gesto del usuario (clic o tecla). */
function activar() {
  var c = ctx();
  if (!c || _listo) return;
  _listo = true;
  if (c.state === "suspended" && c.resume) c.resume();
  murmullo();
}

/** Silencio total (y de paso se ahorra la CPU). */
function silenciar() {
  _mudo = true;
  if (_nodoFondo) {
    try { _nodoFondo.gain.value = 0; } catch (e) { /* nada */ }
  }
}

function sonar() {
  _mudo = false;
  var c = ctx();
  if (c && c.state === "suspended" && c.resume) c.resume();
  if (_nodoFondo) {
    try { _nodoFondo.gain.value = 0.05; } catch (e) { /* nada */ }
  }
}

function mudoSí() { return _mudo; }

/* ---------- Generadores ---------- */

/** Ruido blanco de un momento (buffer corto reutilizable). */
var _buf = null;
function ruido(c, dur) {
  if (!_buf) {
    _buf = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate);
    var d = _buf.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  var src = c.createBufferSource();
  src.buffer = _buf;
  src.loop = true;
  return src;
}

/** Un golpe de ruido filtrado, con envolvente: la base de casi todos los sonidos. */
function golpe(freq, q, dur, vol, tipo) {
  var c = ctx();
  if (!c || _mudo) return;
  var src = ruido(c);
  var f = c.createBiquadFilter();
  f.type = tipo || "bandpass";
  f.frequency.value = freq;
  f.Q.value = q;
  var g = c.createGain();
  var t = c.currentTime;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f);
  f.connect(g);
  g.connect(c.destination);
  src.start(t);
  src.stop(t + dur + 0.02);
}

/** Un tono con envolvente: para el silbato y los avisos. */
function tono(freq, dur, vol, tipo, barrido) {
  var c = ctx();
  if (!c || _mudo) return;
  var o = c.createOscillator();
  o.type = tipo || "sine";
  var t = c.currentTime;
  o.frequency.setValueAtTime(freq, t);
  if (barrido) o.frequency.exponentialRampToValueAtTime(barrido, t + dur);
  var g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

/* ---------- Sonidos del juego ---------- */

/** La pala golpea la pelota: ruido seco + cuerpo de graves. */
function pala(fuerza) {
  var v = 0.18 + Math.min(0.35, (fuerza || 1) * 0.12);
  golpe(2400, 1.2, 0.07, v, "bandpass");
  tono(160, 0.09, v * 0.7, "triangle", 90);
}

/** La pelota bota en el suelo. */
function bote() {
  golpe(900, 0.8, 0.09, 0.22, "bandpass");
  tono(320, 0.07, 0.10, "sine", 180);
}

/** La pelota da en la red o en el cristal. */
function cristal() {
  golpe(5200, 2.5, 0.05, 0.08, "highpass");
}

/** La pelota da en el cristal: mas metalico. */
function cristalMetal() {
  golpe(3200, 6, 0.12, 0.13, "bandpass");
  tono(1400, 0.10, 0.05, "square", 900);
}

/** Silbato de punto. */
function silbato() {
  tono(2100, 0.16, 0.14, "sine", 2500);
  tono(2350, 0.16, 0.10, "sine", 2700);
}

/** Aplauso del público al ganar el punto. */
function aplauso() {
  var c = ctx();
  if (!c || _mudo) return;
  var src = ruido(c);
  var f = c.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = 1500;
  f.Q.value = 0.7;
  var g = c.createGain();
  var t = c.currentTime;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.10, t + 0.10);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
  src.connect(f); f.connect(g); g.connect(c.destination);
  src.start(t);
  src.stop(t + 1.7);
}

/** Sonido de interfaz: cambio de jugador, menu. */
function ui() {
  tono(880, 0.06, 0.06, "square");
}

/** Murmurillo de fondo de la grada: ruido muy filtrado y quieto. */
function murmullo() {
  var c = ctx();
  if (!c || _nodoFondo) return;
  try {
    var src = ruido(c);
    var f = c.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 420;
    f.Q.value = 0.4;
    var g = c.createGain();
    g.gain.value = _mudo ? 0 : 0.05;
    src.connect(f); f.connect(g); g.connect(c.destination);
    src.start();
    _nodoFondo = g;
  } catch (e) { /* sin audio: el juego sigue igual */ }
}

export {
  activar, silenciar, sonar, mudoSí,
  pala, bote, cristal, cristalMetal, silbato, aplauso, ui, murmullo
};
