/* PadelDS — reglamento del punto y del saque.
 *
 * Decide quién gana el punto a partir de los hechos que reportan la física y
 * la IA. No conoce Nothing de gráficos: se prueba en Node.
 *
 * Hechos que entiende (todos reportados por el Motor):
 *   - pelota fuera de límites por un lado determinado
 *   - pelota toca el suelo (y si era primer bote o no)
 *   - pelota rebota en cristal antes de tocar el suelo (válido)
 *   - pelota toca la red y cae
 *   - saque: bote en cuadro correcto/incorrecto, altura de la mano, orden
 *   - doble bote / pelota al jugador equivocado
 */
"use strict";

/* Límites de la pista (metros). Origen en el centro de la pista.
 *  x: -10..10 (20 m de largo), z: -5..5 (10 m de ancho).
 *  La red está en x = 0. Cuadros de saque: 6,95 x 4,5 m desde la red. */
var LIMITES = {
  largo: 20, ancho: 10,
  fondoPropio: -10, fondoRival: 10,
  redX: 0,
  altoRed: 0.88, altoRedPostes: 0.92,
  saqueAncho: 4.5, saqueFondo: 6.95,
  lineaSaqueFondo: 6.95
};

function Reglamento(opciones) {
  opciones = opciones || {};
  this.limites = LIMITES;
  this.puntoDeOro = !!opciones.puntoDeOro;
  this.setsAGanar = opciones.setsAGanar || 2;
}

/* Comprueba si un punto de saque cae en el cuadro correcto del receptor.
 *  ladoSaque: 1 = derecho del sacador (cruza al izquierdo del receptor).
 *  devuelve {valida: bool, motivo: string} */
Reglamento.prototype.cuadroSaqueValido = function (punto, ladoSaque, sacaEquipo) {
  var l = this.limites;
  var z = punto.z, x = punto.x;
  var dentroAncho = Math.abs(z) <= l.saqueAncho / 2 + 0.05;
  var dentroFondo = x > 0 ? x <= l.saqueFondo + 0.05 : x >= -l.saqueFondo - 0.05;
  if (!dentroAncho || !dentroFondo) {
    return { valida: false, motivo: "fuera" };
  }
  /* El cuadro correcto es el diagonal: si saca desde z>0 (derecha del
   * sacador), debe caer en z<0 (izquierda del receptor). */
  var cuadroCorrecto = ladoSaque === 1 ? z < 0 : z > 0;
  if (!cuadroCorrecto) return { valida: false, motivo: "cuadro" };
  return { valida: true, motivo: "" };
};

/* Altura del golpe de saque: por debajo de la cintura. */
Reglamento.prototype.alturaSaqueValida = function (alturaMano, alturaCintura) {
  return alturaMano <= alturaCintura + 0.02;
};

/* Un bote es válido si la pelota toca el suelo por primera vez dentro de la
 *  pista y tras haber tocado cristal como máximo una vez. */
Reglamento.prototype.boteValido = function (punto, tocoRedAntes, rebotesParedAntes) {
  var l = this.limites;
  var dentroX = punto.x >= l.fondoPropio - 0.05 && punto.x <= l.fondoRival + 0.05;
  var dentroZ = Math.abs(punto.z) <= l.ancho / 2 + 0.05;
  if (tocoRedAntes) return { valida: false, motivo: "red" };
  if (!dentroX || !dentroZ) return { valida: false, motivo: "fuera" };
  if (rebotesParedAntes > 1) return { valida: false, motivo: "paredes" };
  return { valida: true, motivo: "" };
};

/** Decide el ganador del punto con los hechos ocurridos.
 *  hechos: {bote:{x,z}, boteEsPrimero, saca: equipo, faltaSaque, dobleFalta,
 *           tocoRed, rebotesParedAntes, tocoDosVecesSueloMismoLado, ...}
 *  devuelve {equipo, motivo} */
Reglamento.prototype.punto = function (hechos) {
  if (hechos.faltaSaque) {
    if (hechos.dobleFalta) {
      return { equipo: this.equipoContrario(hechos.saca),
               motivo: "doble falta" };
    }
    return { equipo: this.equipoContrario(hechos.saca),
             motivo: "falta de saque" };
  }
  if (hechos.tocoRed) {
    return { equipo: this.equipoContrario(hechos.ultimoGolpeo),
             motivo: "pelota a la red" };
  }
  if (hechos.boteEsPrimero) {
    var b = this.boteValido(hechos.bote, false, hechos.rebotesParedAntes || 0);
    if (!b.valida) {
      /* Fuera o red: gana el equipo contrario al que golpeó por último. */
      return { equipo: this.equipoContrario(hechos.ultimoGolpeo),
               motivo: b.motivo === "fuera" ? "pelota fuera" : b.motivo };
    }
  } else {
    /* Pelota que toca el suelo sin haber botado antes dentro: gana el
     * contrario del último que la tocó. */
    return { equipo: this.equipoContrario(hechos.ultimoGolpeo),
             motivo: "pelota al suelo" };
  }
  return null; // el punto continúa
};

Reglamento.prototype.equipoContrario = function (equipo) {
  return equipo === "A" ? "B" : "A";
};

/** Servidor del juego n (0-based) de un set, según el reglamento de pádel.
 *  - El saque ALTERNA DE PAREJA cada juego, gane quien gane.
 *  - Dentro de cada pareja, el orden establecido al empezar el set se mantiene:
 *    el jugador que sacó el primer juego de la pareja saca el tercero, el que
 *    sacó el segundo saca el cuarto, y así (cada jugador saca cada 2 juegos
 *    de su pareja).
 *  `primerSaqueSet`: pareja ("A"/"B") que saca el primer juego del set.
 *  `ordenSaqueSet`: 0/1, jugador de esa pareja que saca primero (su elección
 *  al empezar el set, como en el reglamento).
 *  ANTES: quien ganaba el juego conservaba el saque (no alternaba) y al cambiar
 *  de pareja el jugador se reiniciaba a 0: el usuario sacaba todos los juegos.
 */
Reglamento.prototype.servidorDeJuego = function (primerSaqueSet, ordenSaqueSet, n) {
  var par = (n % 2 === 0) ? primerSaqueSet : this.equipoContrario(primerSaqueSet);
  var jug = (Math.floor(n / 2) + ordenSaqueSet) % 2;
  return { equipo: par, jugador: jug };
};

/** Servidor del turno t (0-based) dentro de un desempate.
 *  REGLAMENTO FIP (Reglamento de Juego del Pádel, citado en Wikipedia):
 *  "El tie break se iniciará sacando el jugador al que le corresponda hacerlo
 *  según el orden seguido en el set… se jugará un solo punto. A continuación
 *  y respetando siempre el orden de saque mencionado anteriormente, se
 *  jugarán dos puntos, empezando a hacerlo desde el lado izquierdo y así
 *  sucesivamente."
 *  → El primer servidor juega UN punto; a partir de ahí cada servidor juega
 *    DOS puntos consecutivos siguiendo la rotación de juegos del set:
 *    A1(1), B1(2), A2(2), B2(2), A1(2)… — el siguiente servidor es el del
 *    SIGUIENTE JUEGO (la pareja rival), no el compañero del primero.
 *  El turno t cae en el bloque Math.ceil(t/2), que equivale al juego
 *  juegosEnSet + bloque de la rotación normal, así que se reutiliza
 *  servidorDeJuego() y el desempate no puede divergir del saque por juegos.
 *  (Los bloques 1,3,5… de puntos son impares → cada bloque de dos empieza
 *  en el lado izquierdo, como exige el reglamento.) */
Reglamento.prototype.servidorTieBreak = function (primerSaqueSet, ordenSaqueSet, juegosEnSet, t) {
  var bloque = t === 0 ? 0 : Math.ceil(t / 2);
  return this.servidorDeJuego(primerSaqueSet, ordenSaqueSet, juegosEnSet + bloque);
};

export { Reglamento, LIMITES };
