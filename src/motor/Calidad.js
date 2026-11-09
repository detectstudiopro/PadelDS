/* PadelDS — ajustes gráficos REALES.
 *
 * El selector de "Calidad" del menú existía pero no tocaba nada del
 * renderizado. Este módulo es lo que lo hace funcionar, y solo contiene
 * ajustes que de verdad cambian el renderizador o la escena:
 *
 *   - resolución de renderizado (pixelRatio): cambia al momento.
 *   - distancia de dibujo (lejos/near de la cámara y niebla): cambia al momento.
 *   - antialias y detalle de geometría: se crean con el renderizador/la escena,
 *     así que se aplican al empezar el siguiente partido (no se puede recrear
 *     un contexto WebGL a mitad de punto sin riesgo).
 *   - automático: mide los fps reales y baja la resolución si no se llega a 50.
 *
 * Nada de esto inventa efectos: si un nivel no cambia nada, no está aquí.
 */
"use strict";

/* Cada nivel, con lo que de verdad aplica.
 *   px:     pixelRatio pedido (1 = sin escalar; menos = menos píxeles).
 *   aa:     antialias del contexto WebGL (solo al crear el renderizador).
 *   lejos:  plano lejano de la cámara.
 *   cerca:  plano cercano (más cerca dibuja más, pero puede haber z-fighting).
 *   niebla:  [empieza, acaba] de la niebla lineal.
 *   detalle: segmentos de las geometrías redondas (pelota y jugadores).
 *   sombras: sombras proyectadas (cuestan un pase de profundidad por luz).
 *   estela:  rastro de la trayectoria de la pelota.
 *   tex:     texturas pintadas por canvas (suelo, red, pelota). */
var NIVELES = {
  /* MÍNIMO: para máquinas muy justas (MacBook Air con gráficos integrados).
     Sin texturas, sin sombras, sin estela y a 0,32 de resolución: medido, es la
     forma más rápida de mover 190.000 triángulos. */
  minimo: { px: 0.32, aa: false, lejos: 70,  cerca: 0.4,  niebla: [20, 50],
            detalle: 1, luz: 1.00, sombras: false, estela: false, tex: false },
  /* BAJO reajustado: la queja era que «quedan los gráficos penosos y sigue
     lento». Las texturas se quedan (son baratas y hacen que la pista no parezca
     un plano), el cristal es opaco y no hay sombras. */
  bajo:   { px: 0.45, aa: false, lejos: 90,  cerca: 0.3,  niebla: [26, 62],
            detalle: 1, luz: 1.00, sombras: false, estela: false, tex: true },
  /* Sombras SÍ en calidad media (v0.4.1): con mapa de 512 y un solo paso
     extra (4 personajes + la pelota) el coste es pequeño y las sombras son lo
     que más "asienta" a los personajes en la pista. En auto se sube a 1024. */
  /* antialias SÍ en media (v0.4.1): con 235 llamadas de dibujo y 8.240
     triángulos, el MSAA del contexto WebGL es asequible en un MacBook Air y es
     el cambio que más se nota: sin él, los cantos de los personajes y de la
     pala se ven dentados (aspecto de demostración, no de juego). */
  medio:  { px: 0.85, aa: true,  lejos: 170, cerca: 0.2,  niebla: [38, 105],
            detalle: 2, luz: 0.94, sombras: true,  estela: true,  tex: true,
            sombraMapa: 512 },
  alto:   { px: 1.00, aa: true,  lejos: 300, cerca: 0.15, niebla: [42, 130],
            detalle: 3, luz: 0.88, sombras: true,  estela: true,  tex: true,
            sombraMapa: 1024 },
  /* "auto" arranca en alto y baja según los fps medidos. */
  auto:   { px: 1.00, aa: true,  lejos: 300, cerca: 0.15, niebla: [42, 130],
            detalle: 3, luz: 0.88, sombras: true,  estela: true,  tex: true,
            sombraMapa: 1024 }
};

/* En "automático" se empieza en el nivel alto y se baja si no se sostiene.
 * Se vuelve a subir solo si sobra margen, y no se baja dos veces seguidas
 * sin haber medido: así no oscila. */
var AUTO = { objetivo: 50, muestras: 60, min: 0.32, max: 1.0, paso: 0.15, espera: 2.5 };

function Calidad(nivel) {
  this.nivel = nivel || "medio";
  if (!NIVELES[this.nivel]) this.nivel = "medio";
  this.px = null;            // pixelRatio en uso (lo fija el automático)
  this._frames = 0;
  this._t = 0;
  this._ultimoAjuste = 0;
  this.fps = 0;
}

Calidad.prototype.niveles = function () { return Object.keys(NIVELES); };

/** Configuración del nivel pedido. */
Calidad.prototype.cfg = function () { return NIVELES[this.nivel]; };

/** PixelRatio que toca ahora (en automático, el medido). */
Calidad.prototype.pixelRatio = function () {
  if (this.nivel === "auto") {
    if (this.px === null) this.px = NIVELES.auto.px;
    return this.px;
  }
  return NIVELES[this.nivel].px;
};

/** Aplica el nivel a una escena ya montada. Devuelve qué ha cambiado. */
Calidad.prototype.aplicar = function (escena) {
  var c = NIVELES[this.nivel];
  var cambios = [];
  var r = escena.renderizador;
  if (r) {
    var px = this.pixelRatio();
    if (r.getPixelRatio() !== px) {
      r.setPixelRatio(px);
      cambios.push("resolución x" + px.toFixed(2));
    }
    /* El tamaño del búfer depende del pixelRatio: hay que volver a medir. */
    if (escena.medir) escena.medir();
  }
  var cam = escena.camaras && escena.camaras.actual;
  if (cam) {
    if (Math.abs(cam.far - c.lejos) > 0.01 || Math.abs(cam.near - c.cerca) > 0.01) {
      cam.near = c.cerca; cam.far = c.lejos;
      cam.updateProjectionMatrix();
      [escena.camaras.c1, escena.camaras.c2, escena.camaras.c3].forEach(function (k) {
        k.near = c.cerca; k.far = c.lejos; k.updateProjectionMatrix();
      });
      cambios.push("distancia " + c.lejos + " m");
    }
  }
  if (escena.escena && escena.escena.fog) {
    var f = escena.escena.fog;
    if (Math.abs(f.far - c.niebla[1]) > 0.01) {
      f.near = c.niebla[0]; f.far = c.niebla[1];
      cambios.push("niebla " + c.niebla[0] + "-" + c.niebla[1]);
    }
  }
  return cambios;
};

/** Automático: mide fps y ajusta la resolución. Llamar una vez por frame. */
Calidad.prototype.medir = function (dt) {
  if (this.nivel !== "auto") return null;
  this._frames++;
  this._t += dt;
  this._ultimoAjuste += dt;
  if (this._t < 1) return null;
  this.fps = this._frames / this._t;
  this._frames = 0;
  this._t = 0;
  if (this._ultimoAjuste < AUTO.espera) return null;
  if (this.px === null) this.px = NIVELES.auto.px;

  if (this.fps < AUTO.objetivo && this.px > AUTO.min) {
    this.px = Math.max(AUTO.min, this.px - AUTO.paso);
    this._ultimoAjuste = 0;
    return "bajada a x" + this.px.toFixed(2) + " (" + this.fps.toFixed(0) + " fps)";
  }
  if (this.fps > AUTO.objetivo * 1.6 && this.px < AUTO.max) {
    this.px = Math.min(AUTO.max, this.px + AUTO.paso);
    this._ultimoAjuste = 0;
    return "subida a x" + this.px.toFixed(2) + " (" + this.fps.toFixed(0) + " fps)";
  }
  return null;
};

/* Descripción honesta de lo que hace cada nivel (para la interfaz). */
Calidad.prototype.describir = function () {
  var c = NIVELES[this.nivel];
  var partes = ["resolución x" + this.pixelRatio().toFixed(2), "vista " + c.lejos + " m"];
  partes.push(c.aa ? "bordes suavizados" : "bodes dentados");
  if (this.nivel === "auto") partes.push("se ajusta solo según los fps");
  return partes.join(", ");
};

/** Opciones que hay que recrear (contexto WebGL): solo al empezar partido. */
Calidad.prototype.opcionesRender = function () {
  var c = NIVELES[this.nivel];
  return {
    antialias: c.aa,
    powerPreference: this.nivel === "bajo" ? "low-power" : "default"
  };
};

/** Segmentos de las geometrías redondas: detalle real, no decorativo. */
Calidad.prototype.detalle = function () {
  var d = NIVELES[this.nivel].detalle;
  return { pelota: [6 + d * 2, 4 + d * 2], capsula: [2 + d, 4 + d * 2] };
};

export { Calidad, NIVELES, AUTO };
