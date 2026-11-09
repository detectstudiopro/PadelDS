/* PadelDS — persistencia local (sin servicios externos).
 * localStorage para ajustes, controles y personajes; IndexedDB para partidas
 * y resultados si hacen falta más adelante.
 */
"use strict";

var CLAVES = {
  controles: "padelds.controles",
  ajustes: "padelds.ajustes",
  personajes: "padelds.personajes",
  resultados: "padelds.resultados",
  tutorial: "padelds.tutorial",
  progreso: "padelds.progreso",     /* torneos: títulos, finales, historial */
  torneoActual: "padelds.torneo"    /* cuadro en curso, para poder seguir luego */
};

function leer(clave, porDefecto) {
  try {
    var v = localStorage.getItem(clave);
    if (v === null) return porDefecto;
    return JSON.parse(v);
  } catch (e) {
    return porDefecto;
  }
}

function escribir(clave, valor) {
  try {
    localStorage.setItem(clave, JSON.stringify(valor));
    return true;
  } catch (e) {
    return false;
  }
}

function borrar(clave) {
  try { localStorage.removeItem(clave); return true; } catch (e) { return false; }
}

export { CLAVES, leer, escribir, borrar };
