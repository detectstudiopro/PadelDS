/* PadelDS — personaje humano jugable (Fase 3).
 *
 * Sustituye las capsulas provisionales por un jugador de padel completo:
 * cabeza, cuello, torso, pelvis, brazos, antebrazos, manos, piernas y pies,
 * con ropa deportiva y una pala de padel sujeta en la mano.
 *
 * Como se monta (todo local, sin descargas):
 *   - Las piezas son primitivas de Three.js, pero NO son el resultado final:
 *     se combinan en un esqueleto con articulaciones reales (hombros, codos,
 *     muñecas, caderas, rodillas, tobillos) y proporciones humanas, así que
 *     el conjunto se lee como una persona, no como un palo.
 *   - Nada de recursos externos: la textura de la pala se pinta con canvas en
 *     tiempo de ejecucion, así que no hay que descargar nada ni hay problemas
 *     de licencia.
 *
 * Animacion:
 *   - La locomocion (caminar, correr, desplazamiento lateral, frenada) sale de
 *     la velocidad REAL del jugador, medida por el personaje a partir de la
 *     posicion que le da el motor. Nada de velocidades inventadas.
 *   - El golpe usa cinematica inversa de dos huesos (hombro -> codo -> muñeca)
 *     para llevar la pala al punto EXACTO en el que estaba la pelota cuando
 *     conecto el golpe, que es el momento que marca `Jugador.swing`.
 *   - Cada uno de los ocho golpes tiene su pose caracteristica (derecha,
 *     reves, volea, remate, globo, bandeja, vibora, dejada, defensivo).
 *
 * Rendimiento:
 *   - Materiales compartidos por jugador y geometrias cacheadas entre los
 *     cuatro personajes (menos memoria y menos buffers).
 *   - En calidad baja se ocultan las piezas de detalle (ojos, orejas, nariz,
 *     muñequeras) para bajar el numero de dibujos.
 */
"use strict";

import * as THREE from "../../vendor/three.module.js";

/* ---------- Proporciones humanas (metros) ---------- */
/* Vector auxiliar reutilizado (la cabeza que mira a la pelota lo usa
   en cada frame: no se crea uno nuevo por jugador ni por frame). */
var _tmp = new THREE.Vector3();

/* Altura del TOBILLO sobre la suela (m): referencia de la IK de piernas. */
var ALTURA_TOBILLO = 0.08;

/** Metros que avanza el cuerpo por PASO (y que recorre el pie): la cadencia
 *  del ciclo y el pie tienen que usar EL MISMO número. Si no, el cuerpo avanza
 *  más de lo que llega el pie y este se queda atrás patinando (medido: 90 %). */
function zancadaPaso(vel) {
  var correr = Math.min(1, vel / 5.0);
  /* Tope de 0,48 m: es lo que permite el alcance de la pierna (la cadera está a
     0,86 m y la pierna mide 0,87 m). */
  return Math.min(0.55 + 0.45 * correr, 0.48);
}

/* Proporciones humanas (v0.4.2): pierna (muslo + espinilla) = 0,87 m, la
   mitad de la altura, y cadera a 0,90 m. El TOBILLO va a 0,08 m del suelo (el
   grueso de la suela): la cinemática inversa de piernas apunta ahí, porque el
   pie se apoya por la planta, no por el tobillo. Con la cadera a 0,84 y la
   pierna de 0,95 el personaje tenía que flexionar 60° para llegar al suelo y
   el pie se le quedaba 40 cm por detrás (medido). */
var P = {
  alturaTotal: 1.78,
  pelvisY: 0.88,
  torsoOff: 0.06,
  hombroY: 0.42,
  hombroX: 0.205,
  cuelloY: 0.52,
  cabezaY: 0.21,
  cabezaR: 0.115,
  brazoSup: 0.295,
  antebrazo: 0.275,
  mano: 0.10,
  caderaX: 0.105,
  caderaY: -0.02,
  muslo: 0.44,
  espinilla: 0.43,
  palaLargo: 0.45,
  palaAncho: 0.26
};

/* Tonos de piel y de pelo para que los cuatro jugadores se distingan. */
var PIELES = [0xf2c9a0, 0xd9a06b, 0xb5793f, 0x7a4a24];
var PELOS = [0x2b2118, 0x5a3a1e, 0x1c1c1c, 0x8a6a3a];

/* Equipacion por equipo: camiseta, pantalon corto, zapatillas y detalle. */
var EQUIPACION = [
  { camiseta: 0x2f6fd0, pantalon: 0x1b2a44, zapatillas: 0xf2f2f2, detalle: 0x9fd0ff },
  { camiseta: 0x1fa383, pantalon: 0x14322a, zapatillas: 0x1a1a1a, detalle: 0xa9f2d8 }
];

/* Detalle propio de cada jugador: banda de la camiseta y color de zapatillas.
   Con la piel, el pelo y la pala, los cuatro se distinguen de verdad sin
   romper la identidad de equipo. */
var DETALLE_JUGADOR = [
  { banda: 0xf6c85f, zapatillas: 0xf2f5f8 },
  { banda: 0xd96a7b, zapatillas: 0xdfe3e8 },
  { banda: 0x5ecfa5, zapatillas: 0xb9bfc7 },
  { banda: 0x7bb7e8, zapatillas: 0x9aa3ad }
];

/* Color de la CARA de la pala por jugador: los cuatro se distinguen tambien por
   la pala, como en un partido real (y no todas amarillas). La textura de los
   agujeros es neutra y la tinta el color del material. */
var COLORES_PALA = [0xf2c14e, 0x7fb3e8, 0x39404b, 0xe08a5c];
/* Color del canto (marco pintado) y del tope de la empuñadura, por equipo. */
var COLOR_MARCO = 0x14181f;
var COLOR_GRAPA = 0xd8dee9;

/* Cache de geometrias: se comparten entre los 4 jugadores. */
var _cacheGeo = {};
function geo(clave, crear) {
  if (!_cacheGeo[clave]) _cacheGeo[clave] = crear();
  return _cacheGeo[clave];
}

/** Vacia el cache (al cambiar de calidad hay que reconstruir). */
function limpiarCacheGeometrias() { _cacheGeo = {}; }

function Personaje(opciones) {
  var o = opciones || {};
  this.grupo = new THREE.Group();
  this.nombre = o.nombre || "J";
  this.indice = o.indice || 0;
  this.equipo = o.equipo || 0;
  this.altura = o.altura || 1.78;
  this.piel = o.piel === undefined ? this.indice : o.piel;
  this.pelo = o.pelo === undefined ? this.indice : o.pelo;
  /* OJO: `o.calidad || 2` convierte el nivel 0 (bajo) en 2: se compara con
     null/undefined para que el detalle mínimo se pueda pedir de verdad. */
  this.calidad = (o.calidad === undefined || o.calidad === null) ? 2 : o.calidad;
  this.controlado = !!o.controlado;

  this._crearMateriales();
  this._crearCuerpo();

  /* Estado de animacion */
  this._fase = 0;
  this._vel = 0;
  this._velAnt = 0;
  this._frenada = 0;
  this._bob = 0;
  this._dir = { x: 0, z: 0 };
  this._angulo = o.equipo === 0 ? Math.PI / 2 : -Math.PI / 2;
  this._posAnt = null;
  this._accion = "espera";
  this._tAccion = 0;
  this._impacto = null;
  this._golpeTipo = "plano";
  this._swingAnt = 0;
  this._ladoGolpe = null;
  this._ik = null;
  this._tContactoSaque = null;   // instante (s) del contacto: suelta la IK
  this._postura = this._poseEspera();
}

/* ---------- Construccion ---------- */

Personaje.prototype._crearMateriales = function () {
  var eq = EQUIPACION[this.equipo] || EQUIPACION[0];
  this.mat = {
    piel: new THREE.MeshLambertMaterial({ color: PIELES[this.piel % PIELES.length] }),
    pelo: new THREE.MeshLambertMaterial({ color: PELOS[this.pelo % PELOS.length] }),
    camiseta: new THREE.MeshLambertMaterial({ color: eq.camiseta }),
    pantalon: new THREE.MeshLambertMaterial({ color: eq.pantalon }),
    /* Zapatillas con brillo suave: materiales deportivos, no plástico mate. */
    zapatillas: new THREE.MeshPhongMaterial({
      color: (DETALLE_JUGADOR[this.indice % DETALLE_JUGADOR.length] || {}).zapatillas || eq.zapatillas,
      shininess: 45, specular: 0x3a4048
    }),
    detalle: new THREE.MeshLambertMaterial({ color: eq.detalle }),
    banda: new THREE.MeshLambertMaterial({
      color: (DETALLE_JUGADOR[this.indice % DETALLE_JUGADOR.length] || {}).banda || eq.detalle
    }),
    suela: new THREE.MeshLambertMaterial({ color: 0x20242b }),
    calcetin: new THREE.MeshLambertMaterial({ color: eq.detalle }),
    ojo: new THREE.MeshLambertMaterial({ color: 0x14181f }),
    /* EQUIPAMIENTO con brillo especular (v0.4.1): la pala es un objeto pulido
       o de goma, y un terminado especular suave es lo que hace que se lea como
       material deportivo y no como más plástico mate. Cuerpo y ropa siguen en
       Lambert (mate, como la tela): donde está el brillo es donde está el
       equipamiento. */
    palaMarco: new THREE.MeshPhongMaterial({ color: COLOR_MARCO, shininess: 30, specular: 0x2a2f38 }),
    palaCanto: new THREE.MeshPhongMaterial({ color: COLOR_GRAPA, shininess: 60, specular: 0x555b66 }),
    palaCara: new THREE.MeshPhongMaterial({
      color: COLORES_PALA[this.indice % COLORES_PALA.length], map: this._texPala(),
      shininess: 18, specular: 0x22262c
    }),
    mango: new THREE.MeshPhongMaterial({ color: 0x14181f, shininess: 12, specular: 0x1b1f24 }),
    tope: new THREE.MeshPhongMaterial({ color: eq.detalle, shininess: 40, specular: 0x333944 })
  };
};

/** Mapa de agujeros de la cara de la pala: posiciones (u,v,r) en espacio de
 *  textura [0..1]², dentro del circulo inscrito (radio 0,5), en filas
 *  desplazadas (panal), como las palas de verdad.
 *
 *  Es una funcion PURA (sin canvas ni Three) para que las pruebas puedan
 *  comprobar el patron sin navegador: cuantos agujeros, que no se solapen y
 *  que quepan todos dentro de la cara. */
function agujerosPala() {
  var agujeros = [], fila = 0, radio = 0.5, paso = 0.125, rAg = 0.040;
  for (var v = 0.10; v <= 0.90; v += paso * 0.88) {
    var desplaza = (fila % 2) ? paso / 2 : 0;
    for (var u = 0.10 + desplaza; u <= 0.90; u += paso) {
      var x = u - 0.5, y = v - 0.5;
      if (Math.sqrt(x * x + y * y) > radio - rAg - 0.004) continue;   // dentro del disco
      agujeros.push({ u: u, v: v, r: rAg });
    }
    fila++;
  }
  return agujeros;
}

/** Cara de la pala dibujada con canvas. La base es NEUTRA (blanca) y el color
 *  se lo da el material de cada jugador (`COLORES_PALA`), así los cuatro se
 *  distinguen tambien por la pala. En Node no hay canvas: devuelve null y la
 *  pala se queda con color liso, que es suficiente para las pruebas de
 *  geometria (el patron se comprueba con `agujerosPala()`). */
Personaje.prototype._texPala = function () {
  if (typeof document === "undefined" || !document.createElement) return null;
  return geo("palaCaraTex", function () {
    var N = 128;
    var c = document.createElement("canvas");
    c.width = N; c.height = N;
    var g = c.getContext("2d");
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, N, N);
    /* Grano muy tenue: quita el aspecto de plastico liso. */
    for (var i = 0; i < 2200; i++) {
      g.fillStyle = "rgba(0,0,0," + (Math.random() * 0.05).toFixed(3) + ")";
      g.fillRect(Math.random() * N, Math.random() * N, 1, 1);
    }
    /* Agujeros oscuros y con contorno suave: se leen a distancia. */
    agujerosPala().forEach(function (a) {
      g.fillStyle = "rgba(8,12,18,0.92)";
      g.beginPath(); g.arc(a.u * N, (1 - a.v) * N, a.r * N, 0, Math.PI * 2); g.fill();
    });
    return new THREE.CanvasTexture(c);
  });
};

Personaje.prototype._crearCuerpo = function () {
  var g = this.grupo;
  var q = this.calidad;
  var mat = this.mat;

  g.scale.setScalar(this.altura / P.alturaTotal);

  /* --- Pelvis: punto de giro de todo el cuerpo --- */
  this.pelvis = new THREE.Group();
  this.pelvis.position.y = P.pelvisY;
  g.add(this.pelvis);

  var caderaMesh = new THREE.Mesh(
    geo("cadera" + q, function () { return new THREE.BoxGeometry(0.34, 0.19, 0.215); }),
    mat.pantalon);
  caderaMesh.position.y = 0.02;
  caderaMesh.castShadow = true;
  this.pelvis.add(caderaMesh);

  /* --- Torso --- */
  this.torso = new THREE.Group();
  this.torso.position.y = P.torsoOff;
  this.pelvis.add(this.torso);

  /* Torso REDONDEADO (v0.4.0): cilindros ahusados en vez de cajas, para que el
     cuerpo se lea como una persona y no como un bloque. El abdomen es más
     estrecho que el pecho, como en una silueta deportiva real. */
  var abdomen = new THREE.Mesh(
    geo("abdomen" + q, function () { return new THREE.CylinderGeometry(0.155, 0.135, 0.30, 9); }),
    mat.camiseta);
  abdomen.position.y = 0.15;
  abdomen.castShadow = true;
  this.torso.add(abdomen);

  var pecho = new THREE.Mesh(
    geo("pecho" + q, function () { return new THREE.CylinderGeometry(0.175, 0.165, 0.24, 10); }),
    mat.camiseta);
  pecho.position.y = 0.40;
  pecho.castShadow = true;
  this.torso.add(pecho);

  /* Espalda: volumen bajo la camiseta (se ve desde la cámara general). */
  var espalda = null;
  if (this.calidad >= 2) {
    espalda = new THREE.Mesh(
      geo("espalda" + q, function () { return new THREE.CylinderGeometry(0.16, 0.15, 0.20, 9); }),
      mat.camiseta);
    espalda.position.y = 0.33;
    espalda.position.z = -0.035;
    espalda.castShadow = true;
    this.torso.add(espalda);
  }

  /* Cuello de la camiseta. */
  var cuelloCamiseta = new THREE.Mesh(
    geo("cuelloC" + q, function () { return new THREE.CylinderGeometry(0.075, 0.085, 0.05, 9); }),
    mat.detalle);
  cuelloCamiseta.position.y = 0.50;
  this.torso.add(cuelloCamiseta);

  /* Banda de la camiseta (detalle por jugador): cruza el pecho como las
     camisetas técnicas y ayuda a leer a quién se mira. */
  var banda = null;
  if (this.calidad >= 2) {
    banda = new THREE.Mesh(
      geo("banda" + q, function () { return new THREE.BoxGeometry(0.205, 0.035, 0.20); }),
      mat.banda);
    banda.position.y = 0.30;
    this.torso.add(banda);
  }

  /* --- Cuello y cabeza --- */
  this.cuello = new THREE.Group();
  this.cuello.position.y = P.cuelloY;
  this.torso.add(this.cuello);

  var cuelloMesh = new THREE.Mesh(
    geo("cuello" + q, function () { return new THREE.CylinderGeometry(0.055, 0.065, 0.09, 6); }),
    mat.piel);
  cuelloMesh.position.y = 0.045;
  this.cuello.add(cuelloMesh);

  this.cabeza = new THREE.Group();
  this.cabeza.position.y = P.cabezaY;
  this.cuello.add(this.cabeza);

  var craneo = new THREE.Mesh(
    geo("cabeza" + q, function () {
      var s2 = new THREE.SphereGeometry(P.cabezaR, 14, 10);
      s2.scale(1, 1.14, 1.02);
      return s2;
    }), mat.piel);
  craneo.castShadow = true;
  this.cabeza.add(craneo);

  var pelo = new THREE.Mesh(
    geo("pelo" + q, function () {
      var s2 = new THREE.SphereGeometry(P.cabezaR * 1.04, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62);
      s2.scale(1, 1.16, 1.04);
      return s2;
    }), mat.pelo);
  pelo.position.set(0, 0.006, -0.012);
  this.cabeza.add(pelo);

  if (this.calidad >= 2) {
    var ojoG = geo("ojo" + q, function () { return new THREE.SphereGeometry(0.016, 6, 5); });
    [-1, 1].forEach(function (lado) {
      var ojo = new THREE.Mesh(ojoG, mat.ojo);
      ojo.position.set(lado * 0.042, 0.022, P.cabezaR * 0.92);
      this.cabeza.add(ojo);
    }, this);

    var nariz = new THREE.Mesh(
      geo("nariz" + q, function () { return new THREE.ConeGeometry(0.021, 0.05, 5); }),
      mat.piel);
    nariz.rotation.x = Math.PI / 2.1;
    nariz.position.set(0, -0.004, P.cabezaR * 1.0);
    this.cabeza.add(nariz);

    var orejaG = geo("oreja" + q, function () {
      var s2 = new THREE.SphereGeometry(0.026, 5, 4);
      s2.scale(0.5, 1, 0.75);
      return s2;
    });
    [-1, 1].forEach(function (lado) {
      var oreja = new THREE.Mesh(orejaG, mat.piel);
      oreja.position.set(lado * P.cabezaR * 0.98, -0.01, -0.006);
      this.cabeza.add(oreja);
    }, this);
  }

  /* --- Brazos: hombro -> codo -> muñeca -> mano -> pala --- */
  /* La pala la lleva SOLO la mano derecha. Antes se la ponia a los dos brazos
     y cada jugador salia con dos palas (una por mano), que es justo lo que se
     veia en la prueba real. */
  this.brazos = {};
  this._crearBrazo("izq", 1, mat, false);
  this._crearBrazo("der", -1, mat, true);

  /* --- Piernas: cadera -> rodilla -> tobillo -> pie --- */
  this.piernas = {};
  this._crearPierna("izq", 1, mat);
  this._crearPierna("der", -1, mat);

  /* Halo del jugador controlado (ya existia: se conserva) */
  this.halo = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.52, 18),
    new THREE.MeshBasicMaterial({
      color: EQUIPACION[this.equipo].detalle, transparent: true, opacity: 0.5
    })
  );
  this.halo.rotation.x = -Math.PI / 2;
  this.halo.position.y = 0.03;
  g.add(this.halo);
  this.halo.visible = this.controlado;
};

Personaje.prototype._crearBrazo = function (lado, signo, mat, conPala) {
  var q = this.calidad;
  var hombro = new THREE.Group();
  hombro.position.set(signo * P.hombroX, P.hombroY, 0);
  this.torso.add(hombro);

  /* Manga CORTA en los dos brazos (v0.4.0): antes solo la llevaba el izquierdo
     y el de la pala quedaba desnudo sin motivo. El antebrazo sigue al aire. */
  var sup = new THREE.Mesh(
    geo("brazoSup" + q, function () {
      return new THREE.CylinderGeometry(0.055, 0.047, P.brazoSup, 7);
    }), mat.camiseta);
  sup.position.y = -P.brazoSup / 2;
  sup.castShadow = true;
  hombro.add(sup);
  /* Borde de la manga: anillo en el color de detalle del equipo. */
  var bordeManga = null;
  if (this.calidad >= 2) {
    bordeManga = new THREE.Mesh(
      geo("bordeManga" + q, function () { return new THREE.CylinderGeometry(0.0495, 0.0495, 0.022, 7); }),
      mat.banda);
    bordeManga.position.y = -P.brazoSup + 0.02;
    hombro.add(bordeManga);
  }

  /* Hombro (deltoide) redondeado: continúa el brazo con el torso. */
  var hombroMesh = new THREE.Mesh(
    geo("hombro" + q, function () { return new THREE.SphereGeometry(0.064, 8, 6); }),
    mat.camiseta);
  hombro.add(hombroMesh);

  var codo = new THREE.Group();
  codo.position.y = -P.brazoSup;
  hombro.add(codo);

  var ante = new THREE.Mesh(
    geo("antebrazo" + q, function () {
      return new THREE.CylinderGeometry(0.048, 0.038, P.antebrazo, 7);
    }), mat.piel);
  ante.position.y = -P.antebrazo / 2;
  ante.castShadow = true;
  codo.add(ante);

  /* Codo: esfera pequeña para que la articulación no se vea hueca. */
  var codoMesh = null;
  if (this.calidad >= 2) {
    codoMesh = new THREE.Mesh(
      geo("codo" + q, function () { return new THREE.SphereGeometry(0.045, 7, 5); }),
      mat.piel);
    codo.add(codoMesh);
  }

  var mano = new THREE.Group();
  mano.position.y = -P.antebrazo;
  codo.add(mano);

  /* Mano: caja redondeada + pulgar, para que se lea la muñeca y la sujeción */
  var manoMesh = new THREE.Mesh(
    geo("mano" + q, function () { return new THREE.BoxGeometry(0.072, 0.10, 0.05); }),
    mat.piel);
  manoMesh.position.y = -P.mano / 2;
  manoMesh.castShadow = true;
  mano.add(manoMesh);
  var pulgar = null;
  if (this.calidad >= 2) {
    pulgar = new THREE.Mesh(
      geo("pulgar" + q, function () { return new THREE.BoxGeometry(0.028, 0.055, 0.032); }),
      mat.piel);
    pulgar.position.set(signo * 0.038, -0.045, 0.008);
    pulgar.rotation.z = signo * -0.35;
    pulgar.rotation.x = -0.25;
    mano.add(pulgar);
  }

  if (this.calidad >= 2) {
    var muneca = new THREE.Mesh(
      geo("muneca" + q, function () { return new THREE.CylinderGeometry(0.042, 0.042, 0.035, 6); }),
      mat.detalle);
    muneca.position.y = -0.02;
    mano.add(muneca);
  }

  /* Pala: mango + cara + marco, sujeta por la mano. UNA sola, en la mano
     derecha (la izquierda queda libre). */
  var pala = new THREE.Group();
  pala.position.y = -P.mano;
  mano.add(pala);

  if (conPala) {
    /* Pala de PÁDEL (v0.4.0). Construccion en el eje LOCAL del personaje, donde
       +Z es hacia delante (el grupo se rota Math.PI/2 en main.js):
         - empuñadura: cilindro cónico que SUBE 7 cm dentro de la mano (la mano
           la envuelve, no la roza: defecto real de v0.3.x) y baja 21 cm.
         - cabeza: disco SOLIDO de 26 cm de ancho y 4,2 cm de grosor (marco
           incluido), en vertical, con la cara mirando al frente. SIN CUERDAS.
         - cara: disco de 23,9 cm con los agujeros de verdad, pintado aparte
           para que la textura no se enrolle por el canto (con un cilindro los
           agujeros se deformaban al envolver el borde).
         - canto: anillo claro que se lee como el marco pintado de una pala.
       La cabeza cuelga 30 cm por debajo de la mano (igual que antes): la
       cinemática inversa usa ese punto (`puntoPala`). */
    var RADIO_CABEZA = 0.128, GROSOR = 0.042, RADIO_CARA = 0.1195;

    var mango = new THREE.Mesh(
      geo("mango" + q, function () { return new THREE.CylinderGeometry(0.0205, 0.0245, 0.28, 8); }),
      mat.mango);
    /* De +0,07 (dentro de la mano) a -0,21 por debajo de ella. */
    mango.position.y = -0.07;
    pala.add(mango);
    /* Grapa/toPE de la empuñadura, en el color de detalle del equipo. */
    var tope = new THREE.Mesh(
      geo("mangoTope" + q, function () { return new THREE.CylinderGeometry(0.0255, 0.0215, 0.028, 8); }),
      mat.tope);
    tope.position.y = -0.208;
    pala.add(tope);
    /* Cinta de sujeción en la empuñadura (muñequera): detalle deportivo. */
    var cinta = null;
    if (this.calidad >= 2) {
      cinta = new THREE.Mesh(
        geo("mangoCinta" + q, function () { return new THREE.CylinderGeometry(0.0226, 0.0226, 0.03, 8); }),
        mat.detalle);
      cinta.position.y = -0.145;
      pala.add(cinta);
    }

    /* Cabeza solida: marco + cuerpo, sin cuerdas. */
    var cabeza = new THREE.Mesh(
      geo("cabezaPala" + q, function () {
        return new THREE.CylinderGeometry(RADIO_CABEZA, RADIO_CABEZA, GROSOR, 24);
      }),
      mat.palaMarco);
    cabeza.rotation.x = Math.PI / 2;
    cabeza.position.set(0, -0.30, 0);
    cabeza.castShadow = true;
    pala.add(cabeza);

    /* Canto pintado (anillo claro alrededor de la cara). */
    var canto = null;
    if (this.calidad >= 2) {
      canto = new THREE.Mesh(
        geo("cantoPala" + q, function () {
          return new THREE.RingGeometry(RADIO_CARA - 0.0015, RADIO_CABEZA - 0.002, 26);
        }),
        mat.palaCanto);
      canto.position.set(0, -0.30, GROSOR / 2 + 0.001);
      pala.add(canto);
    }

    /* Cara perforada: disco plano con los agujeros de la textura. */
    var cara = new THREE.Mesh(
      geo("caraPala" + q, function () { return new THREE.CircleGeometry(RADIO_CARA, 30); }),
      mat.palaCara);
    cara.position.set(0, -0.30, GROSOR / 2 + 0.0015);
    pala.add(cara);
  }

  this.brazos[lado] = { hombro: hombro, codo: codo, mano: mano, pala: pala };
};


Personaje.prototype._crearPierna = function (lado, signo, mat) {
  var q = this.calidad;
  var cadera = new THREE.Group();
  cadera.position.set(signo * P.caderaX, P.caderaY, 0);
  this.pelvis.add(cadera);

  var muslo = new THREE.Mesh(
    geo("muslo" + q, function () { return new THREE.CylinderGeometry(0.078, 0.062, P.muslo, 6); }),
    mat.piel);
  muslo.position.y = -P.muslo / 2;
  muslo.castShadow = true;
  cadera.add(muslo);

  var rodilla = new THREE.Group();
  rodilla.position.y = -P.muslo;
  cadera.add(rodilla);

  var rodillaMesh = new THREE.Mesh(
    geo("rodilla" + q, function () { return new THREE.SphereGeometry(0.058, 7, 5); }),
    mat.piel);
  rodilla.add(rodillaMesh);

  var espinilla = new THREE.Mesh(
    geo("espinilla" + q, function () { return new THREE.CylinderGeometry(0.058, 0.042, P.espinilla, 6); }),
    mat.piel);
  espinilla.position.y = -P.espinilla / 2;
  espinilla.castShadow = true;
  rodilla.add(espinilla);

  var pie = new THREE.Group();
  pie.position.y = -P.espinilla;
  rodilla.add(pie);

  /* Zapatilla deportiva (v0.4.0): cuerpo + SUELA (oscura, más ancha) + puntera
     y talón reforzados. Antes era una caja sola: no se leía como calzado. */
  /* El grupo `pie` es el TOBILLO (8 cm sobre la suela): las mallas de la
     zapatilla se cuelgan 8 cm por debajo para que la planta apoye en el suelo. */
  var pieMesh = new THREE.Mesh(
    geo("pie" + q, function () { return new THREE.BoxGeometry(0.098, 0.062, 0.26); }),
    mat.zapatillas);
  pieMesh.position.set(0, 0.031 - ALTURA_TOBILLO, 0.055);
  pieMesh.castShadow = true;
  pie.add(pieMesh);

  var suela = new THREE.Mesh(
    geo("suela" + q, function () { return new THREE.BoxGeometry(0.104, 0.020, 0.272); }),
    mat.suela);
  suela.position.set(0, 0.010 - ALTURA_TOBILLO, 0.055);
  suela.castShadow = true;
  pie.add(suela);

  if (this.calidad >= 2) {
    var puntera = new THREE.Mesh(
      geo("puntera" + q, function () { return new THREE.BoxGeometry(0.100, 0.038, 0.055); }),
      mat.banda);
    puntera.position.set(0, 0.048 - ALTURA_TOBILLO, 0.158);
    pie.add(puntera);

    var talon = new THREE.Mesh(
      geo("talon" + q, function () { return new THREE.BoxGeometry(0.100, 0.048, 0.045); }),
      mat.banda);
    talon.position.set(0, 0.043 - ALTURA_TOBILLO, -0.062);
    pie.add(talon);
  }

  /* Calcetín deportivo en el tobillo (visible al correr). */
  var calcetin = null;
  if (this.calidad >= 2) {
    calcetin = new THREE.Mesh(
      geo("calcetin" + q, function () { return new THREE.CylinderGeometry(0.050, 0.045, 0.05, 7); }),
      mat.calcetin);
    calcetin.position.y = -0.035;
    rodilla.add(calcetin);
  }

  this.piernas[lado] = { cadera: cadera, rodilla: rodilla, pie: pie };
};

/* ---------- Poses ---------- */

/** Posicion de espera del padel: rodillas flexionadas, pala delante. */
Personaje.prototype._poseEspera = function () {
  return {
    pelvis: { x: 0.0, y: 0 },
    torso: { x: 0.16, y: 0 },
    cabeza: { x: -0.12, y: 0 },
    /* Postura de espera del pádel: caderas ATRÁS y rodillas flexionadas (~52°).
       Resuelto con la cinemática: es la combinación que deja los pies en el
       suelo (tobillo a 8 cm) y debajo del cuerpo. Con las caderas hacia delante
       el pie se quedaba 40 cm por detrás (medido), y con las rodillas sin
       flexionar el pie flotaba 4 cm. */
    piernas: {
      /* El `pie` compensa la rotación acumulada de cadera+rodilla para que la
         suela quede PARALELA al suelo (si no, el pie sale inclinado). */
      izq: { cadera: -0.35, rodilla: 0.90, pie: -0.55 },
      der: { cadera: -0.29, rodilla: 0.86, pie: -0.55 }
    },
    brazos: {
      izq: { hombro: -0.55, codo: -1.05 },
      der: { hombro: -0.75, codo: -0.85 }
    },
    /* Muñeca: la pala se sujeta (no cuelga suelta) y la cara mira al campo. */
    muneca: { x: -0.16, y: 0.10, z: 0 },
    pala: { x: 0.5, y: 0.35 },
    estiron: { x: 0, z: 0 }
  };
};

/** Poses caracteristicas de los ocho golpes (radianes). */
var POSES_GOLPE = {
  plano: {
    torso: { x: 0.12, y: 0.50 }, cabeza: { x: 0.05, y: 0.28 },
    piernas: {
      izq: { cadera: 0.34, rodilla: 0.22, pie: 0.05 },
      der: { cadera: -0.42, rodilla: 0.18, pie: 0.04 }
    },
    brazos: { izq: { hombro: -0.30, codo: -0.60 }, der: { hombro: 0.20, codo: -0.25 } },
    pala: { x: -0.15, y: 0.10 }, estiron: { x: 0.22, z: 0.05 }
  },
  volea: {
    torso: { x: 0.08, y: 0.20 }, cabeza: { x: 0.0, y: 0.10 },
    piernas: {
      izq: { cadera: 0.22, rodilla: 0.30, pie: 0.10 },
      der: { cadera: -0.26, rodilla: 0.28, pie: 0.08 }
    },
    brazos: { izq: { hombro: -0.55, codo: -0.70 }, der: { hombro: 0.05, codo: -0.30 } },
    pala: { x: 0.10, y: 0.05 }, estiron: { x: 0.10, z: 0.02 }
  },
  globo: {
    torso: { x: 0.30, y: 0.12 }, cabeza: { x: 0.18, y: 0.05 },
    piernas: {
      izq: { cadera: 0.40, rodilla: 0.50, pie: 0.16 },
      der: { cadera: -0.34, rodilla: 0.46, pie: 0.14 }
    },
    brazos: { izq: { hombro: -0.75, codo: -1.25 }, der: { hombro: 0.45, codo: -0.35 } },
    pala: { x: 0.35, y: 0.25 }, estiron: { x: 0.16, z: 0.02 }
  },
  bandeja: {
    torso: { x: 0.20, y: 0.48 }, cabeza: { x: 0.05, y: 0.28 },
    piernas: {
      izq: { cadera: 0.32, rodilla: 0.30, pie: 0.08 },
      der: { cadera: -0.38, rodilla: 0.26, pie: 0.06 }
    },
    brazos: { izq: { hombro: -0.45, codo: -0.85 }, der: { hombro: 0.25, codo: -0.20 } },
    pala: { x: -0.05, y: 0.15 }, estiron: { x: 0.20, z: 0.04 }
  },
  vibora: {
    torso: { x: 0.10, y: 0.58 }, cabeza: { x: 0.0, y: 0.32 },
    piernas: {
      izq: { cadera: 0.36, rodilla: 0.20, pie: 0.04 },
      der: { cadera: -0.44, rodilla: 0.16, pie: 0.04 }
    },
    brazos: { izq: { hombro: -0.35, codo: -0.55 }, der: { hombro: 0.15, codo: -0.22 } },
    pala: { x: -0.10, y: 0.20 }, estiron: { x: 0.24, z: 0.06 }
  },
  remate: {
    torso: { x: -0.14, y: 0.16 }, cabeza: { x: -0.30, y: 0.08 },
    piernas: {
      izq: { cadera: 0.30, rodilla: 0.26, pie: 0.06 },
      der: { cadera: -0.30, rodilla: 0.24, pie: 0.06 }
    },
    brazos: { izq: { hombro: -1.55, codo: -0.55 }, der: { hombro: 0.10, codo: -0.35 } },
    pala: { x: -0.25, y: -0.10 }, estiron: { x: 0.14, z: 0.0 }
  },
  dejada: {
    torso: { x: 0.22, y: -0.30 }, cabeza: { x: 0.05, y: -0.15 },
    piernas: {
      izq: { cadera: 0.26, rodilla: 0.38, pie: 0.12 },
      der: { cadera: -0.30, rodilla: 0.34, pie: 0.10 }
    },
    brazos: { izq: { hombro: -0.60, codo: -0.95 }, der: { hombro: 0.30, codo: -0.45 } },
    pala: { x: 0.25, y: 0.10 }, estiron: { x: 0.12, z: -0.03 }
  },
  defensivo: {
    torso: { x: 0.34, y: -0.10 }, cabeza: { x: 0.10, y: -0.05 },
    piernas: {
      izq: { cadera: 0.30, rodilla: 0.55, pie: 0.18 },
      der: { cadera: -0.28, rodilla: 0.52, pie: 0.16 }
    },
    brazos: { izq: { hombro: -1.05, codo: -1.35 }, der: { hombro: -0.85, codo: -1.05 } },
    pala: { x: 0.45, y: -0.20 }, estiron: { x: 0.06, z: 0.0 }
  },
  saque: {
    torso: { x: -0.06, y: 0.30 }, cabeza: { x: -0.10, y: 0.15 },
    piernas: {
      izq: { cadera: 0.28, rodilla: 0.30, pie: 0.08 },
      der: { cadera: -0.30, rodilla: 0.28, pie: 0.08 }
    },
    brazos: { izq: { hombro: -0.40, codo: -0.95 }, der: { hombro: 0.35, codo: -0.30 } },
    pala: { x: -0.10, y: 0.25 }, estiron: { x: 0.12, z: 0.0 }
  },
  reves: {
    torso: { x: 0.12, y: -0.62 }, cabeza: { x: 0.05, y: -0.35 },
    piernas: {
      izq: { cadera: -0.40, rodilla: 0.24, pie: 0.05 },
      der: { cadera: 0.30, rodilla: 0.20, pie: 0.05 }
    },
    brazos: { izq: { hombro: 0.15, codo: -0.30 }, der: { hombro: -0.35, codo: -0.75 } },
    pala: { x: -0.20, y: -0.15 }, estiron: { x: 0.20, z: -0.05 }
  }
};

var POSE_CELEBRA = {
  torso: { x: -0.08, y: 0 }, cabeza: { x: -0.18, y: 0 },
  piernas: {
    izq: { cadera: 0.10, rodilla: 0.16, pie: 0.06 },
    der: { cadera: -0.08, rodilla: 0.14, pie: 0.06 }
  },
  brazos: { izq: { hombro: -2.55, codo: -0.35 }, der: { hombro: -2.35, codo: -0.45 } },
  pala: { x: 0.2, y: 0 }, estiron: { x: 0, z: 0 }
};

var POSE_DERROTA = {
  torso: { x: 0.30, y: 0 }, cabeza: { x: 0.24, y: 0 },
  piernas: {
    izq: { cadera: 0.12, rodilla: 0.22, pie: 0.08 },
    der: { cadera: -0.10, rodilla: 0.20, pie: 0.08 }
  },
  brazos: { izq: { hombro: -0.30, codo: -1.85 }, der: { hombro: -0.25, codo: -1.80 } },
  pala: { x: 0.4, y: 0 }, estiron: { x: 0, z: 0 }
};

function clonarPose(p) {
  /* Formato de pose: cada articulación es {x, y, z} (radianes). Las poses
     antiguas (y todas las de golpe, espera, celebración y derrota) usan un
     número para el eje X; aquí se convierten al formato completo para que la
     locomoción pueda añadir abducción (z) y elevación lateral (y/z) sin
     reescribir todas las poses. */
  function ejes(v) {
    if (v === null || v === undefined) return { x: 0, y: 0, z: 0 };
    if (typeof v === "number") return { x: v, y: 0, z: 0 };
    return { x: v.x || 0, y: v.y || 0, z: v.z || 0 };
  }
  function par(a, b) { return { x: ejes(a), y: ejes(b) }; }   // no se usa: legado
  return {
    /* Pelvis (v0.4.1): separación cadera-hombro. Sin ella el torso giraba
       solo y el personaje parecía una pieza rígida sobre las piernas. */
    pelvis: ejes(p.pelvis),
    torso: ejes(p.torso),
    cabeza: ejes(p.cabeza),
    piernas: {
      izq: { cadera: ejes(p.piernas.izq.cadera), rodilla: ejes(p.piernas.izq.rodilla), pie: ejes(p.piernas.izq.pie) },
      der: { cadera: ejes(p.piernas.der.cadera), rodilla: ejes(p.piernas.der.rodilla), pie: ejes(p.piernas.der.pie) }
    },
    brazos: {
      izq: { hombro: ejes(p.brazos.izq.hombro), codo: ejes(p.brazos.izq.codo) },
      der: { hombro: ejes(p.brazos.der.hombro), codo: ejes(p.brazos.der.codo) }
    },
    /* Muñeca (rotación local del grupo `mano`): era un cero constante, así
       que la pala solo movía el brazo. Ahora puede cerrar y girar la cara. */
    muneca: ejes(p.muneca),
    pala: { x: p.pala.x, y: p.pala.y },
    estiron: { x: p.estiron.x, z: p.estiron.z }
  };
}

/** Interpolación suave 0..1 (sin tangentes en los extremos). La usan las
 *  fases del saque para que ningún momento del gesto pegue un tirón. */
function suave(k) { k = k < 0 ? 0 : (k > 1 ? 1 : k); return k * k * (3 - 2 * k); }

function mezclarPose(hacia, desde, k) {
  function l(a, b) { return a + (b - a) * k; }
  hacia = clonarPose(hacia);          // acepta el formato antiguo (número)
  desde = clonarPose(desde);
  var o = clonarPose(desde);
  function mezclarPar(d, h) {
    o.pelvis.x = l(d.pelvis.x, h.pelvis.x); o.pelvis.y = l(d.pelvis.y, h.pelvis.y); o.pelvis.z = l(d.pelvis.z, h.pelvis.z);
    o.torso.x = l(d.torso.x, h.torso.x); o.torso.y = l(d.torso.y, h.torso.y); o.torso.z = l(d.torso.z, h.torso.z);
    o.cabeza.x = l(d.cabeza.x, h.cabeza.x); o.cabeza.y = l(d.cabeza.y, h.cabeza.y); o.cabeza.z = l(d.cabeza.z, h.cabeza.z);
    o.pala.x = l(d.pala.x, h.pala.x); o.pala.y = l(d.pala.y, h.pala.y);
    o.estiron.x = l(d.estiron.x, h.estiron.x); o.estiron.z = l(d.estiron.z, h.estiron.z);
  }
  mezclarPar(desde, hacia);
  ["izq", "der"].forEach(function (lado) {
    ["cadera", "rodilla", "pie"].forEach(function (j) {
      o.piernas[lado][j].x = l(desde.piernas[lado][j].x, hacia.piernas[lado][j].x);
      o.piernas[lado][j].y = l(desde.piernas[lado][j].y, hacia.piernas[lado][j].y);
      o.piernas[lado][j].z = l(desde.piernas[lado][j].z, hacia.piernas[lado][j].z);
    });
    ["hombro", "codo"].forEach(function (j) {
      o.brazos[lado][j].x = l(desde.brazos[lado][j].x, hacia.brazos[lado][j].x);
      o.brazos[lado][j].y = l(desde.brazos[lado][j].y, hacia.brazos[lado][j].y);
      o.brazos[lado][j].z = l(desde.brazos[lado][j].z, hacia.brazos[lado][j].z);
    });
  });
  o.muneca.x = l(desde.muneca.x, hacia.muneca.x);
  o.muneca.y = l(desde.muneca.y, hacia.muneca.y);
  o.muneca.z = l(desde.muneca.z, hacia.muneca.z);
  return o;
}

Personaje.prototype._aplicarPose = function (pose) {
  var t = pose.torso, c = pose.cabeza;
  /* Pelvis: giro en sentido CONTRARIO al del torso durante los golpes y la
     carrera (separación cadera-hombro), más la inclinación de avance. Es lo
     que hace que el gesto se lea como una cadena cinética y no como un bloque
     que gira entero. */
  var pv = pose.pelvis || { x: 0, y: 0, z: 0 };
  this.pelvis.rotation.set(pv.x || 0, pv.y || 0, pv.z || 0);
  this.torso.rotation.set(t.x, t.y, t.z || 0);
  this.cuello.rotation.set(c.x, c.y, c.z || 0);

  ["izq", "der"].forEach(function (lado) {
    var pl = this.piernas[lado], pp = pose.piernas[lado];
    pl.cadera.rotation.set(pp.cadera.x, pp.cadera.y || 0, pp.cadera.z || 0);
    pl.rodilla.rotation.set(pp.rodilla.x, pp.rodilla.y || 0, pp.rodilla.z || 0);
    pl.pie.rotation.set(pp.pie.x, pp.pie.y || 0, pp.pie.z || 0);
  }, this);

  ["izq", "der"].forEach(function (lado) {
    var br = this.brazos[lado], bp = pose.brazos[lado];
    br.hombro.rotation.set(bp.hombro.x, bp.hombro.y || 0, bp.hombro.z || 0);
    br.codo.rotation.set(bp.codo.x, bp.codo.y || 0, bp.codo.z || 0);
    /* Muñeca: el grupo `mano` antes nunca se giraba. La rotación local de la
       mano inclina la pala respecto al antebrazo (cierre y pronación). El
       lado libre gira en sentido espejado. */
    br.mano.rotation.set(pose.muneca.x, lado === "der" ? pose.muneca.y : -pose.muneca.y,
                         pose.muneca.z || 0);
  }, this);

  this.brazos.der.pala.rotation.set(pose.pala.x, 0, pose.pala.y);

  /* Bob de pelvis: dos oscilaciones por ciclo de paso (una por apoyo), como
     en una carrera real. Sin esto el cuerpo se traslada como una tabla. */
  if (this._bob !== undefined) {
    this.pelvis.position.y = P.pelvisY + this._bob;
  }
};

/** Ciclo de paso: piernas y brazos en contra-fase segun la velocidad real.
 *
 *  Fase 1 (desplazamientos):
 *   - la cadencia se calcula en PASOS POR SEGUNDO sobre la velocidad medida,
 *     no con una fórmula arbitraria: los pies dejan de deslizarse porque la
 *     zancada se ajusta a los metros que recorre el cuerpo;
 *   - las rodillas flexionan de verdad (hasta ~1,7 rad en el balanceo);
 *   - los DOS brazos se balancean, incluido el de la pala;
 *   - la pelvis oscila (bob) dos veces por ciclo;
 *   - al frenar, el cuerpo se agacha y se abre (postura de frenada);
 *   - el desplazamiento lateral abre la cadera (abducción, eje Z), que antes
 *     era imposible porque cada articulación solo giraba en X.
 */
/** SAQUE DE PÁDEL (v0.4.0): preparación → suelta → caída → contacto → seguimiento.
 *
 *  El reloj es el de la secuencia del motor (`j.saqueT`, en segundos), el mismo
 *  que mueve la pelota: por eso el gesto y la pelota coinciden. Nada de sacar
 *  por encima de la cabeza (defecto de identidad de v0.3.x): la pelota se
 *  suelta a la altura de la cintura, bota, y la pala conecta DESPUÉS del bote.
 *
 *  Momentos clave del gesto (valores en radianes; en este rig el hombro con
 *  rotación X positiva lleva el brazo hacia delante/arriba y negativa hacia
 *  detrás/abajo):
 *    t = 0,00  preparación: pala detrás (recogida), pelota en la mano delante,
 *              rodillas flexionadas, peso atrás.
 *    t = 0,55  suelta: el brazo de la pelota se abre y baja con ella, la pala
 *              sigue detrás iniciando el swing.
 *    t = 1,19  contacto (lo decide la física): pala abajo y adelante sobre la
 *              pelota, torso girado hacia el cuadro, peso adelante.
 *    t = 1,60  seguimiento: la pala acompaña hacia delante y arriba. */
Personaje.prototype._poseSaque = function (est) {
  var j = est.jugador;
  var t = (j && typeof j.saqueT === "number") ? j.saqueT : 0.9;
  var p = clonarPose(this._poseEspera());
  var izq = p.brazos.izq, der = p.brazos.der;

  /* --- Brazo de la PELOTA (izquierdo): la sujeta, la suelta y la acompaña --- */
  var aPelota = [
    [0.00, 0.58, -0.95],   // la pelota en la mano, delante, a la cintura
    [0.55, 0.42, -0.45],   // se abre la mano y baja con la pelota
    [1.19, 0.24, -0.22],   // el brazo acompaña la pelota baja
    [1.60, 0.10, -0.60]    // recogida para el siguiente golpe
  ];
  /* --- Brazo de la PALA: recogida detrás, swing, contacto bajo y seguimiento --- */
  var aPala = [
    [0.00, -0.62, -1.30],  // pala detrás y alta, codo flexionado
    [0.55, -0.30, -1.05],  // empieza el swing
    [1.19,  0.48, -0.18],  // brazo extendido hacia abajo: contacto con la pelota baja
    [1.60,  0.66, -0.55]   // seguimiento hacia delante y arriba
  ];
  /* --- Torso y cabeza: giran hacia el cuadro al contactar --- */
  var aTorso = [
    [0.00, 0.16, -0.10],   // ligeramente cerrado, esperando
    [0.55, 0.12,  0.05],
    [1.19, 0.05,  0.34],   // girado hacia el cuadro en el contacto
    [1.60, 0.10,  0.16]
  ];
  /* --- Piernas: peso atrás en la preparación, adelante al contactar --- */
  var aPiernas = [
    [0.00, 0.22, 0.42, -0.16, 0.40],   // izq cadera/rodilla, der cadera/rodilla
    [0.55, 0.20, 0.38, -0.14, 0.36],
    [1.19, 0.24, 0.34, -0.02, 0.14],   // la pierna de atrás se estira: peso adelante
    [1.60, 0.18, 0.30, -0.08, 0.26]
  ];
  function clave(momento, v) { return momento; }
  function leer(arr, idx, tActual) {
    if (tActual <= arr[0][0]) return arr[0][idx];
    for (var i = 0; i < arr.length - 1; i++) {
      if (tActual <= arr[i + 1][0]) {
        var a = arr[i], b = arr[i + 1];
        var k = (tActual - a[0]) / (b[0] - a[0]);
        return a[idx] + (b[idx] - a[idx]) * suave(k);
      }
    }
    return arr[arr.length - 1][idx];
  }

  izq.hombro.x = leer(aPelota, 1, t); izq.codo.x = leer(aPelota, 2, t);
  der.hombro.x = leer(aPala, 1, t);   der.codo.x = leer(aPala, 2, t);
  p.torso.x = leer(aTorso, 1, t);      p.torso.y = leer(aTorso, 2, t);
  /* Cadera: gira con el torso en el saque (de espaldas al preparar, abierta al
     contactar), que es de dónde sale la potencia en un saque de pádel. */
  p.pelvis.y = -0.30 + 0.62 * suave(Math.max(0, Math.min(1, (t - 0.55) / 0.6)));
  p.cabeza.x = -0.12 + 0.22 * suave(Math.max(0, Math.min(1, (t - 0.55) / 0.6)));
  p.piernas.izq.cadera.x = leer(aPiernas, 1, t);
  p.piernas.izq.rodilla.x = leer(aPiernas, 2, t);
  p.piernas.der.cadera.x = leer(aPiernas, 3, t);
  p.piernas.der.rodilla.x = leer(aPiernas, 4, t);
  /* Muñeca: la pala se mantiene recogida al preparar y pronada al contactar. */
  p.muneca.x = -0.30 + 0.45 * suave(Math.max(0, Math.min(1, (t - 0.4) / 0.8)));
  p.muneca.y = 0.10 + 0.30 * suave(Math.max(0, Math.min(1, (t - 0.4) / 0.8)));
  /* La pala gira de "de canto" (recogida) a "de frente" (contacto). */
  p.pala.x = 0.50 - 0.34 * suave(Math.max(0, Math.min(1, (t - 0.3) / 0.9)));
  p.pala.y = 0.35 - 0.20 * suave(Math.max(0, Math.min(1, (t - 0.3) / 0.9)));
  p.estiron.x = 0.06 * suave(Math.max(0, Math.min(1, (t - 0.55) / 0.7)));

  /* --- Cinemática inversa: SOLO en el contacto ---
     Durante la preparación y la caída la pala NO persigue la pelota (no hay
     lanzamiento por encima de la cabeza); en el contacto la IK lleva la cara de
     la pala al punto real donde está la pelota, y se libera poco a poco durante
     el seguimiento para que no se quede clavada en el punto de golpe. */
  var fase = j ? j.saqueFase : null;
  /* En la repetición no se graba la fase: se muestra el contacto (el más
     reconocible) para que el gesto se lea entero. */
  if (!fase) fase = j && j.saqueContacto ? "contacto" : "caida";
  if (fase === "contacto") {
    /* Reloj del gesto en SEGUNDOS (el mismo que mueve la pelota). Se guarda el
       instante del primer frame de contacto y la IK se suelta en 0,20 s de
       seguimiento: la pala se queda en la pelota justo lo que dura el golpe. */
    var tSeg = (j && typeof j.saqueT === "number") ? j.saqueT : 0;
    if (this._tContactoSaque === null) this._tContactoSaque = tSeg;
    var libera = 1 - (tSeg - this._tContactoSaque) / 0.20;
    this._ik = libera > 0 ? { peso: libera } : null;
  } else {
    this._ik = null;
    this._tContactoSaque = null;
  }
  return p;
};

/** Recuperacion (Fase 5): la fase que faltaba entre el contacto y la vuelta
 *  a la posicion de espera. Recien contactado el brazo de la pala sigue hacia
 *  donde salio la pelota y el torso sta inclinado; en ~0,3 s se recoge a la
 *  espera con la pala delante. ANTES se pasaba del golpe a la espera de golpe
 *  y el brazo caia sin mas (sin seguimiento reconocible). */
Personaje.prototype._poseRecupera = function () {
  var p = clonarPose(this._poseEspera());
  var ext = 1 - Math.min(1, this._tAccion / 0.32);   // 1 = recien contactado
  p.brazos.der.hombro.x = p.brazos.der.hombro.x + ext * 0.90;   // -0,75 -> 0,15
  p.brazos.der.codo.x = p.brazos.der.codo.x + ext * 0.70;       // -0,85 -> -0,15
  p.brazos.izq.hombro.x = p.brazos.izq.hombro.x + ext * 0.25;   // el libre contrarresta
  p.brazos.izq.codo.x = p.brazos.izq.codo.x + ext * 0.40;
  p.torso.x = p.torso.x - ext * 0.10;
  p.muneca.x = p.muneca.x - ext * 0.25;
  return p;
};

Personaje.prototype._poseCaminar = function (vel, dir, fase) {
  var p = clonarPose(this._poseEspera());   // formato {x,y,z}
  var correr = Math.min(1, vel / 5.0);
  var andar = Math.min(1, Math.max(0, (vel - 0.25) / 2.4));
  var lateral = Math.abs(dir.z) > Math.abs(dir.x) + 0.25;
  var flex = Math.min(1, andar + correr);

  var s = Math.sin(fase);
  var s2 = Math.sin(fase + Math.PI);
  /* Pelvis: oscila con el paso (rotación pélvica de la carrera) y se inclina
     un poco al acelerar. Da la cadena piernas -> cadera -> torso -> brazos. */
  p.pelvis.y = s * 0.10 * flex;
  p.pelvis.x = 0.05 * correr;

  /* Rodilla: apoyo casi estirado (s>0), balanceo muy flexionado (s<0): el
     talón va hacia el glúteo, como en una carrera real. */
  var rodFlex = (0.55 + 1.15 * correr) * flex;      // flexion de balanceo
  var rodApoyo = 0.16 * flex;                        // extension de apoyo

  /* Cadera: oscilacion sagital + abduccion (Z) en el paso lateral. */
  var ampCadera = (0.40 + 0.50 * correr) * flex;
  var abduc = lateral ? 0.34 * flex : 0;

  /* Brazos: contra-fase con las piernas. Los dos, no solo el libre. */
  var ampBrazo = (0.45 + 0.35 * correr) * flex;
  var codoFlex = (0.25 + 0.45 * correr) * flex;

  if (!lateral) {
    p.piernas.izq.cadera.x += s * ampCadera;
    /* La rodilla OSCILA alrededor de la de la pose de espera (que ya tiene la
       flexión atlética correcta). Antes se sumaba además una base fija, así que
       parado la rodilla quedaba en 0,34+0,30 = 0,64 rad y el pie a 5-9 cm del
       suelo. */
    p.piernas.izq.rodilla.x += (s > 0 ? -rodApoyo : rodFlex * -s);
    p.piernas.izq.pie.x += 0.10 + 0.32 * Math.max(0, s) * flex - 0.26 * Math.max(0, -s) * flex;

    p.piernas.der.cadera.x += s2 * ampCadera;
    p.piernas.der.rodilla.x += (s2 > 0 ? -rodApoyo : rodFlex * -s2);
    p.piernas.der.pie.x += 0.10 + 0.32 * Math.max(0, s2) * flex - 0.26 * Math.max(0, -s2) * flex;

    p.brazos.izq.hombro.x += s2 * ampBrazo;
    p.brazos.izq.codo.x += -0.20 - codoFlex * Math.max(0, -s2);
    p.brazos.der.hombro.x += s * ampBrazo * 0.7;
    p.brazos.der.codo.x += -0.55 - codoFlex * Math.max(0, s) * 0.6;

    p.torso.x += correr * 0.18;
    p.torso.y += s * 0.14 * flex;
    p.torso.z += s * 0.05 * flex;
  } else {
    /* Paso lateral: la pierna exterior se abre (abduccion Z) y las dos
       flexionan simétricamente mientras el cuerpo se inclina hacia el lado. */
    var lado = dir.z > 0 ? 1 : -1;
    p.piernas.izq.cadera.x += 0.30 * ampCadera * 0.6 + s * ampCadera * 0.4;
    p.piernas.izq.cadera.z += -lado * abduc;
    p.piernas.izq.rodilla.x += rodFlex * 0.35 - rodApoyo;
    p.piernas.izq.pie.x += 0.10 + 0.22 * Math.max(0, s) * flex;

    p.piernas.der.cadera.x += -0.30 * ampCadera * 0.6 + s2 * ampCadera * 0.4;
    p.piernas.der.cadera.z += -lado * abduc * 0.6;
    p.piernas.der.rodilla.x += rodFlex * 0.35 - rodApoyo;
    p.piernas.der.pie.x += 0.10 + 0.22 * Math.max(0, s2) * flex;

    p.brazos.izq.hombro.x += s2 * ampBrazo * 0.5;
    p.brazos.izq.codo.x += -0.20 - codoFlex * 0.5;
    p.brazos.der.hombro.x += s * ampBrazo * 0.4;
    p.brazos.der.codo.x += -0.55 - codoFlex * 0.4;
    p.brazos.izq.hombro.z += -lado * 0.18 * flex;   // brazo libre se separa
    p.brazos.der.hombro.z += -lado * 0.12 * flex;

    p.torso.y += lado * 0.30 * flex;
    p.torso.z += -lado * 0.06 * flex;
    p.torso.x += 0.06;
  }

  /* Frenada: el motor para en seco (velocidad instantánea), así que se detecta
     por la caída de velocidad y el cuerpo se agacha y abre: es la postura de
     frenada que faltaba. */
  if (this._frenada > 0.01) {
    var f = Math.min(1, this._frenada);
    p.piernas.izq.rodilla.x += 0.45 * f;
    p.piernas.der.rodilla.x += 0.45 * f;
    p.piernas.izq.cadera.x += 0.30 * f;
    p.piernas.der.cadera.x += -0.24 * f;
    p.piernas.izq.cadera.z += -0.22 * f;
    p.piernas.der.cadera.z += 0.22 * f;
    p.torso.x += 0.26 * f;
    p.brazos.izq.hombro.x -= 0.35 * f;      // brazos atrás, contrapeso
    p.brazos.izq.codo.x -= 0.30 * f;
    p.brazos.der.hombro.x -= 0.30 * f;
    p.brazos.der.codo.x -= 0.25 * f;
    p.torso.z += 0.05 * f;
  }

  /* Ninguna articulación se hiperextiende: la rodilla nunca pasa de la línea
     recta (flexión positiva) y el codo tampoco (flexión negativa en este rig).
     OJO: el clamp antiguo era Math.max(0, codo), que ESTIRABA los brazos
     porque aquí el codo flexionado es negativo: dejaba los dos brazos rectos
     todo el tiempo (defecto real de la auditoría). */
  p.piernas.izq.rodilla.x = Math.max(0, p.piernas.izq.rodilla.x);
  p.piernas.der.rodilla.x = Math.max(0, p.piernas.der.rodilla.x);
  p.brazos.izq.codo.x = Math.min(0, p.brazos.izq.codo.x);
  p.brazos.der.codo.x = Math.min(0, p.brazos.der.codo.x);
  return p;
};

/** Pose de golpe. El impacto esta en t=0 (cuando `swing` llega a 0). */
Personaje.prototype._poseGolpe = function (est) {
  var j = est.jugador;
  var tipo = this._golpeTipo || "plano";
  /* El saque tiene su propio gesto (pádel): se construye aparte. */
  if (tipo === "saque") return this._poseSaque(est);
  var pose = clonarPose(POSES_GOLPE[tipo] || POSES_GOLPE.plano);

  if (this._ladoGolpe === "reves") {
    var r = POSES_GOLPE.reves;
    pose.torso.y = r.torso.y;
    pose.brazos.der = { hombro: { x: -0.55, y: 0, z: 0 }, codo: { x: -0.95, y: 0, z: 0 } };
    pose.brazos.izq = { hombro: { x: 0.25, y: 0, z: 0 }, codo: { x: -0.55, y: 0, z: 0 } };
    pose.estiron.z = -0.10;
  }

  var t = j ? 1 - j.swing / j.swDura : 1;
  if (t < 0) t = 0;
  if (t > 1) t = 1;

  var kPrep = Math.min(1, t / 0.30);
  var kFin = Math.min(1, t / 0.65);
  var recogida = (1 - kPrep) * 0.85 + kFin * 0.35;

  pose.brazos.der.hombro.x -= recogida * 0.55;
  pose.brazos.der.codo.x += (1 - kPrep) * 0.55;
  /* CADERA EN CONTRA DEL TORSO (v0.4.1): al preparar, la cadera ya gira hacia
     el lado del golpe mientras los hombros aún están cerrados; al contactar, el
     torso se abre y la cadera complementa. Es la secuencia real de un golpe de
     pádel (piernas -> cadera -> torso -> hombro -> brazo) y es lo que evita el
     aspecto de "bloque que gira". */
  var lado = this._ladoGolpe === "reves" ? -1 : 1;
  pose.pelvis.y += lado * 0.34 * (1 - kPrep) - lado * 0.18 * kFin;
  pose.torso.y += (this._ladoGolpe === "reves" ? -0.35 : 0.40) * (1 - kFin);

  /* Muñeca del golpe: arranca como en la espera (nunca salta a cero) y se
     cierra al conectar, girando hacia el lado del golpe (pronación en
     derecha, supinación en reves). Fuera de la IK, esto es lo que hace que
     la cara gire con el brazo en vez de quedar a plancha. */
  var espe = this._poseEspera();
  pose.muneca.x = espe.muneca.x - 0.40 * kFin;
  pose.muneca.y = espe.muneca.y + (this._ladoGolpe === "reves" ? 0.50 : -0.30) * kFin;

  /* (El saque tiene su propio gesto y su propia cinemática: _poseSaque.) */
  {
    /* FASE 4: la IK se centra en el CONTACTO, no en el principio del gesto.
       El contacto real ocurre en la ventana t = 0,15-1,0 del swing
       (`Jugador.enContacto`), asi que el peso sube cuando la pala arranca
       hacia la pelota, se mantiene mientras la pelota esta cerca y baja al
       soltarla. ANTES era `t < 0,45` con peso 1 EN t = 0: la pala apuntaba a
       un punto en el que la pelota ya no estaba y el brazo daba un tiron al
       arrancar (lo que se veia como un golpe sin pelota). */
    var wIk = Math.min(1, (t - 0.12) / 0.18) * Math.min(1, (1.0 - t) / 0.25);
    this._ik = wIk > 0.02 ? { peso: wIk } : null;
  }

  /* El lanzamiento hacia la pelota y el agachado no se hacen aqui: los calcula
     `actualizar` justo al detectar el contacto y los aplica sin suavizar, para
     que el cuerpo este donde tiene que estar en el frame del impacto. */
  pose.estiron.x = 0;
  pose.estiron.z = 0;
  return pose;
};

/** Lanzamiento y agachado hacia el punto de impacto (Fase 4).
 *  Se calculan y se APLICAN ya, sin suavizar. Un lanzamiento real es un
 *  movimiento rapido (una decima de segundo); si se suavizaba, en el frame del
 *  contacto el cuerpo solo habia recorrido un tercio del camino y la pala no
 *  llegaba a la pelota en el alcance maximo. Arranca desde 0,50 m (antes 0,80):
 *  con la pala sujeta de forma natural la muñeca queda a 0,40 m del balon, y
 *  sin ese paso previo el brazo no llegaba en los golpes medios y la cara se
 *  quedaba de canto.
 *  FASE 4: se recalcula en cada frame del gesto, persiguiendo a la pelota VIVA
 *  (`_impacto` se actualiza sueldo): asi el cuerpo acompaña a la pelota hasta
 *  el contacto en vez de lanzarse hacia donde estaba cuando empezo el swing. */
Personaje.prototype._lanzarHacia = function (j, impacto) {
  if (!impacto) { this._salto = null; this._bajada = 0; return; }
  var dx = impacto.x - j.pos.x, dz = impacto.z - j.pos.z;
  var dh = Math.sqrt(dx * dx + dz * dz);
  /* Hasta 0,75 m de lanzamiento: con 0,55 la pala se quedaba a 0,24 m de
     una pelota en el alcance maximo (1,45 m), porque el brazo solo llega a
     0,93 m desde el hombro. Medido en el alcance maximo de la fisica. */
  var salto = Math.max(0, Math.min(0.75, dh - 0.45));
  this._salto = dh > 1e-3 ? { x: (dx / dh) * salto, z: (dz / dh) * salto } : null;
  this._bajada = Math.max(0, Math.min(0.42, (1.05 - impacto.y) * 0.55));
  this._posVisual = {
    x: this._salto ? this._salto.x : 0,
    y: this._bajada,
    z: this._salto ? this._salto.z : 0
  };
};

/* ---------- Cinematica inversa ---------- */

/** IK de DOS HUESOS genérica (v0.4.2).
 *  Lleva el extremo de la cadena `juntaA -> juntaB -> extremo` a `objLocal`
 *  (coordenadas locales de `raiz`, que es el grupo padre de `juntaA`).
 *  `dirDoblez` es el vector (en el marco de la raiz) hacia el que se dobla la
 *  articulación intermedia: la rodilla hacia atrás, el codo hacia abajo.
 *  Es la misma solución en forma cerrada que usaba el brazo, ahora compartida. */
Personaje.prototype._ik2 = function (raiz, juntaA, juntaB, L1, L2, objLocal, dirDoblez) {
  var a = juntaA.position;                       // hombro/cadera en local de raiz
  var A = new THREE.Vector3(a.x, a.y, a.z);
  var B = objLocal;
  var abajo = new THREE.Vector3(0, -1, 0);
  var dir = B.clone().sub(A);
  if (dir.lengthSq() < 1e-12) return null;
  dir.normalize();
  var dist = B.clone().sub(A).length();
  var maxD = (L1 + L2) * 0.995, minD = Math.abs(L1 - L2) + 0.01;
  var d = Math.max(minD, Math.min(maxD, dist));
  /* Plano de flexión: contiene `dir` y `dirDoblez`. */
  var plano = new THREE.Vector3().crossVectors(dir, dirDoblez);
  if (plano.lengthSq() < 1e-12) {
    plano = new THREE.Vector3().crossVectors(dir, abajo);
    if (plano.lengthSq() < 1e-12) plano.set(1, 0, 0);
  }
  plano.normalize();
  var perp = new THREE.Vector3().crossVectors(plano, dir).normalize();
  var x = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
  var h2 = L1 * L1 - x * x;
  var h = h2 > 0 ? Math.sqrt(h2) : 0;
  var juntaMed = A.clone().add(dir.clone().multiplyScalar(x))
    .add(perp.clone().multiplyScalar(h));
  var dirHueso1 = juntaMed.clone().sub(A).normalize();
  var dirHueso2 = B.clone().sub(juntaMed).normalize();
  juntaA.quaternion.setFromUnitVectors(abajo, dirHueso1);
  var d2EnA = dirHueso2.clone().applyQuaternion(juntaA.quaternion.clone().invert());
  juntaB.quaternion.setFromUnitVectors(abajo, d2EnA);
  return { dist: dist, usada: d, alcanza: dist <= maxD + 1e-6 };
};

/** IK de la pierna: planta el pie en `objLocal` (marco de la pelvis).
 *  La rodilla se dobla hacia ATRÁS (−Z local, porque +Z es el frente del
 *  personaje), como una rodilla de verdad. */
Personaje.prototype._piernaHacia = function (lado, objLocal) {
  var pl = this.piernas[lado];
  return this._ik2(this.pelvis, pl.cadera, pl.rodilla, P.muslo, P.espinilla, objLocal,
                   new THREE.Vector3(0, 0, -1));
};

/** PIES PLANTADOS (v0.4.2): ciclo de paso con cinemática inversa.
 *
 *  ANTES el pie se limitaba a rotar con la pose: el cuerpo se trasladaba y los
 *  pies PATINABAN sobre el suelo (medido: 20-50 % de deslizamiento). Ahora cada
 *  pie tiene su propio ciclo:
 *    - en APOYO el pie se queda clavado en el sitio donde cayó (la IK lo
 *      mantiene allí mientras el cuerpo avanza por encima);
 *    - en el SWING recorre de detrás hacia delante con un arco;
 *    - la zancada sale de la velocidad real y el pie se nivela con el suelo.
 *  El resultado se lee como una persona andando, no como un muñeco deslizado. */
Personaje.prototype._piesPaso = function (dt, vel, dir) {
  if (vel < 0.3) { this._paso = null; return; }
  var g = this.grupo;
  g.updateMatrixWorld(true);
  var forward = new THREE.Vector3(Math.sin(this._angulo), 0, Math.cos(this._angulo));
  var right = new THREE.Vector3(Math.cos(this._angulo), 0, -Math.sin(this._angulo));
  var posMundo = g.position;
  var correr = Math.min(1, vel / 5.0);
  /* Medio paso: el pie va de +A (delante) a −A (detrás) mientras el cuerpo
     avanza 2·A. LA MISMA zancada que usa la cadena del ciclo (ver `actualizar`):
     si el cuerpo avanzase más, el pie se quedaría atrás. */
  var A = zancadaPaso(vel) / 2;
  var liftMax = 0.03 + 0.07 * correr;        // altura del pie en el balanceo
  var splay = 0.13;                          // separación lateral de los pies
  var largoPierna = P.muslo + P.espinilla;
  /* Margen para el clamp (la IK ya deja el suyo): si el objetivo queda justo en
     el límite, la IK clampa y el pie acaba unos cm por encima del suelo. */
  var alcanceUtil = largoPierna * 0.99;

  if (!this._paso) this._paso = { izq: null, der: null };

  /* UNA sola fase para las dos piernas, en contrafase: el pie izquierdo apoya
     mientras el derecho balancea y al revés. Es la forma correcta de andar; si
     cada pierna llevaba su propio estado (que es lo que había antes) se
     desincronizaban y las DOS se iban al suelo a la vez, que se veía cutre. */
  var fase = this._fase;

  ["izq", "der"].forEach(function (lado) {
    var esIzq = lado === "izq";
    var pie = this.piernas[lado].pie;
    var lateral = right.clone().multiplyScalar((esIzq ? 1 : -1) * splay);
    var apoyoLado = this._paso[lado];

    /* --- ESTADO: lo decide SOLO la fase --- */
    var enApoyo = esIzq ? (Math.sin(fase) > 0) : (Math.sin(fase) < 0);
    /* Progreso del balanceo (0 = despega, 1 = se posa): medio ciclo. */
    var kBruto = esIzq ? ((fase - Math.PI) / Math.PI) : (fase / Math.PI);
    if (kBruto < 0) kBruto += 2;               // envolvente de la fase
    var k = Math.max(0, Math.min(1, kBruto));

    /* --- Punto de apoyo: se guarda al POSARSE y no se mueve mientras apoya --- */
    if (enApoyo && !apoyoLado) {
      apoyoLado = posMundo.clone()
        .add(forward.clone().multiplyScalar(A))
        .add(lateral);
      apoyoLado.y = ALTURA_TOBILLO;
      this._paso[lado] = apoyoLado;
    }
    if (!enApoyo && apoyoLado) this._paso[lado] = null;

    var destino;
    if (enApoyo) {
      /* OJO: se clona. Si se usara la referencia, el clamp de más abajo
         (cuando la pierna no llega) MODIFICARÍA el punto de apoyo guardado y el
         pie se pondría a patinar desde el primer frame: medido, el pie recorría
         el 90 % de lo que avanzaba el cuerpo. */
      destino = apoyoLado.clone();
    } else {
      /* El despegue es la posición REAL del pie, y el aterrizaje el punto de
         delante: el arco se hace entre los dos. */
      var posActual = pie.getWorldPosition(new THREE.Vector3());
      var aterrizaje = posMundo.clone()
        .add(forward.clone().multiplyScalar(A))
        .add(lateral);
      destino = posActual.clone().lerp(aterrizaje, k);
      /* El arco levanta el pie PRONTO (potencia 0,55 sobre el seno): si sube
         demasiado despacio, los primeros frames del balanceo tienen el pie
         todavía en el suelo y se ve que patina. */
      destino.y = ALTURA_TOBILLO + Math.pow(Math.sin(Math.PI * k), 0.55) * liftMax;
    }

    /* Si el punto queda más lejos de lo que da la pierna, el pie se queda en el
       suelo lo más cerca posible (patinando lo justo, como una persona que no
       llega): sin esto la IK estiraba la pierna y el pie salía volando. */
    var caderaLocal = this.piernas[lado].cadera.position;
    var caderaMundo = this.pelvis.localToWorld(
      new THREE.Vector3(caderaLocal.x, caderaLocal.y, caderaLocal.z));
    var altCad = caderaMundo.y - destino.y;
    var alcance = Math.sqrt(Math.max(0.01, alcanceUtil * alcanceUtil - altCad * altCad));
    var dxL = destino.x - caderaMundo.x, dzL = destino.z - caderaMundo.z;
    var dhL = Math.hypot(dxL, dzL);
    if (dhL > alcance && dhL > 1e-6) {
      var esc = alcance / dhL;
      destino.x = caderaMundo.x + dxL * esc;
      destino.z = caderaMundo.z + dzL * esc;
    }
    /* A la pelvis */
    var local = this.pelvis.worldToLocal(destino.clone());
    this._piernaHacia(lado, local);
    /* Pie NIVELADO con el suelo y mirando al frente: se compensa la rotación
       que hereda de la rodilla (si no, el pie queda inclinado). */
    var qRodilla = new THREE.Quaternion();
    this.piernas[lado].rodilla.getWorldQuaternion(qRodilla);
    var qGrupo = new THREE.Quaternion();
    this.grupo.getWorldQuaternion(qGrupo);
    this.piernas[lado].pie.quaternion.copy(qRodilla.invert()).multiply(qGrupo);
  }, this);
};

/** Lleva la pala hasta `objetivoMundo` de forma que el CENTRO DE LA CARA
 *  toque el objetivo, no la mano.
 *
 *  Se resuelve en forma cerrada (interseccion de dos circunferencias) en el
 *  marco del torso: primero se decide donde va la MUÑECA (la pala cuelga
 *  hasta el balon con la cara mirando al golpe, girando hacia el brazo solo
 *  si hace falta alcance) y con eso ya se conoce la direccion del antebrazo.
 *  Devuelve datos de control para las pruebas. */
Personaje.prototype._brazoHacia = function (lado, objetivoMundo) {
  var br = this.brazos[lado];
  this.grupo.updateMatrixWorld(true);

  var L1 = P.brazoSup;                 // hombro -> codo
  var L2 = P.antebrazo;                // codo -> muñeca (grupo `mano`)

  var hombro = new THREE.Vector3(
    lado === "der" ? -P.hombroX : P.hombroX, P.hombroY, 0);
  var balon = new THREE.Vector3(objetivoMundo.x, objetivoMundo.y, objetivoMundo.z);
  this.torso.worldToLocal(balon);

  /* Direccion del golpe: hombro -> balon, en el marco del torso. */
  var dir = balon.clone().sub(hombro);
  if (dir.lengthSq() < 1e-9) return { alcanza: false, motivo: "objetivo en el hombro" };
  dir.normalize();

  /* DONDE SE SUJETA LA PALA (Fase 2). `u` va de la muñeca al centro de la
     cara. Naturalmente cae hacia abajo: la pala cuelga hasta el balon y la
     cara (+Z) queda mirando por donde sale. Si con eso la muñeca no llega,
     `u` se gira hacia el propio golpe (pala en linea con el brazo, como al
     estirarse) hasta que entre en el alcance: es el minimo giro que permite
     conectar, y la cara gira entonces lo justo. Antes la pala giraba alrededor
     de su origen y la cara se descolocaba hasta 0,4 m del balon. */
  var abajo = new THREE.Vector3(0, -1, 0);
  var uNat = abajo.clone().sub(dir.clone().multiplyScalar(abajo.dot(dir)));
  if (uNat.lengthSq() < 1e-6) uNat.set(1, 0, 0);
  uNat.normalize();

  /* La muñeca va detras de la cara: 0,30 m de pala mas el tramo de la palma
     (0,10 m del grupo `mano`, en la direccion del brazo). */
  var maxD = L1 + L2 - 0.004, minD = Math.abs(L1 - L2) + 0.004;
  var beta = 0, u = uNat.clone(), mano = balon.clone(), dist = 0;
  for (; beta <= 90.0001; beta += 3) {
    var c = Math.cos(beta * Math.PI / 180), s = Math.sin(beta * Math.PI / 180);
    u = uNat.clone().multiplyScalar(c).add(dir.clone().multiplyScalar(s));
    mano = balon.clone()
      .sub(u.clone().multiplyScalar(0.30))
      .sub(dir.clone().multiplyScalar(0.10));
    dist = mano.clone().sub(hombro).length();
    if (dist <= maxD * 0.98) break;
  }

  /* Cara: perpendicular a `u` y apuntando lo mas posible al golpe. */
  var cara = dir.clone().sub(u.clone().multiplyScalar(dir.dot(u)));
  if (cara.lengthSq() < 1e-6) {
    cara = new THREE.Vector3(0, 1, 0).sub(u.clone().multiplyScalar(u.y));
    if (cara.lengthSq() < 1e-6) cara.set(1, 0, 0);
  }
  cara.normalize();

  /* Codo: interseccion de la circunferencia L1 (hombro) y L2 (muñeca). */
  var eje = mano.clone().sub(hombro);
  var dirM = eje.clone().normalize();
  var d = Math.max(minD, Math.min(maxD, dist));
  var x = (L1 * L1 - L2 * L2 + d * d) / (2 * d);      // pie de la perpendicular
  var h2 = L1 * L1 - x * x;
  var h = h2 > 0 ? Math.sqrt(h2) : 0;

  /* El codo se dobla hacia abajo: el plano de flexion contiene dirM y "abajo". */
  var plano = new THREE.Vector3().crossVectors(dirM, abajo);
  if (plano.lengthSq() < 1e-9) plano.set(1, 0, 0);
  plano.normalize();
  var perp = new THREE.Vector3().crossVectors(plano, dirM).normalize();

  var codo = hombro.clone()
    .add(dirM.clone().multiplyScalar(x))
    .add(perp.clone().multiplyScalar(h));

  var dirBrazo = codo.clone().sub(hombro).normalize();      // hombro -> codo
  var dirAnte = mano.clone().sub(codo).normalize();         // codo -> muñeca

  /* El hombro apunta su (0,-1,0) hacia el codo */
  br.hombro.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dirBrazo);
  /* El codo apunta su (0,-1,0) hacia la muñeca, en el marco del hombro */
  var dirAnteEnHombro = dirAnte.clone().applyQuaternion(
    br.hombro.quaternion.clone().invert());
  br.codo.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dirAnteEnHombro);

  /* La pala, en local: la cara (+Z) sobre `cara` y el mango (-Y) sobre `u`.
     Asi el centro de la cara cae sobre el balon y el mango sigue en la mano:
     la rotacion gira la pala completa, no solo su origen. */
  var ejeY = u.clone().negate();
  var ejeX = new THREE.Vector3().crossVectors(ejeY, cara).normalize();
  var ejeZ = new THREE.Vector3().crossVectors(ejeX, ejeY).normalize();
  var qTorso = new THREE.Quaternion();
  this.torso.getWorldQuaternion(qTorso);
  var qPalaMundo = qTorso.clone().multiply(
    new THREE.Quaternion().setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(ejeX, ejeY, ejeZ)));
  this.grupo.updateMatrixWorld(true);
  var qMano = new THREE.Quaternion();
  br.mano.getWorldQuaternion(qMano);
  br.pala.quaternion.copy(qMano.clone().invert().multiply(qPalaMundo));

  var interior = Math.acos(Math.max(-1, Math.min(1, dirBrazo.dot(dirAnte))));

  return {
    distanciaOriginal: dist, distanciaUsada: d, interior: interior,
    alcanza: dist <= maxD + 1e-6, codo: codo, objetivoTorso: mano
  };
};

/* Distancia desde la muñeca (grupo de la mano) hasta el centro de la cara de
   la pala. La pala cuelga de la mano: -0.10 (mano) -0.40 (cara). */
var P_CARA_DESDE_MANO = 0.50;

/** Centro de la cara de la pala, en coordenadas de MUNDO (que es con lo que se
 *  compara la posicion de la pelota). Es el punto que la IK intenta poner
 *  sobre la pelota: coincide con P_CARA_DESDE_MANO. */
Personaje.prototype.puntoPala = function () {
  var v = new THREE.Vector3();
  this.grupo.updateMatrixWorld(true);
  /* Punto de impacto = centro de la CARA perforada (30 cm por debajo de la
     mano, ver _crearBrazo). Coincide con la malla visible, así que la
     cinemática inversa lleva la cara de la pala al sitio exacto del balón. */
  this.brazos.der.pala.localToWorld(v.set(0, -0.30, 0.0225));
  return v;
};

/** Punto de la mano que sujeta la pala (mundo). */
Personaje.prototype.puntoMano = function () {
  var v = new THREE.Vector3();
  this.grupo.updateMatrixWorld(true);
  this.brazos.der.mano.localToWorld(v.set(0, -P.mano, 0));
  return v;
};

/** Aplica la IK sobre la pose ya calculada, mezclando por peso. */
Personaje.prototype.aplicarIK = function (est) {
  if (!this._ik || !this._impacto) return null;
  var peso = this._ik.peso;
  if (peso <= 0) return null;

  var br = this.brazos.der;
  var qHombroPose = br.hombro.quaternion.clone();
  var qCodoPose = br.codo.quaternion.clone();
  var qPalaPose = br.pala.quaternion.clone();

  var res = this._brazoHacia("der", this._impacto);

  /* OJO: `slerpQuaternions(aq, bq, t)` hace `this.copy(aq).slerp(bq, t)`. Si el
     destino es el propio quaternion, al copiar la pose se pierde el resultado
     de la IK y el brazo se quedaba en la posicion de la pose: con peso 1 la
     pala NO llegaba a la pelota. Se interpolan clones. */
  var qHombroIK = br.hombro.quaternion.clone();
  var qCodoIK = br.codo.quaternion.clone();
  var qPalaIK = br.pala.quaternion.clone();
  br.hombro.quaternion.copy(qHombroPose).slerp(qHombroIK, peso);
  br.codo.quaternion.copy(qCodoPose).slerp(qCodoIK, peso);
  /* La cara de la pala tambien se mezcla: al entrar la IK la cara no salta
     de la pose del golpe (continuidad, Fase 2). */
  br.pala.quaternion.copy(qPalaPose).slerp(qPalaIK, peso);

  res.peso = peso;
  return res;
};

/* ---------- Actualizacion ---------- */

Personaje.prototype.actualizar = function (dt, est) {
  var j = est.jugador;
  var dt2 = dt > 0 ? dt : 1 / 60;
  var pos = j ? { x: j.pos.x, z: j.pos.z } : (est.pos || { x: 0, z: 0 });

  /* --- Velocidad REAL medida sobre la posicion que da el motor --- */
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

  /* --- Deteccion de golpe: `swing` baja a 0 justo al conectar --- */
  var swing = j ? j.swing : 0;
  /* SAQUE (Fase 3): el motor puede poner `tipoGolpe` "saque" con un swing
     residual del golpe anterior; en ese caso el borde normal no se vería, así
     que el arranque del gesto también se detecta por el cambio de tipo. */
  var empiezaSaque = !!(j && swing > 0 && j.tipoGolpe === "saque" &&
                        this._golpeTipo !== "saque");
  if ((swing > 0 && this._swingAnt <= 0 || empiezaSaque) && est.pelota) {
    this._accion = "golpe";
    this._tAccion = 0;
    this._golpeTipo = j.tipoGolpe || "plano";
    var dzj = est.pelota.pos.z - j.pos.z;
    this._ladoGolpe = Math.abs(dzj) < 0.35 ? null : (dzj > 0 ? "derecha" : "reves");

    if (this._golpeTipo === "saque") {
      /* SAQUE: sin impacto fijo ni zancada al arrancar — la pelota está en la
         mano y la recogida la hace la pose de saque. La IK entra en el
         lanzamiento (bloque de fases más abajo) para que la pala siga la
         pelota hasta el contacto. */
      this._impacto = null;
      this._salto = null;
      this._bajada = 0;
      this._posVisual = { x: 0, y: 0, z: 0 };
      this._tContactoSaque = null;
    } else {
      this._impacto = { x: est.pelota.pos.x, y: est.pelota.pos.y, z: est.pelota.pos.z };
      this._lanzarHacia(j, this._impacto);
    }
  }
  this._swingAnt = swing;

  /* --- SAQUE (Fase 3): la pala sigue la pelota mientras se lanza y se queda
     en el punto de contacto al golpearla. La fase la decide el motor con el
     mismo reloj de la secuencia (`j.saqueFase`). --- */
  if (this._accion === "golpe" && this._golpeTipo === "saque" && j && est.pelota) {
    /* SAQUE DE PÁDEL (v0.4.0): la pelota va en la MANO durante la preparación,
       luego cae y bota (física real), y la pala conecta DESPUÉS del bote. La
       cinemática inversa solo actúa en el contacto, sobre el punto real del
       golpe; durante la preparación y la caída la pala la mueve la pose, no la
       pelota que está cayendo. */
    if (j.saqueFase === "contacto") {
      var cs = j.saqueContacto || est.pelota.pos;
      this._impacto = { x: cs.x, y: cs.y, z: cs.z };
      /* La pelota está BAJA (contacto después del bote): el cuerpo se agacha y
         se lanza hacia ella igual que en un golpe normal, o el brazo no llega.
         Medido: sin el agachado la IK se queda a 0,3 m de la pelota. */
      this._lanzarHacia(j, this._impacto);
    } else {
      this._impacto = null;
      this._salto = null;
      this._bajada = 0;
    }
  }

  /* --- FASE 4: la pala persigue a la pelota VIVA durante todo el gesto ---
     El objetivo de la IK y del lanzamiento se recalculan cada frame con la
     posicion real de la pelota, no con la foto del frame en el que empezo el
     swing: es lo que hace que la pala llegue a la pelota en el contacto de
     verdad (`Jugador.enContacto`) en vez de apuntar a un sitio por el que la
     pelota ya paso. */
  if (this._accion === "golpe" && this._golpeTipo !== "saque" && j && est.pelota && swing > 0) {
    this._impacto = { x: est.pelota.pos.x, y: est.pelota.pos.y, z: est.pelota.pos.z };
    this._lanzarHacia(j, this._impacto);
  }

  /* --- Estados de punto --- */
  if (est.celebrando) {
    if (this._accion !== "celebra") { this._accion = "celebra"; this._tAccion = 0; }
  } else if (est.derrotado) {
    if (this._accion !== "derrota") { this._accion = "derrota"; this._tAccion = 0; }
  } else if (this._accion === "celebra" || this._accion === "derrota") {
    this._accion = "espera";
    this._tAccion = 0;
    this._impacto = null;
    this._ik = null;
  }

  if (this._accion === "golpe" && swing <= 0 && this._tAccion > j.swDura) {
    /* FASE 5: seguimiento y recogida reconocibles antes de volver a la
       locomocion. Sin esta fase el brazo pasaba del golpe a andar de golpe. */
    this._accion = "recupera";
    this._tAccion = 0;
    this._ik = null;
    this._salto = null;
    this._bajada = 0;
  }
  if (this._accion === "recupera" && this._tAccion > 0.32) {
    this._accion = "espera";
    this._tAccion = 0;
  }
  if (est.celebrando || est.derrotado) { this._salto = null; this._bajada = 0; }
  this._tAccion += dt2;

  /* --- Ciclo de paso --- */
  /* --- Ciclo de paso: cadencia en PASOS POR SEGUNDO reales ---
     Antes la fase avanzaba a una velocidad arbitraria por FRAME (dt fijo de
     1/60), así que a cualquier fps distinto de 60 los pies se deslizaban: el
     cuerpo se movía a velocidad física pero las piernas ciclaban a otra.
     Ahora la zancada se mide en metros y los pasos salen de la velocidad:
     zancada ≈ 1,0 m andando y 1,9 m corriendo, ciclo = 2 pasos = 2π. */
  var correr = Math.min(1, vel / 5.0);
  var pasos = vel / zancadaPaso(vel);
  this._fase += dt2 * Math.PI * pasos;
  if (this._fase > Math.PI * 2) this._fase -= Math.PI * 2;

  /* --- Frenada: el motor para en seco, así que se detecta por la caída de
     velocidad. El cuerpo se agacha y abre durante ~0,25 s (ver _poseCaminar). */
  var frenar = (vel < this._velAnt * 0.65 && vel < 2.5) ? 1 : 0;
  this._frenada = this._frenada * Math.max(0, 1 - dt2 * 9) + frenar * Math.min(1, dt2 * 9);
  this._velAnt = vel;

  /* --- Bob de pelvis: dos oscilaciones por ciclo (una por apoyo de pie) --- */
  var bobAmp = 0.010 + 0.030 * Math.min(1, vel / 5.0);
  this._bob = Math.cos(this._fase * 2) * bobAmp * (vel > 0.2 ? 1 : 0);

  /* --- Orientacion --- */
  this._orientar(dt2, est, vel, dir);

  /* --- Pose --- */
  var objetivo;
  /* ¿Está en locomoción? (frente a golpe, recuperación o reacción.) */
  var loco = (this._accion !== "golpe" && this._accion !== "recupera" &&
              this._accion !== "celebra" && this._accion !== "derrota");
  if (this._accion === "golpe") objetivo = this._poseGolpe(est);
  else if (this._accion === "recupera") objetivo = this._poseRecupera();
  else if (this._accion === "celebra") objetivo = clonarPose(POSE_CELEBRA);
  else if (this._accion === "derrota") objetivo = clonarPose(POSE_DERROTA);
  else objetivo = this._poseCaminar(vel, dir, this._fase);

  var k = Math.min(1, dt2 * (this._accion === "golpe" ? 26 : 11));
  var pose = mezclarPose(objetivo, this._postura, k);
  this._postura = pose;
  this._aplicarPose(pose);

  /* --- Posicion: la del motor, mas el lanzamiento y la bajada (visuales).
        La fisica sigue usando `jugador.pos`: esto solo se ve.
        Se coloca ANTES de la IK porque la cinematica inversa mide la distancia
        real entre el hombro y la pelota: si se moviese despues, el brazo se
        calcularia con el cuerpo en el sitio viejo y no llegaba. --- */
  var sx = (this._salto ? this._salto.x : 0) + pose.estiron.x;
  var sz = (this._salto ? this._salto.z : 0) + pose.estiron.z;
  var sy = this._bajada || 0;
  this._posVisual = this._posVisual || { x: 0, z: 0, y: 0 };
  /* En el frame del impacto el lanzamiento ya esta aplicado (se puso al
     detectarlo); aqui solo se suaviza la vuelta a la posicion normal. */
  if (this._accion === "golpe") {
    this._posVisual.x = sx;
    this._posVisual.z = sz;
    this._posVisual.y = sy;
  } else {
    this._posVisual.x += (sx - this._posVisual.x) * Math.min(1, dt2 * 22);
    this._posVisual.z += (sz - this._posVisual.z) * Math.min(1, dt2 * 22);
    this._posVisual.y += (sy - this._posVisual.y) * Math.min(1, dt2 * 14);
  }
  this.grupo.position.set(pos.x + this._posVisual.x, -this._posVisual.y, pos.z + this._posVisual.z);

  /* --- Orientacion (otra vez, ya con el cuerpo colocado: la IK la usa) --- */
  this._orientar(dt2, est, vel, dir);

  /* --- IK del brazo de la pala sobre la pose final --- */
  this._resIK = this.aplicarIK(est);

  /* --- PIES PLANTADOS (v0.4.2) ---
     Solo al desplazarse: en golpe, recuperación o celebración las piernas las
     manda la pose (el gesto necesita pisar fuerte, no un ciclo de paso). */
  if (loco && vel >= 0.3) this._piesPaso(dt2, vel, dir);

  /* --- Cabeza: MIRA A LA PELOTA (v0.4.1) ---
     Un jugador de pádel no deja de seguirla con la vista. Antes la cabeza solo
     obedecía a la pose, así que los personajes miraban al frente mientras la
     pelota se iba. Se añade el giro sobre la pose, con límites y suavizado
     (mismo estilo que el resto de la animación, dependiente del dt real). */
  if (est.pelota && this._accion !== "celebra" && this._accion !== "derrota") {
    this.grupo.updateMatrixWorld(true);
    _tmp.copy(est.pelota.pos);
    this.grupo.worldToLocal(_tmp);
    var yawPel = Math.atan2(_tmp.x, Math.max(0.25, _tmp.z));
    var pitchPel = Math.atan2(_tmp.y - 1.35, Math.max(0.4, Math.hypot(_tmp.x, _tmp.z)));
    yawPel = Math.max(-0.7, Math.min(0.7, yawPel));
    pitchPel = Math.max(-0.45, Math.min(0.45, pitchPel));
    var kC = Math.min(1, dt2 * 9);
    this._cuelloY = (this._cuelloY || 0) + (yawPel - (this._cuelloY || 0)) * kC;
    this._cuelloX = (this._cuelloX || 0) + (pitchPel - (this._cuelloX || 0)) * kC;
  } else {
    var kC2 = Math.min(1, dt2 * 6);
    this._cuelloY = (this._cuelloY || 0) * (1 - kC2);
    this._cuelloX = (this._cuelloX || 0) * (1 - kC2);
  }
  this.cuello.rotation.y += this._cuelloY || 0;
  this.cuello.rotation.x += this._cuelloX || 0;
};

Personaje.prototype._orientar = function (dt, est, vel, dir) {
  var obj = this._angulo;
  var j = est.jugador;
  /* OJO con el atan2: `grupo.rotation.y = θ` hace que el +Z LOCAL del modelo
     (que es su frente) apunte a (sin θ, cos θ) en el mundo. Así que para mirar
     hacia (dx, dz) hay que usar atan2(dx, dz). Con atan2(dz, dx) —que es lo que
     había aquí— el personaje se quedaba PERPENDICULAR a la pelota: girado 90°,
     andando de lado. Corregido en v0.4.2. */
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

Personaje.prototype.setControlado = function (v) {
  this.controlado = !!v;
  this.halo.visible = !!v;
};

/** Estado legible del personaje (para pruebas y depuracion). */
Personaje.prototype.info = function () {
  var piezas = 0, articulaciones = 0;
  var raiz = this.grupo;
  raiz.traverse(function (o) {
    if (o.isMesh) piezas++;
    if (o.isGroup && o !== raiz) articulaciones++;
  });
  return {
    nombre: this.nombre,
    equipo: this.equipo,
    altura: this.altura,
    accion: this._accion,
    velocidad: this._vel,
    golpe: this._golpeTipo,
    lado: this._ladoGolpe,
    /* Piezas = mallas del cuerpo completo; articulaciones = grupos moviles */
    piezas: piezas,
    articulaciones: articulaciones,
    alcanza: this._resIK ? this._resIK.alcanza : null
  };
};

/* Los colores de pala y de equipación se exportan también para `Humano.js`
   (los personajes con malla real usan la misma pala y la misma ropa), sin
   cambiar nada del procedural. */
export {
  Personaje, P, EQUIPACION, DETALLE_JUGADOR, PIELES, PELOS,
  COLORES_PALA, COLOR_MARCO, COLOR_GRAPA,
  POSES_GOLPE, agujerosPala, limpiarCacheGeometrias
};
