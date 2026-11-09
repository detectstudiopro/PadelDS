/* PadelDS — controles de teclado.
 * Teclas por defecto:
 *   A izquierda · D derecha · W arriba · X abajo
 *   Espacio golpe normal · Enter remate · Tab cambiar de jugador
 * Se pueden reasignar y se guardan (ConfigControles).
 */
"use strict";

var TECLAS_DEFECTO = {
  izquierda: "KeyA",
  derecha: "KeyD",
  arriba: "KeyW",
  abajo: "KeyX",
  golpe: "Space",
  remate: "Enter",
  cambiar: "Tab"
};

function Teclado(config) {
  this.config = config || TECLAS_DEFECTO;
  this.pulsadas = {};
  this._ir = 0;
  var self = this;
  this._onAbajo = function (e) {
    self.pulsadas[e.code] = true;
    if (e.code === self.config.cambiar) {
      e.preventDefault();
      /* Una sola vez por pulsación: si se llama en cada frame mientras la tecla
         está baja, el jugador cambia decenas de veces por segundo (medido). */
      if (!self.pulsadas[e.code]) self.enCambio && self.enCambio();
    }
    if (e.code === self.config.golpe || e.code === self.config.remate) e.preventDefault();
  };
  this._onArriba = function (e) { self.pulsadas[e.code] = false; };
  this._onPerdido = function () { self.pulsadas = {}; };
}

Teclado.prototype.conectar = function (destino) {
  destino = destino || window;
  destino.addEventListener("keydown", this._onAbajo);
  destino.addEventListener("keyup", this._onArriba);
  window.addEventListener("blur", this._onPerdido);
};

Teclado.prototype.desconectar = function () {
  var destino = window;
  destino.removeEventListener("keydown", this._onAbajo);
  destino.removeEventListener("keyup", this._onArriba);
  window.removeEventListener("blur", this._onPerdido);
};

/** Lee el estado y devuelve la intención del jugador. */
Teclado.prototype.leer = function () {
  var p = this.pulsadas, c = this.config;
  var dx = 0, dz = 0;
  if (p[c.izquierda]) dx -= 1;
  if (p[c.derecha]) dx += 1;
  if (p[c.arriba]) dz += 1;
  if (p[c.abajo]) dz -= 1;
  return {
    dx: dx, dz: dz,
    golpe: !!p[c.golpe],
    remate: !!p[c.remate]
  };
};

/** Comprueba si una combinación es usable y sin conflictos. */
function validarConfig(config) {
  var errores = [];
  var claves = Object.keys(TECLAS_DEFECTO);
  var usadas = {};
  claves.forEach(function (k) {
    var v = config[k];
    if (!v || typeof v !== "string") { errores.push("La tecla de «" + k + "» no es válida."); return; }
    if (usadas[v]) errores.push("La tecla «" + nombreTecla(v) + "» está en dos acciones: «" + usadas[v] + "» y «" + k + "».");
    else usadas[v] = k;
  });
  return errores;
}

/** Nombre legible de una tecla (para la pantalla de configuración). */
function nombreTecla(code) {
  var nombres = {
    KeyA: "A", KeyD: "D", KeyW: "W", KeyX: "X", KeyS: "S",
    Space: "Espacio", Enter: "Enter", Tab: "Tab",
    ArrowLeft: "â¹", ArrowRight: "â¹", ArrowUp: "â¹", ArrowDown: "â¹",
    ShiftLeft: "Shift", ControlLeft: "Ctrl", AltLeft: "Alt",
    KeyJ: "J", KeyK: "K", KeyL: "L"
  };
  return nombres[code] || (code || "").replace(/^Key/, "");
}

export { Teclado, TECLAS_DEFECTO, validarConfig, nombreTecla };
