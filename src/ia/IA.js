/* PadelDS — inteligencia artificial de los jugadores no controlados.
 *
 * La dificultad cambia la capacidad real: tiempos de reacción, calidad de la
 * colocación, acierto al elegir el golpe y potencia. No es solo "más rápido".
 *
 * Niveles: principiante, amateur, intermedio, avanzado, profesional.
 *
 * Idea de juego (dobles real):
 *   - El jugador más cercano al punto de bote va a por la pelota.
 *   - El compañero cubre el hueco que deja, no persigue la misma pelota.
 *   - Después de golpear se vuelve a la posición de base.
 */
"use strict";

var GRAV = 9.81;
var RADIO = 0.032;

var NIVELES = {
  principiante: { reaccion: 0.55, acierto: 0.55, potencia: 0.72, prevision: 0.55, velocidad: 0.80, recuperacion: 0.60 },
  amateur:      { reaccion: 0.40, acierto: 0.70, potencia: 0.82, prevision: 0.70, velocidad: 0.88, recuperacion: 0.75 },
  intermedio:   { reaccion: 0.26, acierto: 0.82, potencia: 0.92, prevision: 0.85, velocidad: 0.95, recuperacion: 0.88 },
  avanzado:     { reaccion: 0.16, acierto: 0.90, potencia: 1.00, prevision: 0.94, velocidad: 1.02, recuperacion: 0.96 },
  profesional:  { reaccion: 0.09, acierto: 0.96, potencia: 1.08, prevision: 0.99, velocidad: 1.08, recuperacion: 1.00 }
};

function IA(nivel, azar) {
  this.nivel = nivel || "intermedio";
  this.p = NIVELES[this.nivel] || NIVELES.intermedio;
  /* Azar inyectado: sin él, Math.random() y las pruebas no son repetibles. */
  this.azar = azar || Math.random;
  this._t = 0;               // tiempo observando la pelota
  this._trasGolpe = 0;       // enfriamiento para recolocarse tras golpear
  this._ultimoBote = 0;      // para no calcular lo mismo cada frame
}

IA.prototype.niveles = function () { return Object.keys(NIVELES); };

/** Simula la pelota hasta donde va a caer (o hasta el horizonte pedido).
 *  Devuelve {x, z, y, tiempo, cae} */
IA.prototype.predecirBote = function (pelota, horizonte) {
  var x = pelota.pos.x, y = pelota.pos.y, z = pelota.pos.z;
  var vx = pelota.vel.x, vy = pelota.vel.y, vz = pelota.vel.z;
  var t = 0, dt = 0.04, max = horizonte || 3.5;
  while (t < max) {
    vy -= GRAV * dt;
    var f = 1 - 0.018 * dt;
    vx *= f; vz *= f;
    x += vx * dt; y += vy * dt; z += vz * dt;
    t += dt;
    if (y <= RADIO) return { x: x, z: z, y: 0, tiempo: t, cae: true };
  }
  return { x: x, z: z, y: y, tiempo: t, cae: false };
};

/** Punto de recepción: quién la juega y dónde se coloca cada uno. */
IA.prototype.puntoRecepcion = function (jugador, pelota, todos) {
  var prev = this.predecirBote(pelota, 2.8);
  var lados = { A: [-10, 0.4], B: [-0.4, 10] };
  var rango = lados[jugador.equipo];
  /* Viene a mi campo si está en mi mitad o va a caer en ella, incluso cerca
     del fondo: una pelota que se pasa de línea todavía se puede jugar. */
  var enMiMitad = pelota.pos.x >= rango[0] - 1 && pelota.pos.x <= rango[1] + 1;
  var viene = enMiMitad || (prev.cae
    ? prev.x >= rango[0] - 1 && prev.x <= rango[1] + 1.5
    : true);
  if (!viene) return { viene: false, x: prev.x, z: prev.z };

  var objX = prev.x, objZ = prev.z;
  var miD = Math.hypot(objX - jugador.pos.x, objZ - jugador.pos.z);
  var otro = null;
  (todos || []).forEach(function (j) {
    if (j === jugador || j.equipo !== jugador.equipo) return;
    var d = Math.hypot(objX - j.pos.x, objZ - j.pos.z);
    if (otro === null || d < otro.d) otro = { d: d, j: j };
  });
  var soyYo = !otro || otro.d >= miD;

  if (soyYo) {
    return { viene: true, mio: true, x: objX, z: objZ, bote: prev };
  }
  /* El compañero la juega: yo cubro el hueco contrario a la pelota. */
  var baseX = jugador.equipo === "A" ? -4.2 : 4.2;
  var cubrirZ = objZ > 0 ? -2.4 : 2.4;
  return { viene: true, mio: false, x: baseX, z: cubrirZ, bote: prev };
};

/** Elige el golpe según la situación. Devuelve {tipo, potencia}. */
IA.prototype.elegirGolpe = function (jugador, pelota) {
  var p = this.p;
  var acierta = this.azar() < p.acierto;
  var cercaRed = Math.abs(pelota.pos.x) < 3.4 && pelota.pos.y < 1.9;
  var alto = pelota.pos.y > 1.9;
  var bajo = pelota.pos.y < 0.62;

  var tipo = "plano";
  if (alto && cercaRed) tipo = "remate";
  else if (pelota.pos.y > 1.45) tipo = acierta ? "globo" : "bandeja";
  else if (bajo) tipo = acierta ? "defensivo" : "globo";
  else if (cercaRed) tipo = "volea";
  else if (this.azar() < p.acierto * 0.45) tipo = "vibora";
  else tipo = "plano";

  /* 10,5 * nivel (v0.4.1): con 11,5 la IA devolvía demasiado fuerte y los
     rallies morían solos. Medido: burs de 10-13 m/s según el golpe. */
  var potencia = 10.5 * p.potencia;
  /* Remate 17 y no 19: a 20,5 m/s (profesional) el rival no tenia ni un
     segundo para reaccionar. Con 17 son 12-18 m/s segun nivel. */
  if (tipo === "remate") potencia = 17 * p.potencia;
  if (tipo === "dejada") potencia = 8 * p.potencia;
  return { tipo: tipo, potencia: potencia };
};

IA.prototype.posicionBase = function (jugador) {
  return { x: jugador.equipo === "A" ? -4.6 : 4.6, z: 0 };
};

IA.prototype._volverABase = function (jugador) {
  var base = this.posicionBase(jugador);
  var dx = 0, dz = 0;
  var d = Math.hypot(base.x - jugador.pos.x, base.z - jugador.pos.z);
  if (d > 0.4) {
    dx = Math.sign(base.x - jugador.pos.x) * Math.min(1, d / 2.5) * this.p.velocidad;
    dz = Math.sign(base.z - jugador.pos.z) * Math.min(1, d / 2.5) * this.p.velocidad;
  }
  return { dx: dx, dz: dz, golpe: null };
};

/** El motor avisa cuando el golpe de este jugador ha conectado: empieza la
 *  recolocación. Mantenerlo aquí y no dentro de `pensar` evita que la
 *  decisión se cancele a sí misma (se consulta dos veces por frame). */
IA.prototype.trasGolpear = function () {
  this._trasGolpe = 0.55 * this.p.recuperacion;
  this._t = 0;
};

/** Actualiza la IA: devuelve {dx, dz, golpe}. */
IA.prototype.pensar = function (jugador, pelota, dt, todos) {
  this._t += dt;
  if (this._trasGolpe > 0) this._trasGolpe -= dt;
  var p = this.p;
  var dx = 0, dz = 0, golpe = null;

  if (!pelota.viva) {
    this._trasGolpe = 0;
    return this._volverABase(jugador);
  }

  /* Recién golpeado: me recoloco antes de volver a pelear la pelota. */
  if (this._trasGolpe > 0) {
    var r = this._volverABase(jugador);
    return { dx: r.dx, dz: r.dz, golpe: null };
  }

  var punto = this.puntoRecepcion(jugador, pelota, todos);

  if (punto.viene && this._t > p.reaccion) {
    var d = Math.hypot(punto.x - jugador.pos.x, punto.z - jugador.pos.z);
    if (d > 0.3) {
      dx = Math.sign(punto.x - jugador.pos.x) * Math.min(1, d / 2.4) * p.velocidad;
      dz = Math.sign(punto.z - jugador.pos.z) * Math.min(1, d / 2.4) * p.velocidad;
    }
    if (punto.mio && jugador.alAlcance(pelota)) {
      /* Solo DECIDE el golpe. Quien lo ejecuta (el motor) avisa después con
         `trasGolpear()`, porque hasta que la pala no conecta de verdad el
         jugador no debe ponerse a recolocarse. */
      golpe = this.elegirGolpe(jugador, pelota);
    }
  } else if (!punto.viene) {
    var rb = this._volverABase(jugador);
    dx = rb.dx; dz = rb.dz;
  }
  return { dx: dx, dz: dz, golpe: golpe };
};

export { IA, NIVELES };
