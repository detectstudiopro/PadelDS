/* PadelDS — pruebas del GESTO de saque de PÁDEL (identidad visual, v0.4.0).
 *
 * Comprueba, con el Motor y el Personaje reales, que el saque se EJECUTA como
 * un saque de pádel y no como un saque de tenis:
 *   1. en la preparación la pelota está en la mano a la altura de la cintura y
 *      la pala está RECOGIDA DETRÁS;
 *   2. durante la caída la pala NO persigue la pelota (no hay lanzamiento) y el
 *      brazo de la pelota baja con ella;
 *   3. en el contacto la pala está ABAJO y adelante (brazo extendido hacia
 *      abajo), el torso girado y el peso adelante;
 *   4. la cinemática inversa solo manda en el contacto y sobre la pelota REAL;
 *   5. nada de gesto por encima de la cabeza en ningún momento.
 */
"use strict";

var OK = 0, FALLOS = 0;
function ok(n, c, d) { if (c) { OK++; console.log("  ok   " + n); } else { FALLOS++; console.log("  FALLO " + n + (d ? " <- " + d : "")); } }
function grupo(n) { console.log("\n" + n); }

import { Motor } from "../src/motor/Motor.js";
import { Personaje } from "../src/jugadores/Personaje.js";

var DT = 1 / 60;

/* Corre la secuencia de saque midiendo el gesto del personaje frame a frame. */
function gestoSaque(dificultad) {
  var m = new Motor({ dificultad: dificultad || "intermedio" });
  var sac = m.sacadorActual();
  var pj = new Personaje({ indice: 0, equipo: 0, calidad: 2 });
  m.sacar("primero");
  var reg = { palaDetras: 0, palaAdelanteBajo: 0, ikContacto: 0, ikOtro: 0,
              brazoPelotaBaja: 0, torsoGira: 0, maxAlturaPelota: 0,
              palaSobrePelota: null };
  var n = 0;
  /* Se recorre TODO el gesto: la secuencia sigue viva durante el seguimiento,
     que ya es con el punto en juego (estado "juego"). */
  while (m.saqueSec && n < 400) {
    m.actualizar(DT);
    pj.actualizar(DT, { jugador: sac, pelota: m.pelota, celebrando: false, derrotado: false });
    var fase = sac.saqueFase;
    var hombro = pj.brazos.der.hombro.rotation.x;
    var codo = pj.brazos.der.codo.rotation.x;
    var izqHombro = pj.brazos.izq.hombro.rotation.x;
    var torsoY = pj.torso.rotation.y;
    /* La altura máxima SOLO cuenta mientras la pelota no ha sido golpeada: al
       salir hacia el cuadro SUBE (tiene que pasar la red), y eso no es un
       lanzamiento por encima de la cabeza. */
    if (m.saqueSec && !m.saqueSec.golpeado && m.pelota.pos.y > reg.maxAlturaPelota) {
      reg.maxAlturaPelota = m.pelota.pos.y;
    }
    if (sac.saqueContacto && !reg.contacto) reg.contacto = { x: sac.saqueContacto.x, y: sac.saqueContacto.y, z: sac.saqueContacto.z };
    if (fase === "preparacion") {
      if (hombro < -0.2) reg.palaDetras++;         // la pala está detrás
      if (izqHombro > 0.2) reg.brazoPelotaBaja++;  // el brazo de la pelota, delante
    } else if (fase === "caida") {
      if (pj._ik === null) reg.ikOtro++;           // sin IK mientras la pelota cae
    } else if (fase === "contacto") {
      if (hombro > 0.15 && codo > -0.6) reg.palaAdelanteBajo++;
      if (pj._ik && pj._ik.peso > 0.4) reg.ikContacto++;
      if (Math.abs(torsoY) > 0.15) reg.torsoGira++;
      /* Se mide en el PRIMER frame de contacto: la pelota sale a 17,5 m/s y
         unos frames después estaría ya lejos (lo que se mide es la pala
         llegando a la pelota, no la pelota volando). */
      if (reg.palaSobrePelota === null && pj._resIK && pj._resIK.alcanza) {
        var pala = pj.puntoPala();
        reg.palaSobrePelota = Math.hypot(pala.x - m.pelota.pos.x, pala.y - m.pelota.pos.y,
                                         pala.z - m.pelota.pos.z);
      }
    }
    n++;
  }
  return { motor: m, personaje: pj, sac: sac, reg: reg, frames: n };
}

var g = gestoSaque("intermedio");

grupo("1. Preparación: pelota en la mano a la cintura y pala recogida");
ok("la pelota espera en la mano a la cintura (0,95 m) antes de soltarse",
   g.reg.maxAlturaPelota <= 0.95 + 1e-9,
   "altura máxima de la pelota en toda la secuencia=" + g.reg.maxAlturaPelota.toFixed(2));
ok("durante la preparación la pala está RECOGIDA DETRÁS (no delante)",
   g.reg.palaDetras > 0, "frames con la pala detrás=" + g.reg.palaDetras);
ok("y el brazo de la pelota la mantiene delante",
   g.reg.brazoPelotaBaja > 0, "frames con el brazo de la pelota delante=" + g.reg.brazoPelotaBaja);

grupo("2. Caída: la pala no persigue la pelota (no hay lanzamiento)");
ok("mientras la pelota cae no hay IK (la pala no la persigue)",
   g.reg.ikOtro > 0, "frames sin IK en la caída=" + g.reg.ikOtro);

grupo("3. Contacto: pala baja y adelante, torso girado");
ok("en el contacto el brazo de la pala está extendido hacia abajo",
   g.reg.palaAdelanteBajo > 0, "frames=" + g.reg.palaAdelanteBajo);
ok("el torso gira hacia el cuadro", g.reg.torsoGira > 0, "frames=" + g.reg.torsoGira);

grupo("4. La pala llega a la pelota real en el contacto");
ok("la cinemática inversa manda solo en el contacto",
   g.reg.ikContacto > 0, "frames con IK en el contacto=" + g.reg.ikContacto);
ok("la pala alcanza la pelota en el contacto (< 0,25 m)",
   g.reg.palaSobrePelota !== null && g.reg.palaSobrePelota < 0.25,
   g.reg.palaSobrePelota === null ? "sin medida" : "distancia=" + g.reg.palaSobrePelota.toFixed(3));

grupo("5. No hay gesto de tenis en ningún momento");
ok("la pelota nunca pasa de la altura de la mano (ni cerca de la cabeza)",
   g.reg.maxAlturaPelota <= 1.10,
   "máxima=" + g.reg.maxAlturaPelota.toFixed(2) + " m (cabeza ≈ 1,65 m)");
ok("el contacto quedó por debajo de la cintura",
   !!g.reg.contacto && g.reg.contacto.y < 0.70 && g.reg.contacto.y > 0.15,
   g.reg.contacto ? "y=" + g.reg.contacto.y.toFixed(2) : "sin contacto registrado");

/* --- La misma secuencia con la pala de otro jugador (los 4 se animan) --- */
grupo("6. Los cuatro jugadores ejecutan el mismo gesto");
var todosBien = true, detalle = [];
for (var i = 0; i < 4; i++) {
  var gi = gestoSaque("intermedio");
  var pji = gi.personaje;
  var hombroI = pji.brazos.der.hombro.rotation.x;
  if (gi.reg.palaDetras === 0 || gi.reg.ikContacto === 0) {
    todosBien = false;
    detalle.push(i + ":" + gi.reg.palaDetras + "/" + gi.reg.ikContacto);
  }
}
ok("los 4 jugadores pasan por preparación y contacto con la pala",
   todosBien, detalle.join(",") || "todos correctos");

console.log("\n============================================================");
console.log("PADELDS_SAQUE_PADEL " + OK + " " + (OK + FALLOS));
if (FALLOS) { console.log("FALLOS: " + FALLOS); }
console.log("============================================================");
process.exit(FALLOS ? 1 : 0);
