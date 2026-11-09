/* PadelDS — pruebas de los ajustes gráficos REALES.
 * Comprueban que cada nivel cambia de verdad el renderizado (resolución,
 * distancia de dibujo, niebla, antialias, detalle) y que el automático mide
 * fps y se ajusta. Sin navegador: la escena se simula.
 *
 * Node: node test/calidad_prueba.js
 */
"use strict";

import { Calidad, NIVELES, AUTO } from "../src/motor/Calidad.js";

var OK = 0, FALLOS = 0;
function ok(nombre, condicion, detalle) {
  if (condicion) { OK++; console.log("  ok   " + nombre + (detalle ? " - " + detalle : "")); }
  else { FALLOS++; console.log("  FALLO " + nombre + (detalle !== undefined ? " <- " + detalle : "")); }
}
function grupo(n) { console.log("\n== " + n + " =="); }

/* Escena falsa con lo justo que toca Calidad.aplicar(): renderizador con
 * pixelRatio y una cámara con near/far, niebla y las tres cámaras. */
function escenaFalsa() {
  var renderizador = {
    _px: 1,
    getPixelRatio: function () { return this._px; },
    setPixelRatio: function (p) { this._px = p; }
  };
  var cam = function () { return { near: 0.1, far: 300, updateProjectionMatrix: function () { this._ok = true; } }; };
  var c1 = cam();
  return {
    renderizador: renderizador,
    medir: function () { this._medido = (this._medido || 0) + 1; },
    /* medir() pide clientWidth/clientHeight: se simulan en la escena */
    medido: 0,
    camaras: { actual: c1, c1: c1, c2: cam(), c3: cam() },
    escena: { fog: { near: 40, far: 90 } }
  };
}

/* ---------- 1. Cada nivel cambia algo real ---------- */
grupo("1. Los cuatro niveles existen y son distintos");
var niveles = Calidad.prototype.niveles.call(new Calidad());
ok("hay bajo, medio, alto y auto",
   ["bajo", "medio", "alto", "auto"].every(function (n) { return niveles.indexOf(n) >= 0; }),
   niveles.join(","));

var px = {};
["bajo", "medio", "alto"].forEach(function (n) { px[n] = NIVELES[n].px; });
ok("la resolución de render crece con el nivel",
   px.bajo < px.medio && px.medio < px.alto, JSON.stringify(px));

var lejos = {};
["bajo", "medio", "alto"].forEach(function (n) { lejos[n] = NIVELES[n].lejos; });
ok("la distancia de dibujo crece con el nivel",
   lejos.bajo < lejos.medio && lejos.medio < lejos.alto, JSON.stringify(lejos));

ok("el suavizado de bordes (antialias) solo se pide en alto",
   NIVELES.bajo.aa === false && NIVELES.alto.aa === true);

var det = {};
["bajo", "alto"].forEach(function (n) { det[n] = NIVELES[n].detalle; });
ok("el detalle de geometría crece con el nivel",
   det.bajo < det.alto, "bajo=" + det.bajo + " alto=" + det.alto);

/* ---------- 2. Aplicar cambia el renderizador de verdad ---------- */
grupo("2. Aplicar modifica la escena");

["bajo", "medio", "alto"].forEach(function (n) {
  var e = escenaFalsa();
  var c = new Calidad(n);
  var cambios = c.aplicar(e);
  ok("nivel " + n + ": cambia al menos una cosa", cambios.length >= 2, cambios.join(" | "));
  ok("nivel " + n + ": el pixelRatio del renderizador es x" + NIVELES[n].px,
     Math.abs(e.renderizador.getPixelRatio() - NIVELES[n].px) < 1e-9,
     "px=" + e.renderizador.getPixelRatio());
  ok("nivel " + n + ": la cámara mira hasta " + NIVELES[n].lejos + " m",
     e.camaras.actual.far === NIVELES[n].lejos && e.camaras.actual.near === NIVELES[n].cerca,
     "far=" + e.camaras.actual.far);
  ok("nivel " + n + ": las tres cámaras reciben la distancia",
     e.camaras.c1.far === NIVELES[n].lejos && e.camaras.c2.far === NIVELES[n].lejos &&
     e.camaras.c3.far === NIVELES[n].lejos);
  ok("nivel " + n + ": la niebla se acerca/aleja segun el nivel",
     e.escena.fog.far === NIVELES[n].niebla[1] && e.escena.fog.near === NIVELES[n].niebla[0],
     "niebla " + e.escena.fog.near + "-" + e.escena.fog.far);
  ok("nivel " + n + ": vuelve a medir el lienzo (el pixel ratio cambia el buffer)",
     e._medido >= 1, "medido=" + (e._medido || 0));
});

/* Bajar de alto a medio debe bajar la resolución, no solo cambiarla. */
var e2 = escenaFalsa();
var cAlto = new Calidad("alto"); cAlto.aplicar(e2);
var pxAntes = e2.renderizador.getPixelRatio();
cAlto.nivel = "medio"; cAlto.aplicar(e2);
ok("bajar de alto a medio reduce la resolución de render",
   e2.renderizador.getPixelRatio() < pxAntes,
   "de x" + pxAntes + " a x" + e2.renderizador.getPixelRatio());
ok("y acerca la distancia de dibujo", e2.camaras.actual.far === NIVELES.medio.lejos,
   "far=" + e2.camaras.actual.far);

/* ---------- 3. El automático mide y se ajusta ---------- */
grupo("3. Automático: mide fps y ajusta la resolución");
var ca = new Calidad("auto");
ok("empieza en el pixelRatio alto", ca.pixelRatio() === NIVELES.auto.px, "px=" + ca.pixelRatio());
ok("no ajusta nada mientras no ha medido un segundo", ca.medir(1 / 60) === null);

/* Simula 30 fps: 1/30 de dt durante 3 segundos de reloj. */
ca = new Calidad("auto");
ca._ultimoAjuste = AUTO.espera;          // como si ya hubiera esperado
var ajustesBaja = 0;
for (var i = 0; i < 60 * 3; i++) {
  var r = ca.medir(1 / 30);
  if (r) { ajustesBaja++; }
}
ok("con 30 fps baja la resolución", ca.px < NIVELES.auto.px, "px=" + ca.px.toFixed(2));
ok("y baja poco a poco, no de golpe", ca.px >= AUTO.min, "min=" + AUTO.min + " px=" + ca.px.toFixed(2));

/* Para comprobar la SUBIDA hace falta empezar por debajo del máximo: si no,
   no hay nada que subir. Se parte de una resolución ya bajada (0.55), que es
   justo la situación real tras haber bajado por falta de fps. */
var ca2 = new Calidad("auto");
ca2.px = AUTO.min;
ca2._ultimoAjuste = AUTO.espera;
var subidas = 0;
for (var j = 0; j < 60 * 8; j++) { if (ca2.medir(1 / 400)) subidas++; }   // 400 fps simulados
ok("con fps de sobra sube la resolución", ca2.px > AUTO.min,
   "de x" + AUTO.min + " a x" + ca2.px.toFixed(2) + " (subidas=" + subidas + ")");
ok("y nunca pasa del máximo", ca2.px <= AUTO.max + 1e-9, "px=" + ca2.px.toFixed(2));

/* Y no ajusta a cada frame: respeta la espera para no oscilar.
   Se simulan 10 s reales a 400 fps (4000 pasos), no 1,5 s. */
var ca3 = new Calidad("auto");
ca3.px = AUTO.min;
var cambiosSeguidos = 0;
for (var k = 0; k < 4000; k++) { if (ca3.medir(1 / 400)) cambiosSeguidos++; }
/* En 10 s caben 4 cambios (uno cada 2,5 s) y llega justo al máximo. */
ok("no oscila: como maximo un cambio cada " + AUTO.espera + " s",
   cambiosSeguidos >= 1 && cambiosSeguidos <= 4,
   "cambios=" + cambiosSeguidos + " en 10 s (px final x" + ca3.px.toFixed(2) + ")");

/* ---------- 4. Opciones que solo se pueden pedir al crear ---------- */
grupo("4. Antialias y rendimiento: se piden al crear el renderizador");
var bajo = new Calidad("bajo").opcionesRender();
var alto = new Calidad("alto").opcionesRender();
ok("en bajo se pide sin antialias", bajo.antialias === false);
ok("en alto se pide con antialias", alto.antialias === true);
ok("en bajo se pide GPU de bajo consumo", bajo.powerPreference === "low-power",
   bajo.powerPreference);

/* ---------- 5. Detalle real de geometría ---------- */
grupo("5. El detalle cambia los vértices dibujados");
var dBajo = new Calidad("bajo").detalle();
var dAlto = new Calidad("alto").detalle();
ok("la pelota se dibuja con más segmentos en alto",
   dAlto.pelota[0] > dBajo.pelota[0] && dAlto.pelota[1] > dBajo.pelota[1],
   "bajo " + dBajo.pelota.join("x") + " / alto " + dAlto.pelota.join("x"));
ok("los jugadores también", dAlto.capsula[1] > dBajo.capsula[1],
   "bajo " + dBajo.capsula.join("x") + " / alto " + dAlto.capsula.join("x"));

/* ---------- 6. Nivel desconocido ---------- */
grupo("6. Robustez");
var raro = new Calidad("ultra-mega");
ok("un nivel desconocido cae en medio", raro.nivel === "medio", raro.nivel);
ok("y no rompe al aplicar", raro.aplicar(escenaFalsa()).length >= 1);

console.log("\n============================================================");
console.log("PADELDS_CALIDAD " + OK + " " + (OK + FALLOS));
if (FALLOS) { console.log("FALLOS: " + FALLOS); }
console.log("============================================================");
process.exit(FALLOS ? 1 : 0);
