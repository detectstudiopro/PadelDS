/* PadelDS — prueba de las TRANSICIONES y la recuperación (Fase 5).
 *
 * Comprueba, en Node y sin navegador, que:
 *   1. tras el contacto hay una fase de RECUPERACIÓN reconocible (la pala se
 *      recoge hacia la espera) antes de volver a la locomoción;
 *   2. las repeticiones GRABAN el gesto de cada jugador y lo devuelven, así que
 *      la repetición muestra los golpes reales del punto (antes no);
 *   3. el estado de repetición interpola el gesto sin saltos.
 */
"use strict";

import { Personaje } from "../src/jugadores/Personaje.js";
import { Jugador } from "../src/jugadores/Jugador.js";
import { Pelota } from "../src/fisica/Pelota.js";
import { Repeticiones, MAX_FRAMES } from "../src/motor/Repeticiones.js";

var OK = 0, FALLOS = 0;
function ok(n, c, d) { if (c) { OK++; console.log("  ok   " + n); } else { FALLOS++; console.log("  FALLO " + n + (d ? " <- " + d : "")); } }
function grupo(n) { console.log("\n" + n); }

/* ---------- 1. Recuperación tras el contacto ---------- */
grupo("1. Tras el contacto hay recuperación, no un corte");

var jr = new Jugador("A1", "A1", "A", { x: -3, z: 0 });
var pr = new Pelota(-2.2, 1.0, 0);
pr.viva = true;
var pj = new Personaje({ indice: 0, equipo: 0, calidad: 2 });
pj.actualizar(1 / 60, { jugador: jr, pelota: pr });
jr.golpear(pr, "plano", 16);
/* Llevar el gesto hasta el contacto real, como hace el motor: jugador y
   personaje avanzan juntos (si no, el personaje nunca ve el swing). */
var pasosC = 0, contactado = false;
while (pasosC < 60) {
  jr.actualizar(1 / 60);
  pj.actualizar(1 / 60, { jugador: jr, pelota: pr });
  pasosC++;
  if (!contactado && jr.enContacto(pr)) { jr.aplicarGolpeSiPosible(pr); contactado = true; }
  else if (contactado && pj._accion !== "golpe") break;
}
ok("justo después del contacto el personaje está en recuperación",
   pj._accion === "recupera", "accion=" + pj._accion + " tras " + pasosC + " frames");

/* La pala debe ir bajando/recogiéndose: comparar dos momentos */
var mano1 = pj.puntoPala().clone();
var vioCambio = false;
for (var i = 0; i < 40; i++) {
  jr.actualizar(1 / 60);
  pj.actualizar(1 / 60, { jugador: jr, pelota: pr });
  if (pj._accion === "recupera" && pj.puntoPala().distanceTo(mano1) > 0.02) vioCambio = true;
  if (pj._accion === "espera") break;
}
ok("la pala se recoge durante la recuperación (no se queda clavada)",
   vioCambio === true, "accion=" + pj._accion + " tras " + i + " frames");
ok("y al final se vuelve a la locomoción normal",
   pj._accion === "espera", "accion=" + pj._accion);

/* ---------- 2. Las repeticiones guardan el gesto ---------- */
grupo("2. La repetición graba y devuelve los golpes");

var rep = new Repeticiones({ lentitud: 0.35 });
rep.empezar({ saque: { equipo: "A", jugador: 1 }, marcador: "0-0" });
for (var g = 0; g < 60; g++) {
  /* El jugador 1 está golpeando en los frames 10-20 (swing en cuenta atrás) */
  var sw = (g >= 10 && g <= 20) ? 0.28 - (g - 10) * 0.016 : 0;
  rep.grabar({
    pelota: { x: -2 + g * 0.1, y: 1 + g * 0.02, z: 0 },
    jugadores: [
      { x: -3, z: -2, swing: sw, tipoGolpe: g >= 10 && g <= 20 ? "remate" : null },
      { x: -3, z: 2, swing: 0, tipoGolpe: null },
      { x: 3, z: -2, swing: 0, tipoGolpe: null },
      { x: 3, z: 2, swing: 0, tipoGolpe: null }
    ],
    marcador: "0-0"
  });
}
ok("cada frame guarda el gesto de los 4 jugadores",
   rep.frames[10].s.length === 4 && rep.frames[10].s[0][0] > 0 && rep.frames[10].s[0][1] === "remate",
   JSON.stringify(rep.frames[10].s[0]));
ok("los frames sin gesto guardan swing 0 y tipo null",
   rep.frames[0].s[0][0] === 0 && rep.frames[0].s[0][1] === null,
   JSON.stringify(rep.frames[0].s[0]));

var e15 = rep.estadoEn(15 / 60);            // frame 15: en pleno remate
ok("el estado en el instante del golpe trae el swing",
   e15.s && e15.s[0][0] > 0 && e15.s[0][1] === "remate",
   JSON.stringify(e15.s[0]));
var e0 = rep.estadoEn(0);
ok("el estado inicial no trae gesto", e0.s && e0.s[0][0] === 0 && e0.s[0][1] === null,
   JSON.stringify(e0.s[0]));

/* ---------- 3. La repetición anima el golpe de verdad ---------- */
grupo("3. Con el gesto grabado, el personaje golpea en la repetición");

var pj3 = new Personaje({ indice: 0, equipo: 0, calidad: 2 });
var j3 = new Jugador("A1", "A1", "A", { x: -3, z: -2 });
var pelFalsa = { pos: { x: -2, y: 1, z: 0 } };
pj3.actualizar(1 / 60, { jugador: j3, pelota: pelFalsa });
/* Darle el gesto grabado (frame 12 del ejemplo de arriba) */
var gesto = rep.frames[12].s[0];
j3.swing = gesto[0];
j3.tipoGolpe = gesto[1];
pj3.actualizar(1 / 60, { jugador: j3, pelota: pelFalsa });
ok("el personaje entra en acción de golpe con el gesto grabado",
   pj3._accion === "golpe" && pj3._golpeTipo === "remate",
   "accion=" + pj3._accion + " golpe=" + pj3._golpeTipo);

/* Y sin gesto (los frames de espera) debe estar en locomoción */
var pj4 = new Personaje({ indice: 1, equipo: 0, calidad: 2 });
var j4 = new Jugador("A2", "A2", "A", { x: -3, z: 2 });
pj4.actualizar(1 / 60, { jugador: j4, pelota: pelFalsa });
var sinGesto = rep.frames[0].s[1];
j4.swing = sinGesto[0];
j4.tipoGolpe = sinGesto[1];
pj4.actualizar(1 / 60, { jugador: j4, pelota: pelFalsa });
ok("sin gesto grabado el personaje anima la locomoción",
   pj4._accion !== "golpe", "accion=" + pj4._accion);

console.log("\n============================================================");
console.log("PADELDS_TRANSICIONES " + OK + " " + (OK + FALLOS));
if (FALLOS) { console.log("FALLOS: " + FALLOS); }
console.log("============================================================");
process.exit(FALLOS ? 1 : 0);
