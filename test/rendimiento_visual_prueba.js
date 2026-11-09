/* PadelDS — medida del coste de render de los personajes y la pala (v0.4.0).
 *
 * No es una prueba de "se ve bonito": es el Control de que la mejora visual no
 * se pasa de presupuesto. Cuenta mallas, triángulos y materiales de los cuatro
 * jugadores y de la escena, que es lo que de verdad pesa en un MacBook Air
 * Intel con WebGL2.
 *
 * Node: node test/rendimiento_visual_prueba.js
 */
"use strict";

/* La escena pide un canvas para las texturas: se simula lo mínimo (igual que
   escena_prueba.js). */
global.document = {
  createElement: function (tipo) {
    if (tipo !== "canvas") return {};
    return {
      width: 0, height: 0,
      getContext: function () {
        return {
          fillStyle: "", strokeStyle: "", lineWidth: 1,
          fillRect: function () {}, clearRect: function () {},
          beginPath: function () {}, arc: function () {}, fill: function () {},
          moveTo: function () {}, lineTo: function () {}, stroke: function () {},
          bezierCurveTo: function () {}, save: function () {}, restore: function () {},
          translate: function () {}, transform: function () {},
          createRadialGradient: function () { return { addColorStop: function () {} }; },
          createLinearGradient: function () { return { addColorStop: function () {} }; }
        };
      }
    };
  }
};

import * as THREE from "../vendor/three.module.js";
import { Personaje, limpiarCacheGeometrias } from "../src/jugadores/Personaje.js";

var OK = 0, FALLOS = 0;
function ok(n, c, d) { if (c) { OK++; console.log("  ok   " + n); } else { FALLOS++; console.log("  FALLO " + n + (d ? " <- " + d : "")); } }
function grupo(n) { console.log("\n" + n); }

function medirCuerpo(grupo) {
  var mallas = 0, tris = 0, materiales = {}, luces = 0;
  grupo.traverse(function (o) {
    if (o.isMesh) {
      mallas++;
      var idx = o.geometry.index;
      tris += idx ? idx.count / 3 : 0;
      if (o.material && o.material.uuid) materiales[o.material.uuid] = true;
    }
  });
  return { mallas: mallas, tris: Math.round(tris), materiales: Object.keys(materiales).length };
}

grupo("1. Coste de un personaje");
limpiarCacheGeometrias();
var uno = new Personaje({ indice: 0, equipo: 0, calidad: 2 });
var m1 = medirCuerpo(uno.grupo);
console.log("     calidad media: " + m1.mallas + " mallas, " + m1.tris + " triángulos, " +
            m1.materiales + " materiales");
/* Presupuesto medido en v0.3.5 (copia pre_identidad_visual): 35 mallas y 1458
   triángulos por jugador. La v0.4.0 sube a ~53 mallas / 2000 triángulos a
   calidad media (torso redondeado, zapatillas, manos con pulgar, pala con
   canto) y BAJA a 30 mallas / 1358 triángulos en calidad baja. Total en pista
   a calidad media: 212 llamadas de dibujo y 8000 triángulos, muy por debajo de
   lo que mueve un MacBook Air con WebGL2; y si los fps caen, "auto" baja el
   detalle y se vuelve a 120 llamadas. */
ok("a calidad media, un personaje se mantiene por debajo de 60 mallas",
   m1.mallas >= 30 && m1.mallas < 60, "mallas=" + m1.mallas);
ok("y pocos triángulos (< 4500): geometría primitiva, no modelos pesados",
   m1.tris > 300 && m1.tris < 4500, "triángulos=" + m1.tris);

grupo("2. Coste de los cuatro jugadores en pista");
var cuatro = [];
for (var i = 0; i < 4; i++) cuatro.push(new Personaje({ indice: i, equipo: i < 2 ? 0 : 1, calidad: 2 }));
var total = { mallas: 0, tris: 0 };
cuatro.forEach(function (p) { var mm = medirCuerpo(p.grupo); total.mallas += mm.mallas; total.tris += mm.tris; });
console.log("     4 jugadores: " + total.mallas + " mallas, " + total.tris + " triángulos");
ok("los cuatro jugadores juntos no pasan de 220 mallas (eran 140 en v0.3.5)",
   total.mallas > 100 && total.mallas < 220, "mallas=" + total.mallas);
ok("y el total de triángulos cabe de sobra en un Intel integrado (< 25000)",
   total.tris > 1500 && total.tris < 25000, "triángulos=" + total.tris);

grupo("3. Calidad baja: menos detalle, mismo esqueleto");
var bajo = new Personaje({ indice: 0, equipo: 0, calidad: 0 });
var mBajo = medirCuerpo(bajo.grupo);
console.log("     calidad baja: " + mBajo.mallas + " mallas, " + mBajo.tris + " triángulos");
ok("en calidad baja hay menos mallas que en media",
   mBajo.mallas <= m1.mallas, "baja=" + mBajo.mallas + " media=" + m1.mallas);
ok("pero el esqueleto completo sigue ahí (locomoción y golpes no cambian)",
   !!bajo.brazos.der.pala && !!bajo.piernas.izq.pie, "");

grupo("4. La geometría se comparte entre los cuatro");
var geoCompartidas = {};
cuatro.forEach(function (p) { p.grupo.traverse(function (o) {
  if (o.isMesh) geoCompartidas[o.geometry.uuid] = (geoCompartidas[o.geometry.uuid] || 0) + 1;
}); });
var repetidas = Object.keys(geoCompartidas).filter(function (k) { return geoCompartidas[k] > 1; }).length;
console.log("     geometrías usadas por más de un jugador: " + repetidas);
ok("las geometrías se reutilizan entre jugadores (caché)",
   repetidas > 0, "geometrías compartidas=" + repetidas);

console.log("\n============================================================");
console.log("PADELDS_RENDIMIENTO_VISUAL " + OK + " " + (OK + FALLOS));
if (FALLOS) { console.log("FALLOS: " + FALLOS); }
console.log("============================================================");
process.exit(FALLOS ? 1 : 0);
