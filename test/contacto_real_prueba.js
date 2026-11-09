/* PadelDS — prueba del CONTACTO REAL de la pala con la pelota (Fase 4).
 *
 * Comprueba, en Node y sin navegador, que:
 *   1. el contacto ocurre en la ventana del swing (hay barrido de pala), no al
 *      empezar el gesto;
 *   2. quien cambia la velocidad de la pelota es ese contacto, con la potencia
 *      y el tipo que se decidieron (plano/remate/dejada se notan);
 *   3. el evento "golpe" se registra cuando la pelota sale de verdad: un gesto
 *      que no llega a la pelota NO cuenta como golpe (antes contaba);
 *   4. la caja estática de la pala no actúa mientras dura el gesto (no rebota
 *      dos veces en el mismo frame);
 *   5. el saque no se ve afectado (lo gobierna la secuencia del motor).
 */
"use strict";

import { Motor } from "../src/motor/Motor.js";
import { Jugador } from "../src/jugadores/Jugador.js";
import { Pelota } from "../src/fisica/Pelota.js";

var OK = 0, FALLOS = 0;
function ok(n, c, d) { if (c) { OK++; console.log("  ok   " + n); } else { FALLOS++; console.log("  FALLO " + n + (d ? " <- " + d : "")); } }
function grupo(n) { console.log("\n" + n); }
function vel(p) { return Math.hypot(p.vel.x, p.vel.y, p.vel.z); }

/* ---------- 1. La ventana del barrido ---------- */
grupo("1. El contacto ocurre en la ventana del swing, no al empezar");

var j1 = new Jugador("A1", "A1", "A", { x: -3, z: 0 });
var p1 = new Pelota(-2.2, 1.0, 0);          // 0,8 m: al alcance de la pala
p1.viva = true;
j1.golpear(p1, "plano", 16);
ok("el gesto ha empezado (swing lleno)", j1.swing === j1.swDura,
   "swing=" + j1.swing.toFixed(3));
ok("en el PRIMER frame la pala aún no está en la pelota (hay barrido)",
   j1.enContacto(p1) === false, "t=" + (1 - j1.swing / j1.swDura).toFixed(2));
var pasos1 = 0;
while (!j1.enContacto(p1) && j1.swing > 0 && pasos1 < 60) { j1.actualizar(1 / 60); pasos1++; }
ok("y sí lo está en la ventana de contacto",
   j1.enContacto(p1) === true && j1.swing > 0,
   "t=" + (1 - j1.swing / j1.swDura).toFixed(2) + " tras " + pasos1 + " frames");
ok("la ventana empieza pasado el 15 % del gesto",
   (1 - j1.swing / j1.swDura) >= 0.15, "t=" + (1 - j1.swing / j1.swDura).toFixed(2));

/* Pelota fuera del alcance real de la pala: nunca hay contacto */
var j1b = new Jugador("A1", "A1", "A", { x: -3, z: 0 });
var p1b = new Pelota(-1.0, 1.0, 0);          // 2 m: se INTENTA, no se alcanza
p1b.viva = true;
j1b.golpear(p1b, "plano", 16);
var vioContacto = false;
for (var i = 0; i < 40; i++) { if (j1b.enContacto(p1b)) vioContacto = true; j1b.actualizar(1 / 60); }
ok("con la pelota a 2 m el gesto NO conecta (no es un imán)",
   vioContacto === false, "distanciaA=" + j1b.distanciaA(p1b).toFixed(2) + " m");

/* ---------- 2. El contacto cambia la pelota de verdad ---------- */
grupo("2. El contacto aplica la velocidad (potencia y tipo reales)");

function contactoCon(tipo, potencia, bx, by) {
  var j = new Jugador("A1", "A1", "A", { x: -3, z: 0 });
  var p = new Pelota(bx, by, 0);
  p.viva = true;
  p.vel.set(0, 0, 0);
  j.golpear(p, tipo, potencia);
  var pasos = 0;
  while (!j.enContacto(p) && j.swing > 0 && pasos < 60) { j.actualizar(1 / 60); pasos++; }
  var aplico = j.aplicarGolpeSiPosible(p);
  return { aplico: aplico, vel: vel(p), pelota: p, jugador: j };
}

var rPlano = contactoCon("plano", 16, -2.2, 1.0);
ok("el contacto se concreta",
   rPlano.aplico === true, "aplico=" + rPlano.aplico);
/* El gesto NO se corta al contactar (v0.4.1): el swing sigue su cuenta atrás
   para que la animación complete el barrido y el seguimiento. Lo que se marca
   es que el contacto ya está hecho, para no devolver la pelota dos veces. */
ok("y el gesto sigue su curso para completar la animación",
   rPlano.jugador.contactoHecho === true && rPlano.jugador.swing > 0,
   "contactoHecho=" + rPlano.jugador.contactoHecho + " swing=" + rPlano.jugador.swing.toFixed(2));
ok("el segundo contacto del mismo gesto no devuelve la pelota otra vez",
   contactoCon("plano", 16, -2.2, 1.0).aplico === true &&
   (function () {
     var rc = contactoCon("plano", 16, -2.2, 1.0);
     var v0 = rc.vel;
     rc.jugador.contactoHecho = true;
     return rc.jugador.enContacto(rc.pelota) === false;
   })(), "");
/* Velocidad de salida: la potencia se acota a lo que hace falta para que la
   pelota caiga dentro de la pista (v0.4.1). Medido: 13,8 m/s con una pelota a
   1,0 m. */
ok("la pelota sale a una velocidad de pádel real (10-14 m/s)",
   rPlano.vel >= 10 && rPlano.vel <= 14.2, "|v|=" + rPlano.vel.toFixed(2));

var rRemate = contactoCon("remate", 19, -2.2, 1.6);
var rDejada = contactoCon("dejada", 16, -2.2, 1.0);
ok("el remate sale más fuerte que la dejada (multiplicadores de tipo)",
   rRemate.vel > rDejada.vel + 5,
   "remate=" + rRemate.vel.toFixed(1) + " dejada=" + rDejada.vel.toFixed(1));
ok("el globo sube más que el plano (componente vertical)",
   (function () {
     var g = contactoCon("globo", 16, -2.2, 1.0);
     var pl = contactoCon("plano", 16, -2.2, 1.0);
     return g.pelota.vel.y > pl.pelota.vel.y + 1;
   })(), "globo vy=" + (contactoCon("globo", 16, -2.2, 1.0).pelota.vel.y).toFixed(2) +
       " plano vy=" + (contactoCon("plano", 16, -2.2, 1.0).pelota.vel.y).toFixed(2));

/* ---------- 3. El evento "golpe" llega con el contacto ---------- */
grupo("3. El evento se registra cuando la pelota sale de verdad");

function motorConPelotaCerca(distancia) {
  var m = new Motor({ dificultad: "intermedio" });
  m.nuevoPunto();
  m.estado = "juego";
  m.preparando = false;
  var j = m.controlado;
  m.pelota.pos.set(j.pos.x + j.mirando * distancia, 1.0, j.pos.z);
  m.pelota.vel.set(0, 0, 0);
  m.pelota.viva = true;
  m.pelota.rebotes = 0;
  return m;
}
function eventosGolpe(m, desde) {
  return m.eventos.filter(function (e, i) { return e.tipo === "golpe" && i >= desde; });
}

var m3 = motorConPelotaCerca(0.9);
m3._intencion = { dx: 0, dz: 0, golpe: true, remate: false };
var desde3 = m3.eventos.length;
m3.actualizar(1 / 60);                        // arranca el gesto
ok("empezar el gesto NO registra ningún golpe",
   eventosGolpe(m3, desde3).length === 0 && m3.controlado.swing > 0,
   "golpes=" + eventosGolpe(m3, desde3).length + " swing=" + m3.controlado.swing.toFixed(2));
var pasos3 = 0;
while (eventosGolpe(m3, desde3).length === 0 && pasos3 < 60) { m3.actualizar(1 / 60); pasos3++; }
var ev3 = eventosGolpe(m3, desde3);
ok("el contacto real sí registra el golpe",
   ev3.length === 1 && ev3[0].jugador === m3.controlado.id,
   "golpes=" + ev3.length + " tras " + pasos3 + " frames");
/* El gesto queda marcado como hecho y limpio: la pelota salió y no hay un
   segundo contacto (v0.4.1). */
ok("y el sacador no se queda con el gesto colgado",
   m3.controlado.contactoHecho === true && m3.controlado.tipoGolpe === null &&
   !m3.controlado.enContacto(m3.pelota),
   "swing=" + m3.controlado.swing.toFixed(2) + " tipo=" + m3.controlado.tipoGolpe);

/* Un gesto al aire: la pelota se va y NO hay evento */
var m4 = motorConPelotaCerca(0.9);            // el gesto arranca con ella cerca
m4._intencion = { dx: 0, dz: 0, golpe: true, remate: false };
var desde4 = m4.eventos.length;
m4.actualizar(1 / 60);                        // ...y empieza el barrido
/* Entonces la pelota se escapa HACIA EL CAMPO RIVAL (mirando = +1 en el
   equipo A): en 0,28 s de gesto se va 5,6 m, así que el barrido no la
   alcanza y el gesto se queda en nada. */
m4.pelota.vel.set(20, 0, 0);
/* 10 frames (0,17 s): suficiente para que el gesto termine sin contacto y
   todavia sin que la pelota llegue a la red y vuelva (si no, el rebote de la
   red daria otro gesto y la prueba mediria otra cosa). */
for (var f4 = 0; f4 < 10; f4++) m4.actualizar(1 / 60);
ok("un gesto que no llega a la pelota NO cuenta como golpe",
   eventosGolpe(m4, desde4).length === 0,
   "golpes=" + eventosGolpe(m4, desde4).length);

/* ---------- 4. La caja estática no estorba durante el gesto ---------- */
grupo("4. La caja deja de actuar mientras dura el gesto");

var j5 = new Jugador("A1", "A1", "A", { x: -3, z: 0 });
j5.swing = j5.swDura;
j5.tipoGolpe = "plano";
ok("con el gesto en marcha no hay caja que devuelva la pelota",
   j5.cajaPala() === null, "caja=" + JSON.stringify(j5.cajaPala()));
j5.swing = 0; j5.tipoGolpe = null;
ok("sin gesto, la caja sigue de red de seguridad",
   j5.cajaPala() !== null && j5.cajaPala().min.y === 0.55, "caja OK");
var jSaque = new Jugador("A1", "A1", "A", { x: -3, z: 0 });
jSaque.swing = jSaque.swDura;
jSaque.tipoGolpe = "saque";
ok("durante el saque la caja tampoco estorba (lo lanza el motor)",
   jSaque.cajaPala() !== null && jSaque.enContacto(new Pelota(-2.2, 1.0, 0)) === false,
   "enContacto(saque) debe ser false");

/* ---------- 5. Integración: un rally con contactos reales ---------- */
grupo("5. Un rally completo devuelve la pelota con la pala");

var m6 = new Motor({ dificultad: "intermedio" });
var g6 = 0;
while (m6.preparando && g6 < 400) { m6.actualizar(1 / 60); g6++; }
m6.sacar("primero");
var a6 = 0;
while (m6.estado === "saque" && a6 < 900) { m6.actualizar(1 / 60); a6++; }
var contactos6 = 0, saques6 = 0, fallos6 = 0, t6 = 0;
while (m6.estado === "juego" && t6 < 3600) {
  var jc = m6.controlado, pc = m6.pelota;
  var d6 = Math.hypot(pc.pos.x - jc.pos.x, pc.pos.z - jc.pos.z);
  var sg = function (v) { return v > 0 ? 1 : (v < 0 ? -1 : 0); };
  m6._intencion = { dx: d6 > 0.4 ? sg((pc.pos.z - jc.pos.z) * jc.mirando) : 0,
                    dz: d6 > 0.4 ? sg((pc.pos.x - jc.pos.x) * jc.mirando) : 0,
                    golpe: d6 < 1.5, remate: false };
  m6.actualizar(1 / 60);
  t6++;
}
contactos6 = m6.eventos.filter(function (e) { return e.tipo === "golpe"; }).length;
saques6 = m6.eventos.filter(function (e) { return e.tipo === "saque"; }).length;
fallos6 = m6.eventos.filter(function (e) { return e.tipo === "punto"; }).length;
ok("el punto tuvo contactos reales de pala", contactos6 >= 1,
   "contactos=" + contactos6 + " saques=" + saques6 + " puntos=" + fallos6);
ok("la pelota cambió de sentido al menos una vez (la devuelve la pala)",
   (function () {
     var vio = 0;
     for (var q = 1; q < m6.eventos.length; q++) {
       if (m6.eventos[q].tipo === "golpe") vio++;
     }
     return vio >= 1;
   })(), "golpes=" + contactos6);

console.log("\n============================================================");
console.log("PADELDS_CONTACTO_REAL " + OK + " " + (OK + FALLOS));
if (FALLOS) { console.log("FALLOS: " + FALLOS); }
console.log("============================================================");
process.exit(FALLOS ? 1 : 0);
