/* PadelDS — configuración de controles: reasignar teclas, detectar conflictos,
 * restaurar los valores originales y guardar. Nunca deja al jugador sin
 * control: si algo falla, se vuelve a los valores por defecto.
 */
"use strict";

import { TECLAS_DEFECTO, validarConfig, nombreTecla } from "./Teclado.js";
import { CLAVES, leer, escribir } from "../datos/Persistencia.js";

function ConfigControles() {
  this.config = Object.assign({}, TECLAS_DEFECTO, leer(CLAVES.controles, {}));
  this.errores = validarConfig(this.config);
  /* Si lo guardado es inválido, se empieza de cero: mejor jugar con los
   * valores por defecto que con una configuración rota. */
  if (this.errores.length) {
    this.config = Object.assign({}, TECLAS_DEFECTO);
    this.errores = [];
    this.guardar();
  }
}

ConfigControles.prototype.acciones = function () { return Object.keys(TECLAS_DEFECTO); };
ConfigControles.prototype.teclaDe = function (accion) { return this.config[accion]; };
ConfigControles.prototype.nombreDe = function (accion) { return nombreTecla(this.config[accion]); };

/** Cambia la tecla de una acción. Devuelve los errores (vacio = sin fallos). */
ConfigControles.prototype.asignar = function (accion, code) {
  if (!this.config.hasOwnProperty(accion)) return ["Accion desconocida: " + accion];
  var nuevo = Object.assign({}, this.config);
  nuevo[accion] = code;
  var errores = validarConfig(nuevo);
  if (errores.length) return errores;   // no se aplica si hay conflicto
  this.config = nuevo;
  this.errores = [];
  return [];
};

ConfigControles.prototype.guardar = function () {
  return escribir(CLAVES.controles, this.config);
};

ConfigControles.prototype.restaurar = function () {
  this.config = Object.assign({}, TECLAS_DEFECTO);
  this.errores = [];
  return this.guardar();
};

ConfigControles.prototype.enUso = function (code) {
  var self = this;
  return this.acciones().filter(function (a) { return self.config[a] === code; });
};

export { ConfigControles };
