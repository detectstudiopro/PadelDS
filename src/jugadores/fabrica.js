/* PadelDS — fábrica de personajes: modelos reales con vuelta atrás.
 *
 * Desde v0.5.0 los jugadores se dibujan con malla y animaciones reales (glTF,
 * ver `Humano.js` y RECURSOS_ASSETS.md). El esqueleto procedural de siempre
 * (`Personaje.js`) se mantiene INTACTO y se usa si los modelos no están: así un
 * fallo de carga o un equipo sin los ficheros nunca deja el juego sin gráficos.
 *
 * La elección se hace una vez por partido (`usarModelos`) y se puede forzar a
 * mano con el parámetro `forzar`: "humano", "procedural" o null (auto).
 */
"use strict";

import { Humano, cargarPlantillas } from "./Humano.js";
import * as THREE from "../../vendor/three.module.js";
import { GLTFLoader } from "../../vendor/GLTFLoader.js";
import { Personaje } from "./Personaje.js";

/** Rutas de los modelos (servidas por el servidor local desde /assets).
 *
 *  `FEMENINO` — Eva J. Gonzales, de Mixamo. 27.197 triángulos, con piel, pelo y
 *  cara de verdad, y SUS PROPIAS animaciones (Idle/Walk/Run/Dance, convertidas
 *  de FBX a GLB). Es el modelo de mayor calidad visual accesible sin cuenta.
 *
 *  `MASCULINO` — avatar de ReadyPlayerMe: 15.817 triángulos con ojos, dientes,
 *  barba y piel texturizada, y la ropa en MALLAS SEPARADAS (camiseta, pantalón,
 *  zapatillas), lo que permite teñirla con el color del equipo sin tocar la piel.
 *  No trae animaciones, así que las toma del modelo de `animaciones` y se le
 *  adaptan a su esqueleto (retarget).
 *
 *  `animaciones` — el modelo del que salen los clips de locomoción (Soldier).
 */
/* Rutas de los modelos (servidas por el servidor local desde /assets).
 *
 *  `FEMENINO` — Eva J. Gonzales, de Mixamo. 27.197 triángulos, con piel, pelo y
 *  cara de verdad, y SUS PROPIAS animaciones (Idle/Walk/Run/Dance).
 *
 *  `MASCULINO` — Xbot, de Mixamo. 49.112 triángulos de cuerpo atlético y
 *  esqueleto Mixamo estándar con SUS PROPIAS animaciones: se aplican SIN
 *  retarget (identidad comprobada: 0,00 cm de desviación), así que anda, corre y
 *  saca con la postura correcta. No tiene cara, así que se le trasplanta la del
 *  `donanteCabeza`.
 *
 *  `animaciones` — de donde salen los clips para quien no traiga los suyos.
 *  `donanteCabeza` — avatar de ReadyPlayerMe: de aquí sale la CARA para Xbot.
 *     (Su cuerpo necesita retarget y se retuerce: medido, torso y rodillas
 *     quedaban en posturas imposibles. Solo se usa como donante de cara.) */
var RUTAS = {
  femenino: "assets/modelos/Eva.glb",
  masculino: "assets/modelos/Xbot.glb",
  animaciones: "assets/modelos/Soldier.glb",
  donanteCabeza: "assets/modelos/Deportista.glb",
  /* Busto ESCANEADO de cabeza humana (Lee Perry-Smith, CC BY 3.0): es la cara
     de las dos jugadoras. Sin esqueleto: se trasplanta al hueso Head. */
  cabezaReal: "assets/modelos/cabeza_real/LeePerrySmith.glb"
};

/* Mapas del busto escaneado, al lado del GLB. */
var RUTAS_CABEZA_REAL = {
  color: "assets/modelos/cabeza_real/Map-COL.jpg",
  normal: "assets/modelos/cabeza_real/Infinite-Level_02_Tangent_SmoothUV.jpg",
  especular: "assets/modelos/cabeza_real/Map-SPEC.jpg"
};

var _cache = null;          // plantillas cargadas (una sola vez por página)
var _cargando = null;

/** Carga las dos plantillas. Si algo falla, devuelve null (y se usa el
 *  procedural). Se cachea: los cuatro jugadores comparten mallas y texturas. */
/** Carga el busto ESCANEADO con sus mapas (color, especular y detalle). Solo en
 *  el navegador: en Node no hay imagenes que cargar y se devuelve null (las
 *  pruebas usan la cara modelada de siempre). */
function cargarCabezaReal() {
  if (typeof document === "undefined" || !document.createElement) {
    return Promise.resolve(null);
  }
  return new Promise(function (ok) {
    new GLTFLoader().load(RUTAS.cabezaReal, function (g) {
      var esc = g.scene || g.scenes[0];
      var tex = new THREE.TextureLoader();
      var mat = null;
      esc.traverse(function (o) { if (o.isMesh && !mat) mat = o.material; });
      if (mat) {
        var col = tex.load(RUTAS_CABEZA_REAL.color);
        var nor = tex.load(RUTAS_CABEZA_REAL.normal);
        var spec = tex.load(RUTAS_CABEZA_REAL.especular);
        if (THREE.SRGBColorSpace && col.colorSpace !== undefined) col.colorSpace = THREE.SRGBColorSpace;
        [col, nor, spec].forEach(function (t) { t.wrapS = t.wrapT = THREE.RepeatWrapping; });
        mat.map = col;
        mat.normalMap = nor;
        mat.roughnessMap = spec;
        mat.roughness = 0.85;
        mat.metalness = 0;
        mat.normalScale = new THREE.Vector2(1.1, 1.1);
        /* El color base del glTF es grisaceo: MULTIPICA el mapa de color y la
           cara salia gris (medido). Tiene que ser blanco para que se vea el
           escaneo tal cual. */
        if (mat.color) mat.color.set(0xffffff);
        mat.name = "PielEscaneada";
      }
      ok(esc);
    }, undefined, function () { ok(null); });
  });
}

function precargarModelos() {
  if (_cache) return Promise.resolve(_cache);
  if (_cargando) return _cargando;
  _cargando = cargarPlantillas(RUTAS, { cabezaDonante: true }).then(function (plant) {
    /* El busto escaneado es la cara de las mujeres: se carga aparte y se pasa
       a la fabrica dentro de las plantillas. */
    return cargarCabezaReal().then(function (esc) {
      if (plant) plant.cabezaReal = esc;
      return plant;
    });
  }).then(function (plant) {
    /* Xbot no tiene cara: se le trasplanta la del donante (avatar de
       ReadyPlayerMe). Los dos comparten el esqueleto Mixamo, así que la cara
       cuelga del hueso Head y la animación la mueve igual. */
    if (plant && plant.masculino && plant.donanteCabeza) {
      plant.masculino.cabezaDonante = plant.donanteCabeza.escena;
    }
    _cache = plant;
    return plant;
  }).catch(function (e) {
    console.warn("PadelDS: no se pudieron cargar los modelos 3D (" +
      (e && e.message || e) + "); se usa el personaje procedural.");
    _cargando = null;
    return null;
  });
  return _cargando;
}

/** ¿Están las plantillas listas? (para mostrar el aviso de carga) */
function modelosListos() {
  return !!_cache;
}

function crearPersonaje(opciones, plantillas, forzar) {
  var o = opciones || {};
  var quiereHumano = forzar === "humano" ? true :
    forzar === "procedural" ? false : true;
  if (quiereHumano && plantillas && plantillas.masculino && plantillas.femenino) {
    /* Pares = hombre (Xbot, sin cara: se le trasplanta la del donante).
       Impares = mujer (Eva, que trae la suya). */
    var masc = o.indice % 2 === 0;
    var pl = masc ? plantillas.masculino : plantillas.femenino;
    return {
      tipo: "humano",
      personaje: new Humano({
        plantilla: pl,
        /* CARA: el busto ESCANEADO real (CC BY 3.0) sustituye a la cara modelada
           en los cuatro. Resuelto el defecto que lo dejó desactivado: la textura
           no se pintaba porque el shader necesita `colorSpace = SRGBColorSpace`
           en el mapa de color y porque se giraba el busto 180 grados (la cara ya
           mira hacia +Z; medido renderizandolo desde los seis ejes). */
        cabezaDonante: false,
        cabezaEscaneada: plantillas.cabezaReal || null,
        indice: o.indice,
        equipo: o.equipo,
        nombre: o.nombre,
        altura: o.altura,
        calidad: o.calidad,
        controlado: o.controlado
      })
    };
  }
  return {
    tipo: "procedural",
    personaje: new Personaje({
      indice: o.indice,
      equipo: o.equipo,
      nombre: o.nombre,
      altura: o.altura,
      calidad: o.calidad,
      controlado: o.controlado
    })
  };
}

export { crearPersonaje, precargarModelos, modelosListos, RUTAS };
