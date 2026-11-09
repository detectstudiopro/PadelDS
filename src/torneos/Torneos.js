/* PadelDS — torneos: eliminatorias y progreso.
 *
 * Arquitectura pensada para crecer sin reescribirla:
 *   - `modos()`  describe los formatos (partido rápido, eliminatoria).
 *   - `Torneo`   modela un cuadro completo: rondas, enfrentamientos y resultado.
 *   - `simularNoJugados()`  resuelve con azar por semilla los partidos que no
 *              juega la persona, para que el cuadro avance sólo.
 *   - `Progreso` guarda títulos y participación (localStorage, sin servidor).
 *
 * Reglas del cuadro (pádel real, sin inventar):
 *   - Eliminatoria: el que pierde queda fuera. 4 parejas = 2 semifinales + final.
 *   - El partido por el 3º y 4º es opcional (se juega en muchos torneos y en
 *     otros no): aquí es configurable y por defecto está desactivado.
 *   - Para 8 parejas: cuartos, semifinales y final (3 rondas).
 *
 * Todos los nombres son FICTICIOS: no se usa ningún jugador real.
 */
"use strict";

/* Parejas ficticias para los cuadros. Nivel = fuerza relativa (1..100). */
var PAREJAS = [
  { id: "p1", nombre: "Los Taladros", nivel: 78 },
  { id: "p2", nombre: "Muro de Cristal", nivel: 84 },
  { id: "p3", nombre: "Bandeja y Globo", nivel: 71 },
  { id: "p4", nombre: "Víbora Norte", nivel: 88 },
  { id: "p5", nombre: "Pared Baja", nivel: 66 },
  { id: "p6", nombre: "Saque Corto", nivel: 74 },
  { id: "p7", nombre: "Ñus del Parque", nivel: 62 },
  { id: "p8", nombre: "Remate al Nueve", nivel: 80 }
];

/* Nuestra pareja: la controla la persona. Juega siempre contra la cabeza de
 * serie más baja disponible, como en los sorteos reales. */
var NOSOTROS = { id: "nosotros", nombre: "NOSOTROS", nivel: 70, propio: true };

var MODOS = {
  rapido: {
    id: "rapido",
    nombre: "Partido rápido",
    descripcion: "Un partido suelto contra la pareja que elijas.",
    parejas: 2
  },
  eliminatoria: {
    id: "eliminatoria",
    nombre: "Eliminatoria",
    descripcion: "Cuadro a partido único. El que pierde queda fuera.",
    parejasMin: 4,
    parejasMax: 8,
    rondas: { 4: ["Semifinales", "Final"], 8: ["Cuartos", "Semifinales", "Final"] }
  }
};

/* Azar con semilla: los cuadros simulados salen iguales siempre, que es lo
   que hace falta para poder probarlos. */
function azar(semilla) {
  var s = semilla === undefined ? 20260101 : semilla;
  return function () {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

/** Cuadro de eliminatoria. `parejas` = 4 u 8. `tercerPuesto` opcional. */
function Torneo(opciones) {
  opciones = opciones || {};
  this.modo = "eliminatoria";
  this.parejas = opciones.parejas === 8 ? 8 : 4;
  this.tercerPuesto = !!opciones.tercerPuesto;
  this.semilla = opciones.semilla === undefined ? 20260101 : opciones.semilla;
  this._r = azar(this.semilla);
  this.rondaActual = 0;
  this.nombreRondas = MODOS.eliminatoria.rondas[this.parejas];
  this.cuadro = [];      // rondas: [[enfrentamiento, ...], ...]
  this.terminado = false;
  this.campeon = null;
  this.construir();
}

/** Monta la primera ronda con sorteo sencillo: nosotros contra la última
 *  cabeza de serie, el resto se empareja por nivel parecido. */
Torneo.prototype.construir = function () {
  var lista = PAREJAS.slice(0, this.parejas - 1).slice();
  lista.push(NOSOTROS);
  /* Orden por nivel, y nosotros (propio) siempre de "no cabeza de serie". */
  var cabezas = lista.filter(function (p) { return !p.propio; })
                     .sort(function (a, b) { return b.nivel - a.nivel; });
  var otros = lista.filter(function (p) { return p.propio; });
  /* Sorteo: barajamos las no cabezas para que no sea siempre el mismo cuadro. */
  var resto = cabezas.slice();
  for (var i = resto.length - 1; i > 0; i--) {
    var j = Math.floor(this._r() * (i + 1));
    var t = resto[i]; resto[i] = resto[j]; resto[j] = t;
  }
  /* Nosotros entramos contra el nivel más alto que no sea cabeza de serie 1. */
  var rival = resto.pop() || { id: "rival", nombre: "Pareja invitada", nivel: 70 };
  var primera = [];
  primera.push(this._enfrentamiento(otros[0], rival));
  while (resto.length >= 2) {
    primera.push(this._enfrentamiento(resto.pop(), resto.pop()));
  }
  this.cuadro = [primera];
  this.rondaActual = 0;
  this.terminado = false;
  this.campeon = null;
  return this.cuadro[0];
};

Torneo.prototype._enfrentamiento = function (a, b) {
  return { id: "e" + Math.floor(this._r() * 1e9).toString(36),
           a: a, b: b, ganador: null, marcador: null, jugado: false, nuestro: !!a.propio || !!b.propio };
};

/** Rondas que faltan por jugar después de la actual. */
Torneo.prototype.totalRondas = function () {
  return this.cuadro.length + Math.log2(this.parejas) - 1 - this.rondaActual;
};

/** Enfrentamientos de la ronda en curso. */
Torneo.prototype.ronda = function () { return this.cuadro[this.rondaActual] || []; };

/** Los que juega la persona. */
Torneo.prototype.nuestrosEnfrentamientos = function () {
  return this.ronda().filter(function (e) { return e.nuestro; });
};

/** Anota el resultado de UN enfrentamiento.
 *  Busca en la ronda en curso y, si existe, en el partido por el 3º/4º (que se
 *  juega fuera del cuadro). `ganador` debe ser una de las dos parejas.
 *  Devuelve true si se ha anotado. */
Torneo.prototype.resultado = function (idEnfrentamiento, ganador, marcador) {
  var e = this.buscar(idEnfrentamiento);
  if (!e || e.jugado) return false;
  /* Por objeto, no por nombre: dos parejas distintas pueden llamarse igual
     en un cuadro largo y no se debe poder dar el punto a la que no juega. */
  if (ganador !== e.a && ganador !== e.b) return false;
  e.ganador = ganador;
  e.marcador = marcador || null;
  e.jugado = true;
  /* Al cerrarse el 3º/4º el torneo queda terminado del todo. */
  if (e === this.tercero) { this.terminado = true; return true; }
  var ronda = this.ronda();
  /* Si la ronda está completa, se pasa a la siguiente. */
  if (ronda.length && ronda.every(function (x) { return x.jugado; })) this._siguienteRonda();
  return true;
};

/** Encuentra un enfrentamiento por id: en la ronda en curso o el 3º/4º. */
Torneo.prototype.buscar = function (id) {
  var encontrado = null;
  this.ronda().forEach(function (e) { if (e.id === id) encontrado = e; });
  if (!encontrado && this.tercero && this.tercero.id === id) encontrado = this.tercero;
  return encontrado;
};

Torneo.prototype._siguienteRonda = function () {
  var ganadores = this.ronda().map(function (e) { return e.ganador; });
  if (ganadores.length === 1) {
    /* Final jugada: hay campeón. */
    this.terminado = true;
    this.campeon = ganadores[0];
    if (this.tercerPuesto && this.cuadro.length >= 2) {
      /* El partido por el 3º y 4º se juega entre los perdedores de las
         semifinales, así que solo tiene sentido con 4+ parejas. */
      var semis = this.cuadro[this.cuadro.length - 2] || [];
      var perdedores = semis.filter(function (e) { return e.jugado; })
        .map(function (e) { return e.ganador === e.a ? e.b : e.a; });
      if (perdedores.length === 2) {
        var tercero = this._enfrentamiento(perdedores[0], perdedores[1]);
        tercero.tercerPuesto = true;
        tercero.nuestro = !!perdedores[0].propio || !!perdedores[1].propio;
        this.tercero = tercero;
        this.terminado = false;      // falta el 3º/4º
      }
    }
    return;
  }
  var siguiente = [];
  for (var i = 0; i < ganadores.length; i += 2) {
    if (i + 1 < ganadores.length) siguiente.push(this._enfrentamiento(ganadores[i], ganadores[i + 1]));
  }
  this.cuadro.push(siguiente);
  this.rondaActual++;
};

/** Resuelve al azar (por semilla) los enfrentamientos que no juea la persona.
 *  El nivel influye: no es un sorteo puro, es una estimación de fuerza. */
Torneo.prototype.simularNoJugados = function () {
  var ronda = this.ronda();
  var cambio = false;
  var self = this;
  ronda.forEach(function (e) {
    if (e.jugado || e.nuestro) return;
    /* Probabilidad de ganar proporcional a la diferencia de nivel. */
    var d = (e.a.nivel - e.b.nivel) / 100;
    var gana = self._r() < 0.5 + d * 1.6 ? e.a : e.b;
    e.ganador = gana;
    e.marcador = self._marcadorSimulado(gana);
    e.jugado = true;
    cambio = true;
  });
  if (cambio && ronda.every(function (x) { return x.jugado; })) this._siguienteRonda();
  return cambio;
};

Torneo.prototype._marcadorSimulado = function (ganador) {
  /* Sets a 2 como en el pádel real (al mejor de 3). */
  var s = 2 + Math.floor(this._r() * 0.999);        // 2 o 3 sets
  var perdidos = s === 3 ? Math.floor(this._r() * 2) : Math.floor(this._r() * 2.999);
  return { setsGanador: s, setsPerdedor: perdidos };
};

/** ¿Falta el partido por el 3º y 4º? */
Torneo.prototype.terceroPendiente = function () {
  return !!this.tercero && !this.tercero.jugado;
};

/** Estado legible del cuadro para la interfaz. */
Torneo.prototype.estado = function () {
  return {
    modo: this.modo,
    parejas: this.parejas,
    ronda: this.rondaActual,
    nombreRonda: this.nombreRondas[this.rondaActual] || "Final",
    totalRondas: this.nombreRondas.length,
    enfrentamientos: this.ronda().map(function (e) {
      return {
        id: e.id,
        a: e.a.nombre, b: e.b.nombre,
        ganador: e.ganador ? e.ganador.nombre : null,
        jugado: e.jugado, nuestro: e.nuestro, tercero: !!e.tercerPuesto,
        marcador: e.marcador
      };
    }),
    terminado: this.terminado || !!this.campeon,
    campeon: this.campeon ? this.campeon.nombre : null,
    terceroPendiente: this.terceroPendiente(),
    /* El 3º/4º se juega fuera del cuadro: se añade para que la interfaz pueda
       ofrecerlo como un enfrentamiento más. */
    enfrentamientosTercero: this.tercero && !this.tercero.jugado ? [{
      id: this.tercero.id,
      a: this.tercero.a.nombre, b: this.tercero.b.nombre,
      ganador: null, jugado: false, nuestro: this.tercero.nuestro,
      tercero: true, marcador: null
    }] : []
  };
};

/* ---------- Progreso (localStorage) ---------- */

/* Estado inicial del progreso. */
function progresoVacio() {
  return { torneos: 0, titulos: 0, finales: 0, partidos: 0, victorias: 0, historial: [] };
}

function Progreso(almacen) {
  this.almacen = almacen || null;
  this.datos = this.cargar();
}

Progreso.prototype.cargar = function () {
  var vacio = progresoVacio();
  if (!this.almacen) return vacio;
  var d = this.almacen.leer();
  /* Lo guardado puede estar vacío o ser de una versión anterior: se rellena
     lo que falte en vez de romper al leerlo. */
  if (!d || typeof d !== "object") return vacio;
  Object.keys(vacio).forEach(function (k) {
    if (d[k] === undefined) d[k] = vacio[k];
  });
  if (!Array.isArray(d.historial)) d.historial = [];
  return d;
};

Progreso.prototype.guardar = function () {
  if (this.almacen) this.almacen.escribir(this.datos);
  return this.datos;
};

/** Registra un torneo terminado. `puesto` = 1 (campeón), 2, 3, 4... */
Progreso.prototype.registrarTorneo = function (torneo, puesto) {
  this.datos.torneos++;
  if (puesto === 1) this.datos.titulos++;
  if (puesto === 2) this.datos.finales++;
  this.datos.historial.unshift({
    cuando: new Date().toISOString().slice(0, 10),
    modo: torneo.modo,
    parejas: torneo.parejas,
    campeon: torneo.campeon ? torneo.campeon.nombre : null,
    puesto: puesto
  });
  if (this.datos.historial.length > 20) this.datos.historial.length = 20;
  return this.guardar();
};

Progreso.prototype.registrarPartido = function (ganado) {
  this.datos.partidos++;
  if (ganado) this.datos.victorias++;
  return this.guardar();
};

Progreso.prototype.resumen = function () {
  var d = this.datos;
  return {
    torneos: d.torneos, titulos: d.titulos, finales: d.finales,
    partidos: d.partidos, victorias: d.victorias
  };
};

export { Torneo, Progreso, PAREJAS, NOSOTROS, MODOS };
