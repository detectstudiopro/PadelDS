/* PadelDS — pruebas de la geometría de la escena (Fase 3.1).
 * Comprueba con el THREE real que la red, los cristales, los marcos, la pelota
 * y el halo tienen las medidas reglamentarias y no tapan la pista.
 * No hace falta navegador: la escena se construye igual que en el juego.
 *
 * Node: node test/escena_prueba.js
 */
"use strict";

/* La escena pide un canvas para las texturas: se simula lo mínimo. */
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
          createRadialGradient: function () {
            return { addColorStop: function () {} };
          },
          createLinearGradient: function () {
            return { addColorStop: function () {} };
          }
        };
      }
    };
  }
};

import * as THREE from "../vendor/three.module.js";
import { Escena } from "../src/motor/Escena.js";
import { RADIO as RADIO_PELOTA } from "../src/fisica/Pelota.js";

var OK = 0, FALLOS = 0;
function ok(nombre, cond, detalle) {
  if (cond) { OK++; console.log("  ok   " + nombre + (detalle ? " - " + detalle : "")); }
  else { FALLOS++; console.log("  FALLO " + nombre + (detalle !== undefined ? " <- " + detalle : "")); }
}
function grupo(n) { console.log("\n== " + n + " =="); }

var escena = new Escena({ clientWidth: 800, clientHeight: 600 });

/** Caja mundial de un objeto. */
function caja(o) {
  o.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(o);
}

/** Recorre la escena y devuelve los objetos que cumplen un filtro. */
function buscar(filtro) {
  var out = [];
  escena.escena.traverse(function (o) {
    if (o.isMesh && filtro(o)) out.push(o);
  });
  return out;
}

/* ---------- 1. La red ---------- */
grupo("1. Red reglamentaria");
/* Medidas oficiales de pádel: red de 10 m de ancho y 0,92 m de alto en los
   postes (0,88 m en el centro por el hundido). */
var postes = buscar(function (o) {
  return o.geometry && o.geometry.type === "CylinderGeometry" &&
         Math.abs(o.geometry.parameters.radiusTop - 0.055) < 0.001;
});
ok("hay dos postes de red", postes.length === 2, "postes=" + postes.length);
if (postes.length === 2) {
  var alturas = postes.map(function (p) { return caja(p).max.y; });
  ok("los postes llegan a la altura de la red (0,92 m)",
     alturas.every(function (a) { return Math.abs(a - 0.92) < 0.10; }),
     "alturas=" + alturas.map(function (a) { return a.toFixed(2); }).join(","));
  var zs = postes.map(function (p) { return caja(p).min.z; }).sort(function (a, b) { return a - b; });
  var zs2 = postes.map(function (p) { return caja(p).max.z; }).sort(function (a, b) { return a - b; });
  ok("los postes están en los laterales (z = ±5 m)",
     Math.abs(zs[0] + 5) < 0.35 && Math.abs(zs2[1] - 5) < 0.35,
     "z de " + zs[0].toFixed(2) + " a " + zs2[1].toFixed(2));
}

var mallaRed = buscar(function (o) {
  return o.geometry && o.geometry.type === "PlaneGeometry" &&
         Math.abs(o.geometry.parameters.width - 10.3) < 0.15;
});
ok("la malla de la red mide el ancho reglamentario (10 m)",
   mallaRed.length >= 1, "mallas encontradas=" + mallaRed.length);
if (mallaRed.length) {
  /* Un plano vertical no tiene fondo: se mide por su geometria, no por su caja */
  var gRed = mallaRed[0].geometry.parameters;
  ok("la malla mide 10 m de ancho", Math.abs(gRed.width - 10) < 0.5, gRed.width.toFixed(2) + " m");
  ok("y 0,92 m de alto", Math.abs(gRed.height - 0.92) < 0.02, gRed.height.toFixed(2) + " m");
  ok("está justo en el centro de la pista (x = 0)",
     Math.abs(mallaRed[0].position.x) < 0.02, "x=" + mallaRed[0].position.x.toFixed(3));
  ok("la malla es translucida (no es una superficie opaca gigante)",
     mallaRed[0].material.transparent === true && mallaRed[0].material.opacity > 0.5,
     "opacidad=" + mallaRed[0].material.opacity);
}

/* La banda superior debe ser pequeña: es el defecto que se vio en la prueba
   real (una banda verde gigante que tapaba la pista). */
var bandas = buscar(function (o) {
  return o.material && o.material.color &&
         o.material.color.getHex() === 0xf2f6ff &&
         o.geometry && o.geometry.type === "BoxGeometry";
});
ok("la banda de la red es blanca y pequeña",
   bandas.length >= 1 && bandas.every(function (b) {
     var bb = caja(b);
     return (bb.max.y - bb.min.y) < 0.15 && (bb.max.x - bb.min.x) < 0.2;
   }),
   bandas.length ? JSON.stringify(bandas.map(function (b) {
     var bb = caja(b); return [(bb.max.x - bb.min.x).toFixed(2), (bb.max.y - bb.min.y).toFixed(2)];
   })) : "no encontrada");

/* ---------- 2. Nada verde y enorme ---------- */
grupo("2. Ningun marco tapa la pista");
var marcos = buscar(function (o) {
  return o.material && o.material.color && o.material.color.getHex() === 0x2a3442 &&
           o.geometry && o.geometry.type === "BoxGeometry";
});
ok("los marcos de cristal son cuatro (uno por cristal)", marcos.length === 4, "marcos=" + marcos.length);
var grosorMax = 0;
marcos.forEach(function (m) {
  var bm = caja(m);
  grosorMax = Math.max(grosorMax, bm.max.y - bm.min.y);
});
ok("el marco tiene como mucho 5 cm de canto visible",
   grosorMax <= 0.05, "grosor maximo=" + grosorMax.toFixed(3) + " m");

/* Un elemento delante de la cÃ¡mara que ocupe mucho serÃa el defecto. Solo se
   mira lo que estÃ¡ POR ENCIMA del metro y medio (marcos, cristales, red,
   jugadores): el suelo y las gradas son grandes por definicion. */
var camara = new THREE.PerspectiveCamera(52, 1320 / 805, 0.1, 300);
camara.position.set(-14, 4, 0);
camara.lookAt(-5, 0.9, 0);
camara.updateMatrixWorld(true);
var peorOcupa = 0, peorNombre = "";
escena.escena.traverse(function (o) {
  if (!o.isMesh) return;
  /* Los translucidos (cristales, malla de la red) no tapan: se ve a traves.
     Lo que hay que medir es lo OPACO, que es lo que oculta la pista. */
  if (o.material && o.material.transparent) return;
  var b = caja(o);
  if (b.max.y < 1.5) { return; }                     // suelo, gradas: no cuentan
  var c = b.getCenter(new THREE.Vector3());
  var d = c.distanceTo(camara.position);
  if (d < 0.5) { return; }
  /* tamaÃ±o angular de la dimensiÃ³n VERTICAL (la banda verde se veÃa ancha y
     alta); se compara con el campo de visiÃ³n vertical (52 grados) */
  var alto = b.max.y - b.min.y;
  if (b.max.y > 3.0) { alto = Math.max(alto, 0.5); }
  var pct = (Math.atan2(alto / 2, d) * 4) / (52 * Math.PI / 180) * 100;
  if (pct > peorOcupa) { peorOcupa = pct; peorNombre = o.geometry.type; }
});
ok("ningÃºn objeto alto tapa mÃ¡s de un 35 % de la imagen desde la cÃ¡mara general",
   peorOcupa <= 35,
   "el que mas ocupa: " + peorNombre + " con ~" + peorOcupa.toFixed(1) + "%");

/* ---------- 3. Pelota y halo ---------- */
grupo("3. Pelota visible y halo discreto");
/* Radio real de una pelota de pádel: 0,032 m (lo manda la física). */
ok("el radio de la pelota es el real (0,032 m)", RADIO_PELOTA === 0.032,
   "no se cambia la fisica para que parezca mas grande");

/* La malla se construye con el radio de la FÍSICA: lo que se ve y lo que
   rebota son la misma pelota (no puede haber separación entre la pelota
   renderizada y su posición real). */
var pelotaNueva = escena.crearPelota({ segmentos: [16, 12], tex: true, halo: true, haloTex: null });
ok("la malla de la pelota usa el radio de la física (0,032 m)",
   pelotaNueva.malla.geometry.parameters.radius === RADIO_PELOTA,
   "malla=" + pelotaNueva.malla.geometry.parameters.radius + " física=" + RADIO_PELOTA);
ok("el diámetro es el reglamentario (6,4 cm)",
   Math.abs(pelotaNueva.malla.geometry.parameters.radius * 2 - 0.064) < 1e-9,
   (pelotaNueva.malla.geometry.parameters.radius * 2).toFixed(4) + " m");
ok("lleva textura de fieltro y costura (no es una esfera lisa)",
   !!pelotaNueva.malla.material.map, "map=" + pelotaNueva.malla.material.map);
ok("sin textura (calidad baja) sigue viéndose, solo que lisa",
   escena.crearPelota({ segmentos: [8, 6], tex: false }).malla.material.map === null, "");
ok("el halo de ayuda no cambia el tamaño de la pelota",
   pelotaNueva.halo.geometry.parameters.width > pelotaNueva.malla.geometry.parameters.radius * 2 &&
   pelotaNueva.halo.visible === true,
   "halo=" + pelotaNueva.halo.geometry.parameters.width + " m (solo guía visual)");
ok("el halo se puede desactivar (ajustes gráficos)",
   escena.crearPelota({ tex: true, halo: false }).halo.visible === false, "");
ok("la pelota proyecta sombra (tiene volumen en la escena)",
   pelotaNueva.malla.castShadow === true, "");

/* La estela: puntos limitados y con la pelota. Se activa como hace la calidad
   media/alta: si no, no graba (y no tiene sentido gastar memoria). */
escena.estela.visible = true;
ok("la estela existe y está limitada en memoria",
   !!escena.estela && escena.estelaMax <= 60, "max=" + escena.estelaMax);
ok("la estela empieza vacía", escena.estelaPuntos.length === 0,
   "puntos=" + escena.estelaPuntos.length);
escena.actualizarEstela({ x: 0, y: 1, z: 0 }, true);
escena.actualizarEstela({ x: 0.1, y: 1.1, z: 0 }, true);
ok("la estela guarda las posiciones REALES que recorre",
   escena.estelaPuntos.length === 2, "puntos=" + escena.estelaPuntos.length);
ok("y no inventa ninguna posicion intermedia",
   Math.abs(escena.estelaPuntos[0][0] - 0) < 1e-6 &&
   Math.abs(escena.estelaPuntos[1][0] - 0.1) < 1e-6, JSON.stringify(escena.estelaPuntos));
escena.limpiarEstela();
ok("se puede limpiar la estela", escena.estelaPuntos.length === 0);

/* ---------- 4. Cristales ---------- */
grupo("4. Cristales y cerramientos");
var cristales = buscar(function (o) {
  return o.material && o.material.transparent === true && o.material.opacity < 0.5;
});
ok("hay cristales translucidos (4 paredes + la red)", cristales.length >= 4,
   "transparentes=" + cristales.length);
var altCristal = cristales.map(function (c) { return caja(c).max.y; });
ok("los cristales miden 3,2 m de alto",
   altCristal.every(function (a) { return Math.abs(a - 3.2) < 0.15; }),
   "altura=" + Math.max.apply(null, altCristal).toFixed(2) + " m");

/* La pista: línea de saque a 6,95 m, fondo a 10 m */
var pista = buscar(function (o) {
  return o.geometry && o.geometry.type === "BoxGeometry" &&
         Math.abs(o.geometry.parameters.width - 20.4) < 0.01 &&
         Math.abs(o.geometry.parameters.depth - 10.4) < 0.01;
});
ok("la pista es una sola maya de 20,4 x 10,4 m (textura, no 8 mayas de linea)",
   pista.length === 1, "mallas de pista=" + pista.length);
ok("la pista tiene textura propia (lineas pintadas en canvas)",
   pista.length === 1 && !!pista[0].material.map, "textura=" + (pista.length ? !!pista[0].material.map : false));

console.log("\n============================================================");
console.log("PADELDS_ESCENA " + OK + " " + (OK + FALLOS));
if (FALLOS) { console.log("FALLOS: " + FALLOS); }
console.log("============================================================");
process.exit(FALLOS ? 1 : 0);
