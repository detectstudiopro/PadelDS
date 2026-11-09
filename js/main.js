/* PadelDS — arranque: monta la escena, el motor, los controles y la interfaz.
 */
"use strict";

import * as THREE from "../vendor/three.module.js";
import { Escena } from "../src/motor/Escena.js";
import { Motor } from "../src/motor/Motor.js";
import { Camaras } from "../src/camaras/Camaras.js";
import { HUD } from "../src/ui/HUD.js";
import { Teclado, TECLAS_DEFECTO, validarConfig, nombreTecla } from "../src/controles/Teclado.js";
import { Tactil } from "../src/controles/Tactil.js";
import { ConfigControles } from "../src/controles/ConfigControles.js";
import * as Sonido from "../src/audio/Sonido.js";
import { CLAVES, leer, escribir } from "../src/datos/Persistencia.js";
import { IA, NIVELES } from "../src/ia/IA.js";
import { Repeticiones } from "../src/motor/Repeticiones.js";
import { Calidad, AUTO } from "../src/motor/Calidad.js";
import { Torneo, Progreso, NOSOTROS } from "../src/torneos/Torneos.js";
import { Personaje, limpiarCacheGeometrias } from "../src/jugadores/Personaje.js";
import { crearPersonaje, precargarModelos } from "../src/jugadores/fabrica.js";

var COLOR_A = 0x4f7fd4;
var COLOR_B = 0x2fa88a;
var COLOR_PELOTA = 0xf2d21e;

function Juego() {
  this.ajustes = Object.assign(
    {
      dificultad: "intermedio", graficos: "medio", sets: 2, puntoDeOro: false,
      repeticiones: true          // repeticiones de los puntos destacados
    },
    leer(CLAVES.ajustes, {})
  );
  this.configControles = new ConfigControles();
  this.estado = "menu";
  this.ultimoT = 0;
  this._raf = null;
  this._estadoPrevio = "";    // para saber cuándo empieza y acaba un punto
  this._evDesde = 0;          // eventos del punto en curso (datos de la repetición)
  this._repeticionPendiente = null;
  /* Torneos: cuadro en curso (null = partido rápido suelto). */
  this.torneo = null;
  this.enfrentamiento = null;
  this.progreso = null;
  this._finAvisado = false;
}

/* ---------- Montaje del partido ---------- */

Juego.prototype.iniciar = function () {
  var self = this;

  var cont = document.getElementById("pista");
  /* Ajustes gráficos reales: resolución de render, distancia de dibujo, niebla,
     antialias y detalle de geometría. Se crean antes de montar el renderizador
     porque el antialias solo se puede pedir al crear el contexto WebGL. */
  this.calidad = new Calidad(this.ajustes.graficos);
  if (!this.escena) {
    /* La escena recibe la calidad para dimensionar su mapa de sombras: 512 en
       calidad media y 1024 en alta (v0.4.1), en lugar de un mapa fijo. */
    this.escena = new Escena(cont, { sombraMapa: this.calidad.cfg().sombraMapa });
  }
  /* El contenedor solo tiene tamaño cuando la pantalla de juego está visible.
     Se muestra ANTES de montar el renderizador: medirlo oculto daba 0x0 y la
     pantalla salía negra sin ningún error. */
  document.getElementById("juego").classList.remove("oculto");
  if (!this.escena.renderizador) {
    try {
      this.escena.montar({ calidad: this.calidad });
    } catch (e) {
      this.sinWebgl = true;
      this.escena.renderizador = null;
      console.warn("PadelDS: WebGL no disponible (" + (e && e.message || e) + ")");
    }
  }
  /* Sin WebGL no se puede dibujar. Se dice de forma clara en vez de quedarse
     en silencio con el menú abierto: el motor y el marcador siguen funcionando
     para que la partida se pueda seguir, pero la persona tiene que saber que
     no está viendo la pista. */
  this.escena.medir();
  var s = this.escena.escena;

  /* --- Jugadores visuales: personajes humanos completos (Fase 3) --- */
  if (!this.mallas) {
    this.mallas = {};
    /* El detalle sale de los ajustes graficos: en bajo se ocultan las piezas
       pequenas (ojos, orejas, muñequeras), que es carga grafica real. */
    var niv = this.calidad ? { bajo: 1, medio: 2, alto: 3 }[this.calidad.nivel] || 2 : 2;
    for (var i = 0; i < 4; i++) {
      /* Modelos reales (v0.5.0) si están cargados; si no, el esqueleto
         procedural de siempre. `fabrica.js` decide y deja recuperable el
         sistema anterior: un fallo de carga no deja el juego sin gráficos. */
      var creado = crearPersonaje({
        indice: i,
        equipo: i < 2 ? 0 : 1,
        /* OJO: `this.motor` aun no existe aqui (se crea mas abajo). El nombre
           sale del indice y el "quien mando" lo pone _pintar3D cada frame. */
        nombre: ["A1", "A2", "B1", "B2"][i],
        calidad: niv,
        altura: 1.75 + (i % 3) * 0.028,     // alturas distintas, proporcion humana
        controlado: i === 0
      }, this._modelos);
      var personaje = creado.personaje;
      s.add(personaje.grupo);
      this.mallas[i] = {
        grupo: personaje.grupo, halo: personaje.halo,
        personaje: personaje, tipo: creado.tipo
      };
    }
    /* Pelota de pádel (v0.4.0): la construye la escena con el radio de la
       FÍSICA, así que lo que se ve y lo que rebota son la misma pelota. El halo
       de ayuda se puede desactivar con los ajustes gráficos. */
    var detPelota = (this.calidad && this.calidad.detalle().pelota) || [16, 12];
    var conTex = !!(this.calidad && this.calidad.cfg().tex);
    var pelotaMalla = this.escena.crearPelota({
      segmentos: detPelota,
      tex: conTex,
      halo: conTex,
      haloTex: this._texHaloPelota()
    });
    this.mallaPelota = pelotaMalla.malla;
    this.haloPelota = pelotaMalla.halo;

    s.add(this.mallaPelota);
    this.mallasPelota = this.mallaPelota;
  }

  this.motor = new Motor({
    dificultad: this.ajustes.dificultad,
    setsAGanar: this.ajustes.sets,
    puntoDeOro: this.ajustes.puntoDeOro
  });
  this.camaras = new Camaras(this.escena, cont);
  this.escena.camaras = this.camaras;   // para que la escena las ajuste al medir
  this.escena.camara = this.camaras.actual;
  this.hud = new HUD();
  this.hud.enCamara = function (n) { self.camaras.conmutar(n); self.hud.resaltarCamara(n); };

  /* Repeticiones: se graban datos reales de cada punto y se reproducen a
     cámara lenta si el punto lo merece. Se pueden desactivar en Ajustes. */
  this.repeticiones = new Repeticiones({
    activas: this.ajustes.repeticiones !== false,
    lentitud: 0.35
  });
  /* Progreso: títulos y participación en torneos, guardado en local. */
  if (!this.progreso) this.progreso = new Progreso({
    leer: function () { return leer(CLAVES.progreso, null); },
    escribir: function (v) { escribir(CLAVES.progreso, v); return true; }
  });

  this.teclado = new Teclado(this.configControles.config);
  this.teclado.enCambio = function () { self.cambiarJugador(); };
  this.teclado.conectar();
  this._onPausa = function (e) {
    /* Cualquier tecla corta la repetición (así lo dice la banda del HUD). */
    if (self.repeticiones && self.repeticiones.reproduciendo) {
      self.saltarRepeticion();
      return;
    }
    if (e.code === "Escape") self.pausar();
  };
  window.addEventListener("keydown", this._onPausa);

  this.tactil = new Tactil(document.getElementById("tactil"));
  this.tactil.montar();

  this.hud.actualizar(this.motor);
  this.hud.resaltarCamara(1);
  this.estado = "jugando";
  this.ultimoT = performance.now();
  /* Se aplica la calidad elegida (resolución, distancia, niebla, sombras). */
  if (this.calidad) {
    if (this.escena.renderizador) this.calidad.aplicar(this.escena);
    /* aplicarCalidad funciona tambien sin renderizador (la estela no depende
       de WebGL). Antes se saltaba entera y la escena no seguia la calidad. */
    if (this.escena.aplicarCalidad) this.escena.aplicarCalidad(this.calidad);
  }
  this._conectarRaton();
  /* OJO: `_bucle` se pasa a requestAnimationFrame como función suelta, así que
   hay que fijarle `this`; si no, en modo estricto llega undefined y el primer
   frame muere con "Cannot read properties of undefined". */
this._raf = requestAnimationFrame(this._bucle.bind(this));
  this.hud.mensaje(this.sinWebgl
    ? "Sin 3D en este navegador: el partido se juega, pero no verás la pista."
    : "¡A jugar! Pulsa SACAR para el primer saque");
  /* Diagnóstico técnico en consola: tamaño real del lienzo y número de
     objetos dibujados. Si algún día vuelve a verse la pantalla negra, esto dice
     de inmediato si el problema es el tamaño o la escena. */
  /* OJO: se llama desde la consola como MDS_PADELDS_DIAG(), así que `this` es
     window y no el juego: hay que capturarlo en la clausura o revienta. */
  var selfDiag = this;
  window.MDS_PADELDS_DIAG = function () {
    var cav = document.querySelector("#pista canvas");
    var camaras = selfDiag.camaras;
    return {
      webgl: !selfDiag.sinWebgl,
      canvas: cav ? { w: cav.width, h: cav.height, css: getComputedStyle(cav).width + "x" + getComputedStyle(cav).height } : null,
      contenedor: { w: document.getElementById("pista").clientWidth, h: document.getElementById("pista").clientHeight },
      objetos: selfDiag.escena && selfDiag.escena.escena ? selfDiag.escena.escena.children.length : 0,
      camara: camaras ? camaras.indice : null,
      posCamara: camaras && camaras.actual ? camaras.actual.position.toArray().map(function (n) { return +n.toFixed(1); }) : null,
      calidad: selfDiag.calidad ? selfDiag.calidad.nivel : null,
      /* Capa visual: si esto sale a 0, la escena no se construyó y la pantalla
         se ve negra aunque el motor funcione. Sirve para diagnosticarlo. */
      personajes: selfDiag.mallas ? Object.keys(selfDiag.mallas).filter(function (k) {
        return selfDiag.mallas[k] && selfDiag.mallas[k].personaje;
      }).length : 0,
      pelota: !!(selfDiag.mallasPelota),
      estado: selfDiag.estado
    };
  };
};

/* ---------- Entrada ---------- */

Juego.prototype._entrada = function () {
  /* El navegador no deja sonar nada hasta que la persona toca algo: el audio se
     enchufa en el primer gesto (y de ahi en adelante ya suena solo). */
  if (!this._audioPuesto) {
    this._audioPuesto = true;
    Sonido.activar();
  }
  var t = this.tactil.leer();
  var k = this.teclado.leer();
  var i = {
    dx: k.dx + t.dx,
    dz: k.dz + t.dz,
    golpe: k.golpe || t.golpe,
    remate: k.remate || t.remate
  };
  /* CAMBIO de jugador por FLANCO (al pulsar), no mientras se mantiene.
     Medido: llamándolo en cada frame, el jugador cambiaba decenas de veces por
     segundo (A1→A2→A1…) mientras el dedo estaba en el botón: el foco no se
     veía cambiar y parecía que el botón no hacía nada. */
  var cambio = t.cambiar || k.cambiar;
  if (cambio && !this._cambioPrevio) this.cambiarJugador();
  this._cambioPrevio = cambio;
  /* Saque con la MISMA tecla de golpe (Espacio), solo al pulsarla (flanco):
     la ayuda siempre dijo "saca con la barra espaciadora", pero hasta ahora
     la única vía era el botón SACAR, y la persona no encontraba cómo empezar
     el punto. Así se juega el punto entero con el teclado. */
  var pulsado = i.golpe || i.remate;
  if (pulsado && !this._golpePrevio && this.motor.estado === "saque") this.servir();
  this._golpePrevio = pulsado;
  this.motor._intencion = i;
};

/** Textura del halo de la pelota: un degradado radial suave (canvas). */
Juego.prototype._texHaloPelota = function () {
  if (this._texHalo) return this._texHalo;
  var c = document.createElement("canvas");
  c.width = 64; c.height = 64;
  var g = c.getContext("2d");
  var grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, "rgba(255,246,200,0.95)");
  grad.addColorStop(0.35, "rgba(255,240,170,0.45)");
  grad.addColorStop(1, "rgba(255,235,150,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  this._texHalo = new THREE.CanvasTexture(c);
  return this._texHalo;
};

Juego.prototype.cambiarJugador = function () {
  var id = this.motor.cambiarJugador();
  this.hud.mensaje("Controlas a " + id);
};

Juego.prototype.servir = function () {
  if (this.motor.estado !== "saque") return;
  /* Los jugadores caminan a su sitio de saque: si aún no han llegado, se avisa
     en vez de sacar desde donde cada uno se haya quedado. */
  if (this.motor.preparando) {
    this.hud.mensaje("Los jugadores se estan colocando...");
    return;
  }
  /* ROTACIÓN REGLAMENTARIA: el saque es de quien le toca. Si el turno es del
     equipo rival, el motor saca solo (se avisa); si es de nuestro equipo, se
     puede servir tanto con el jugador controlado como con su compañero (el
     gesto lo ejecuta siempre el sacador real). */
  var sacador = this.motor.sacadorActual();
  if (sacador.equipo !== this.motor.controlado.equipo) {
    this.hud.mensaje("Le toca sacar a " + sacador.id + ": espera su saque");
    return;
  }
  if (this.motor.sacar("primero")) {
    this.hud.mensaje("¡Saque!");
  } else {
    /* Fase 3: si la secuencia de saque ya corre (doble pulsación o saque en
       curso), no se reinicia: la interfaz lo dice y ya está en marcha. */
    this.hud.mensaje("El saque ya esta en marcha");
  }
};

/* ---------- Pintado 3D ---------- */

Juego.prototype._pintar3D = function (dt) {
  var m = this.motor;
  /* Tiempo REAL para la animación (con cotas por ambos lados): antes se pasaba
     siempre 1/60, así que a cualquier fps distinto de 60 la animación medía una
     velocidad que no era la real y los pies se deslizaban. Si dt viene negativo
     (reloj de requestAnimationFrame por detrás de performance.now), se acota a
     0 en lugar de desandar el movimiento. */
  var dta = Math.max(0, Math.min(0.05, dt > 0 ? dt : 1 / 60));
  /* Celebracion/derrota: se lee el ultimo evento de punto del motor. */
  var celebrando = false, derrotado = false;
  if (m.estado === "punto") {
    var ultimo = null;
    for (var q = m.eventos.length - 1; q >= 0; q--) {
      if (m.eventos[q].tipo === "punto") { ultimo = m.eventos[q]; break; }
    }
    if (ultimo) {
      var mio = ultimo.equipo === m.controlado.equipo;
      celebrando = mio; derrotado = !mio;
    }
  }

  for (var i = 0; i < 4; i++) {
    var j = m.jugadores[i];
    var mall = this.mallas[i];
    if (!j || !mall) continue;
    if (mall.personaje) {
      /* El personaje se anima con el estado real del motor: posicion,
         velocidad medida, golpe en curso y reaccion al punto.
         FASE 1 (locomoción): con el dt REAL del frame (ver `dta`). Antes se
         pasaba 1/60 fijo, así que a 120 Hz la animación medía el doble de
         velocidad de la que llevaba el cuerpo (pose de correr con el jugador
         casi quieto) y la cadencia del paso no dependía del avance real. */
      mall.personaje.actualizar(dta, {
        jugador: j, pelota: m.pelota, celebrando: celebrando, derrotado: derrotado,
        /* Estado del motor: para la pose de SOSTENER la pelota mientras se
           espera el saque (el sacador pone la mano sin pala delante del cuerpo,
           a la altura de la cintura, con la pelota dentro). */
        estadoMotor: m.estado, esSacador: j === m.sacadorActual()
      });
      mall.personaje.setControlado(j === m.controlado);
    } else {
      mall.grupo.position.x = j.pos.x;
      mall.grupo.position.z = j.pos.z;
      mall.grupo.rotation.y = j.mirando > 0 ? Math.PI / 2 : -Math.PI / 2;
      mall.halo.visible = (j === m.controlado);
    }
  }
  /* --- La pelota: en la MANO del sacador mientras la sujeta ---
     Medido: con la posición fija se quedaba flotando junto al cuerpo, que era
     la queja. Ahora se cuelga del hueso de la mano (la del sacador, la que no
     lleva pala) con un pequeño offset hacia la palma. */
  var posPelota = m.pelota.pos;
  /* --- IMPACTO VISUAL del saque (v0.6.3) ---
     El contacto real del saque cae a 0,98 m del hombro y el brazo solo alcanza
     0,55 m: la pala se queda a 0,44 m de la pelota (medido) y el golpe no se ve.
     El choque lo guioniza el motor, asi que en los frames del impacto la pelota
     se pone EXACTA en la cara de la pala: se ve el golpe sin tocar la fisica. */
  if (!this._golpeVisto) this._golpeVisto = false;
  if (!this._impactoVisual) this._impactoVisual = 0;
  if (m.saqueSec && m.saqueSec.golpeado && !this._golpeVisto) {
    this._golpeVisto = true;
    this._impactoVisual = 4;
  }
  if (!m.saqueSec) this._golpeVisto = false;
  if (this._impactoVisual > 0) {
    var sacV = m.sacadorActual();
    var iSacV = sacV ? m.jugadores.indexOf(sacV) : -1;
    var pjV = iSacV >= 0 ? this.mallas[iSacV].personaje : null;
    if (pjV && pjV.puntoPala) {
      var caraV = pjV.puntoPala();
      posPelota = { x: caraV.x, y: caraV.y, z: caraV.z };
    }
    this._impactoVisual--;
  }
  if (m.pelotaEnMano) {
    var sac = m.sacadorActual();
    var iSac = sac ? m.jugadores.indexOf(sac) : -1;
    var mallSac = iSac >= 0 ? this.mallas[iSac] : null;
    var pjSac = mallSac && mallSac.personaje;
    var mano = pjSac && pjSac.huesos ? (pjSac.huesos.lefthand || pjSac.huesos.lefthandbase) : null;
    if (mano) {
      var pm = mano.getWorldPosition(new (Object.getPrototypeOf(mano.position).constructor)());
      /* Hacia el centro del cuerpo y un poco al frente de la palma. */
      var fwd = new (Object.getPrototypeOf(mano.position).constructor)(0, 0, 1)
        .transformDirection(mano.matrixWorld);
      posPelota = { x: pm.x + fwd.x * 0.06, y: pm.y + 0.02, z: pm.z + fwd.z * 0.06 };
    }
  }
  this.mallasPelota.position.set(posPelota.x, posPelota.y, posPelota.z);
  this.mallasPelota.visible = m.pelota.viva;
  /* El halo mira siempre a la camara para que se lea como un disco, no como
     una linea cuando se ve de canto. */
  if (this.haloPelota && this.haloPelota.visible) {
    var pc = this.camaras.actual.position;
    this.haloPelota.lookAt(pc.x, pc.y, pc.z);
  }
  /* Estela: rastro con las posiciones reales que va recorriendo la pelota */
  if (this.escena.actualizarEstela) {
    /* Fase 3: mientras el saque espera o se lanza (estado "saque") la pelota
       va en la mano del sacador: no deja estela hasta que sale de verdad. */
    if (m.pelota.viva && m.estado !== "saque") {
      this.escena.actualizarEstela(m.pelota.pos, true);
    } else {
      this.escena.limpiarEstela();
    }
  }
  this.camaras.seguir(m.controlado, m.pelota, 1 / 60);
};

/* ---------- Repeticiones ---------- */

/* Graba el punto frame a frame y decide al terminar si merece repetición. */
Juego.prototype._grabarPunto = function (dt) {
  var m = this.motor;
  var r = this.repeticiones;
  if (!r.activas) return;

  if (m.estado === "juego") {
    if (this._estadoPrevio !== "juego") {
      /* Empieza el punto: se abre la grabación con el estado del saque. */
      r.empezar({ saque: m.marcador.saque, marcador: m.marcador.texto() });
      this._evDesde = m.eventos.length;
    }
    r.grabar({
      pelota: { x: m.pelota.pos.x, y: m.pelota.pos.y, z: m.pelota.pos.z },
      jugadores: m.jugadores.map(function (j) {
        return { x: j.pos.x, z: j.pos.z, swing: j.swing, tipoGolpe: j.tipoGolpe };
      }),
      marcador: m.marcador.texto()
    });
  } else if (m.estado === "punto" && this._estadoPrevio === "juego") {
    /* Fin del punto: se miran los hechos reales para decidir. */
    var evs = m.eventos.slice(this._evDesde);
    var p = null;
    for (var i = 0; i < evs.length; i++) if (evs[i].tipo === "punto") { p = evs[i]; break; }
    var hechos = {
      golpes: evs.filter(function (e) { return e.tipo === "golpe"; }).length,
      remates: evs.filter(function (e) { return e.tipo === "golpe" && e.golpe === "remate"; }).length,
      juntoCristal: !!p && p.motivo === "pelota fuera",
      ganadorJuntoRed: !!p && p.motivo === "pelota a la red"
    };
    var info = r.terminar(hechos);
    if (info) {
      this._repeticionPendiente = info;
      var texto = "REPETICIÓN · " + info.motivos.join(" · ") +
                  " · " + info.golpes + " golpes";
      r.reproducir();
      this.hud.repeticion(texto + "  (pulsa una tecla para seguir)");
      this.hud.mensaje("Repetición del punto");
    }
  }
  this._estadoPrevio = m.estado;
};

/* Un paso de la repetición: mueve las mallas a lo grabado. */
Juego.prototype._pasoRepeticion = function (dt) {
  var e = this.repeticiones.paso(dt);
  if (!e) { this.hud.repeticion(); this._repeticionPendiente = null; return; }
  var mallas = this.mallas;
  /* El partido está parado: se dibuja lo GRABADO. Los personajes se animan
     con las posiciones grabadas como si fueran las reales, así se mueven las
     piernas y los brazos durante la repetición. ANTES solo se trasladaba el
     grupo y los jugadores se quedaban CONGELADOS en su pose (defecto real:
     "los jugadores no mueven brazos ni pies"). */
  var falsa = { pos: { x: e.b[0], y: e.b[1], z: e.b[2] } };
  for (var i = 0; i < 4; i++) {
    var pj = e.j[i];
    var mall = mallas[i];
    if (!pj || !mall) continue;
    if (mall.personaje) {
      /* Jugador falso con la posición grabada: `actualizar` mide la velocidad
         por diferencia de posición, así que el ciclo de paso sale del
         movimiento real de la jugada, no de un número inventado. */
      var real = this.motor.jugadores[i];
      /* FASE 5: se reproduce el GESTO grabado (swing y tipo de golpe), no un
         jugador quieto: así la repetición muestra el golpe real del punto.
         `saqueFase`/`saqueContacto` no se graban (el saque es un gesto del
         motor), así que en la repetición el saque se ve como el swing que
         deja detrás, que es exactamente lo que el sacador hizo. */
      var gesto = e.s && e.s[i] ? e.s[i] : [0, null];
      mall.personaje.actualizar(dt, {
        jugador: { pos: { x: pj[0], z: pj[1] }, swing: gesto[0], tipoGolpe: gesto[1],
                   swDura: real ? real.swDura : 0.28, mirando: real ? real.mirando : 1 },
        pelota: falsa, celebrando: false, derrotado: false
      });
    } else {
      mall.grupo.position.x = pj[0];
      mall.grupo.position.z = pj[1];
    }
  }
  this.mallasPelota.position.set(e.b[0], e.b[1], e.b[2]);
  this.mallasPelota.visible = true;
  /* La cámara sigue la pelota GRABADA, no la del partido (que está parado). */
  this.camaras.seguir(this.motor.controlado, falsa, dt);
};

Juego.prototype.saltarRepeticion = function () {
  if (!this.repeticiones.reproduciendo) return;
  this.repeticiones.parar();
  this.repeticiones.limpiar();
  this._repeticionPendiente = null;
  this.hud.repeticion();
  this.ultimoT = performance.now();
};

/* ---------- Camara con raton y trackpad ---------- */

/** Gira la vista con ratón, trackpad y teclado.
 *  - Arrastrar (ratón o superficie del trackpad pulsada) gira la vista.
 *  - Dos dedos sobre el trackpad llega como `wheel`: es el gesto NATURAL
 *    del trackpad, y antes no existía ninguna vía de entrada para él (solo
 *    pointerdown+pointermove), que es por lo que en Safari y en Chrome la
 *    vista "no se movía con el trackpad".
 *  - Flechas del teclado giran la vista también (sin ratón).
 *  Solo responde al puntero cuando no es táctil: en pantalla táctil los
 *  gestos se los quedan el joystick y los botones. */
var SENS_RUEDA = 0.0022;   // radianes por unidad de `wheel` (deltaMode 0)

Juego.prototype._conectarRaton = function () {
  var self = this;
  var cav = this.escena.renderizador && this.escena.renderizador.domElement;
  if (!cav) return;
  cav.style.touchAction = "none";
  this._raton = { abajo: false, x: 0, y: 0 };

  cav.addEventListener("pointerdown", function (e) {
    if (e.pointerType && e.pointerType !== "mouse") return;   // tactil: sus controles
    self._raton.abajo = true;
    self._raton.x = e.clientX;
    self._raton.y = e.clientY;
    /* El capturado solo sirve para seguir recibiendo el raton si sale del
       lienzo. Si el puntero es sintetico (pruebas automatizadas) no existe y
       lanza excepcion: se ignora porque igual se escucha en window. */
    try { if (cav.setPointerCapture) cav.setPointerCapture(e.pointerId); }
    catch (eCaptura) { /* puntero sintetico: no hay nada que capturar */ }
  });
  window.addEventListener("pointermove", function (e) {
    if (!self._raton.abajo || !self.camaras) return;
    var dx = e.clientX - self._raton.x;
    var dy = e.clientY - self._raton.y;
    self._raton.x = e.clientX;
    self._raton.y = e.clientY;
    if (dx === 0 && dy === 0) return;
    self.camaras.raton(dx, dy);
  });
  var soltar = function () { self._raton.abajo = false; };
  window.addEventListener("pointerup", soltar);
  window.addEventListener("pointercancel", soltar);

  /* --- ZOOM táctil: pinza con dos dedos sobre la pista ---
     En el móvil no hay rueda: dos dedos abriendo o cerrando acercan o alejan la
     cámara. Se mide la distancia entre los dos dedos y su variación se pasa al
     zoom. Se escucha sobre el lienzo para no estorbar al joystick ni a los
     botones, que tienen sus propias zonas. */
  var pinza = null;
  cav.addEventListener("touchstart", function (e) {
    if (e.touches.length === 2) {
      var dx = e.touches[0].clientX - e.touches[1].clientX;
      var dy = e.touches[0].clientY - e.touches[1].clientY;
      pinza = Math.hypot(dx, dy);
      self._zoomRueda = true;
    }
  }, { passive: true });
  cav.addEventListener("touchmove", function (e) {
    if (!self.camaras || e.touches.length !== 2 || !pinza) return;
    e.preventDefault();
    var dx = e.touches[0].clientX - e.touches[1].clientX;
    var dy = e.touches[0].clientY - e.touches[1].clientY;
    var d = Math.hypot(dx, dy);
    if (d > 4) self.camaras.zoom((d - pinza) / 110);
    pinza = d;
  }, { passive: false });
  var finPinza = function () { pinza = null; self._zoomRueda = false; };
  cav.addEventListener("touchend", finPinza, { passive: true });
  cav.addEventListener("touchcancel", finPinza, { passive: true });

  /* Trackpad / rueda: mismo camino que el arrastre (raton), así que la
     sensación es la misma en los tres casos. Se escucha en `window` para que
     el scroll sirva aunque el puntero esté sobre el marcador o la ayuda.
     OJO: `raton(dx, dy, sens)` multiplica por la sensibilidad dentro: hay que
     pasarla, no pre-multiplicar (si no, se aplica dos veces y casi no gira).
     CON CONTROL (tecla de modificado o gesto sobre el canvas) = ZOOM: acerca y
     aleja la cámara en lugar de girar la vista. Es el gesto natural del trackpad
     (pinza) y el de la rueda del ratón. */
  window.addEventListener("wheel", function (e) {
    if (!self.camaras || self.estado !== "jugando") return;
    e.preventDefault();
    if (e.ctrlKey || e.metaKey || self._zoomRueda) {
      /* Pinza del trackpad o rueda con control: cuanto más pequeño sea el
         deltaY, más fino es el ajuste (las ruedas de rata dan 100 por click). */
      var pasos = -e.deltaY * (e.deltaMode === 1 ? 0.033 : 0.01);
      self.camaras.zoom(pasos);
      return;
    }
    self.camaras.raton(e.deltaX, e.deltaY, SENS_RUEDA);
  }, { passive: false });

  /* Flechas: girar la vista sin ratón (cada pulsación equivale a arrastrar
     ~22 px, con la sensibilidad de ratón por defecto). Mayúsculas = más fino. */
  window.addEventListener("keydown", function (e) {
    if (!self.camaras || self.estado !== "jugando") return;
    var paso = e.shiftKey ? 8 : 22;   // "pixeles" equivalentes por pulsación
    if (e.code === "ArrowLeft") self.camaras.raton(-paso, 0);
    else if (e.code === "ArrowRight") self.camaras.raton(paso, 0);
    else if (e.code === "ArrowUp") self.camaras.raton(0, -paso);
    else if (e.code === "ArrowDown") self.camaras.raton(0, paso);
    /* ZOOM con el teclado: + y - acercan y alejan (también valen los del teclado
       numérico), y 0 vuelve al encuadre de siempre. */
    else if (e.code === "NumpadAdd" || e.code === "Equal" || e.key === "+") {
      self.camaras.zoom(1);
    } else if (e.code === "NumpadSubtract" || e.code === "Minus" || e.key === "-") {
      self.camaras.zoom(-1);
    } else if (e.code === "Numpad0" || e.code === "Digit0") {
      self.camaras.zoomReiniciar();
    } else return;
    e.preventDefault();
  });
};

/* ---------- Ciclos de interfaz ---------- */

Juego.prototype.pausar = function () {
  if (this.estado !== "jugando") return;
  /* Si hay repetición en curso, se corta antes de pausar: si no, al volver el
     partido estaría congelado en el pase y el jugador no sabría por qué. */
  if (this.repeticiones.reproduciendo) this.saltarRepeticion();
  this.estado = "pausa";
  if (this._raf) cancelAnimationFrame(this._raf);
  document.getElementById("pausa").classList.remove("oculto");
};

Juego.prototype.seguir = function () {
  if (this.estado !== "pausa") return;
  document.getElementById("pausa").classList.add("oculto");
  this.estado = "jugando";
  this.ultimoT = performance.now();
  /* OJO: `_bucle` se pasa a requestAnimationFrame como función suelta, así que
   hay que fijarle `this`; si no, en modo estricto llega undefined y el primer
   frame muere con "Cannot read properties of undefined". */
this._raf = requestAnimationFrame(this._bucle.bind(this));
};

/* ---------- Bucle único de partido ---------- */

Juego.prototype._bucle = function (t) {
  var self = this;
  if (self.estado !== "jugando") return;
  /* El bucle NUNCA se debe caer. Antes, si el código de enmedio lanzaba una
     excepción (WebGL real con GPU, un dato raro, una matriz sin actualizar),
     el partido se quedaba CONGELADO y en silencio: los jugadores dejaban de
     mover brazos y pies y no se sabía por qué (defecto real reportado).
     Ahora cualquier error se registra, se avisa en pantalla y el bucle
     SIGUE: el juego no se para por un fallo puntual. */
  try {
    self._pasoJuego(t);
  } catch (e) {
    self._erroresBucle = (self._erroresBucle || 0) + 1;
    /* No llenar la consola: se avisa el primero y luego cada 60 frames. */
    if (self._erroresBucle === 1 || self._erroresBucle % 60 === 0) {
      console.error("PadelDS: error en el bucle del juego:", e);
      if (self.hud) self.hud.mensaje("Aviso del juego: " + String((e && e.message) || e).slice(0, 50), "error");
    }
  }
  /* Se reprograma SIEMPRE, incluso si ha habido un error. */
  self._raf = requestAnimationFrame(self._bucle.bind(self));
};

/** Un paso del partido. Separado de `_bucle` para que el bucle pueda
 *  capturar cualquier error sin dejar de funcionar. */
Juego.prototype._pasoJuego = function (t) {
  var self = this;
  var dt = Math.min(0.05, (t - self.ultimoT) / 1000);
  self.ultimoT = t;

  if (self.repeticiones.reproduciendo) {
    /* Durante la repetición el partido está parado: se dibuja lo grabado. */
    self._pasoRepeticion(dt);
  } else {
    self._entrada();
    self.motor.actualizar(dt);
    self._grabarPunto(dt);
    self._pintar3D(dt);
    self.hud.actualizar(self.motor);
  }
  /* Gráficos automáticos: mide los fps y ajusta la resolución si hace falta. */
  if (self.calidad && self.calidad.nivel === "auto") {
    var cambio = self.calidad.medir(dt);
    if (cambio) {
      self.calidad.aplicar(self.escena);
      self.hud.mensaje("Gráficos: " + cambio, "info");
    }
  }
  /* Fin del partido: se anota el resultado en el cuadro si estamos en torneo. */
  if (self.motor.marcador.terminado && !self._finAvisado) {
    self._finAvisado = true;
    self._finPartido();
  }
  self.escena.pintar();
};

/* ---------- Fin de partido ---------- */

Juego.prototype._finPartido = function () {
  var m = this.motor;
  var ganamosNosotros = (m.marcador.sets.A || 0) > (m.marcador.sets.B || 0);
  var marcador = m.marcador.texto();
  this.progreso.registrarPartido(ganamosNosotros);

  if (this.torneo && this.enfrentamiento) {
    /* En torneo: el ganador del enfrentamiento es nuestra pareja o la rival. */
    var e = this.torneo.buscar(this.enfrentamiento.id);
    if (e) {
      var ganador = ganamosNosotros ? NOSOTROS : (e.a.propio ? e.b : e.a);
      this.torneo.resultado(e.id, ganador, {
        setsGanador: ganamosNosotros ? marcador.setsA : marcador.setsB,
        setsPerdedor: ganamosNosotros ? marcador.setsB : marcador.setsA
      });
    }
    this.enfrentamiento = null;
    /* Los partidos que no jugamos se resuelven solos para que el cuadro avance. */
    this.torneo.simularNoJugados();
    escribir(CLAVES.torneoActual, this.torneo.estado());
    this.hud.mensaje(ganamosNosotros ? "¡Ganado! Has pasado de ronda" : "Has perdido el partido");
  } else {
    this.hud.mensaje(ganamosNosotros ? "¡Partido ganado!" : "Partido perdido");
  }
  /* Se vuelve al menú (o al cuadro del torneo) tras un momento, para que se
     vea el marcador final antes de cambiar de pantalla. */
  var self = this;
  setTimeout(function () {
    if (self.estado === "jugando") self.salir();
  }, 2500);
};

Juego.prototype.salir = function () {
  this.estado = "menu";
  if (this._raf) cancelAnimationFrame(this._raf);
  this.teclado.desconectar();
  window.removeEventListener("keydown", this._onPausa);
  document.getElementById("pausa").classList.add("oculto");
  document.getElementById("juego").classList.add("oculto");
  /* Si hay un torneo en curso se vuelve a su cuadro, no al menú general:
     si no, después de cada partido habría que entrar otra vez en Torneos. */
  if (this.torneo) {
    document.getElementById("menu").classList.add("oculto");
    document.getElementById("torneos").classList.remove("oculto");
    pintarTorneo(this);
  } else {
    document.getElementById("torneos").classList.add("oculto");
    document.getElementById("menu").classList.remove("oculto");
  }
};

Juego.prototype.guardarAjustes = function () { return escribir(CLAVES.ajustes, this.ajustes); };

/* ---------- Cableado de la interfaz ---------- */

function cablear(juego) {
  var $ = function (id) { return document.getElementById(id); };

  /* Los modelos 3D tarden ~1 s en cargar (tres .glb). Si se pulsa "Partido
     rápido" antes de que estén, se creaban los personajes procedurales: que es
     justo lo que NO queremos. Se espera a que estén (la promesa va en caché,
     así que la espera solo es la primera vez). */
  function arrancarPartido(juego, $) {
    if (juego._modelos) { juego.iniciar(); return; }
    $("cargando").classList.remove("oculto");
    precargarModelos().then(function (plantillas) {
      juego._modelos = plantillas;
      $("cargando").classList.add("oculto");
      juego.iniciar();
    });
  }

  $("btn-jugar").onclick = function () {
    $("menu").classList.add("oculto");
    $("juego").classList.remove("oculto");
    arrancarPartido(juego, $);
  };
  $("btn-entrenar").onclick = function () {
    $("menu").classList.add("oculto");
    $("juego").classList.remove("oculto");
    juego.torneo = null;          // partido suelto, fuera del cuadro
    juego.enfrentamiento = null;
    arrancarPartido(juego, $);
  };
  $("btn-ajustes").onclick = function () { abrirAjustes(juego); };
  $("btn-torneos").onclick = function () { abrirTorneos(juego); };
  $("btn-torneo-volver").onclick = function () {
    $("torneos").classList.add("oculto");
    $("menu").classList.remove("oculto");
  };
  $("btn-torneo-nuevo").onclick = function () { juego.nuevoTorneo(4); };
  $("btn-torneo-nuevo8").onclick = function () { juego.nuevoTorneo(8); };
  $("btn-ayuda").onclick = function () {
    $("ayuda-texto").innerHTML = textoAyuda(juego);
    $("menu").classList.add("oculto");
    $("ayuda").classList.remove("oculto");
  };
  $("btn-ayuda-volver").onclick = function () {
    $("ayuda").classList.add("oculto");
    $("menu").classList.remove("oculto");
  };
  $("btn-volver").onclick = function () {
    $("ajustes").classList.add("oculto");
    $("menu").classList.remove("oculto");
  };
  $("btn-servir").onclick = function () { if (juego.motor) juego.servir(); };
  $("btn-pausa").onclick = function () { if (juego.estado === "jugando") juego.pausar(); };
  $("btn-cam").onclick = function () {
    if (!juego.camaras) return;
    var s = juego.camaras.siguiente();
    juego.hud.resaltarCamara(s);
  };
  /* ZOOM (v0.5.1): botones en pantalla para el que juega con el dedo, además
     de la rueda/pinza del trackpad y las teclas + y -. */
  $("btn-zoom-mas").onclick = function () { if (juego.camaras) juego.camaras.zoom(1); };
  $("btn-zoom-menos").onclick = function () { if (juego.camaras) juego.camaras.zoom(-1); };
  /* MENÚ desde el partido (la queja: no había forma volver al menú). Abre la
     pantalla de pausa, que ya tiene «Salir al menú». */
  $("btn-menu").onclick = function () { if (juego && juego.motor) juego.pausar(); };
  $("btn-seguir").onclick = function () { juego.seguir(); };
  $("btn-pausa-ayuda").onclick = function () {
    $("ayuda-texto").innerHTML = textoAyuda(juego);
    $("pausa").classList.add("oculto");
    $("ayuda").classList.remove("oculto");
    $("ayuda").dataset.desde = "pausa";
  };
  $("btn-ayuda-volver").dataset.desde = "";
  $("btn-pausa-ajustes").onclick = function () { abrirAjustes(juego); };
  $("btn-salir").onclick = function () { juego.salir(); };

  /* Ajustes */
  $("sel-dificultad").value = juego.ajustes.dificultad;
  $("sel-graficos").value = juego.ajustes.graficos;
  $("sel-sets").value = String(juego.ajustes.sets);
  $("chk-punto-de-oro").checked = !!juego.ajustes.puntoDeOro;
  $("chk-repeticiones").checked = juego.ajustes.repeticiones !== false;
  $("sel-dificultad").onchange = function () {
    juego.ajustes.dificultad = this.value; juego.guardarAjustes();
  };
  $("sel-graficos").onchange = function () {
    juego.ajustes.graficos = this.value; juego.guardarAjustes();
    if (!juego.calidad) return;
    juego.calidad.nivel = this.value;
    juego.calidad.px = null;
    if (this.value === "auto") {
      juego.calidad._frames = 0; juego.calidad._t = 0;
      juego.calidad._ultimoAjuste = AUTO.espera;   // que empiece a medir ya
    }
    juego.calidad.aplicar(juego.escena);
    if (juego.escena.aplicarCalidad) juego.escena.aplicarCalidad(juego.calidad);
    juego.hud.mensaje("Gráficos " + this.value + ": " + juego.calidad.describir(), "info");
  };
  $("sel-sets").onchange = function () {
    juego.ajustes.sets = +this.value; juego.guardarAjustes();
  };
  $("chk-punto-de-oro").onchange = function () {
    juego.ajustes.puntoDeOro = this.checked; juego.guardarAjustes();
  };
  $("chk-repeticiones").onchange = function () {
    juego.ajustes.repeticiones = this.checked;
    juego.guardarAjustes();
    if (juego.repeticiones) {
      juego.repeticiones.activas = this.checked;
      if (!this.checked) juego.saltarRepeticion();
    }
  };
  $("btn-restaurar-controles").onclick = function () {
    juego.configControles.restaurar();
    juego.teclado && (juego.teclado.config = juego.configControles.config);
    pintarControles(juego);
  };
  /* --- Sonido: se apaga y se enciende, y se recuerda --- */
  var btnSonido = $("btn-sonido");
  if (btnSonido) {
    var guardado = null;
    try { guardado = localStorage.getItem("padelds_sonido"); } catch (e) { guardado = null; }
    if (guardado === "no") { Sonido.silenciar(); btnSonido.textContent = "Sonido: APAGADO"; }
    btnSonido.onclick = function () {
      if (Sonido.mudoSí()) {
        Sonido.sonar();
        btnSonido.textContent = "Sonido: ACTIVADO";
        try { localStorage.setItem("padelds_sonido", "si"); } catch (e) { /* nada */ }
      } else {
        Sonido.silenciar();
        btnSonido.textContent = "Sonido: APAGADO";
        try { localStorage.setItem("padelds_sonido", "no"); } catch (e) { /* nada */ }
      }
    };
  }
  $("btn-cambiar-jugador").onclick = function () {
    if (juego.motor) juego.cambiarJugador();
  };
  pintarControles(juego);
}

/* ---------- Torneos ---------- */

function abrirTorneos(juego) {
  document.getElementById("menu").classList.add("oculto");
  document.getElementById("ajustes").classList.add("oculto");
  document.getElementById("pausa").classList.add("oculto");
  document.getElementById("torneos").classList.remove("oculto");
  pintarTorneo(juego);
}

/** Pinta el cuadro en curso (o el estado inicial si no hay ninguno). */
function pintarTorneo(juego) {
  var caja = document.getElementById("torneo-cuadro");
  var prog = document.getElementById("torneo-progreso");
  var r = juego.progreso ? juego.progreso.resumen() : { torneos: 0, titulos: 0, finales: 0 };
  prog.innerHTML =
    "<span>Torneos jugados: <b>" + r.torneos + "</b></span>" +
    "<span>Títulos: <b>" + r.titulos + "</b></span>" +
    "<span>Finales: <b>" + r.finales + "</b></span>";

  var t = juego.torneo;
  if (!t) {
    caja.innerHTML = "<h3>No hay ningún torneo en curso</h3>" +
      '<p class="lema">Empieza uno nuevo para ver el cuadro.</p>';
    return;
  }
  var e = t.estado();
  var html = "<h3>" + e.nombreRonda + " (ronda " + (e.ronda + 1) + " de " + e.totalRondas + ")</h3>";
  if (e.campeon) {
    html += '<div class="torneo-campeon">Campeón: ' + e.campeon + "</div>";
  }
  e.enfrentamientos.forEach(function (p) {
    var ganoA = p.ganador === p.a;
    html += '<div class="torneo-partido' + (p.nuestro ? " nuestro" : "") + (p.jugado ? " jugado" : "") + '">' +
      '<span class="torneo-equipo' + (p.jugado && ganoA ? " ganador" : "") + '">' + p.a + "</span>" +
      '<span class="torneo-marcador">' + (p.marcador
        ? p.marcador.setsGanador + "-" + p.marcador.setsPerdedor
        : "vs") + "</span>" +
      '<span class="torneo-equipo' + (p.jugado && !ganoA ? " ganador" : "") + '">' + p.b + "</span>" +
      (p.nuestro && !p.jugado
        ? '<button class="torneo-jugar" data-id="' + p.id + '">Jugar</button>'
        : "") +
      "</div>";
  });
  caja.innerHTML = html;

  Array.prototype.forEach.call(caja.querySelectorAll("[data-id]"), function (b) {
    b.onclick = function () {
      var enf = null;
      t.ronda().forEach(function (x) { if (x.id === b.dataset.id) enf = x; });
      if (enf) juego.jugarEnfrentamiento(enf);
    };
  });
}

/** Arranca el partido de un enfrentamiento del cuadro. */
Juego.prototype.jugarEnfrentamiento = function (enf) {
  this.enfrentamiento = enf;
  document.getElementById("torneos").classList.add("oculto");
  document.getElementById("juego").classList.remove("oculto");
  this.iniciar();
};

/** Crea un torneo nuevo (4 u 8 parejas). */
Juego.prototype.nuevoTorneo = function (parejas) {
  this.torneo = new Torneo({ parejas: parejas, semilla: Date.now() % 1000000 });
  this.enfrentamiento = null;
  escribir(CLAVES.torneoActual, this.torneo.estado());
  pintarTorneo(this);
};

function abrirAjustes(juego) {
  document.getElementById("menu").classList.add("oculto");
  document.getElementById("pausa").classList.add("oculto");
  document.getElementById("ayuda").classList.add("oculto");
  document.getElementById("ajustes").classList.remove("oculto");
  pintarControles(juego);
}

function pintarControles(juego) {
  var lista = document.getElementById("controles-lista");
  var c = juego.configControles;
  var etiquetas = {
    izquierda: "Izquierda", derecha: "Derecha", arriba: "Adelante",
    abajo: "Atrás", golpe: "Golpe normal", remate: "Remate", cambiar: "Cambiar jugador"
  };
  var html = "";
  c.acciones().forEach(function (a) {
    html += '<div class="control-fila" data-accion="' + a + '">' +
      "<span>" + (etiquetas[a] || a) + "</span>" +
      '<button class="tecla" data-escucha="' + a + '">' +
      c.nombreDe(a) + "</button></div>";
  });
  lista.innerHTML = html;
  Array.prototype.forEach.call(lista.querySelectorAll("[data-escucha]"), function (b) {
    b.onclick = function () {
      var fila = b.closest(".control-fila");
      var accion = b.dataset.escucha;
      b.classList.add("escuchando");
      b.textContent = "…";
      var alPulsar = function (e) {
        window.removeEventListener("keydown", alPulsar);
        b.classList.remove("escuchando");
        var errores = juego.configControles.asignar(accion, e.code);
        if (errores.length) {
          alert(errores.join("\n"));
          pintarControles(juego);
          return;
        }
        juego.configControles.guardar();
        if (juego.teclado) juego.teclado.config = juego.configControles.config;
        pintarControles(juego);
      };
      window.addEventListener("keydown", alPulsar);
    };
  });
}

function textoAyuda(juego) {
  var c = juego.configControles;
  var etiquetas = {
    izquierda: "Izquierda", derecha: "Derecha", arriba: "Adelante",
    abajo: "Atrás", golpe: "Golpe normal", remate: "Remate", cambiar: "Cambiar jugador"
  };
  var teclas = "";
  c.acciones().forEach(function (a) {
    teclas += "<tr><td>" + c.nombreDe(a) + "</td><td>" + (etiquetas[a] || a) + "</td></tr>";
  });
  return "<h4>Teclado</h4><table>" + teclas + "</table>" +
    "<h4>Táctil</h4><p>Joystick a la izquierda para moverte. A la derecha, " +
    "GOLPE, REMATE y CAMBIO de jugador.</p>" +
    "<h4>Padel</h4><p>Saca con el botón SACAR o la barra espaciadora cuando " +
    "te toque. El punto acaba cuando la pelota bota dos veces, sale de la " +
    "pista o toca la red. El marcador es el del pádel: 15, 30, 40, iguales, " +
    "ventaja y juego.</p>" +
    "<h4>Cámaras</h4><p>Botones 1, 2 y 3 (o el botón CAM) para cambiar de " +
    "vista durante el partido.</p>" +
    "<h4>Zoom</h4><p>Rueda del ratón o pinza sobre la pista para acercar y " +
    "alejar la vista; también con las teclas + y -, y con los botones + y − de " +
    "la pantalla. La tecla 0 deja la cámara en su encuadre de siempre. La cámara " +
    "nunca atraviesa el suelo ni los cristales.</p>";
}

/* ---------- Arranque ---------- */

var juego = new Juego();
cablear(juego);
window.MDS = window.MDS || {};
window.MDS.juego = juego;

/* Modelos 3D (v0.5.0): se cargan AL ARRANCAR, no al empezar el partido, para
   que montar el partido siga siendo sincrónico. Si faltan los ficheros o falla
   la carga, el juego funciona igual con el personaje procedural de siempre. */
precargarModelos().then(function (plantillas) {
  juego._modelos = plantillas;
  if (plantillas) {
    console.log("PadelDS: modelos 3D listos (masculino " +
      plantillas.masculino.tris.toLocaleString("es-ES") + " triángulos, femenino " +
      plantillas.femenino.tris.toLocaleString("es-ES") + ").");
  }
});
