/* PadelDS — pruebas de la ROTACIÓN REGLAMENTARIA DEL SAQUE.
 *
 * Cubre: primer juego, juegos consecutivos, alternancia de pareja, orden de
 * servicio dentro de cada pareja, cambio de set, desempate, reinicio de
 * partido y coherencia entre el nombre del servidor (HUD) y el estado real.
 * También simula partidos completos por el Motor para comprobar que los
 * CUATRO jugadores respetan el orden en dobles.
 */
"use strict";

var OK = 0, FALLOS = 0;
function ok(n, c, d) { if (c) { OK++; console.log("  ok   " + n); } else { FALLOS++; console.log("  FALLO " + n + (d ? " <- " + d : "")); } }
function grupo(n) { console.log("\n" + n); }

import { Marcador } from "../src/reglas/Marcador.js";
import { Motor } from "../src/motor/Motor.js";

/* Juega un juego completo (o el desempate entero) para el equipo indicado. */
function juegoPara(m, equipo) {
  equipo = equipo || m.saque.equipo;
  var r;
  do {
    m.puntos[equipo] = 3;                // el ganador llega a 40
    r = m.punto(equipo);
  } while (r.tipo !== "juego" && r.tipo !== "set" && r.tipo !== "partido");
  return r;
}

/* --- 1. Primer juego ------------------------------------------------- */
grupo("1. Primer juego");
var m1 = new Marcador();
ok("saca el equipo local (A) con su jugador 1", m1.nombreSacador() === "A1", m1.nombreSacador());
var g1 = juegoPara(m1, "B");   // gana el juego el que recibe
ok("al ganar el receptor, el saque pasa a su pareja", m1.saque.equipo === "B" && m1.saque.jugador === 0,
   JSON.stringify(m1.saque) + " -> " + m1.nombreSacador());

/* --- 2. Alternancia de pareja cada juego ----------------------------- */
grupo("2. Alternancia: el saque cambia de pareja en CADA juego");
var m2 = new Marcador();
var secuencia = [];
for (var i = 0; i < 6; i++) {
  secuencia.push(m2.nombreSacador());
  juegoPara(m2, m2.saque.equipo);      // gana siempre quien saca
}
ok("seis juegos dan la secuencia A1, B1, A2, B2, A1, B1",
   secuencia.join(",") === "A1,B1,A2,B2,A1,B1", secuencia.join(","));
ok("el ganador del juego NO conserva el saque", secuencia[0] !== secuencia[1], secuencia.join(","));

/* --- 3. Varios juegos consecutivos (un set entero de 6-0) ------------- */
grupo("3. Set completo 6-0: cada jugador saca cada 2 juegos de su pareja");
var m3 = new Marcador();
var sacos = [];
for (var i2 = 0; i2 < 6; i2++) {
  sacos.push(m3.nombreSacador());
  juegoPara(m3, "A");
}
ok("A gana el set 6-0", m3.sets.A === 1 && m3.historialSets[0].A === 6 && m3.historialSets[0].B === 0,
   JSON.stringify(m3.historialSets));
ok("la secuencia del set es A1, B1, A2, B2, A1, B1",
   sacos.join(",") === "A1,B1,A2,B2,A1,B1", sacos.join(","));
ok("tras el set, saca primero la otra pareja (B1)",
   m3.saque.equipo === "B" && m3.saque.jugador === 0, m3.nombreSacador());

/* --- 4. Orden de servicio dentro del equipo -------------------------- */
grupo("4. Orden de servicio dentro de la pareja");
var m4 = new Marcador();
var nombres = [];
for (var i3 = 0; i3 < 8; i3++) { nombres.push(m4.nombreSacador()); juegoPara(m4, m4.saque.equipo); }
var deA = nombres.filter(function (n) { return n.charAt(0) === "A"; });
var deB = nombres.filter(function (n) { return n.charAt(0) === "B"; });
ok("A1 y A2 se alternan dentro de su equipo",
   deA.join(",") === "A1,A2,A1,A2", deA.join(","));
ok("B1 y B2 se alternan dentro de su equipo",
   deB.join(",") === "B1,B2,B1,B2", deB.join(","));

/* --- 5. Cambio de set ------------------------------------------------ */
grupo("5. Cambio de set");
var m5 = new Marcador();
ok("el set 1 lo empieza sacando A", m5.primerSaqueSet === "A", m5.primerSaqueSet);
for (var i4 = 0; i4 < 6; i4++) juegoPara(m5, "A");
var resSet = m5.puntos.A === 0;   // tras el 6-0 el set quedó cerrado arriba
ok("set 1 ganado por A y registrado", m5.sets.A === 1, JSON.stringify(m5.texto()));
ok("el set 2 lo empieza sacando B (el que no sacó primero)",
   m5.primerSaqueSet === "B", "primerSaqueSet=" + m5.primerSaqueSet);
ok("el servidor actual vuelve a ser el jugador 1 de la pareja",
   m5.saque.jugador === 0, m5.nombreSacador());
var set2 = [];
for (var i5 = 0; i5 < 4; i5++) { set2.push(m5.nombreSacador()); juegoPara(m5, "B"); }
ok("en el set 2 la secuencia arranca B1, A1, B2, A2", set2.join(",") === "B1,A1,B2,A2", set2.join(","));

/* --- 6. Desempate ---------------------------------------------------- */
grupo("6. Desempate (tie-break)");
var m6 = new Marcador();
m6.juegos.A = 6; m6.juegos.B = 6;
ok("6-6 activa el desempate", m6.esTieBreak());
var tb = [];
for (var i6 = 0; i6 < 9; i6++) {
  tb.push(m6.nombreSacador());
  var r = m6.punto(i6 % 2 === 0 ? "A" : "B");
  if (r.tipo === "set" || r.tipo === "partido") break;
}
ok("primer punto del desempate lo saca el de la rotación (A1)",
   tb[0] === "A1", tb.join(","));
ok("reglamento FIP: el primer servidor juega UN solo punto (después saca B1, no el compañero A2)",
   tb[1] === "B1", tb.join(","));
ok("y después 2 puntos por servidor siguiendo la rotación de juegos (A1,B1,B1,A2,A2,B2,B2,A1,A1)",
   tb.join(",") === "A1,B1,B1,A2,A2,B2,B2,A1,A1", tb.join(","));

/* --- 7. Reinicio de partido ------------------------------------------ */
grupo("7. Reinicio de partido");
var m7 = new Marcador();
for (var i7 = 0; i7 < 4; i7++) juegoPara(m7, i7 % 2 === 0 ? "A" : "B");
m7.reiniciar();
ok("tras reiniciar, vuelve el marcador a 0", m7.juegos.A === 0 && m7.sets.A === 0, JSON.stringify(m7.texto()));
ok("y el saque inicial también", m7.nombreSacador() === "A1", m7.nombreSacador());

/* --- 8. Coherencia HUD <-> servidor real ---------------------------- */
grupo("8. Coherencia entre el HUD y el servidor real");
var m8 = new Marcador();
var coherente = true;
for (var i8 = 0; i8 < 10; i8++) {
  var nombre = m8.nombreSacador();
  var equipoEsperado = m8.saque.equipo;
  var jugadorEsperado = "A" + (m8.saque.jugador + 1);
  if (equipoEsperado === "B") jugadorEsperado = "B" + (m8.saque.jugador + 1);
  if (nombre !== jugadorEsperado) coherente = false;
  juegoPara(m8, m8.saque.equipo);
}
ok("nombreSacador() refleja siempre el estado del marcador", coherente);

/* --- 9. Dobles por el Motor: 4 jugadores respetan el orden ------------ */
grupo("9. Motor en dobles: sacador real y orden de los cuatro");
var motor = new Motor({ semilla: 7, dificultad: "intermedio" });
motor.inicializar({ setsAGanar: 2 });
var ordenMotor = [];
for (var i9 = 0; i9 < 6; i9++) {
  var sacador = motor.sacadorActual();
  ordenMotor.push(sacador.id);
  /* Gana el juego el equipo que saca (se simula punto a punto por el
     marcador, que es quien decide la rotación). */
  motor.marcador.puntos[motor.marcador.saque.equipo] = 3;
  motor.marcador.punto(motor.marcador.saque.equipo);
}
ok("el Motor saca con A1, B1, A2, B2, A1, B1",
   ordenMotor.join(",") === "A1,B1,A2,B2,A1,B1", ordenMotor.join(","));
ok("el sacador real del Motor coincide con el del marcador",
   motor.sacadorActual().id === motor.marcador.nombreSacador(),
   motor.sacadorActual().id + " vs " + motor.marcador.nombreSacador());

/* --- 10. El usuario no saca todos los juegos -------------------------- */
grupo("10. El equipo del usuario no conserva el saque");
var m10 = new Marcador();
var sacaA = 0;
for (var i10 = 0; i10 < 8; i10++) {
  if (m10.saque.equipo === "A") sacaA++;
  juegoPara(m10, m10.saque.equipo);
}
ok("de 8 juegos, A saca 4 (no todos)", sacaA === 4, "A sacó " + sacaA + " de 8");

/* --- 11. Lado reglamentario del saque ------------------------------- */
grupo("11. Lado del saque: derecho al empezar juego y desempate");
var mL = new Motor({ semilla: 3, dificultad: "intermedio" });
mL.inicializar({ setsAGanar: 2 });
ok("el partido empieza saque desde el derecho", mL.ladoSaque === 1, "lado=" + mL.ladoSaque);
mL._punto("A", "prueba");
ok("dentro del juego el lado alterna (2º punto desde el izquierdo)",
   mL.ladoSaque === -1, "lado=" + mL.ladoSaque);
mL._punto("B", "prueba");
mL._punto("A", "prueba");
mL._punto("A", "prueba");
mL._punto("A", "prueba");                 /* 4-1: juego de 5 puntos (impar) */
ok("el juego 4-1 termina (5 puntos)", mL.marcador.juegos.A === 1,
   JSON.stringify(mL.marcador.juegos));
ok("con juego impar, el siguiente empieza de nuevo en el derecho",
   mL.ladoSaque === 1, "lado=" + mL.ladoSaque);
/* 6-6: el desempate abre por el derecho y después alterna cada punto. */
mL.marcador.juegos.A = 5; mL.marcador.juegos.B = 6;
mL.marcador.puntos.A = 3;
mL._punto("A", "prueba");                 /* → 6-6 */
ok("al llegar a 6-6 el desempate se activa y abre por el derecho",
   mL.marcador.esTieBreak() && mL.ladoSaque === 1,
   "tb=" + mL.marcador.esTieBreak() + " lado=" + mL.ladoSaque);
mL._punto("A", "prueba");                 /* 1er punto del desempate */
ok("el 2º punto del desempate va al izquierdo (bloque FIP)",
   mL.ladoSaque === -1, "lado=" + mL.ladoSaque);

console.log("\n============================================================");
console.log("PADELDS_SAQUE_ROTACION " + OK + " " + (OK + FALLOS));
if (FALLOS) { console.log("FALLOS: " + FALLOS); }
console.log("============================================================");
process.exit(FALLOS ? 1 : 0);
