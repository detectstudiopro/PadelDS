/* PadelDS — cámaras. Tres vistas conmutables en caliente, siguiendo al jugador
 * y a la pelota. Sin movimientos bruscos: la posición y la orientación se
 * suavizan siempre, y al cambiar de cámara se interpolan las dos, así que nada
 * da saltos ni teletransporta.
 *
 * Medidas de la pista que condicionan estas cámaras (src/fisica/Pista.js y lo
 * que se dibuja en src/motor/Escena.js):
 *   - cristales de fondo en x = ±10.2 y laterales en z = ±5.2, de 3.2 m de alto.
 *   - red de 0.86 m en x = 0. grada de 1.6 m entre z = 6.5 y 9.5.
 * Ninguna cámara se coloca dentro de un objeto: las vistas 1 y 3 están quietas
 * en sitios despejados (a 7.5 m y 9 m, por encima del cristal y de la red) y la
 * vista 2 escolta al jugador por dentro del campo, a más altura que el cristal
 * (3.4 m) y sin acercarse a ninguna pared.
 */
"use strict";

import * as THREE from "../../vendor/three.module.js";

/* Las tres vistas.
 *   base:    posición de partida (la que se ve al conmutar, ya quieta).
 *   ancla:   punto de la pista al que miran de base. "blanda" se acerca un poco
 *            a la pelota (así la siguen sin llegar a darse la vuelta);
 *            "jugador" es un punto por delante del jugador que controlamos.
 *   pan:     cuántos grados pueden girar desde el ancla para seguir a la pelota
 *            antes de dejar de hacerlo. Con 45-55° la vista nunca se da la
 *            vuelta (el producto escalar con el vector al centro de la pista
 *            no baja de 0,44).
 *   kPos/kDir: constante de suavizado (1/s) de la posición y de la orientación.
 *   rapido/umbral: si la pelota se está saliendo del encuadre, la orientación
 *            se suaviza `rapido` veces más rápido para no perderla. */
var VISTAS = [
  { /* 1 · general: detras del cristal de fondo, viendo la pista ENTERA.
        Historial: estaba en x = -6,5 (dentro del campo, con nuestros
        jugadores entre la camara y la pista). Se subio a y = 9 mirando al
        centro, y nuestros propios jugadores se salian por abajo del encuadre.
        Con y = 3,5 y la mira en x = -5 (nuestra mitad, cerca del saque) caben
        los cuatro. */
    base: [-16, 6, 0], fov: 60, lejos: 300, pos: "fija",
    ancla: "blanda", miraX: -5, pan: 45, kPos: 0, kDir: 6, rapido: 3, umbral: 0.5 },
  { /* 2 · primer plano: detrás y encima del jugador que controlamos */
    base: [-8.5, 3.4, 0], fov: 48, lejos: 120, pos: "jugador",
    ancla: "jugador", pan: 55, kPos: 4, kDir: 7, rapido: 3, umbral: 0.5 },
  { /* 3 · lado contrario: detras del cristal del fondo rival, la misma idea
        que la 1 pero al otro lado. */
    base: [16, 6, 0], fov: 62, lejos: 300, pos: "fija",
    ancla: "blanda", miraX: 5, pan: 50, kPos: 0, kDir: 6, rapido: 3, umbral: 0.5 }
];

/* Cuánto se acerca el ancla "blanda" a la pelota, y hasta dónde (metros).
 * El ancla siempre se queda en el campo propio o en la red: la vista sigue a la
 * pelota pero nunca mira hacia su propio fondo. */
/* El ancla se queda en la mitad que le toca a cada vista (miraX): con el
   limite anterior (+-3,5 m) la vista 3 miraba hacia su propia mitad y perdia
   a los jugadores del fondo contrario. */
var BLANDA = 0.35, BLANDA_X = [-6, 6], BLANDA_Z = [-3, 3];
/* Sesgo del ancla de la vista 2 hacia la pelota (0 = solo el jugador,
   1 = la pelota). Con 0,45 la pelota no se sale del encuadre cuando queda
   por detrás del jugador y el jugador sigue viéndose. */
var ANCLA_JUGADOR_SESGO = 0.45;

/* Velocidad tope del cambio de cámara (m/s): cuanto más lejos estén las dos
 * vistas, más dura la transición, pero nunca se mueve más de esto por segundo,
 * así que se ve como un travelling y no como un salto. */
var VEL_TRANS = 8;

/* Salto máximo por frame al viajar (m). El suavizado de la transición tiene su
 * pico de velocidad en el punto medio: con vistas muy separadas (25 m entre la
 * cámara 1 y la 3) ese pico llegaba a 0,37 m en un frame, que se ve como un
 * tirón. Se limita aquí y se conserva la suavidad en los extremos. */
var MAX_PASO_VIAJE = 0.20;
/* Segundos de anticipación de la mirada (v0.4.1). 0,30 s: suficiente para que
   el encuadre llegue antes que la pelota sin adelantarse tanto que se pierda
   lo que está pasando AHORA. */
var PREDICCION = 0.30;

/* Los viajes largos (de una punta de la pista a la otra) se hacen con un ARCO
   hacia arriba, como un travelling de grua. Hace falta porque la linea recta
   entre la camara 1 y la 3 atraviesa las dos paredes de cristal y la red. */
var ARCO_VIAJE = 6.5;
var VIAJE_LARGO = 8;

/* Al cambiar de cámara, si la pelota se está saliendo del encuadre, el viaje
 * se acaba antes (VEL_TRANS * VEL_RAPIDA). Cruzar la pista lleva su tiempo y
 * la pelota queda fuera un rato; así ese rato es el menor posible sin que la
 * cámara pegue un tirón. */
var VEL_RAPIDA = 1.8;

/* Velocidad de giro al cambiar de cámara (rad/s). Va separada de la de la
 * posición: si no, al ir de una punta a la otra de la pista el travelling
 * duraba tanto que la cámara se quedaba mirando al sitio viejo y se perdía la
 * pelota más de medio segundo. */
var VEL_GIRO = 1.6;                                  /* ~92°/s */

/* Mirada manual (raton y trackpad) */
var SENS_RATON = 0.0042;      /* radianes por pixel: 200 px = ~48 grados */
var PITCH_MAX = 0.6;          /* ~34 grados: no se mira al cielo ni al suelo */

/* --- ZOOM (v0.5.1) ---
 * El zoom acerca o aleja la cámara MOVIÉNDOLA hacia su ancla (el punto al que
 * mira), no cambiando el objetivo: así el encuadre no se descoloca y la acción
 * se ve igual de centrada, solo que más cerca. 1 = la posición de siempre. */
var ZOOM_MIN = 0.30;          /* 3,3x más cerca que la vista normal */
var ZOOM_MAX = 1.60;          /* y hasta 1,6x más lejos */
var ZOOM_PASO = 0.09;         /* por cada click de rueda o pulsación */
var ZOOM_SUAVE = 7;           /* constante de acercamiento (1/s) */
/* Límites de la cámara para el zoom: nunca dentro del suelo ni de un cristal.
 * La pista mide x ±10,2 y z ±5,2 con los cristales a 3,2 m: con 1,2 m de altura
 * mínima y estos topes la cámara no atraviesa nada del escenario. */
var ZOOM_LIMITES = { minY: 1.2, maxY: 22, minX: -17, maxX: 17, minZ: -8, maxZ: 8 };

/* Vectores reutilizados: seguir() se llama 60 veces por segundo. */
var _ARRIBA = new THREE.Vector3(0, 1, 0);
var _der = new THREE.Vector3();
var _qYaw = new THREE.Quaternion();
var _qPitch = new THREE.Quaternion();
var _vistaFinal = new THREE.Vector3();
var _aux = new THREE.Vector3();
var _eje = new THREE.Vector3();
var _qgiro = new THREE.Quaternion();

function _lim(v, a, b) { return Math.max(a, Math.min(b, v)); }
function _v(x, y, z) { return new THREE.Vector3(x, y, z); }

function Camaras(escena, contenedor) {
  this.escena = escena;
  this.contenedor = contenedor;
  var ancho = contenedor.clientWidth || 800;
  var alto = contenedor.clientHeight || 600;

  /* Cámara 1: general, detrás de nuestro campo, viendo toda la pista.
   * A 7.5 m ve la pista entera por encima del cristal de fondo (3.2 m) y la
   * red (0.86 m) no le tapa nada salvo cuando la pelota está junto a la cinta. */
  this.c1 = new THREE.PerspectiveCamera(VISTAS[0].fov, ancho / alto, 0.1, VISTAS[0].lejos);
  this.c1.position.set(VISTAS[0].base[0], VISTAS[0].base[1], VISTAS[0].base[2]);
  this.c1.lookAt(2, 1, 0);

  /* Cámara 2: primer plano del jugador activo (detrás y cerca).
   * A 3.4 m va justo por encima del cristal (3.2 m): no lo atraviesa, no se
   * mete en la grada y, al ir más alta que la red, la pelota no queda tapada
   * por ella salvo en los golpes junto a la cinta. El seguimiento la acerca al
   * jugador sin sacarla del campo (ver _posObjetivo). */
  this.c2 = new THREE.PerspectiveCamera(VISTAS[1].fov, ancho / alto, 0.1, VISTAS[1].lejos);
  this.c2.position.set(VISTAS[1].base[0], VISTAS[1].base[1], VISTAS[1].base[2]);
  this.c2.lookAt(0, 1, 0);

  /* Cámara 3: lado contrario, desde el campo rival.
   * A 9 m de altura mira por encima de todo. El ancla es el centro de la pista,
   * no la grada (z ≈ 6..9), que era lo que descolocaba la orientación. */
  this.c3 = new THREE.PerspectiveCamera(VISTAS[2].fov, ancho / alto, 0.1, VISTAS[2].lejos);
  this.c3.position.set(VISTAS[2].base[0], VISTAS[2].base[1], VISTAS[2].base[2]);
  this.c3.lookAt(-2, 1, 0);

  this.actual = this.c1;
  this.indice = 1;

  /* Mirada manual (raton / trackpad): gira la camara sobre si misma sin mover
     su posicion, asi que no puede meterse dentro de la geometria. */
  this._yaw = 0;          // giro horizontal (radianes)
  this._pitch = 0;        // giro vertical (radianes), acotado
  this._manual = false;   // ¿esta activa la mirada manual?

  /* ZOOM (v0.5.1): `_zoom` es lo que se ha pedido (rueda, teclas o pinch) y
     `_zoomVista` es por donde se va acercando suavemente: el movimiento es
     progresivo, no un salto. `_zoomBase` recuerda el zoom de cada vista para
     que al conmutar se vuelva a un encuadre conocido. */
  this._zoom = 1;
  this._zoomVista = 1;
  this._zoomBase = [1, 1, 1];

  /* Orientación actual (vector unitario). Se guarda en coordenadas de mundo
   * para poder continuar desde donde se estaba mirando al cambiar de cámara. */
  this._vista = _v(0, 0, -1).applyQuaternion(this.actual.quaternion);

  /* Último jugador y pelota pasados a seguir(): con ellos se sabe dónde queda
   * cada vista cuando se conmuta sin haber dado todavía un paso. */
  this._ultimoJug = null;
  this._ultimaPel = null;

  /* Transición entre cámaras: _desde/_desdeDir es lo que se estaba viendo y
   * _mezcla (posición) y _mezclaDir (orientación) van de 0 a 1. Van separadas
   * para que la vista no se quede atrás cuando hay que cruzar la pista. */
  this._mezcla = 1;
  this._mezclaDir = 1;
  this._desde = this.actual.position.clone();
  this._desdeDir = this._vista.clone();
  /* _objetivo se mantiene por compatibilidad: es la posición a la que tiende
   * la cámara activa (antes era la posición base de la destino). */
  this._objetivo = this.actual.position.clone();
}

Camaras.prototype.conmutar = function (n) {
  var lista = [this.c1, this.c2, this.c3];
  var i = Math.max(1, Math.min(3, n));      /* el índice siempre cae en 1..3 */
  var cam = lista[i - 1];
  /* Pulsar el botón de la cámara que ya está activa no cambia de cámara, pero
     SÍ tiene que devolver la mirada automática: si no, el jugador queda girado
     tras arrastrar con el ratón y el botón no sirve para recuperar el encuadre
     (era el caso más evidente: estando en la 1, girar y pulsar "1" no hacía
     nada). */
  if (cam === this.actual) { this.quitarMiradaManual(); return; }
  /* Cada vista recuerda su zoom: se guarda el de la que se deja y se retoma el
     de la que entra, así cambiar de vista no pierde el encuadre. */
  this._zoomBase[this.indice - 1] = this._zoom;
  this._zoom = this._zoomBase[i - 1] || 1;
  this._zoomVista = this._zoom;

  /* Lo que se está VIENDO ahora mismo: de ahí arranca la transición, para que
   * cambiar de cámara no teletransporte nada. */
  var posVista = this.actual.position.clone();
  var dirVista = this._vista.clone();

  /* La cámara que entra se pone en su posición de reposo (su base) mirando a
   * su ancla: el estado "en parado". Dura hasta el siguiente seguir(), y en el
   * bucle del juego seguir() corre siempre antes de pintar, así que en pantalla
   * no se nota. */
  /* La camara que entra empieza EXACTO donde se estaba viendo (la de salida),
     no en su posicion de reposo: asi el cambio no se nota en el primer frame y
     el travelling la lleva hasta su sitio. Antes se la colocaba en su base de
     golpe, asi que renderizar entre medias daba un salto de 25 m. */
  cam.position.copy(posVista);
  this._vista.copy(dirVista);

  this._desde.copy(posVista);
  this._desdeDir.copy(dirVista);
  this._mezcla = 0;
  this._mezclaDir = 0;
  this.actual = cam;
  this.indice = i;
  /* Al cambiar de camara se vuelve a la mirada automatica: asi los botones 1/2/3
     sirven para "recuperar" el encuadre despues de haber girado con el raton. */
  this.quitarMiradaManual();

  /* La escena pinta con la cámara que le dieron al crearla (Escena.camara):
   * hay que decirle que la activa es otra o el cambio no se vería. */
  if (this.escena && this.escena.camara !== undefined) this.escena.camara = cam;
};

/** Gira la camara con el raton o el trackpad.
 *  dx/dy son pixeles recorridos; `sens` en radianes por pixel.
 *  La camara no cambia de sitio: solo mira hacia otro lado, asi que no puede
 *  acabar dentro de un cristal, del suelo o de la red. */
Camaras.prototype.raton = function (dx, dy, sens) {
  var s = sens > 0 ? sens : SENS_RATON;
  this._yaw -= dx * s;
  /* El vertical esta acotado: sin limite se puede mirar al cielo o al suelo y
     la pista desaparece del encuadre. */
  this._pitch = _lim(this._pitch - dy * s, -PITCH_MAX, PITCH_MAX);
  this._manual = true;
};

/** Vuelve a la mirada automatica de la camara (la que apunta al juego). */
Camaras.prototype.quitarMiradaManual = function () {
  this._yaw = 0;
  this._pitch = 0;
  this._manual = false;
};

/** Â¿Esta activa la mirada manual? (para la interfaz) */
Camaras.prototype.miradaManual = function () { return this._manual; };

Camaras.prototype.siguiente = function () {
  var s = this.indice >= 3 ? 1 : this.indice + 1;
  this.conmutar(s);
  return s;
};

Camaras.prototype.ajustar = function (ancho, alto) {
  [this.c1, this.c2, this.c3].forEach(function (c) {
    c.aspect = ancho / alto;
    c.updateProjectionMatrix();
  });
};

/* ---------- Dónde está y qué mira cada vista ---------- */

/** Configuración de una vista, con el índice acotado a 1..3. */
Camaras.prototype._cfg = function (indice) {
  return VISTAS[Math.max(1, Math.min(3, indice)) - 1];
};

/** Punto de la pista al que mira la vista cuando la pelota no está lejos.
 *  Siempre queda en el campo: la vista no se gira hacia su propio fondo. */
Camaras.prototype._ancla = function (indice, jugador, pelota) {
  var cfg = this._cfg(indice), px = 0, pz = 0;
  if (jugador) { px = jugador.pos.x; pz = jugador.pos.z; }
  if (cfg.ancla === "jugador") {
    /* Primer plano: un punto por delante del jugador, a la altura de la
       cintura, PERO sesgado hacia la pelota (0,45 del trayecto jugador→pelota).
       Antes el ancla estaba SIEMPRE 3,6 m por delante en +x: cuando el saque
       del rival o un globo dejaban el balón por detrás del jugador, la vista 2
       no podía girar lo suficiente (el paneo se corta en 55°) y el balón se
       salía del encuadre. Con el sesgo, el balón queda dentro incluso cuando
       está detrás, y la cámara muestra al jugador de frente cuando corre a
       por él. */
    if (pelota && pelota.pos) {
      return _v(px + (pelota.pos.x - px) * ANCLA_JUGADOR_SESGO, 1,
                pz + (pelota.pos.z - pz) * ANCLA_JUGADOR_SESGO);
    }
    return _v(px + 3.6, 1, pz * 0.5);
  }
  if (cfg.ancla === "blanda" && pelota) {
    /* Vistas generales: la mitad propia (miraX), acercandose un poco a la
       pelota para seguirla sin girar tanto. Mirar a la mitad propia es lo que
       mantiene a nuestros jugadores dentro del encuadre. */
    var baseMira = cfg.miraX || 0;
    return _v(_lim(baseMira + pelota.pos.x * BLANDA, BLANDA_X[0], BLANDA_X[1]), 0.9,
               _lim(pelota.pos.z * BLANDA, BLANDA_Z[0], BLANDA_Z[1]));
  }
  return _v(0, 0.8, 0);
};

/** Posición a la que tiende la cámara activa. Las vistas 1 y 3 se quedan
 *  quietas (despejadas ya de origen); la 2 escolta al jugador sin salirse del
 *  campo: nunca cruza el cristal de fondo (x = -10.2) ni los laterales
 *  (z = ±5.2), y se mantiene por encima del borde del cristal (3.2 m).
 *
 *  Con la rotación reglamentaria del saque el balón ya no llega siempre por
 *  delante de nuestro jugador: cuando saca el rival, el balón vuela hacia
 *  NUESTRO fondo y se queda por detrás de la vista 2, que solo miraba hacia
 *  delante. Por eso, si el balón está claramente por detrás del jugador, la
 *  cámara se echa un poco más atrás (sin salirse del campo: el límite pasa a
 *  0,2 m del cristal) para seguir viéndolo. */
Camaras.prototype._posObjetivo = function (indice, jugador, pelota) {
  var cfg = this._cfg(indice);
  if (cfg.pos !== "jugador" || !jugador) {
    return _v(cfg.base[0], cfg.base[1], cfg.base[2]);
  }
  var x = jugador.pos.x - 2.2;            /* 2.2 m detrás del jugador, dentro */
  if (pelota && pelota.pos && pelota.pos.x < jugador.pos.x - 1.0) {
    x = Math.min(x, pelota.pos.x - 2.6);  /* tras el balón, para no perderlo */
  }
  return _v(
    _lim(x, -10.0, -7.2),
    3.4,                                     /* por encima del cristal y de la red */
    _lim(jugador.pos.z * 0.8, -4.0, 4.0)     /* a su lado, lejos de los cristales */
  );
};

/** Orientación con la que una vista espera quieta en su posición de reposo. */
Camaras.prototype._dirReposo = function (indice) {
  var base = this._posObjetivo(indice, this._ultimoJug, this._ultimaPel);
  var d = this._ancla(indice, this._ultimoJug, this._ultimaPel).sub(base);
  if (d.lengthSq() < 1e-8) d.set(0, 0, 1);
  return d.normalize();
};

/** Orientación (vector unitario) a la que quiere mirar la cámara activa.
 *  Mira a la pelota, pero girando como máximo `pan` grados desde el ancla: si
 *  la pelota se va muy lejos o queda por detrás, la cámara deja de seguirla en
 *  lugar de darse la vuelta y perder la pista de vista. */
Camaras.prototype._dirObjetivo = function (indice, jugador, pelota) {
  var pos = this.actual.position;
  var ancla = this._ancla(indice, jugador, pelota).sub(pos);
  if (ancla.lengthSq() < 1e-8) ancla.set(0, 0, 1);
  ancla.normalize();
  if (!pelota || pelota.pos == null) return ancla;
  var py = typeof pelota.pos.y === "number" ? pelota.pos.y : 1;
  var pel = _aux.set(pelota.pos.x - pos.x, py - pos.y, pelota.pos.z - pos.z);
  if (pel.lengthSq() < 1e-8) return ancla;
  pel.normalize();
  var ang = Math.acos(_lim(ancla.dot(pel), -1, 1));
  var pan = this._cfg(indice).pan * Math.PI / 180;
  if (ang <= pan) return pel.clone();          /* pelota centrada en la imagen */
  /* Girar hacia la pelota sin pasarse de `pan`: rotación real sobre el eje
   * perpendicular, para que el ángulo resultante sea el que se ha pedido. */
  _eje.crossVectors(ancla, pel);
  if (_eje.lengthSq() < 1e-12) return ancla;
  _eje.normalize();
  return ancla.applyQuaternion(_qgiro.setFromAxisAngle(_eje, pan)).normalize();
};

/** Sigue al jugador y a la pelota sin tirones: la posición y la orientación se
 *  acercan a su objetivo con suavizado, y durante un cambio de cámara se
 *  interpolan las dos hasta llegar al destino. */
/** Aplica el zoom a una posición objetivo: acerca la cámara a su ancla.
 *  Devuelve la posición ya limitada para que no entre en el suelo, en un
 *  cristal o en la grada. */
Camaras.prototype._aplicarZoom = function (pos, ancla, dtS) {
  /* Acercamiento progresivo del zoom visto (nunca saltos): `_zoom` es lo que se
     ha pedido y `_zoomVista` es por donde se va llegando. */
  if (dtS > 0) {
    this._zoomVista += (this._zoom - this._zoomVista) * Math.min(1, dtS * ZOOM_SUAVE);
  }
  var z = this._zoomVista;
  if (Math.abs(z - 1) < 1e-5) return pos;
  var fuera = _aux.copy(pos).sub(ancla).multiplyScalar(z);
  var res = ancla.clone().add(fuera);
  /* Límites duros: el zoom no puede sacar la cámara del recinto ni hundirla */
  var L = ZOOM_LIMITES;
  res.x = _lim(res.x, L.minX, L.maxX);
  res.z = _lim(res.z, L.minZ, L.maxZ);
  res.y = _lim(res.y, L.minY, L.maxY);
  return res;
};

/** Pide zoom: `pasos` son clicks de rueda o pulsaciones de tecla. POSITIVO
 *  ACERCA (la cámara se acerca a su ancla) y negativo aleja. El movimiento
 *  siempre es progresivo. */
Camaras.prototype.zoom = function (pasos) {
  var z = this._zoom * (1 - pasos * ZOOM_PASO);
  this._zoom = _lim(z, ZOOM_MIN, ZOOM_MAX);
  this._zoomBase[this.indice - 1] = this._zoom;
};

/** Vuelve al encuadre de siempre (1) sin perder la vista activa. */
Camaras.prototype.zoomReiniciar = function () {
  this._zoom = 1;
  this._zoomBase[this.indice - 1] = 1;
};

/** Zoom actual (para el HUD y las pruebas). */
Camaras.prototype.zoomActual = function () {
  return Math.round(this._zoomVista * 100) / 100;
};

/** Posición de la pelota dentro de `t` segundos (v0.4.1).
 *  Predicción balística con la MISMA física que el motor (gravedad y
 *  rozamiento del aire), en pasos discretos. La cámara la usa para mirar
 *  hacia dónde VA la pelota en lugar de hacia donde está: así no se la pierde
 *  en los desplazamientos rápidos y el jugador puede anticipar la trayectoria.
 *  Devuelve null si no hay pelota o el movimiento es despreciable. */
Camaras.prototype._predecir = function (pelota, t) {
  if (!pelota || !pelota.pos || !pelota.vel || t <= 0) return null;
  var x = pelota.pos.x, y = pelota.pos.y, z = pelota.pos.z;
  var vx = pelota.vel.x, vy = pelota.vel.y, vz = pelota.vel.z;
  var PASOS = 6, h = t / PASOS;
  for (var i = 0; i < PASOS; i++) {
    vy -= 9.81 * h;
    var f = 1 - 0.018 * h;
    vx *= f; vy *= f; vz *= f;
    x += vx * h; y += vy * h; z += vz * h;
  }
  if (y < 0.03) y = 0.03;                 // como mínimo, sobre el suelo
  return { x: x, y: y, z: z };
};

Camaras.prototype.seguir = function (jugador, pelota, dt) {
  var cfg = this._cfg(this.indice);
  var dtS = dt > 0 ? dt : 1 / 60;
  this._ultimoJug = jugador;
  this._ultimaPel = pelota;

  /* SEGUIMIENTO PREDICTIVO (v0.4.1): se mira hacia donde estará la pelota
     dentro de PREDICCION segundos, no hacia donde está ahora. Con la pelota a
     10-14 m/s y la cámara siguiendo su posición actual, en los cambios de
     dirección la pelota se salía del encuadre y había que buscarla. */
  var pelotaVer = pelota;
  var pred = this._predecir(pelota, PREDICCION);
  if (pred) {
    pelotaVer = { pos: pred };
    this._pred = pred;                       // para la depuración y las pruebas
  } else {
    this._pred = null;
  }
  var objPos = this._posObjetivo(this.indice, jugador, pelotaVer);
  var objDir = this._dirObjetivo(this.indice, jugador, pelotaVer);
  /* ZOOM: la posición de base se acerca/aleja de su ancla (el punto al que
     mira), con el límite de no entrar en el suelo ni en un cristal. */
  objPos = this._aplicarZoom(objPos, this._ancla(this.indice, jugador, pelotaVer), dtS);
  this._objetivo.copy(objPos);

  /* --- Posición ---
   * Cambio de cámara: travelling de _desde hasta objetivo a VEL_TRANS m/s (y
   * más rápido si la pelota se está saliendo del encuadre, para no perderla
   * medio segundo). Sin cambio: acercamiento suave al objetivo. */
  if (this._mezcla < 1) {
    var falta = this._desde.distanceTo(objPos);
    if (falta < 0.02) {
      this._mezcla = 1;
    } else {
      var vel = VEL_TRANS;
      if (pelota && pelota.pos != null) {
        var pd = _aux.set(pelota.pos.x - this.actual.position.x,
                          (typeof pelota.pos.y === "number" ? pelota.pos.y : 1) - this.actual.position.y,
                          pelota.pos.z - this.actual.position.z);
        if (pd.lengthSq() > 1e-8) {
          pd.normalize();
          if (Math.acos(_lim(this._vista.dot(pd), -1, 1)) > this.actual.fov * Math.PI / 360) vel *= VEL_RAPIDA;
        }
      }
      this._mezcla = Math.min(1, this._mezcla + dtS * vel / falta);
    }
    var e = this._mezcla < 0.5 ? 2 * this._mezcla * this._mezcla
                               : -1 + (4 - 2 * this._mezcla) * this._mezcla;
    var antes = this.actual.position.clone();
    this.actual.position.lerpVectors(this._desde, objPos, e);
    /* Arco: al cruzar la pista se sube por encima del cristal (3,2 m) y de la
       red, en vez de atravesarlos por el medio. */
    var largo = this._desde.distanceTo(objPos);
    if (largo >= VIAJE_LARGO) {
      this.actual.position.y += Math.sin(Math.PI * this._mezcla) * ARCO_VIAJE;
    }
    /* Limite de salto por frame (ver MAX_PASO_VIAJE). OJO: el destino del
       lerp tiene que ser un vector aparte; si se usa el propio `position`
       (que ya se ha sobreescrito con `antes`) la camara se queda CONGELADA en
       el sitio, que es justo lo que pasaba. */
    var paso = this.actual.position.distanceTo(antes);
    if (paso > MAX_PASO_VIAJE) {
      var destinoPaso = this.actual.position.clone();
      this.actual.position.copy(antes).lerp(destinoPaso, MAX_PASO_VIAJE / paso);
    }
  } else {
    /* Sin viaje: acercamiento suave al objetivo. Las vistas FIJAS (kPos = 0) no
       se mueven nunca... salvo cuando el zoom está en marcha: si no, el zoom no
       se vería en ellas (comprobado: la cámara se quedaba clavada en su base). */
    var enZoom = Math.abs(this._zoomVista - this._zoom) > 0.004;
    var kPos = cfg.kPos > 0 ? (1 - Math.exp(-dtS * cfg.kPos)) : (enZoom ? ZOOM_SUAVE * dtS : 0);
    if (kPos > 0) this.actual.position.lerp(objPos, kPos);
  }

  /* --- Orientación ---
   * Cambio de cámara: giro desde _desdeDir a VEL_GIRO rad/s (más rápido si
   * queda mucho giro, que mientras se viaja el sitio al que mirar se mueve).
   * Sin cambio: acercamiento suave, y si la pelota se está saliendo del
   * encuadre se acelera para no perderla. */
  if (this._mezclaDir < 1) {
    var faltaDir = this._desdeDir.angleTo(objDir);
    if (faltaDir < 0.01) {
      this._mezclaDir = 1;
    } else {
      /* Si hay que girar mucho (cruzar la pista), el giro se reparte en ~1 s
         como maximo: si no, la camara viajaba mirando al sitio viejo y la
         pelota se perda de vista mas de medio segundo. */
      var velDir = Math.max(VEL_GIRO, faltaDir / 1.0);
      velDir = Math.min(velDir, VEL_GIRO * VEL_RAPIDA);
      this._mezclaDir = Math.min(1, this._mezclaDir + dtS * velDir / faltaDir);
    }
    var e2 = this._mezclaDir < 0.5 ? 2 * this._mezclaDir * this._mezclaDir
                                   : -1 + (4 - 2 * this._mezclaDir) * this._mezclaDir;
    this._vista.lerpVectors(this._desdeDir, objDir, e2).normalize();
  } else {
    var error = Math.acos(_lim(this._vista.dot(objDir), -1, 1));
    var kDir = (error > cfg.umbral * this.actual.fov * Math.PI / 360)
      ? cfg.kDir * cfg.rapido : cfg.kDir;
    this._vista.lerp(objDir, 1 - Math.exp(-dtS * kDir)).normalize();
  }

  var p = this.actual.position;
  /* Mirada manual: se aplica a una copia de la direccion, NO a `_vista`.
     Antes se rotaba `_vista` directamente y el desplazamiento se acumulaba en
     cada frame (un arrastre de 60 px acababa girando 56 grados en vez de 14). */
  var vista = this._vista;
  if (this._manual && (this._yaw !== 0 || this._pitch !== 0)) {
    _vistaFinal.copy(this._vista);
    _vistaFinal.applyQuaternion(_qYaw.setFromAxisAngle(_ARRIBA, this._yaw));
    _der.crossVectors(_ARRIBA, _vistaFinal);
    if (_der.lengthSq() > 1e-9) {
      _der.normalize();
      _vistaFinal.applyQuaternion(_qPitch.setFromAxisAngle(_der, this._pitch));
    }
    vista = _vistaFinal;
  }
  this.actual.lookAt(p.x + vista.x, p.y + vista.y, p.z + vista.z);
};

export { Camaras };
