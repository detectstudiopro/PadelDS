/* PadelDS — marcador de pádel.
 *
 * Puntos 15-30-40-iguales-ventaja-juego; games para el set; sets para el
 * partido. Sin Three.js: se prueba en Node con el reglamento real.
 *
 * Formato configurable: al mejor de 3 o de 5 sets, con o sin punto de oro
 * (decidido en el 40-40 en lugar de ventaja).
 */
"use strict";

import { Reglamento } from "./Reglamento.js";

var PASOS = ["0", "15", "30", "40"];

function Marcador(opciones) {
  opciones = opciones || {};
  this.setsAGanar = opciones.setsAGanar || 2;   // 2 = mejor de 3
  this.puntoDeOro = !!opciones.puntoDeOro;
  this.reglamento = new Reglamento({});
  /* Elección inicial del saque: no hay procedimiento de sorteo/elección en el
     juego, así que se mantiene la elección coherente existente (saca primero
     el equipo local, A, con su primer jugador) y queda documentada. */
  this.primerSaqueInicial = "A";
  this.reiniciar();
}

Marcador.prototype.reiniciar = function () {
  this.puntos = { A: 0, B: 0 };        // índice dentro de PASOS
  this.juegos = { A: 0, B: 0 };
  this.sets = { A: 0, B: 0 };
  this.historialSets = [];
  this.ventaja = null;                 // "A" | "B" | null
  this.puntoDeOroActivo = false;
  this.terminado = false;
  this.ganador = null;
  /* Rotación del saque (reglamento de pádel):
     primerSaqueSet  pareja que saca el primer juego del set en curso;
     ordenSaqueSet   jugador (0/1) de esa pareja que saca primero (su elección);
     juegosEnSet     juegos ya jugados en el set (índice del siguiente juego);
     tbPar/tbOrden   pareja y jugador del primer punto del desempate en curso. */
  this.primerSaqueSet = this.primerSaqueInicial;
  this.ordenSaqueSet = 0;
  this.juegosEnSet = 0;
  this.tbPar = null;
  this.tbOrden = 0;
  this.saque = { equipo: "A", jugador: 0 };
  this.puntosSeguidos = { A: 0, B: 0 };
  this._aplicarRotacionSaque();
};

/** Pone `saque` en el servidor que corresponde al siguiente juego del set. */
Marcador.prototype._aplicarRotacionSaque = function () {
  var s = this.reglamento.servidorDeJuego(this.primerSaqueSet, this.ordenSaqueSet,
                                          this.juegosEnSet);
  this.saque.equipo = s.equipo;
  this.saque.jugador = s.jugador;
  return this.saque;
};

/** Nombre del jugador que saca ("A1"…"B2"): lo usan el HUD y las pruebas,
 *  así el indicador y el estado real no pueden discrepar. */
Marcador.prototype.nombreSacador = function () {
  return this.saque.equipo + (this.saque.jugador + 1);
};

/** Texto del punto actual: 0, 15, 30, 40, iguales, ventaja. */
Marcador.prototype.textoPunto = function (equipo) {
  var a = this.puntos.A, b = this.puntos.B;
  var otro = equipo === "A" ? b : a;
  var mio = equipo === "A" ? a : b;
  /* En desempate los puntos son numéricos (se juega a 7), no 15-30-40. */
  if (this.esTieBreak()) return String(mio);
  if (mio < 3) return PASOS[mio];        // 0, 15, 30
  if (otro < 3) return "40";             // 40 con el rival por debajo
  if (this.puntoDeOro) return "40";      // punto de oro: se juega a 40
  if (this.ventaja === null) return "IGS";
  return this.ventaja === equipo ? "VENT" : "IGS";
};

Marcador.prototype.texto = function () {
  return {
    puntosA: this.textoPunto("A"),
    puntosB: this.textoPunto("B"),
    juegosA: this.juegos.A,
    juegosB: this.juegos.B,
    setsA: this.sets.A,
    setsB: this.sets.B
  };
};

/** Anota un punto al equipo indicado ("A" o "B"). Devuelve qué ha pasado. */
Marcador.prototype.punto = function (equipo) {
  if (this.terminado) return { ignorado: true };
  /* 6-6 en juegos: el siguiente punto es de desempate, no un juego normal. */
  if (this.esTieBreak()) return this.puntoTieBreak(equipo);
  var otro = equipo === "A" ? "B" : "A";
  this.puntosSeguidos[equipo]++;
  this.puntosSeguidos[otro] = 0;

  /* Punto de oro: el punto que rompe el 40-40 gana el juego. */
  if (this.puntoDeOro && this.puntos[equipo] === 3 && this.puntos[otro] === 3) {
    return this._ganarJuego(equipo);
  }

  /* 40-40 clásico: iguales, ventaja y juego. */
  if (this.puntos[equipo] === 3 && this.puntos[otro] === 3) {
    if (this.ventaja === null) {
      this.ventaja = equipo;
      return { tipo: "ventaja", equipo: equipo };
    }
    if (this.ventaja === equipo) {
      this.ventaja = null;
      return this._ganarJuego(equipo);
    }
    this.ventaja = null;            // se pierde la ventaja: vuelta a iguales
    return { tipo: "iguales" };
  }

  /* El cuarto punto gana el juego. */
  if (this.puntos[equipo] === 3) return this._ganarJuego(equipo);
  this.puntos[equipo]++;
  return { tipo: "punto", equipo: equipo };
};

Marcador.prototype._ganarJuego = function (equipo) {
  this.puntos.A = 0; this.puntos.B = 0;
  this.ventaja = null;
  this.puntoDeOroActivo = false;
  this.juegos[equipo]++;
  /* ROTACIÓN REGLAMENTARIA: el saque cambia de pareja en CADA juego, gane
     quien gane, y dentro de la pareja se mantiene el orden del set. Antes el
     equipo sacador conservaba el saque si ganaba el juego (el usuario sacaba
     siempre) y al cambiar de pareja el jugador se reiniciaba a 0. */
  this.juegosEnSet++;
  this._aplicarRotacionSaque();
  var res = { tipo: "juego", equipo: equipo, juegos: this.juegos[equipo],
              sacaProximo: this.nombreSacador() };
  var otroE = equipo === "A" ? "B" : "A";
  if ((this.juegos[equipo] >= 6 || this.juegos[otroE] >= 6) &&
      Math.abs(this.juegos[equipo] - this.juegos[otroE]) >= 2) {
    return this._ganarSet(equipo, false);
  }
  return res;
};

Marcador.prototype._ganarSet = function (equipo, tieBreak) {
  this.historialSets.push({ A: this.juegos.A, B: this.juegos.B, tb: !!tieBreak });
  this.sets[equipo]++;
  this.juegos.A = 0; this.juegos.B = 0;
  this.puntos.A = 0; this.puntos.B = 0;
  if (this.sets[equipo] >= this.setsAGanar) {
    this.terminado = true;
    this.ganador = equipo;
    return { tipo: "partido", equipo: equipo };
  }
  /* Set nuevo: saca primero la pareja que NO sacó primero en el set anterior
     (rotación reglamentaria entre sets); el orden dentro de la pareja se
     reestablece (la nueva pareja que saca primera decide quién lo hace). */
  this.primerSaqueSet = this.reglamento.equipoContrario(this.primerSaqueSet);
  this.ordenSaqueSet = 0;
  this.juegosEnSet = 0;
  this.tbPar = null;
  this._aplicarRotacionSaque();
  return { tipo: "set", equipo: equipo, sacaProximo: this.nombreSacador() };
};

/** Tie-break a 7 puntos (se activa al llegar a 6-6 en el set). */
Marcador.prototype.esTieBreak = function () {
  return this.juegos.A === 6 && this.juegos.B === 6;
};

Marcador.prototype.puntoTieBreak = function (equipo) {
  if (!this.esTieBreak()) return null;
  this.puntos[equipo]++;
  var pa = this.puntos.A, pb = this.puntos.B;
  var total = pa + pb;
  /* REGLAMENTO FIP: el primer servidor (el que correspondería al juego
     siguiente por la rotación) juega UN punto; después cada servidor juega
     DOS puntos siguiendo esa misma rotación de juegos
     (A1, B1, B1, A2, A2, B2, B2, A1, A1…). `total` ya incluye el punto
     recién jugado: es el turno (0-based) del SIGUIENTE servidor. */
  if (total === 1) {
    /* Se deja anotado quién abrió el desempate (informativo; el cálculo del
       servidor no depende de ello, sino de la rotación de juegos). */
    var primero = this.reglamento.servidorDeJuego(this.primerSaqueSet,
                                                  this.ordenSaqueSet, this.juegosEnSet);
    this.tbPar = primero.equipo;
    this.tbOrden = primero.jugador;
  }
  var sig = this.reglamento.servidorTieBreak(this.primerSaqueSet,
                                             this.ordenSaqueSet,
                                             this.juegosEnSet, total);
  this.saque.equipo = sig.equipo;
  this.saque.jugador = sig.jugador;
  if ((pa >= 7 || pb >= 7) && Math.abs(pa - pb) >= 2) {
    var ganadorJuego = equipo;
    var res = this._ganarSet(ganadorJuego, true);
    return res;
  }
  return { tipo: "tb-punto", equipo: equipo, puntosA: pa, puntosB: pb,
           sacaProximo: this.nombreSacador() };
};

export { Marcador };
