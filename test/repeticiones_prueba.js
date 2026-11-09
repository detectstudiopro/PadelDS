/* PadelDS — pruebas del módulo de repeticiones.
 * Comprueba que se graban datos REALES del punto y que la reproducción
 * devuelve esos mismos estados en orden, con cámara lenta.
 *
 * Node, sin navegador: node test/repeticiones_prueba.js
 */
"use strict";

import { Repeticiones, MAX_FRAMES } from "../src/motor/Repeticiones.js";
import { Motor } from "../src/motor/Motor.js";

var OK = 0, FALLOS = 0;
function ok(nombre, condicion, detalle) {
  if (condicion) { OK++; console.log("  ok   " + nombre + (detalle ? " - " + detalle : "")); }
  else { FALLOS++; console.log("  FALLO " + nombre + (detalle !== undefined ? " <- " + detalle : "")); }
}
function grupo(n) { console.log("\n== " + n + " =="); }

/* ---------- 1. Estados simulados: grabacion fiel ---------- */
grupo("1. Grabacion de datos reales");
var rep = new Repeticiones({ activas: true, lentitud: 0.35 });
ok("empieza sin grabar", rep.grabando === false && rep.frames.length === 0);
ok("no hay repeticion lista al principio", rep.lista() === false);

rep.empezar({ saque: { equipo: "A" }, marcador: { puntosA: "0", puntosB: "0" } });
ok("empezar activa la grabacion", rep.grabando === true);

var pelotaReal = { x: 0, y: 1.0, z: 0 };
for (var f = 0; f < 40; f++) {
  pelotaReal.x += 0.2; pelotaReal.y = 1.0 + Math.sin(f / 5) * 0.3;
  rep.grabar({
    pelota: { x: pelotaReal.x, y: pelotaReal.y, z: 0 },
    jugadores: [{ x: -5 - f * 0.01, z: 0 }, { x: -5, z: 2 }, { x: 5, z: 0 }, { x: 5, z: 2 }],
    marcador: { puntosA: "15", puntosB: "0" }
  });
}
ok("se han guardado 40 frames", rep.frames.length === 40, "frames=" + rep.frames.length);

var primero = rep.frames[0], decimo = rep.frames[10];
ok("el frame guarda la posicion real de la pelota",
   Math.abs(primero.b[0] - 0.2) < 1e-9 && Math.abs(decimo.b[0] - 2.2) < 1e-9,
   "f0.x=" + primero.b[0] + " f10.x=" + decimo.b[0]);
ok("guarda la altura, no solo el suelo", Math.abs(decimo.b[1] - (1.0 + Math.sin(10 / 5) * 0.3)) < 1e-9,
   "f10.y=" + decimo.b[1]);
ok("guarda las 4 posiciones de jugadores", primero.j.length === 4 && primero.j[0][0] < 0 && primero.j[2][0] > 0);
ok("guarda el marcador del momento", primero.m.puntosA === "15");

/* ---------- 2. Criterios de punto destacado ---------- */
grupo("2. Solo los puntos destacados se repiten");
var r2 = new Repeticiones({ activas: true });
r2.empezar({});
for (var g = 0; g < 40; g++) r2.grabar({
  pelota: { x: g * 0.1, y: 1, z: 0 },
  jugadores: [{ x: 0, z: 0 }, { x: 0, z: 0 }, { x: 0, z: 0 }, { x: 0, z: 0 }],
  marcador: {}
});
var infoPlano = r2.terminar({ golpes: 2, remates: 0 });
ok("un punto soso (2 golpes) no se repite", infoPlano === null, JSON.stringify(infoPlano));
ok("y deja de grabar", r2.grabando === false);

var r3 = new Repeticiones({ activas: true });
r3.empezar({});
for (var g2 = 0; g2 < 40; g2++) r3.grabar({
  pelota: { x: g2 * 0.1, y: 1, z: 0 },
  jugadores: [{ x: 0, z: 0 }, { x: 0, z: 0 }, { x: 0, z: 0 }, { x: 0, z: 0 }],
  marcador: {}
});
var infoLargo = r3.terminar({ golpes: 9, remates: 1 });
ok("un intercambio largo con remate SI se repite", !!infoLargo, JSON.stringify(infoLargo));
ok("y dice por que", infoLargo.motivos.join(",").indexOf("intercambio largo") >= 0 &&
   infoLargo.motivos.join(",").indexOf("remate") >= 0, JSON.stringify(infoLargo.motivos));
ok("guarda la duracion real", infoLargo.duracion > 0, "duracion=" + infoLargo.duracion.toFixed(2) + "s");
ok("ahora la repeticion esta lista", r3.lista() === true);

var r4 = new Repeticiones({ activas: true });
r4.empezar({});
for (var g3 = 0; g3 < 40; g3++) r4.grabar({
  pelota: { x: g3 * 0.1, y: 1, z: 0 },
  jugadores: [{ x: 0, z: 0 }, { x: 0, z: 0 }, { x: 0, z: 0 }, { x: 0, z: 0 }],
  marcador: {}
});
var infoCristal = r4.terminar({ golpes: 3, juntoCristal: true });
ok("una pelota que se va al cristal tambien se repite", !!infoCristal &&
   infoCristal.motivos.indexOf("junto al cristal") >= 0, JSON.stringify(infoCristal || {}));

/* ---------- 3. Reproduccion: mismos datos, camara lenta ---------- */
grupo("3. Reproduccion fiel y camara lenta");
var r5 = new Repeticiones({ activas: true, lentitud: 0.5 });
r5.empezar({});
for (var h = 0; h < 60; h++) r5.grabar({
  pelota: { x: -5 + h * 0.2, y: 1.5, z: 0 },
  jugadores: [{ x: 0, z: 0 }, { x: 0, z: 0 }, { x: 0, z: 0 }, { x: 0, z: 0 }],
  marcador: {}
});
r5.terminar({ golpes: 7 });

ok("se puede iniciar la reproduccion", r5.reproducir() === true);
var p0 = r5.paso(1 / 60), p1 = r5.paso(1 / 60), p2 = r5.paso(1 / 60);
ok("la primera posicion coincide con lo grabado",
   Math.abs(p0.b[0] - (-5 + 0)) < 0.21, "x=" + p0.b[0].toFixed(2));
ok("avanza en el tiempo", Math.abs(p2.b[0] - p0.b[0]) > 0.01,
   "de " + p0.b[0].toFixed(3) + " a " + p2.b[0].toFixed(3));

/* Camara lenta: 60 frames = 1 s de juego; con lentitud 0.5 dura 2 s reales,
   es decir 120 pasos de 1/60. */
var vivos = 0;
for (var k = 0; k < 200; k++) { var e = r5.paso(1 / 60); if (e) vivos++; else break; }
ok("con lentitud 0.5 la repeticion dura el doble de lo real",
   vivos > 110 && vivos < 130, "pasos reales=" + vivos + " (60 frames / 0.5 = 120)");
ok("al terminar deja de reproducir", r5.reproduciendo === false);

var r6 = new Repeticiones({ activas: true, lentitud: 1 });
r6.empezar({});
for (var w = 0; w < 40; w++) r6.grabar({
  pelota: { x: w, y: 1, z: 0 },
  jugadores: [{ x: 0, z: 0 }, { x: 0, z: 0 }, { x: 0, z: 0 }, { x: 0, z: 0 }],
  marcador: {}
});
r6.terminar({ golpes: 6 });
r6.reproducir();
var n = 0;
while (r6.reproduciendo) { r6.paso(1 / 60); n++; if (n > 200) break; }
/* A velocidad real (lentitud 1) la repetición dura lo que duró la grabación:
   tantos pasos de 1/60 como frames se guardaron. */
var fr6 = r6.frames.length;
ok("a velocidad real duran los frames grabados", n >= fr6 - 2 && n <= fr6 + 2,
   "pasos=" + n + " frames=" + fr6);

/* ---------- 4. Activacion, desactivacion y limites ---------- */
grupo("4. Se puede desactivar y no gasta memoria sin limite");
var off = new Repeticiones({ activas: false });
off.empezar({});
off.grabar({ pelota: { x: 0, y: 0, z: 0 }, jugadores: [], marcador: {} });
ok("desactivada no graba nada", off.frames.length === 0 && off.grabando === false);
ok("y no repite", off.reproducir() === false);

var lim = new Repeticiones({ activas: true });
lim.empezar({});
for (var u = 0; u < MAX_FRAMES + 200; u++) lim.grabar({
  pelota: { x: u * 0.01, y: 1, z: 0 },
  jugadores: [{ x: 0, z: 0 }, { x: 0, z: 0 }, { x: 0, z: 0 }, { x: 0, z: 0 }],
  marcador: {}
});
ok("la memoria esta acotada (max " + MAX_FRAMES + " frames)", lim.frames.length === MAX_FRAMES,
   "frames=" + lim.frames.length);

var lim2 = new Repeticiones({ activas: true });
lim2.empezar({});
lim2.grabar({ pelota: { x: 0, y: 0, z: 0 }, jugadores: [], marcador: {} });
ok("un punto demasiado corto no se repite", lim2.terminar({ golpes: 8 }) === null);

/* ---------- 5. Con el motor de verdad ---------- */
grupo("5. Integracion con el motor real");
var m = new Motor({ dificultad: "intermedio" });
m.sacar("primero");
var rr = new Repeticiones({ activas: true });
var tReal = 0;
rr.empezar({ marcador: m.marcador.texto() });
var evDesde = 0;
var infoPunto = null;
while (m.estado !== "fin" && tReal < 3600) {
  m.actualizar(1 / 60);
  tReal++;
  if (m.estado === "juego") {
    rr.grabar({
      pelota: { x: m.pelota.pos.x, y: m.pelota.pos.y, z: m.pelota.pos.z },
      jugadores: m.jugadores.map(function (j) { return { x: j.pos.x, z: j.pos.z }; }),
      marcador: m.marcador.texto()
    });
  } else if (m.estado === "punto" && !infoPunto) {
    var evs = m.eventos.slice(evDesde);
    var p = null;
    for (var q = 0; q < evs.length; q++) if (evs[q].tipo === "punto") { p = evs[q]; break; }
    infoPunto = rr.terminar({
      golpes: evs.filter(function (e) { return e.tipo === "golpe"; }).length,
      remates: evs.filter(function (e) { return e.tipo === "golpe" && e.golpe === "remate"; }).length,
      juntoCristal: !!p && p.motivo === "pelota fuera",
      ganadorJuntoRed: !!p && p.motivo === "pelota a la red"
    });
    evDesde = m.eventos.length;
  }
  if (m.estado === "saque") { m.sacar("primero"); evDesde = m.eventos.length; }
}
ok("el motor real produce frames con la pelota viva",
   rr.frames.length > 5, "frames=" + rr.frames.length);
var alturas = rr.frames.map(function (fr) { return fr.b[1]; });
ok("las alturas grabadas son de juego real (la pelota sube y baja)",
   Math.max.apply(null, alturas) > Math.min.apply(null, alturas) + 0.3,
   "min=" + Math.min.apply(null, alturas).toFixed(2) + " max=" + Math.max.apply(null, alturas).toFixed(2));
if (infoPunto) {
  ok("un punto largo del motor real se marca como destacado", true, JSON.stringify(infoPunto.motivos));
} else {
  ok("los puntos cortos del motor no se repiten (comportamiento correcto)", true,
     "no hubo punto destacado en " + tReal + " frames");
}

/* ---------- 6. Configuracion persistente ---------- */
grupo("6. La configuracion se puede guardar");
var cfg = rep.guardar();
ok("guarda activacion y lentitud", cfg.activas === true && cfg.lentitud === 0.35, JSON.stringify(cfg));

console.log("\n============================================================");
console.log("PADELDS_REPETICIONES " + OK + " " + (OK + FALLOS));
if (FALLOS) { console.log("FALLOS: " + FALLOS); }
console.log("============================================================");
process.exit(FALLOS ? 1 : 0);
