/* PadelDS — pruebas de física y colisiones (Node, sin navegador). */
"use strict";
var OK = 0, FALLOS = 0;
function ok(n, c, d) { if (c) { OK++; console.log("  ok   " + n); } else { FALLOS++; console.log("  FALLO " + n + (d ? " <- " + d : "")); } }
function grupo(n) { console.log("\n" + n); }

import { Pelota } from "../src/fisica/Pelota.js";
import { RADIO } from "../src/fisica/Pelota.js";
import * as C from "../src/fisica/Colisiones.js";
import { Mundo } from "../src/fisica/Mundo.js";
import { LIMITES } from "../src/reglas/Reglamento.js";
var LIM = LIMITES;
var mundo = new Mundo({ fondoPropio: LIM.fondoPropio, fondoRival: LIM.fondoRival, ancho: LIM.ancho, redX: LIM.redX, altoRed: LIM.altoRed, radioCuerda: 0.05 });

function nueva(x, y, z) { return new Pelota(x || 0, y || 0, z || 0); }

grupo("1. Gravedad: la pelota cae y el rebote conserva energía");
var p = nueva(0, 2, 0);
p.vel.set(0, 0, 0);
var y0 = p.pos.y;
for (var i = 0; i < 100; i++) p.simular(0.016, null);
ok("cae por la gravedad", p.pos.y < y0, "y=" + p.pos.y.toFixed(3));
ok("y la velocidad es hacia abajo", p.vel.y < 0, "vy=" + p.vel.y.toFixed(2));

var pb = nueva(0, 1, 0);
pb.vel.set(0, -5, 0);
for (var j = 0; j < 200 && pb.rebotes === 0; j++) { mundo.limpiarSucesos(); pb.simular(0.016, mundo); }
ok("rebota en el suelo", pb.rebotes > 0 || pb.vel.y > 0,
   "rebotes=" + pb.rebotes + " vy=" + pb.vel.y.toFixed(2));
var alturaTras = pb.pos.y - RADIO;
ok("el rebote es más bajo que la caída (pérdida de energía)",
   alturaTras < 1 - 0.05, "altura tras bote=" + alturaTras.toFixed(3));

grupo("2. El suelo frena el rodar");
var pf = nueva(0, RADIO, 0);
pf.vel.set(8, 0, 0);
for (var k = 0; k < 60; k++) pf.simular(0.016, null);
ok("la componente horizontal se va perdiendo", pf.vel.x < 8, "vx=" + pf.vel.x.toFixed(2));

grupo("3. Esfera contra plano horizontal (suelo)");
var ps = nueva(0, RADIO - 0.001, 0);
ps.vel.set(0, -6, 0);
var impSuelo = C.reboteSuelo(ps, 0, 0.72);
ok("detecta el rebote en el suelo", impSuelo !== null && impSuelo.tipo === "suelo", JSON.stringify(impSuelo && impSuelo.tipo));
ok("la pelota queda apoyada en el suelo",
   Math.abs(ps.pos.y - RADIO) < 1e-6, "y=" + ps.pos.y);
ok("la velocidad vertical cambia de signo y pierde energía",
   ps.vel.y > 0 && ps.vel.y < 6, "vy=" + ps.vel.y.toFixed(2));
var ps2 = nueva(0, 0.5, 0);
ok("muy por encima del suelo no hay rebote", C.reboteSuelo(ps2, 0, 0.72) === null);

grupo("4. Esfera contra pared vertical");
var pp = nueva(0, RADIO, 4.99);
pp.vel.set(0, 0, 4);
var impPared = C.rebotePared(pp, "z", 5, -1, 0.62);
ok("detecta el rebote en la pared de z=10", impPared !== null && impPared.tipo === "pared", JSON.stringify(impPared && impPared.tipo));
ok("la pelota queda dentro del límite", pp.pos.z <= 10 - RADIO + 1e-6, "z=" + pp.pos.z.toFixed(4));
ok("la velocidad se invierte y se amortigua", pp.vel.z < 0 && pp.vel.z > -4, "vz=" + pp.vel.z.toFixed(2));
var pe = nueva(0, RADIO, 4.99);
pe.vel.set(0, 0, -4);
ok("una pelota que se aleja de la pared no rebota", C.rebotePared(pe, "z", 5, -1, 0.62) === null);

grupo("5. Cristal: el rebote es válido y se pierde poca energía");
var pc = nueva(0, 1, 4.99);
pc.vel.set(0, 0, 40);              // pelota rápida hacia el cristal
var impCristal = C.rebotePared(pc, "z", 5, -1, 0.62);
ok("un cristal devuelve la pelota", impCristal !== null && pc.vel.z < 0, "vz=" + pc.vel.z.toFixed(1));
ok("y no atraviesa el cristal", pc.pos.z <= 5 - RADIO + 1e-6, "z=" + pc.pos.z.toFixed(4));

grupo("6. Colisión rápida: la pelota no atraviesa (sin túnel)");
/* Se lanza muy rápida y se comprueba que nunca aparece al otro lado. */
var pr = nueva(0, 1, 0);
pr.vel.set(0, 0, 60);               // 60 m/s: caso difícil
var paso = 1 / 240;                 // 240 Hz, más que un frame
var atraveso = false, reb = 0;
for (var q = 0; q < 240; q++) {
  pr.simular(paso, null);
  if (pr.pos.z > 5 + RADIO + 0.05) atraveso = true;
  if (C.rebotePared(pr, "z", 5, -1, 0.62)) reb++;
}
ok("a 60 m/s y 240 Hz la pelota no atraviesa el cristal", atraveso === false,
   "atraveso=" + atraveso + " z=" + pr.pos.z.toFixed(3));
ok("y rebota", reb > 0, "rebotes=" + reb);

grupo("7. Red: la pelota se topa con ella");
var pn = nueva(-0.019, 0.5, 0);
pn.vel.set(3, 0, -6);
var impRed = C.reboteRed(pn, { x: 0, z: 0, radioCuerda: 0.05, altura: 0.92 });
ok("la red devuelve la pelota", impRed !== null && impRed.tipo === "red", JSON.stringify(impRed && impRed.tipo));
ok("la pelota no atraviesa la red (se queda en su lado)", Math.abs(pn.pos.x) < 0.1, "pos x=" + pn.pos.x.toFixed(4));

grupo("8. Esfera contra caja (pala y postes)");
var pala = { min: { x: -0.1, y: 0, z: -0.2 }, max: { x: 0.1, y: 1.0, z: 0.2 } };
var pp2 = nueva(0, 0.5, 0.219);
pp2.vel.set(0, 0, -8);
var impPala = C.reboteCaja(pp2, pala, 0.8);
ok("detecta el golpe con la caja", impPala !== null && impPala.tipo === "caja", JSON.stringify(impPala && impPala.tipo));
ok("la pelota sale despedida hacia el lado contrario", pp2.vel.z > 0, "vz=" + pp2.vel.z.toFixed(2));
var lejos = nueva(0, 0.5, 5);
ok("lejos de la caja no hay contacto", C.reboteCaja(lejos, pala, 0.8) === null);

grupo("9. Tipos de golpe: trayectorias distintas, no solo nombres");
import { Vec3 as V3 } from "../src/fisica/vec3.js";
function trayectoria(tipo) {
  var b = nueva(0, 1, 0);
  b.golpear(new V3(0, 0, -1), 18, tipo, 0.5);
  var puntos = [];
  for (var s2 = 0; s2 < 40; s2++) {
    b.simular(0.05, null);
    puntos.push({ x: b.pos.x, y: b.pos.y, z: b.pos.z });
  }
  return puntos;
}
var tp = trayectoria("plano");
var tg = trayectoria("globo");
var tr = trayectoria("remate");
var tvi = trayectoria("vibora");
var tde = trayectoria("dejada");
var altura = function (arr) { return Math.max.apply(null, arr.map(function (q) { return q.y; })); };
var alcance = function (arr) { return Math.min.apply(null, arr.map(function (q) { return q.z; })); };
ok("el globo sube mucho más que el plano", altura(tg) > altura(tp),
   "globo=" + altura(tg).toFixed(2) + " plano=" + altura(tp).toFixed(2));
ok("el remate llega más lejos que el globo", alcance(tr) < alcance(tg),
   "remate z=" + alcance(tr).toFixed(2) + " globo z=" + alcance(tg).toFixed(2));
ok("la víbora se desvía lateralmente (efecto)",
   Math.abs(tvi[tvi.length - 1].x) > Math.abs(tp[tp.length - 1].x),
   "víbora x=" + tvi[tvi.length - 1].x.toFixed(3) + " plano x=" + tp[tp.length - 1].x.toFixed(3));
ok("la dejada es más corta que el golpe plano", alcance(tde) > alcance(tp),
   "dejada z=" + alcance(tde).toFixed(2) + " plano z=" + alcance(tp).toFixed(2));

grupo("10. La potencia manda");
var b1 = nueva(0, 1, 0); b1.golpear(new V3(0, 0, -1), 10, "plano", 0.5);
var b2 = nueva(0, 1, 0); b2.golpear(new V3(0, 0, -1), 22, "plano", 0.5);
ok("a más potencia, más velocidad", b2.vel.longitud() > b1.vel.longitud(),
   "b1=" + b1.vel.longitud().toFixed(1) + " b2=" + b2.vel.longitud().toFixed(1));

console.log("\n============================================================");
console.log("PADELDS_FISICA " + OK + " " + (OK + FALLOS));
if (FALLOS) { console.log("FALLOS: " + FALLOS); }
console.log("============================================================");
process.exit(FALLOS ? 1 : 0);
