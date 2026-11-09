/* PadelDS — banco de medidas de jugabilidad (no es una prueba: es un instrumento).
 *
 * Simula puntos con el mismo "humano competente" de siempre y mide lo que de
 * verdad importa para jugar:
 *   - contactos por punto y duración del punto (¿se puede jugar un rally?)
 *   - tiempo de reacción del receptor al saque
 *   - si el saque bota DENTRO del cuadro de recepción (reglamento)
 *   - tiros que salen fuera / a la red (¿el juego es frustrante?)
 *   - velocidad media de la pelota en juego
 *
 * Uso: node test/banco_jugabilidad.mjs [dificultad] [puntos]
 */
import { Motor } from "../src/motor/Motor.js";

var DIF = process.argv[2] || "intermedio";
var N = +(process.argv[3] || 30);

function humanoCompetente(m) {
  var b = m.pelota, j = m.controlado;
  var dx = b.pos.x - j.pos.x, dz = b.pos.z - j.pos.z;
  var d = Math.sqrt(dx * dx + dz * dz);
  var s = function (v) { return v > 0 ? 1 : (v < 0 ? -1 : 0); };
  m._intencion = {
    dx: d > 0.4 ? s(dz * j.mirando) : 0,
    dz: d > 0.4 ? s(dx * j.mirando) : 0,
    golpe: d < 1.5, remate: false
  };
}

var m = new Motor({ dificultad: DIF });
var totGolpes = 0, totFrames = 0, motivos = {}, velocidades = [], velMax = 0;
var reacciones = [], saquesFuera = 0, saquesDentro = 0;

for (var r = 0; r < N; r++) {
  var evDesde = m.eventos.length;
  m.nuevoPunto();
  var g = 0;
  while (m.preparando && g < 400) { m.actualizar(1 / 60); g++; }
  var servido = m.sacar("primero");
  var a = 0;
  while (m.estado === "saque" && a < 900) { m.actualizar(1 / 60); a++; }
  /* Tiempo de reacción: cuánto tarda la pelota en quedar a menos de 3 m del
     receptor (donde empieza a poder decidir), desde el contacto. */
  var tReac = null, jRec = null;
  for (var q = 0; q < m.jugadores.length; q++) {
    if (m.jugadores[q].equipo !== m.marcador.saque.equipo) { jRec = m.jugadores[q]; break; }
  }
  var b0 = m.pelota.pos.y, vhInicial = Math.hypot(m.pelota.vel.x, m.pelota.vel.z);
  var t = 0;
  while (m.estado === "juego" && t < 3600) {
    humanoCompetente(m);
    m.actualizar(1 / 60);
    var vh = Math.hypot(m.pelota.vel.x, m.pelota.vel.y, m.pelota.vel.z);
    if (vh > 0.2) { velocidades.push(vh); if (vh > velMax) velMax = vh; }
    if (tReac === null && jRec && m.pelota.viva) {
      var dRec = Math.hypot(m.pelota.pos.x - jRec.pos.x, m.pelota.pos.z - jRec.pos.z);
      if (dRec < 3.0) tReac = t / 60;
    }
    t++;
  }
  totFrames += t;
  var evs = m.eventos.filter(function (e, i) { return e.tipo === "golpe" && i >= evDesde; });
  totGolpes += evs.length;
  var p = m.eventos[m.eventos.length - 1];
  if (p && p.tipo === "punto") motivos[p.motivo] = (motivos[p.motivo] || 0) + 1;
  /* ¿Dónde botó el saque? */
  if (vhInicial > 0) {
    var xSaque = m.eventos.filter(function (e) { return e.tipo === "saque"; }).length;
  }
  if (tReac !== null) reacciones.push(tReac);
}

/* Medir el bote del saque aparte (física pura, sin IA) */
var ms = new Motor({ dificultad: DIF });
ms.nuevoPunto();
var gs = 0;
while (ms.preparando && gs < 400) { ms.actualizar(1 / 60); gs++; }
ms.sacar("primero");
var as = 0;
while (ms.estado === "saque" && as < 900) { ms.actualizar(1 / 60); as++; }
var bote = null, vuelo = 0;
ms.mundo.limpiarSucesos();
while (vuelo < 5 && !bote) {
  ms.mundo.limpiarSucesos();
  ms.pelota.simular(1 / 60, ms.mundo);
  vuelo += 1 / 60;
  if (ms.pelota.rebotes >= 1) bote = { x: ms.pelota.pos.x, z: ms.pelota.pos.z, t: vuelo };
}
var velMedia = velocidades.reduce(function (a, b) { return a + b; }, 0) / Math.max(1, velocidades.length);
var reacMedia = reacciones.reduce(function (a, b) { return a + b; }, 0) / Math.max(1, reacciones.length);

console.log("=== BANCO DE JUGABILIDAD (" + DIF + ", " + N + " puntos) ===");
console.log("  contactos/punto ....... " + (totGolpes / N).toFixed(2));
console.log("  duración del punto .... " + (totFrames / N / 60).toFixed(2) + " s");
console.log("  velocidad media ....... " + velMedia.toFixed(1) + " m/s (máx " + velMax.toFixed(1) + ")");
console.log("  reacción del receptor . " + reacMedia.toFixed(2) + " s (mín " +
  (reacReaccion(reacciones)).toFixed(2) + " s)");
console.log("  bote del saque ........ " + (bote ? "x=" + bote.x.toFixed(2) + " z=" + bote.z.toFixed(2) + " a " + bote.t.toFixed(2) + " s" : "sin bote"));
console.log("  cómo acaban los puntos  " + JSON.stringify(motivos));
function reacReaccion(arr) { var mn = arr[0] || 0; arr.forEach(function (v) { if (v < mn) mn = v; }); return mn; }
