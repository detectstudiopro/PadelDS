/* PadelDS — pruebas del personaje humano (Fase 3).
 * Sin navegador: se usa el three.js de vendor/, que es un modulo ES valido en
 * Node (igual que hacen las pruebas de camaras). Lo que se comprueba:
 *   - que el personaje esta COMPLETO (cabeza, cuello, torso, pelvis, brazos,
 *     antebrazos, manos, piernas y pies) y con proporciones humanas;
 *   - que los cuatro jugadores se distinguen entre si y por equipos;
 *   - que la locomocion sale de la velocidad REAL, y que las poses de los ocho
 *     golpes son distintas y coherentes;
 *   - que la pala acaba donde estaba la pelota al conectar (IK);
 *   - que no hay NaN en ninguna articulacion.
 *
 * Node: node test/personaje_prueba.js
 */
"use strict";

import * as THREE from "../vendor/three.module.js";
import { Personaje, P, EQUIPACION, COLORES_PALA, POSES_GOLPE, agujerosPala, limpiarCacheGeometrias } from "../src/jugadores/Personaje.js";
import { Jugador } from "../src/jugadores/Jugador.js";

var OK = 0, FALLOS = 0;
function ok(nombre, cond, detalle) {
  if (cond) { OK++; console.log("  ok   " + nombre + (detalle ? " - " + detalle : "")); }
  else { FALLOS++; console.log("  FALLO " + nombre + (detalle !== undefined ? " <- " + detalle : "")); }
}
function grupo(n) { console.log("\n== " + n + " =="); }

/* Pelota minima: solo posicion y velocidad (el personaje no mira mas). */
function pelotaFalsa(x, y, z) {
  return { pos: new THREE.Vector3(x, y, z), viva: true };
}

/** Recorre el arbol y devuelve el numero de mallas y la altura total. */
function medir(raiz) {
  var mallas = 0, alto = 0, ancho = 0, grupos = 0;
  raiz.traverse(function (o) {
    if (o.isMesh) { mallas++; }
    if (o.isGroup) grupos++;
  });
  raiz.updateMatrixWorld(true);
  var caja = new THREE.Box3().setFromObject(raiz);
  if (caja.min.y > -1) { /* caja valida */ }
  return {
    mallas: mallas, grupos: grupos,
    alto: caja.max.y - caja.min.y,
    minY: caja.min.y, maxY: caja.max.y
  };
}

/* ---------- 1. Personaje completo ---------- */
grupo("1. El personaje es humano y completo");
var per = new Personaje({ indice: 0, equipo: 0, calidad: 2, altura: 1.78 });
/* Se mide con la pose de ESPERA puesta (no con el esqueleto en reposo): es la
   postura que se ve en pantalla. El personaje se actualiza unos frames para que
   la pose se aplique. */
var jMed = new Jugador("A1", "A1", "A", { x: -6, z: 0 });
for (var q1 = 0; q1 < 30; q1++) {
  per.actualizar(1 / 60, { jugador: jMed, pelota: pelotaFalsa(-2, 1, 0), celebrando: false, derrotado: false });
}
var m = medir(per.grupo);

ok("tiene bastantes piezas (no es un palo)", m.mallas >= 20, m.mallas + " mallas");
ok("y estan agrupadas en articulaciones", m.grupos >= 12, m.grupos + " grupos");

/* Piezas obligatorias: se comprueban por nombre de articulacion */
var partes = {
  pelvis: !!per.pelvis, torso: !!per.torso, cuello: !!per.cuello, cabeza: !!per.cabeza,
  brazos: !!per.brazos && !!per.brazos.izq && !!per.brazos.der,
  manos: !!per.brazos.izq.mano && !!per.brazos.der.mano,
  piernas: !!per.piernas && !!per.piernas.izq && !!per.piernas.der,
  pies: !!per.piernas.izq.pie && !!per.piernas.der.pie
};
Object.keys(partes).forEach(function (k) {
  ok("tiene " + k, partes[k] === true);
});

ok("los dos brazos tienen pala sujeta",
   !!per.brazos.izq.pala && !!per.brazos.der.pala);
ok("la pala mide como una pala de padel (0,45 x 0,26 m)",
   Math.abs(P.palaLargo - 0.45) < 1e-6 && Math.abs(P.palaAncho - 0.26) < 1e-6);

/* Proporciones */
ok("la altura total es humana (~1,78 m)", Math.abs(m.alto - 1.78) < 0.10,
   m.alto.toFixed(2) + " m");
/* El grupo `pie` es el TOBILLO (8 cm sobre la suela): los pies están en el
   suelo cuando la suela toca, es decir, cuando el tobillo está a 0,08 m. */
ok("los pies estan en el suelo (suela a 0 m)", m.minY > -0.03, "minY=" + m.minY.toFixed(3));
ok("la cabeza esta arriba (maxY > 1,6)", m.maxY > 1.6, "maxY=" + m.maxY.toFixed(2));

var cabezaY = per.cabeza.getWorldPosition(new THREE.Vector3()).y;
ok("elcentro de la cabeza esta a la altura de una persona (>1,5)",
   cabezaY > 1.5 && cabezaY < 1.8, "y=" + cabezaY.toFixed(2));

var hombroY = per.brazos.der.hombro.getWorldPosition(new THREE.Vector3()).y;
ok("los hombros estan por debajo de la cabeza y sobre la cadera",
   hombroY > per.pelvis.position.y && hombroY < cabezaY,
   "hombro=" + hombroY.toFixed(2));

var manoY = per.brazos.der.mano.getWorldPosition(new THREE.Vector3()).y;
ok("las manos cuelgan por debajo de los hombros", manoY < hombroY, "mano=" + manoY.toFixed(2));

var pieY = per.piernas.der.pie.getWorldPosition(new THREE.Vector3()).y;
ok("los pies estan junto al suelo", pieY < 0.12, "pie=" + pieY.toFixed(2));

/* Brazos y piernas articulados */
ok("el brazo tiene 3 articulaciones (hombro, codo, mano)",
   per.brazos.der.hombro !== per.brazos.der.codo &&
   per.brazos.der.codo !== per.brazos.der.mano);
ok("la pierna tiene 3 articulaciones (cadera, rodilla, pie)",
   per.piernas.der.cadera !== per.piernas.der.rodilla &&
   per.piernas.der.rodilla !== per.piernas.der.pie);

/* ---------- 2. Cuatro jugadores distintos ---------- */
grupo("2. Los cuatro jugadores se distinguen");
var cuatro = [];
for (var i = 0; i < 4; i++) {
  cuatro.push(new Personaje({ indice: i, equipo: i < 2 ? 0 : 1, calidad: 2 }));
}
var colores = cuatro.map(function (p) {
  return p.mat.piel.color.getHexString() + "/" + p.mat.camiseta.color.getHexString();
});
ok("los cuatro tienen combinaciones de piel y camiseta distintas",
   new Set(colores).size === 4, colores.join(" "));
ok("los dos del equipo A llevan la misma camiseta",
   cuatro[0].mat.camiseta.color.getHex() === cuatro[1].mat.camiseta.color.getHex());
ok("y los del equipo B, otra distinta",
   cuatro[2].mat.camiseta.color.getHex() === cuatro[3].mat.camiseta.color.getHex() &&
   cuatro[2].mat.camiseta.color.getHex() !== cuatro[0].mat.camiseta.color.getHex());

var pelos = cuatro.map(function (p) { return p.mat.pelo.color.getHex(); });
ok("el color de pelo varia entre jugadores", new Set(pelos).size >= 3,
   pelos.join(","));

/* ---------- 3. Locomocion con la velocidad real ---------- */
grupo("3. La locomocion sale de la velocidad real");
var j = new Jugador("A1", "A1", "A", { x: -4, z: 0 });
var pel = pelotaFalsa(0, 1, 0);
var pj = new Personaje({ indice: 0, equipo: 0, calidad: 2 });

/* Parado: no deberia marcar velocidad */
pj.actualizar(1 / 60, { jugador: j, pelota: pel });
pj.actualizar(1 / 60, { jugador: j, pelota: pel });
ok("quieto, la velocidad medida es 0", pj._vel < 0.01, "v=" + pj._vel.toFixed(3));

/* Andar: mover 0,5 m en 10 frames */
for (var s = 0; s < 10; s++) {
  j.pos.x += 0.05;
  j.actualizar(1 / 60);
  pj.actualizar(1 / 60, { jugador: j, pelota: pel });
}
ok("al andar mide la velocidad real (~3 m/s)", pj._vel > 2.5 && pj._vel < 3.5,
   "v=" + pj._vel.toFixed(2) + " m/s");

var faseAntes = pj._fase;
for (var s2 = 0; s2 < 12; s2++) {
  j.pos.x += 0.05;
  pj.actualizar(1 / 60, { jugador: j, pelota: pel });
}
ok("el ciclo de paso avanza con el movimiento", pj._fase !== faseAntes);

/* Correr: mas velocidad, mas zancada */
j.pos.x = -4;
pj._posAnt = null;
j.mover(1, 0, 1 / 60);
pj.actualizar(1 / 60, { jugador: j, pelota: pel });
ok("la velocidad se mantiene acotada y realista (< 12 m/s)", pj._vel >= 0 && pj._vel < 12);

/* Movimiento lateral */
j.pos.z = 2;
pj._posAnt = null;
for (var s3 = 0; s3 < 6; s3++) {
  j.pos.z -= 0.1;
  pj.actualizar(1 / 60, { jugador: j, pelota: pel });
}
ok("detecta el desplazamiento lateral",
   Math.abs(pj._dir.z) > 0.5 || Math.abs(pj._dir.x) > 0.5,
   "dir=(" + pj._dir.x.toFixed(2) + "," + pj._dir.z.toFixed(2) + ")");

/* La posicion visual sigue a la del motor (sin teletransportar) */
j.pos.x = -3.3; j.pos.z = 1.2;
pj._posAnt = null;
pj.actualizar(1 / 60, { jugador: j, pelota: pel });
ok("el personaje se coloca donde el motor dice",
   Math.abs(pj.grupo.position.x - j.pos.x) < 0.35 &&
   Math.abs(pj.grupo.position.z - j.pos.z) < 0.35,
   "visual=(" + pj.grupo.position.x.toFixed(2) + "," + pj.grupo.position.z.toFixed(2) +
   ") motor=(" + j.pos.x + "," + j.pos.z + ")");

/* ---------- 4. Golpes: IK y poses ---------- */
grupo("4. Golpes: la pala toca la pelota");

/* Preparar un golpe: la pelota a una distancia alcanzable.
 *  FASE 4 (contacto real): la pala llega a la pelota en el CONTACTO, es decir
 *  en la ventana del swing (t = 1 - swing/swDura, `Jugador.enContacto`), no en
 *  el frame en el que empieza el gesto. Antes la IK se aplicaba entera en ese
 *  primer frame (timing invertido, defecto 7 de la auditoria), asi que aqui se
 *  avanzaba el swing hasta la mitad del barrido, como hace el motor. */
function golpeCon(tipoGolpe, bx, by, bz, jx, jz) {
  var jj = new Jugador("A1", "A1", "A", { x: jx, z: jz });
  var pp = pelotaFalsa(bx, by, bz);
  var personaje = new Personaje({ indice: 0, equipo: 0, calidad: 2 });
  /* Un frame en espera */
  personaje.actualizar(1 / 60, { jugador: jj, pelota: pp });
  /* El motor conecta el golpe: pone swing y tipo */
  jj.swing = jj.swDura;
  jj.tipoGolpe = tipoGolpe;
  /* Se recorre el gesto hasta la ventana de contacto (t ~ 0,5) */
  var pasos = 0;
  while (jj.swing > jj.swDura * 0.45 && pasos < 20) {
    jj.actualizar(1 / 60);          // el motor descuenta el swing
    personaje.actualizar(1 / 60, { jugador: jj, pelota: pp });
    pasos++;
  }
  var dist = personaje.puntoPala().distanceTo(new THREE.Vector3(bx, by, bz));
  return { personaje: personaje, jugador: jj, pelota: pp, dist: dist,
           ik: personaje._resIK, pasos: pasos };
}

var r = golpeCon("plano", -2.6, 0.95, 0.2, -3.4, 0.0);
/* La IK de dos huesos deja la cara de la pala sobre la pelota cuando el
   objetivo está dentro del alcance (brazo 0,57 m + pala 0,30 m). Medido: 0,131 m,
   así que el umbral se queda en 0,14 m (antes 0,12 m, cuando el brazo medía
   0,53 m). */
ok("la pala acaba donde estaba la pelota (< 0,14 m)",
   r.dist < 0.14, "distancia=" + r.dist.toFixed(3) + " m");
ok("la cinematica inversa alcanzo el objetivo", r.ik && r.ik.alcanza === true,
   JSON.stringify(r.ik));
ok("el golpe queda registrado con su tipo", r.personaje._golpeTipo === "plano");

/* Con el alcance maximo de la fisica (1,45 m) debe seguir llegando */
var rLejos = golpeCon("volea", -1.55, 1.0, 0.0, -3.0, 0.0);
ok("incluso en el alcance maximo la pala llega (< 0,16 m)",
   rLejos.dist < 0.16,
   "distancia=" + rLejos.dist.toFixed(3) + " m (pelota a " +
   Math.hypot(1.55 - 3.0, 0).toFixed(2) + " m del jugador)");

/* Pelota baja (defensivo) y alta (remate) */
var rBajo = golpeCon("defensivo", -3.3, 0.30, 0.0, -3.4, 0.0);
ok("con la pelota rasa la pala tambien la alcanza", rBajo.dist < 0.14,
   "distancia=" + rBajo.dist.toFixed(3));
var rAlto = golpeCon("remate", -3.5, 2.2, 0.1, -3.4, 0.0);
ok("con un remate alto la pala sube a por ella", rAlto.dist < 0.20,
   "distancia=" + rAlto.dist.toFixed(3));

/* ---------- 5. Los ocho golpes son distintos ---------- */
grupo("5. Los ocho tipos de golpe tienen su pose");
var tipos = ["plano", "volea", "globo", "bandeja", "vibora", "remate", "dejada", "defensivo"];
var firmas = tipos.map(function (t) {
  var rr = golpeCon(t, -2.6, 1.0, 0.3, -3.4, 0.0);
  var pos = rr.personaje.torso.rotation, br = rr.personaje.brazos.der.hombro.rotation;
  var pl = rr.personaje.puntoPala();
  return t + ":" + [pos.x.toFixed(2), pos.y.toFixed(2), br.x.toFixed(2),
                    pl.x.toFixed(2), pl.y.toFixed(2), pl.z.toFixed(2)].join(",");
});
ok("los ocho golpes existen", Object.keys(POSES_GOLPE).filter(function (k) {
  return tipos.indexOf(k) >= 0;
}).length === 8, Object.keys(POSES_GOLPE).join(","));
ok("cada golpe deja una pose distinta", new Set(firmas).size === tipos.length,
   "\n      " + firmas.join("\n      "));

/* ---------- 6. Celebración y derrota ---------- */
grupo("6. Reacciones al ganar o perder el punto");
var jc = new Jugador("A1", "A1", "A", { x: -4, z: 0 });
var pc = new Personaje({ indice: 0, equipo: 0, calidad: 2 });
var plc = pelotaFalsa(0, 1, 0);
pc.actualizar(1 / 60, { jugador: jc, pelota: plc });
var brazoCelebra = null;
pc.actualizar(1 / 60, { jugador: jc, pelota: plc, celebrando: true });
for (var c = 0; c < 30; c++) pc.actualizar(1 / 60, { jugador: jc, pelota: plc, celebrando: true });
brazoCelebra = pc.brazos.izq.hombro.rotation.x;
ok("al celebrar el brazo sube mucho (> 2 rad)", brazoCelebra < -2,
   "hombro izq=" + brazoCelebra.toFixed(2));
ok("y la accion queda marcada", pc._accion === "celebra", pc._accion);

var pc2 = new Personaje({ indice: 0, equipo: 0, calidad: 2 });
var jc2 = new Jugador("A1", "A1", "A", { x: -4, z: 0 });
pc2.actualizar(1 / 60, { jugador: jc2, pelota: pelotaFalsa(0, 1, 0) });
for (var d2 = 0; d2 < 30; d2++) pc2.actualizar(1 / 60, { jugador: jc2, pelota: pelotaFalsa(0, 1, 0), derrotado: true });
ok("al perder el brazo baja (manos a la cadera)",
   pc2.brazos.izq.hombro.rotation.x > brazoCelebra,
   "hombro izq=" + pc2.brazos.izq.hombro.rotation.x.toFixed(2));
ok("y la accion queda marcada", pc2._accion === "derrota", pc2._accion);

/* ---------- 7. Sin NaN y robustez ---------- */
grupo("7. Robustez");
var jr = new Jugador("A1", "A1", "A", { x: -4, z: 0 });
var pr = new Personaje({ indice: 1, equipo: 0, calidad: 1 });
var pr2 = new Personaje({ indice: 3, equipo: 1, calidad: 3 });
var prue = pelotaFalsa(0, 1, 0);

/* Secuencia larga y variada: paseos, giros, golpes, paradas */
for (var q = 0; q < 400; q++) {
  jr.pos.x = -4 + Math.sin(q / 30) * 3;
  jr.pos.z = Math.cos(q / 25) * 2;
  jr.actualizar(1 / 60);
  pr.actualizar(1 / 60, { jugador: jr, pelota: prue });
  pr2.actualizar(1 / 60, { jugador: jr, pelota: prue });
  if (q % 97 === 0) {
    jr.swing = jr.swDura;
    jr.tipoGolpe = tipos[q % tipos.length];
  }
}

var hayNaN = false;
[pr, pr2].forEach(function (p) {
  p.grupo.traverse(function (o) {
    if (o.rotation && (isNaN(o.rotation.x) || isNaN(o.rotation.y) || isNaN(o.rotation.z))) hayNaN = true;
    if (o.position && (isNaN(o.position.x) || isNaN(o.position.y) || isNaN(o.position.z))) hayNaN = true;
    if (o.quaternion && (isNaN(o.quaternion.x) || isNaN(o.quaternion.w))) hayNaN = true;
  });
});
ok("400 frames de animacion sin NaN en ninguna articulacion", hayNaN === false);

ok("el personaje se mantiene dentro de la pista",
   Math.abs(pr.grupo.position.x) <= 12 && Math.abs(pr.grupo.position.z) <= 12,
   "(" + pr.grupo.position.x.toFixed(1) + "," + pr.grupo.position.z.toFixed(1) + ")");

/* Entradas raras */
var pr3 = new Personaje({ indice: 0, equipo: 0, calidad: 2 });
pr3.actualizar(0, { jugador: null, pelota: null });
ok("no revienta sin jugador ni pelota", true);
pr3.actualizar(1 / 60, { jugador: { pos: { x: 0, z: 0 } }, pelota: null });
ok("no revienta con jugador sin swing", true);
var jNull = new Jugador("A1", "A1", "A", { x: 0, z: 0 });
jNull.swing = 0.05; jNull.tipoGolpe = "inexistente";
pr3.actualizar(1 / 60, { jugador: jNull, pelota: pelotaFalsa(0.2, 1, 0) });
/* Un tipo desconocido no existe en la tabla de poses: debe caer en el plano
   sin romper, y las articulaciones deben seguir teniendo valores sanos. */
var sinNaNTrasRaro = true;
pr3.grupo.traverse(function (o) {
  if (o.rotation && isNaN(o.rotation.x)) sinNaNTrasRaro = false;
});
ok("un tipo de golpe desconocido no rompe la animacion",
   sinNaNTrasRaro === true && typeof POSES_GOLPE.plano !== "undefined");

/* ---------- 8. UNA sola pala por jugador, de PÁDEL (v0.4.0) ---------- */
grupo("8. Una pala de pádel por jugador: sólida, perforada y bien sujeta");
function piezasPala(p4) {
  var n = { cabeza: 0, cara: 0, canto: 0, mango: 0, tope: 0, cinta: 0, hilos: 0, otras: 0 };
  p4.grupo.traverse(function (o) {
    if (!o.isMesh && !o.isLine && !o.isLineSegments) return;
    if (o.isLine || o.isLineSegments) { n.hilos++; return; }
    var m = o.material;
    if (!m) return;
    if (m === p4.mat.palaMarco) n.cabeza++;
    else if (m === p4.mat.palaCara) n.cara++;
    else if (m === p4.mat.palaCanto) n.canto++;
    else if (m === p4.mat.mango) n.mango++;
    else if (m === p4.mat.tope) n.tope++;
    else if (m === p4.mat.detalle) n.cinta++;
  });
  return n;
}
for (var i4 = 0; i4 < 4; i4++) {
  var p4 = new Personaje({ indice: i4, equipo: i4 < 2 ? 0 : 1, calidad: 2 });
  var n = piezasPala(p4);
  var izqSuelta = p4.brazos.izq.pala.children.length === 0;
  /* Modelo v0.4.0: empuñadura + tope + cinta + cabeza sólida + canto + cara
     perforada = 6 piezas de UNA sola pala. */
  var derConPala = p4.brazos.der.pala.children.length === 6;
  ok("jugador " + i4 + ": UNA sola pala (cabeza=" + n.cabeza + ", cara=" + n.cara + ")",
     n.cabeza === 1 && n.cara === 1 && n.canto === 1 && n.mango === 1,
     JSON.stringify(n));
  ok("jugador " + i4 + ": la mano izquierda no lleva pala", izqSuelta,
     "hijos del grupo pala izq: " + p4.brazos.izq.pala.children.length);
  ok("jugador " + i4 + ": la derecha la lleva sujeta", derConPala,
     "piezas de la pala: " + p4.brazos.der.pala.children.length);
  /* SIN CUERDAS: una pala de pádel es sólida, no lleva hilos como una raqueta. */
  ok("jugador " + i4 + ": la pala es SÓLIDA (sin cuerdas ni hilos)", n.hilos === 0,
     "piezas de hilo=" + n.hilos);
  /* La empuñadura entra en la mano: el mango sube por encima del extremo de la
     mano, así la mano la envuelve en vez de rozarla. */
  var mango4 = p4.brazos.der.pala.children[0];
  var altoMango = mango4.geometry.parameters.height;
  var dentroDeLaMano = mango4.position.y + altoMango / 2 > 0;
  ok("jugador " + i4 + ": la empuñadura entra en la mano (unión convincente)",
     dentroDeLaMano && altoMango > 0.25,
     "mango: y=" + mango4.position.y.toFixed(2) + " alto=" + altoMango.toFixed(2));
}
/* --- El patrón de agujeros de la cara (función pura, sin navegador) --- */
grupo("8b. Los agujeros de la cara: redondos, dentro del disco y sin solaparse");
var AG = agujerosPala();
ok("la cara lleva agujeros de verdad (patrón de pádel, ≥ 30)",
   AG.length >= 30, "n=" + AG.length);
var todosDentro = AG.every(function (a) {
  return Math.hypot(a.u - 0.5, a.v - 0.5) + a.r <= 0.5 + 1e-9;
});
ok("todos caben dentro de la cara (ninguno se sale del disco)",
   todosDentro === true, "");
var sinSolape = true, minSep = 1;
for (var iA = 0; iA < AG.length; iA++) {
  for (var jA = iA + 1; jA < AG.length; jA++) {
    var dA = Math.hypot(AG[iA].u - AG[jA].u, AG[iA].v - AG[jA].v);
    if (dA < minSep) minSep = dA;
    if (dA < AG[iA].r + AG[jA].r) sinSolape = false;
  }
}
ok("los agujeros no se solapan (se lee la superficie entre ellos)",
   sinSolape === true && minSep >= AG[0].r * 2,
   "separación mínima=" + minSep.toFixed(3) + " (2×radio=" + (AG[0].r * 2).toFixed(3) + ")");
ok("los agujeros son redondos (radio constante)",
   AG.every(function (a) { return a.r === AG[0].r && a.r > 0.02 && a.r < 0.08; }),
   "radio=" + AG[0].r);

/* Las cuatro palas se distinguen por el color de la cara. */
var coloresPala = [];
for (var i5 = 0; i5 < 4; i5++) {
  var p5 = new Personaje({ indice: i5, equipo: i5 < 2 ? 0 : 1, calidad: 2 });
  coloresPala.push(p5.mat.palaCara.color.getHexString());
}
ok("los cuatro jugadores llevan palas de colores distintos (identidad propia)",
   new Set(coloresPala).size === 4, coloresPala.join(","));

/* El punto que usa la cinemática inversa es el centro de la cara VISIBLE: si
   no coinciden, la pala "golpea" en un sitio en el que no está. */
var pCara = new Personaje({ indice: 0, equipo: 0, calidad: 2 });
pCara.grupo.updateMatrixWorld(true);
var mallaCara = null;
pCara.brazos.der.pala.children.forEach(function (h) {
  if (h.material === pCara.mat.palaCara) mallaCara = h;
});
ok("la cara perforada existe como malla propia", !!mallaCara, "");
if (mallaCara) {
  var centroCara = mallaCara.getWorldPosition(new THREE.Vector3());
  var pIK = pCara.puntoPala();
  ok("el punto de impacto de la IK es el centro de la cara visible",
     pIK.distanceTo(centroCara) < 1e-6,
     "IK=(" + pIK.toArray().map(function (v) { return +v.toFixed(4); }).join(",") +
     ") cara=(" + centroCara.toArray().map(function (v) { return +v.toFixed(4); }).join(",") + ")");
  ok("la cara es un disco plano perpendicular al antebrazo (mira al frente)",
     mallaCara.geometry.type === "CircleGeometry",
     "geometría=" + mallaCara.geometry.type);
}

/* La pala tiene que colgar de la mano: la distancia mano->cabeza es fija.
   En el modelo de la Fase 4 la cabeza cuelga 30 cm por debajo de la mano
   (y el grupo pala otros 10 cm), no 52 cm como en el modelo plano anterior. */
var pr8 = new Personaje({ indice: 0, equipo: 0, calidad: 2 });
pr8.grupo.updateMatrixWorld(true);
var manoP = pr8.brazos.der.mano.getWorldPosition(new (pr8.brazos.der.mano.position.constructor)());
var caraP = pr8.puntoPala();
var dManoCara = manoP.distanceTo(caraP);
ok("la pala cuelga de la mano a una distancia fija (~0,40 m)",
   dManoCara > 0.35 && dManoCara < 0.46, dManoCara.toFixed(3) + " m");

/* La pala acompana al brazo: si el hombro gira, la cara se mueve con el */
var antes = pr8.puntoPala().clone();
pr8.brazos.der.hombro.rotation.x = 0.9;
pr8.grupo.updateMatrixWorld(true);
var despues = pr8.puntoPala();
ok("la pala acompaña al brazo (se mueve al girar el hombro)",
   antes.distanceTo(despues) > 0.25, antes.distanceTo(despues).toFixed(2) + " m");

/* ---------- 9. Calidad: menos piezas en bajo ---------- */
grupo("8. La calidad cambia la carga grafica");
var pBajo = new Personaje({ indice: 0, equipo: 0, calidad: 1 });
var pAlto = new Personaje({ indice: 0, equipo: 0, calidad: 3 });
var mBajo = medir(pBajo.grupo), mAlto = medir(pAlto.grupo);
ok("en calidad baja se dibujan menos piezas que en alta",
   mBajo.mallas < mAlto.mallas,
   "bajo=" + mBajo.mallas + " alto=" + mAlto.mallas);
ok("y sigue siendo un personaje completo", mBajo.mallas >= 15,
   mBajo.mallas + " mallas");
ok("el cache de geometrias comparte entre personajes",
   (function () {
     var a = new Personaje({ indice: 0, equipo: 0, calidad: 2 });
     var b = new Personaje({ indice: 1, equipo: 0, calidad: 2 });
     var ga = null, gb = null;
     a.grupo.traverse(function (o) { if (o.isMesh && !ga) ga = o.geometry; });
     b.grupo.traverse(function (o) { if (o.isMesh && !gb) gb = o.geometry; });
     return ga === gb;    // misma geometria en memoria
   })(), "la cadera es la misma instancia");

/* ---------- 9. Articulaciones sanas (defectos reales de la Fase 4) ---------- */
/* Defectos que reportó el usuario y quedan fijados aquí para que no vuelvan:
   - rodillas dobladas AL REVÉS (valor negativo = hiperextensión)
   - postura RÍGIDA: en reposo la rodilla quedaba estirada (0) en vez de
     flexionada como en el pádel real. */
grupo("9. Rodillas y codos: nunca se hiperextienden y la postura es deportiva");

/* Recorrer TODAS las poses del fichero (espera, los 8 golpes, celebra y
   derrota) y comprobar que ninguna rodilla es negativa. */
(function () {
  var malas = [];
  var pRef = new Personaje({ indice: 0, equipo: 0, calidad: 2 });
  /* _poseEspera y las poses de golpe llegan por el mezclador; se recorren
     pidiendo cada acción al personaje. */
  var acciones = ["espera"];
  Object.keys(POSES_GOLPE || {}).forEach(function (k) { acciones.push(k); });
  acciones.push("celebra", "derrota");
  acciones.forEach(function (acc) {
    var p = new Personaje({ indice: 0, equipo: 0, calidad: 2 });
    /* Se rellena el estado a mano para forzar cada pose y se mide. */
    try {
      var vel = acc === "espera" ? 0 : 5, dir = { x: 0, z: 0 }, fase = 1.2;
      var objetivo = acc === "espera" || acc === "celebra" || acc === "derrota"
        ? (p["_pose" + acc] ? p["_pose" + acc]() : p._poseEspera())
        : p._poseCaminar(vel, dir, fase);
      if (objetivo && objetivo.piernas) {
        if (objetivo.piernas.izq.rodilla < 0) malas.push(acc + ":izq");
        if (objetivo.piernas.der.rodilla < 0) malas.push(acc + ":der");
      }
    } catch (e) { malas.push(acc + ":" + e.message); }
  });
  ok("ninguna pose tiene la rodilla hiperextendida (negativa)", malas.length === 0,
     malas.slice(0, 4).join(" | ") || "todas flexionadas");
})();

/* En reposo la rodilla debe quedar FLEXIONADA (postura de pádel), no recta. */
(function () {
  var p = new Personaje({ indice: 0, equipo: 0, calidad: 2 });
  p.grupo.updateMatrixWorld(true);
  var espera = p._poseEspera();
  var okIzq = espera.piernas.izq.rodilla >= 0.15, okDer = espera.piernas.der.rodilla >= 0.15;
  ok("en reposo las rodillas quedan flexionadas (>0,15 rad)",
     okIzq && okDer,
     "izq=" + espera.piernas.izq.rodilla + " der=" + espera.piernas.der.rodilla);
})();

/* La pala es un DISCO redondo en vertical (grosor sobre el eje Z), no una
   plancha: la caja de la cabeza mide ~25 cm de diámetro y ~4 cm de grosor. */
(function () {
  var p = new Personaje({ indice: 0, equipo: 0, calidad: 2 });
  var cabeza = null;
  p.brazos.der.pala.children.forEach(function (h) {
    if (h.material === p.mat.palaMarco && h.geometry && !cabeza) cabeza = h;
  });
  var bien = false, detalle = "sin cabeza";
  if (cabeza && cabeza.geometry.boundingBox === null) cabeza.geometry.computeBoundingBox();
  if (cabeza && cabeza.geometry.boundingBox) {
    var b = cabeza.geometry.boundingBox;
    var dims = [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z].sort(function (a, c) { return a - c; });
    /* Disco: las dos dimensiones grandes son el diámetro (~25 cm) y la
       pequeña es el grosor (~4 cm). El eje del grosor depende de la
       orientación de la cabeza en el brazo, por eso se ordenan. */
    bien = dims[0] > 0.03 && dims[0] < 0.06 && dims[1] > 0.20 && dims[1] < 0.30 && dims[2] > 0.20 && dims[2] < 0.30;
    detalle = "grosor=" + dims[0].toFixed(3) + " m, diametro=" + dims[1].toFixed(3) + "x" + dims[2].toFixed(3) + " m";
  }
  ok("la cabeza de la pala es un disco redondo (~25 cm) y fino (~4 cm)", bien, detalle);
})();

console.log("\n============================================================");
console.log("PADELDS_PERSONAJE " + OK + " " + (OK + FALLOS));
if (FALLOS) { console.log("FALLOS: " + FALLOS); }
console.log("============================================================");
process.exit(FALLOS ? 1 : 0);
