/* PadelDS — HUD: marcador, saque, jugador controlado y avisos.
 * Solo pinta lo que el jugador necesita ver durante el punto.
 */
"use strict";

var PUNTOS = { "0": "0", "15": "15", "30": "30", "40": "40", "IGS": "IGS", "VENT": "VENT" };

function HUD() {
  this.el = {};
  this.montar();
}

HUD.prototype.montar = function () {
  var self = this;
  var marcador = document.createElement("div");
  marcador.className = "hud-marcador";
  marcador.innerHTML =
    '<div class="hud-equipo" id="hud-a"><span class="hud-nombre">NOSOTROS</span>' +
    '<span class="hud-puntos" id="hud-puntos-a">0</span>' +
    '<span class="hud-juegos" id="hud-juegos-a">0</span></div>' +
    '<div class="hud-equipo" id="hud-b"><span class="hud-nombre">RIVALES</span>' +
    '<span class="hud-puntos" id="hud-puntos-b">0</span>' +
    '<span class="hud-juegos" id="hud-juegos-b">0</span></div>' +
    '<div class="hud-saque" id="hud-saque"></div>';
  document.body.appendChild(marcador);

  var activo = document.createElement("div");
  activo.className = "hud-activo";
  activo.id = "hud-activo";
  activo.innerHTML = '<span class="hud-activo-etiqueta">JUGADOR</span>' +
    '<span class="hud-activo-nombre" id="hud-activo-nombre">A1</span>';
  document.body.appendChild(activo);

  var aviso = document.createElement("div");
  aviso.className = "hud-aviso";
  aviso.id = "hud-aviso";
  document.body.appendChild(aviso);

  /* Banda de repetición: se ve durante todo el pase, a diferencia del aviso
     normal, que se oculta solo a los 2 segundos. */
  var rep = document.createElement("div");
  rep.className = "hud-repeticion";
  rep.id = "hud-repeticion";
  document.body.appendChild(rep);

  var camaras = document.createElement("div");
  camaras.className = "hud-camaras";
  camaras.innerHTML =
    '<button data-cam="1">1</button><button data-cam="2">2</button>' +
    '<button data-cam="3">3</button>';
  document.body.appendChild(camaras);
  camaras.addEventListener("click", function (e) {
    var b = e.target.closest("button[data-cam]");
    if (b && self.enCamara) self.enCamara(+b.dataset.cam);
  });

  this.el.marcador = marcador;
  this.el.puntosA = document.getElementById("hud-puntos-a");
  this.el.puntosB = document.getElementById("hud-puntos-b");
  this.el.juegosA = document.getElementById("hud-juegos-a");
  this.el.juegosB = document.getElementById("hud-juegos-b");
  this.el.saque = document.getElementById("hud-saque");
  this.el.activoNombre = document.getElementById("hud-activo-nombre");
  this.el.activo = activo;
  this.el.aviso = aviso;
  this.el.repeticion = rep;
  this.el.camaras = camaras;
};

HUD.prototype.actualizar = function (motor) {
  var t = motor.marcador.texto();
  this.el.puntosA.textContent = t.puntosA;
  this.el.puntosB.textContent = t.puntosB;
  this.el.juegosA.textContent = t.juegosA;
  this.el.juegosB.textContent = t.juegosB;
  var m = motor.marcador;
  /* El nombre del servidor sale del propio marcador (nombreSacador), no de una
     cuenta aparte: el HUD no puede discrepar del estado real del partido. */
  var nombre = m.nombreSacador();
  var saca = nombre.charAt(0) === "A" ? "NOSOTROS" : "RIVALES";
  var texto = "Saca " + saca + " (" + nombre + ")";
  /* Aviso de turno: si el saque es del equipo rival, se dice cuánto falta para
     que arranque; si es de nuestro equipo pero de otro jugador, cómo cambiar. */
  if (motor.estado === "saque") {
    if (motor.controlado && nombre.charAt(0) !== motor.controlado.equipo) {
      texto += " · turno del rival";
    } else if (motor.sacadorActual && motor.sacadorActual() !== motor.controlado) {
      texto += " · pulsa CAMBIO para sacar con " + nombre;
    }
  }
  this.el.saque.textContent = texto;
  this.el.activoNombre.textContent = motor.controlado.id;
  this.el.activo.className = "hud-activo activo-" + motor.controlado.equipo;
};

HUD.prototype.mensaje = function (texto, clase) {
  this.el.aviso.textContent = texto;
  this.el.aviso.className = "hud-aviso visible " + (clase || "");
  clearTimeout(this._t);
  var self = this;
  this._t = setTimeout(function () {
    self.el.aviso.className = "hud-aviso";
  }, 2000);
};

/** Banda de repetición. Sin argumentos la oculta. */
HUD.prototype.repeticion = function (texto) {
  if (texto === undefined) {
    this.el.repeticion.className = "hud-repeticion";
    this.el.repeticion.textContent = "";
    return;
  }
  this.el.repeticion.textContent = texto;
  this.el.repeticion.className = "hud-repeticion visible";
};

HUD.prototype.resaltarCamara = function (n) {
  var bs = this.el.camaras.querySelectorAll("button");
  for (var i = 0; i < bs.length; i++) {
    bs[i].className = (+bs[i].dataset.cam === n) ? "activa" : "";
  }
};

export { HUD };
