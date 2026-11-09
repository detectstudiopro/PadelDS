/* PadelDS — partido completo de prueba (banco, no prueba automática).
 *
 * Juega un partido entero con el "humano competente" de siempre y comprueba
 * que el juego AVANZA: los puntos acaban, los juegos y los sets se completan,
 * y ningún punto se queda colgado.
 *
 * Uso: node test/partido_completo.mjs [dificultad] [puntos máximo]
 */
import { Motor } from "../src/motor/Motor.js";

var DIF = process.argv[2] || "intermedio";
var MAX = +(process.argv[3] || 60);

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
var puntos = 0, juegos = 0, sets = 0, contactos = 0, framesTot = 0, colgados = 0;
var motivos = {}, largos = 0;
var juegosAntes = { A: 0, B: 0 }, setsAntes = { A: 0, B: 0 };

while (!m.marcador.terminado && puntos < MAX) {
  var desde = m.eventos.length;
  m.nuevoPunto();
  var g = 0;
  while (m.preparando && g < 400) { m.actualizar(1 / 60); g++; }
  m.sacar("primero");
  var a = 0;
  while (m.estado === "saque" && a < 900) { m.actualizar(1 / 60); a++; }
  var t = 0;
  while (m.estado === "juego" && t < 3600) { humanoCompetente(m); m.actualizar(1 / 60); t++; }
  if (t >= 3600) colgados++;
  if (t / 60 > 20) largos++;
  framesTot += t;
  var evs = m.eventos.slice(desde);
  contactos += evs.filter(function (e) { return e.tipo === "golpe"; }).length;
  var p = evs.filter(function (e) { return e.tipo === "punto"; })[0];
  if (p) {
    motivos[p.motivo] = (motivos[p.motivo] || 0) + 1;
    var tx = m.marcador.texto();
    if (tx.juegosA !== juegosAntes.A || tx.juegosB !== juegosAntes.B) {
      juegos++;
      juegosAntes = { A: tx.juegosA, B: tx.juegosB };
    }
    if (tx.setsA !== setsAntes.A || tx.setsB !== setsAntes.B) {
      sets++;
      setsAntes = { A: tx.setsA, B: tx.setsB };
    }
  }
  puntos++;
}

console.log("=== PARTIDO COMPLETO (" + DIF + ") ===");
console.log("  puntos jugados ....... " + puntos + (m.marcador.terminado ? " (partido terminado)" : " (cortado por el límite)"));
console.log("  contactos/punto ...... " + (contactos / Math.max(1, puntos)).toFixed(2));
console.log("  duración media ....... " + (framesTot / Math.max(1, puntos) / 60).toFixed(2) + " s");
console.log("  puntos colgados ...... " + colgados + " | puntos > 20 s: " + largos);
console.log("  marcador final ....... " + JSON.stringify(m.marcador.texto()));
console.log("  cómo acaban ........... " + JSON.stringify(motivos));
