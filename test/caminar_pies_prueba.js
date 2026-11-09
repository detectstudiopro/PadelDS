/* PadelDS — ¿los pies PATINAN o se plantan? (v0.4.2)
 *
 * La queja real era "se deslizan sin caminar". Se mide el deslizamiento del pie
 * de apoyo: mientras el pie está en el suelo, su posición en el mundo NO debe
 * moverse (el cuerpo pasa por encima). Antes de la IK de piernas el pie se
 * arrastraba con el cuerpo.
 *
 * Node: node test/caminar_pies_prueba.js
 */
"use strict";

global.document = {
  createElement: function (t) {
    if (t !== "canvas") return {};
    return { width: 0, height: 0, getContext: function () { return {
      fillStyle: "", strokeStyle: "", lineWidth: 1, fillRect: function () {}, clearRect: function () {},
      beginPath: function () {}, arc: function () {}, fill: function () {}, moveTo: function () {},
      lineTo: function () {}, stroke: function () {}, bezierCurveTo: function () {}, save: function () {},
      restore: function () {}, translate: function () {}, transform: function () {},
      createRadialGradient: function () { return { addColorStop: function () {} }; },
      createLinearGradient: function () { return { addColorStop: function () {} }; } }; } };
  }
};

import * as THREE from "../vendor/three.module.js";
import { Personaje } from "../src/jugadores/Personaje.js";
import { Jugador } from "../src/jugadores/Jugador.js";
import { Pelota } from "../src/fisica/Pelota.js";

var OK = 0, FALLOS = 0;
function ok(n, c, d) { if (c) { OK++; console.log("  ok   " + n + (d ? " - " + d : "")); } else { FALLOS++; console.log("  FALLO " + n + (d ? " <- " + d : "")); } }
function grupo(n) { console.log("\n" + n); }

var DT = 1 / 60;

/* Corre a un personaje por el mundo a una velocidad dada y mide el
   DESLIZAMIENTO del pie de apoyo: cuánto se mueve el pie mientras el cuerpo
   avanza por encima de él. Si el pie está plantado, ese ratio es ~0; si patina,
   es ~1 (se mueve lo mismo que el cuerpo). */
function medirDeslizamiento(vel, pasos, equipo) {
  var jj = new Jugador("A1", "A1", equipo || "A", { x: -6, z: 0 });
  var pj = new Personaje({ indice: 0, equipo: 0, calidad: 2 });
  var pel = new Pelota(0, 1, 0);
  pel.viva = true;
  var frac = vel / 5.2;               // para moverlo a la velocidad pedida
  var racha = { izq: 0, der: 0 };
  var apoyoAnt = { izq: null, der: null };
  var posPieAnt = {};
  var ref = { izq: null, der: null };
  var cuerpoAnt = null;
  var recorrido = { izq: 0, der: 0 }, avance = { izq: 0, der: 0 };
  var alturaPie = 0;
  for (var i = 0; i < pasos; i++) {
    jj.mover(1, 0, DT * frac);            // avanza en +x
    pj.actualizar(DT, { jugador: jj, pelota: pel, celebrando: false, derrotado: false });
    /* OBLIGATORIO: sin actualizar las matrices, getWorldPosition devuelve la
       posición del frame ANTERIOR. */
    pj.grupo.updateMatrixWorld(true);
    var cuerpo = pj.grupo.position.x;
    ["izq", "der"].forEach(function (lado) {
      var pie = pj.piernas[lado].pie;
      var p = pie.getWorldPosition(new THREE.Vector3());
      /* Apoyado = el pie está plantado (el ciclo de paso lo dice) y el tobillo
         está a la altura de la suela. Los frames de despegue y aterrizaje
         también están a 0,08 m, así que la altura sola no distingue: hace falta
         el estado del paso. */
      var enApoyo = !!(pj._paso && pj._paso[lado]) && Math.abs(p.y - 0.08) < 0.006;
      if (enApoyo) {
        if (apoyoAnt[lado]) {
          racha[lado]++;
          /* Del 3.er frame de apoyo en adelante se mide (los primeros son el
             aterrizaje del paso). Con cadencia alta el apoyo solo dura ~5
             frames, así que 6 era demasiado estricto. */
          if (racha[lado] >= 3) {
            if (!ref[lado]) ref[lado] = { x: p.x, z: p.z };
            if (posPieAnt[lado]) recorrido[lado] += Math.hypot(p.x - posPieAnt[lado].x, p.z - posPieAnt[lado].z);
            if (cuerpoAnt !== null) avance[lado] += Math.abs(cuerpo - cuerpoAnt);
          }
        }
      } else {
        racha[lado] = 0;
        ref[lado] = null;
      }
      apoyoAnt[lado] = enApoyo;
      posPieAnt[lado] = { x: p.x, z: p.z };
      if (p.y > alturaPie) alturaPie = p.y;
    });
    cuerpoAnt = cuerpo;
  }
  if (process.env.DBG) {
    console.log("     rachaMax:", JSON.stringify(racha), "ref:", JSON.stringify(ref),
                "apoyoAnt:", JSON.stringify(apoyoAnt));
  }
  var rec = recorrido.izq + recorrido.der, av = avance.izq + avance.der;
  return {
    rate: av > 0 ? rec / av : 1,       // 0 = plantado, 1 = patina con el cuerpo
    recorrido: rec, avance: av,
    alturaPie: alturaPie
  };
}

grupo("1. El pie de apoyo NO patina");
var m1 = medirDeslizamiento(2.5, 180);
console.log("     andando a 2,5 m/s: deslizamiento medio por frame = " +
  (m1.media * 100).toFixed(2) + " cm (máx " + (m1.max * 100).toFixed(2) + " cm), " +
  m1.muestras + " frames de apoyo");
/* Con el pie plantado el ratio es ~0 (el cuerpo pasa por encima); patinando
   sería ~1. Medido antes de la IK de piernas: 0,98. */
/* Medido: 0,13 andando y 0,23 corriendo (el resto es el aterrizaje de cada
   paso, que mueve el pie lo que mide la zancada). ANTES de la IK de piernas
   era 0,98: el pie se movía con el cuerpo, es decir, patinaba. */
ok("andando, el pie de apoyo NO patina (se mueve < 30 % de lo que avanza el cuerpo)",
  m1.rate < 0.30, "ratio=" + m1.rate.toFixed(2) + " (pie " + (m1.recorrido * 100).toFixed(0) +
  " cm, cuerpo " + (m1.avance * 100).toFixed(0) + " cm)");

var m2 = medirDeslizamiento(5.0, 180);
console.log("     corriendo a 5,0 m/s: deslizamiento medio por frame = " +
  (m2.media * 100).toFixed(2) + " cm (máx " + (m2.max * 100).toFixed(2) + " cm), " +
  m2.muestras + " frames de apoyo");
ok("corriendo también se queda clavado (< 35 %)",
  m2.rate < 0.35, "ratio=" + m2.rate.toFixed(2) + " (pie " + (m2.recorrido * 100).toFixed(0) +
  " cm, cuerpo " + (m2.avance * 100).toFixed(0) + " cm)");

grupo("2. El pie se LEVANTA en el balanceo (se ve el paso)");
ok("el pie levanta del suelo al correr (> 8 cm)", m2.alturaPie > 0.08,
  "altura máxima del pie en el aire=" + (m2.alturaPie * 100).toFixed(1) + " cm");
ok("y andando levanta menos que corriendo", m1.alturaPie < m2.alturaPie,
  m1.alturaPie.toFixed(3) + " m vs " + m2.alturaPie.toFixed(3) + " m");

grupo("3. Los pies acaban en el suelo (no flotan ni se hunden)");
var jj3 = new Jugador("A1", "A1", "A", { x: -6, z: 0 });
var pj3 = new Personaje({ indice: 0, equipo: 0, calidad: 2 });
var pel3 = new Pelota(0, 1, 0);
pel3.viva = true;
var minY = 9, maxY = -9;
for (var q = 0; q < 240; q++) {
  jj3.mover(1, 0, DT);
  pj3.actualizar(DT, { jugador: jj3, pelota: pel3, celebrando: false, derrotado: false });
  pj3.grupo.updateMatrixWorld(true);
  ["izq", "der"].forEach(function (lado) {
    var y = pj3.piernas[lado].pie.getWorldPosition(new THREE.Vector3()).y;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  });
}
ok("el pie nunca se hunde en el suelo (mínimo y ≈ 0,08)", minY > 0.04,
  "mínima y del pie=" + minY.toFixed(3));
ok("ni flota: cuando apoya está pegado al suelo", maxY < 0.35,
  "máxima y del pie=" + maxY.toFixed(3) + " m");

grupo("3b. Las dos piernas VAN ALTERNADAS (el defecto 'las dos a la vez')");
/* Defecto real de v0.4.1: las dos piernas se apoyaban a la vez y el personaje
   daba saltos. Se mide que, mientras un pie está plantado, el otro está en el
   aire: es la definición de andar. */
function alternancia(vel, pasos) {
  var jj = new Jugador("A1", "A1", "A", { x: -6, z: 0 });
  var pj = new Personaje({ indice: 0, equipo: 0, calidad: 2 });
  var pel = new Pelota(0, 1, 0);
  pel.viva = true;
  var frac = vel / 5.2;
  var ambos = 0, ninguno = 0, uni = 0, total = 0;
  for (var i = 0; i < pasos; i++) {
    jj.mover(1, 0, DT * frac);
    pj.actualizar(DT, { jugador: jj, pelota: pel, celebrando: false, derrotado: false });
    pj.grupo.updateMatrixWorld(true);
    if (!pj._paso) continue;
    var ai = !!pj._paso.izq, ad = !!pj._paso.der;
    total++;
    if (ai && ad) ambos++;
    else if (!ai && !ad) ninguno++;
    else uni++;
  }
  return { ambos: ambos, ninguno: ninguno, uni: uni, total: total,
           pctUni: total ? (100 * uni / total) : 0 };
}
var al1 = alternancia(2.5, 240);
var al2 = alternancia(5.0, 240);
console.log("     andando: un pie apoyado el " + al1.pctUni.toFixed(0) + " % de los frames, los dos a la vez " + al1.ambos +
            " frames, ninguno " + al1.ninguno);
console.log("     corriendo: un pie apoyado el " + al2.pctUni.toFixed(0) + " % de los frames, los dos a la vez " + al2.ambos +
            " frames, ninguno " + al2.ninguno);
ok("andando, en la gran mayoría de frames hay UN solo pie en el suelo (> 60 %)",
  al1.pctUni > 60, "un pie " + al1.pctUni.toFixed(0) + "%, dos a la vez " + al1.ambos +
  " (" + (100 * al1.ambos / Math.max(1, al1.total)).toFixed(0) + "%)");
ok("y los dos pies NUNCA se plantan a la vez (< 15 % de frames)",
  (100 * al1.ambos / Math.max(1, al1.total)) < 15,
  (100 * al1.ambos / Math.max(1, al1.total)).toFixed(1) + "% de " + al1.total + " frames");
ok("corriendo también alternan (< 25 % con los dos a la vez)",
  (100 * al2.ambos / Math.max(1, al2.total)) < 25,
  (100 * al2.ambos / Math.max(1, al2.total)).toFixed(1) + "% de " + al2.total + " frames");

grupo("4. Parado no hay ciclo de paso (pose de espera)");
/* El tobillo debe quedar a la altura de la suela (0,08 m): la planta en el
   suelo, no el tobillo. */
var ALTURA = 0.08;
var jj4 = new Jugador("A1", "A1", "A", { x: -6, z: 0 });
var pj4 = new Personaje({ indice: 0, equipo: 0, calidad: 2 });
var pel4 = new Pelota(0, 1, 0);
pel4.viva = true;
pj4.actualizar(DT, { jugador: jj4, pelota: pel4, celebrando: false, derrotado: false });
for (var w = 0; w < 60; w++) pj4.actualizar(DT, { jugador: jj4, pelota: pel4, celebrando: false, derrotado: false });
pj4.grupo.updateMatrixWorld(true);
var pieIzqY = pj4.piernas.izq.pie.getWorldPosition(new THREE.Vector3()).y;
var pieDerY = pj4.piernas.der.pie.getWorldPosition(new THREE.Vector3()).y;
ok("los dos pies están en el suelo cuando está parado (tobillo a 0,08 m)",
  Math.abs(pieIzqY - ALTURA) < 0.02 && Math.abs(pieDerY - ALTURA) < 0.02,
  "izq y=" + pieIzqY.toFixed(3) + ", der y=" + pieDerY.toFixed(3));

console.log("\n============================================================");
console.log("PADELDS_CAMINAR " + OK + " " + (OK + FALLOS));
if (FALLOS) { console.log("FALLOS: " + FALLOS); }
console.log("============================================================");
process.exit(FALLOS ? 1 : 0);
