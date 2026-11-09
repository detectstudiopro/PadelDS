import { Vec3 } from "./vec3.js";
/* PadelDS — física de la pelota.
 *
 * Esfera con gravedad, rozamiento del aire, efecto (Magnus simplificado) y
 * rebotes con pérdida de energía. Sin Three.js: se prueba en Node.
 *
 * Unidades: metros y segundos. La pista mide 20 x 10 m; la red está en y=0,88
 * en el centro y 0,92 en los postes.
 */
"use strict";

var GRAVEDAD = 9.81;
var RADIO = 0.032;           // pelota de pádel: 32 mm
var ROZAMIENTO_AIRE = 0.018; // 1/s: frena el vuelo
var EFECTO_MAGNUS = 0.00045; // aceleración lateral por unidad de efecto
var REBOTE_SUELO = 0.72;     // energía conservada al botar en el suelo
var REBOTE_PARED = 0.62;     // energía conservada al rebotar en cristal
var ROZAMIENTO_SUELO = 0.86;// componente horizontal que sobrevive al bote
var UMBRAL_REBOTE = 0.35;    // m/s: por debajo se considera pelota muerta
var MAX_VEL = 65;            // m/s: tope de seguridad (evita túneles)

/* Curva de cada golpe: cuánto corre (vel), cuánto sube (lev) y cuánto efecto
   lleva (efec). Vive aquí para que `Jugador` pueda calcular el levantamiento
   mínimo que necesita un tiro para pasar la red. */
var MULTIPLICADORES = {
  plano:    { vel: 1.00, lev: 0.55, efec: 0.4 },
  volea:    { vel: 0.95, lev: 0.45, efec: 0.3 },
  globo:    { vel: 0.72, lev: 1.55, efec: 0.5 },
  bandeja:  { vel: 0.90, lev: 1.05, efec: 0.6 },
  vibora:   { vel: 1.05, lev: 0.40, efec: 1.25 },
  remate:   { vel: 1.35, lev: 0.10, efec: 0.8 },
  dejada:   { vel: 0.42, lev: 0.30, efec: 0.9 },
  defensivo:{ vel: 0.60, lev: 0.85, efec: 0.5 }
};

function Pelota(x, y, z) {
  this.RADIO = RADIO;   // las colisiones lo leen de la instancia
  this.pos = new Vec3(x || 0, y || RADIO, z || 0);
  this.vel = new Vec3(0, 0, 0);
  this.efecto = new Vec3(0, 0, 0); // vector de efecto
  this.viva = true;      // false cuando el punto ha terminado para ella
  this.ultimoGolpe = null;
  this.rebotes = 0;
  this.ultimoReboteTipo = null; // "suelo" | "pared" | "red"
}

/** Avanza la simulación dt segundos (subpasos para colisiones rápidas). */
Pelota.prototype.simular = function (dt, mundo) {
  if (!this.viva) return;
  var pasos = Math.max(1, Math.ceil(dt / 0.004)); // máx 4 ms por subpaso
  var h = dt / pasos;
  for (var i = 0; i < pasos; i++) {
    this._paso(h, mundo);
    if (!this.viva) return;
  }
};

Pelota.prototype._paso = function (h, mundo) {
  var v = this.vel;
  /* Gravedad */
  v.y -= GRAVEDAD * h;
  /* Rozamiento del aire (proporcional a la velocidad) */
  var f = 1 - ROZAMIENTO_AIRE * h;
  if (f < 0) f = 0;
  v.mul(f);
  /* Efecto Magnus: aceleración perpendicular al movimiento */
  if (this.efecto.longitud() > 1e-6) {
    var mag = this.efecto.cruz(v).mul(EFECTO_MAGNUS * h);
    v.add(mag);
    /* El efecto se disipa solo */
    this.efecto.mul(1 - 0.35 * h);
  }
  /* Tope de seguridad */
  if (v.longitud() > MAX_VEL) v.normalizar().mul(MAX_VEL);

  /* Movimiento + resolución de colisiones */
  var desplaz = v.clon().mul(h);
  this.pos.add(desplaz);

  if (mundo) mundo.resolverColisiones(this, h);
};

/** Golpe de pala: cambia velocidad y efecto. dir es unitaria (hacia donde
 *  apunta el jugador); potencia en m/s; altura relativa del impacto (0..1)
 *  define cuánto sube la pelota; tipo selecciona la curva característica. */
Pelota.prototype.golpear = function (dir, potencia, tipo, altura) {
  if (!dir) return;
  var v = dir.clon().normalizar();
  var p = potencia;
  var levantada = 0.16 + (altura || 0) * 0.42; // 0 = plano, 1 = globo alto

  var m = MULTIPLICADORES[tipo] || MULTIPLICADORES.plano;
  var velocidad = p * m.vel;
  this.vel.copy(v).mul(velocidad);
  /* Componente vertical: siempre hacia arriba al golpear, salvo remate plano */
  var vy = Math.max(0.08 * velocidad, velocidad * levantada * m.lev);
  this.vel.y = vy;
  /* Efecto: eje de giro VERTICAL. La fuerza de Magnus sale de
     efecto x velocidad, así que con el eje en Y la pelota se curva hacia un
     lado (víbora, bandeja con efecto); si el eje fuera horizontal solo
     subiría o bajaría, que es lo que ya hace la componente vertical. */
  var e = 0.55 * m.efec * velocidad;
  this.efecto.set(0, e, 0);
  this.viva = true;
};

Pelota.prototype.parar = function () {
  this.vel.set(0, 0, 0);
  this.efecto.set(0, 0, 0);
  this.viva = false;
};

Pelota.prototype.altura = function () { return this.pos.y; };
Pelota.prototype.enJuego = function () { return this.viva; };

export { Pelota, RADIO, GRAVEDAD, REBOTE_SUELO, REBOTE_PARED, MULTIPLICADORES };
