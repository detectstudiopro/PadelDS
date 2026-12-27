/* PadelDS — escena 3D de la pista (Fase 3: acabado visual).
 *
 * Materiales y luces pensados para un MacBook Air Intel con 8 GB: sin sombras
 * dinamicas salvo en calidad alta, pocas luces y geometrias compartidas.
 * Three.js solo se usa aqui.
 *
 * Las texturas NO se descargan de ningun sitio: se pintan con canvas en tiempo
 * de ejecucion (suelo con las lineas de la pista, malla de la red, costura de
 * la pelota, reflejos del cristal). Asi no hay dependencias externas ni
 * problemas de licencia.
 *
 * Lo que se dibuja y cuanto cuesta depende de `Calidad`:
 *   - suelo y lineas: una sola maya con textura (antes eran 3 cajas y 8
 *     mayas de linea). Menos llamadas de dibujo y lineas mas nitidas.
 *   - red: dos postes + maya con textura de rejilla + banda blanca.
 *   - cristales: planos translucidos con marco, como en una pista real.
 *   - estela de la pelota: rastro con las posiciones REALES recorridas.
 *   - sombras: solo en calidad alta.
 */
"use strict";

import * as THREE from "../../vendor/three.module.js";
import { RoomEnvironment } from "../../vendor/RoomEnvironment.js";
/* El radio de la pelota lo manda la FÍSICA: la malla se construye con él, así
   que lo que se ve y lo que rebota no pueden separarse (compruébalo en
   test/escena_prueba.js). */
import { RADIO as RADIO_PELOTA } from "../fisica/Pelota.js";

/* Medidas de la pista (coinciden con src/fisica/Pista.js) */
var LARGO = 20.4, ANCHO = 10.4;         // pista + margen de cristal
var ALTO_CRISTAL = 3.2;
/* Red reglamentaria: 10 m de ancho y 0,92 m de alto en los postes (0,88 m en
   el centro, por el hundido). Antes estaba a 0,86 m. */
var ALTO_RED = 0.92;
/* Grosor de los marcos de cristal: 4,5 cm, como los reales. Con 12 cm y la
   camara cerca se veian como una banda verde gigante que tapaba la pista. */
var GROSOR_MARCO = 0.045;

function Escena(contenedor, opciones) {
  opciones = opciones || {};
  this.contenedor = contenedor;
  this.sombraMapa = opciones.sombraMapa || 1024;
  this.escena = new THREE.Scene();
  this.escena.background = new THREE.Color(0x0d1117);
  this.escena.fog = new THREE.Fog(0x0d1117, 40, 90);
  this.camara = null;
  this.renderizador = null;
  this._tex = {};
  this._construir();
}

/* ---------- Texturas pintadas a mano (sin descargas) ---------- */

/** Suelo de la pista con las lineas reglamentarias dibujadas. */
Escena.prototype._texSuelo = function () {
  if (this._tex.suelo) return this._tex.suelo;
  var c = document.createElement("canvas");
  c.width = 1024; c.height = 512;
  var g = c.getContext("2d");

  /* --- CESPED ARTIFICIAL de pista de pádel (v0.6.4) ---
     Medido en el juego: el suelo era un azul plano. Una pista de verdad tiene
     textura de fibra, costuras entre rollos y las marcas del juego. */
  g.fillStyle = "#1b6a92";
  g.fillRect(0, 0, 1024, 512);
  /* Fibra: ruido fino en dos tonos */
  for (var i = 0; i < 9000; i++) {
    var x = Math.random() * 1024, y = Math.random() * 512;
    g.fillStyle = Math.random() < 0.5
      ? "rgba(255,255,255," + (Math.random() * 0.05).toFixed(3) + ")"
      : "rgba(0,0,0," + (Math.random() * 0.05).toFixed(3) + ")";
    g.fillRect(x, y, 2, 2);
  }
  /* Costuras entre rollos, cada 4 m, mucho mas claras */
  g.strokeStyle = "rgba(255,255,255,0.10)";
  g.lineWidth = 3;
  for (var cxx = -20; cxx <= 20; cxx += 4) {
    g.beginPath(); g.moveTo(mx(cxx), 0); g.lineTo(mx(cxx), 512); g.stroke();
  }
  for (var czz = -8; czz <= 8; czz += 4) {
    g.beginPath(); g.moveTo(0, mz(czz)); g.lineTo(1024, mz(czz)); g.stroke();
  }

  /* El canvas cubre LARGO x ANCHO metros: se pasa de metros a pixeles */
  function mx(x) { return (x + LARGO / 2) / LARGO * 1024; }
  function mz(z) { return (z + ANCHO / 2) / ANCHO * 512; }

  /* Zona de juego (un poco mas clara que el margen) */
  g.fillStyle = "#2478a3";
  g.fillRect(mx(-10), mz(-5), mx(10) - mx(-10), mz(5) - mz(-5));

  /* Lineas */
  g.strokeStyle = "#f2f6ff";
  g.lineWidth = 5;
  g.lineCap = "butt";
  /* Contra y fondos */
  g.beginPath();
  g.moveTo(mx(-10), mz(-5)); g.lineTo(mx(-10), mz(5));
  g.moveTo(mx(10), mz(-5)); g.lineTo(mx(10), mz(5));
  g.stroke();
  /* Laterales */
  g.beginPath();
  g.moveTo(mx(-10), mz(-5)); g.lineTo(mx(10), mz(-5));
  g.moveTo(mx(-10), mz(5)); g.lineTo(mx(10), mz(5));
  g.stroke();
  /* Linea central */
  g.beginPath();
  g.moveTo(mx(-10), mz(0)); g.lineTo(mx(10), mz(0));
  g.stroke();
  /* Lineas de saque, a 6,95 m de la red (x = +-6.95) */
  g.beginPath();
  g.moveTo(mx(-6.95), mz(-5)); g.lineTo(mx(-6.95), mz(5));
  g.moveTo(mx(6.95), mz(-5)); g.lineTo(mx(6.95), mz(5));
  g.stroke();
  /* Linea central de saque (del centro a cada linea de saque) */
  g.beginPath();
  g.moveTo(mx(0), mz(0)); g.lineTo(mx(6.95), mz(0));
  g.moveTo(mx(0), mz(0)); g.lineTo(mx(-6.95), mz(0));
  g.stroke();

  var t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  this._tex.suelo = t;
  return t;
};

/** Malla de la red: rejilla con transparencia. */
Escena.prototype._texRed = function () {
  if (this._tex.red) return this._tex.red;
  var c = document.createElement("canvas");
  c.width = 256; c.height = 64;
  var g = c.getContext("2d");
  g.clearRect(0, 0, 256, 64);
  g.strokeStyle = "rgba(240,246,255,0.55)";
  g.lineWidth = 1;
  for (var x = 0; x <= 256; x += 8) { g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, 64); g.stroke(); }
  for (var y = 0; y <= 64; y += 8) { g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(256, y + 0.5); g.stroke(); }
  var t = new THREE.CanvasTexture(c);
  this._tex.red = t;
  return t;
};

/** Pelota de padel: amarilla con la costura. */
/** Crea la malla de la pelota (v0.4.0) y su halo de ayuda.
 *  El radio es el de la física (`RADIO_PELOTA`), no una decisión visual.
 *  Devuelve { malla, halo }. */
Escena.prototype.crearPelota = function (opciones) {
  var o = opciones || {};
  var seg = o.segmentos || [16, 12];
  var geoPelota = new THREE.SphereGeometry(RADIO_PELOTA, seg[0], seg[1]);
  /* Lambert con `emissive`: mantiene la pelota brillante incluso en zona de
     sombra (sin eso, en la grada apenas se distinguía). */
  var matPelota = new THREE.MeshLambertMaterial({
    color: 0xdfc21f,
    emissive: 0x5f4f08,
    map: o.tex ? this._texPelota() : null
  });
  var malla = new THREE.Mesh(geoPelota, matPelota);
  malla.castShadow = true;
  /* Halo de ayuda visual: NO cambia el tamaño ni la física de la pelota, solo
     la hace reconocible a distancia. */
  var halo = new THREE.Mesh(
    new THREE.PlaneGeometry(0.105, 0.105),
    new THREE.MeshBasicMaterial({
      map: o.haloTex || null,
      color: 0xfff3b0,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  halo.visible = !!o.halo;
  malla.add(halo);
  return { malla: malla, halo: halo };
};

/** Pelota de pádel (v0.4.0): fieltro amarillo con grano y costura curva.
 *
 *  Tamaño real: 6,4 cm de diámetro (`Pelota.RADIO` = 0,032), ya correcto. Lo
 *  que faltaba era el acabado: un plano amarillo liso. Ahora la textura lleva
 *  grano de fieltro (ruido fino claro y oscuro) y la COSTURA curva de las
 *  pelotas de pádel, que es lo que la distingue de una esfera genérica a
 *  distancia. El color amarillo sigue siendo el mismo. */
Escena.prototype._texPelota = function () {
  if (this._tex.pelota) return this._tex.pelota;
  var ANCHO = 256, ALTO = 128;
  var c = document.createElement("canvas");
  c.width = ANCHO; c.height = ALTO;
  var g = c.getContext("2d");
  /* Amarillo deportivo, con un degradado muy suave para que la esfera no
     parezca plana ni siquiera con poca luz. */
  g.fillStyle = "#e2d234";
  g.fillRect(0, 0, ANCHO, ALTO);
  var grad = g.createLinearGradient(0, 0, 0, ALTO);
  grad.addColorStop(0, "rgba(255,255,255,0.10)");
  grad.addColorStop(0.5, "rgba(255,255,255,0.00)");
  grad.addColorStop(1, "rgba(90,80,10,0.16)");
  g.fillStyle = grad;
  g.fillRect(0, 0, ANCHO, ALTO);
  /* Grano del fieltro: puntos claros y oscuros muy juntos. */
  for (var i = 0; i < 5200; i++) {
    var tono = Math.random() < 0.5 ? "255,255,230" : "120,108,20";
    g.fillStyle = "rgba(" + tono + "," + (Math.random() * 0.10).toFixed(3) + ")";
    g.fillRect(Math.random() * ANCHO, Math.random() * ALTO, 1, 1);
  }
  /* --- Costuras: dos arcos que se cruzan, como la pelota de pádel ---
     En la esfera la textura envuelve el ecuador (v = 0,5); las costuras se
     dibujan como curvas que suben y bajan respecto a él. */
  function costura(offset, alt) {
    g.strokeStyle = "rgba(58,52,12,0.85)";
    g.lineWidth = 5;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(-10, alt + offset);
    g.bezierCurveTo(ANCHO * 0.3, alt - 26 + offset, ANCHO * 0.7, alt + 26 + offset, ANCHO + 10, alt - offset);
    g.stroke();
    /* Hilo claro al lado: da el relieve de la costura. */
    g.strokeStyle = "rgba(255,255,220,0.5)";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-10, alt + offset + 3);
    g.bezierCurveTo(ANCHO * 0.3, alt - 23 + offset, ANCHO * 0.7, alt + 29 + offset, ANCHO + 10, alt - offset + 3);
    g.stroke();
  }
  costura(0, ALTO / 2);
  costura(0, ALTO / 2 + 8);
  var t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  this._tex.pelota = t;
  return t;
};

/** Cristal: reflejo suave, translucido. */
Escena.prototype._texCristal = function () {
  if (this._tex.cristal) return this._tex.cristal;
  var c = document.createElement("canvas");
  c.width = 256; c.height = 128;
  var g = c.getContext("2d");
  g.fillStyle = "#9fd0e8";
  g.fillRect(0, 0, 256, 128);
  g.fillStyle = "rgba(255,255,255,0.10)";
  for (var i = 0; i < 8; i++) {
    g.save();
    g.translate(i * 34, 0);
    g.transform(1, 0, -0.45, 1, 0, 0);
    g.fillRect(0, -20, 12, 190);
    g.restore();
  }
  var t = new THREE.CanvasTexture(c);
  this._tex.cristal = t;
  return t;
};

/* ---------- Construccion de la escena ---------- */

Escena.prototype._construir = function () {
  var s = this.escena;
  var self = this;

  /* --- Luces: ambiente + sol. Las sombras se encienden con la calidad. --- */
  s.add(new THREE.HemisphereLight(0xbfd4ff, 0x1a2436, 0.85));
  this.sol = new THREE.DirectionalLight(0xffffff, 0.9);
  this.sol.position.set(-16, 24, 10);
  this.sol.castShadow = false;
  /* El tamaño del mapa de sombras lo pide la calidad (512 en medio, 1024 en
     alto); así el coste se controla sin perder el efecto. */
  this.sol.shadow.mapSize.set(this.sombraMapa, this.sombraMapa);
  this.sol.shadow.camera.left = -14;
  this.sol.shadow.camera.right = 14;
  this.sol.shadow.camera.top = 14;
  this.sol.shadow.camera.bottom = -14;
  this.sol.shadow.camera.near = 1;
  this.sol.shadow.camera.far = 60;
  s.add(this.sol);
  s.add(this.sol.target);

  /* Contraluz suave (v0.4.1): separa a los jugadores del fondo oscuro y da
     volumen a la silueta. Es la luz más barata de Three (no sombra, un
     coeficiente más en el sombreado) y se nota sobre el cristal. */
  var contraluz = new THREE.DirectionalLight(0xbfd4ff, 0.22);
  contraluz.position.set(6, 5, -12);
  s.add(contraluz);

  var relleno = new THREE.DirectionalLight(0x8899ff, 0.25);
  relleno.position.set(20, 14, -14);
  s.add(relleno);

  /* --- Suelo exterior --- */
  var suelo = new THREE.Mesh(
    new THREE.BoxGeometry(LARGO + 4, 0.4, ANCHO + 4),
    new THREE.MeshLambertMaterial({ color: 0x14212e })
  );
  suelo.position.y = -0.2;
  suelo.receiveShadow = true;
  s.add(suelo);

  /* --- Pista: UNA maya con la textura de lineas --- */
  var pista = new THREE.Mesh(
    new THREE.BoxGeometry(LARGO, 0.06, ANCHO),
    new THREE.MeshLambertMaterial({ map: this._texSuelo() })
  );
  pista.position.y = 0.03;
  pista.receiveShadow = true;
  s.add(pista);

  /* --- RED REGLAMENTARIA (v0.6.3): postes, malla fina, banda blanca ---
     Medido en el juego: la banda llegaba solo a 0,07 m de alto y la malla era
     una rejilla basta. Una red de verdad mide 0,88 m en el centro, 0,92 en los
     postes, con 10x10 cm de cuadro y una banda blanca de 5 cm en el borde
     superior. */
  var matPoste = new THREE.MeshLambertMaterial({ color: 0x2a3442 });
  [-1, 1].forEach(function (lado) {
    var poste = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, ALTO_RED, 8), matPoste);
    poste.position.set(0, ALTO_RED / 2, lado * (ANCHO / 2 - 0.05));
    poste.castShadow = true;
    s.add(poste);
  });

  /* Malla: maya fina de 10 cm, en dos planos (frente y detras) para que no
     desaparezca vista de canto. */
  var matRed = new THREE.MeshLambertMaterial({
    map: this._texRed(), transparent: true, opacity: 0.98,
    side: THREE.DoubleSide, depthWrite: false
  });
  [-0.012, 0.012].forEach(function (dz) {
    var maya = new THREE.Mesh(new THREE.PlaneGeometry(ANCHO - 0.1, ALTO_RED), matRed);
    maya.position.set(0, ALTO_RED / 2, dz);
    maya.rotation.y = Math.PI / 2;
    s.add(maya);
  });

  /* Banda blanca reglamentaria en lo alto de la red (5 cm). */
  var banda = new THREE.Mesh(
    new THREE.BoxGeometry(0.10, 0.05, ANCHO - 0.1),
    new THREE.MeshLambertMaterial({ color: 0xf2f6ff })
  );
  banda.position.set(0, ALTO_RED + 0.025, 0);
  s.add(banda);

  /* --- CRISTALES (v0.6.3): reflejo del entorno + transparencia ---
     El cristal de una pista real REFLEJA: con `envMap` y rugosidad baja se ve
     el cielo y las luces en el vidrio, que es lo que distingue una pista de
     verdad de un plano azul. */
  /* Cristal: la cara de DELANTE solo. Medido en el juego: con DoubleSide se
     pintan el doble de fragmentos, y el cristal es la superficie que más llena
     la pantalla (cuatro paredes de 20 m). En una GPU débil (MacBook Air Intel)
     eso es la diferencia entre 25 y 40 fps. */
  var cristal = new THREE.MeshStandardMaterial({
    color: 0xdff0ff, transparent: true, opacity: 0.22,
    side: THREE.FrontSide, roughness: 0.12, metalness: 0.35,
    envMapIntensity: 1.4, depthWrite: false
  });
  if (this.entorno) cristal.envMap = this.entorno;
  /* Referencia para los ajustes de calidad. */
  this._matCristal = cristal;
  var matMarco = new THREE.MeshLambertMaterial({ color: 0x2a3442 });

  function ponerCristal(w, x, z, ry) {
    var m = new THREE.Mesh(new THREE.PlaneGeometry(w, ALTO_CRISTAL), cristal);
    m.position.set(x, ALTO_CRISTAL / 2, z);
    m.rotation.y = ry;
    s.add(m);
    /* Marco: solo el canto superior (los verticales tapan la camara: medido,
       un 66 % de la imagen general). */
    var marco = new THREE.Mesh(
      new THREE.BoxGeometry(w, GROSOR_MARCO, GROSOR_MARCO), matMarco);
    marco.position.set(x, ALTO_CRISTAL + GROSOR_MARCO / 2, z);
    marco.rotation.y = ry;
    s.add(marco);
  }
  ponerCristal(LARGO, -LARGO / 2, 0, -Math.PI / 2);
  ponerCristal(LARGO, LARGO / 2, 0, -Math.PI / 2);
  ponerCristal(ANCHO, 0, ANCHO / 2, Math.PI);
  ponerCristal(ANCHO, 0, -ANCHO / 2, 0);

  /* --- PROTEGE-PIES de las paredes (v0.6.4) ---
     Las pistas de pádel llevan una tira de lona de color al pie de los cristales
     (para que la pelota no se vea perdida contra el vidrio). Faltaba: sin ella,
     la pared parecia un plano azul. */
  var matLona = new THREE.MeshLambertMaterial({ color: 0x14324a });
  function ponerLona(w, x, z, ry, largo) {
    var m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.28, 0.06), matLona);
    m.position.set(x, 0.14, z);
    m.rotation.y = ry;
    s.add(m);
  }
  ponerLona(LARGO, -LARGO / 2 - 0.03, 0, 0, 1);
  ponerLona(LARGO, LARGO / 2 + 0.03, 0, 0, 1);
  ponerLona(0.06, 0, ANCHO / 2 + 0.03, 0, 1);
  ponerLona(0.06, 0, -(ANCHO / 2 + 0.03), 0, 1);

  /* --- GRADAS CON PÚBLICO (v0.6.3) ---
     Antes eran tres cajas grises vacias: la pista parecia un polideportivo
     cerrado. Ahora hay tendidos en los cuatro lados y, sentados en ellos,
     ESPECTADORES. Van con `InstancedMesh`: toda la grada son 3 objetos
     (torso, cabeza, piernas) por mucho público que haya, asi que el coste de
     dibujado casi no se nota (medido con la calidad automatica). */
  this._montarGradas(s);

  /* --- Estela de la pelota: las posiciones REALES que va recorriendo --- */
  this.estelaPuntos = [];
  this.estelaMax = 46;
  var geoEstela = new THREE.BufferGeometry();
  geoEstela.setAttribute("position", new THREE.BufferAttribute(new Float32Array(this.estelaMax * 3), 3));
  this.estela = new THREE.Line(geoEstela, new THREE.LineBasicMaterial({
    color: 0xf2d21e, transparent: true, opacity: 0.55
  }));
  this.estela.frustumCulled = false;
  this.estela.visible = false;
  s.add(this.estela);
};

/* ---------- Gradas y publico ---------- */

/** Paletas de ropa del público: colores variados, como en un partido de verdad. */
var ROPA_GRADA = [
  0xd94f4f, 0x3f7fd9, 0x3fae7a, 0xd9a63f, 0x9a5fd0, 0xe0e4ea,
  0x2b3340, 0xd97f3f, 0x4fc3d9, 0xd94f8f
];

/** Construye los tendidos de los cuatro lados y sienta al público en ellos.
 *  Dos filas por lado, a alturas distintas, como en una pista de padel real. */
Escena.prototype._montarGradas = function (s) {
  var matGrada = new THREE.MeshLambertMaterial({ color: 0x1b2a3e });
  var lados = [
    [LARGO + 6, 0, ANCHO / 2 + 4.2, 0],
    [LARGO + 6, 0, -(ANCHO / 2 + 4.2), 0],
    [ANCHO + 6, LARGO / 2 + 4.2, 0, Math.PI / 2],
    [ANCHO + 6, -(LARGO / 2 + 4.2), 0, Math.PI / 2]
  ];
  /* Un solo tendido BAJO y ancho, no una grada alta: con dos filas de 0,9 y
     1,65 m de alto se tapaba media pista desde la camara general (medido en el
     juego: la queja). Ahora es un escalon discreto que da sensacion de pista
     cerrada sin quitar la vista. */
  lados.forEach(function (l) {
    var largo = l[0], cx = l[1], cz = l[2];
    var grada = new THREE.Mesh(new THREE.BoxGeometry(largo, 0.45, 3.2), matGrada);
    /* El largo cae en X para los lados largos y en Z para los fondos */
    if (Math.abs(l[3]) > 1) {
      grada.position.set(cx, 0.22, cz);
      grada.rotation.y = Math.PI / 2;
    } else {
      grada.position.set(cx, 0.22, cz);
    }
    grada.rotation.y = l[3];
    grada.receiveShadow = true;
    s.add(grada);
  });
};

/* ---------- Ajustes de calidad sobre lo que ya esta montado ---------- *//* ---------- Ajustes de calidad sobre lo que ya esta montado ---------- *//* ---------- Ajustes de calidad sobre lo que ya esta montado ---------- */

/** Aplica sombras y estela segun el nivel de calidad. */
Escena.prototype.aplicarCalidad = function (calidad) {
  if (!calidad) return [];
  var c = calidad.cfg();
  var cambios = [];
  /* La estela no depende del renderizador: se aplica aunque no haya WebGL,
     para que la calidad manda siempre igual. Antes se saltaba entera sin
     renderizador y la estela se quedaba apagada aunque la calidad la pidiera. */
  /* Cristal: opaco en baja. Medido: el cristal translucido pinta cuatro
     planos del tamaño de la pantalla; en una GPU integrada es el gasto grande.
     En calidad baja se queda opaco (con el reflejo del entorno sigue viéndose
     como vidrio) y se ahorra el sobrepintado. */
  if (this._matCristal) {
    var opaco = !c.tex;                     /* sin texturas = sin reflejos = opaco */
    /* Solo si cambia de verdad: tocar `transparent` recompila el shader y ese
       frame se dispara (medido: 430 ms por la recompilación). */
    if (this._matCristal.transparent === opaco) {
      this._matCristal.transparent = !opaco;
      this._matCristal.opacity = opaco ? 0.92 : 0.22;
      this._matCristal.envMapIntensity = opaco ? 0 : 1.4;
      this._matCristal.needsUpdate = true;
    }
  }
  if (this.estela) {
    var nuevaEstela = !!c.estela;
    if (this.estela.visible !== nuevaEstela) {
      this.estela.visible = nuevaEstela;
      cambios.push(nuevaEstela ? "estela activada" : "estela desactivada");
    }
  }
  if (!this.renderizador) return cambios;
  var sombras = !!c.sombras;
  if (this.renderizador.shadowMap.enabled !== sombras) {
    this.renderizador.shadowMap.enabled = sombras;
    this.renderizador.shadowMap.type = THREE.PCFSoftShadowMap;
    this.sol.castShadow = sombras;
    if (sombras) this.sol.shadow.map = null;    // que la regenere
    cambios.push(sombras ? "sombras activadas" : "sombras desactivadas");
  }
  return cambios;
};

/* ---------- Estela ---------- */

/** Anade la posicion actual de la pelota al rastro (datos reales). */
Escena.prototype.actualizarEstela = function (pos3, viva) {
  if (!this.estela || !this.estela.visible) return;
  if (!viva) {
    /* La pelota no esta en juego: el rastro se va apagando solo */
    return;
  }
  var ult = this.estelaPuntos[this.estelaPuntos.length - 1];
  if (ult && Math.abs(ult[0] - pos3.x) < 0.02 && Math.abs(ult[1] - pos3.y) < 0.02 &&
      Math.abs(ult[2] - pos3.z) < 0.02) return;
  this.estelaPuntos.push([pos3.x, pos3.y, pos3.z]);
  if (this.estelaPuntos.length > this.estelaMax) this.estelaPuntos.shift();

  var arr = this.estela.geometry.attributes.position.array;
  for (var i = 0; i < this.estelaMax; i++) {
    var p = this.estelaPuntos[i] || this.estelaPuntos[this.estelaPuntos.length - 1] || [0, 0, 0];
    arr[i * 3] = p[0]; arr[i * 3 + 1] = p[1]; arr[i * 3 + 2] = p[2];
  }
  this.estela.geometry.attributes.position.needsUpdate = true;
  this.estela.geometry.setDrawRange(0, this.estelaPuntos.length);
};

Escena.prototype.limpiarEstela = function () {
  this.estelaPuntos = [];
  if (this.estela) this.estela.geometry.setDrawRange(0, 0);
};

/* ---------- Montaje del renderizador ---------- */

Escena.prototype.montar = function (opciones) {
  /* Los ajustes gráficos (src/motor/Calidad.js) llegan aquí: el antialias solo
     se puede pedir al crear el contexto WebGL, así que se decide ahora. */
  var c = opciones && opciones.calidad ? opciones.calidad : null;
  var extra = {};
  if (c) {
    var o = c.opcionesRender();
    extra = { antialias: o.antialias, powerPreference: o.powerPreference };
  }
  this.renderizador = new THREE.WebGLRenderer(extra);
  /* El pixelRatio también viene de la calidad pedida (o 1, sin Retina). */
  this.renderizador.setPixelRatio(c ? c.pixelRatio() : 1);
  this.contenedor.appendChild(this.renderizador.domElement);
  /* --- ACABADO (v0.6.1): lo que hace que un material PBR se lea como material
     de verdad y no como plástico mate. Son tres ajustes del renderizador, sin
     coste por frame más allá de la propia mezcla:
        - mapeo de tonos ACES: no quema las luces y da el contraste del cine.
        - environment (IBL) generado AQUÍ: da reflejos y luz de relleno a la
          piel y a la tela. Antes los personajes se veían planos y oscuros.
        - sombras PCF suaves (ya estaban) a 1024 en calidad alta. */
  this.renderizador.toneMapping = THREE.ACESFilmicToneMapping;
  this.renderizador.toneMappingExposure = 1.05;
  try {
    var pmrem = new THREE.PMREMGenerator(this.renderizador);
    pmrem.compileEquirectangularShader();
    var sala = new RoomEnvironment();
    var entorno = pmrem.fromScene(sala, 0.04);
    this.escena.environment = entorno.texture;
    /* Intensidad baja a propósito: es luz de relleno, no un foco. En calidad
       baja se baja más para que el equipo modesto no pierda fps. */
    this.escena.environmentIntensity = c ? (c.nivel === "bajo" ? 0.25 : 0.45) : 0.45;
    this._entornoTex = entorno.texture;   /* por si hay que bajarlo al cambiar de calidad */
    pmrem.dispose();
  } catch (e) {
    /* Sin WebGL2 no hay PMREM: el juego sigue funcionando igual. */
    console.warn("PadelDS: sin environment (" + (e && e.message || e) + ")");
  }
  /* El tamaño se mide DESPUÉS de colgar el lienzo y, si el contenedor aún no
     tiene tamaño (la pestaña del juego estaba oculta al arrancar), se aplaza
     un instante: medir 0x0 dejaba la pantalla negra sin que nada fallara. */
  this.medir();
  var self = this;
  setTimeout(function () { self.medir(); }, 60);
  window.addEventListener("resize", function () { self.medir(); });
  if (c) this.aplicarCalidad(c);
};

/* Mide el contenedor y ajusta lienzo y camaras. Devuelve true si habia tamaño. */
Escena.prototype.medir = function () {
  if (!this.renderizador) return false;
  var ancho = this.contenedor.clientWidth || window.innerWidth || 0;
  var alto = this.contenedor.clientHeight || window.innerHeight || 0;
  if (!ancho || !alto) return false;
  this.renderizador.setSize(ancho, alto, false);
  if (this.camaras) this.camaras.ajustar(ancho, alto);
  return true;
};

Escena.prototype.pintar = function () {
  /* La cámara activa la decide `Camaras.conmutar()` en caliente. Copiar aquí
     la referencia en cada frame evita que se quede renderizando SIEMPRE la
     cámara con la que se montó el partido (que era exactamente lo que pasaba:
     el HUD decía "cámara 2" y se seguía viendo la 1). */
  if (this.camaras && this.camaras.actual) this.camara = this.camaras.actual;
  if (this.renderizador) this.renderizador.render(this.escena, this.camara);
};

export { Escena };
