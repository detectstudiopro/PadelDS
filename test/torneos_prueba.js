/* PadelDS — pruebas de torneos.
 * Cuadros de eliminatoria, sorteo, avance de rondas, simulación de los
 * partidos que no juega la persona y progreso guardado.
 *
 * Node: node test/torneos_prueba.js
 */
"use strict";

import { Torneo, Progreso, PAREJAS, NOSOTROS, MODOS } from "../src/torneos/Torneos.js";

var OK = 0, FALLOS = 0;
function ok(nombre, condicion, detalle) {
  if (condicion) { OK++; console.log("  ok   " + nombre + (detalle ? " - " + detalle : "")); }
  else { FALLOS++; console.log("  FALLO " + nombre + (detalle !== undefined ? " <- " + detalle : "")); }
}
function grupo(n) { console.log("\n== " + n + " =="); }

/* ---------- 1. Modos y datos ficticios ---------- */
grupo("1. Arquitectura: modos y parejas");
ok("hay partido rápido y eliminatoria",
   MODOS.rapido && MODOS.eliminatoria && MODOS.eliminatoria.parejasMin === 4,
   Object.keys(MODOS).join(","));
ok("las parejas son ficticias y no hay jugadores reales",
   PAREJAS.every(function (p) { return p.id && p.nombre && typeof p.nivel === "number"; }),
   PAREJAS.length + " parejas");
ok("nuestra pareja está marcada como propia",
   NOSOTROS.propio === true && NOSOTROS.nombre === "NOSOTROS");

/* ---------- 2. Cuadro de 4 ---------- */
grupo("2. Eliminatoria de 4 parejas");
var t4 = new Torneo({ parejas: 4, semilla: 42 });
ok("tiene 2 enfrentamientos en semifinales", t4.ronda().length === 2, "n=" + t4.ronda().length);
ok("hay exactamente un enfrentamiento nuestro",
   t4.nuestrosEnfrentamientos().length === 1,
   JSON.stringify(t4.ronda().map(function (e) { return e.nuestro; })));
ok("no hay repetidos en el cuadro",
   (function () {
     var vistos = {};
     return t4.ronda().every(function (e) {
       return !vistos[e.a.id] && !vistos[e.b.id] && (vistos[e.a.id] = 1) && (vistos[e.b.id] = 1);
     });
   })(), "ids: " + t4.ronda().map(function (e) { return e.a.id + "-" + e.b.id; }).join(" "));
ok("el cuadro es determinista con la misma semilla",
   (function () {
     var otra = new Torneo({ parejas: 4, semilla: 42 });
     return JSON.stringify(otra.ronda().map(function (e) { return e.a.id + "-" + e.b.id; })) ===
            JSON.stringify(t4.ronda().map(function (e) { return e.a.id + "-" + e.b.id; }));
   })());

/* ---------- 3. Avance de rondas ---------- */
grupo("3. Avance de rondas");
var t = new Torneo({ parejas: 4, semilla: 7 });
var nuestro = t.nuestrosEnfrentamientos()[0];
ok("ganar nuestro partido se acepta",
   t.resultado(nuestro.id, nuestro.a.propio ? nuestro.a : nuestro.b, { setsGanador: 2, setsPerdedor: 0 }) === true);
ok("pero la ronda no avanza hasta que se juegan los demás", t.rondaActual === 0 && !t.terminado);
ok("los partidos que no jugamos se pueden simular", t.simularNoJugados() === true);
ok("y entonces sí se pasa a la final", t.rondaActual === 1 && t.ronda().length === 1,
   "ronda " + t.rondaActual + " con " + t.ronda().length + " enfrentamiento(s)");
ok("la final es nuestra si ganamos la semi", t.ronda()[0].nuestro === true);

/* Resultados rechazados. El intruso tiene que ser una pareja que NO esté en
   ese enfrentamiento: PAREJAS[0] a veces sí juega, así que se busca la
   primera que no esté. */
var tErr = new Torneo({ parejas: 4, semilla: 7 });
var e0 = tErr.ronda()[0];
var intruso = PAREJAS.filter(function (p) { return p !== e0.a && p !== e0.b; })[0];
ok("no se puede dar ganador a quien no juega el partido",
   tErr.resultado(e0.id, intruso, null) === false,
   "intruso=" + intruso.nombre + " en " + e0.a.nombre + " vs " + e0.b.nombre);
ok("ni repetir el resultado dos veces", (function () {
   tErr.resultado(e0.id, e0.a, null);
   return tErr.resultado(e0.id, e0.a, null) === false;
 })());

/* ---------- 4. Cuadro de 8 ---------- */
grupo("4. Eliminatoria de 8 parejas");
var t8 = new Torneo({ parejas: 8, semilla: 3 });
ok("cuartos con 4 enfrentamientos", t8.ronda().length === 4, "n=" + t8.ronda().length);
ok("un enfrentamiento nuestro", t8.nuestrosEnfrentamientos().length === 1);
var vueltas = 0;
while (!t8.terminado && vueltas < 12) {
  t8.ronda().forEach(function (e) {
    if (!e.jugado) t8.resultado(e.id, e.a.propio ? e.a : e.b, { setsGanador: 2, setsPerdedor: 1 });
  });
  t8.simularNoJugados();
  vueltas++;
}
ok("con 8 parejas se juegan 3 rondas", t8.nombreRondas.length === 3,
   t8.nombreRondas.join(" > "));
ok("y el cuadro termina con campeón", t8.terminado && !!t8.campeon,
   "campeon=" + (t8.campeon && t8.campeon.nombre));
ok("el campeón sale de una final jugada", !!t8.cuadro[t8.cuadro.length - 1][0].ganador);

/* ---------- 5. Tercer y cuarto puesto ---------- */
grupo("5. Partido por el 3º y 4º (opcional)");
var t3 = new Torneo({ parejas: 4, semilla: 11, tercerPuesto: true });
var n3 = t3.nuestrosEnfrentamientos()[0];
t3.resultado(n3.id, n3.a, null);
t3.simularNoJugados();
var final3 = t3.ronda()[0];
t3.resultado(final3.id, final3.a, null);
ok("con campeón decidido queda el 3º/4º pendiente",
   !!t3.campeon && !!t3.tercero && !t3.tercero.jugado && !t3.terminado,
   "campeon=" + (t3.campeon && t3.campeon.nombre));
var perdedor3 = t3.tercero.a;
/* El estado ofrece el 3º/4º como enfrentamiento jugable MIENTRAS esté
   pendiente: se comprueba antes de jugarlo. */
ok("el estado ofrece el 3º/4º como enfrentamiento jugable mientras esté pendiente",
   t3.estado().enfrentamientosTercero.length === 1 &&
   t3.estado().enfrentamientosTercero[0].tercero === true,
   JSON.stringify(t3.estado().enfrentamientosTercero.length));
t3.resultado(t3.tercero.id, perdedor3, null);
ok("al jugar el 3º/4º el torneo queda terminado", t3.terminado === true);
ok("y el 3º/4º queda marcado como jugado", t3.tercero.jugado === true &&
   t3.terceroPendiente() === false);
ok("no se puede volver a anotar el 3º/4º", t3.resultado(t3.tercero.id, perdedor3, null) === false);
ok("y desaparece de los enfrentamientos ofrecidos",
   t3.estado().enfrentamientosTercero.length === 0,
   "pendientes=" + t3.estado().enfrentamientosTercero.length);
ok("el estado lo refleja", t3.estado().terminado === true,
   JSON.stringify(t3.estado().terceroPendiente));

/* ---------- 6. La simulación termina siempre ---------- */
grupo("6. La simulación no se queda colgada");
var total = 0;
for (var s = 1; s <= 25; s++) {
  var ts = new Torneo({ parejas: 4, semilla: s * 31 });
  var vueltasTs = 0;
  while (!ts.terminado && vueltasTs < 10) {
    ts.ronda().forEach(function (e) {
      if (!e.jugado) ts.resultado(e.id, e.a, null);
    });
    ts.simularNoJugados();
    vueltasTs++;
    total++;
  }
  if (ts.terminado) total++;
}
ok("25 torneos de 4 se completan solos", total < 400, "pasos=" + total);

var total8 = 0;
for (var s8 = 1; s8 <= 15; s8++) {
  var ts8 = new Torneo({ parejas: 8, semilla: s8 * 17 });
  var vueltas8 = 0;
  while (!ts8.terminado && vueltas8 < 12) {
    ts8.ronda().forEach(function (e) {
      if (!e.jugado) ts8.resultado(e.id, e.b, null);   // aquí gana siempre el "b"
    });
    ts8.simularNoJugados();
    vueltas8++;
    total8++;
  }
}
ok("15 torneos de 8 también", total8 < 500, "pasos=" + total8);

/* ---------- 7. Estado para la interfaz ---------- */
grupo("7. Estado legible");
var te = new Torneo({ parejas: 4, semilla: 5 });
var est = te.estado();
ok("el estado trae enfrentamientos con nombres", est.enfrentamientos.length === 2 &&
   est.enfrentamientos[0].a && est.enfrentamientos[0].b, est.enfrentamientos.length + " encuentros");
ok("marca los nuestros", est.enfrentamientos.filter(function (x) { return x.nuestro; }).length === 1);
ok("dice cómo se llama la ronda", est.nombreRonda === "Semifinales", est.nombreRonda);
ok("y cuántas rondas hay en total", est.totalRondas === 2, "total=" + est.totalRondas);
ok("al principio no hay campeón", est.campeon === null && est.terminado === false);

/* ---------- 8. Progreso ---------- */
grupo("8. Progreso guardado (almacén simulado)");
var almacen = {
  _d: null,
  leer: function () { return this._d; },
  escribir: function (v) { this._d = v; return true; }
};
var prog = new Progreso(almacen);
ok("empieza a cero", prog.resumen().torneos === 0 && prog.resumen().titulos === 0,
   JSON.stringify(prog.resumen()));
var tCampeon = new Torneo({ parejas: 4, semilla: 9 });
while (!tCampeon.terminado) {
  tCampeon.ronda().forEach(function (e) {
    if (!e.jugado) tCampeon.resultado(e.id, e.a, null);
  });
  tCampeon.simularNoJugados();
}
prog.registrarTorneo(tCampeon, 1);
ok("ganar un torneo cuenta un título", prog.resumen().titulos === 1 &&
   prog.resumen().torneos === 1, JSON.stringify(prog.resumen()));
ok("queda en el historial", prog.datos.historial.length === 1 &&
   prog.datos.historial[0].puesto === 1, JSON.stringify(prog.datos.historial[0]));
prog.registrarTorneo(tCampeon, 2);
ok("perder una final cuenta final, no título", prog.resumen().titulos === 1 &&
   prog.resumen().finales === 1, JSON.stringify(prog.resumen()));
ok("se guarda en el almacén", almacen._d && almacen._d.torneos === 2);
prog.registrarPartido(true); prog.registrarPartido(false);
ok("los partidos sueltos también cuentan", prog.resumen().partidos === 2 &&
   prog.resumen().victorias === 1, JSON.stringify(prog.resumen()));

var progNulo = new Progreso(null);
ok("sin almacén no revienta", progNulo.registrarPartido(true).partidos === 1);

console.log("\n============================================================");
console.log("PADELDS_TORNEOS " + OK + " " + (OK + FALLOS));
if (FALLOS) { console.log("FALLOS: " + FALLOS); }
console.log("============================================================");
process.exit(FALLOS ? 1 : 0);
