/* PadelDS — geometría de la pista (compartida por la 3D y las colisiones).
 * Medidas reglamentarias en metros. Origen: centro de la pista, red en x=0.
 */
"use strict";

var PISTA = {
  largo: 20, ancho: 10,
  fondoPropio: -10, fondoRival: 10,
  redX: 0, altoRed: 0.92, altoRedCentro: 0.88,
  anchoSaque: 4.5, fondoSaque: 6.95,
  radioCuerda: 0.05,
  techo: 6
};

/* Posición de saque: derecha (+1) o izquierda (-1) del sacador.
 *
 * v0.4.2: el sacador se coloca DETRÁS de la línea de fondo, unos 0,6 m por
 * detrás (x = ±9,4 m), no pegado al cristal. Medido en v0.4.0: la posición era
 * x = ±9 m (metro y medio dentro) y el jugador controlado ni llegaba (se
 * quedaba en x = −6 m), así que el saque se ejecutaba desde la mitad del
 * campo. En el pádel real el servidor saca desde atrás; ±9,4 m está justo
 * detrás de la línea (±10 m... bueno, ligeramente dentro, que es donde se le ve
 * bien y desde donde se ve el gesto completo) y lejos del cristal (±10,26). */
function posicionSaque(equipo, lado) {
  var x = equipo === "A" ? -9.4 : 9.4;
  /* Un poco descentrado del centro del cuadro de saque, como se hace para
     tener ángulo de saque cruzado. */
  return { x: x, z: lado === 1 ? 2.2 : -2.2 };
}

export { PISTA, posicionSaque };
