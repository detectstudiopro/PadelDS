/* PadelDS — pruebas de reglamento y puntuación (Node, sin navegador). */
"use strict";
var OK = 0, FALLOS = 0;
function ok(n, c, d) { if (c) { OK++; console.log("  ok   " + n); } else { FALLOS++; console.log("  FALLO " + n + (d ? " <- " + d : "")); } }
function grupo(n) { console.log("\n" + n); }

import { Marcador } from "../src/reglas/Marcador.js";
import { Reglamento } from "../src/reglas/Reglamento.js";

grupo("1. Secuencia clásica de puntos");
var m = new Marcador();
ok("empieza en 0-0", m.textoPunto("A") === "0" && m.textoPunto("B") === "0", m.texto());
m.punto("A"); ok("15-0", m.textoPunto("A") === "15");
m.punto("A"); ok("30-0", m.textoPunto("A") === "30");
m.punto("A"); ok("40-0", m.textoPunto("A") === "40");
var r = m.punto("A");
ok("juego para A", r.tipo === "juego" && r.equipo === "A", JSON.stringify(r));
ok("los puntos vuelven a 0", m.textoPunto("A") === "0" && m.juegos.A === 1, m.texto());

grupo("2. Iguales y ventaja");
var m2 = new Marcador();
m2.puntos.A = 3; m2.puntos.B = 3;
ok("40-40 se lee 'IGS'", m2.textoPunto("A") === "IGS", m2.texto());
var v = m2.punto("A");
ok("tras punto de A: ventaja A", v.tipo === "ventaja" && v.equipo === "A" && m2.textoPunto("A") === "VENT", JSON.stringify(v));
var v2 = m2.punto("B");
ok("el contrario iguala", v2.tipo === "iguales" && m2.textoPunto("A") === "IGS", JSON.stringify(v2));
var v3 = m2.punto("B");
ok("la ventaja pasa a B", v3.tipo === "ventaja" && v3.equipo === "B", JSON.stringify(v3));
var v4 = m2.punto("B");
ok("B gana el juego", v4.tipo === "juego" && v4.equipo === "B", JSON.stringify(v4));
ok("marcador 0-1 en juegos", m2.juegos.B === 1 && m2.juegos.A === 0, m2.texto());

grupo("3. Punto de oro");
var m3 = new Marcador({ puntoDeOro: true });
m3.puntos.A = 3; m3.puntos.B = 3;
var g = m3.punto("B");
ok("el punto tras 40-40 gana el juego directamente", g.tipo === "juego" && g.equipo === "B", JSON.stringify(g));
ok("y no hay ventaja", m3.ventaja === null, "ventaja=" + m3.ventaja);

grupo("4. Set y partido");
var m4 = new Marcador({ setsAGanar: 2 });
var ultimo = null;
for (var i = 0; i < 6; i++) { m4.puntos.A = 3; ultimo = m4.punto("A"); }
ok("con 6-0 se gana el set", ultimo.tipo === "set" && ultimo.equipo === "A", JSON.stringify(ultimo));
ok("y el set queda anotado", m4.sets.A === 1 && m4.juegos.A === 0, m4.texto());
ultimo = null;
for (var j = 0; j < 6; j++) { m4.puntos.A = 3; ultimo = m4.punto("A"); }
ok("el segundo set gana el partido", ultimo.tipo === "partido" && ultimo.equipo === "A", JSON.stringify(ultimo));
ok("queda marcado como terminado", m4.terminado === true && m4.ganador === "A", JSON.stringify({ t: m4.terminado, g: m4.ganador }));
var ignorado = m4.punto("A");
ok("los puntos tras el final se ignoran", ignorado.ignorado === true, JSON.stringify(ignorado));

grupo("5. Un set no se gana con 6-5");
var m5 = new Marcador();
/* A se pone 6-5: falta un juego más, el set no puede cerrarse. */
for (var k = 0; k < 5; k++) { m5.puntos.A = 3; m5.punto("A"); m5.puntos.B = 3; m5.punto("B"); }
m5.puntos.A = 3; var quinto = m5.punto("A");
ok("con 6-5 el set continúa", quinto.tipo === "juego" && m5.juegos.A === 6 && m5.sets.A === 0, JSON.stringify(quinto));
m5.puntos.A = 3; var acaba = m5.punto("A");
ok("el 7-5 sí gana el set", acaba.tipo === "set" && acaba.equipo === "A", JSON.stringify(acaba));

grupo("6. Saques en dobles: alternancia");
var m6 = new Marcador();
ok("empieza sacando el jugador 1 de A", m6.saque.equipo === "A" && m6.saque.jugador === 0, JSON.stringify(m6.saque));
m6.puntos.A = 3; m6.punto("A");
ok("el saque alterna de pareja cada juego (ya no lo conserva quien gana)",
   m6.saque.equipo === "B" && m6.saque.jugador === 0, JSON.stringify(m6.saque));
m6.puntos.B = 3; m6.punto("B");
ok("el segundo juego de A lo saca su jugador 2 (orden del set)",
   m6.saque.equipo === "A" && m6.saque.jugador === 1, JSON.stringify(m6.saque));

grupo("7. Cuadro de saque");
var reg = new Reglamento();
var c1 = reg.cuadroSaqueValido({ x: 4, z: -2 }, 1, "A");
ok("saque cruzado correcto", c1.valida === true, JSON.stringify(c1));
var c2 = reg.cuadroSaqueValido({ x: 4, z: 2 }, 1, "A");
ok("al cuadro propio es falta", c2.valida === false && c2.motivo === "cuadro", JSON.stringify(c2));
var c3 = reg.cuadroSaqueValido({ x: 9, z: -2 }, 1, "A");
ok("fuera del fondo es falta", c3.valida === false && c3.motivo === "fuera", JSON.stringify(c3));

grupo("8. Altura del saque");
ok("mano por debajo de la cintura, válido", reg.alturaSaqueValida(0.9, 1.0) === true);
ok("mano por encima, falta", reg.alturaSaqueValida(1.2, 1.0) === false);

grupo("9. Bote válido o no");
ok("bote dentro es válido", reg.boteValido({ x: 5, z: 1 }, false, 0).valida === true);
ok("bote fuera de la pista no vale", reg.boteValido({ x: 11, z: 1 }, false, 0).valida === false);
ok("bote tras tocar la red no vale", reg.boteValido({ x: 5, z: 1 }, true, 0).valida === false);

grupo("10. Quién gana el punto");
var g1 = reg.punto({ saca: "A", faltaSaque: true, dobleFalta: false, ultimoGolpeo: "A" });
ok("falta de saque: punto del receptor", g1.equipo === "B" && g1.motivo === "falta de saque", JSON.stringify(g1));
var g2 = reg.punto({ saca: "A", faltaSaque: true, dobleFalta: true, ultimoGolpeo: "A" });
ok("doble falta: punto del receptor", g2.equipo === "B" && g2.motivo === "doble falta", JSON.stringify(g2));
var g3 = reg.punto({ ultimoGolpeo: "A", tocoRed: true, boteEsPrimero: true });
ok("pelota a la red: punto del rival", g3.equipo === "B", JSON.stringify(g3));
var g4 = reg.punto({ ultimoGolpeo: "B", boteEsPrimero: true, bote: { x: 5, z: 1 }, rebotesParedAntes: 1 });
ok("bote válido tras cristal: el punto continúa", g4 === null, JSON.stringify(g4));
var g5 = reg.punto({ ultimoGolpeo: "B", boteEsPrimero: true, bote: { x: 12, z: 1 }, rebotesParedAntes: 0 });
ok("pelota fuera: punto del rival", g5.equipo === "A" && g5.motivo === "pelota fuera", JSON.stringify(g5));
var g6 = reg.punto({ ultimoGolpeo: "B", boteEsPrimero: false });
ok("pelota al suelo sin botar: punto del rival", g6.equipo === "A", JSON.stringify(g6));

console.log("\n============================================================");
console.log("PADELDS_REGLAS " + OK + " " + (OK + FALLOS));
if (FALLOS) { console.log("FALLOS: " + FALLOS); }
console.log("============================================================");
process.exit(FALLOS ? 1 : 0);
