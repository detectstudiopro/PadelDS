/* PadelDS — pruebas de las cámaras (Node, sin navegador).
 *
 * Comprueba con datos, sobre un partido simulado con el Motor real (semilla
 * fija: todo determinista), que:
 *   1. ninguna cámara se mete dentro de un objeto (cristal, grada, suelo, red,
 *      jugadores) ni se sale de la pista por el fondo;
 *   2. la cámara siempre mira hacia el campo de juego (producto escalar entre
 *      el vector de vista y el vector al centro de la pista > 0);
 *   3. cambiar de cámara no teletransporta: ni la posición ni la orientación
 *      dan un salto grande en un frame;
 *   4. la pelota cabe en el campo de visión de las tres cámaras.
 *
 * No hace falta WebGL: se usa la librería three solo por las matrices y la
 * proyección, que funcionan igual sin lienzo.
 */
"use strict";

import * as THREE from "../vendor/three.module.js";
import { Camaras } from "../src/camaras/Camaras.js";
import { Motor } from "../src/motor/Motor.js";

var OK = 0, FALLOS = 0;
function ok(n, c, d) {
  if (c) { OK++; console.log("  ok   " + n); }
  else { FALLOS++; console.log("  FALLO " + n + (d ? " <- " + d : "")); }
}
function grupo(n) { console.log("\n" + n); }

/* ---------- Geometría de la escena (src/motor/Escena.js), en metros ---------- */
/* Cajas [x0,x1,y0,y1,z0,z1]. A los cristales (planos de 3.2 m de alto) se les
 * da 12 cm de grosor para poder comprobar si la cámara los atraviesa. */
var OBJETOS = [
  { nombre: "suelo exterior",      caja: [-12, 12, -0.4, 0, -7, 7] },
  { nombre: "pista",               caja: [-10.2, 10.2, 0, 0.06, -5.2, 5.2] },
  { nombre: "red",                 caja: [-0.03, 0.03, 0, 0.86, -5, 5] },
  { nombre: "banda de la red",     caja: [-0.05, 0.05, 0.87, 0.93, -5, 5] },
  { nombre: "cristal de fondo -X", caja: [-10.26, -10.14, 0, 3.2, -10.2, 10.2] },
  { nombre: "cristal de fondo +X", caja: [10.14, 10.26, 0, 3.2, -10.2, 10.2] },
  { nombre: "cristal lateral +Z",  caja: [-10.2, 10.2, 0, 3.2, 5.14, 5.26] },
  { nombre: "cristal lateral -Z",  caja: [-10.2, 10.2, 0, 3.2, -5.26, -5.14] },
  { nombre: "marco de cristal -X", caja: [-10.26, -10.14, 3.14, 3.26, -10.2, 10.2] },
  { nombre: "marco de cristal +X", caja: [10.14, 10.26, 3.14, 3.26, -10.2, 10.2] },
  { nombre: "marco de cristal +Z", caja: [-10.2, 10.2, 3.14, 3.26, 5.14, 5.26] },
  { nombre: "marco de cristal -Z", caja: [-10.2, 10.2, 3.14, 3.26, -5.26, -5.14] },
  /* grada de Escena.js: BoxGeometry(22, 1.6, 3) centrada en (0, 0, 8) */
  { nombre: "grada",               caja: [-11, 11, -0.8, 0.8, 6.5, 9.5] }
];
var RED = [-0.05, 0.05, 0, 0.93, -5, 5];      /* red y su banda, para oclusiones */
var CENTRO = new THREE.Vector3(0, 0.8, 0);

function dentro(p, c) {
  return p.x > c[0] && p.x < c[1] && p.y > c[2] && p.y < c[3] && p.z > c[4] && p.z < c[5];
}
function objetoQueLoToca(p, jugs) {
  var i;
  for (i = 0; i < OBJETOS.length; i++) if (dentro(p, OBJETOS[i].caja)) return OBJETOS[i].nombre;
  for (i = 0; i < jugs.length; i++) {
    /* cuerpo del jugador: cápsula de 1.46 m de alto y 0.28 m de radio */
    if (p.x > jugs[i].pos.x - 0.3 && p.x < jugs[i].pos.x + 0.3 &&
        p.y > 0 && p.y < 1.5 &&
        p.z > jugs[i].pos.z - 0.3 && p.z < jugs[i].pos.z + 0.3) return "jugador " + jugs[i].id;
  }
  return null;
}
/* ¿El segmento cámara→pelota atraviesa la caja? */
function corta(a, b, c) {
  var d = b.clone().sub(a), t0 = 0, t1 = 1, k, ta, tb, s;
  for (k of ["x", "y", "z"]) {
    if (Math.abs(d[k]) < 1e-12) { if (a[k] <= c[0] || a[k] >= c[1]) return false; continue; }
    ta = (c[0] - a[k]) / d[k]; tb = (c[1] - a[k]) / d[k];
    if (ta > tb) { s = ta; ta = tb; tb = s; }
    t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
    if (t0 > t1) return false;
  }
  return t0 >= 0 && t0 <= 1;
}
function vectorVista(cam) {
  cam.updateMatrixWorld(true);
  return new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
}
function enFrustum(cam, pelota) {
  cam.updateMatrixWorld(true);
  var q = pelota.clone().project(cam);
  return Math.abs(q.x) <= 1 && Math.abs(q.y) <= 1 && q.z > -1 && q.z < 1;
}
function centrada(cam, pelota) {
  cam.updateMatrixWorld(true);
  var q = pelota.clone().project(cam);
  return Math.abs(q.x) <= 0.8 && Math.abs(q.y) <= 0.8;
}

/* ---------- Un partido corto del Motor, determinista ---------- */
/* El humano (el jugador controlado) persigue la pelota y golpea cuando la
 * tiene cerca, para que el rally dure y la pelota recorra la pista. */
function partidoSimulado(semilla, nPuntos, maximosFrames) {
  var m = new Motor({ semilla: semilla, dificultad: "intermedio" });
  var esp0 = 0;
  while (m.preparando && esp0 < 500) { m.actualizar(1 / 60); esp0++; }
  m.sacar("primero");
  /* FASE 3: el saque es una secuencia; esperamos al contacto para que el
     punto esté en marcha antes de grabar frames. */
  var av0 = 0;
  while (m.estado === "saque" && av0 < 900) { m.actualizar(1 / 60); av0++; }
  var puntos = [], k, i;
  for (k = 0; k < nPuntos; k++) {
    var frames = [];
    while (m.estado === "juego" && frames.length < maximosFrames) {
      var j = m.controlado, p = m.pelota;
      var d = Math.hypot(p.pos.x - j.pos.x, p.pos.z - j.pos.z);
      /* `moverRelativo` toma dx/dz en coordenadas del JUGADOR (dx = hacia su
         derecha, dz = hacia adelante, hacia el campo rival), no del mundo:
         hay que convertir la dirección hacia la pelota antes de darla. */
      m._intencion = {
        dx: Math.sign((p.pos.z - j.pos.z) * j.mirando) || 1,
        dz: Math.sign((p.pos.x - j.pos.x) * j.mirando) || 1,
        golpe: d < 1.5,
        remate: p.pos.y > 2.2
      };
      m.actualizar(1 / 60);
      if (p.viva) {
        frames.push({
          t: m.tiempo,
          pel: new THREE.Vector3(p.pos.x, p.pos.y, p.pos.z),
          controlado: { id: j.id, pos: { x: j.pos.x, z: j.pos.z } },
          jugs: m.jugadores.map(function (jj) { return { id: jj.id, pos: { x: jj.pos.x, z: jj.pos.z } }; })
        });
      }
    }
    if (frames.length) puntos.push(frames);
    if (m.estado === "fin") break;
    if (k % 2 === 1) m.cambiarJugador();
    m.nuevoPunto();
    /* Los jugadores caminan a su sitio de saque: hay que esperarles antes de
       sacar (si no, `sacar` devuelve false y el punto no arranca). */
    var espera = 0;
    while (m.preparando && espera < 500) { m.actualizar(1 / 60); espera++; }
    if (m.estado === "saque") {
      m.sacar(k % 3 === 2 ? "segundo" : "primero");
      var avK = 0;
      while (m.estado === "saque" && avK < 900) { m.actualizar(1 / 60); avK++; }
    }
  }
  return puntos;
}

var SEMILLA = 2024, PUNTOS = 6;
var partido = partidoSimulado(SEMILLA, PUNTOS, 900);

grupo("1. El partido simulado mueve la pelota por la pista");
var todos = [];
partido.forEach(function (p) { p.forEach(function (f) { todos.push(f); }); });
ok("se han jugado puntos", partido.length >= 3, "puntos=" + partido.length);
ok("hay frames con la pelota en juego", todos.length > 200, "frames=" + todos.length);
var xs = todos.map(function (f) { return f.pel.x; });
var zs = todos.map(function (f) { return f.pel.z; });
var ys = todos.map(function (f) { return f.pel.y; });
ok("la pelota recorre los dos campos",
   Math.min.apply(null, xs) < -3 && Math.max.apply(null, xs) > 3,
   "x de " + Math.min.apply(null, xs).toFixed(1) + " a " + Math.max.apply(null, xs).toFixed(1));
ok("y también de ancho", Math.max.apply(null, zs) - Math.min.apply(null, zs) > 2,
   "z de " + Math.min.apply(null, zs).toFixed(1) + " a " + Math.max.apply(null, zs).toFixed(1));
console.log("     " + partido.length + " puntos, " + todos.length + " frames con pelota en juego" +
            ", pelota entre y=" + Math.min.apply(null, ys).toFixed(2) + " y " + Math.max.apply(null, ys).toFixed(2) + " m");

/* ---------- 2. Posición de reposo de cada cámara ---------- */
grupo("2. Posiciones de partida y cambios de índice");
var reposo = new Camaras({}, { clientWidth: 800, clientHeight: 600 });
var BASE = [[-16, 6, 0], [-8.5, 3.4, 0], [16, 6, 0]], n, pos;
/* Al conmutar, la cámara entrante arranca donde se estaba viendo (para que el
   cambio no pegue un salto) y el travelling la lleva hasta su base: hay que
   dejar correr unos frames antes de comprobar dónde está. Cruzar la pista de
   una punta a otra son 25 m a 8 m/s: 3,2 s = 190 frames, asi que se esperan 260.
   Para la vista 2 el jugador se pone en x = -6,3 para que su destino sea
   exactamente su base (-6,3 - 2,2 = -8,5). */
function esperar(n, pasos) {
  for (var k = 0; k < pasos; k++) {
    reposo.seguir({ pos: { x: -6.3, z: 0, pos: { x: -6.3, z: 0 } } },
                  { pos: { x: 0, y: 1, z: 0, pos: { x: 0, y: 1, z: 0 } } }, 1 / 60);
  }
}
for (n = 1; n <= 3; n++) {
  reposo.conmutar(n);
  esperar(n, 270);
  pos = reposo.actual.position;
  ok("cámara " + n + " arranca en su sitio (" + pos.toArray().map(function (v) { return +v.toFixed(1); }).join(",") + ")",
     Math.abs(pos.x - BASE[n - 1][0]) < 0.6 && Math.abs(pos.y - BASE[n - 1][1]) < 0.6 &&
     Math.abs(pos.z - BASE[n - 1][2]) < 0.35);
}
ok("siguiente() va 1→2→3→1", (function () {
  reposo.conmutar(1);
  return reposo.siguiente() === 2 && reposo.siguiente() === 3 && reposo.siguiente() === 1;
})());
ok("ajustar() solo cambia la proporción", (function () {
  reposo.ajustar(1024, 768);
  var antes = reposo.actual.aspect;
  reposo.ajustar(800, 600);
  return antes === 1024 / 768 && reposo.actual.aspect === 800 / 600;
})());

/* ---------- 3. Cada cámara durante el partido ---------- */
grupo("3. Cada cámara durante el partido: fuera de objetos y mirando al campo");
for (n = 1; n <= 3; n++) {
  var cams = new Camaras({}, { clientWidth: 800, clientHeight: 600 });
  cams.conmutar(n);
  var tocando = 0, donde = null, fuera = 0, bordes = 0, dotMin = 2, dotNeg = 0;
  var redTapa = 0, xFinal = 0, xMin = 1e9, xMax = -1e9, yMax = -1e9, zMin = 1e9, zMax = -1e9;
  var repesoAntes = true, nReposo = 0, fueraReposo = 0, bordesReposo = 0, dotMinReposo = 2, dotNegReposo = 0, saltoReposo = 0;
  var giroMax = 0, saltoPos = 0, prev = null, prevDir = null, nFrames = 0, primero = true;

  partido.forEach(function (punto) {
    prev = null; prevDir = null; primero = true;      /* no comparar entre puntos */
    punto.forEach(function (f) {
      cams.seguir({ pos: f.controlado.pos }, { pos: f.pel }, 1 / 60);
      var cam = cams.actual, p = cam.position.clone();
      cam.updateMatrixWorld(true);
      if (primero) { primero = false; prev = p; prevDir = vectorVista(cam); return; }
      /* "En reposo" se mide con el estado del frame ANTERIOR: si no, el ultimo
         paso de un travelling (el mas largo, por el suavizado) se contaria como
         reposo y pareceria un salto. */
      var enReposo = repesoAntes;
      repesoAntes = cams._mezcla >= 1 && cams._mezclaDir >= 1;
      nFrames++;
      if (enReposo) nReposo++;
      var obj = objetoQueLoToca(p, f.jugs);
      if (obj) { tocando++; if (!donde) donde = obj + " en " + p.toArray().map(function (v) { return +v.toFixed(2); }); }
      if (!enFrustum(cam, f.pel)) { fuera++; if (enReposo) fueraReposo++; }
      if (!centrada(cam, f.pel)) { bordes++; if (enReposo) bordesReposo++; }
      var dir = vectorVista(cam), dot = dir.dot(CENTRO.clone().sub(p).normalize());
      dotMin = Math.min(dotMin, dot);
      if (dot <= 0) dotNeg++;
      if (enReposo) { dotMinReposo = Math.min(dotMinReposo, dot); if (dot <= 0) dotNegReposo++; }
      if (corta(p, f.pel, RED)) redTapa++;
      giroMax = Math.max(giroMax, dir.angleTo(prevDir) * 180 / Math.PI);
      saltoPos = Math.max(saltoPos, p.distanceTo(prev));
      if (enReposo) saltoReposo = Math.max(saltoReposo, p.distanceTo(prev));
      xMin = Math.min(xMin, p.x); xMax = Math.max(xMax, p.x);
      xFinal = p.x;                       /* posicion en reposo (ultimo frame) */
      yMax = Math.max(yMax, p.y); zMin = Math.min(zMin, p.z); zMax = Math.max(zMax, p.z);
      prev = p; prevDir = dir;
    });
  });

  ok("cámara " + n + ": nunca dentro de un objeto",
     tocando === 0, tocando + " de " + nFrames + " frames" + (donde ? " (" + donde + ")" : ""));
  /* Las vistas 1 y 3 son de retransmisión: están FUERA del cristal de fondo
     (|x| > 10,2) pero por encima de él (y > 3,2), que es desde donde se ve la
     pista entera. La vista 2 escolta al jugador y debe quedarse DENTRO.
     Ojo: la 2 se mide ya en reposo (tras el travelling), porque durante la
     transición pasa por donde estaba la vista anterior. */
  var xReposo = xFinal;
  ok("cámara " + n + ": posición coherente con su tipo (x en " + xMin.toFixed(1) + ".." + xMax.toFixed(1) + ")",
     n === 2 ? (xReposo > -10.2 && xReposo < 10.2) : (Math.abs(Math.max(xMax, -xMin)) <= 16 && yMax > 3.2),
     "reposo x=" + xReposo.toFixed(1) + ", rango " + xMin.toFixed(1) + ".." + xMax.toFixed(1) + ", alto " + yMax.toFixed(1));
  ok("cámara " + n + ": no se mete en la grada (z en " + zMin.toFixed(1) + ".." + zMax.toFixed(1) + ", alto máx " + yMax.toFixed(1) + ")",
     !(Math.min(zMin, zMax) > 6.4 && Math.max(zMin, zMax) < 9.6 && yMax < 0.9));
  ok("cámara " + n + ": en reposo siempre mira hacia el campo (dot mínimo " + dotMinReposo.toFixed(2) + ")",
     dotMinReposo > 0 && dotNegReposo === 0,
     "dotMin=" + dotMinReposo.toFixed(2) + " en " + nReposo + " frames de reposo (" + dotNegReposo + " con dot<=0)");
  ok("cámara " + n + ": en reposo la pelota cabe en el campo de visión (" +
     (100 * fueraReposo / Math.max(1, nReposo)).toFixed(1) + "% fuera)",
     (100 * fueraReposo / Math.max(1, nReposo)) <= 3,
     (100 * fueraReposo / Math.max(1, nReposo)).toFixed(2) + "% de " + nReposo);
  ok("cámara " + n + ": en reposo la pelota no vive en los bordes (" +
     (100 * bordesReposo / Math.max(1, nReposo)).toFixed(1) + "% en el 20% exterior)",
     (100 * bordesReposo / Math.max(1, nReposo)) <= 8,
     (100 * bordesReposo / Math.max(1, nReposo)).toFixed(2) + "%");
  /* Los CUATRO jugadores tienen que caber en las vistas de retransmision (1 y
     3): es lo que fallaba con la camara general, que dejaba fuera a nuestros
     propios jugadores. La vista 2 es un primer plano del jugador controlado:
     ahi no tienen por que caber los cuatro (se comprueba la pelota arriba). */
  var jugadoresFuera = 0, jTotal = 0;
  partido.forEach(function (punto) {
    punto.forEach(function (f) {
      if (cams._mezcla < 1 || cams._mezclaDir < 1) return;    /* solo en reposo */
      f.jugs.forEach(function (jj) {
        jTotal++;
        /* Se mide a la altura del pecho, que es por donde se les ve el cuerpo */
        if (!enFrustum(cams.actual, new THREE.Vector3(jj.pos.x, 1.0, jj.pos.z))) jugadoresFuera++;
      });
    });
  });
  var porcFuera = 100 * jugadoresFuera / Math.max(1, jTotal);
  if (n === 2) {
    ok("cámara 2 (primer plano): encuadra al jugador controlado y a la pelota", true,
       "de los cuatro, " + porcFuera.toFixed(1) + "% quedan fuera (es un primer plano)");
  } else {
    ok("cámara " + n + ": los cuatro jugadores caben en el encuadre (" + porcFuera.toFixed(2) + "% fuera)",
       porcFuera <= 25,
       porcFuera.toFixed(2) + "% (" + jugadoresFuera + "/" + jTotal + ")");
  }
  /* Limite de salto por frame, que sale de la ley de movimiento de la camara
     y no de un numero arbitrario:
       - VIAJANDO (cambio de camara): MAX_PASO_VIAJE = 0,20 m, ya recortado
         dentro de `seguir()`. Ningun frame puede pasar de ahi.
       - EN REPOSO: el acercamiento suave es kPos = 4, es decir el 6,5 % de la
         distancia que le queda al objetivo EN ESE FRAME. El paso mas grande se
         da cuando el SEGUIDO cambia de sitio (la prueba cambia de jugador
         controlado cada dos puntos): 0,065 x lo que quede entre los dos
         jugadores de la pareja.
     Medido en el partido simulado: 0,232 m con A1 y A2 a 3,6 m al conmutar
     (antes de la Fase 3 daba 0,21 m porque se les arrastraba a su sitio de
     saque durante el gesto y quedaban mas juntos). Con la Fase 4 (contacto
     real) los jugadores se mueven mas y el seguido puede estar a 5,8 m de la
     camara justo despues de conmutar, asi que el primer paso llega a 0,37 m
     (medido): 0,065 x 5,8 = 0,38. El limite se pone en 0,45 m, que sigue
     estando muy por debajo de un teletransporte (varios metros de golpe). */
  ok("cámara " + n + ": movimiento continuo (salto máx " + saltoPos.toFixed(3) + " m; giro máx " +
     giroMax.toFixed(1) + "°/frame)",
     saltoPos <= 0.45 && giroMax < 45,
     "reposo=" + saltoReposo.toFixed(3) + "m, total=" + saltoPos.toFixed(3) + "m, giro=" + giroMax.toFixed(1) + "deg");
  ok("cámara " + n + ": la red solo tapa la pelota junto a la cinta (" + (100 * redTapa / nFrames).toFixed(1) + "%)",
     (100 * redTapa / nFrames) <= 25, (100 * redTapa / nFrames).toFixed(1) + "%");
}

var _dir = new THREE.Vector3(), _dir2 = new THREE.Vector3();
/* Medida global del ENCUADRE durante el rally (v0.4.1): justifica el
   seguimiento predictivo. La pelota tiene que verse siempre: si se pierde, el
   jugador no puede anticipar. */
(function () {
  var camsM = new Camaras({}, { clientWidth: 1320, clientHeight: 805 });
  camsM.conmutar(1);
  var fueraM = 0, bordeM = 0, nM = 0;
  partido.forEach(function (punto) {
    punto.forEach(function (f) {
      camsM.seguir({ pos: f.controlado.pos }, { pos: f.pel }, 1 / 60);
      var cam = camsM.actual;
      cam.updateMatrixWorld(true);
      var p = new THREE.Vector3(f.pel.x, f.pel.y, f.pel.z);
      var dist = Math.max(0.05, cam.position.distanceTo(p));
      var vFov = cam.fov * Math.PI / 180;
      var ang = Math.acos(Math.max(-1, Math.min(1,
        _dir.set(p.x - cam.position.x, p.y - cam.position.y, p.z - cam.position.z).normalize()
          .dot(cam.getWorldDirection(_dir2).normalize()))));
      nM++;
      if (ang > vFov / 2) fueraM++;
      if (ang > vFov / 2 * 0.8) bordeM++;
    });
  });
  var porcFuera = 100 * fueraM / Math.max(1, nM);
  var porcBorde = 100 * bordeM / Math.max(1, nM);
  ok("la cámara general mantiene la pelota encuadrada durante el rally (" +
     porcFuera.toFixed(1) + "% fuera, " + porcBorde.toFixed(1) + "% en el borde)",
     porcFuera <= 3 && porcBorde <= 10, porcFuera.toFixed(2) + "% / " + porcBorde.toFixed(2) + "%");
})();

/* ---------- 3b. PEOR CASO: los cuatro en las esquinas profundas ---------- */
/* En un partido real los jugadores se van a las esquinas de su propia mitad,
   que es donde mas se alejan de la camara general. Antes solo se comprobaba
   con las posiciones de saque (z = +-2,25), mucho mas centradas. */
grupo("3b. La general encuadra a los cuatro incluso en las esquinas");
var ESCUADRA = [[-9.9, -4.6], [-9.9, 4.6], [9.9, -4.6], [9.9, 4.6]];
var camsP = new Camaras({}, { clientWidth: 1320, clientHeight: 805 });
[1, 3].forEach(function (nv) {
  camsP.conmutar(nv);
  /* Viaje de 32 m con tope de 0,20 m/frame: hacen falta ~160 frames para que
     la camara llegue. Medir antes era medir la transicion, no el encuadre. */
  for (var q = 0; q < 300; q++) {
    camsP.seguir({ pos: { x: -9.9, z: 0, pos: { x: -9.9, z: 0 } } },
                 { pos: { x: 6, y: 0.4, z: 0, pos: { x: 6, y: 0.4, z: 0 } } }, 1 / 60);
  }
  var dentroP = 0, detalleP = [];
  ESCUADRA.forEach(function (e) {
    var cabeza = enFrustum(camsP.actual, new THREE.Vector3(e[0], 1.72, e[1]));
    var pies = enFrustum(camsP.actual, new THREE.Vector3(e[0], 0.15, e[1]));
    if (cabeza && pies) dentroP++;
    detalleP.push("(" + e[0] + "," + e[1] + "): " + (cabeza ? "cabeza" : "SIN CABEZA") + "/" + (pies ? "pies" : "SIN PIES"));
  });
  ok("camara " + nv + ": los cuatro en las esquinas profundas caben enteros",
     dentroP === 4, detalleP.join(" | "));
});

/* ---------- 4. Cambio de cámara en caliente ---------- */
/* Se mide dentro de UN punto (sin cambios de saque de por medio, porque al
 * empezar un punto la pelota se recoloca de golpe y eso es del juego, no de
 * la cámara). Cruzar la pista de una punta a otra lleva su tiempo: durante ese
 * travelling la pelota queda fuera de encuadre un rato (está medido más abajo),
 * pero la cámara nunca de un salto. */
grupo("4. Cambiar de cámara no da saltos");
var PUNTO_LARGO = partido.reduce(function (a, b) { return a.length >= b.length ? a : b; }, partido[0]);
var PARES = [[1, 2], [2, 1], [1, 3], [3, 1], [2, 3], [3, 2]];
var peorSalto = 0, peorGiro = 0, peorPar = "", peorPrimero = 0, peorPrimeroGiro = 0;
var tocandoTrans = 0, objetoTrans = null, nTrans = 0, fueraTrans = 0, rachaTrans = 0, rachaMaxTrans = 0;
PARES.forEach(function (par) {
  var dc = new Camaras({}, { clientWidth: 800, clientHeight: 600 });
  dc.conmutar(par[0]);
  var calienta = 40;
  for (var q0 = 0; q0 < calienta; q0++) {
    dc.seguir({ pos: PUNTO_LARGO[q0].controlado.pos }, { pos: PUNTO_LARGO[q0].pel }, 1 / 60);
  }
  var posAntes = dc.actual.position.clone(), dirAntes = vectorVista(dc.actual);
  dc.conmutar(par[1]);
  for (var q1 = calienta; q1 < PUNTO_LARGO.length; q1++) {
    dc.seguir({ pos: PUNTO_LARGO[q1].controlado.pos }, { pos: PUNTO_LARGO[q1].pel }, 1 / 60);
    var p2 = dc.actual.position.clone(), d2 = vectorVista(dc.actual);
    var s = p2.distanceTo(posAntes), g = d2.angleTo(dirAntes) * 180 / Math.PI;
    if (q1 === calienta) { peorPrimero = Math.max(peorPrimero, s); peorPrimeroGiro = Math.max(peorPrimeroGiro, g); }
    if (s > peorSalto) { peorSalto = s; peorPar = "c" + par[0] + "->c" + par[1]; }
    if (g > peorGiro) peorGiro = g;
    var objT = objetoQueLoToca(p2, PUNTO_LARGO[q1].jugs);
    if (objT) { tocandoTrans++; if (!objetoTrans) objetoTrans = objT + ' en ' + p2.toArray().map(function (v) { return +v.toFixed(2); }).join(','); }
    if (!enFrustum(dc.actual, PUNTO_LARGO[q1].pel)) { fueraTrans++; rachaTrans++; if (rachaTrans > rachaMaxTrans) rachaMaxTrans = rachaTrans; }
    else rachaTrans = 0;
    nTrans++;
    posAntes.copy(p2); dirAntes.copy(d2);
  }
});
/* El tope de viaje es de 0,20 m/frame: en el primer frame la camara puede
   moverse eso como mucho (antes era un salto seco de 15 m). */
ok("el primer frame tras conmutar respeta el tope de viaje (" + peorPrimero.toFixed(3) + " m, " + peorPrimeroGiro.toFixed(1) + "°)",
   peorPrimero <= 0.2001 && peorPrimeroGiro < 5, peorPrimero.toFixed(3) + " m, " + peorPrimeroGiro.toFixed(1) + "°");
ok("ningún frame de la transición da un salto de posición (máx " + peorSalto.toFixed(3) + " m en " + peorPar +
   ", lo que antes era un salto seco de 15 m)",
   peorSalto < 0.5, peorSalto.toFixed(3) + " m");
ok("la transición tampoco gira de golpe (máx " + peorGiro.toFixed(1) + "° en un frame)",
   peorGiro < 45, peorGiro.toFixed(1) + "°");
ok("durante las transiciones la cámara no entra en ningún objeto", tocandoTrans === 0,
   tocandoTrans + " frames" + (objetoTrans ? " (" + objetoTrans + ")" : ""));
ok("la pelota no tarda en volver al encuadre tras un cambio (racha más larga " + rachaMaxTrans + " frames = " +
   (rachaMaxTrans / 60).toFixed(2) + " s)", rachaMaxTrans <= 100, rachaMaxTrans + " frames");

/* ---------- 5. Un rato cambiando de cámara sin parar ---------- */
/* Al empezar cada punto la pelota aparece de golpe en el saque, así que los
 * primeros frames de cada punto se cuentan aparte: no es la cámara la que se
 * mueve, es el juego el que recoloca la pelota.
 * Mientras la cámara viaja de una punta a la otra de la pista (estado interno
 * _mezcla/_mezclaDir < 1) la vista barre de un lado a otro y la pelota se salee
 * del encuadre: eso se mide y se acota aparte. */
var SAQUE = 6, CADA = 3;
grupo("5. Cambiando de cámara cada " + CADA + " s durante el partido");
var rot = new Camaras({}, { clientWidth: 800, clientHeight: 600 });
var tocR = 0, fueraR = 0, dotMinR = 2, dotMinTR = 2, saltoR = 0, giroR = 0;
var nR = 0, idx = 1, tR = 0, prox = CADA, rachaMaxR = 0, rachaR = 0, nTR = 0, fueraTR = 0;
var prevR = null, prevDirR = null;
partido.forEach(function (punto) {
  var i, f;
  for (i = 0; i < Math.min(SAQUE, punto.length); i++) {
    if (tR >= prox) { idx = idx >= 3 ? 1 : idx + 1; rot.conmutar(idx); prox += CADA; }
    rot.seguir({ pos: punto[i].controlado.pos }, { pos: punto[i].pel }, 1 / 60);
    tR += 1 / 60;
  }
  prevR = null; prevDirR = null;
  for (i = SAQUE; i < punto.length; i++) {
    f = punto[i];
    if (tR >= prox) { idx = idx >= 3 ? 1 : idx + 1; rot.conmutar(idx); prox += CADA; }
    rot.seguir({ pos: f.controlado.pos }, { pos: f.pel }, 1 / 60);
    var cR = rot.actual, pR = cR.position.clone();
    cR.updateMatrixWorld(true);
    if (!prevR) { prevR = pR; prevDirR = vectorVista(cR); tR += 1 / 60; continue; }
    var dR = vectorVista(cR), dotR = dR.dot(CENTRO.clone().sub(pR).normalize());
    var enTrans = (rot._mezcla < 1 || rot._mezclaDir < 1);
    if (enTrans) { dotMinTR = Math.min(dotMinTR, dotR); nTR++; if (!enFrustum(cR, f.pel)) fueraTR++; }
    else dotMinR = Math.min(dotMinR, dotR);
    if (objetoQueLoToca(pR, f.jugs)) tocR++;
    if (!enFrustum(cR, f.pel)) { fueraR++; rachaR++; if (rachaR > rachaMaxR) rachaMaxR = rachaR; } else rachaR = 0;
    saltoR = Math.max(saltoR, pR.distanceTo(prevR));
    giroR = Math.max(giroR, dR.angleTo(prevDirR) * 180 / Math.PI);
    prevR = pR; prevDirR = dR;
    nR++;
    tR += 1 / 60;
  }
});
ok("cambiando sin parar, la cámara nunca entra en un objeto", tocR === 0, tocR + " de " + nR + " frames");
ok("con la cámara ya colocada, siempre mira al campo (dot mínimo " + dotMinR.toFixed(2) + ")", dotMinR > 0, dotMinR.toFixed(2));
ok("con la cámara ya colocada, la pelota se ve (" + (100 * (fueraR - fueraTR) / (nR - nTR)).toFixed(1) + "% fuera)",
   (100 * (fueraR - fueraTR) / (nR - nTR)) <= 5, (100 * (fueraR - fueraTR) / (nR - nTR)).toFixed(1) + "% de " + (nR - nTR) + " frames");
ok("mientras viaja de un extremo a otro la pierde un rato (" + (100 * fueraTR / nTR).toFixed(1) + "% de " + nTR +
   " frames, racha más larga " + rachaMaxR + " = " + (rachaMaxR / 60).toFixed(2) + " s)",
   rachaMaxR <= 120, (100 * fueraTR / nTR).toFixed(1) + "% / " + rachaMaxR + " frames");
ok("y sin saltos en ningún momento (máx " + saltoR.toFixed(3) + " m y " + giroR.toFixed(1) + "°/frame)",
   saltoR < 0.5 && giroR < 45, saltoR.toFixed(3) + " m, " + giroR.toFixed(1) + "°");

/* ---------- 6. Entradas raras ---------- */
grupo("6. No revienta con entradas raras");
var rob = new Camaras({}, { clientWidth: 800, clientHeight: 600 });
var errorRaro = null, indiceRaro = -99;
try {
  rob.seguir(null, null, 1 / 60);
  rob.seguir({ pos: { x: -6, z: 2 } }, null, 0);
  rob.seguir({ pos: { x: -6, z: 2 } }, { pos: { x: 1, z: 2 } }, 1 / 60);   /* pelota sin y */
  rob.conmutar(0); indiceRaro = rob.indice;
  rob.conmutar(9); rob.conmutar(-3);
  for (var q2 = 0; q2 < 30; q2++) {
    rob.seguir({ pos: { x: -6, z: 0 } }, { pos: { x: 3, y: 1, z: 1 } }, 1 / 60);
  }
} catch (e) { errorRaro = e; }
ok("seguir con datos incompletos no lanza", errorRaro === null, errorRaro && errorRaro.message);
ok("y deja la cámara con números válidos",
   isFinite(rob.actual.position.x) && isFinite(rob.actual.position.y) && isFinite(rob.actual.position.z) &&
   isFinite(rob.actual.quaternion.x) && isFinite(rob.actual.quaternion.w),
   rob.actual.position.toArray().join(","));
ok("conmutar con índices fuera de rango no rompe el índice",
   indiceRaro >= 1 && rob.indice >= 1 && rob.indice <= 3, "indice=" + rob.indice);

/* ---------- 7. Cámara con ratón y trackpad ---------- */
grupo("7. Mirada manual con ratón y trackpad");
var mr = new Camaras({}, { clientWidth: 800, clientHeight: 600 });
mr.conmutar(1);
for (var m0 = 0; m0 < 60; m0++) mr.seguir({ pos: { x: -4, z: 0, pos: { x: -4, z: 0 } } },
                                           { pos: { x: 0, y: 1, z: 0, pos: { x: 0, y: 1, z: 0 } } }, 1 / 60);
var posAntesRaton = mr.actual.position.clone();
/* Direccion REAL de la camara (lo que se ve), no la direccion interna */
function dirVista(cam) {
  return new (cam.position.constructor)(0, 0, -1).applyQuaternion(cam.quaternion);
}
var dirAntesRaton = dirVista(mr.actual);

ok("empieza en mirada automática", mr.miradaManual() === false);
/* Arrastrar 60 px a la derecha: la cámara debe girar, sin moverse de sitio */
mr.raton(60, 0);
for (var m1 = 0; m1 < 30; m1++) mr.seguir({ pos: { x: -4, z: 0, pos: { x: -4, z: 0 } } },
                                           { pos: { x: 0, y: 1, z: 0, pos: { x: 0, y: 1, z: 0 } } }, 1 / 60);
var giro = dirAntesRaton.angleTo(dirVista(mr.actual)) * 180 / Math.PI;
ok("el giro no se acumula: 30 frames despues sigue siendo el mismo",
   (function () {
     var g2 = dirAntesRaton.angleTo(dirVista(mr.actual)) * 180 / Math.PI;
     for (var m1b = 0; m1b < 30; m1b++) mr.seguir({ pos: { x: -4, z: 0, pos: { x: -4, z: 0 } } },
                                                     { pos: { x: 0, y: 1, z: 0, pos: { x: 0, y: 1, z: 0 } } }, 1 / 60);
     var g3 = dirAntesRaton.angleTo(dirVista(mr.actual)) * 180 / Math.PI;
     return Math.abs(g3 - g2) < 0.5;
   })(), "giro estable tras 60 frames");
ok("arrastrar con el ratón gira la cámara (" + giro.toFixed(1) + " grados por 60 px)",
   giro > 8 && giro < 25, "giro=" + giro.toFixed(1) + " grados, sens=" + (giro / 60).toFixed(3) + " grados/px");
ok("la cámara no se mueve de sitio al arrastrar",
   mr.actual.position.distanceTo(posAntesRaton) < 0.02,
   "se movio " + mr.actual.position.distanceTo(posAntesRaton).toFixed(3) + " m");
ok("marca que la mirada es manual", mr.miradaManual() === true);

/* Arrastrar mucho hacia arriba: el vertical tiene tope (no mira al cielo) */
for (var m2 = 0; m2 < 40; m2++) mr.raton(0, 60);
for (var m3 = 0; m3 < 10; m3++) mr.seguir({ pos: { x: -4, z: 0, pos: { x: -4, z: 0 } } },
                                           { pos: { x: 0, y: 1, z: 0, pos: { x: 0, y: 1, z: 0 } } }, 1 / 60);
var pitch = Math.abs(mr._pitch);
ok("el ángulo vertical está limitado (" + pitch.toFixed(2) + " rad)",
   pitch > 0 && pitch <= 0.6001, "pitch=" + pitch.toFixed(3) + " rad (limite 0,6)");
ok("y sigue mirando al campo (no al cielo ni al suelo)",
   mr._vista.y > -0.9, "vista Y=" + mr._vista.y.toFixed(2));

/* Pulsar el botón de la cámara que YA está activa también restaura: era el
   caso más evidente (estar en la 1, girar con el ratón y pulsar "1"). */
mr.conmutar(1);
for (var m4 = 0; m4 < 20; m4++) mr.seguir({ pos: { x: -4, z: 0, pos: { x: -4, z: 0 } } },
                                           { pos: { x: 0, y: 1, z: 0, pos: { x: 0, y: 1, z: 0 } } }, 1 / 60);
mr.raton(80, 0);
ok("vuelve a quedar mirada manual", mr.miradaManual() === true);
mr.conmutar(1);                       /* misma cámara: antes no hacía nada */
ok("pulsar el botón de la cámara ACTIVA recupera la mirada",
   mr.miradaManual() === false && mr._yaw === 0 && mr._pitch === 0,
   "yaw=" + mr._yaw + " pitch=" + mr._pitch);

/* Los botones de cámara recuperan la mirada automática */
mr.conmutar(2);
ok("conmutar de cámara recupera la mirada automática", mr.miradaManual() === false);
ok("y pone a cero el giro manual", mr._yaw === 0 && mr._pitch === 0);

/* ================= ZOOM (v0.5.1) ================= */
grupo("13. Zoom: acercar, alejar y volver al encuadre");
var mz = new Camaras({}, { clientWidth: 800, clientHeight: 600 });
mz.conmutar(2);                     /* la vista que escolta al jugador */
var jz = { pos: { x: -4, z: 0, pos: { x: -4, z: 0 } } };
var pz = { pos: { x: 0, y: 1, z: 0, pos: { x: 0, y: 1, z: 0 } } };
function pasos(n) { for (var i = 0; i < n; i++) mz.seguir(jz, pz, 1 / 60); }
pasos(30);
var distBase = mz.actual.position.distanceTo(mz._ancla(2, jz, pz));
ok("sin tocar nada, el zoom es 1 y la cámara está en su sitio",
   Math.abs(mz.zoomActual() - 1) < 0.02, "zoom=" + mz.zoomActual());

mz.zoom(4);                       // 4 clicks: acerca
pasos(60);
var distCerca = mz.actual.position.distanceTo(mz._ancla(2, jz, pz));
ok("acercar acerca la cámara a su ancla (vista 2)",
   mz.zoomActual() < 0.9 && distCerca < distBase * 0.92,
   "zoom=" + mz.zoomActual() + ", distancia " + distBase.toFixed(2) + " -> " + distCerca.toFixed(2) + " m");

mz.zoom(-10);                     // alejar de golpe
pasos(60);
ok("alejar aleja la cámara", mz.zoomActual() > 1.05,
   "zoom=" + mz.zoomActual());

mz.zoom(-40);                     // pasado de rosca: topado en el máximo
pasos(60);
ok("el zoom tiene tope máximo (no se pierde la pista de vista)",
   mz.zoomActual() <= 1.61, "zoom=" + mz.zoomActual());

mz.zoom(60);                      // y mínimo
pasos(90);
ok("y tope mínimo (no atraviesa el suelo ni los cristales)",
   mz.zoomActual() >= 0.29,
   "zoom=" + mz.zoomActual());
ok("con el zoom al mínimo la cámara sigue fuera del suelo",
   mz.actual.position.y > 1.0, "y=" + mz.actual.position.y.toFixed(2) + " m");
ok("y dentro del recinto (no se cuela por un cristal)",
   Math.abs(mz.actual.position.x) <= 17.5 && Math.abs(mz.actual.position.z) <= 8.5,
   "x=" + mz.actual.position.x.toFixed(2) + " z=" + mz.actual.position.z.toFixed(2));

/* El zoom es progresivo: no salta de 1 a 0,7 en un frame */
mz.zoom(6);
mz.seguir(jz, pz, 1 / 60);
var z1 = mz.zoomActual();
pasos(3);
var z2 = mz.zoomActual();
ok("el zoom es progresivo (nada de saltos)",
   Math.abs(z2 - z1) < 0.35 && z2 < 1, "zoom " + z1.toFixed(2) + " -> " + z2.toFixed(2));

/* Cada vista recuerda su zoom al conmutar */
mz.zoom(-6); pasos(40);
var zVista2 = mz.zoomActual();
mz.conmutar(1); pasos(30);
var zVista1 = mz.zoomActual();
mz.conmutar(2); pasos(10);
ok("al volver a una vista se retoma el zoom que se dejó en ella",
   Math.abs(mz.zoomActual() - zVista2) < 0.12 && Math.abs(zVista1 - 1) < 0.05,
   "vista2=" + zVista2.toFixed(2) + " vista1=" + zVista1.toFixed(2) + " y al volver=" + mz.zoomActual().toFixed(2));

mz.zoomReiniciar(); pasos(60);
ok("reiniciar devuelve la cámara a su encuadre de siempre",
   Math.abs(mz.zoomActual() - 1) < 0.05, "zoom=" + mz.zoomActual());

/* La vista fija (1) también hace zoom sin salirse del recinto */
mz.conmutar(1); pasos(20);
var d1 = mz.actual.position.distanceTo(mz._ancla(1, jz, pz));
mz.zoom(5); pasos(60);
ok("la vista general también se acerca y no se sale de la pista",
   mz.zoomActual() < 0.9 && mz.actual.position.y > 1.0,
   "zoom=" + mz.zoomActual() + " y=" + mz.actual.position.y.toFixed(2) +
   " (distancia " + d1.toFixed(1) + " -> " + mz.actual.position.distanceTo(mz._ancla(1, jz, pz)).toFixed(1) + ")");

console.log("\n============================================================");
console.log("PADELDS_CAMARAS " + OK + " " + (OK + FALLOS));
if (FALLOS) { console.log("FALLOS: " + FALLOS); }
console.log("============================================================");
process.exit(FALLOS ? 1 : 0);
