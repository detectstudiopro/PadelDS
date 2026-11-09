/* PadelDS — repeticiones basadas en datos reales del punto.
 *
 * No es una animación inventada: se graba la posición de la pelota, de los
 * jugadores y el marcador en cada frame del punto, y la repetición reproduce
 * exactamente esos datos con cámara lenta.
 *
 * Se graba solo el último punto (memoria acotada: en un Mac de 8 GB no se
 * guardan docenas de trayectorias), y se decide si el punto merece repetición
 * por hechos medibles: intercambio largo, remate ganador, pelota junto al
 * cristal o punto terminado junto a la red.
 */
"use strict";

var MAX_FRAMES = 1500;   // 25 s a 60 fps

function Repeticiones(opciones) {
  opciones = opciones || {};
  this.activas = opciones.activas !== false;   // se pueden desactivar
  this.lentitud = opciones.lentitud || 0.35;   // 1 = tiempo real
  this.grabando = false;
  this.frames = [];
  this.info = null;      // metadatos del punto grabado
  this.reproduciendo = false;
  this._t = 0;
}

/* Empieza a grabar un punto. */
Repeticiones.prototype.empezar = function (info) {
  if (!this.activas) return;
  this.grabando = true;
  this.frames = [];
  this._t = 0;
  this.info = info || {};
};

/* Guarda el estado de este frame. */
Repeticiones.prototype.grabar = function (estado) {
  if (!this.grabando || this.frames.length >= MAX_FRAMES) return;
  this.frames.push({
    b: [estado.pelota.x, estado.pelota.y, estado.pelota.z],
    j: estado.jugadores.map(function (j) { return [j.x, j.z]; }),
    /* FASE 5: el GESTO de cada jugador en ese frame (cuenta atrás del swing y
       tipo de golpe), para que la repetición muestre los golpes de verdad.
       ANTES no se grababa y `_pasoRepeticion` pasaba `swing: 0` siempre: en la
       repetición no había ningún golpe animado, solo jugadores andando. */
    s: estado.jugadores.map(function (j) {
      return [j.swing || 0, j.tipoGolpe || null];
    }),
    m: estado.marcador
  });
  this._t++;
};

/* Termina la grabación y decide si el punto merece repetición. */
Repeticiones.prototype.terminar = function (hechos) {
  if (!this.grabando) return null;
  this.grabando = false;
  if (!this.activas || this.frames.length < 30) return null;
  hechos = hechos || {};
  var motivos = [];
  /* 5 golpes: con rallies reales de unos 4 golpes por punto, exigir más haría
     que la repetición casi nunca apareciera. */
  if (hechos.golpes >= 5) motivos.push("intercambio largo");
  if (hechos.remates >= 1) motivos.push("remate");
  if (hechos.juntoCristal) motivos.push("junto al cristal");
  if (hechos.ganadorJuntoRed) motivos.push("ganador en la red");
  if (!motivos.length) return null;
  this.info = {
    duracion: this._t / 60,
    golpes: hechos.golpes || 0,
    motivos: motivos
  };
  return this.info;
};

/* ¿Hay repetición lista? */
Repeticiones.prototype.lista = function () {
  return this.activas && this.frames.length > 30 && !!this.info;
};

/** Devuelve el estado en el instante pedido (segundos de repetición).
 *
 *  A cámara lenta el instante cae entre dos frames grabados; en vez de dar
 *  saltos (que se ve como une repetición a 20 fps) se interpola entre las dos
 *  posiciones REALES contiguas. No se inventa ningún movimiento: es el mismo
 *  dato grabado, solo que suavizado.
 */
Repeticiones.prototype.estadoEn = function (t) {
  if (!this.frames.length) return null;
  var f = t * 60;
  var i = Math.floor(f);
  if (i < 0) i = 0;
  if (i > this.frames.length - 1) i = this.frames.length - 1;
  var a = this.frames[i];
  var frac = f - i;
  if (frac <= 0 || i >= this.frames.length - 1) return a;
  var b = this.frames[i + 1];
  return {
    b: [a.b[0] + (b.b[0] - a.b[0]) * frac, a.b[1] + (b.b[1] - a.b[1]) * frac, a.b[2] + (b.b[2] - a.b[2]) * frac],
    j: a.j.map(function (p, k) {
      var q = b.j[k] || p;
      return [p[0] + (q[0] - p[0]) * frac, p[1] + (q[1] - p[1]) * frac];
    }),
    /* El gesto se interpola tambien (la cuenta atrás es lineal); el tipo se
       toma del frame mas cercano, porque no se puede interpolar un string. */
    s: a.s ? a.s.map(function (p, k) {
      var q = (b.s && b.s[k]) || p;
      return [p[0] + (q[0] - p[0]) * frac, frac > 0.5 ? q[1] : p[1]];
    }) : null,
    m: a.m
  };
};

/** Prepara la reproducción desde el principio. */
Repeticiones.prototype.reproducir = function () {
  if (!this.lista()) return false;
  this.reproduciendo = true;
  this._t = 0;
  return true;
};

/** Avanza la repetición dt segundos REALES (se aplica la lentitud).
 *  Devuelve el estado a dibujar o null si terminó. */
Repeticiones.prototype.paso = function (dt) {
  if (!this.reproduciendo) return null;
  this._t += dt * this.lentitud;
  var e = this.estadoEn(this._t);
  if (!e) { this.reproduciendo = false; return null; }
  if (this._t >= this.frames.length / 60) this.reproduciendo = false;
  return e;
};

Repeticiones.prototype.parar = function () { this.reproduciendo = false; };
Repeticiones.prototype.limpiar = function () {
  this.frames = []; this.info = null; this.grabando = false; this.reproduciendo = false;
};

/* Configuración persistente. */
Repeticiones.prototype.guardar = function () {
  return { activas: this.activas, lentitud: this.lentitud };
};

export { Repeticiones, MAX_FRAMES };
