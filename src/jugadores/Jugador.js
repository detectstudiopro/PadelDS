/* PadelDS — jugador: posición, pala y golpe.
 * Sin Three.js: la malla se dibuja en la capa visual a partir de estos datos,
 * así que todo esto se puede probar en Node.
 */
"use strict";

import { Vec3 } from "../fisica/vec3.js";
import { MULTIPLICADORES } from "../fisica/Pelota.js";

var LARGO_PALA = 0.45;
var ANCHO_PALA = 0.26;
var ALTO_PALA = 0.04;
var VELOCIDAD = 5.2;         // m/s andando
/* Alcance real de un jugador con pala: brazo más pala. Con 0,95 m el
   receptor llegaba a 1,5 m de la pelota y no la tocaba, así que los puntos
   morían siempre en doble bote. */
var ALCANCE = 1.30;
/* Alcance REAL de la pala (brazo 0,53 + pala 0,30 + mano): es el que
   decide si el CONTACTO ocurre, no si se INTENTA el golpe. Con el de
   decisión (1,45 m) el contacto se lleva la pelota a un metro del
   cuerpo, allá donde la pala no llega de verdad. */
var ALCANCE_PALA = 1.25;
/* Anticipación del swing (s): dónde estará la pelota cuando la pala llegue.
   0,05 s ≈ el 18 % de un swing de 0,28 s, que es cuando abre la ventana de
   contacto (`enContacto`). */
var ANTICIPACION = 0.05;

function Jugador(id, nombre, equipo, posicionInicial) {
  this.id = id;
  this.nombre = nombre;
  this.equipo = equipo;                 // "A" (abajo) o "B" (arriba)
  this.pos = new Vec3(posicionInicial.x, 0, posicionInicial.z);
  /* Hacia dónde está el campo rival: A defiende x negativo, ataca x positivo. */
  this.mirando = equipo === "A" ? 1 : -1;
  this.swing = 0;                       // cuenta atrás del golpe
  this.swDura = 0.28;                   // dura el golpe (s)
  this.tipoGolpe = null;
  /* Fase 3 (saque animado): fase de la secuencia de saque que el motor va
     escribiendo ("preparacion" | "lanzamiento" | "contacto") y punto de
     contacto congelado, para que el personaje sincronice la pala con la
     pelota en mano, subiendo y al golpear. */
  this.saqueFase = null;
  this.saqueT = null;                   // segundos de gesto (reloj del saque)
  this.contactoHecho = false;           // el swing ya ha tocado la pelota
  this.saqueContacto = null;
  this.enRed = false;
  this.destino = null;                  // sitio al que debe ir (andando)
}

/** Manda al jugador a una posicion: la recorrerá andando, no de golpe. */
Jugador.prototype.irA = function (x, z) {
  this.destino = { x: x, z: z };
};

/** Avanza hacia `this.destino` a la velocidad de andar. Devuelve true si ya
 *  ha llegado. */
Jugador.prototype.andarHacia = function (dt) {
  if (!this.destino) return true;
  var dx = this.destino.x - this.pos.x, dz = this.destino.z - this.pos.z;
  var d = Math.sqrt(dx * dx + dz * dz);
  if (d < 0.12) { this.destino = null; return true; }
  this.mover(dx / d, dz / d, dt);
  return false;
};

Jugador.prototype.estaGolpeando = function () { return this.swing > 0; };

/** Desplazamiento en coordenadas de PANTALLA, no del mundo: +dx = derecha
 *  (lo que dice la tecla D), +dz = adelante, hacia el campo rival (W).
 *  El eje del mundo depende del lado del jugador y de la cámara, así que se
 *  convierte aquí. Sin esto, con la cámara trasera W movía hacia el lado y
 *  A hacia atrás: las etiquetas no coincidían con lo que se veía en pantalla
 *  y el jugador "no se movía hacia donde esperaba".
 *  (La IA y el andarHacia siguen usando `mover`, que es en el mundo.) */
Jugador.prototype.moverRelativo = function (dx, dz, dt) {
  this.mover(dz * this.mirando, dx * this.mirando, dt);
};

/** Desplaza al jugador dx/dz metros (ya normalizados) en dt segundos. */
Jugador.prototype.mover = function (dx, dz, dt) {
  var v = VELOCIDAD;
  if (dx !== 0 && dz !== 0) v *= 0.72;  // en diagonal se anda más lento
  this.pos.x += dx * v * dt;
  this.pos.z += dz * v * dt;
  this.limitar();
};

/** Cada jugador se mueve por su campo y no atraviesa los cristales. */
Jugador.prototype.limitar = function () {
  var esA = this.equipo === "A";
  /* Límite por detrás: ±10,2 m = DETRÁS de la línea de fondo (±10) y delante
     del cristal (±10,26). v0.4.1: antes el límite era ±9,9 m, es decir UN METRO
     DENTRO del campo, así que el sacador nunca podía colocarse detrás de la
     línea (reglamentariamente se saca desde atrás) y el saque se ejecutaba
     desde la mitad de la pista. */
  var FONDO = 10.2;
  /* Puede asomarse un poco a la red, pero no entrar en el campo rival. */
  this.pos.x = esA ? Math.max(-FONDO, Math.min(0.4, this.pos.x))
                   : Math.max(-0.4, Math.min(FONDO, this.pos.x));
  this.pos.z = Math.max(-4.9, Math.min(4.9, this.pos.z));
};

Jugador.prototype.distanciaA = function (pelota, anticipado) {
  /* `anticipado` (s): mide la distancia a donde ESTARÁ la pelota. Se usa para
     decidir el swing con tiempo (v0.4.1); el contacto se mide sin anticipar. */
  var px = pelota.pos.x, py = pelota.pos.y, pz = pelota.pos.z;
  if (anticipado) {
    px += pelota.vel.x * anticipado;
    py += pelota.vel.y * anticipado;
    pz += pelota.vel.z * anticipado;
  }
  var dx = px - this.pos.x;
  var dz = pz - this.pos.z;
  /* La altura pesa menos que el suelo: a un balón alto se llega con el brazo
     en alto, a uno raso hay que agacharse. */
  var dy = (py - 1.0) * 0.5;
  return Math.sqrt(dx * dx + dz * dz + dy * dy);
};

Jugador.prototype.alAlcance = function (pelota) {
  return this.distanciaA(pelota) <= ALCANCE && !this.estaGolpeando();
};

/** Golpea la pelota si está a alcance. Devuelve true si el swing se
  * inicia (la pala comienza su movimiento de golpe). La aplicación real
  * de la velocidad se diferirá al frame siguiente en el Motor, para que
  * la animación y la física no sean independientes.
  *
  * ANTES: comprobaba alAlcance y cambiaba la velocidad al instante.
  *ahora: solo prepara el swing; el Motor decidirá si el contacto ocurre
  * cuando la pelota esté realmente cerca de la pala en movimiento. */
Jugador.prototype.golpear = function (pelota, tipo, potencia) {
  /* SAQUE (Fase 3): el gesto lo gobierna la secuencia del motor y su
     contacto es el del punto de contacto, no este. Sin este corte, una
     pulsación residual de golpe durante el follow-through pasaría por
     "sin alcance" (alAlcance es falso con el swing activo) y pondría
     swing = 0, rompiendo el gesto a mitad. */
  if (this.tipoGolpe === "saque") return false;
  if (this.estaGolpeando()) {
    /* FASE 4: con un gesto EN CURSO no se hace nada. `alAlcance` incluye
       `!estaGolpeando()`, así que antes esta rama se tomaba POR "la pelota no
       está cerca" en cuanto el swing llevaba un frame, y cancelaba el gesto
       (swing = 0) para volver a empezarlo: medido, el swing oscilaba 0,28 ->
       0,26 -> 0 -> 0,28 y NUNCA pasaba del 6 % del barrido, de modo que la
       ventana de contacto no se alcanzaba jamás. Solo se corta el gesto si la
       pelota se va de verdad lejos. */
    if (this.distanciaA(pelota) > ALCANCE) this.swing = 0;
    return false;
  }
  /* ANTICIPACIÓN (v0.4.1): no se golpea donde está la pelota AHORA, sino
     donde ESTARÁ cuando la pala llegue. El swing dura 0,28 s y el contacto
     real ocurre pasado el 18 % (~0,05 s); la pelota a 10 m/s recorre 0,5 m en
     ese tiempo. Sin anticipación el jugador empezaba el barrido cuando la
     pelota ya se le había ido y no la encontraba (medido: 2,4 swings por punto
     y los rallies morían en doble bote). */
  if (this.distanciaA(pelota, ANTICIPACION) > ALCANCE) return false;
  /* Iniciar el swing: la cuenta atrás empieza ahora. No movemos la
     pelota todavía; la mueve el contacto real (`enContacto`). */
  this.tipoGolpe = tipo;
  this.swing = this.swDura;            // 0,28 s de duración
  this.potencia = potencia || 16;
  this.contactoHecho = false;          // el contacto se consume una sola vez
  return true;   // el swing ha empezado
};

/** ¿Está la pala en la pelota ESTE frame? (Fase 4)
 *
 *  ANTES el contacto no dependía del gesto: lo resolvía una caja estática a
 *  0,55 m (`cajaPala`) y `aplicarGolpeSiPosible` era código muerto, porque
 *  `alAlcance` excluye a quien está golpeando (`!estaGolpeando()`): la
 *  comprobación nunca podía ser cierta con el swing activo. Medido en el
 *  juego real: 0 contactos de pala en 68 puntos, es decir, los swings NO
 *  afectaban a la pelota NUNCA (solo rebotaba en suelo, cristal y red) y aun
 *  así se registraba un evento "golpe" por cada swing empezado.
 *
 *  Ahora el contacto es real y ocurre en la ventana del swing en la que la
 *  pala está en la pelota: segunda mitad del gesto (t = 1 - swing/swDura) y
 *  pelota dentro del alcance real de la pala (brazo + pala). */
Jugador.prototype.enContacto = function (pelota) {
  if (this.tipoGolpe === "saque") return false;   // el saque lo lanza el motor
  /* Un contacto por gesto: una vez que la pala ha tocado la pelota, el barrido
     no vuelve a devolverla (v0.4.1). */
  if (this.swing <= 0 || this.contactoHecho) return false;
  var t = 1 - this.swing / this.swDura;           // 0 = empieza, 1 = conecta
  /* Ventana del barrido: empieza en el 18 % del gesto, que es cuando el brazo
     ya ha recogido y la cinemática inversa está llevando la cara hacia la
     pelota. Así el contacto visual y el físico coinciden. */
  if (t < 0.18 || t > 1.0) return false;
  return this.distanciaA(pelota) <= ALCANCE_PALA;
};

/** Concreta el contacto de la pala con la pelota. La llama el Motor en el
 *  frame en el que `enContacto` es cierto: la velocidad la pone este método
 *  (potencia y tipo se notan de verdad), no una caja estática. */
Jugador.prototype.aplicarGolpeSiPosible = function (pelota, desgaste) {
  if (this.tipoGolpe === "saque") return false;   // el saque lo lanza el motor
  if (!this.enContacto(pelota)) {
    if (this.swing <= 0) this.tipoGolpe = null;   // gesto acabado sin contacto
    return false;
  }
  /* El gesto NO se corta: el swing sigue su cuenta atrás para que la animación
     complete el barrido y el seguimiento (v0.4.1). Lo que se marca es que el
     contacto ya está hecho, para no devolver la pelota dos veces. */
  this.contactoHecho = true;

  var mir = this.mirando;
  /* --- COLOCACIÓN (v0.4.1) ---
     Tiro cruzado hacia la esquina contraria, con la profundidad según la
     altura de la pelota: con pelota alta se ataca profundo (a la esquina, para
     hacer punto) y con pelota baja se defiende más corto. Sin variedad todos
     los tiros iban al mismo sitio y el punto no acababa nunca (medido: 56
     contactos por punto con viajes de 1,3 m entre contacto y contacto). */
  var altoObj = pelota.pos.y > 1.15;
  var objX = mir * (altoObj ? 7.0 : 4.4);
  var objZ = Math.max(-4.5, Math.min(4.5, -this.pos.z * (altoObj ? 1.9 : 1.5)));
  var dir = new Vec3(objX - this.pos.x, 0, objZ + errZ - this.pos.z);
  dir.normalizar();

  /* --- POTENCIA según la pelota ---
     Con pelota alta se ataca, con pelota baja se defiende (más suave y con más
     curva). Es lo que hace que el rival tenga que correr de verdad. */
  var tipo = this.tipoGolpe || "plano";
  var mult = MULTIPLICADORES[tipo] || MULTIPLICADORES.plano;
  /* DESGASTE DEL RALLY (v0.4.1): cuanto más largo es el intercambio, menos
     fiable es el tiro (menos potencia y algo de error de colocación). Es lo
     que hace que un rally largo acabe en error en lugar de ser eterno: medido
     en v0.4.0, puntos de más de 30 s con 40 contactos. El error es
     determinista (depende del jugador y de dónde está la pelota) para que las
     pruebas sigan siendo repetibles. */
  var des = Math.max(0, Math.min(0.45, desgaste || 0));
  var pot = (this.potencia || 16) * (0.70 + 0.60 * (altoObj ? 1.0 : 0.25)) * (1 - des);
  var errZ = des * ((this.id.length * 7 + Math.round(pelota.pos.z * 3)) % 5 - 2) * 0.20;
  /* TOPE DE VELOCIDAD (v0.4.1): con la potencia a pelo los tiros salían por el
     fondo (medido: 13 de cada 20 puntos acababan en "pelota fuera"). La
     velocidad horizontal se limita a 14 m/s, que es una velocidad real de pádel
     y con la curva de cada golpe hace que la pelota caiga DENTRO: de 6 a 11 m
     según el tipo. El efecto se nota en el rally (el rival tiene que llegar). */
  var VEL_MAX_TIRO = 14;
  pot = Math.min(pot, VEL_MAX_TIRO / mult.vel);

  /* --- LEVANTAMIENTO MÍNIMO PARA PASAR LA RED (v0.4.1) ---
     Medido en v0.4.0: 6 de cada 20 puntos acababan en "pelota a la red" porque
     los tiros rasos desde el fondo no llegaban a 0,92 m. En lugar de un umbral
     a ojo, se calcula el vy que hace falta para que la pelota esté por encima
     de la cinta cuando cruce x = 0 y se sube la curvatura hasta lograrlo. */
  var altura = Math.max(0, Math.min(1, (pelota.pos.y - 0.35) / 1.6));
  var velTiro = pot * mult.vel;
  var vhTiro = velTiro * Math.hypot(dir.x, dir.z);
  var tRed = Math.abs(this.pos.x) / Math.max(1, vhTiro);      // s hasta la red
  var vyMin = (0.99 - pelota.pos.y + 4.9 * tRed * tRed) / tRed;
  var alturaMin = (vyMin / (velTiro * mult.lev) - 0.16) / 0.42;
  /* Acotada a [0,1]: si no, un jugador pegado a la red pedía un vy de cientos
     de m/s y la pelota salía despedida (medido: picos de 59 m/s). Con el tope,
     desde la red el tiro es un globo, que es lo que corresponde. */
  altura = Math.max(0, Math.min(1, Math.max(altura, alturaMin)));

  pelota.golpear(dir, pot, tipo, altura);
  this.tipoGolpe = null;
  this.potencia = 16;
  return true;   // golpe efectivo
};

/** Cada frame, el Motor llama a esto para decrementar la cuenta atrás
  * del golpe. Devuelve true si el contacto ocurrió este frame (el swing
  * provocó el golpe), false si el swing sigue activo o acabó sin contacto. */
Jugador.prototype.actualizarSwing = function (dt) {
  if (this.swing <= 0) { this.swing = 0; return false; }
  this.swing = Math.max(0, this.swing - dt);
  return false;
};

Jugador.prototype.actualizar = function (dt) {
  if (this.swing > 0) this.swing = Math.max(0, this.swing - dt);
};

/** Caja de la pala en coordenadas de mundo (para las colisiones).
 *  FASE 4: mientras dura el gesto, el que devuelve la pelota es el CONTACTO
 *  real (`aplicarGolpeSiPosible`), no esta caja. Si actuaran las dos, la
 *  pelota rebotaría dos veces en el mismo frame. Sin gesto en curso la caja
 *  sigue haciendo de red de seguridad (balones que pasan rozando). */
Jugador.prototype.cajaPala = function () {
  if (this.swing > 0 && this.tipoGolpe !== "saque") return null;
  var cx = this.pos.x + this.mirando * (LARGO_PALA / 2 + 0.12);
  var x0 = Math.min(cx - LARGO_PALA / 2, cx + LARGO_PALA / 2);
  var x1 = Math.max(cx - LARGO_PALA / 2, cx + LARGO_PALA / 2);
  return {
    min: { x: x0, y: 0.55, z: this.pos.z - ANCHO_PALA / 2 },
    max: { x: x1, y: 0.55 + ALTO_PALA, z: this.pos.z + ANCHO_PALA / 2 }
  };
};

export { Jugador, LARGO_PALA, ANCHO_PALA, ALCANCE, VELOCIDAD };
