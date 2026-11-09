/* PadelDS — pruebas del GESTO DE SAQUE DE PÁDEL (v0.4.0).
 *
 * El saque es una SECUENCIA con un solo reloj, compartida por el botón/Espacio
 * (main.servir) y la IA (_saqueIA), que llaman a la MISMA Motor.sacar:
 *
 *   preparación  la pelota espera EN LA MANO, a la altura de la cintura.
 *   caída        se SUELTA y baja con la física real (gravedad + rebote 0,72).
 *   contacto     la pala conecta DESPUÉS DEL BOTE, con la pelota subiendo y por
 *                debajo de la cintura, como manda el reglamento del pádel.
 *   seguimiento  la pala continúa y el gesto termina.
 *
 * Lo que se comprueba:
 *   1. sacar() arranca la secuencia SIN lanzar la pelota (pose de saque activa)
 *   2. una segunda llamada no reinicia el gesto
 *   3. la pelota CAE desde la mano (no hay lanzamiento por encima de la cabeza)
 *   4. la pelota BOTA en el suelo durante el saque (física real)
 *   5. el contacto es DESPUÉS del bote y a la altura reglamentaria
 *   6. la pelota sale hacia el cuadro de recepción con la física de siempre
 *   7. el gesto termina limpio (sin swing ni tipo de golpe colgados)
 *   8. la IA recorre la MISMA secuencia (timeline única)
 *   9. un punto forzado a mitad del gesto lo anula sin dejar restos
 */
"use strict";

var OK = 0, FALLOS = 0;
function ok(n, c, d) { if (c) { OK++; console.log("  ok   " + n); } else { FALLOS++; console.log("  FALLO " + n + (d ? " <- " + d : "")); } }
function grupo(n) { console.log("\n" + n); }

import { Motor } from "../src/motor/Motor.js";

var DT = 1 / 60;

/* Avanza n frames por el bucle real del motor. */
function frames(m, n) {
  for (var i = 0; i < n; i++) m.actualizar(DT);
}

/* Corre la secuencia completa anotando la trayectoria de la pelota. */
function secuencia(m) {
  var tray = [], n = 0;
  while (m.estado === "saque" && n < 400) {
    m.actualizar(DT);
    tray.push({
      t: m.saqueSec ? m.saqueSec.t : null,
      fase: m.sacadorActual().saqueFase,
      y: m.pelota.pos.y,
      vy: m.pelota.vel.y,
      rebotes: m.pelota.rebotes,
      vh: Math.hypot(m.pelota.vel.x, m.pelota.vel.z)
    });
    n++;
  }
  return { trayectoria: tray, framesAlContacto: n };
}

/* --- 1. Arranque ------------------------------------------------------- */
grupo("1. sacar() arranca la secuencia sin lanzar la pelota");
var m = new Motor({ dificultad: "intermedio" });
var sac = m.sacadorActual();
var arrancado = m.sacar("primero");
ok("sacar() acepta el saque", arrancado === true, "estado=" + m.estado);
ok("la pelota NO sale todavía (seguimos en saque)", m.estado === "saque", m.estado);
ok("la secuencia está en marcha", !!m.saqueSec && m.saqueSec.t === 0,
   m.saqueSec ? "t=" + m.saqueSec.t : "sin secuencia");
ok("el sacador ejecuta el gesto con la pose de saque",
   sac.tipoGolpe === "saque" && sac.swing === sac.swDura,
   "tipoGolpe=" + sac.tipoGolpe + " swing=" + sac.swing.toFixed(3));
var dm = Math.hypot(m.pelota.pos.x - sac.pos.x, m.pelota.pos.z - sac.pos.z);
ok("la pelota espera en su MANO, a la altura de la cintura (0,95 m)",
   Math.abs(m.pelota.pos.y - 0.95) < 1e-9 && dm < 0.5 && m.pelota.viva === true,
   "y=" + m.pelota.pos.y.toFixed(2) + " d=" + dm.toFixed(2) + " viva=" + m.pelota.viva);
ok("tras la preparación la fase sigue siendo de espera en la mano",
   (function () { frames(m, 20); return sac.saqueFase === "preparacion"; })(),
   sac.saqueFase);

/* --- 1b. Posición REGLAMENTARIA del sacador ---------------------------- */
grupo("1b. el sacador saca desde DETRÁS de la línea de fondo");
var mPos = new Motor({ dificultad: "intermedio" });
mPos.nuevoPunto();
var sacPos = mPos.sacadorActual();
ok("quien saca está en su zona de saque, detrás del centro del campo (x ≤ −9 m)",
   sacPos.pos.x <= -9, "x=" + sacPos.pos.x.toFixed(2) + " (antes sacaba desde x = −6)");
ok("y delante del cristal (x ≥ −10,26 m), no dentro de la grada",
   sacPos.pos.x >= -10.26, "x=" + sacPos.pos.x.toFixed(2));
ok("el saque se ejecuta desde ahí (contacto junto al sacador)",
   (function () {
     var g = 0; while (mPos.preparando && g < 400) { mPos.actualizar(1 / 60); g++; }
     mPos.sacar("primero");
     var a = 0; while (mPos.estado === "saque" && a < 900) { mPos.actualizar(1 / 60); a++; }
     var c = sacPos.saqueContacto;
     return !!c && c.x < -9;
   })(), "contacto en x=" + (sacPos.saqueContacto || { x: 0 }).x.toFixed(2));
var parejaPos = mPos.jugadores.filter(function (j) {
  return j.equipo === sacPos.equipo && j !== sacPos;
})[0];
ok("la pareja del sacador espera cerca de la red, no en el fondo",
   parejaPos.pos.x > -8.5 && parejaPos.pos.x < -5,
   "pareja " + parejaPos.id + " x=" + parejaPos.pos.x.toFixed(2));
/* La persona puede mover al sacador DESPUÉS de colocado (no hay arrastre). */
var mPos2 = new Motor({ dificultad: "intermedio" });
mPos2.nuevoPunto();
var jPos2 = mPos2.controlado;
var xAntes = jPos2.pos.x;
mPos2._intencion = { dx: 1, dz: 0, golpe: false, remate: false };
for (var fPos = 0; fPos < 30; fPos++) mPos2.actualizar(1 / 60);
ok("y la persona puede mover al sacador tras colocarlo (no está clavado)",
   jPos2.pos.x !== xAntes || jPos2.pos.z !== 0,
   "x " + xAntes.toFixed(2) + " -> " + jPos2.pos.x.toFixed(2));
mPos2._intencion = null;
var xSuelta = jPos2.pos.x;
for (var fPos2 = 0; fPos2 < 60; fPos2++) mPos2.actualizar(1 / 60);
ok("sin tocar teclas no se le arrastra de vuelta a su sitio",
   Math.abs(jPos2.pos.x - xSuelta) < 1e-9,
   xSuelta.toFixed(2) + " -> " + jPos2.pos.x.toFixed(2));

/* --- 2. Doble llamada --------------------------------------------------- */
grupo("2. una segunda llamada no reinicia el gesto");
var m2 = new Motor({ dificultad: "intermedio" });
var sac2 = m2.sacadorActual();
var r1 = m2.sacar("primero");
frames(m2, 10);
var r2 = m2.sacar("primero");
ok("la segunda llamada se rechaza", r2 === false, "devuelve=" + r2);
ok("el reloj no se reinicia", !!m2.saqueSec && m2.saqueSec.t >= 10 * DT - 1e-9,
   m2.saqueSec ? "t=" + m2.saqueSec.t.toFixed(3) : "sin secuencia");

/* --- 3. La caída (no hay lanzamiento por encima de la cabeza) ---------- */
grupo("3. la pelota CAE desde la mano: no es un saque de tenis");
frames(m2, 40);            // t ≈ 0,83 s: en plena caída
ok("la fase avanza a caída", sac2.saqueFase === "caida", sac2.saqueFase);
var enCaida = m2.saqueSec ? true : false;
ok("la pelota ya no está en la mano: ha bajado de su altura y cae libre",
   (function () {
     /* Cae en el sitio (un jugador la suelta delante de su pie): lo que
        demuestra que ya no la sostiene la mano es que ha perdido la altura
        de la mano y lleva velocidad propia. */
     var dVert = 0.95 - m2.pelota.pos.y;
     return dVert > 0.1 && Math.hypot(m2.pelota.vel.x, m2.pelota.vel.y, m2.pelota.vel.z) > 0.5;
   })(), "y=" + m2.pelota.pos.y.toFixed(2) + " |v|=" +
       Math.hypot(m2.pelota.vel.x, m2.pelota.vel.y, m2.pelota.vel.z).toFixed(2));
ok("la pelota está bajando (vy < 0) o ya ha botado",
   m2.pelota.vel.y < 0 || m2.pelota.rebotes >= 1,
   "vy=" + m2.pelota.vel.y.toFixed(2) + " rebotes=" + m2.pelota.rebotes);
ok("la pose avanza con el MISMO reloj (swing bajando)",
   sac2.swing < sac2.swDura && sac2.swing > 0, "swing=" + sac2.swing.toFixed(3));

/* --- 4. El bote real durante el saque ---------------------------------- */
grupo("4. la pelota bota en el suelo durante el saque (física real)");
var m4 = new Motor({ dificultad: "intermedio" });
var sac4 = m4.sacadorActual();
m4.sacar("primero");
var s4 = secuencia(m4);
var tBote = null, maxY = 0;
s4.trayectoria.forEach(function (p) {
  if (p.y > maxY) maxY = p.y;
  if (tBote === null && p.rebotes >= 1) tBote = p.t;
});
ok("la pelota botó antes del contacto (bote real en el saque)",
   tBote !== null, "primer bote en t=" + (tBote === null ? "nunca" : tBote.toFixed(2)));
ok("el bote ocurre con la pelota bajando (no es un rebote hacia arriba)",
   (function () {
     var antes = s4.trayectoria.filter(function (p) { return p.rebotes === 0 && p.vy < 0; });
     return antes.length > 0;
   })(), "");
/* No debe existir lanzamiento por encima de la cabeza: la pelota nunca pasa de
   la altura de la mano (0,95 m) con holgura. */
ok("en ningún momento la pelota pasa por encima de la cabeza del jugador",
   maxY <= 0.95 + 0.15, "altura máxima=" + maxY.toFixed(2) + " m");
ok("el gesto dura lo que dura (contacto tras la caída y el bote)",
   s4.framesAlContacto > 60 && s4.framesAlContacto < 180,
   "contacto a los " + s4.framesAlContacto + " frames (" +
   (s4.framesAlContacto / 60).toFixed(2) + " s)");

/* --- 5. El contacto es DESPUÉS del bote y a la altura reglamentaria --- */
grupo("5. el contacto se produce después del bote, a la altura reglamentaria");
var c = s4.trayectoria[s4.trayectoria.length - 1];
var yContacto = sac4.saqueContacto ? sac4.saqueContacto.y : null;
ok("el contacto queda registrado", !!sac4.saqueContacto, JSON.stringify(sac4.saqueContacto));
ok("es DESPUÉS del bote (la pelota ya había rebotado)",
   m4.pelota.rebotes === 0 && c.rebotes >= 0 && tBote !== null && tBote < m4.saqueSec.t,
   "bote a t=" + (tBote === null ? -1 : tBote.toFixed(2)) + ", contacto a t=" + m4.saqueSec.t.toFixed(2));
ok("la altura del contacto está POR DEBAJO de la cintura (≤ 0,70 m)",
   yContacto !== null && yContacto > 0.15 && yContacto <= 0.70,
   "y=" + (yContacto === null ? "?" : yContacto.toFixed(3)));
ok("la pelota sube en el contacto (se golpea hacia arriba, como en pádel)",
   m4.pelota.vel.y > 2, "vy=" + m4.pelota.vel.y.toFixed(2));

/* --- 6. Salida: física de siempre -------------------------------------- */
grupo("6. la pelota sale hacia el cuadro de recepción con la física de siempre");
ok("la pelota sale hacia el campo rival", m4.estado === "juego",
   m4.estado + " (contacto a los " + s4.framesAlContacto + " frames)");
/* La velocidad ya no es un número a ojo (17,5 m/s hacía que la pelota botara
   FUERA de la pista, medido en x = 10,47 m): se CALCULA desde la distancia al
   cuadro de recepción y el tiempo de vuelo, así que sale a ~11 m/s. */
ok("la velocidad es la calculada para botar en el cuadro (≈11 m/s)",
   Math.abs(Math.hypot(m4.pelota.vel.x, m4.pelota.vel.z) - 11) < 1.5,
   "|vh|=" + Math.hypot(m4.pelota.vel.x, m4.pelota.vel.z).toFixed(2));
var vyEsperada = (4.9 * 0.9418 * 0.9418 - yContacto) / 0.9418;
ok("vy recalculada desde la altura real del contacto",
   Math.abs(m4.pelota.vel.y - vyEsperada) < 0.02,
   "vy=" + m4.pelota.vel.y.toFixed(2) + " esperada=" + vyEsperada.toFixed(2));
ok("el motor registra el saque",
   m4.eventos.some(function (e) { return e.tipo === "saque"; }), "");
/* Vuelo medido con física pura: el punto de bote y el tiempo son los de
   siempre (el receptor debe tener tiempo de sobra para colocarse). */
var vueloT = 0, bote = null;
m4.mundo.limpiarSucesos();
while (vueloT < 4 && !bote) {
  m4.mundo.limpiarSucesos();
  m4.pelota.simular(DT, m4.mundo);
  vueloT += DT;
  if (m4.pelota.rebotes >= 1 && bote === null) {
    bote = { x: m4.pelota.pos.x, z: m4.pelota.pos.z, t: vueloT };
  }
}
ok("el saque bota DENTRO del cuadro de recepción (cruzado y antes de la línea)",
   !!bote && bote.x > 0.2 && bote.x < 6.95 && Math.abs(bote.z) < 5,
   bote ? "bote x=" + bote.x.toFixed(2) + " z=" + bote.z.toFixed(2) : "sin bote");
ok("y el bote cae en el cuadro DIAGONAL al saque",
   !!bote && Math.sign(bote.z) === -m4.ladoSaque,
   bote ? "z=" + bote.z.toFixed(2) + " lado=" + m4.ladoSaque : "sin bote");
ok("el receptor tiene tiempo de sobra (vuelo ≥ 0,85 s)",
   !!bote && bote.t >= 0.85, bote ? "t=" + bote.t.toFixed(2) + " s" : "sin bote");

/* --- 7. Fin del gesto --------------------------------------------------- */
grupo("7. el gesto termina limpio");
frames(m4, 60);   // t ≈ 1,6 s + seguimiento
ok("la secuencia termina", m4.saqueSec === null, String(m4.saqueSec));
ok("el sacador queda sin rastro de gesto",
   sac4.swing === 0 && sac4.tipoGolpe === null && sac4.saqueFase === null &&
   sac4.saqueT === null && sac4.saqueContacto === null,
   "swing=" + sac4.swing + " tipo=" + sac4.tipoGolpe + " fase=" + sac4.saqueFase);

/* --- 8. Timeline única: la IA ------------------------------------------ */
grupo("8. la IA saca por la MISMA entrada (timeline única)");
var mi = new Motor({ dificultad: "intermedio" });
mi.cambiarJugador();   // controlamos a A2: el saque de A1 lo tira la IA
var n6 = 0, vioSecuencia = false, vioBote = false;
while (mi.estado !== "juego" && n6 < 600) {
  mi.actualizar(DT);
  if (mi.saqueSec) vioSecuencia = true;
  if (mi.pelota.rebotes >= 1 && mi.estado === "saque") vioBote = true;
  n6++;
}
ok("el punto arranca sin llamar a sacar a mano", mi.estado === "juego",
   "estado=" + mi.estado + " frames=" + n6);
ok("la vimos pasar por la secuencia (mismo reloj que el botón)", vioSecuencia, "");
ok("y también bota la pelota antes del contacto (mismo gesto)", vioBote, "");
frames(mi, 50);
ok("y al terminar no queda nada colgado",
   !mi.saqueSec && mi.sacadorActual().tipoGolpe === null, "");

/* --- 9. Punto forzado a mitad del gesto --------------------------------- */
grupo("9. un punto forzado a mitad del gesto anula la secuencia");
var mf = new Motor({ dificultad: "intermedio" });
var sacF = mf.sacadorActual();
mf.sacar("primero");
frames(mf, 20);   // en plena preparación/caída
ok("la secuencia está en marcha antes del corte",
   !!mf.saqueSec && mf.saqueSec.golpeado === false, "");
mf._punto("B", "prueba");   // se corta el punto antes del contacto
frames(mf, 120);
ok("la secuencia se anula sin haber lanzado la pelota", mf.saqueSec === null,
   String(mf.saqueSec));
ok("el sacador no queda congelado en el gesto",
   sacF.swing === 0 && sacF.tipoGolpe === null && sacF.saqueFase === null &&
   sacF.saqueT === null,
   "swing=" + sacF.swing + " tipo=" + sacF.tipoGolpe + " fase=" + sacF.saqueFase);

console.log("\n============================================================");
console.log("PADELDS_SAQUE_GESTO " + OK + " " + (OK + FALLOS));
if (FALLOS) { console.log("FALLOS: " + FALLOS); }
console.log("============================================================");
process.exit(FALLOS ? 1 : 0);
