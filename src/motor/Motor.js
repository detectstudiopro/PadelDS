/* PadelDS — motor del juego: bucle físico -> IA -> reglas -> render -> HUD.
 * No dibuja ni pinta HTML directamente: pide a la escena y al HUD lo que
 * necesitan. Así se puede probar la lógica sin navegador (MotorSinPantalla).
 */
"use strict";

import { Pelota } from "../fisica/Pelota.js";
import { Vec3 } from "../fisica/vec3.js";
import { Mundo } from "../fisica/Mundo.js";
import * as Sonido from "../audio/Sonido.js";
import { PISTA, posicionSaque } from "../fisica/Pista.js";
import { Marcador } from "../reglas/Marcador.js";
import { Reglamento } from "../reglas/Reglamento.js";
import { Jugador } from "../jugadores/Jugador.js";
import { IA } from "../ia/IA.js";

var EQUIPOS = { A: -1, B: 1 };   // lado de la pista

/* ---------- Estados del partido ---------- */
Motor.ESTADOS = { MENU: "menu", SAQUE: "saque", JUEGO: "juego", PANTO: "punto", FIN: "fin" };

/* Velocidades por defecto del saque (m/s). 17,5 en el primer saque y 13,5 en el segundo,
   como en la Fase 3.1. ElSegundo es m·s suave, como en el pádel real. */

/* Generador aleatorio con semilla: las pruebas necesitan resultados
 * repetibles, y Math.random() hace que un mismo punto dé distinto cada vez. */
function azar(semilla) {
  var s = semilla === undefined ? 12345 : semilla;
  return function () {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

/* ---------- Inicializaci贸n del motor ---------- */

Motor.prototype.inicializar = function (opciones) {
  this.estado = Motor.ESTADOS.MENU;
  this.marcador = new Marcador({ setsAGanar: opciones.setsAGanar || 2, puntoDeOro: !!opciones.puntoDeOro });
  this.ladoSaque = 1;
  this.faltaSaque = false;
  this.dobleFalta = false;
  this.ultimoGolpeo = "A";
  this.tiempo = 0;
  this.puntoInicio = 0;
  this._swEnfriamiento = 0;
  this.eventos = [];
  this.saqueSec = null;
  this._animacionPausa = 0;
  this._teclaServirPrevia = false;
  /* Inicializar jugadores */
  this.jugadores = [
    new Jugador("A1", "A1", "A", { x: -6, z: -2 }),
    new Jugador("A2", "A2", "A", { x: -6, z: 2 }),
    new Jugador("B1", "B1", "B", { x: 6, z: -2 }),
    new Jugador("B2", "B2", "B", { x: 6, z: 2 })
  ];
  this.controlado = this.jugadores[0];
  this.ias = {};
  var self = this;
  this.jugadores.forEach(function (j) { self.ias[j.id] = new IA(opciones.dificultad || "intermedio", self.azar); });
  this._ultimoT = 0;
  this._raf = null;
}

function Motor(opciones) {
  opciones = opciones || {};
  this.azar = azar(opciones.semilla);
  this.mundo = new Mundo(PISTA);
  this.reglamento = new Reglamento({ puntoDeOro: !!opciones.puntoDeOro, setsAGanar: opciones.setsAGanar || 2 });
  this.marcador = new Marcador({ puntoDeOro: !!opciones.puntoDeOro, setsAGanar: opciones.setsAGanar || 2 });
  this.dificultad = opciones.dificultad || "intermedio";

  this.pelota = new Pelota(0, 1, 0);
  this.pelota.viva = false;

  this.jugadores = [
    new Jugador("A1", "A1", "A", { x: -6, z: -2 }),
    new Jugador("A2", "A2", "A", { x: -6, z: 2 }),
    new Jugador("B1", "B1", "B", { x: 6, z: -2 }),
    new Jugador("B2", "B2", "B", { x: 6, z: 2 })
  ];
  /* IA para LOS CUATRO. Antes se creaba solo para los tres que no se
     controlaban al empezar: en cuanto la persona cambiaba de jugador, el que
     dejaba de controlar se quedaba sin IA y el bucle reventaba cada frame
     (el partido se quedaba congelado). Quien está controlado por la persona
     se salta al actualizar, así que tener IA de sobra no estorba. */
  this.ias = {};
  var self = this;
  this.jugadores.forEach(function (j) {
    self.ias[j.id] = new IA(opciones.dificultad || "intermedio", self.azar);
  });

  this.controlado = this.jugadores[0];    // empieza el jugador A1
  this.estado = "saque";                  // saque | juego | punto | fin
  this.ladoSaque = 1;
  this.faltaSaque = false;
  this.dobleFalta = false;
  this.ultimoGolpeo = "A";
  this.tiempo = 0;
  this.puntoInicio = 0;
  this._swEnfriamiento = 0;
  this.eventos = [];                      // para las repeticiones y el HUD
  this.saqueSec = null;                   // secuencia de saque en marcha (Fase 3)
}

/* ---------- Ciclo ---------- */

/** Jugador al que le toca servir, según la rotación del marcador.
 *  Es el que se coloca en la zona de saque, el que ejecuta el gesto y el que
 *  golpea la pelota: nadie más puede sacar (antes el botón SACAR servía
 *  siempre, incluso cuando el turno era de otro). */
Motor.prototype.sacadorActual = function () {
  var m = this.marcador;
  var delEquipo = this.jugadores.filter(function (j) { return j.equipo === m.saque.equipo; });
  return delEquipo[m.saque.jugador % 2] || this.jugadores[0];
};

Motor.prototype.actualizar = function (dt) {
  this.tiempo += dt;
  this._swEnfriamiento = Math.max(0, this._swEnfriamiento - dt);
  this.mundo.limpiarSucesos();

  if (this.estado === "saque") {
    /* Mientras se espera el saque, los jugadores CAMINAN a su sitio (antes
       se les teletransportaba: A1 saltaba 9,5 m en un frame, que con
       personajes en pantalla se ve como un parpadeo).
       EXCEPCIÓN 1: el jugador controlado no se manda a ningún sitio, y aquí
       se le mueve con el teclado/táctil. Antes el controlado estaba congelado
       hasta que salía la pelota, y encima se le arrastraba a su posición de
       saque en cada frame: por eso "solo se podía sacar" y no se podía jugar.
       EXCEPCIÓN 2 (Fase 3): en cuanto el saque se ACEPTA, la fase de
       COLOCACIÓN ha terminado y manda el reloj del gesto (`_avanzarSaque`):
       nadie camina ni se le reordena el sitio mientras dura. Con el saque
       instantáneo de antes no había tiempo entre "colocados" y "pelota en
       juego", así que esto no se notaba; con el gesto de ~1,3 s, seguir
       llamando a `_colocarSaque` en cada frame arrastraba a la pareja del
       sacador por media pista durante el lanzamiento: el rally empezaba con
       los jugadores en otro sitio y el punto se quedaba corto. */
    if (!this.saqueSec) this._colocarSaque();
    var selfPre = this;
    this.preparando = false;
    this.jugadores.forEach(function (j) {
      if (j === selfPre.controlado) return;   // el suyo lo mueve la persona
      if (selfPre.saqueSec) return;           // con el gesto en marcha, quietos
      if (!j.andarHacia(dt)) selfPre.preparando = true;
    });
    this._moverHumano(dt);
    this.jugadores.forEach(function (j) { j.actualizar(dt); });
    /* ROTACIÓN REGLAMENTARIA: cuando el turno de saque es del RIVAL (o de
       alguien que no controlamos), el motor saca solo tras un segundo de
       cortesía, para que se vea la posición de saque. Antes el punto no
       arrancaba a menos que la persona pulsase SACAR. */
    this._saqueIA(dt);
    /* Fase 3: la pelota espera EN LA MANO del sacador (antes flotaba en el
       centro de la pista sin que se viera quién la tiene): así se ve el
       turno y el gesto de saque parte desde ahí. Si ya corre la secuencia,
       la manda esa. */
    if (!this.saqueSec) this._pelotaEnMano();
  } else {
    this.preparando = false;
  } if (this.estado === "juego") {
    /* Palas: durante el gesto el que devuelve la pelota es el CONTACTO real
       (`_contactoPala`), así que esas no se declaran (Jugador.cajaPala
       devuelve null). Sin gesto, la caja sigue de red de seguridad. */
    var palas = [];
    this.jugadores.forEach(function (j) {
      var c = j.cajaPala();
      if (c) palas.push({ id: j.id, equipo: j.equipo, caja: c });
    });
    this.mundo.definirPalas(palas);
    this.pelota.simular(dt, this.mundo);
    this._procesarSucesos();
    this._moverIA(dt);
    this._moverHumano(dt);
    this._golpearIA();
    this._golpearHumano();
    /* FASE 4: el contacto REAL. La pala impacta la pelota en la ventana del
       swing (`enContacto`) y quien cambia la velocidad de la pelota es este
       contacto, con la potencia y el tipo que se decidieron al empezar el
       gesto. Antes la pelota la devolvía una caja estática a 0,55 m y esta
       rama era inalcanzable (`alAlcance` excluye al que está golpeando), así
       que los swings no afectaban a la pelota NUNCA.
       El evento "golpe" se registra AQUÍ, cuando la pelota sale de verdad:
       antes se registraba al empezar el swing, de modo que un gesto que no
       llegaba a la pelota también contaba como golpe. */
    this._contactoPala();
    this._comprobarPunto();
    this.jugadores.forEach(function (j) { j.actualizar(dt); });
  }
  if (this.pelota.ultimoGolpe) this.pelota.ultimoGolpe.tiempo =
    (this.pelota.ultimoGolpe.tiempo || 0) + dt;
  /* Fase 3: la secuencia de saque avanza con su reloj en cualquier estado
     (el gesto termina incluso si el punto se pausa a mitad del mismo). */
  if (this.saqueSec) this._avanzarSaque(dt);
};

Motor.prototype.empezarPartido = function () {
  this.estado = Motor.ESTADOS.SAQUE;
  this.ladoSaque = 1;
  this._colocarSacador();     // quien saca, detrás de la línea
  this._colocarSaque();
  this.marcador.reiniciar();
  this.jugadores.forEach(function (j) { j.pos.set(j.pos.x, j.pos.y, j.pos.z); j.destino = null; j.swing = 0; j.tipoGolpe = null; });
  this._raf = requestAnimationFrame(this._bucle.bind(this));
};

/* OJO: aquí existía otra definición de `nuevoPunto` (la que queda más abajo,
   junto a `_punto`) que era la que realmente se usaba. Se eliminó ésta, que
   estaba muerta pero era peligrosa: llamaba a `_ganarSet` en cada punto con un
   equipo inventado y reiniciaba el marcador entero. La que manda NO reinicia
   el marcador (el punto ya está anotado) y solo prepara el siguiente saque. */

Motor.prototype.finPartido = function () {
  this.estado = Motor.ESTADOS.FIN;
  this.marcador.terminado = true;
  this._raf = requestAnimationFrame(this._bucle.bind(this));
};

Motor.prototype.cambiarDeJugador = function () {
  var equipo = this.controlado.equipo;
  var mios = this.jugadores.filter(function (j) { return j.equipo === equipo; });
  var indice = mios.indexOf(this.controlado);
  this.controlado = mios[(indice + 1) % mios.length];
  return this.controlado.id;
};

/* ---------- Bucle principal ---------- */

Motor.prototype._bucle = function (t) {
  if (this._raf) this._raf = requestAnimationFrame(this._bucle.bind(this));
  var dt = Math.min(0.05, (t - this._ultimoT) / 1000);
  this._ultimoT = t;
  this.tiempo += dt;
  this._swEnfriamiento = Math.max(0, this._swEnfriamiento - dt);
  this.mundo.limpiarSucesos();

  if (this.estado === Motor.ESTADOS.MENU) {
    this.jugadores.forEach(function (j) { j.actualizar(dt); });
  } else if (this.estado === Motor.ESTADOS.SAQUE) {
    this._actualizarSaque(dt);
  } else if (this.estado === Motor.ESTADOS.JUEGO) {
    this._actualizarJuego(dt);
  } else if (this.estado === Motor.ESTADOS.PANTO) {
    this._actualizarPunto(dt);
  } else if (this.estado === Motor.ESTADOS.FIN) {
    this.jugadores.forEach(function (j) { j.actualizar(dt); });
  }

  this.jugadores.forEach(function (j) { j.actualizar(dt); });
  if (this.pelota.ultimoGolpe) this.pelota.ultimoGolpe.tiempo = (this.pelota.ultimoGolpe.tiempo || 0) + dt;
};

/* ---------- Saque ---------- */

/** Coloca a quien saca — también si lo controla la persona — en su sitio
 *  reglamentario: DETRÁS de la línea de fondo (v0.4.1). Se llama UNA vez al
 *  empezar el punto; después la persona se mueve libremente.
 *  Medido en v0.4.0/v0.4.1: la persona sacaba desde x = −6 m (mitad del campo)
 *  porque nunca se la colocaba, y el límite del jugador (±9,9 m) ni siquiera le
 *  dejaba ir detrás de la línea. */
Motor.prototype._colocarSacador = function () {
  var pos = posicionSaque(this.marcador.saque.equipo, this.ladoSaque);
  var sac = this.sacadorActual();
  if (sac) {
    sac.pos.set(pos.x, 0, pos.z);
    sac.destino = null;
  }
};

Motor.prototype._colocarSaque = function (forzar) {
  var m = this.marcador;
  var equipoSaca = m.saque.equipo;
  var sacador = this.jugadores.filter(function (j) {
    return j.equipo === equipoSaca;
  })[m.saque.jugador % 2];
  var pos = posicionSaque(equipoSaca, this.ladoSaque);
  /* La IA camina hasta su sitio (sin teletransportes: en pantalla se veía un
     parpadeo). El controlado NO se arrastra frame a frame (la persona decide
     dónde está y así puede colocarse para recibir), PERO quien saca se coloca
     UNA vez, al empezar el punto, en su sitio reglamentario: DETRÁS de la
     línea de fondo. Medido en v0.4.0/v0.4.1: la persona sacaba desde x = −6 m,
     a 4 m de su línea, porque nunca se la colocaba. */
  /* El sacador de la IA camina hasta su sitio. El CONTROLADO lo coloca
     `_colocarSacador`, UNA vez al empezar el punto (aquí no: si se le colocara
     en cada frame sería el arrastre que rompía el control en v0.3.x). */
  if (sacador && sacador !== this.controlado) { sacador.irA(pos.x, pos.z); }
  var pareja = this.jugadores.filter(function (j) {
    return j.equipo === equipoSaca && j !== sacador;
  })[0];
  if (pareja && pareja !== this.controlado) {
    /* La pareja del sacador espera CERCA DE LA RED (línea de saque), no en el
       fondo: es la posición real del compañero en el dobles de pádel y deja el
       campo bien cubierto. Antes se le mandaba al 92 % del fondo. */
    pareja.irA(pos.x * 0.68, -pos.z);
  }
};

/* ---------- Secuencia de saque (v0.4.0: saque de PÁDEL) ---------- */
/* SAQUE REGLAMENTARIO DE PÁDEL, con UN solo reloj compartido por el botón/
   Espacio (main.servir) y la IA (_saqueIA): la timeline es idéntica en los dos
   casos y el gesto es el mismo.

     preparación  la pelota espera EN LA MANO, a la altura de la cintura, con
                  la pala preparada detrás.
     caída        se SUELTA la pelota y baja con la FÍSICA REAL del juego
                  (gravedad, rozamiento, rebote del suelo 0,72).
     contacto     la pala conecta DESPUÉS DEL BOTE, con la pelota subiendo y a
                  una altura por debajo de la cintura, como manda el reglamento.
     seguimiento  la pala continúa y el gesto termina.

   Nada de lanzar la pelota por encima de la cabeza ni de golpe aéreo: eso era
   un saque de tenis y no es pádel (defecto de identidad corregido en v0.4.0).

   La caída y el bote los resuelve la física de verdad (`Pelota.simular`), no
   una curva dibujada: por eso el contacto se detecta observando la pelota
   (ha botado y está subiendo a la altura de contacto) en lugar de fijar un
   instante a mano. */
var SAQUE_T_PREP = 0.55;      // fin de la preparación (pelota en la mano)
var SAQUE_Y_MANO = 0.95;      // altura de la mano con la pelota (cintura)
/* Altura del contacto, POR DEBAJO de la cintura (reglamento) y por debajo del
   punto más alto al que sube la pelota tras el bote (0,51 m cayendo desde
   0,95 m con el rebote del suelo 0,72): la pala la alcanza siempre. */
var SAQUE_Y_CONTACTO = 0.46;
/* Vuelo conservado: la pelota sale hacia el cuadro de recepción y tarda
   t0 = 0,9418 s en botar allí (medido desde v0.3.2), así que se recalcula vy
   con el MISMO tiempo desde la altura real del contacto:
   vy = (4,9·t0² − y0)/t0. Mismo alcance, mismo punto de bote de siempre. */
var SAQUE_T_VUELO = 0.9418;
var SAQUE_T_FIN = 1.60;       // fin del gesto (seguimiento incluido)
/* Tope de seguridad: si la física tarda más de lo previsto (rebote raro), el
   contacto se produce de todas formas para que el saque no se quede colgado. */
var SAQUE_T_TOPE = 2.60;

Motor.prototype.sacar = function (tipo) {
  if (this.estado !== "saque") return false;
  /* Sin teletransportes: hay que esperar a que el sacador llegue andando a su
     sitio. Si se intenta antes, no se saca (y la interfaz lo dice). */
  if (this.preparando) return false;
  /* FASE 3: el saque es una SECUENCIA con un solo reloj (preparación →
     lanzamiento → contacto). `sacar` solo la arranca: la pelota sale en el
     contacto, no al instante. */
  if (this.saqueSec) return false;
  var m = this.marcador;
  var equipoSaca = m.saque.equipo;
  var sacador = this.jugadores.filter(function (j) {
    return j.equipo === equipoSaca;
  })[m.saque.jugador % 2];
  if (!sacador) return false;
  this.saqueSec = {
    t: 0,
    tipo: tipo || "primero",
    equipo: equipoSaca,
    sacador: sacador,
    golpeado: false
  };
  /* El gesto: POSES_GOLPE.saque recorre su línea de tiempo con el reloj de
     la secuencia (swing = swDura·(1 − progreso), ver _avanzarSaque). */
  sacador.tipoGolpe = "saque";
  sacador.swing = sacador.swDura;
  sacador.saqueFase = "preparacion";
  sacador.saqueT = 0;              // segundos de gesto (lo usa el personaje)
  sacador.saqueContacto = null;
  this._pelotaEnMano();
  return true;
};

/** La pelota en la mano del sacador: espera del saque y preparación. */
Motor.prototype._pelotaEnMano = function (sac) {
  sac = sac || this.sacadorActual();
  if (!sac) return;
  var mir = sac.mirando;
  /* Mano sin pala (la izquierda del sacador): delante del cuerpo y un poco
     hacia su lado izquierdo, a la altura de la CINTURA, que es como se sujeta
     la pelota en el saque de pádel (antes se subía a 1,15 m y se lanzaba por
     encima de la cabeza: gesto de tenis). */
  this.pelota.pos.set(sac.pos.x + mir * 0.28, SAQUE_Y_MANO, sac.pos.z - 0.18 * mir);
  this.pelota.vel.set(0, 0, 0);
  this.pelota.viva = true;
  /* La pelota está EN LA MANO: el pintado la pone en el hueso de la mano del
     sacador (medido: con la posición fija se quedaba flotando junto al cuerpo,
     que era la queja). */
  this.pelotaEnMano = true;
};

/** Fin del gesto: la pose vuelve a la espera y se limpia el estado. */
Motor.prototype._terminarSaque = function (sac) {
  sac.swing = 0;
  sac.tipoGolpe = null;
  sac.saqueFase = null;
  sac.saqueT = null;
  sac.saqueContacto = null;
  this.saqueSec = null;
};

/** Avanza la secuencia de saque un frame: fase, pelota guionizada y
 *  contacto. La pose del sacador sigue el MISMO reloj (swing/swDura = 1 −
 *  progreso), y al contacto la pelota sale con la física de siempre. */
Motor.prototype._avanzarSaque = function (dt) {
  var s = this.saqueSec;
  if (!s) return;
  var sac = s.sacador;
  /* Si el punto se corta ANTES del contacto (punto forzado, fin de partido),
     el gesto se anula: no se lanza una pelota que ya no toca. */
  if (!s.golpeado && this.estado !== "saque") { this._terminarSaque(sac); return; }
  s.t += dt;
  var t = s.t;
  var mir = sac.mirando;
  var xS = sac.pos.x, zS = sac.pos.z;
  sac.saqueT = t;                       // el personaje lee el mismo reloj

  /* El gesto y la física comparten reloj: el swing del sacador recorre toda la
     secuencia (0 al empezar, 1 al terminar el seguimiento). */
  sac.swing = sac.swDura * Math.max(0, 1 - t / SAQUE_T_FIN);

  if (t < SAQUE_T_PREP) {
    /* --- Preparación: la pelota espera en la mano, a la cintura --- */
    sac.saqueFase = "preparacion";
    this._pelotaEnMano(sac);
  } else if (!s.golpeado) {
    /* --- Caída, bote y contacto (física REAL) --- */
    sac.saqueFase = "caida";
    if (!s.soltada) {
      /* Se suelta la pelota desde la mano, con una deriva lateral suave, como
         hace un jugador de verdad. A partir de aquí manda la física. */
      s.soltada = true;
      this.pelotaEnMano = false;
      this.pelota.pos.set(sac.pos.x + mir * 0.28, SAQUE_Y_MANO, sac.pos.z - 0.18 * mir);
      this.pelota.vel.set(0, 0, -0.12 * mir);
      this.pelota.efecto.set(0, 0, 0);
      this.pelota.viva = true;
    }
    /* Sin palas: durante el saque solo importan el suelo y los cristales, y la
       caja de la pala del propio sacador no debe devolver la pelota que está
       cayendo (para eso está el contacto, ver más abajo). */
    var palasAntes = this.mundo.palas;
    this.mundo.definirPalas([]);
    this.mundo.limpiarSucesos();
    this.pelota.simular(dt, this.mundo);
    this.mundo.limpiarSucesos();      // el bote del saque no es un bote del punto
    this.mundo.definirPalas(palasAntes);
    if (this.pelota.rebotes >= 1 &&
        this.pelota.pos.y >= SAQUE_Y_CONTACTO &&
        this.pelota.vel.y > 0) {
      s.golpeado = true;
    } else if (t > SAQUE_T_TOPE) {
      s.golpeado = true;               // por seguridad: el saque sale igual
    } else {
      return;                          // la pelota sigue su caída
    }

    /* --- CONTACTO: después del bote, con la pelota subiendo --- */
    sac.saqueFase = "contacto";
    s.golpeado = true;
    var xC = this.pelota.pos.x, yC = this.pelota.pos.y, zC = this.pelota.pos.z;
    /* El saque es siempre cruzado y debe botar en el cuadro de recepción (a
       6,95 m de la red, lado diagonal): misma velocidad horizontal de siempre
       (17,5; 13,5 en el segundo), con vy recalculada desde la altura real del
       contacto para conservar el tiempo de vuelo (y por tanto el mismo punto
       de bote y el mismo tiempo de reacción del receptor). */
    var dx = mir * 4.6 - xC, dz = -this.ladoSaque * 2.1 - zC;
    var d = Math.max(0.5, Math.hypot(dx, dz));
    /* Velocidad CALCULADA para que la pelota bote en el cuadro de recepción
       (v0.4.1). Antes se fijaba 17,5 m/s "a ojo": medido, la pelota botaba en
       x = 10,47 m, es decir FUERA de la pista (el fondo está en 10 m) y muy
       lejos del cuadro (la línea de saque está a 6,95 m). Con el mismo tiempo
       de vuelo (0,9418 s) y la distancia real al cuadro, el saque sale a
       ~11 m/s: es un 37 % más lento y ADEMÁS legal.
       El segundo saque se tira más corto y suave, como en el pádel real. */
    var v = d / SAQUE_T_VUELO * (s.tipo === "segundo" ? 0.86 : 1);
    var vy = (4.9 * SAQUE_T_VUELO * SAQUE_T_VUELO - yC) / SAQUE_T_VUELO;
    this.pelota.vel.set(dx / d * v, vy, dz / d * v);
    this.pelota.efecto.set(0, 0, 0);
    this.pelota.viva = true;
    this.pelota.rebotes = 0;          // el bote del saque no cuenta en el punto
    sac.saqueContacto = { x: xC, y: yC, z: zC };
    this.estado = "juego";
    this.ultimoGolpeo = s.equipo;
    this.puntoInicio = this.tiempo;
    this.eventos.push({ tipo: "saque", tiempo: this.tiempo, jugador: sac.id });
    Sonido.pala(0.6);
  }

  /* El seguimiento continúa aunque la pelota ya esté en juego. */
  if (t >= SAQUE_T_FIN) this._terminarSaque(sac);
};

/* ---------- Intenciones ---------- */

/** Saque de quien NO controla la persona (el rival, normalmente).
 *  Espera un segundo desde que todos están colocados para que el saque no
 *  parezca teletransportado, y luego saca como corresponde al turno. */
Motor.prototype._saqueIA = function (dt) {
  if (this.estado !== "saque" || this.preparando || this.saqueSec) { this._esperaSaque = 0; return; }
  var sacador = this.sacadorActual();
  if (!sacador || sacador === this.controlado) { this._esperaSaque = 0; return; }
  this._esperaSaque = (this._esperaSaque || 0) + dt;
  if (this._esperaSaque >= 1) this.sacar("primero");
};

Motor.prototype._moverHumano = function (dt) {
  if (this._intencion) {
    /* Coordenadas de pantalla (D = derecha, W = adelante) y no del mundo:
       con la cámara trasera, el eje +z del mundo es la derecha de la
       pantalla solo en el equipo A, así que en mundo las teclas no
       significaban lo que decían las etiquetas. */
    this.controlado.moverRelativo(this._intencion.dx, this._intencion.dz, dt);
  }
};

Motor.prototype._moverIA = function (dt) {
  var self = this;
  this.jugadores.forEach(function (j) {
    if (j === self.controlado) return;
    var ia = self.ias[j.id];
    if (!ia) return;                 // sin IA no se mueve solo
    var r = ia.pensar(j, self.pelota, dt, self.jugadores);
    j.mover(r.dx, r.dz, dt * (r.golpe ? 0.6 : 1));
  });
};

/** FASE 4: concreta el contacto de la pala de cada jugador con la pelota.
 *  Se llama cada frame del punto, después de que la IA y la persona hayan
 *  podido iniciar sus gestos. Devuelve el número de contactos (para pruebas
 *  y depuración). */
Motor.prototype._contactoPala = function () {
  if (!this.pelota.viva) return 0;
  /* UN solo contacto por frame, y el de la pala MÁS CERCANA (v0.4.1).
     Antes se recorrían los cuatro jugadores y todos los que estuvieran a
     alcance golpeaban la pelota el mismo frame: con las parejas a menos de
     1,3 m del balón, la pelota se devolvía dos o tres veces seguidas sin
     moverse del sitio y el punto era un enjambre (medido: 56 contactos por
     punto con viajes de 1,3 m entre contacto y contacto). */
  var mejor = null, mejorD = 1e9;
  for (var i = 0; i < this.jugadores.length; i++) {
    var j = this.jugadores[i];
    if (!j.enContacto(this.pelota)) continue;
    var d = j.distanciaA(this.pelota);
    if (d < mejorD) { mejorD = d; mejor = j; }
  }
  if (!mejor) return 0;
  var tipo = mejor.tipoGolpe;
  /* Desgaste: segundos de rally por encima de 1 s, normalizados a 0-0,45 a los
     25 s. A partir de ahí los tiros pierden fuerza y dirección, y el punto
     acaba (v0.4.1). */
  var desgaste = Math.max(0, Math.min(0.45, (this.tiempo - this.puntoInicio - 1) / 25));
  if (!mejor.aplicarGolpeSiPosible(this.pelota, desgaste)) return 0;
  this.ultimoGolpeo = mejor.equipo;
  /* El enfriamiento cubre todo el gesto (0,30 > swDura 0,28): antes era
     0,25 s, más corto que el swing, así que con el botón mantenido el gesto
     se reiniciaba y nunca se completaba (medido: 4 reinicios en 18 s). */
  this._swEnfriamiento = 0.30;
  Sonido.pala(1);
    this.eventos.push({ tipo: "golpe", jugador: mejor.id, golpe: tipo || "plano",
                      potencia: mejor.potencia, tiempo: this.tiempo });
  var ia = this.ias[mejor.id];
  if (ia && ia.trasGolpear) ia.trasGolpear();
  return 1;
};

Motor.prototype._golpearHumano = function () {
  if (!this._intencion) return;
  var i = this._intencion;
  var tipo = i.remate ? "remate" : "plano";
  if ((i.golpe || i.remate) && this._swEnfriamiento === 0) {
    /* Potencia medida para dar tiempo a reaccionar al rival (16/22 cruzaban
       la pista en ~1,0-1,3 s, injugable en el otro lado; con 13/17 el vuelo
       dura ~1,5 s y el punto se puede construir). */
    /* FASE 4: aquí solo se INICIA el gesto. La pelota la mueve el contacto
       real (`_contactoPala`), y el evento se registra allí.
       Potencia bajada de 16/22 a 13/17 (v0.4.1): medido, a 16 m/s la pelota
       cruzaba la pista en ~1 s y el punto moría sin dar tiempo a reaccionar. */
    this.controlado.golpear(this.pelota, tipo, i.remate ? 17 : 13);
  }
};

Motor.prototype._golpearIA = function () {
  var self = this;
  this.jugadores.forEach(function (j) {
    if (j === self.controlado) return;
    if (!self.pelota.viva) return;
    if (!j.alAlcance(self.pelota)) return;
    if (j.estaGolpeando()) return;
    var ia = self.ias[j.id];
    if (!ia) return;
    var r = ia.pensar(j, self.pelota, 0, self.jugadores);
    /* FASE 4: solo inicia el gesto; el evento y la recolocación llegan con
       el contacto real (`_contactoPala`). */
    if (r.golpe && j.golpear(self.pelota, r.golpe.tipo, r.golpe.potencia)) {
      self.ultimoGolpeo = j.equipo;
    }
  });
};

/* ---------- Sucesos de la física ---------- */

Motor.prototype._procesarSucesos = function () {
  var self = this;
  this.mundo.sucesos.forEach(function (s) {
    if (s.tipo === "suelo") {
      if (self.pelota.rebotes === 1) {
        self.eventos.push({ tipo: "bote", punto: s.punto, tiempo: self.tiempo });
        Sonido.bote();
      } else {
        /* Segundo bote: punto para el ÚLTIMO que golpeó (v0.4.1).
           La pelota bota dos veces en el campo del equipo que NO ha podido
           devolverla, así que el punto es de quien golpeó. Estaba al revés
           (se le daba al contrario), y se notaba mucho: tus tiros buenos te
           quitaban puntos. Verificado con una prueba dirigida: A golpea, la
           pelota bota dos veces en campo B -> el punto es de A. */
        self._punto(self.ultimoGolpeo, "doble bote");
      }
    }
    if (s.tipo === "red") {
      self._punto(self.reglamento.equipoContrario(self.ultimoGolpeo), "pelota a la red");
    }
    /* Golpe con la pala: se sabe quiién dio, así que el punto se puede
     * atribuir al equipo correcto si luego la pelota sale fuera. */
    if (s.tipo === "pala" && s.equipo) self.ultimoGolpeo = s.equipo;
  });
};

/** La pelota se ha salido de la pista: punto del contrario del último golpeo. */
Motor.prototype.pelotaFuera = function () {
  var l = PISTA;
  var x = this.pelota.pos.x, z = this.pelota.pos.z;
  var fuera = x < l.fondoPropio - 0.6 || x > l.fondoRival + 0.6 ||
              Math.abs(z) > l.ancho / 2 + 0.6;
  if (fuera) this._punto(this.reglamento.equipoContrario(this.ultimoGolpeo), "pelota fuera");
};

Motor.prototype._comprobarPunto = function () {
  if (this.estado !== "juego") return;
  this.pelotaFuera();
};

/* ---------- Puntos y partido ---------- */

Motor.prototype._punto = function (equipo, motivo) {
  var r = this.marcador.punto(equipo);
  Sonido.silbato();
    Sonido.aplauso();
    this.eventos.push({ tipo: "punto", equipo: equipo, motivo: motivo, tiempo: this.tiempo,
                      marcador: this.marcador.texto() });
  this.estado = "punto";
  this._trasPunto(r);
  /* Lado del saque: alterna punto a punto, PERO todo juego nuevo —y el
     primero del desempate— empieza desde el DERECHO, como manda el
     reglamento. Con el flip ciego, un juego de longitud impar (4-1 = 5
     puntos) dejaba el juego siguiente empezando por el izquierdo. */
  if (r.tipo === "juego" || r.tipo === "set" || r.tipo === "partido") {
    this.ladoSaque = 1;
  } else {
    this.ladoSaque = this.ladoSaque === 1 ? -1 : 1;
  }
  var self = this;
  setTimeout(function () { self.nuevoPunto(); }, 1200);
  return r;
};

/* Pausa tras el punto (1,2 s): el paso al siguiente saque lo hace
   `nuevoPunto`. Esta función no existía en ninguna parte y el bucle la
   llamaba cada frame, así que durante TODA la pausa saltaba un TypeError
   y los personajes se congelaban (no se actualizaban). */
Motor.prototype._actualizarPunto = function () {};

Motor.prototype._trasPunto = function (resultado) {
  if (resultado.tipo === "partido") {
    this.estado = "fin";
  }
};

Motor.prototype.nuevoPunto = function () {
  if (this.estado === "fin") return;
  /* Punto nuevo: quien saca se coloca UNA vez detrás de la línea de saque. */
  this._colocarSacador();
  /* Fase 3: si se corta una secuencia de saque a mitad del gesto, aquí se
     limpia (sin dejar al sacador con swing ni con la pose colgada). */
  if (this.saqueSec) this._terminarSaque(this.saqueSec.sacador);
  this.pelota.parar();
  this.pelota.pos.set(0, 1, 0);
  this.pelota.rebotes = 0;
  this.estado = "saque";
  this.faltaSaque = false;
  this.dobleFalta = false;
  this._colocarSaque();
};

Motor.prototype.cambiarJugador = function () {
  var equipo = this.controlado.equipo;
  var mios = this.jugadores.filter(function (j) { return j.equipo === equipo; });
  var indice = mios.indexOf(this.controlado);
  this.controlado = mios[(indice + 1) % mios.length];
  return this.controlado.id;
};

/* Punto de oro: en 40-40, el siguiente punto gana el juego. */
Motor.prototype.enPuntoDeOro = function () {
  return this.marcador.puntoDeOro &&
         this.marcador.puntos.A === 3 && this.marcador.puntos.B === 3;
};

export { Motor };
