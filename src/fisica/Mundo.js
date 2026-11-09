/* PadelDS — mundo físico: resuelve las colisiones de la pelota con el suelo,
 * los cristales, el techo, la red y las palas. Sin Three.js.
 *
 * Es el trozo que usa el Motor y el que usan las pruebas: quien quiera saber
 * si una pelota rebota, pregunta aquí y no lo calcula por su cuenta.
 */
"use strict";

import * as Colisiones from "./Colisiones.js";
import { PISTA } from "./Pista.js";

function Mundo(limites) {
  limites = limites || {};
  this.limites = limites;
  this.rebotesParedAntes = 0;   // cristales tocados desde el último bote
  this.sucesos = [];            // eventos del último paso (reglas e IA)
  this.palas = [];              // cajas en coordenadas de mundo
  this.ultimoBoteValido = null;
}

Mundo.prototype.limpiarSucesos = function () { this.sucesos.length = 0; };

/* palas: [{id, equipo, caja}] para saber quién golpea. */
Mundo.prototype.definirPalas = function (palas) { this.palas = palas || []; };

Mundo.prototype.resolverColisiones = function (pelota, dt) {
  var l = this.limites;
  if (!l) return;

  /* --- Suelo --- */
  var imp = Colisiones.reboteSuelo(pelota, 0, 0.72);
  if (imp) {
    pelota.rebotes++;
    pelota.ultimoReboteTipo = "suelo";
    this.sucesos.push({ tipo: "suelo", punto: imp.punto.clon() });
    this.rebotesParedAntes = 0;
  }

  /* --- Cristales de fondo (x) --- */
  if (l.fondoPropio !== undefined) {
    var f1 = Colisiones.rebotePared(pelota, "x", l.fondoPropio, 1, 0.62);
    if (f1) this.sucesos.push(f1);
  }
  if (l.fondoRival !== undefined) {
    var f2 = Colisiones.rebotePared(pelota, "x", l.fondoRival, -1, 0.62);
    if (f2) this.sucesos.push(f2);
  }

  /* --- Cristales laterales (z) --- */
  var ancho = (l.ancho || PISTA.ancho) / 2;
  var l1 = Colisiones.rebotePared(pelota, "z", ancho, -1, 0.62);
  if (l1) { this.sucesos.push(l1); this.rebotesParedAntes++; }
  var l2 = Colisiones.rebotePared(pelota, "z", -ancho, 1, 0.62);
  if (l2) { this.sucesos.push(l2); this.rebotesParedAntes++; }

  /* --- Techo --- */
  var techoY = l.techo || PISTA.techo;
  if (pelota.pos.y - techoY > -pelota.RADIO && pelota.vel.y > 0) {
    pelota.pos.y = techoY - pelota.RADIO;
    pelota.vel.y = -pelota.vel.y * 0.5;
    this.sucesos.push({ tipo: "techo", punto: pelota.pos.clon() });
  }

  /* --- Red --- */
  if (l.redX !== undefined) {
    var red = Colisiones.reboteRed(pelota, {
      x: l.redX, z: 0, radioCuerda: l.radioCuerda || PISTA.radioCuerda,
      altura: l.altoRed || PISTA.altoRed
    });
    if (red) this.sucesos.push(red);
  }

  /* --- Palas --- */
  for (var i = 0; i < this.palas.length; i++) {
    var def = this.palas[i];
    var golpe = Colisiones.reboteCaja(pelota, def.caja, 0.75);
    if (golpe) {
      golpe.tipo = "pala";
      golpe.jugador = def.id;
      golpe.equipo = def.equipo;
      this.sucesos.push(golpe);
      pelota.ultimoGolpe = { punto: golpe.punto.clon(), tiempo: 0, jugador: def.id, equipo: def.equipo };
      break;   // un solo golpe por paso
    }
  }
};

export { Mundo };
