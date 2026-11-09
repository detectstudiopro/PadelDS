/* PadelDS — personajes humanos con malla y animaciones reales (v0.5.0)
 *
 * Comprueba, con los .glb descargados y cargados de verdad (GLTFLoader.parse,
 * sin navegador):
 *
 *   1. Los recursos: que están, que son GLB y que traen lo que se espera
 *      (esqueleto Mixamo, clips de locomoción, malla con piel).
 *   2. La integración: cuatro jugadores con el MISMO contrato que el personaje
 *      procedural (`grupo`, `halo`, `actualizar`, `setControlado`, `info`).
 *   3. La locomoción: la cadencia del clip se ata a la velocidad real, así que
 *      el pie de apoyo NO patina (el mismo defecto que se midió en v0.4.2).
 *   4. El pádel: la pala cuelga de la mano derecha a escala constante y LLEGA a
 *      la pelota en el contacto.
 *   5. Que las cuatro copias son independientes (un esqueleto cada uno) y
 *      comparten geometría y texturas (coste de GPU).
 *
 * Node: node test/modelos_humanos_prueba.js
 */
"use strict";

/* --- Stubs mínimos para que GLTFLoader y Personaje funcionen en Node --- */
globalThis.self = globalThis;
function ctxFalso() {
  return {
    fillStyle: "", strokeStyle: "", lineWidth: 1, fillRect: function () {}, clearRect: function () {},
    beginPath: function () {}, arc: function () {}, fill: function () {}, moveTo: function () {},
    lineTo: function () {}, stroke: function () {}, bezierCurveTo: function () {}, save: function () {},
    restore: function () {}, translate: function () {}, transform: function () {},
    createRadialGradient: function () { return { addColorStop: function () {} }; },
    createLinearGradient: function () { return { addColorStop: function () {} }; }
  };
}
function imgFalso() {
  var img = {
    width: 8, height: 8, complete: true, crossOrigin: null, _src: "",
    addEventListener: function (t, f) { if (t === "load") this._onload = f; },
    removeEventListener: function () { this._onload = null; }
  };
  Object.defineProperty(img, "src", {
    set: function () { var s = this; setTimeout(function () { if (s._onload) s._onload.call(s); }, 0); },
    get: function () { return ""; }
  });
  return img;
}
global.document = {
  createElement: function (n) {
    if (n === "canvas") return { width: 0, height: 0, getContext: ctxFalso };
    return imgFalso();
  },
  createElementNS: function (ns, n) {
    if (n === "img") return imgFalso();
    if (n === "canvas") return { width: 0, height: 0, getContext: ctxFalso };
    return { getContext: function () { return null; } };
  }
};
if (typeof URL.createObjectURL !== "function") {
  URL.createObjectURL = function () { return "blob:padelds-falso"; };
  URL.revokeObjectURL = function () {};
}

import * as THREE from "../vendor/three.module.js";
import { readFileSync, statSync } from "node:fs";
import { Humano, cargarPlantillas, medirLocomocion } from "../src/jugadores/Humano.js";
import { Personaje } from "../src/jugadores/Personaje.js";
import { Jugador } from "../src/jugadores/Jugador.js";
import { Pelota } from "../src/fisica/Pelota.js";

var OK = 0, FALLOS = 0;
function ok(n, c, d) {
  if (c) { OK++; console.log("  ok   " + n + (d ? " - " + d : "")); }
  else { FALLOS++; console.log("  FALLO " + n + (d ? " <- " + d : "")); }
}
function grupo(n) { console.log("\n" + n); }

var DT = 1 / 60;
var RUTA = "assets/modelos/";

/* ======================= 1. Recursos ======================= */

grupo("1. Los recursos descargados");
var ficheros = ["Soldier.glb", "Michelle.glb"];
var bytes = {};
ficheros.forEach(function (f) {
  try {
    var st = statSync(RUTA + f);
    bytes[f] = st.size;
    var b = readFileSync(RUTA + f);
    var glb = b.readUInt32LE(0) === 0x46546c67;
    ok(f + " está y es un GLB válido", glb && st.size > 500000,
      (st.size / 1048576).toFixed(2) + " MB");
  } catch (e) {
    ok(f + " está y es un GLB válido", false, e.message);
  }
});

/* ======================= Carga de verdad ======================= */

var t0 = Date.now();
var plantillas = await cargarPlantillas({
  masculino: RUTA + "Deportista.glb",
  femenino: RUTA + "Michelle.glb",
  animaciones: RUTA + "Soldier.glb"
}, {
  masculino: { datos: new Uint8Array(readFileSync(RUTA + "Deportista.glb")).buffer },
  femenino: { datos: new Uint8Array(readFileSync(RUTA + "Michelle.glb")).buffer },
  animaciones: { datos: new Uint8Array(readFileSync(RUTA + "Soldier.glb")).buffer }
});
var tCarga = Date.now() - t0;

grupo("2. Lo que se ha cargado y medido");
ok("los dos modelos cargan y se miden", !!plantillas.masculino && !!plantillas.femenino,
  "carga+medida en " + tCarga + " ms");
ok("el masculino (avatar deportivo) tiene idle/walk/run",
  !!(plantillas.masculino.clips.idle && plantillas.masculino.clips.walk && plantillas.masculino.clips.run),
  "clips: " + Object.keys(plantillas.masculino.clips).join(", "));
ok("los dos personajes reciben los clips ADAPTADOS a su esqueleto",
  plantillas.masculino.clips.walk.retargetizado && plantillas.femenino.clips.walk.retargetizado,
  "masculino: " + Object.keys(plantillas.masculino.clips).join(", ") +
  " | femenino: " + Object.keys(plantillas.femenino.clips).join(", ") +
  " (longitud de pistas: " + plantillas.masculino.clips.walk.tracks.length + " y " +
  plantillas.femenino.clips.walk.tracks.length + ")");
ok("el masculino mide ~1,80 m antes de normalizar",
  plantillas.masculino.alto > 1.6 && plantillas.masculino.alto < 2.0,
  plantillas.masculino.alto.toFixed(3) + " m");
ok("la zancada del clip de andar es la de una persona (0,7-1,0 m)",
  plantillas.masculino.zancada > 0.7 && plantillas.masculino.zancada < 1.0,
  "masculino " + plantillas.masculino.zancada.toFixed(3) + " m, femenino " +
  plantillas.femenino.zancada.toFixed(3) + " m");
ok("la velocidad del clip a escala 1 también (1,3-2,2 m/s)",
  plantillas.masculino.velClip > 1.3 && plantillas.masculino.velClip < 2.2,
  plantillas.masculino.velClip.toFixed(2) + " m/s (femenino " +
  plantillas.femenino.velClip.toFixed(2) + ")");
ok("el brazo da para alcanzar una pelota con la pala puesta",
  (plantillas.masculino.brazo.sup + plantillas.masculino.brazo.ant) > 0.4 &&
  (plantillas.masculino.brazo.sup + plantillas.masculino.brazo.ant + 0.225) > 0.6,
  "brazo " + (plantillas.masculino.brazo.sup + plantillas.masculino.brazo.ant).toFixed(2) +
  " m + pala 0,23 m = alcance " +
  (plantillas.masculino.brazo.sup + plantillas.masculino.brazo.ant + 0.225).toFixed(2) +
  " m (femenino " + (plantillas.femenino.brazo.sup + plantillas.femenino.brazo.ant + 0.225).toFixed(2) + " m)");
ok("el giro para mirar al frente se detecta solo",
  typeof plantillas.masculino.giroBase === "number",
  "masculino " + (plantillas.masculino.giroBase === 0 ? "ya mira +Z" : "giro de 180°") +
  ", femenino " + (plantillas.femenino.giroBase === 0 ? "ya mira +Z" : "giro de 180°"));

/* ======================= Cuatro jugadores ======================= */

function hacerJugadores() {
  return [0, 1, 2, 3].map(function (i) {
    var p = i < 2 ? plantillas.masculino : plantillas.femenino;
    return new Humano({
      plantilla: p, indice: i, equipo: i < 2 ? 0 : 1,
      nombre: ["A1", "A2", "B1", "B2"][i],
      altura: 1.75 + (i % 3) * 0.028,
      controlado: i === 0
    });
  });
}
var pjs = hacerJugadores();

/* Un par de frames de partido antes de medir: es lo que hace el juego, y deja
   las matrices del esqueleto al día (la escala de la pala se ajusta ahí). */
var pelotaFalsa = new Pelota(0, 1.5, 0);
pelotaFalsa.viva = true;
pjs.forEach(function (pj) {
  for (var f = 0; f < 2; f++) {
    pj.actualizar(DT, { jugador: { pos: { x: 0, z: 0 }, swing: 0, swDura: 0.28, mirando: 1 },
      pelota: pelotaFalsa, celebrando: false, derrotado: false });
  }
});

grupo("3. Los cuatro jugadores (contrato con el juego)");
pjs.forEach(function (pj, i) {
  var es = { grupo: pj.grupo instanceof THREE.Object3D, halo: !!pj.halo,
             act: typeof pj.actualizar === "function",
             ctrl: typeof pj.setControlado === "function",
             info: typeof pj.info === "function" };
  ok(pj.nombre + " tiene el mismo contrato que el personaje procedural",
    es.grupo && es.halo && es.act && es.ctrl && es.info,
    "grupo/halo/actualizar/setControlado/info");
});

grupo("4. Escala, pies en el suelo y pala");
var alturas = [], suelos = [], palas = [];
pjs.forEach(function (pj) {
  pj.grupo.updateMatrixWorld(true);
  /* La estatura se mide sobre el MODELO, no sobre el grupo: la pala asoma por
     arriba y estiraría la medida (es equipamiento, no estatura). */
  var c = new THREE.Box3().setFromObject(pj.raiz);
  alturas.push(c.max.y - c.min.y);
  suelos.push(c.min.y);
  var p = pj.puntoPala();
  palas.push(p);
});
ok("cada uno mide la altura que se le pide",
  alturas[0] > 1.73 && alturas[0] < 1.77 && alturas[3] > 1.73 && alturas[3] < 1.77,
  alturas.map(function (a) { return a.toFixed(3); }).join(" / ") + " m");
ok("los pies están en el suelo (sin flotar ni hundirse)",
  suelos.every(function (y) { return Math.abs(y) < 0.03; }),
  "min y = " + suelos.map(function (y) { return y.toFixed(3); }).join(", "));
ok("la pala cuelga de la mano derecha (a la altura de una mano)",
  palas.every(function (p) { return p.y > 0.7 && p.y < 1.7; }),
  palas.map(function (p) { return p.y.toFixed(2); }).join(", ") + " m");

var largosPala = pjs.map(function (pj) {
  var caja = new THREE.Box3().setFromObject(pj.pala);
  return caja.max.y - caja.min.y;
});
ok("la pala mide ~0,45 m en los cuatro (no se hereda la escala del modelo)",
  largosPala.every(function (l) { return l > 0.42 && l < 0.48; }),
  largosPala.map(function (l) { return l.toFixed(3); }).join(" / ") + " m");

/* ======================= Independencia y coste ======================= */

grupo("5. Independencia de los esqueletos y coste compartido");
var huesoRef = pjs[0].huesos.hips;
var posOtras = [1, 2, 3].map(function (i) {
  return pjs[i].huesos.hips;
});
ok("cada jugador tiene SU esqueleto (no comparten huesos)",
  huesoRef !== posOtras[0] && huesoRef !== posOtras[1] && huesoRef !== posOtras[2],
  "4 esqueletos distintos");
var geos = new Set(), mats = new Set(), texs = new Set();
pjs.forEach(function (pj) {
  pj.pieles.forEach(function (s) {
    if (s.geometry) geos.add(s.geometry.uuid);
    var mm = Array.isArray(s.material) ? s.material : [s.material];
    mm.forEach(function (m) {
      if (!m) return;
      mats.add(m.uuid);
      if (m.map) texs.add(m.map.uuid);
    });
  });
});
/* La geometría y las texturas se comparten; los MATERIALES de ropa se clonan
   por jugador (cada uno con el color de su equipo), así que suben un poco: lo
   que importa es que no se multiplican las texturas ni las geometrías. */
ok("geometría y texturas se COMPARTEN entre los cuatro (no se multiplican por 4)",
  geos.size <= 20 && texs.size <= 14,
  geos.size + " geometrías, " + texs.size + " texturas y " + mats.size +
  " materiales (los de ropa, uno por jugador) para los 4");
ok("cada jugador tiene su mezclador de animación", (function () {
  for (var a = 0; a < pjs.length; a++) {
    for (var b = a + 1; b < pjs.length; b++) {
      if (pjs[a].mezclador === pjs[b].mezclador) return false;
    }
  }
  return pjs.every(function (pj) { return !!pj.mezclador; });
})(), "4 mezcladores independientes");
var trisTotal = pjs.reduce(function (a, p) { return a + p.plantilla.tris; }, 0);
ok("el coste de triángulos está en el rango esperado (4 x ~20k)",
  trisTotal > 20000 && trisTotal < 100000,
  trisTotal.toLocaleString("es-ES") + " triángulos en total");

/* ======================= Locomoción ======================= */

grupo("6. La cadencia se ata a la velocidad real");

function simular(pj, vel, pasos, dt) {
  var jj = new Jugador("A1", "A1", "A", { x: -6, z: 0 });
  var pel = new Pelota(0, 1, 0);
  pel.viva = true;
  var frac = vel / 5.2;
  var t = { pieIzq: [], pieDer: [], cuerpo: [], apoyoIzq: [], t: 0 };
  for (var i = 0; i < pasos; i++) {
    jj.mover(1, 0, (dt || DT) * frac);
    pj.actualizar(dt || DT, { jugador: jj, pelota: pel, celebrando: false, derrotado: false });
    pj.grupo.updateMatrixWorld(true);
    t.pieIzq.push(pj.huesos.leftfoot.getWorldPosition(new THREE.Vector3()).clone());
    t.pieDer.push(pj.huesos.rightfoot.getWorldPosition(new THREE.Vector3()).clone());
    t.cuerpo.push(pj.grupo.position.x);
    t.apoyoIzq.push(pj._paso && pj._paso.izq ? { x: pj._paso.izq.x, z: pj._paso.izq.z } : null);
    t.t += dt || DT;
  }
  return t;
}

var s25 = simular(pjs[0], 2.5, 150);
ok("andando a 2,5 m/s se usa el clip de andar", pjs[0]._accionLoco === "walk",
  "locomoción = " + pjs[0]._accionLoco);
var tsWalk = pjs[0].acciones.walk.timeScale;
var esperado = 2.5 / plantillas.masculino.velClip;
ok("el timeScale del clip es vel/velClip (ni de más ni de menos)",
  Math.abs(tsWalk - esperado) < 0.15,
  "timeScale " + tsWalk.toFixed(2) + " ≈ " + esperado.toFixed(2) +
  " (velClip " + plantillas.masculino.velClip.toFixed(2) + " m/s)");

/* Deslizamiento: se mide sobre el BLOQUEO DE PLANTA. Mientras el pie está
   apoyado, el personaje guarda dónde aterrizó (`_paso`) y la pierna lo sostiene
   ahí. Se mide, en esos frames, cuánto se separa el pie del sitio donde
   aterrizó: si el bloqueo funciona, unos pocos centímetros; si patina, el pie
   se va con el cuerpo. (Medir el recorrido del pie en los frames de "suelo" no
   servía: el balanceo empieza con el pie todavía abajo y se colaba.) */
function deslizamiento(sim) {
  var lejos = 0, avance = 0, cuerpoAnt = null, plantado = 0;
  for (var i = 0; i < sim.cuerpo.length; i++) {
    var av = cuerpoAnt === null ? 0 : sim.cuerpo[i] - cuerpoAnt;
    cuerpoAnt = sim.cuerpo[i];
    var apoyo = sim.apoyoIzq[i];
    if (!apoyo) continue;
    avance += av;
    plantado++;
    var dx = sim.pieIzq[i].x - apoyo.x, dz = sim.pieIzq[i].z - apoyo.z;
    lejos = Math.max(lejos, Math.hypot(dx, dz));
  }
  return { ratio: lejos / Math.max(0.08, avance), frames: plantado, pie: lejos, avance: avance };
}
var s50 = simular(pjs[1], 5.0, 60);
ok("a 5 m/s se pasa a correr", pjs[1]._accionLoco === "run", "locomoción = " + pjs[1]._accionLoco);
var tsRun = pjs[1].acciones.run.timeScale;
/* Cada clip con su medida: el de correr tiene su propia zancada y cadencia. */
var velRun = plantillas.masculino.velocidades.run.velClip;
var espRun = 5.0 / velRun;
ok("el clip de correr también se ata a la velocidad",
  Math.abs(tsRun - espRun) < 0.2,
  "timeScale " + tsRun.toFixed(2) + " ≈ " + espRun.toFixed(2));
var d50 = deslizamiento(s50);
ok("y el pie de apoyo tampoco patina corriendo",
  d50.ratio < 0.50,
  "ratio " + d50.ratio.toFixed(2) + " (pie " + (d50.pie * 100).toFixed(0) +
  " cm, cuerpo " + (d50.avance * 100).toFixed(0) + " cm en " + d50.frames + " frames plantado)");

var sIdle = simular(pjs[2], 0.0, 40);
ok("parado se vuelve al idle", pjs[2]._accionLoco === "idle",
  "locomoción = " + pjs[2]._accionLoco);
ok("y los dos pies se quedan en el suelo",
  (function () {
    var c = pjs[2].huesos.leftfoot.getWorldPosition(new THREE.Vector3());
    var d = pjs[2].huesos.rightfoot.getWorldPosition(new THREE.Vector3());
    return c.y < 0.30 && d.y < 0.30 && Math.abs(c.y - d.y) < 0.16;
  })(),
  "tobillos a " + pjs[2].huesos.leftfoot.getWorldPosition(new THREE.Vector3()).y.toFixed(3) +
  " y " + pjs[2].huesos.rightfoot.getWorldPosition(new THREE.Vector3()).y.toFixed(3) + " m");

/* La mujer lleva clips adaptados: con sus proporciones el tobillo se hundía 15
   cm al andar y 34 cm al correr. El clamp de planta lo corrige. */
function hundimiento(pj, vel, pasos) {
  var jj = new Jugador("A1", "A1", "A", { x: -6, z: 0 });
  var pel = new Pelota(0, 1, 0);
  pel.viva = true;
  var min = 1e9;
  for (var i = 0; i < pasos; i++) {
    jj.mover(1, 0, DT * (vel / 5.2));
    pj.actualizar(DT, { jugador: jj, pelota: pel, celebrando: false, derrotado: false });
    pj.grupo.updateMatrixWorld(true);
    min = Math.min(min, pj.huesos.leftfoot.getWorldPosition(new THREE.Vector3()).y);
    min = Math.min(min, pj.huesos.rightfoot.getWorldPosition(new THREE.Vector3()).y);
  }
  return min;
}
var minFemAnda = hundimiento(pjs[2], 2.5, 120);
var minFemCorre = hundimiento(pjs[2], 5.0, 80);
ok("a la mujer no se le hunden los pies ni andando ni corriendo",
  minFemAnda > -0.02 && minFemCorre > -0.02,
  "tobillo más bajo: " + minFemAnda.toFixed(3) + " m andando, " + minFemCorre.toFixed(3) + " m corriendo");
var minMasc = hundimiento(pjs[0], 2.5, 120);
ok("y al hombre tampoco (sus clips son los suyos, pero se comprueba)",
  minMasc > -0.02, "tobillo más bajo " + minMasc.toFixed(3) + " m");

/* ======================= El pádel ======================= */

grupo("7. La pala llega a la pelota en el contacto");

/* Un jugador falso con un swing en curso: el estado que da el motor. El motor
   baja `swing` de 1 a 0 a lo largo de `swDura` (contacta casi al principio), así
   que aquí se reproduce esa caída real: si se cortara en seco a los 0,10 s, la
   cinemática inversa y el lanzamiento del cuerpo no darían tiempo a actuar. */
function golpear(pj, bola, opt) {
  var o = opt || {};
  var swDura = o.dura || 0.28;
  var res = [];
  var n = o.pasos || 30;
  for (var i = 0; i < n; i++) {
    var t = i * DT;
    var swing = Math.max(0, 1 - t / swDura);
    var jj = {
      pos: { x: 0, z: 0 }, swing: swing, tipoGolpe: o.tipo || "plano",
      swDura: swDura, saqueFase: o.fase || null,
      saqueContacto: o.contacto || null, mirando: 1
    };
    pj.actualizar(DT, { jugador: jj, pelota: { pos: bola }, celebrando: false, derrotado: false });
    pj.grupo.updateMatrixWorld(true);
    res.push({
      pala: pj.puntoPala(),
      acc: pj._accion,
      alcanza: pj._resIK ? pj._resIK.alcanza : null,
      dist: pj._resIK ? (pj._resIK.dist === undefined ? null : pj._resIK.dist) : null
    });
  }
  return res;
}

/* Pelota delante y a la altura de la cintura: un golpe normal.
   Cada gesto con un personaje RECIÉN CREADO: si se reutiliza uno, arrastra el
   estado del gesto anterior (fundido, estirón, tiempo del clip) y la medida
   sale falseada. */
function nuevo(nombre, indice, equipo) {
  var p = indice < 2 ? plantillas.masculino : plantillas.femenino;
  return new Humano({ plantilla: p, indice: indice, equipo: equipo, nombre: nombre, altura: 1.75 });
}
var bola = { x: 0.55, y: 0.85, z: 0 };
var rGolpe = golpear(nuevo("A1", 0, 0), bola);
var distMin = Math.min.apply(null, rGolpe.map(function (r) {
  return r.pala.distanceTo(new THREE.Vector3(bola.x, bola.y, bola.z));
}));
ok("durante el golpe la pala pasa a menos de 15 cm de la pelota",
  distMin < 0.15,
  "mínima distancia " + (distMin * 100).toFixed(1) + " cm");
ok("la cinemática inversa coloca el brazo sin estirarlo de más",
  rGolpe.some(function (r) { return r.dist !== null && r.dist !== undefined && r.dist < 0.32; }),
  "distancia del gesto a la pelota: " + rGolpe.map(function (r) {
    return r.dist === null || r.dist === undefined ? "—" : (r.dist * 100).toFixed(0);
  }).join(", ") + " cm");
ok("el gesto tiene principio y fin (vuelve a locomoción)",
  rGolpe[rGolpe.length - 1].acc !== "golpe",
  "acción al final = " + rGolpe[rGolpe.length - 1].acc);

/* Remate: pelota alta, hay que subir el brazo. */
var bolaAlta = { x: 0.7, y: 2.1, z: 0 };
var rRemate = golpear(nuevo("A2", 1, 0), bolaAlta, { tipo: "remate", pasos: 34 });
ok("el remate también llega (la pelota está a 2,1 m)",
  rRemate.some(function (r) {
    return r.pala.distanceTo(new THREE.Vector3(bolaAlta.x, bolaAlta.y, bolaAlta.z)) < 0.30;
  }),
  "mínima " + (Math.min.apply(null, rRemate.map(function (r) {
    return r.pala.distanceTo(new THREE.Vector3(bolaAlta.x, bolaAlta.y, bolaAlta.z));
  })) * 100).toFixed(1) + " cm");

/* Saque: el motor marca la fase "contacto" y da el punto exacto.
   El arco del saque dura lo que dura la SECUENCIA de saque (1,60 s), así que
   hacen falta más frames para recorrerla entera: el tramo del impacto cae
   entre el 35 % y el 70 % del gesto (medido en el juego: contacto real a 1,2 s). */
var puntoSaque = { x: 0.35, y: 0.62, z: 0.1 };
var rSaque = golpear(nuevo("B1", 2, 1), puntoSaque, {
  tipo: "saque", fase: "contacto", contacto: puntoSaque, pasos: 100, dura: 1.60
});
var dSaque = Math.min.apply(null, rSaque.map(function (r) {
  return r.pala.distanceTo(new THREE.Vector3(puntoSaque.x, puntoSaque.y, puntoSaque.z));
}));
ok("el saque coloca la pala en el contacto real del motor",
  dSaque < 0.35,
  "mínima distancia " + (dSaque * 100).toFixed(1) + " cm");

/* ======================= Cabeza y estados de punto ======================= */

grupo("8. La cabeza mira a la pelota y las reacciones al punto");
var pjC = pjs[3];
function mirar(pjC, bola, dt) {
  pjC.actualizar(dt, { jugador: { pos: { x: 0, z: 0 }, swing: 0, swDura: 0.28, mirando: 1 },
    pelota: { pos: bola }, celebrando: false, derrotado: false });
  pjC.grupo.updateMatrixWorld(true);
}
/** Hacia dónde mira la cara del personaje, en mundo (el +Z local de la cabeza),
 *  normalizado y sin la altura: así se compara con la dirección a la pelota. */
function direccionMirada(pjC, bola) {
  var h = pjC.huesos.head || pjC.huesos.neck;
  if (!h) return { x: 0, z: 0 };
  var q = new THREE.Quaternion();
  h.getWorldQuaternion(q);
  var d = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
  d.y = 0;
  if (d.lengthSq() < 1e-8) return { x: 0, z: 0 };
  return d.normalize();
}
mirar(pjC, { x: -2.5, y: 1.5, z: 0 }, DT * 60);     // pelota a un lado
var miraIzq = direccionMirada(pjC, { x: -2.5, y: 1.5, z: 0 });
mirar(pjC, { x: 2.5, y: 1.5, z: 0 }, DT * 60);      // pelota al otro
var miraDer = direccionMirada(pjC, { x: 2.5, y: 1.5, z: 0 });
ok("la cara mira hacia el lado de la pelota",
  miraIzq.x < -0.5 && miraDer.x > 0.5,
  "la cara apunta a x=" + miraIzq.x.toFixed(2) + " con la pelota a la izquierda" +
  " y a x=" + miraDer.x.toFixed(2) + " con la pelota a la derecha");
mirar(pjC, { x: 0, y: 2.6, z: 0 }, DT * 60);          // pelota alta
ok("y también mira arriba cuando la pelota sube", pjC._cuelloX > 0.05,
  "inclinación " + (pjC._cuelloX * 180 / Math.PI).toFixed(1) + "°");

pjC.actualizar(DT, { jugador: { pos: { x: 0, z: 0 }, swing: 0, swDura: 0.28, mirando: 1 },
  pelota: { pos: { x: 0, y: 1.5, z: 0 } }, celebrando: true, derrotado: false });
ok("con el punto ganado se pone a celebrar", pjC._accion === "celebra", pjC._accion);
pjC.actualizar(DT, { jugador: { pos: { x: 0, z: 0 }, swing: 0, swDura: 0.28, mirando: 1 },
  pelota: { pos: { x: 0, y: 1.5, z: 0 } }, celebrando: false, derrotado: true });
ok("con el punto perdido se viene abajo", pjC._accion === "derrota", pjC._accion);

ok("setControlado enciende y apaga el halo", (function () {
  pjC.setControlado(true);
  var a = pjC.halo.visible;
  pjC.setControlado(false);
  return a === true && pjC.halo.visible === false;
})());

/* ======================= info() ======================= */

grupo("9. info() legible (para el HUD y las pruebas)");
var inf = pjs[0].info();
ok("info() trae nombre, acción, piezas y articulaciones",
  inf.nombre === "A1" && inf.piezas > 0 && inf.articulaciones > 30 && inf.triangulos > 1000,
  "piezas " + inf.piezas + ", huesos " + inf.articulaciones +
  ", triángulos " + inf.triangulos.toLocaleString("es-ES") + ", locomoción " + inf.loco);

/* ======================= Recuperabilidad ======================= */

grupo("10. El sistema procedural sigue intacto");
var proc = new Personaje({ indice: 0, equipo: 0, calidad: 2 });
ok("Personaje.js sigue funcionando igual (se puede volver a él)",
  proc.grupo instanceof THREE.Object3D && typeof proc.actualizar === "function" &&
  proc.info().articulaciones > 10 && proc.info().piezas > 10,
  "esqueleto procedural: " + proc.info().articulaciones + " articulaciones, " +
  proc.info().piezas + " piezas");

/* ======================= La fábrica elige ======================= */

grupo("11. La cabeza construida (Xbot no trae rasgos)");

/* Xbot tiene cuerpo atlético pero la cabeza LISA: es un maniquí. Se le construye
   una encima del hueso Head: piel, pelo, orejas, ojos, cejas, nariz y boca, con
   los mismos tonos que el personaje procedural para que los cuatro se
   distingan. Se comprueba que cuelga del hueso (la mueve el cuello), que ocupa
   el tamaño de SU cabeza y que a Eva (que ya trae cara) no se le añade nada. */
var plantillasCabeza = await cargarPlantillas({
  masculino: RUTA + "Xbot.glb", femenino: RUTA + "Eva.glb", animaciones: RUTA + "Soldier.glb"
}, {
  masculino: { datos: new Uint8Array(readFileSync(RUTA + "Xbot.glb")).buffer },
  femenino: { datos: new Uint8Array(readFileSync(RUTA + "Eva.glb")).buffer },
  animaciones: { datos: new Uint8Array(readFileSync(RUTA + "Soldier.glb")).buffer }
});
var conCabeza = new Humano({ plantilla: plantillasCabeza.masculino, indice: 0, equipo: 0, nombre: "A1", altura: 1.75 });
var piezas = [];
conCabeza.cabeza && conCabeza.cabeza.traverse(function (o) { if (o.isMesh) piezas.push(o); });
ok("al masculino se le construye una cara completa sobre el hueso Head",
   piezas.length >= 6, piezas.length + " piezas: " + piezas.map(function (m) { return m.geometry.type; }).join(", "));
ok("y la cara cuelga del hueso Head (la mueve el cuello)",
   conCabeza.cabeza && conCabeza.cabeza.parent && /head/i.test(conCabeza.cabeza.parent.name || ""),
   "padre: " + (conCabeza.cabeza && conCabeza.cabeza.parent ? conCabeza.cabeza.parent.name : "?"));

/* La cabeza debe ocupar el tamaño de la del receptor, no uno fijo */
(function () {
  var hC = conCabeza.huesos.head.getWorldPosition(new THREE.Vector3());
  var tC = conCabeza.huesos.headtopend.getWorldPosition(new THREE.Vector3());
  var altoH = hC.distanceTo(tC);
  var suma = 0;
  piezas.forEach(function (m) {
    var c = new THREE.Box3().setFromObject(m);
    suma = Math.max(suma, c.max.y - c.min.y);
  });
  ok("la cabeza construida ocupa su hueco (no flota ni se hunde)",
     suma > altoH * 0.75 && suma < altoH * 2.2,
     "cabeza " + altoH.toFixed(3) + " m, piezas hasta " + suma.toFixed(3) + " m");
})();

/* TAMAÑO REAL EN MUNDO: la geometría se mide en metros pero el hueso vive en
   centímetros (Mixamo). Si no se contrarresta, la cabeza queda 100 veces
   pequeña: medido 0,002 m. Comprobado aquí. */
(function () {
  conCabeza.grupo.updateMatrixWorld(true);
  var caja = new THREE.Box3().setFromObject(conCabeza.cabeza);
  var alto = caja.max.y - caja.min.y;
  var ancho = caja.max.x - caja.min.x;
  ok("la cabeza construida mide lo que debe en el mundo (no 100 veces menos)",
     alto > 0.10 && alto < 0.30 && ancho > 0.08 && ancho < 0.26,
     "alto " + alto.toFixed(3) + " m, ancho " + ancho.toFixed(3) + " m");
})();

var mujer = new Humano({ plantilla: plantillasCabeza.femenino, indice: 1, equipo: 0, nombre: "A2", altura: 1.75 });
ok("a la mujer (que ya trae cara) no se le añade ninguna",
   !mujer.cabeza, "cabeza construida: " + (mujer.cabeza ? "sí" : "no"));

grupo("12. La fábrica: con modelos usa el real, sin ellos el procedural");
var fabrica = await import("../src/jugadores/fabrica.js");
var conModelos = fabrica.crearPersonaje({ indice: 0, equipo: 0, nombre: "A1", altura: 1.75 },
  { masculino: plantillas.masculino, femenino: plantillas.femenino });
ok("con modelos cargados crea el personaje humano", conModelos.tipo === "humano",
  "tipo " + conModelos.tipo);
var sinModelos = fabrica.crearPersonaje({ indice: 0, equipo: 0, nombre: "A1", altura: 1.75 }, null);
ok("sin modelos crea el procedural (el juego nunca se queda sin gráficos)",
  sinModelos.tipo === "procedural" && typeof sinModelos.personaje.actualizar === "function",
  "tipo " + sinModelos.tipo + ", articulaciones " + sinModelos.personaje.info().articulaciones);
var forzado = fabrica.crearPersonaje({ indice: 0, equipo: 0, nombre: "A1", altura: 1.75 },
  { masculino: plantillas.masculino, femenino: plantillas.femenino }, "procedural");
ok("y se puede forzar el procedural a mano (para comparar o para recuperar)",
  forzado.tipo === "procedural", "tipo " + forzado.tipo);

console.log("\n============================================================");
console.log("PADELDS_MODELOS " + OK + " " + (OK + FALLOS));
console.log("============================================================");
if (FALLOS > 0) process.exit(1);
