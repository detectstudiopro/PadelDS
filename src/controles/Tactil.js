/* PadelDS — controles táctiles: joystick virtual y botones.
 * No tapan la pista: van en los bordes y el joystick se coloca donde se toca.
 */
"use strict";

function Tactil(contenedor) {
  this.contenedor = contenedor;
  this.estado = { dx: 0, dz: 0, golpe: false, remate: false, cambiar: false };
  this._idActivo = null;
  this._radio = 55;
}

Tactil.prototype.montar = function () {
  var self = this;
  var c = this.contenedor;

  /* Las zonas de estos controles son GRANDES (45%x55% y 50%x60% de la
     pantalla). Mientras no haya un TOQUE real siguen con `pointer-events:
     none` (CSS), así que el ratón y el trackpad llegan al lienzo: antes
     estaban siempre activas y tapan la mitad inferior, de modo que el
     arrastre de la vista no funcionaba en esa zona ni en Safari ni en
     Chrome. El primer toque (o lápiz) las activa para siempre. */
  var activar = function (e) {
    if (e.pointerType && e.pointerType !== "touch" && e.pointerType !== "pen") return;
    c.classList.add("tactil--activo");
    window.removeEventListener("pointerdown", activar, true);
    window.removeEventListener("touchstart", activar, true);
  };
  window.addEventListener("pointerdown", activar, true);
  window.addEventListener("touchstart", activar, true);

  /* --- Joystick: zona izquierda --- */
  var zona = document.createElement("div");
  zona.className = "tactil-joystick-zona";
  c.appendChild(zona);

  var joy = document.createElement("div");
  joy.className = "tactil-joystick";
  var palo = document.createElement("div");
  palo.className = "tactil-joystick-palo";
  joy.appendChild(palo);
  zona.appendChild(joy);

  function mover(x, y) {
    var r = joy.getBoundingClientRect();
    var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    var dx = x - cx, dy = y - cy;
    var d = Math.sqrt(dx * dx + dy * dy);
    var max = self._radio;
    if (d > max) { dx = dx / d * max; dy = dy / d * max; }
    palo.style.transform = "translate(" + dx + "px," + dy + "px)";
    self.estado.dx = Math.max(-1, Math.min(1, dx / max));
    self.estado.dz = Math.max(-1, Math.min(1, -dy / max));
  }
  function soltar() {
    palo.style.transform = "translate(0px,0px)";
    self.estado.dx = 0;
    self.estado.dz = 0;
    self._idActivo = null;
  }
  zona.addEventListener("touchstart", function (e) {
    var t = e.changedTouches[0];
    self._idActivo = t.identifier;
    var r = joy.getBoundingClientRect();
    joy.style.left = (t.clientX - r.width / 2) + "px";
    joy.style.top = (t.clientY - r.height / 2) + "px";
    joy.style.opacity = "1";
    e.preventDefault();
  }, { passive: false });
  zona.addEventListener("touchmove", function (e) {
    for (var i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === self._idActivo) {
        mover(e.changedTouches[i].clientX, e.changedTouches[i].clientY);
      }
    }
    e.preventDefault();
  }, { passive: false });
  zona.addEventListener("touchend", soltar, { passive: false });
  zona.addEventListener("touchcancel", soltar, { passive: false });

  /* --- Botones: a la derecha --- */
  var botones = document.createElement("div");
  botones.className = "tactil-botones";
  [["golpe", "GOLPE"], ["remate", "REMATE"], ["cambiar", "CAMBIO"]].forEach(function (par) {
    var b = document.createElement("button");
    b.className = "tactil-boton tactil-" + par[0];
    b.textContent = par[1];
    b.addEventListener("touchstart", function (e) {
      self.estado[par[0]] = true;
      e.preventDefault();
    }, { passive: false });
    b.addEventListener("touchend", function (e) {
      self.estado[par[0]] = false;
      e.preventDefault();
    }, { passive: false });
    /* RATÓN (Mac de sobremesa): los círculos solo escuchaban eventos táctiles y
       con ratón o trackpad no hacían NADA (era la queja: "al darle al círculo
       de Cambio no funciona"). Ahora también responden al ratón. */
    b.addEventListener("mousedown", function (e) {
      self.estado[par[0]] = true;
      e.preventDefault();
    });
    b.addEventListener("mouseup", function (e) {
      self.estado[par[0]] = false;
      e.preventDefault();
    });
    b.addEventListener("mouseleave", function () { self.estado[par[0]] = false; });
    botones.appendChild(b);
  });
  c.appendChild(botones);
};

Tactil.prototype.leer = function () {
  return {
    dx: this.estado.dx, dz: this.estado.dz,
    golpe: this.estado.golpe, remate: this.estado.remate,
    cambiar: this.estado.cambiar
  };
};

export { Tactil };
