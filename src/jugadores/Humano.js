/* PadelDS — personaje humano con malla Y ANIMACIONES REALES (glTF / Mixamo).
 *
 * Sustituye al esqueleto de primitivas de `Personaje.js` por un modelo con piel
 * (skinned mesh) animado con clips profesionales: la locomoción (idle, andar,
 * correr) la llevan las animaciones, y los gestos del pádel (golpe, saque,
 * remate, celebración) se añaden encima con rotaciones procedurales, para no
 * tocar la física ni la lógica del partido.
 *
 * El contrato con el juego es EL MISMO que el de Personaje (`grupo`, `halo`,
 * `actualizar(dt, estado)`, `setControlado(v)`, `info()`), así que quien decide
 * cuál se usa es `fabrica.js`: si los modelos no están, se vuelve al procedural
 * sin romper nada.
 *
 * Rendimiento (equipos modestos):
 *   - Las 4 copias comparten mallas, materiales y texturas: se clona solo el
 *     esqueleto (`SkeletonUtils.clone`), así que la geometría y la textura del
 *     modelo se suben a la GPU una sola vez.
 *   - Una sola acción de locomoción por jugador con fundido de 0,22 s.
 *   - Las mallas llevan `frustumCulled = false` (la caja del bind pose miente
 *     con el esqueleto movido) y ningún material nuevo: se reutilizan los del
 *     glTF, que ya vienen en PBR.
 *   - El movimiento de raíz de los clips se anula: la posición la manda el
 *     motor, no la animación.
 */
"use strict";

import * as THREE from "../../vendor/three.module.js";
import { GLTFLoader } from "../../vendor/GLTFLoader.js";
import * as SkeletonUtils from "../../vendor/SkeletonUtils.js";
import { COLORES_PALA, COLOR_MARCO, COLOR_GRAPA, agujerosPala, EQUIPACION, DETALLE_JUGADOR, PIELES, PELOS } from "./Personaje.js";

/* Altura a la que se normaliza cada modelo (m). El procedural usaba 1,78. */
var ALTURA_REF = 1.78;
/* De la muñeca al centro de la cara de la pala (m). La pala se construye a
   escala real (0,45 m en total: empuñadura 0,20 + cabeza 0,25), así que este
   número sale de esa geometría, no de una estimación. */
var DIST_CARA_PALA = 0.197;
/* Velocidad (m/s) del clip de locomoción por defecto si no se puede medir. */
var VEL_CLIP_DEF = 1.0;

/** Nombre de hueso normalizado: "mixamorig:Hips", "mixamorigHips" o "Hips"
 *  quedan todos como "hips". Three.js quita los dos puntos al importar, así que
 *  hay que aceptar las dos formas. */
function nom(n) {
  return String(n || "").toLowerCase()
    .replace(/^mixamorig:?/, "")
    .replace(/[^a-z0-9]/g, "");
}

function qInvertir(q) { return q.clone().invert(); }

/* ---------- Carga y medición de una plantilla ---------- */

/** Carga un .glb y devuelve la plantilla lista para clonar por jugador.
 *  En el navegador se lee por red (`load`). Si se pasan los bytes ya leídos
 *  (`o.datos`, un ArrayBuffer), se usa `parse`: es lo que hacenlas pruebas en
 *  Node, donde no se puede hacer `fetch` de un `file://`. */
function cargarPlantilla(url, opciones) {
  var o = opciones || {};
  var cargador = new GLTFLoader();
  var prom;
  if (o.datos) {
    prom = new Promise(function (res, rej) {
      try { cargador.parse(o.datos, "", function (g) { res(g); }, function (e) { rej(e); }); }
      catch (e) { rej(e); }
    });
  } else {
    prom = new Promise(function (res, rej) {
      cargador.load(url, function (g) { res(g); }, undefined, function (e) {
        rej(new Error("No se pudo cargar " + url + ": " + ((e && e.message) || e)));
      });
    });
  }
  return prom.then(function (gltf) {
    return medir(gltf, url, o);
  });
}

/** Mide lo que el juego necesita de verdad de un glTF ya cargado.
 *  Exportado para que las pruebas midan sin red. */
function medir(gltf, url, opciones) {
  var o = opciones || {};
  var escena = gltf.scene || (gltf.scenes && gltf.scenes[0]);
  if (!escena) throw new Error("El glTF no trae escena: " + url);

  // --- Huesos por nombre normalizado ---
  var huesos = {};
  escena.traverse(function (x) { if (x.isBone) huesos[nom(x.name)] = x; });
  if (!huesos.hips) throw new Error("El modelo no tiene esqueleto Mixamo: " + url);

  // --- Mallas de piel ---
  var pieles = [];
  escena.traverse(function (x) { if (x.isSkinnedMesh) pieles.push(x); });
  if (!pieles.length) throw new Error("El modelo no tiene malla con piel: " + url);

  // --- Tamaño real en el bind pose (pies a 0) ---
  escena.updateMatrixWorld(true);
  var caja = new THREE.Box3().setFromObject(escena);
  var alto = caja.max.y - caja.min.y;
  var ancho = caja.max.x - caja.min.x;
  if (!(alto > 0.05)) throw new Error("Altura imposible en " + url);
  var normK = (o.altura || ALTURA_REF) / alto;   // mundo -> metros de juego
  var offsetY = -caja.min.y * normK;             // para dejar los pies en y=0

  // --- Hacia dónde mira el modelo: del tobillo al dedo (los pies marcan el
  //     frente del cuerpo y no dependen de la pose). También es el eje sobre el
  //     que se mide la zancada de los clips. ---
  var pie = huesos.leftfoot, dedo = huesos.lefttoebase;
  var ejeAvance = new THREE.Vector3(0, 0, -1);
  if (pie && dedo) {
    var pPie = pie.getWorldPosition(new THREE.Vector3());
    var pDedo = dedo.getWorldPosition(new THREE.Vector3());
    var adelante = pDedo.sub(pPie);
    adelante.y = 0;
    if (adelante.lengthSq() > 1e-8) ejeAvance.copy(adelante.normalize());
  }
  var giroBase = ejeAvance.z >= 0 ? 0 : Math.PI;

  // --- Clips, indexados por nombre normalizado ("Walk" -> "walk") ---
  var clips = {};
  (gltf.animations || []).forEach(function (c) { clips[nom(c.name)] = c; });

  // --- Medida de la zancada: estos clips son "in place" (las caderas apenas se
  //     mueven), así que el paso se mide por la OSCILACIÓN DEL PIE sobre el eje
  //     de avance. Lo que recorre el pie en el aire es lo que avanzaría el
  //     cuerpo en ese paso; de ahí sale la velocidad a timeScale 1, que es lo
  //     que ata la cadencia a la velocidad real del jugador. Si no, los pies
  //     del clip patinan (el defecto que se corrigió en el procedural).
  //     Se mide CADA clip con el suyo: el de correr tiene otra zancada y otra
  //     cadencia que el de andar (medido: 0,91 m y 2,6 m/s frente a 0,83 y
  //     1,60 m/s). ---
  var zancada = 0.83, velClip = VEL_CLIP_DEF, durClip = 1, bob = 0;
  var velocidades = {};
  ["idle", "walk", "run"].forEach(function (n) {
    if (!clips[n]) return;
    var m = medirLocomocion(escena, huesos, clips[n], normK, ejeAvance);
    velocidades[n] = { zancada: m.zancada, velClip: m.velClip, dur: m.dur, bob: m.bob };
  });
  if (velocidades.walk) {
    zancada = velocidades.walk.zancada;
    velClip = velocidades.walk.velClip;
    durClip = velocidades.walk.dur;
    bob = velocidades.walk.bob;
  }

  // --- Largo de los huesos del brazo derecho y de la pierna, en metros ---
  function largo(nombre, hijo) {
    var a = huesos[nombre], b = huesos[hijo];
    if (!a || !b) return 0;
    var pa = a.getWorldPosition(new THREE.Vector3());
    var pb = b.getWorldPosition(new THREE.Vector3());
    return pa.distanceTo(pb) * normK;
  }
  var brazo = {
    sup: largo("rightarm", "rightforearm"),
    ant: largo("rightforearm", "righthand")
  };
  var pierna = {
    sup: largo("leftupleg", "leftleg"),
    ant: largo("leftleg", "leftfoot")
  };
  /* Altura del tobillo con la planta apoyada: es la referencia del clamp. */
  var alturaSuelo = null;
  if (huesos.leftfoot) alturaSuelo = huesos.leftfoot.getWorldPosition(new THREE.Vector3()).y * normK;

  // --- Coste real, para documentarlo ---
  var tris = 0;
  var huesosPorIndice = [];
  pieles.forEach(function (p) {
    if (p.geometry && p.geometry.index) tris += p.geometry.index.count / 3;
    else if (p.geometry && p.geometry.attributes.position) tris += p.geometry.attributes.position.count / 3;
    // Nombre del hueso por índice de skinIndex: para teñir la ropa por hueso.
    var sk = p.skeleton;
    if (sk && sk.bones) huesosPorIndice = sk.bones.map(function (b) { return b.name || ""; });
  });

  return {
    url: url,
    escena: escena,
    huesos: huesos,
    pieles: pieles,
    clips: clips,
    alto: alto,
    ancho: ancho,
    normK: normK,
    offsetY: offsetY,
    giroBase: giroBase,
    zancada: zancada,
    velClip: velClip,
    durClip: durClip,
    bob: bob,
    brazo: brazo,
    velocidades: velocidades,
    pierna: pierna,
    alturaSueloPie: alturaSuelo,
    huesosPorIndice: huesosPorIndice,
    tris: tris,
    mallas: pieles.length
  };
}

/** Mide la zancada y la cadencia de un clip "in place": se samplea la
 *  oscilación de los dos pies y se mide sobre el eje horizontal de MAYOR
 *  recorrido (no se confía en la dirección de los dedos: cada rig la pone en
 *  otro sitio y medido así la zancada salía 0). OJO: samplear un clip DEJA al
 *  esqueleto en la última pose muestreada, así que aquí se guardan las
 *  transformaciones y se restauran al acabar.
 *  Exportado para que las pruebas puedan medir sin navegador. */
function medirLocomocion(escena, huesos, clip, normK, ejeAvance) {
  var mix = new THREE.AnimationMixer(escena);
  var acc = mix.clipAction(clip);
  /* Guardado de la pose de reposo */
  var previo = [];
  Object.keys(huesos).forEach(function (k) {
    var h = huesos[k];
    previo.push({ h: h, p: h.position.clone(), q: h.quaternion.clone(), s: h.scale.clone() });
  });
  acc.play();
  var n = 48;
  var pos = [];
  var rBob = { min: 1e9, max: -1e9 };
  for (var i = 0; i <= n; i++) {
    mix.setTime((clip.duration * i) / n);
    escena.updateMatrixWorld(true);
    var pi = huesos.leftfoot ? huesos.leftfoot.getWorldPosition(new THREE.Vector3()).clone() : null;
    var pd = huesos.rightfoot ? huesos.rightfoot.getWorldPosition(new THREE.Vector3()).clone() : null;
    if (pi) pos.push(pi);
    if (pd) pos.push(pd);
    var hy = huesos.hips ? huesos.hips.getWorldPosition(new THREE.Vector3()).y : 0;
    rBob.min = Math.min(rBob.min, hy);
    rBob.max = Math.max(rBob.max, hy);
  }
  /* Eje de mayor recorrido horizontal: se prueban 36 direcciones y se queda la
     que dé más recorrido (el rig de cada modelo puede venir girado). */
  var mejor = ejeAvance || new THREE.Vector3(0, 0, 1);
  var mejorRango = -1;
  for (var g = 0; g < 36; g++) {
    var ang = (g / 36) * Math.PI * 2;
    var e = new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang));
    var mn = 1e9, mx = -1e9;
    for (var q = 0; q < pos.length; q++) {
      var v = pos[q].dot(e);
      if (v < mn) mn = v;
      if (v > mx) mx = v;
    }
    if (mx - mn > mejorRango) { mejorRango = mx - mn; mejor = e; }
  }
  if (mejorRango <= 0) mejorRango = 0;
  var viaje = mejorRango * normK;
  mix.stopAllAction();
  /* Restauración de la pose de reposo (imprescindible, ver arriba) */
  previo.forEach(function (b) { b.h.position.copy(b.p); b.h.quaternion.copy(b.q); b.h.scale.copy(b.s); });
  var dur = clip.duration;
  var zancada = viaje > 0.05 ? viaje : 0.83;                 // el cuerpo avanza esto por paso
  var velClip = viaje > 0.05 ? (2 * zancada) / dur : VEL_CLIP_DEF;   // 2 pasos por ciclo
  return { zancada: zancada, velClip: velClip, dur: dur, bob: (rBob.max - rBob.min) * normK, eje: mejor };
}

/* ---------- Retarget de clips entre esqueletos Mixamo ---------- */

/** Convierte un clip escrito para el esqueleto de `escenaOrigen` en otro para
 *  el de `escenaDestino`.
 *
 *  Dos exportaciones de Mixamo NO comparten la convención LOCAL de los huesos:
 *  en estos dos modelos las caderas y el fémur del hombre y de la mujer difieren
 *  180º y el pie 139º (medido). Copiar el clip tal cual pone al personaje a
 *  volar (2,04 m del suelo) y convertirlo con un simple "multiplicar por la
 *  diferencia de reposo" descuadra torso y brazos: medido, la cabeza se le
 *  quedaba 16 cm más cerca de la cadera y las manos 20 cm más lejos.
 *
 *  Lo que se hace es lo correcto: para cada instante se lee la transformación
 *  MUNDO de cada hueso en el esqueleto de origen y se traslada al de destino
 *  como MOVIMIENTO RELATIVO A SU REPOSO:
 *
 *      dRot(t)    = reposoMundo(origen)⁻¹ · animadoMundo(origen)     // delta en mundo
 *      mundo(t)   = dRot(t) · reposoMundo(destino)                    // mismo movimiento
 *      local(t)   = mundoPadre(t)⁻¹ · mundo(t)                        // al marco del padre
 *
 *  Así, en el instante 0 el clip devuelve EXACTAMENTE la pose de reposo del
 *  destino (es la comprobación de que la conversión es correcta) y en el resto
 *  el personaje destino hace lo que hacía el de origen, con sus propias
 *  proporciones. */
function retargetClip(clip, escenaOrigen, escenaDestino) {
  /* Los dos esqueletos se emparejan por nombre NORMALIZADO: uno puede traer el
     prefijo "mixamorig:" y el otro no (el avatar de ReadyPlayerMe no lo lleva).
     Sin esto no se encontraba ningún hueso en común y el clip se colaba sin
     convertir. */
  var hO = {}, hD = {};
  escenaOrigen.traverse(function (x) { if (x.isBone) hO[nom(x.name)] = x; });
  escenaDestino.traverse(function (x) { if (x.isBone) hD[nom(x.name)] = x; });

  /* Reposo en MUNDO de los dos esqueletos (la referencia, como el skinning) */
  escenaOrigen.updateMatrixWorld(true);
  escenaDestino.updateMatrixWorld(true);
  var restO = {}, restD = {};
  Object.keys(hO).forEach(function (n) {
    if (!hD[n]) return;
    restO[n] = {
      p: hO[n].getWorldPosition(new THREE.Vector3()).clone(),
      q: hO[n].getWorldQuaternion(new THREE.Quaternion()).clone()
    };
    restD[n] = {
      p: hD[n].getWorldPosition(new THREE.Vector3()).clone(),
      q: hD[n].getWorldQuaternion(new THREE.Quaternion()).clone()
    };
  });
  if (!Object.keys(restO).length) return null;

  /* Instantes a convertir: los del propio clip */
  var tiempos = [];
  clip.tracks.forEach(function (t) {
    for (var i = 0; i < t.times.length; i++) {
      if (tiempos.indexOf(t.times[i]) < 0) tiempos.push(t.times[i]);
    }
  });
  tiempos.sort(function (a, b) { return a - b; });
  if (!tiempos.length) tiempos = [0];

  /* Muestreo del esqueleto de ORIGEN: mundo de cada hueso en cada instante */
  var reposoLocalO = {};
  Object.keys(hO).forEach(function (n) {
    reposoLocalO[n] = { p: hO[n].position.clone(), q: hO[n].quaternion.clone() };
  });
  var mix = new THREE.AnimationMixer(escenaOrigen);
  var acc = mix.clipAction(clip);
  acc.play();
  var mO = {};
  Object.keys(restO).forEach(function (n) { mO[n] = []; });
  for (var i = 0; i < tiempos.length; i++) {
    mix.setTime(tiempos[i]);
    escenaOrigen.updateMatrixWorld(true);
    Object.keys(restO).forEach(function (n) {
      mO[n].push({
        p: hO[n].position.clone(),                              // LOCAL (para la posición)
        q: hO[n].getWorldQuaternion(new THREE.Quaternion())     // MUNDO (para el giro)
      });
    });
  }
  mix.stopAllAction();
  /* Devolver el origen a su reposo: si no, la plantilla queda en la última
     pose muestreada y el clon sale torcido. */
  Object.keys(hO).forEach(function (n) {
    hO[n].position.copy(reposoLocalO[n].p);
    hO[n].quaternion.copy(reposoLocalO[n].q);
  });

  /* Marcos de reposo de los PADRES (en mundo): la rotación permite pasar un
     vector de un esqueleto al otro, y la ESCALA convierte las unidades.
     Los rigs de Mixamo van en centímetros (el nodo raíz lleva un 0,01) y los de
     ReadyPlayerMe en metros: sin este factor los desplazamientos se colaban 100
     veces mayores (medido: la cadera a -1,70 m y el personaje a 8 m de alto). */
  var marcoPadreO = {}, marcoPadreD = {};
  Object.keys(restO).forEach(function (n) {
    var po = hO[n].parent, pd = hD[n].parent;
    if (po) { po.updateWorldMatrix(true, false); var a = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); po.matrixWorld.decompose(a, q, s); marcoPadreO[n] = { q: q, s: s.x > 1e-6 ? s.x : 1 }; }
    if (pd) { pd.updateWorldMatrix(true, false); var a2 = new THREE.Vector3(), q2 = new THREE.Quaternion(), s2 = new THREE.Vector3(); pd.matrixWorld.decompose(a2, q2, s2); marcoPadreD[n] = { q: q2, s: s2.x > 1e-6 ? s2.x : 1 }; }
  });

  /* Reposo LOCAL de los dos esqueletos */
  var locO = {}, locD = {};
  Object.keys(hO).forEach(function (n) {
    locO[n] = { p: hO[n].position.clone(), q: hO[n].quaternion.clone() };
  });
  Object.keys(hD).forEach(function (n) {
    locD[n] = { p: hD[n].position.clone(), q: hD[n].quaternion.clone() };
  });

  /* Conversión instante a instante, de padres a hijos.
     - GIROS: por el mundo. El movimiento del clip es el cambio de orientación
       respecto al reposo (dRot = reposoMundo⁻¹ · animadoMundo), y ese cambio se
       le aplica al reposo MUNDO del destino; de ahí al marco local del hueso
       usando el mundo del padre, que ya está convertido.
     - POSICIONES: por el marco del padre. Un desplazamiento local se expresa en
       el marco del padre, así que se pasa con la rotación que lleva el marco del
       padre de origen al de destino:
          pLocalD = reposoLocalD + qMarco · (pLocalO − reposoLocalO)
       En el mismo esqueleto (origen = destino) qMarco es la identidad y la
       conversión devuelve el clip TAL CUAL: es la comprobación de corrección. */
  var salida = {};
  Object.keys(restD).forEach(function (n) { salida[n] = { pos: [], quat: [] }; });
  var mundoPadre = {};               // nombre -> rotación MUNDO del padre, convertida
  function mundoDe(obj, k) {
    /* OJO: las claves van NORMALIZADAS (mixamorig: o no), hay que normalizar el
       nombre del nodo para buscarlo. Sin esto la conversión se quedaba vacía y
       el clip no animaba nada (comprobado: 0 pistas). */
    var clave = obj.isBone ? nom(obj.name) : null;
    if (clave && restD[clave] !== undefined) {
      var n = clave;
      var mo = mO[n][k];
      /* Mundo del padre a este instante (los padres ya están convertidos) */
      var qMundoPadre = new THREE.Quaternion();
      var papi = obj.parent, nombrePapi = null;
      while (papi) {
        if (papi.isBone && mundoPadre[nom(papi.name)] !== undefined) { nombrePapi = nom(papi.name); break; }
        papi = papi.parent;
      }
      if (nombrePapi) {
        qMundoPadre.copy(mundoPadre[nombrePapi]);
      } else if (marcoPadreD[n]) {
        qMundoPadre.copy(marcoPadreD[n].q);
      }

      /* --- GIRO ---
         El movimiento del clip es el cambio de orientación respecto al reposo.
         Ese cambio se mide en MUNDO (dRot = reposoMundo⁻¹ · animadoMundo) y se
         le aplica al reposo MUNDO del destino POR LA DERECHA, que es el marco
         del propio hueso:  mundoDeseado = reposoDestino · dRot
         (Aplicarlo por la izquierda conjuga el reposo y descuadra todo: medido,
         la cadera se iba 9,9º y el brazo 133º en el mismo esqueleto.) */
      var dRot = restO[n].q.clone().invert().multiply(mo.q);
      var mundoQ = restD[n].q.clone().multiply(dRot);
      var localQ = qMundoPadre.clone().invert().multiply(mundoQ);

      /* --- POSICIÓN --- */
      var qMarco = (marcoPadreD[n] && marcoPadreO[n])
        ? marcoPadreD[n].q.clone().invert().multiply(marcoPadreO[n].q) : null;
      var deltaLocal = mo.p.clone().sub(locO[n].p);
      if (qMarco) deltaLocal.applyQuaternion(qMarco);
      /* Unidades: la de él en muchas, la de ella en pocas (o al revés). El
         desplazamiento se convierte a las unidades del destino. */
      if (marcoPadreO[n] && marcoPadreD[n]) {
        deltaLocal.multiplyScalar(marcoPadreO[n].s / marcoPadreD[n].s);
      }
      var localP = locD[n].p.clone().add(deltaLocal);

      salida[n].pos.push(localP.x, localP.y, localP.z);
      salida[n].quat.push(localQ.x, localQ.y, localQ.z, localQ.w);
      /* Mundo del hueso convertido, para sus hijos */
      mundoPadre[n] = qMundoPadre.clone().multiply(localQ);
    }
    /* Los hijos SIEMPRE se recorren: con un `return` aquí dentro se cortaba la
       rama y solo se convertía el hueso raíz (comprobado: 2 pistas de 156). */
    obj.children.forEach(function (c) { mundoDe(c, k); });
  }
  for (var k = 0; k < tiempos.length; k++) {
    mundoPadre = {};
    mundoDe(escenaDestino, k);
  }

  var pistas = [];
  Object.keys(salida).forEach(function (n) {
    if (!salida[n].pos.length) return;
    pistas.push(new THREE.VectorKeyframeTrack(
      hD[n].name + ".position", tiempos, salida[n].pos));
    pistas.push(new THREE.QuaternionKeyframeTrack(
      hD[n].name + ".quaternion", tiempos, salida[n].quat));
  });
  var dur = tiempos[tiempos.length - 1] || clip.duration;
  return new THREE.AnimationClip((clip.name || "clip") + "@destino", dur, pistas);
}

/** Carga los personajes y las animaciones.
 *  `urls` trae `masculino`, `femenino` y `animaciones` (el modelo del que
 *  salen los clips de locomoción). Los clips se ADAPTAN al esqueleto de cada
 *  personaje: no vale copiarlos, porque dos exportaciones de Mixamo no
 *  comparten la convención local de los huesos (medido: con la copia directa el
 *  tobillo se iba a 2,04 m del suelo). */
function cargarPlantillas(urls, opciones) {
  var o = opciones || {};
  var om = o.masculino || {}, of = o.femenino || {}, oa = o.animaciones || {};
  var nombres = ["masculino", "femenino", "animaciones", "donanteCabeza"]
    .filter(function (k) { return urls[k]; })
    .map(function (k) { return cargarPlantilla(urls[k], o[k] || {}); });
  return Promise.all(nombres).then(function (r) {
    var masc = r[0], fem = r[1], anim = r[2];
    /* TRASPLANTE DE CABEZA: si el masculino no tiene cara, se le pone la del
       donante (el avatar de ReadyPlayerMe), que sí la tiene. */
    var don = r[3];   // el modelo del que se trasplanta la cara
    /* El masculino (Xbot) no tiene cara: se le trasplanta la del donante. */
    if (o.cabezaDonante && don) masc.cabezaDonante = don.escena;

    /* Clips de locomoción disponibles (del modelo de animaciones o, si el
       personaje trae los suyos, de él mismo). */
    var origen = anim && anim.clips.walk ? anim : masc;
    ["idle", "walk", "run"].forEach(function (n) {
      if (!origen.clips[n]) return;
      if (!masc.clips[n]) {
        var cm = retargetClip(origen.clips[n], origen.escena, masc.escena);
        masc.clips[n] = cm || origen.clips[n];
        masc.clips[n].retargetizado = !!cm;
      }
      if (!fem.clips[n]) {
        var cf = retargetClip(origen.clips[n], origen.escena, fem.escena);
        fem.clips[n] = cf || origen.clips[n];
        fem.clips[n].retargetizado = !!cf;
      }
    });
    /* Zancada, cadencia y medidas de cada clip, en el esqueleto de cada uno. */
    [masc, fem].forEach(function (p) {
      p.velocidades = {};
      ["idle", "walk", "run"].forEach(function (n) {
        if (!p.clips[n]) return;
        p.velocidades[n] = medirLocomocion(p.escena, p.huesos, p.clips[n], p.normK,
          ejeDe(p));
      });
      var w = p.velocidades.walk;
      p.zancada = w.zancada;
      p.velClip = w.velClip;
      p.durClip = w.dur;
      p.bob = w.bob;
    });
    return { masculino: masc, femenino: fem, animaciones: anim, donanteCabeza: don };
  });
}

/** Eje de avance de un modelo: del tobillo al dedo (los pies marcan el frente
 *  y no dependen de la pose). */
function ejeDe(p) {
  var pie = p.huesos.leftfoot, dedo = p.huesos.lefttoebase;
  if (pie && dedo) {
    var a = pie.getWorldPosition(new THREE.Vector3());
    var b = dedo.getWorldPosition(new THREE.Vector3());
    var e = b.sub(a);
    e.y = 0;
    if (e.lengthSq() > 1e-8) return e.normalize();
  }
  return new THREE.Vector3(0, 0, p.giroBase === 0 ? 1 : -1);
}

/* ---------- IK genérica sobre huesos reales ---------- */

var _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();
var _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();

/** Gira `hueso` (con mezcla) para que el eje que va de él a `hijo` apunte en
 *  la dirección mundial `dir`. Formula: qLocal = qPadreInv · Q · qLocalActual,
 *  donde Q lleva el eje actual (mundo) a `dir`. */
function apuntar(hueso, hijo, dir, mezcla) {
  var a = hueso.getWorldPosition(_v1);
  var b = hijo.getWorldPosition(_v2);
  var ejeActual = b.sub(a);
  if (ejeActual.lengthSq() < 1e-10) return false;
  ejeActual.normalize();
  var dirN = dir.clone().normalize();
  var qObj = new THREE.Quaternion();
  var d = ejeActual.dot(dirN);
  if (d < -0.99999) {
    // Antiparalelo: cualquier perpendicular sirve.
    var perp = new THREE.Vector3(1, 0, 0);
    if (Math.abs(ejeActual.x) > 0.9) perp.set(0, 1, 0);
    qObj.setFromAxisAngle(perp.cross(ejeActual).normalize(), Math.PI);
  } else {
    qObj.setFromUnitVectors(ejeActual, dirN);
  }
  var padre = hueso.parent;
  if (!padre) return false;
  /* La rotación deseada está en MUNDO, así que hay que pasarla al marco local
     DESHACIENDO la del padre por los dos lados:
        qLocal = qPadreInv · (R_mundo · qPadre · qLocalActual)
     Sin el · qPadre del medio (que es lo primero que se escribió) el hueso
     giraba al revés: el brazo se iba al lado opuesto a la pelota. */
  padre.getWorldQuaternion(_q1);
  var qPadre = _q1.clone();
  var qPadreInv = qPadre.clone().invert();
  var qActual = hueso.quaternion.clone();
  var qNueva = qPadreInv.multiply(qObj).multiply(qPadre).multiply(qActual);
  hueso.quaternion.slerpQuaternions(qActual, qNueva, Math.max(0, Math.min(1, mezcla)));
  return true;
}

/** IK de dos huesos sobre el esqueleto real: hombro -> codo -> mano, o cadera
 *  -> rodilla -> tobillo. `trio` da los tres nombres de hueso y `hint` la
 *  dirección mundial hacia la que se echa la junta (el codo hacia atrás, la
 *  rodilla hacia delante). Devuelve lo que ha pasado. */
function ikDosHuesos(huesos, objetivo, L1, L2, mezcla, grupo, trio, hint) {
  var a = huesos[trio[0]], b = huesos[trio[1]], c = huesos[trio[2]];
  if (!a || !b || !c) return { alcanza: null };
  var raiz = a.getWorldPosition(new THREE.Vector3());
  var d = raiz.distanceTo(objetivo);
  var dMax = (L1 + L2) * 0.99;
  var dMin = Math.abs(L1 - L2) * 1.05 + 0.03;
  var obj = objetivo.clone();
  var alcanza = true;
  if (d > dMax) { alcanza = false; obj = raiz.clone().add(objetivo.clone().sub(raiz).normalize().multiplyScalar(dMax)); }
  else if (d < dMin) { alcanza = false; obj = raiz.clone().add(objetivo.clone().sub(raiz).normalize().multiplyScalar(dMin)); }
  d = raiz.distanceTo(obj);

  // Plano de flexión: la junta se echa hacia el lado que toca.
  var dir = obj.clone().sub(raiz).normalize();
  var lado = (hint || new THREE.Vector3(0, 0, -1)).clone().normalize();
  var normal = new THREE.Vector3().crossVectors(dir, lado);
  if (normal.lengthSq() < 1e-8) normal.set(1, 0, 0);
  normal.normalize();

  var av = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
  var hh = Math.sqrt(Math.max(0.0001, L1 * L1 - av * av));
  var dirA = dir.clone().multiplyScalar(av).add(normal.clone().multiplyScalar(hh)).normalize();
  var junto = raiz.clone().add(dirA.clone().multiplyScalar(L1));
  var dirB = obj.clone().sub(junto).normalize();

  grupo.updateMatrixWorld(true);
  apuntar(a, b, dirA, mezcla);
  grupo.updateMatrixWorld(true);
  apuntar(b, c, dirB, mezcla);
  grupo.updateMatrixWorld(true);

  var fin = c.getWorldPosition(new THREE.Vector3());
  return { alcanza: alcanza, dist: fin.distanceTo(objetivo), distObj: d };
}

var TRIO_BRAZO_DER = ["rightarm", "rightforearm", "righthand"];
var TRIO_PIERNA_IZQ = ["leftupleg", "leftleg", "leftfoot"];
var TRIO_PIERNA_DER = ["rightupleg", "rightleg", "rightfoot"];

/* ---------- Pala ---------- */

var _texPala = null;
/** Patrón de agujeros. Si no hay canvas (Node) devuelve null y la pala se queda
 *  con color liso: las pruebas de geometría usan `agujerosPala()` directamente. */
function texPalaAgujeros() {
  if (_texPala) return _texPala;
  if (typeof document === "undefined" || !document.createElement) return null;
  var N = 128;
  var c = document.createElement("canvas");
  c.width = N; c.height = N;
  var g = c.getContext && c.getContext("2d");
  if (!g || typeof g.drawImage !== "function") return null;   /* sin canvas real (Node) */
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, N, N);
  agujerosPala().forEach(function (a) {
    g.fillStyle = "rgba(8,12,18,0.92)";
    g.beginPath();
    g.arc(a.u * N, (1 - a.v) * N, a.r * N, 0, Math.PI * 2);
    g.fill();
  });
  _texPala = new THREE.CanvasTexture(c);
  return _texPala;
}



var _texEquipo = {};   /* caché de texturas teñidas: clave -> CanvasTexture */

/** TEXTURA DE LA ROPA DEL EQUIPO (v0.6.2).
 *  Copia la textura original y tiñe del color del equipo SOLO los texels que
 *  caen en la ropa (`zonas`, un mapa color -> lista de uv); si `zonas` es null,
 *  tiñe la textura entera. Se conserva la LUMINANCIA de cada texel, así que los
 *  pliegues, las costuras y los botones se siguen viendo: la ropa parece tela
 *  del equipo y no un maniquí de plástico.
 *
 *  Hacía falta porque MULTIPLICAR la textura por un color (vertexColors) deja la
 *  ropa oscura: medido en el juego, la mujer salía con su armadura de "space
 *  pirate" en negro en lugar de la camiseta del equipo. */
function teñirTexturaRopa(mapa, zonas, claveExtra) {
  if (!mapa || !mapa.image) return null;
  if (typeof document === "undefined" || !document.createElement) return null;
  var clave = (mapa.uuid || "?") + "|" + (claveExtra || "");
  if (_texEquipo[clave]) return _texEquipo[clave];
  var img = mapa.image;
  var iw = img.width || img.naturalWidth || 512, ih = img.height || img.naturalHeight || 512;
  var N = Math.min(512, iw, ih);
  var c = document.createElement("canvas");
  c.width = N; c.height = N;
  var g = c.getContext && c.getContext("2d");
  if (!g || typeof g.drawImage !== "function") return null;   /* sin canvas real (Node) */
  g.drawImage(img, 0, 0, N, N);
  var datos;
  try { datos = g.getImageData(0, 0, N, N); } catch (e) { return null; }
  var d = datos.data;
  /* Mapa de texel -> zona (1, 2, 3...). Se marca también el vecino, para que no
     queden costuras sin teñir en el borde de la ropa. */
  var selZona = null;
  var orden = [];
  var colores = [];
  if (zonas) {
    selZona = new Uint8Array(N * N);
    orden = Object.keys(zonas);
    orden.forEach(function (k, ik) {
      var z = zonas[k];
      colores.push(new THREE.Color(z && z.color !== undefined ? z.color : z));
      var tris = z && z.tris;
      if (!tris) return;
      for (var i = 0; i < tris.length; i++) {
        var tr = tris[i];
        if (!tr || tr.length < 6) continue;
        /* Coordenadas de texel (la V va al revés en la textura) */
        var ax = (tr[0] - Math.floor(tr[0])) * N, ay = (1 - (tr[1] - Math.floor(tr[1]))) * N;
        var bx = (tr[2] - Math.floor(tr[2])) * N, by = (1 - (tr[3] - Math.floor(tr[3]))) * N;
        var cx2 = (tr[4] - Math.floor(tr[4])) * N, cy2 = (1 - (tr[5] - Math.floor(tr[5]))) * N;
        /* Caja del triángulo, con un margen para las costuras */
        var minX = Math.max(0, Math.floor(Math.min(ax, bx, cx2) - 1));
        var maxX = Math.min(N - 1, Math.ceil(Math.max(ax, bx, cx2) + 1));
        var minY = Math.max(0, Math.floor(Math.min(ay, by, cy2) - 1));
        var maxY = Math.min(N - 1, Math.ceil(Math.max(ay, by, cy2) + 1));
        var area = (bx - ax) * (cy2 - ay) - (by - ay) * (cx2 - ax);
        if (Math.abs(area) < 1e-9) continue;
        for (var yy = minY; yy <= maxY; yy++) {
          for (var xx = minX; xx <= maxX; xx++) {
            var w0 = ((bx - ax) * (yy + 0.5 - ay) - (by - ay) * (xx + 0.5 - ax)) / area;
            var w1 = ((cx2 - bx) * (yy + 0.5 - by) - (cy2 - by) * (xx + 0.5 - bx)) / area;
            var w2 = 1 - w0 - w1;
            if (w0 < -0.02 || w1 < -0.02 || w2 < -0.02) continue;
            selZona[yy * N + xx] = ik + 1;
          }
        }
      }
    });
  }
  for (var p = 0; p < d.length; p += 4) {
    var iz = selZona ? selZona[p / 4] : 0;
    if (selZona && !iz) continue;
    var col = selZona ? colores[iz - 1] : new THREE.Color(zonas === null ? 0xffffff : 0xffffff);
    var lum = (0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2]) / 255;
    var f = 0.32 + 0.85 * lum;                 /* conserva el dibujo de la tela */
    d[p] = Math.min(255, col.r * 255 * f);
    d[p + 1] = Math.min(255, col.g * 255 * f);
    d[p + 2] = Math.min(255, col.b * 255 * f);
  }
  g.putImageData(datos, 0, 0);
  var tex = new THREE.CanvasTexture(c);
  if (mapa.wrapS !== undefined) tex.wrapS = mapa.wrapS;
  if (mapa.wrapT !== undefined) tex.wrapT = mapa.wrapT;
  tex.needsUpdate = true;
  _texEquipo[clave] = tex;
  return tex;
}

/** VESTIDO POR INFLUENCIA ÓSEA (v0.6.2).
 *  Para modelos que SÍ traen textura pero son un solo mallazo con un solo
 *  material (Eva): no se puede separar la piel de la ropa por malla, así que se
 *  decide por el hueso que manda en cada vértice. Cabeza, manos y pies se dejan
 *  en blanco (la textura al natural); el resto del cuerpo se tiñe con el color
 *  del equipo. `vertexColors: true` MULTIPICA la textura, así que el dibujo
 *  original se mantiene y solo cambia el tono. */
function teñirPorHuesos(geo, eq, det) {
  var pos = geo.attributes.position;
  var idx = geo.attributes.skinIndex, wgt = geo.attributes.skinWeight;
  var nombres = geo.userData && geo.userData.paddelsHuesos;
  if (!pos || !idx || !wgt || !nombres || !nombres.length) return null;
  var col = new Float32Array(pos.count * 3);
  var cA = new THREE.Color(eq.camiseta), cP = new THREE.Color(eq.pantalon);
  var cD = new THREE.Color(det.banda || 0xffffff);
  var c = new THREE.Color();
  function clasificar(n) {
    n = String(n || "").toLowerCase();
    if (n.indexOf("head") >= 0 || n.indexOf("neck") >= 0) return "piel";
    if (n.indexOf("hand") >= 0) return "piel";
    if (n.indexOf("foot") >= 0 || n.indexOf("toe") >= 0) return "zapatillas";
    if (n.indexOf("spine") >= 0) return "camiseta";
    if (n.indexOf("leg") >= 0) return "pantalon";
    return "camiseta";
  }
  /* Zonas de ropa por TRIÁNGULOS de UV: para teñir la TEXTURA (no solo
     multiplicarla). Se guarda cada triángulo cuyos tres vértices son de la misma
     zona: así se rellena el interior de la ropa y no quedan parches (medido:
     tiñendo solo los vértices la camiseta salía a trozos). */
  var uv = geo.attributes.uv;
  var ind = geo.index;
  var zonas = {
    camiseta: { color: eq.camiseta, tris: [] },
    pantalon: { color: eq.pantalon, tris: [] },
    zapatillas: { color: det.zapatillas || 0xf2f2f2, tris: [] }
  };
  var tipoV = new Array(pos.count);
  function tipoDeVertice(iv) {
    if (tipoV[iv] !== undefined) return tipoV[iv];
    var may2 = 0, nom2 = "";
    for (var k2 = 0; k2 < 4; k2++) {
      var w2 = wgt.getComponent(iv, k2);
      if (w2 > may2) { may2 = w2; nom2 = nombres[idx.getComponent(iv, k2)] || ""; }
    }
    tipoV[iv] = clasificar(nom2);
    return tipoV[iv];
  }
  for (var i = 0; i < pos.count; i++) {
    var tipo = tipoDeVertice(i);
    if (tipo === "piel") c.setRGB(1, 1, 1);
    else if (tipo === "camiseta") c.copy(cA).lerp(cD, 0.18).multiplyScalar(0.95);
    else if (tipo === "zapatillas") c.copy(new THREE.Color(det.zapatillas || 0xf2f2f2));
    else c.copy(cP).lerp(cA, 0.15).multiplyScalar(0.95);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  /* Triángulos de ropa (los tres vértices de la misma zona). */
  var nTri = ind ? ind.count / 3 : pos.count / 3;
  for (var t = 0; t < nTri; t++) {
    var ta = ind ? ind.getX(t * 3) : t * 3;
    var tb = ind ? ind.getX(t * 3 + 1) : t * 3 + 1;
    var tc = ind ? ind.getX(t * 3 + 2) : t * 3 + 2;
    var tz = tipoDeVertice(ta);
    if (tz === "piel" || tz !== tipoDeVertice(tb) || tz !== tipoDeVertice(tc)) continue;
    var z = zonas[tz];
    if (!z || !uv) continue;
    z.tris.push([uv.getX(ta), uv.getY(ta), uv.getX(tb), uv.getY(tb), uv.getX(tc), uv.getY(tc)]);
  }
  var nueva = geo.clone();
  nueva.setAttribute("color", new THREE.BufferAttribute(col, 3));
  nueva.userData.zonasRopa = zonas;
  return nueva;
}

/** ROPA POR VÉRTICES (v0.6.1).
 *  Los modelos sin textura (Xbot) son un cuerpo desnudo: se le pinta la ropa
 *  por la altura del vértice: camiseta del equipo, pantalón, piel y zapatillas.
 *  Devuelve geometría NUEVA (la plantilla se comparte entre jugadores). */
function vestirGeometria(geo, eq, det, alturaJugador) {
  /* La ropa se decide por el HUESO que manda en cada vértice, no por la altura:
     así la camiseta acaba en el torso, las mangas en los brazos, el pantalón en
     los muslos y la piel en lo que queda al aire. Con la altura quedaba mal
     (medido: la camiseta no llegaba al pecho y las piernas salían azules). */
  var h = alturaJugador || 1.8;
  var pos = geo.attributes.position;
  var idx = geo.attributes.skinIndex, wgt = geo.attributes.skinWeight;
  var nombres = geo.userData && geo.userData.paddelsHuesos;
  var col = new Float32Array(pos.count * 3);
  var cA = new THREE.Color(eq.camiseta), cP = new THREE.Color(eq.pantalon);
  var cD = new THREE.Color(det.banda || 0xffffff);
  var cPiel = new THREE.Color(PIELES[(det.indice !== undefined ? det.indice : 0) % PIELES.length] || PIELES[0]);
  var cCalzado = new THREE.Color(det.zapatillas || 0xf2f2f2);
  var c = new THREE.Color();
  var porHueso = !!(idx && wgt && nombres && nombres.length);
  for (var i = 0; i < pos.count; i++) {
    var tipo = null;
    if (porHueso) {
      var may = 0, nomH = "";
      for (var k = 0; k < 4; k++) {
        var w = wgt.getComponent(i, k);
        if (w > may) { may = w; nomH = nombres[idx.getComponent(i, k)] || ""; }
      }
      tipo = clasificarRopa(nomH);
    }
    /* El pantalón corto se corta a la rodilla: por hueso no se puede (el muslo
       entero depende de LeftUpLeg), así que se baja el límite por altura. */
    if (tipo === "pantalon" && pos.getY(i) / h < 0.44) tipo = "piel";
    if (tipo === null) {
      /* Sin información de huesos: se vuelve a la altura (por si acaso). */
      var y = pos.getY(i) / h;
      tipo = y > 0.78 ? "piel" : y > 0.56 ? "camiseta" : y > 0.48 ? "pantalon" :
        y > 0.08 ? "piel" : "zapatillas";
    }
    if (tipo === "piel") c.copy(cPiel);
    else if (tipo === "camiseta") c.copy(cA).lerp(cD, 0.16);
    else if (tipo === "pantalon") c.copy(cP).lerp(cA, 0.10);
    else c.copy(cCalzado).lerp(cPiel, 0.2);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  pos.needsUpdate = true;
  var nueva = geo.clone();
  nueva.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return nueva;
}

/** Qué ropa lleva una zona del cuerpo, según el hueso que la mueve.
 *  Nombres de Mixamo (sin prefijo): torso Y CADERA = polo (largo, tapa la
 *  silueta), muslo = pantalón corto hasta la rodilla, canilla y antebrazo = piel
 *  al aire, pie = zapatillas. Medido en el juego: con el polo corto y el short
 *  musloso el cuerpo se leía con forma de niña; tapando cadera y rodilla se lee
 *  como un deportista. */
function clasificarRopa(nomH) {
  nomH = String(nomH || "").toLowerCase();
  if (/head|neck/.test(nomH)) return "piel";
  if (/toe|foot/.test(nomH)) return "zapatillas";
  if (/spine|hips/.test(nomH)) return "camiseta";
  if (/arm/.test(nomH) && !/fore/.test(nomH)) return "camiseta";   /* manga corta */
  if (/fore|hand/.test(nomH)) return "piel";
  if (/upleg/.test(nomH)) return "pantalon";
  if (/leg/.test(nomH)) return "piel";
  return null;
}

/** ¿La plantilla tiene texturas? Si no, hay que vestirla por vértices. */
function plantillaSinTexturas(p) {
  return !p.pieles.some(function (m) { return m.material && m.material.map; });
}

/** BUSTO ESCANEADO real (v0.6.2).
 *  "Infinite, 3D Head Scan by Lee Perry-Smith" (three.js, licencia CC BY 3.0):
 *  una cara ESCANEADA de verdad, con mapas de color, especular y detalle. Es un
 *  busto sin esqueleto (cabeza + cuello + hombros), así que se coloca a ojo
 *  sobre el hueso `Head` del receptor:
 *   - se gira 180 grados (el escaneo mira hacia -Z, el personaje hacia +Z),
 *   - se escala para que su cabeza mida lo que mide la del receptor (medido: la
 *     cabeza es el 62 % de la altura del busto completo),
 *   - la coronilla queda a la altura de la cabeza del receptor.
 *  Los materiales (color, especular y normal) los pone quien lo carga, en el
 *  navegador; aqui solo se reutilizan y se tinen por jugador. */
function prepararCabezaEscaneada(donante, altoDestino) {
  if (!donante) return null;
  var malla = null;
  donante.traverse(function (o) { if (o.isMesh && !malla) malla = o; });
  if (!malla || !malla.geometry) return null;
  var caja = new THREE.Box3().setFromBufferAttribute(malla.geometry.attributes.position);
  var altoBusto = caja.max.y - caja.min.y;
  if (!(altoBusto > 1e-4)) return null;
  var altoCabeza = altoBusto * 0.62;             /* medido sobre el escaneo */
  var k = (altoDestino > 0.03) ? altoDestino / altoCabeza : 1;
  var geo = malla.geometry.clone();
  var pos = geo.attributes.position;
  /* ¡OJO con la orientacion! Medido en el juego renderizando el busto desde
     los seis ejes con el mapa de color: la cara mira hacia +Z, que es el mismo
     sitio al que mira el personaje. NO hay que girarlo. (La primera version lo
     giraba 180 grados y ponia la cara de espaldas: por eso se veia un bloque
     liso.) */
  for (var i = 0; i < pos.count; i++) {
    var x = pos.getX(i) * k;
    var y = pos.getY(i) * k + altoDestino - caja.max.y * k;
    var z = pos.getZ(i) * k;
    pos.setXYZ(i, x, y, z);
  }
  /* El escaneo es un BUSTO: viene recortado plano a la altura del pecho, y esa
     base cuadrada se veia como una repaja alrededor del cuello (medido en el
     juego). Se queda solo con cabeza y cuello: se tiran los triangulos por
     debajo de la linea del cuello (6 cm por debajo del hueso Head). */
  var LIMITE = -0.115;   /* por debajo de la linea de hombros: dentro del torso */
  var ind = geo.index;
  var pos2 = geo.attributes.position;
  if (ind) {
    var keep = [];
    for (var t = 0; t < ind.count; t += 3) {
      var a = ind.getX(t), b = ind.getX(t + 1), c = ind.getX(t + 2);
      if (pos2.getY(a) < LIMITE || pos2.getY(b) < LIMITE || pos2.getY(c) < LIMITE) continue;
      keep.push(a, b, c);
    }
    if (keep.length) {
      var arr = keep.length > 65535 ? new Uint32Array(keep) : new Uint16Array(keep);
      geo.setIndex(new THREE.BufferAttribute(arr, 1));
    }
  }
  pos.needsUpdate = true;
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  /* Medidas de la CABEZA sola (no del busto entero, que incluye los hombros):
     el ancho y el centro se toman de los vertices de arriba (el 35 % de la
     altura), que es el craneo. Medido: el busto mide 0,34 m de ancho pero la
     cabeza solo 0,20; usar el busto entero ponia la melena al doble de su
     tamanyo (medido en el juego: un arco de 0,49 m de ancho sobre una cara de
     0,20). */
  var anchoCabeza = 0, cenZ = 0, sumaZ = 0, nZ = 0;
  var techo = caja.max.y, sueloC = caja.min.y;
  var altC = techo - sueloC;
  var desde = techo - altC * 0.35;
  for (var w = 0; w < pos.count; w++) {
    if (pos.getY(w) >= desde) {
      var ax = Math.abs(pos.getX(w));
      if (ax > anchoCabeza) anchoCabeza = ax * 2;
      sumaZ += pos.getZ(w);
      nZ++;
    }
  }
  if (nZ) cenZ = sumaZ / nZ;
  var profCabeza = 0;
  for (var w2 = 0; w2 < pos.count; w2++) {
    if (pos.getY(w2) >= desde) {
      var pz = Math.abs(pos.getZ(w2) - cenZ);
      if (pz > profCabeza) profCabeza = pz * 2;
    }
  }
  return {
    geometria: geo,
    material: malla.material,
    anchoCabeza: anchoCabeza,
    profCabeza: profCabeza,
    centroZ: cenZ
  };
}

/** SILUETA MASCULINA (v0.6.2).
 *  Medido sobre la malla de Xbot: el pecho mide 0,28 m de ancho por 0,30 m de
 *  PROFUNDIDAD (más profundo que ancho: forma de pecho) y la cadera 0,41 m con
 *  una cintura de 0,21 m (forma de pera). El usuario lo identificaba como
 *  "pechos y culo de mujer". Como la malla no se puede cambiar, se aplana el
 *  pecho y se estrecha la cadera sobre la geometría de la copia (la plantilla
 *  se comparte con el compañero, así que se clona).
 *  Las zonas van en FRACCIÓN de la altura, para que no dependa de la unidad. */
function masculinizarGeometria(geo, altoJugador) {
  var pos = geo.attributes.position;
  if (!pos) return geo;
  var h = (altoJugador && altoJugador > 0.5) ? altoJugador : 1.8;
  var g2 = geo.clone();
  var p2 = g2.attributes.position;
  for (var i = 0; i < p2.count; i++) {
    var y = p2.getY(i) / h;
    var x = p2.getX(i), z = p2.getZ(i);
    if (y > 0.68 && y < 0.86) z *= 0.82;        /* pecho: se aplana */
    else if (y > 0.44 && y < 0.58) x *= 0.82;  /* cadera: se estrecha */
    else if (y > 0.58 && y < 0.68) x *= 0.95;  /* cintura: un poco más marcada */
    p2.setXYZ(i, x, p2.getY(i), z);
  }
  p2.needsUpdate = true;
  g2.computeBoundingSphere();
  g2.computeBoundingBox();
  return g2;
}

/** Pala de pádel a escala real. La empuñadura (0,20 m) queda centrada en la
 *  muñeca y la CABEZA sigue el mismo eje (de 0,10 a 0,35 m), con la cara en el
 *  plano que contiene el eje y el canto perpendicular a él: es la forma de una
 *  pala de verdad. Total 0,45 m. Cuelga de la mano del modelo, así que se
 *  contrarresta la escala del esqueleto para que mida siempre lo mismo. */
/** DIVIDIR GEOMETRÍA POR HUESO (v0.6.2).
 *  Devuelve una copia de la geometría sin los triángulos cuyos vértices dependen
 *  del hueso de la cabeza. Hace falta cuando la cara se construye aparte (Xbot
 *  no trae rasgos): si no, la cabeza lisa del modelo tapa la que se le pone. */
function dividirCabeza(geo, nombres) {
  var pos = geo.attributes.position;
  var idx = geo.attributes.skinIndex;
  var wgt = geo.attributes.skinWeight;
  var ind = geo.index;
  if (!pos || !idx || !wgt || !ind || !nombres.length) return null;
  var n = pos.count;
  var enCabeza = new Uint8Array(n);
  var alguna = false;
  for (var i = 0; i < n; i++) {
    var may = 0, nomH = "";
    for (var k = 0; k < 4; k++) {
      var w = wgt.getComponent(i, k);
      if (w > may) { may = w; nomH = nombres[idx.getComponent(i, k)] || ""; }
    }
    if (/head/i.test(nomH) && may > 0.4) { enCabeza[i] = 1; alguna = true; }
  }
  if (!alguna) return null;
  /* Ademas de depender del hueso Head, el vertice tiene que estar ARRIBA: si no,
     tambien se llevan los triangulos del cuello y de la parte alta del pecho,
     que en Xbot dependen del mismo hueso, y el torso queda con un AGUJERO (medido
     en el juego: se veia el fondo a traves del cuerpo). El corte se pone justo
     por encima del origen del hueso (el 14 % de la altura del modelo). */
  var cajaG = new THREE.Box3().setFromBufferAttribute(pos);
  var altG = cajaG.max.y - cajaG.min.y;
  var corte = cajaG.max.y - altG * 0.14;
  var n2 = 0;
  for (var q = 0; q < n; q++) {
    if (enCabeza[q] && pos.getY(q) < corte) { enCabeza[q] = 0; n2++; }
  }
  if (n2 === n) return null;
  var nuevo = [];
  for (var t = 0; t < ind.count; t += 3) {
    var a = ind.getX(t), b = ind.getX(t + 1), d = ind.getX(t + 2);
    if (enCabeza[a] || enCabeza[b] || enCabeza[d]) continue;
    nuevo.push(a, b, d);
  }
  if (!nuevo.length) return null;
  var g2 = geo.clone();
  var arr = nuevo.length > 65535 ? new Uint32Array(nuevo) : new Uint16Array(nuevo);
  g2.setIndex(new THREE.BufferAttribute(arr, 1));
  /* El clon hereda la caja de límites del original (con la cabeza): hay que
     recalcularla o el culling y las medidas siguen contando la cabeza que se
     acaba de quitar. Medido: sin esto la malla seguía dando 1,75 m de alto. */
  g2.boundingBox = null;
  g2.boundingSphere = null;
  g2.computeBoundingBox();
  g2.computeBoundingSphere();
  return g2;
}

/* ---------- TRASPLANTE DE CARA (v0.6.2) ----------
   Xbot tiene un cuerpo atlético de 49.000 triángulos con la cabeza LISA: es un
   maniquí. El avatar de ReadyPlayerMe (Deportista.glb) tiene cara de verdad, con
   textura, ojos, dientes y barba. Los dos están sobre un esqueleto Mixamo
   equivalente (67 huesos, mismos nombres), así que la cara del donante se puede
   colgar del hueso `Head` del receptor.

   La clave está en el ESPACIO: Mixamo guarda los huesos en centímetros, así que
   la matriz de mundo del hueso tiene escala 0,01. La geometría de la malla con
   piel vive en el espacio de la escena. Para pasarla al espacio del hueso hay
   que multiplicar por la INVERSA de la matriz de mundo del hueso donante (y
   escalarla a la cabeza del receptor). Medido: hecho así, la pieza encaja; con
   cualquier otra combinación de matrices la geometría colapsa a un punto. */
var MALLAS_DONANTE = ["Wolf3D_Head", "Wolf3D_Teeth", "Wolf3D_EyeLeft", "Wolf3D_EyeRight", "EyeLeft", "EyeRight", "Wolf3D_Beard"];

/** Huesos de una escena indexados por nombre normalizado (sin prefijos). */
function huesosPorNombre(esc) {
  var h = {};
  esc.traverse(function (o) { if (o.isBone) h[nom(o.name)] = o; });
  return h;
}

/** Distancia del hueso de la cabeza a su coronilla, en mundo (bind pose). */
function alturaHueso(hueso, top) {
  if (!hueso || !top) return 0;
  hueso.updateWorldMatrix(true, false);
  top.updateWorldMatrix(true, false);
  return hueso.getWorldPosition(new THREE.Vector3())
    .distanceTo(top.getWorldPosition(new THREE.Vector3()));
}

/** Prepara las mallas de la cara del donante en el espacio local del hueso
 *  `Head` del receptor. Devuelve [{geometria, material, nombre}] o null. */
function prepararCabezaDonante(donante, destino, huesoDestino) {
  if (!donante || !destino || !huesoDestino) return null;
  donante.updateMatrixWorld(true);
  destino.updateMatrixWorld(true);
  var hO = huesosPorNombre(donante);
  var huesoDonante = hO["head"];
  if (!huesoDonante) return null;
  var altoDon = alturaHueso(huesoDonante, hO["headtopend"]);
  var hD = huesosPorNombre(destino);
  var altoDest = alturaHueso(huesoDestino, hD["headtopend"]);
  if (altoDon < 1e-3 || altoDest < 1e-3) return null;
  var k = altoDest / altoDon;
  /* Mundo -> espacio local del hueso donante */
  var inv = new THREE.Matrix4().copy(huesoDonante.matrixWorld).invert();
  var piezas = [];
  donante.traverse(function (o) {
    if (!o.isSkinnedMesh) return;
    if (MALLAS_DONANTE.indexOf(o.name) < 0) return;
    if (!o.geometry || !o.geometry.attributes.position) return;
    var geo = o.geometry.clone();
    /* La geometría de una malla con piel está en el espacio de la escena: se
       pasa al espacio del hueso y se escala a la cabeza del receptor. */
    geo.applyMatrix4(inv);
    geo.scale(k, k, k);
    piezas.push({ geometria: geo, material: o.material, nombre: o.name });
  });
  return piezas.length ? piezas : null;
}

/** PELO SOBRE UNA CABEZA TRASPLANTADA (v0.6.2).
 *  El donante (avatar de ReadyPlayerMe) trae la cabeza RAPADA: solo piel, ojos,
 *  dientes y barba. Un deportista de pádel con pelo se lee mucho mejor, así que
 *  se le pone una melena corta encima del cráneo. Cuelga de la propia malla de
 *  la cabeza, así que hereda su transformacion y no hay que calcular nada más.
 *  `caja` es la caja de la geometría de la cabeza en su propio espacio local. */
function crearPelo(det, caja) {
  var g = new THREE.Group();
  var iPiel = (det.indice !== undefined ? det.indice : 0);
  var cPelo = new THREE.MeshStandardMaterial({
    color: PELOS[(det.pelo !== undefined ? det.pelo : iPiel) % PELOS.length] || PELOS[0],
    roughness: 0.82, metalness: 0.0
  });
  /* Medidas del cráneo medidas sobre la propia geometría (así da igual la
     escala del modelo): radio y centro. Medido en el juego: cabeza trasplantada
     de 0,146 x 0,176 m, centro a 0,10 m de la coronilla. */
  var ancho = caja.max.x - caja.min.x;
  var profundo = caja.max.z - caja.min.z;
  /* El radio se toma del ANCHO (la profundidad incluye la nariz y la barba, que
     inflan la caja): así el casquete ceñe el cráneo y no flota como un hongo.
     Medido en el juego con el avatar: cabeza 0,192 x 0,233, casquete correcto
     de 0,10 m de radio centrado a 0,10 m de la coronilla. */
  var r = ancho * 0.52;
  var cy = caja.max.y - r * 0.65;
  var cz = (caja.max.z + caja.min.z) * 0.5;
  function pieza(geo, x, y, z, sx, sy, sz, rx) {
    var m = new THREE.Mesh(geo, cPelo);
    m.position.set(x, y, z);
    if (sx !== undefined) m.scale.set(sx, sy, sz);
    if (rx) m.rotation.x = rx;
    g.add(m);
    return m;
  }
  /* Casquete: media esfera del tamaño JUSTO del cráneo, ligeramente deformada
     (ni una esfera perfecta ni un radio mayor: medido, las dos cosas hacían que
     flotara como un hongo o un casco sobre la cara). */
  pieza(new THREE.SphereGeometry(r, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.44),
    0, cy, cz, 1.02, 0.95, 1.05, -0.12);
  /* Flequillo hacia delante, sin tapar los ojos */
  pieza(new THREE.SphereGeometry(r * 0.40, 12, 10), 0, cy - r * 0.14, cz + r * 0.58,
    1.05, 0.36, 0.66);
  /* Nuca: plano y ceñido, para que no se lea como un moño (medido). */
  pieza(new THREE.SphereGeometry(r * 0.32, 12, 10), 0, cy - r * 0.04, cz - r * 0.56,
    1.0, 0.36, 0.62);
  return g;
}

/** CABEZA COMPLETA (v0.6.2).
 *  Xbot tiene un cuerpo atlético de 49.000 triángulos pero la cabeza LISA, sin
 *  rasgos: es un maniquí de escaparate. Como el modelo no trae cara, se le
 *  construye una encima del hueso `Head`: cuello, cráneo, mandíbula, orejas,
 *  pelo corto de deportista, ojos, cejas, nariz y boca, con los mismos tonos que
 *  el personaje procedural para que los cuatro jugadores se distingan entre sí.
 *
 *  Cuelga del hueso `Head`: se mueve y gira con el cuello igual que el resto del
 *  esqueleto. El hueso nace en la BASE del cráneo, así que todo se levanta desde
 *  ahí. Medido en el juego: la cabeza del receptor mide 0,174 m (hueso a
 *  coronilla) y la construida ocupa 0,19 m, encajando con el cuello del modelo.
 *  El llamador contrarresta la escala del esqueleto (Mixamo mide los huesos en
 *  centímetros), así que estas medidas salen en metros en el mundo.
 *
 *  17 mallas y 5 materiales compartidos (piel, pelo, blanco, iris, boca): sin
 *  texturas nuevas. */
function crearCabeza(det, altoCabeza) {
  var h = (altoCabeza && altoCabeza > 0.05) ? altoCabeza : 0.23;
  var g = new THREE.Group();
  var iPiel = (det.indice !== undefined ? det.indice : 0);
  var cPiel = new THREE.MeshStandardMaterial({
    color: PIELES[iPiel % PIELES.length] || PIELES[0],
    roughness: 0.58, metalness: 0.0, envMapIntensity: 0.5
  });
  var cPelo = new THREE.MeshStandardMaterial({
    color: PELOS[(det.pelo !== undefined ? det.pelo : iPiel) % PELOS.length] || PELOS[0],
    roughness: 0.8, metalness: 0.0
  });
  var cBlanco = new THREE.MeshStandardMaterial({ color: 0xf2efe9, roughness: 0.22 });
  var cIris = new THREE.MeshStandardMaterial({ color: 0x2a2118, roughness: 0.12 });
  var cBoca = new THREE.MeshStandardMaterial({ color: 0x8d4a42, roughness: 0.45 });

  function pieza(geo, mat, x, y, z, sx, sy, sz, rx) {
    var m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (sx !== undefined) m.scale.set(sx, sy, sz);
    if (rx) m.rotation.x = rx;
    g.add(m);
    return m;
  }

  /* Cuello: ancho a propósito, para que funda con los hombros del modelo y no
     se lea como un palillo (medido: con 0,15 h quedaba un hueco visible). */
  pieza(new THREE.CylinderGeometry(h * 0.21, h * 0.25, h * 0.5, 14), cPiel, 0, h * 0.24, 0);
  /* Cráneo */
  pieza(new THREE.SphereGeometry(h * 0.44, 22, 16), cPiel, 0, h * 0.68, h * 0.01, 0.87, 1.04, 0.95);
  /* Mandíbula y barbilla */
  pieza(new THREE.SphereGeometry(h * 0.31, 16, 12), cPiel, 0, h * 0.50, h * 0.07, 0.92, 0.80, 0.94);
  /* Orejas */
  [-1, 1].forEach(function (s) {
    pieza(new THREE.SphereGeometry(h * 0.085, 10, 8), cPiel, s * h * 0.385, h * 0.62, 0, 0.3, 1.05, 0.62);
  });
  /* Pelo corto: casquete sobre el cráneo, solo la parte de arriba y de atrás,
     para que la FRENTE y la CARA se vean (con la esfera completa tapaba la
     cara: medido, no se leía ningún rasgo). */
  pieza(new THREE.SphereGeometry(h * 0.46, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), cPelo,
    0, h * 0.68, h * 0.01, 0.9, 1.0, 0.97, -0.18);
  /* Flequillo: un poco de pelo hacia delante, sin tapar los ojos */
  pieza(new THREE.SphereGeometry(h * 0.22, 12, 10), cPelo, 0, h * 0.83, h * 0.30, 1.05, 0.45, 0.7);
  /* Ojos: blanco + iris, para que se lean de lejos */
  [-1, 1].forEach(function (s) {
    pieza(new THREE.SphereGeometry(h * 0.085, 12, 10), cBlanco, s * h * 0.16, h * 0.63, h * 0.32, 1, 0.62, 0.55);
    pieza(new THREE.SphereGeometry(h * 0.042, 10, 8), cIris, s * h * 0.163, h * 0.63, h * 0.375, 1, 1, 0.6);
    /* Ceja */
    pieza(new THREE.BoxGeometry(h * 0.16, h * 0.03, h * 0.03), cPelo, s * h * 0.165, h * 0.715, h * 0.34);
  });
  /* Nariz */
  pieza(new THREE.ConeGeometry(h * 0.06, h * 0.18, 8), cPiel, 0, h * 0.565, h * 0.40, 1, 1, 0.7);
  /* Boca */
  pieza(new THREE.BoxGeometry(h * 0.18, h * 0.026, h * 0.03), cBoca, 0, h * 0.435, h * 0.365);
  return g;
}

function crearPala(indice) {
  var g = new THREE.Group();
  var tex = texPalaAgujeros();
  var matCara = new THREE.MeshStandardMaterial({
    color: COLORES_PALA[indice % COLORES_PALA.length], roughness: 0.55, metalness: 0.05,
    map: tex || null
  });
  var matMarco = new THREE.MeshStandardMaterial({ color: COLOR_MARCO, roughness: 0.6, metalness: 0.06 });
  var matGrapa = new THREE.MeshStandardMaterial({ color: COLOR_GRAPA, roughness: 0.4, metalness: 0.2 });

  /* Empuñadura: 0,20 m centrada en la muñeca (de -0,10 a +0,10). */
  var mango = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.17, 8), matGrapa);
  g.add(mango);
  var tope = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.012, 0.025, 8), matMarco);
  tope.position.y = 0.092;
  g.add(tope);
  /* Cabeza: placa plana que sigue el eje de la empuñadura, 0,25 x 0,26 x 0,02,
     con el centro en 0,225 m (de 0,10 a 0,35). El cilindro sale con el eje en Y
     local, así que se gira 90° para que el GROSOR caiga en Z y la cara quede
     perpendicular al eje. */
  var cara = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.10, 0.018, 20), matCara);
  cara.rotation.x = Math.PI / 2;
  cara.scale.set(1.04, 1.04, 1);
  cara.position.y = 0.197;
  g.add(cara);
  var marco = new THREE.Mesh(new THREE.TorusGeometry(0.104, 0.008, 6, 22), matMarco);
  marco.scale.set(1.04, 1.04, 1);
  marco.position.y = 0.197;
  g.add(marco);
  g.userData.cara = cara;
  return g;
}

/* ---------- Gestos del pádel (aditivos sobre el clip) ---------- */

/** Gesto de golpe: torso que gira y brazo que barre. `lado` da el signo. */
function gestoGolpe(tipo, lado) {
  var s = lado === "derecha" ? 1 : -1;
  var dur = tipo === "saque" ? 0.6 : 0.36;
  var torso = tipo === "remate" ? 0.3 : (tipo === "saque" ? 0.34 : 0.24);
  /* Los brazos llevan un gesto SUAVE a propósito: la fuerza del golpe la pone la
     cinemática inversa sobre la pelota (mezcla 0,55), no la suma de rotaciones.
     Con los valores grandes de antes el gesto y la cinemática inversa tiraban
     cada una para su lado y la pala se quedaba a 20-50 cm de la pelota (medido).
     Medido con estos valores: 12 cm en un golpe llano, 26 cm en un remate. */
  return {
    dur: dur,
    peso: function (t) { return Math.sin(Math.PI * Math.min(1.02, (t / dur) * 1.02)); },
    /* Solo tronco y brazo izquierdo: el derecho lo manda el arco de golpe con
       la cinematica inversa. Arrastrar tambien su gesto hacia el otro lado (que
       es lo que se hacia antes) ponia la pala a 30-50 cm de la pelota: medido. */
    huesos: {
      spine2: [torso * s, 0, 0],
      leftarm: tipo === "remate" ? [-0.7, 0, 0.5] : [0, 0, 0.6]
    }
  };
}

/* Sostener la pelota para sacar: el brazo SIN pala (el izquierdo) se pone
   delante del cuerpo, a la altura de la cintura, con la mano abierta. Es la
   postura reglamentaria del saque de pádel y la que hace que la pelota se vea
   "dentro de la mano" en lugar de flotando junto al cuerpo (medido). */
var GESTO_SOSTENER = {
  dur: 0.30,
  peso: function () { return 1; },
  huesos: {
    leftarm: [-0.95, 0.35, 0.45],
    leftforearm: [-1.15, 0, 0.25]
  }
};

var GESTO_CELEBRA = {
  dur: 1.2,
  peso: function (t) { return Math.max(0, Math.sin(t * 6.2)) * Math.exp(-t * 1.3); },
  huesos: {
    leftarm: [-2.6, 0, 0.5],
    rightarm: [-2.4, 0, -0.5],
    head: [-0.25, 0, 0]
  }
};

var GESTO_DERROTA = {
  dur: 1.4,
  peso: function (t) { return Math.min(1, t / 0.5) * Math.exp(-t * 0.4); },
  huesos: {
    spine2: [0.22, 0, 0],
    neck: [0.3, 0, 0],
    leftarm: [0.5, 0, 0.3],
    rightarm: [0.5, 0, -0.3]
  }
};

/* ---------- ALEGRÍA y DERROTA de todo el cuerpo (v0.6.3) ----------
   Antes solo se movian los brazos: el personaje celebraba como un maniqui.
   Ahora TODO el cuerpo reacciona: salto, braceo, pecho fuera y cabeza arriba al
   ganar; hombros caidos, barbilla al pecho y manos a la cabeza al perder. */
var GESTO_ALEGRIA = {
  dur: 1.5,
  /* Sube y baja: pico al empezar, decae suave (como un jugador que celebra). */
  peso: function (t) { return Math.sin(t * 7.5) * Math.exp(-t * 1.1) + 0.25 * Math.exp(-t * 0.6); },
  huesos: {
    /* Tronco hacia atras, pecho fuera */
    spine: [-0.10, 0, 0],
    spine1: [-0.16, 0, 0],
    spine2: [-0.20, 0, 0],
    /* Brazos arriba: punos al cielo */
    leftarm: [-2.35, 0, 0.35],
    rightarm: [-2.35, 0, -0.35],
    leftforearm: [-0.35, 0, 0],
    rightforearm: [-0.35, 0, 0],
    /* Cabeza arriba */
    neck: [-0.30, 0, 0],
    head: [-0.25, 0, 0],
    /* Rodillas flexionadas: postura de salto */
    leftupleg: [-0.30, 0, 0.10],
    rightupleg: [-0.30, 0, -0.10],
    leftleg: [0.45, 0, 0],
    rightleg: [0.45, 0, 0]
  }
};

var GESTO_TRISTEZA = {
  dur: 1.8,
  peso: function (t) { return Math.min(1, t / 0.45) * Math.exp(-t * 0.28); },
  huesos: {
    /* Espalda encorvada, hombros caidos */
    spine: [0.20, 0, 0],
    spine1: [0.28, 0, 0],
    spine2: [0.34, 0, 0],
    neck: [0.34, 0, 0],
    head: [0.30, 0, 0],
    /* Manos a la cabeza: senyal de horror */
    leftarm: [-1.95, 0.55, 1.15],
    rightarm: [-1.95, -0.55, -1.15],
    leftforearm: [-2.35, -0.45, 0],
    rightforearm: [-2.35, 0.45, 0],
    /* Rodillas que se aflojan */
    leftupleg: [0.22, 0, 0.06],
    rightupleg: [0.22, 0, -0.06],
    leftleg: [0.30, 0, 0],
    rightleg: [0.30, 0, 0]
  }
};

/* ---------- El personaje ---------- */

function Humano(opciones) {
  var o = opciones || {};
  var p = o.plantilla;
  if (!p) throw new Error("Humano necesita una plantilla (cárgala con cargarPlantillas)");
  this.plantilla = p;
  this.nombre = o.nombre || "J";
  this.indice = o.indice || 0;
  this.equipo = o.equipo || 0;
  this.altura = o.altura || ALTURA_REF;
  this.controlado = !!o.controlado;

  /* --- Grupo raíz: posición y orientación las manda el juego --- */
  this.grupo = new THREE.Group();

  /* --- Modelo: copia propia del esqueleto (geometrías y texturas
         compartidas), escalado a la altura pedida y con los pies en y=0 --- */
  this.raiz = SkeletonUtils.clone(p.escena);
  this.eje = new THREE.Group();
  this.eje.rotation.y = p.giroBase;                 // mirar hacia +Z local
  this.eje.add(this.raiz);
  this.grupo.add(this.eje);
  this.eje.scale.setScalar(this.altura / p.alto);
  this.eje.position.set(0, -new THREE.Box3().setFromObject(this.raiz).min.y, 0);

  /* --- Huesos de la copia --- */
  this.huesos = {};
  var self = this;
  this.raiz.traverse(function (x) { if (x.isBone) self.huesos[nom(x.name)] = x; });

  /* --- Mallas del modelo, tal cual vienen del glTF ---
     Se recogen AQUÍ, antes de tocar geometría ni materiales: hacen falta para
     dividir la cabeza cuando el modelo no trae rasgos. */
  this.pielesBase = [];
  this.raiz.traverse(function (x) { if (x.isSkinnedMesh) self.pielesBase.push(x); });

  /* --- SILUETA MASCULINA: pecho plano y cadera estrecha (v0.6.2) --- */
  if (o.cabezaDonante) {
    this.pielesBase.forEach(function (malla) {
      if (malla.geometry && malla.geometry.attributes.position) {
        malla.geometry = masculinizarGeometria(malla.geometry, this.altura);
      }
    }, this);
  }

  /* Piezas que no deben verse en un campo de pádel:
     - `Wolf3D_Headwear`: el sombrero del donante de cara.
     - `Beta_Joints` de Xbot: la malla de ARTICULACIONES (esferas en hombros,
       codos y rodillas). Medido en el juego: con ella puesta el jugador parecía
       un robot ("Robocop"); sin ella el cuerpo es una superficie continua. El
       cuello se reconstruye aparte (ver el bloque de la cara trasplantada). */
  var nombresOcultos = ["Wolf3D_Headwear", "Wolf3D_Outfit_Hair", "Beta_Joints"];
  this.pielesBase.forEach(function (x) {
    if (nombresOcultos.indexOf(x.name) >= 0) x.visible = false;
  });

  var det = DETALLE_JUGADOR[this.indice % DETALLE_JUGADOR.length] || {};

  /* --- CARA: si el modelo no trae rasgos (Xbot), se le pone una --- */
  var altoCabezaHueso = 0;
  if (this.huesos.head && this.huesos.headtopend) {
    this.huesos.head.updateWorldMatrix(true, false);
    this.huesos.headtopend.updateWorldMatrix(true, false);
    altoCabezaHueso = this.huesos.head.getWorldPosition(new THREE.Vector3())
      .distanceTo(this.huesos.headtopend.getWorldPosition(new THREE.Vector3()));
  }
  /* --- CARA: la mujer recibe el BUSTO ESCANEADO real (CC BY 3.0) ---
     Es una cara de persona escaneada, con mapa de color, especular y detalle:
     medido en el juego, es el salto de realismo que se le pide al modelo. La
     cabeza modelada de la planta sobra (se quitan sus triangulos, pelo
     incluido) y se sustituye por el busto mas una melena construida. */
  if (o.cabezaEscaneada && this.huesos.head && altoCabezaHueso > 0.05) {
    var busto = prepararCabezaEscaneada(o.cabezaEscaneada, altoCabezaHueso);
    if (busto) {
      var pilaE = p.huesosPorIndice || [];
      this.pielesBase.forEach(function (malla) {
        var div = dividirCabeza(malla.geometry, pilaE);
        if (div) malla.geometry = div;
      });
      this.cabeza = new THREE.Group();
      this.cabezaEscaneada = true;
      /* Material PROPIO por jugadora (las dos no comparten material) y con un
         tinte suave del tono de PIELES: asi se distinguen sin desentonar con el
         cuerpo. El color MULTIPICA el mapa, asi que la cara escaneada se
         mantiene. */
      var matB = busto.material.clone();
      matB.color = new THREE.Color(0xffffff).lerp(
        new THREE.Color(PIELES[this.indice % PIELES.length] || PIELES[0]), 0.45);
      matB.side = THREE.DoubleSide;          /* el corte del cuello puede dejar borde */
      var mB = new THREE.Mesh(busto.geometria, matB);
      mB.name = "CabezaEscaneada";
      mB.castShadow = true;
      mB.receiveShadow = true;
      mB.frustumCulled = false;
      var escB = new THREE.Vector3();
      this.huesos.head.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), escB);
      mB.scale.setScalar(1 / (escB.x || 1));
      this.cabeza.add(mB);
      this.huesos.head.add(this.cabeza);
      this.pielesCabeza = [mB];
      /* Melena corta construida: el busto viene rapado. La caja se pasa con el
         ancho y la profundidad de la CABEZA medidos sobre el propio escaneo (no
         del busto entero, que incluye los hombros: medido, asi la melena salia
         al doble de su tamanyo). */
      var aC = busto.anchoCabeza || 0.19;
      var pC = busto.profCabeza || 0.22;
      var zC = busto.centroZ || 0;
      mB.add(crearPelo(Object.assign({}, det, { indice: this.indice }), {
        min: { x: -aC / 2, y: 0, z: zC - pC / 2 },
        max: { x: aC / 2, y: altoCabezaHueso, z: zC + pC / 2 }
      }));
    }
  }

  this.cabezaLisa = plantillaSinTexturas(p);
  if (this.cabezaLisa && this.huesos.head) {
    /* 1) Se intenta TRASPLANTAR la cara del donante (tiene textura de verdad). */
    var piezas = (o.cabezaDonante && p.cabezaDonante)
      ? prepararCabezaDonante(p.cabezaDonante, this.raiz, this.huesos.head) : null;
    if (piezas) {
      this.cabeza = new THREE.Group();
      /* TONO DE PIEL POR JUGADOR: la cara del donante es la misma para los dos
         hombres, así que se tiñe con el tono de PIELES de cada uno (el color del
         material MULTIPICA la textura: el dibujo de la cara se mantiene). Los
         materiales se clonan: las cuatro copias no comparten material. */
      var tonoPiel = new THREE.Color(PIELES[this.indice % PIELES.length] || PIELES[0]);
      piezas.forEach(function (pz) {
        /* Malla normal hija del hueso: la geometría ya está en el espacio local
           del hueso, así que el hueso la arrastra. Se contrarresta la escala
           del esqueleto (Mixamo mide los huesos en centímetros) para que las
           medidas en metros de la geometría salgan bien. */
        var m = new THREE.Mesh(pz.geometria, pz.material);
        if (/head|teeth/i.test(pz.nombre) && pz.material && pz.material.color) {
          var mat = pz.material.clone();
          mat.color = mat.color.clone().multiply(tonoPiel);
          m.material = mat;
        }
        m.name = pz.nombre;
        m.castShadow = true;
        m.receiveShadow = true;
        m.frustumCulled = false;
        this.cabeza.add(m);
        this.pielesCabeza = this.pielesCabeza || [];
        this.pielesCabeza.push(m);
      }, this);
      this.huesos.head.add(this.cabeza);
      this.cabezaDonante = true;
      /* El donante trae la cabeza rapada: se le pone pelo corto de deportista,
         con el tono de DETALLE_JUGADOR para que los cuatro se distingan. Cuelga
         de la propia malla de la cabeza, así que hereda su escala y su sitio. */
      var mallaCabeza = null;
      (this.pielesCabeza || []).forEach(function (m) {
        if (m.name === "Wolf3D_Head") mallaCabeza = m;
      });
      if (mallaCabeza) {
        var caja = new THREE.Box3().setFromBufferAttribute(mallaCabeza.geometry.attributes.position);
        mallaCabeza.add(crearPelo(Object.assign({}, det, { indice: this.indice }), caja));
      }
    } else {
      /* 2) Si no hay donante, se CONSTRUYE la cara por código. */
      this.cabeza = crearCabeza(Object.assign({}, det, { indice: this.indice }), altoCabezaHueso);
      this.huesos.head.add(this.cabeza);
    }
    /* El hueso vive en el espacio del ESQUELETO (Mixamo guarda los huesos en
       centímetros): su escala de mundo es 0,01 · la del jugador. La geometría de
       la cabeza está en METROS (se midió en mundo), así que se contrarresta la
       escala del hueso. Medido: sin esto la cabeza quedaba 100 veces pequeña
       (0,002 m) y no se veía nada. */
    if (this.cabezaDonante) {
      /* Las piezas del donante ya viven en el espacio local del hueso: NO se
         escala el grupo (la escala la trae la geometría, medida en metros de
         mundo... en realidad hay que compensar igualmente). */
      var escH = new THREE.Vector3();
      this.huesos.head.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), escH);
      this.cabeza.children.forEach(function (m) { m.scale.setScalar(1 / (escH.x || 1)); });
    } else {
      var escHueso = new THREE.Vector3();
      this.huesos.head.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), escHueso);
      this.cabeza.scale.setScalar(1 / (escHueso.x || 1));
    }
    /* La cabeza lisa del modelo sobra: se quitan sus triángulos para que no
       tape la construida (medido: la tapaba del todo). */
    var pila = p.huesosPorIndice || [];
    this.pielesBase.forEach(function (malla) {
      var dividida = dividirCabeza(malla.geometry, pila);
      if (dividida) malla.geometry = dividida;
    });
  }

  /* --- Animación: una acción por clip, se conmutan con fundido --- */
  this.mezclador = new THREE.AnimationMixer(this.raiz);
  this.acciones = {};
  Object.keys(p.clips).forEach(function (n) { self.acciones[n] = self.mezclador.clipAction(p.clips[n]); });
  this._accionLoco = "idle";
  if (this.acciones.idle) {
    this.acciones.idle.reset();
    this.acciones.idle.play();
    this.acciones.idle.setEffectiveWeight(1);
  }

  /* --- Materiales: los del glTF tal cual (PBR), solo ajustes baratos.
         Se marcan como ajustados para no tocar el mismo material 4 veces: las
         4 copias lo comparten. --- */
  /* ROPA POR EQUIPO (v0.6.0): el avatar deportivo trae la ropa en piezas
     separadas (camiseta, pantalón, zapatillas), así que se les puede poner el
     color del equipo. Se CLONAN esos materiales: el ajuste es por jugador y las
     4 copias compartían el material. La geometría y las texturas siguen
     compartidas, así que el coste de GPU no cambia. */
  var eq = EQUIPACION[this.equipo] || EQUIPACION[0];
  this.pieles = [];
  var sinTex = plantillaSinTexturas(p);
  var unSoloMaterial = p.pieles.length === 1;
  var detalle = Object.assign({}, det, { indice: this.indice });
  var alturaPropia = this.altura;
  this.raiz.traverse(function (x) {
    if (!x.isSkinnedMesh) return;
    if (sinTex) {
      /* Cuerpo desnudo: se le pone la ropa del equipo por vértices. La
         geometría es nueva (la plantilla se comparte con el compañero). */
      x.geometry.userData.paddelsHuesos = p.huesosPorIndice || [];
      x.geometry = vestirGeometria(x.geometry, eq, detalle, alturaPropia);
    } else if (unSoloMaterial) {
      /* Un solo mallazo con un solo material (Eva): la ropa se tiñe por la
         influencia de cada hueso, manteniendo la piel al natural. */
      x.geometry.userData.paddelsHuesos = p.huesosPorIndice || [];
      var teñida = teñirPorHuesos(x.geometry, eq, det);
      if (teñida) x.geometry = teñida;
    }
    self.pieles.push(x);
    x.castShadow = true;
    x.receiveShadow = true;
    x.frustumCulled = false;
    var mats = Array.isArray(x.material) ? x.material : [x.material];
    /* Zonas de ropa por UV (para teñir la TEXTURA, no solo multiplicarla). */
    var zonas = x.geometry.userData && x.geometry.userData.zonasRopa;
    var tieneColorV = !!x.geometry.attributes.color;
    var nuevos = mats.map(function (m) {
      if (!m) return m;
      var clave = String(m.name || "").toLowerCase().replace(/[^a-z0-9]/g, "");
      /* --- 1) ROPA: se tiñe la TEXTURA al color del equipo ---
         Multiplicar por un color (vertexColors) deja la ropa oscura: medido en el
         juego, la mujer salía con su armadura de "space pirate" en negro. Tiñendo
         la textura la ropa sale del color del equipo y se siguen viendo los
         pliegues, las costuras y los botones. */
      var colorRopa = null;
      if (clave.indexOf("outfittop") >= 0) colorRopa = new THREE.Color(eq.camiseta).lerp(new THREE.Color(det.banda || 0xffffff), 0.14);
      else if (clave.indexOf("outfitbottom") >= 0) colorRopa = new THREE.Color(eq.pantalon).lerp(new THREE.Color(eq.camiseta), 0.12);
      else if (clave.indexOf("outfitfootwear") >= 0) colorRopa = new THREE.Color(det.zapatillas || eq.zapatillas);
      /* El traje de la mujer va en la MISMA textura que la cara: no se puede
         teñir la textura entera, así que se tiñen solo los texels de la ropa. */
      var zonasTex = colorRopa ? null : (zonas || null);
      if ((colorRopa || zonasTex) && m.map) {
        var col = colorRopa || new THREE.Color(0xffffff);
        var claveTex = col.getHexString() + "|" + (x.name || "") + "|" + (colorRopa ? "todo" : "zonas");
        var texRopa = teñirTexturaRopa(m.map, zonasTex, claveTex);
        if (texRopa) {
          var copia = m.clone();
          copia.map = texRopa;
          copia.color = colorRopa ? col : new THREE.Color(0xffffff);
          copia.vertexColors = false;
          if (copia.envMapIntensity !== undefined) copia.envMapIntensity = 0.55;
          copia.metalness = 0.04;                 /* la tela no es metal */
          if (copia.roughness > 0.9) copia.roughness = 0.7;
          /* Con la textura teñida sobra el color por vértice. */
          if (x.geometry.attributes.color) x.geometry.deleteAttribute("color");
          return copia;
        }
      }
      /* --- 2) Sin textura que teñir: la ropa va por COLOR DE VÉRTICE ---
         Hace falta `vertexColors = true` o Three ignora el atributo (medido: el
         jugador entero salía en blanco). */
      if (tieneColorV || sinTex) {
        if (m.color) m.color.set(0xffffff);       /* base blanca: no apaga el tinte */
        m.vertexColors = true;
        if (m.metalness > 0.2) m.metalness = 0.04;
        if (m.roughness > 0.9) m.roughness = 0.72;
        return m;
      }
      /* --- 3) PIEL: tono del jugador (el color MULTIPICA la textura) --- */
      if (/wolf3d_(body|head)/i.test(x.name)) {
        var cPiel = m.clone();
        cPiel.color = (m.color ? m.color.clone() : new THREE.Color(1, 1, 1))
          .multiply(new THREE.Color(PIELES[self.indice % PIELES.length] || PIELES[0]));
        if (cPiel.envMapIntensity !== undefined) cPiel.envMapIntensity = 0.55;
        if (cPiel.metalness > 0.2) cPiel.metalness = 0.04;
        if (cPiel.roughness > 0.9) cPiel.roughness = 0.72;
        return cPiel;
      }
      /* --- 4) El resto (ojos, dientes, pelo, accesorios): tal cual --- */
      if (m.envMapIntensity !== undefined) m.envMapIntensity = 0.55;
      if (m.metalness > 0.2) m.metalness = 0.04;
      if (m.roughness > 0.9) m.roughness = 0.72;
      return m;
    });
    x.material = Array.isArray(x.material) ? nuevos : nuevos[0];
  });

  /* --- PELO: el avatar de ReadyPlayerMe lleva sombrero (oculto) y la cabeza
     queda rapada. Se le pone una melena corta de deportista, con el tono de
     DETALLE_JUGADOR, para que los cuatro jugadores se distingan. Cuelga de la
     propia malla de la cabeza: hereda su escala y su posición. --- */
  (function () {
    if (self.cabeza) return;                     /* ya lleva cara construida */
    var mallaCabeza = null;
    self.pieles.forEach(function (m) { if (m.name === "Wolf3D_Head") mallaCabeza = m; });
    if (!mallaCabeza || mallaCabeza.children.length) return;
    var caja = new THREE.Box3().setFromBufferAttribute(mallaCabeza.geometry.attributes.position);
    mallaCabeza.add(crearPelo(Object.assign({}, det, { indice: self.indice }), caja));
  })();

  /* --- Pala en la mano derecha, a escala constante --- */
  this.pala = crearPala(this.indice);
  this.mano = this.huesos.righthand;
  this.palaBaseQ = null;
  if (this.mano) {
    this.mano.add(this.pala);
    /* La escala de la pala se ajusta en el primer `actualizar`, no aquí: en el
       constructor las matrices del esqueleto clonado todavía no están al día y
       la medida salía 6 veces pequeña (comprobado: la pala acababa de 2,9 m).
       Se mide en MUNDO, ya con todo calculado, y se corrige dos veces seguidas
       para que la segunda confirme la primera. */
    this._palaAjustar = 2;
    /* Reposo: la cara de la pala mira hacia delante y un poco hacia abajo,
       como se agarra de verdad. Se calcula sobre los ejes REALES de la mano. */
    var codoHueso = this.huesos.rightforearm;
    if (codoHueso) {
      var codoW = codoHueso.getWorldPosition(new THREE.Vector3());
      var qMano = new THREE.Quaternion();
      this.mano.getWorldQuaternion(qMano);
      var ejeBrazoLocal = this.mano.worldToLocal(codoW.clone()).normalize(); // mano -> codo
      // Eje "arriba/abajo" de la mano: perpendicular al brazo, en el plano
      // vertical que contiene al brazo.
      var mundoAbajo = new THREE.Vector3(0, -1, 0);
      var qInv = qMano.clone().invert();
      var abajoLocal = mundoAbajo.clone().applyQuaternion(qInv);
      var lado = new THREE.Vector3().crossVectors(ejeBrazoLocal, abajoLocal);
      if (lado.lengthSq() < 1e-8) lado.set(1, 0, 0);
      lado.normalize();
      // La cara (+Y local de la pala) debe quedar hacia delante-abajo:
      // se toma el plano del brazo y se inclina 60° desde el eje del brazo.
      var dirCaraLocal = ejeBrazoLocal.clone().multiplyScalar(-0.6).add(abajoLocal.multiplyScalar(0.8));
      dirCaraLocal.add(lado.clone().multiplyScalar(0.25));
      dirCaraLocal.normalize();
      var qCara = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirCaraLocal);
      /* La CARA de la pala es el eje Z local (el disco se gira 90 grados en
         `crearPala`), no el Y: orientando solo el eje de la empuñadura la cara
         quedaba de ESPALDAS (medido en el juego: la queja). Se gira 180 grados
         sobre el propio eje de la pala para que la cara mire hacia delante. */
      var qGiro = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
      qCara.multiply(qGiro);
      this.pala.quaternion.copy(qCara);
      this.palaBaseQ = qCara.clone();
    }
  }

  /* --- Halo del jugador controlado (igual que el procedural) ---
     v0.6.2: dos anillos y más opaco. Medido en el juego: con un anillo fino y
     opacidad 0,5 no se veía qué jugador estaba activo (la queja). Ahora se lee
     a distancia. */
  var colorHalo = [0x9fd0ff, 0xa9f2d8][this.equipo] || 0xffffff;
  this.halo = new THREE.Group();
  var anillo = new THREE.Mesh(
    new THREE.RingGeometry(0.40, 0.55, 24),
    new THREE.MeshBasicMaterial({
      color: colorHalo, transparent: true, opacity: 0.75,
      depthWrite: false, side: THREE.DoubleSide
    })
  );
  var anillo2 = new THREE.Mesh(
    new THREE.RingGeometry(0.58, 0.62, 24),
    new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.35,
      depthWrite: false, side: THREE.DoubleSide
    })
  );
  anillo.rotation.x = anillo2.rotation.x = -Math.PI / 2;
  anillo.position.y = 0.03;
  anillo2.position.y = 0.03;
  this.halo.add(anillo);
  this.halo.add(anillo2);
  /* Marca FLOTANTE sobre la cabeza: el anillo del suelo se pierde con la cámara
     de juego (medido: no se distinguía). El cono se ve desde cualquier ángulo y
     además bobba, para que llame la atención sin distraer. */
  this.marca = new THREE.Mesh(
    new THREE.ConeGeometry(0.10, 0.24, 14),
    new THREE.MeshBasicMaterial({
      color: colorHalo, transparent: true, opacity: 0.92, depthWrite: false
    })
  );
  this.marca.position.y = 2.05;
  this.marca.rotation.x = Math.PI;              /* la punta mira hacia abajo */
  this.halo.add(this.marca);
  this._tMarca = 0;
  this.grupo.add(this.halo);
  this.halo.visible = this.controlado;

  /* --- Estado (mismo contrato que Personaje) --- */
  this._posAnt = null;
  this._vel = 0;
  this._velAnt = 0;
  this._dir = { x: 0, z: 0 };
  this._angulo = this.equipo === 0 ? Math.PI / 2 : -Math.PI / 2;
  this._accion = "espera";
  this._tAccion = 0;
  this._golpeTipo = "plano";
  this._ladoGolpe = null;
  this._swingAnt = 0;
  this._impacto = null;
  this._resIK = null;
  this._cuelloY = 0;
  this._cuelloX = 0;
  this._gesto = null;
  this._tGesto = 0;
  this._caderaBase = this.huesos.hips ? this.huesos.hips.position.clone() : null;
  this._paso = { izq: null, der: null };   /* anclaje de la planta (foot lock) */
  /* Altura de la suela (tobillo apoyado) escalada a ESTE jugador. */
  this.alturaSueloPie = p.alturaSueloPie === null || p.alturaSueloPie === undefined
    ? null : p.alturaSueloPie * (this.altura / (p.alto * 1)) * 1;
}

/* ---------- Locomoción ---------- */

Humano.prototype._loco = function (vel) {
  /* Umbrales con las medidas reales de los clips: el de andar mueve el pie lo
     que corresponde a ~1,6 m/s, así que por encima de 3 m/s se pasa a correr
     (su cadencia natural son ~2,6 m/s). El pádel real se juega entre esos dos. */
  var quiero = vel < 0.35 ? "idle" : (vel < 3.0 ? "walk" : "run");
  /* Velocidad del clip elegido, medida al cargar (cada clip con la suya). */
  var ref = (this.plantilla.velocidades && this.plantilla.velocidades[quiero] &&
             this.plantilla.velocidades[quiero].velClip) ||
            this.plantilla.velClip || VEL_CLIP_DEF;
  if (quiero === this._accionLoco) {
    /* La cadencia se ata a la velocidad REAL: timeScale = vel / velClip, con
       velClip = velocidad a la que el clip mueve los pies (medida al cargar).
       Así el pie del clip avanza lo que avanza el cuerpo: no patina. */
    var a = this.acciones[this._accionLoco];
    if (a && (quiero === "walk" || quiero === "run")) {
      a.timeScale = Math.max(0.3, Math.min(2.4, vel / ref));
    }
    return;
  }
  var antes = this.acciones[this._accionLoco];
  var ahora = this.acciones[quiero];
  if (!ahora) return;
  if (antes) { antes.fadeOut(0.22); }
  ahora.reset();
  ahora.play();
  ahora.setEffectiveWeight(1);
  if (quiero === "walk" || quiero === "run") {
    ahora.timeScale = Math.max(0.3, Math.min(2.4, vel / ref));
  }
  this._accionLoco = quiero;
};

/* ---------- Actualización por frame ---------- */

/* ---------- Clamp de planta (los pies no se hunden) ---------- */

/* Los clips de locomoción son "in place" y están hechos para la silueta del
   modelo original. La mujer tiene otras proporciones, así que con los clips
   adaptados el tobillo se le iba 15 cm por debajo del suelo al andar y 34 cm al
   correr (medido). En lugar de retorcer la animación, se corrige SOLO la
   vertical de cada pie con la misma IK de dos huesos: si el tobillo queda por
   debajo de la altura de la suela, la pierna lo sube. Es lo que hacen los
   motores de verdad ("foot lock") y no toca ni la zancada ni el braceo. */
Humano.prototype._plantarPies = function (mezcla, dt) {
  /* BLOQUEO DE PLANTA (v0.6.1).
     Mientras el pie está en el suelo se queda EXACTAMENTE donde aterrizó, y la
     pierna lo sostiene con la IK de dos huesos: la rodilla dobla en lugar de
     patinar. Cómo se sabe si está en el suelo: por la VELOCIDAD VERTICAL del
     pie, no por su altura. El clip de andar sube y baja el cuerpo 8 cm cada
     paso, así que el pie cruza continuamente cualquier umbral de altura y el
     anclaje se renovaba a cada frame (medido: el pie se separaba 52 cm del
     sitio donde aterrizó). Con la velocidad, el pie solo se considera en el
     aire cuando de verdad está levantando (>35 cm/s). */
  var trio = { izq: TRIO_PIERNA_IZQ, der: TRIO_PIERNA_DER };
  var suelo = this.alturaSueloPie;
  if (suelo === null || suelo === undefined) return;
  var l1 = this.plantilla.pierna.sup, l2 = this.plantilla.pierna.ant;
  if (!(l1 > 0.05) || !(l2 > 0.05)) return;
  var dtS = dt > 0 ? dt : 1 / 60;
  var falta = 0;
  var self = this;
  if (!this._vyPie) this._vyPie = { izq: 0, der: 0 };
  if (!this._yPie) this._yPie = { izq: suelo, der: suelo };

  ["izq", "der"].forEach(function (lado) {
    var pie = self.huesos[trio[lado][2]];
    if (!pie) return;
    var p = pie.getWorldPosition(new THREE.Vector3());
    /* Velocidad vertical (m/s), suavizada */
    var vy = Math.abs(p.y - self._yPie[lado]) / dtS;
    self._vyPie[lado] = self._vyPie[lado] * 0.6 + vy * 0.4;
    self._yPie[lado] = p.y;
    /* Despegue: por velocidad vertical O por altura. Los dos criterios juntos:
       la velocidad sola llegaba tarde (el pie ya se había movido 13 cm) y la
       altura sola se cruza con el bob del cuerpo.
       HISTÉRESIS (v0.6.4): una vez clavado, el pie solo se suelta si se levanta
       DE VERDAD. Medido con un umbral único: al empezar el apoyo el pie pasaba
       de 0,132 m y el ancla se ponía y se quitaba decenas de veces -> el pie
       patinaba 15 cm antes de quedar quieto (era el 25,8 % de deslizamiento).
       Con umbrales distintos, quieto = quieto. */
    var clavado = !!self._paso[lado];
    var umbralY = clavado ? 0.13 : 0.05;
    var umbralVy = clavado ? 0.90 : 0.35;
    var volando = self._vyPie[lado] > umbralVy || p.y > suelo + umbralY;

    if (volando) { self._paso[lado] = null; return; }
    /* En el suelo: se ancla al posarse y no se mueve */
    if (!self._paso[lado]) self._paso[lado] = { x: p.x, z: p.z };
    falta = Math.max(falta, suelo - p.y);
    var obj = new THREE.Vector3(self._paso[lado].x, Math.max(p.y, suelo), self._paso[lado].z);
    var adelante = new THREE.Vector3(0, 0, 1);
    self.grupo.getWorldQuaternion(_q2);
    adelante.applyQuaternion(_q2);
    ikDosHuesos(self.huesos, obj, l1, l2, mezcla, self.grupo, trio[lado], adelante);
  });

  /* Si con la pierna no basta, se sube el cuerpo entero lo que reste. */
  var quiero = falta > 0.002 ? Math.min(falta, 0.30) : 0;
  var kA = Math.min(1, mezcla * 1.2);
  this._alza = this._alza || 0;
  this._alza += (quiero - this._alza) * kA;
  if (this._alza < 0.002) this._alza = 0;
};


Humano.prototype.actualizar = function (dt, est) {
  var j = est.jugador;
  var dt2 = dt > 0 ? dt : 1 / 60;
  var pos = j ? { x: j.pos.x, z: j.pos.z } : (est.pos || { x: 0, z: 0 });

  /* --- Pala a escala real (se termina de ajustar en los primeros frames,
         cuando las matrices del esqueleto ya están al día) --- */
  if (this._palaAjustar > 0 && this.pala) {
    this.grupo.updateMatrixWorld(true);
    var mide = new THREE.Box3().setFromObject(this.pala);
    var largo = mide.max.y - mide.min.y;
    if (largo > 1e-5) this.pala.scale.multiplyScalar(0.45 / largo);
    this._palaAjustar--;
  }

  /* Marca del jugador activo: bobba suave sobre la cabeza. */
  if (this.marca && this.halo.visible) {
    this._tMarca += dt2;
    this.marca.position.y = 2.05 + Math.sin(this._tMarca * 4.2) * 0.045;
    this.marca.rotation.y = Math.sin(this._tMarca * 2.1) * 0.35;
  }

  /* --- Velocidad REAL (lo que da el motor, como el procedural) --- */
  var vel = 0, dir = { x: 0, z: 0 };
  if (this._posAnt) {
    var dx = pos.x - this._posAnt.x, dz = pos.z - this._posAnt.z;
    var dist = Math.sqrt(dx * dx + dz * dz);
    if (dt2 > 0) vel = Math.min(12, dist / dt2);
    if (dist > 1e-5) { dir.x = dx / dist; dir.z = dz / dist; }
  }
  this._posAnt = { x: pos.x, z: pos.z };
  this._vel = vel;
  this._dir = dir;
  this._velAnt = vel;

  /* --- Sostener la pelota: mientras se espera el saque y en la preparación ---
     El sacadorpone la mano SIN pala delante del cuerpo, a la altura de la
     cintura, con la pelota dentro (medido: así se ve de quién es el turno y la
     pelota deja de flotar junto al cuerpo). */
  var sosteniendo = !!(j && est.esSacador && est.estadoMotor === "saque" &&
    j.saqueFase !== "contacto" && j.saqueFase !== "caida" &&
    this._accion !== "golpe");
  if (sosteniendo && this._accion !== "sostener") {
    this._accion = "sostener"; this._tAccion = 0; this._gesto = GESTO_SOSTENER; this._tGesto = 0;
  } else if (!sosteniendo && this._accion === "sostener") {
    this._accion = "espera"; this._tAccion = 0; this._gesto = null; this._tGesto = 0;
  }

  /* --- Golpe: `swing` baja a 0 justo al conectar (misma detección) --- */
  var swing = j ? j.swing : 0;
  var empiezaSaque = !!(j && swing > 0 && j.tipoGolpe === "saque" && this._golpeTipo !== "saque");
  if ((swing > 0 && this._swingAnt <= 0 || empiezaSaque) && est.pelota) {
    this._accion = "golpe";
    this._tAccion = 0;
    this._golpeTipo = j.tipoGolpe || "plano";
    var dzj = est.pelota.pos.z - j.pos.z;
    this._ladoGolpe = Math.abs(dzj) < 0.35 ? null : (dzj > 0 ? "derecha" : "reves");
    this._impacto = { x: est.pelota.pos.x, y: est.pelota.pos.y, z: est.pelota.pos.z };
    this._gesto = gestoGolpe(this._golpeTipo, this._ladoGolpe || "derecha");
    /* Referencia del hombro para el estirón: se toma UNA vez, al empezar el
       gesto (ver el bloque de la cinemática inversa). */
    this._hombroRef = null;
    this._tGesto = 0;
  }
  this._swingAnt = swing;

  /* --- Animación base: clips de locomoción --- */
  this._loco(vel);
  this.mezclador.update(dt2);

  /* --- Gestos aditivos del pádel --- */
  if (this._gesto) {
    var g = this._gesto;
    var k = g.peso(this._tGesto);
    var self2 = this;
    Object.keys(g.huesos).forEach(function (n) {
      var h = self2.huesos[n];
      if (!h) return;
      var e = g.huesos[n];
      h.rotation.x += e[0] * k;
      h.rotation.y += e[1] * k;
      h.rotation.z += e[2] * k;
    });
    this._tGesto += dt2;
    if (this._tGesto > g.dur) {
      this._gesto = null;
      this._tGesto = 0;
      /* La celebracion y la derrota tambien acaban: si no, el personaje se
         quedaba con la accion puesta y el brazo en el aire. */
      if (this._accion === "celebra" || this._accion === "derrota") {
        this._accion = "espera";
        this._tAccion = 0;
      }
    }
  }

  /* --- Movimiento de raíz anulado: la posición la manda el motor --- */
  if (this._caderaBase && this.huesos.hips) {
    this.huesos.hips.position.x = this._caderaBase.x;
    this.huesos.hips.position.z = this._caderaBase.z;
  }

  /* --- PASO HACIA LA PELOTA AL SACAR (v0.6.3) ---
     Medido: el brazo se quedaba a 19 cm de la pelota en el contacto. El punto
     de contacto cae a 0,78 m del hombro y el brazo solo alcanza 0,57 m. Un
     jugador de verdad entra a por la pelota: el sacador da un paso de 0,25 m al
     contactar. Es solo visual (la posicion de la fisica no cambia), pero la
     cara de la pala aterriza en la pelota. */
  if (this._accion === "golpe" && this._golpeTipo === "saque" && j && j.saqueFase === "contacto") {
    this._pasoSaque = Math.min(0.26, (this._pasoSaque || 0) + dt2 * 3.0);
  } else if (this._pasoSaque) {
    this._pasoSaque = Math.max(0, this._pasoSaque - dt2 * 2.0);
  }

  /* --- Posición: la del motor mas el estiron del golpe (solo visual) ---
     El paso del sacador va en el eje de AVANCE del personaje (el grupo esta
     girado), no en el Z local: medido, asi no se acercaba a la pelota. */
  var ex = 0, ey = 0, ez = 0;
  var paso = this._pasoSaque || 0;
  if (paso > 0) {
    var qGrupoPaso = new THREE.Quaternion();
    this.grupo.getWorldQuaternion(qGrupoPaso);
    var fwdPaso = new THREE.Vector3(0, 0, 1).applyQuaternion(qGrupoPaso);
    ex += fwdPaso.x * paso;
    ez += fwdPaso.z * paso;
  }
  if (this._accion === "golpe" && this._estiron) {
    ex = this._estiron.x; ey = this._estiron.y; ez = this._estiron.z;
  } else if (this._estiron) {
    /* Vuelta suave al sitio: sin esto la pose se quedaba lanzada. */
    var kV = Math.min(1, dt2 * 9);
    this._estiron.x += (0 - this._estiron.x) * kV;
    this._estiron.y += (0 - this._estiron.y) * kV;
    this._estiron.z += (0 - this._estiron.z) * kV;
    if (Math.abs(this._estiron.x) < 0.002 && Math.abs(this._estiron.y) < 0.002 &&
        Math.abs(this._estiron.z) < 0.002) { this._estiron = null; }
    else { ex = this._estiron.x; ey = this._estiron.y; ez = this._estiron.z; }
  }
  this._orientar(dt2, est, vel, dir);
  var alza = this._alza || 0;
  /* OJO con el signo: `ey` ya viene con el signo puesto (negativo al agacharse,
     positivo al subir), así que se suma TAL CUAL. Con un menos delante (que es
     lo primero que se escribió) el cuerpo subía al agacharse y bajaba al
     rematar: medido, el hombro se quedaba a 1,12 m con la pelota a 2,10 m y no
     llegaba ni el brazo ni el estirón. */
  /* Bote de la celebracion / hundimiento de la derrota (v0.6.3) */
  var bote = this._bote || 0;
  this.grupo.position.set(pos.x + ex, ey + alza + bote, pos.z + ez);
  this.grupo.updateMatrixWorld(true);


  /* --- IK del brazo de la pala sobre el punto REAL del contacto --- */
  var res = null;
  if (this._accion === "golpe") {
    var obj = null;
    if (this._golpeTipo === "saque" && j) {
      if (j.saqueFase === "contacto") {
        var cs = j.saqueContacto || est.pelota.pos;
        obj = new THREE.Vector3(cs.x, cs.y, cs.z);
      }
    } else if (j && est.pelota && swing > 0) {
      obj = new THREE.Vector3(est.pelota.pos.x, est.pelota.pos.y, est.pelota.pos.z);
    }
    if (obj) {
      var L1 = this.plantilla.brazo.sup, L2 = this.plantilla.brazo.ant;
      /* Referencia fija del gesto: el hombro donde EMPIEZA el swing. Sin una
         referencia fija, el estiron se mide sobre un hombro que la animacion y
         el propio estiron mueven, y el lazo de realimentacion se come su propia
         correccion (medido: se quedaba en 0,15 de los 0,35 que hacian falta). */
      var hombroAhora = this.huesos.rightarm ?
        this.huesos.rightarm.getWorldPosition(new THREE.Vector3()) : null;
      if (!this._hombroRef && hombroAhora) this._hombroRef = hombroAhora.clone();
      var hombro = this._hombroRef || hombroAhora;

      /* ARCO DE GOLPE (v0.5.1): el objetivo del brazo no es la pelota todo el
         rato (con eso el brazo se quedaba congelado apuntando y el gesto no se
         leia, medido: 30 cm de desfase en el contacto). El brazo recorre un
         arco: recogida detras y arriba -> IMPACTO en la pelota -> seguimiento
         hacia delante. El tramo del impacto es el que sostiene el contacto. */
      /* Duración del arco. En un golpe normal manda `swDura` (0,28 s). En el
         SAQUE la secuencia entera dura 1,60 s (SAQUE_T_FIN) y el contacto real
         con la pelota cae sobre 1,2 s: con 0,28 s el arco terminaba en el aire
         y la pala se quedaba a 39 cm de la pelota (medido). Con el reloj del
         saque, el tramo del IMPACTO (0,35-0,7 del gesto) cubre justo el
         contacto: la pala llega a la pelota. */
      var durGesto = (this._golpeTipo === "saque") ? 1.60 : ((j && j.swDura) || 0.28);
      var pGes = Math.max(0, Math.min(1.3, this._tAccion / durGesto));
      var lateral = this._ladoGolpe === "reves" ? -1 : 1;
      var baseG = this.grupo.position;
      var qGrupo = new THREE.Quaternion();
      this.grupo.getWorldQuaternion(qGrupo);
      var alMundo = function (x, y, z) {
        return new THREE.Vector3(x, y, z).applyQuaternion(qGrupo).add(baseG);
      };
      var puntoRecogida = alMundo(lateral * 0.45, 1.45, -0.32);
      var puntoSeguimiento = alMundo(lateral * 0.6, 1.35, 0.7);
      var blanco;
      /* SAQUE en fase de CONTACTO: se apunta DIRECTAMENTE a la pelota. El arco
         es para los golpes normales; en el saque el contacto real lo marca el
         motor (después del bote) y el arco se quedaba corto: medido, la pala
         acababa a 39 cm de la pelota. */
      if (this._golpeTipo === "saque" && j && j.saqueFase === "contacto") {
        blanco = obj.clone();
      } else if (pGes < 0.35) {
        var t1 = Math.pow(pGes / 0.35, 1.5);
        blanco = puntoRecogida.clone().lerp(obj, t1);
      } else if (pGes <= 0.7) {
        blanco = obj.clone();                       // IMPACTO: la pelota
      } else {
        var t2 = Math.pow(Math.min(1, (pGes - 0.7) / 0.4), 1.4);
        blanco = obj.clone().lerp(puntoSeguimiento, t2);
      }

      /* La muneca se queda por DETRAS de la cara de la pala, medido sobre la
         linea hombro -> objetivo: asi la cara de la pala aterriza donde toca. */
      var ejeBlade = hombro ? blanco.clone().sub(hombro).normalize() : null;
      var mun = ejeBlade ? blanco.clone().sub(ejeBlade.clone().multiplyScalar(DIST_CARA_PALA))
                         : blanco.clone();
      var atrasGrupo = new THREE.Vector3(0, 0, -1);
      atrasGrupo.applyQuaternion(qGrupo);
      /* Mezcla alta mientras dura el gesto: el brazo obedece al arco y el gesto
         aditivo se limita al torso (antes el gesto y la cinematica inversa
         tiraban cada una para su lado y la pala se quedaba a 30 cm). */
      res = ikDosHuesos(this.huesos, mun, L1, L2, 1, this.grupo, TRIO_BRAZO_DER, atrasGrupo);
      /* Si el brazo NO llega (pelota baja o lejana), el cuerpo entero se acerca
         a ella: es lo que hacia el personaje procedural y lo que hace una
         persona. La fisica sigue usando `jugador.pos`: esto solo se ve. */
      if (hombro) {
        var haceFalta = hombro.distanceTo(mun) - (L1 + L2) * 0.99;
        if (haceFalta > 0) {
          this._estiron = this._estiron || { x: 0, y: 0, z: 0 };
          var dirFalta = mun.clone().sub(hombro);
          if (dirFalta.lengthSq() < 1e-8) dirFalta.set(0, 0, 1);
          dirFalta.normalize();
          var qx = dirFalta.x * haceFalta;
          var qy2 = dirFalta.y * haceFalta;
          var qz = dirFalta.z * haceFalta;
          /* Limites: se agacha hasta 35 cm (una sentadilla de saque) y sube
             hasta 40 cm (un salto pequenyo, como un remate). */
          qy2 = Math.max(-0.35, Math.min(0.40, qy2));
          var kEs = Math.min(1, dt2 * 22);
          this._estiron.x += (qx - this._estiron.x) * kEs;
          this._estiron.y += (qy2 - this._estiron.y) * kEs;
          this._estiron.z += (qz - this._estiron.z) * kEs;
        }
      }
      /* La cara de la pala mira a la pelota mientras dura el gesto. */
      if (this.pala && this.pala.userData.cara) {
        var cPala = this.pala.userData.cara;
        var posCara = cPala.getWorldPosition(new THREE.Vector3());
        var dirCara = obj.clone().sub(posCara);
        if (dirCara.lengthSq() < 1e-8) dirCara.set(0, 0, 1);
        apuntar(this.pala, cPala, dirCara.normalize(), Math.min(1, dt2 * 16));
      }
    }
  }
  this._resIK = res;

  /* --- Vuelta de la pala a su sitio cuando no se golpea --- */
  if (this.pala && this.palaBaseQ && !(this._accion === "golpe" && res)) {
    this.pala.quaternion.slerp(this.palaBaseQ, Math.min(1, dt2 * 6));
  }

  /* --- Cabeza: MIRA A LA PELOTA (como el procedural) --- */
  var cabeza = this.huesos.head, cuello = this.huesos.neck;
  if (est.pelota && (cabeza || cuello) && this._accion !== "celebra" && this._accion !== "derrota") {
    var tmp = new THREE.Vector3(est.pelota.pos.x, est.pelota.pos.y, est.pelota.pos.z);
    this.grupo.worldToLocal(tmp);
    var yaw = Math.atan2(tmp.x, Math.max(0.25, tmp.z));
    var pit = Math.atan2(tmp.y - (this.altura * 0.87), Math.max(0.4, Math.hypot(tmp.x, tmp.z)));
    yaw = Math.max(-0.6, Math.min(0.6, yaw));
    pit = Math.max(-0.4, Math.min(0.4, pit));
    var kC = Math.min(1, dt2 * 9);
    this._cuelloY += (yaw - this._cuelloY) * kC;
    this._cuelloX += (pit - this._cuelloX) * kC;
  } else {
    var kC2 = Math.min(1, dt2 * 6);
    this._cuelloY *= (1 - kC2);
    this._cuelloX *= (1 - kC2);
  }
  if (cuello) { cuello.rotation.y += this._cuelloY * 0.4; cuello.rotation.x += this._cuelloX * 0.6; }
  if (cabeza) { cabeza.rotation.y += this._cuelloY * 0.6; cabeza.rotation.x += this._cuelloX * 0.4; }

  /* --- BLOQUEO DE PLANTA, AL FINAL DEL FRAME ---
     Tiene que ir DESPUÉS de haber colocado el cuerpo: mientras andamos, la
     cadera avanza varios centímetros por frame y, si el pie se clava antes, la
     pierna se estira y el pie se va con el cuerpo (medido: el pie se separaba
     70 cm del sitio donde aterrizó). Colocado ya el cuerpo, el pie se clava al
     suelo de verdad y la rodilla dobla en lugar de patinar. */
  if (this._accionLoco !== "idle" && this._vel >= 0.3) this._plantarPies(1, dt2);
  this.grupo.updateMatrixWorld(true);

  /* --- Estados de punto (mismo contrato que el procedural) --- */
  if (est.celebrando && this._accion !== "celebra") {
    this._accion = "celebra"; this._tAccion = 0; this._gesto = GESTO_ALEGRIA; this._tGesto = 0;
  } else if (est.derrotado && this._accion !== "derrota") {
    this._accion = "derrota"; this._tAccion = 0; this._gesto = GESTO_TRISTEZA; this._tGesto = 0;
  }
  /* Durante la celebracion o la derrota, el cuerpo ENTERO se mueve con el gesto:
     un pequeño bote (saltito) al ganar y un encogimiento al perder.
     OJO: `_gesto` se pone a null cuando termina el gesto, pero `_accion` seguia
     en "celebra": al leer `_gesto.peso()` el bucle se caia y el personaje se
     quedaba congelado (era la queja de "los saques pierden frames"). */
  if ((this._accion === "celebra" || this._accion === "derrota") && this._gesto) {
    var kg = this._gesto.peso(this._tGesto);
    this._bote = (this._bote || 0) * 0.85 + kg * (this._accion === "celebra" ? 0.055 : -0.03) * 0.15;
  } else if (this._bote) {
    this._bote *= 0.8;
    if (Math.abs(this._bote) < 0.001) this._bote = 0;
  }
  if (this._accion === "golpe" && swing <= 0 && (!j || this._tAccion > (j.swDura || 0.28))) {
    this._accion = "espera";
    this._tAccion = 0;
    this._impacto = null;
  }
  this._tAccion += dt2;
};

Humano.prototype._orientar = function (dt, est, vel, dir) {
  var obj = this._angulo;
  var j = est.jugador;
  if (this._accion === "golpe" && this._impacto && j) {
    obj = Math.atan2(this._impacto.x - j.pos.x, this._impacto.z - j.pos.z);
  } else if (vel > 0.6 && (Math.abs(dir.x) > 0.35 || Math.abs(dir.z) > 0.35)) {
    obj = Math.atan2(dir.x, dir.z);
  } else if (est.pelota && j) {
    var dx2 = est.pelota.pos.x - j.pos.x, dz2 = est.pelota.pos.z - j.pos.z;
    if (Math.hypot(dx2, dz2) > 0.2) obj = Math.atan2(dx2, dz2);
  }
  var dif = obj - this._angulo;
  while (dif > Math.PI) dif -= Math.PI * 2;
  while (dif < -Math.PI) dif += Math.PI * 2;
  this._angulo += dif * Math.min(1, dt * 7);
  this.grupo.rotation.y = this._angulo;
};

Humano.prototype.setControlado = function (v) {
  this.controlado = !!v;
  this.halo.visible = !!v;
};

/** Estado legible (pruebas y depuración): mismo contrato que Personaje. */
Humano.prototype.info = function () {
  var piezas = 0, articulaciones = 0;
  this.grupo.traverse(function (o) {
    if (o.isMesh) piezas++;
    if (o.isBone) articulaciones++;
  });
  return {
    nombre: this.nombre,
    equipo: this.equipo,
    altura: this.altura,
    accion: this._accion,
    velocidad: this._vel,
    golpe: this._golpeTipo,
    lado: this._ladoGolpe,
    piezas: piezas,
    articulaciones: articulaciones,
    alcanza: this._resIK ? this._resIK.alcanza : null,
    loco: this._accionLoco,
    mallas: this.pieles.length,
    triangulos: this.plantilla.tris,
    pala: this.pala ? 1 : 0
  };
};

/** Punto de la CARA de la pala en mundo (lo que de verdad golpea la pelota:
   la muñeca está 0,225 m por detrás). Para pruebas y depuración. */
Humano.prototype.puntoPala = function () {
  this.grupo.updateMatrixWorld(true);
  var p = new THREE.Vector3();
  var cara = this.pala && this.pala.userData.cara;
  if (cara) cara.getWorldPosition(p);
  else if (this.pala) this.pala.getWorldPosition(p);
  return p;
};

/** Posición de un pie (para medir el deslizamiento, como el procedural). */
Humano.prototype.puntoPie = function (lado) {
  this.grupo.updateMatrixWorld(true);
  var h = lado === "izq" ? this.huesos.leftfoot : this.huesos.rightfoot;
  return h ? h.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3();
};

export {
  Humano, cargarPlantilla, cargarPlantillas, medir, medirLocomocion,
  apuntar, ikDosHuesos, retargetClip
};
