/* PadelDS — medida del ENCUADRE de las cámaras sobre un rally real (banco).
 *
 * Cuenta, para cada cámara, en cuántos frames la pelota queda fuera del campo
 * de visión o pegada a los bordes. Es la medida que justifica el seguimiento
 * predictivo: menos frames fuera = la pelota se sigue mejor.
 *
 * Uso: node test/camara_encuadre.mjs [directorio-del-proyecto]
 */
import * as THREE from "../vendor/three.module.js";
import { Camaras } from "../src/camaras/Camaras.js";
import { Motor } from "../src/motor/Motor.js";

var FUERA_MAX = 3, BORDE_MAX = 8;   // mismos umbrales que camaras_prueba.js

function humanoCompetente(m) {
  var b = m.pelota, j = m.controlado;
  var dx = b.pos.x - j.pos.x, dz = b.pos.z - j.pos.z;
  var d = Math.sqrt(dx * dx + dz * dz);
  var s = function (v) { return v > 0 ? 1 : (v < 0 ? -1 : 0); };
  m._intencion = {
    dx: d > 0.4 ? s(dz * j.mirando) : 0,
    dz: d > 0.4 ? s(dx * j.mirando) : 0,
    golpe: d < 1.5, remate: false
  };
}

/* Partido simulado (mismo que camaras_prueba) */
function partido(n) {
  var m = new Motor({ dificultad: "intermedio" });
  var pts = [];
  for (var k = 0; k < n; k++) {
    m.nuevoPunto();
    var g = 0;
    while (m.preparando && g < 400) { m.actualizar(1 / 60); g++; }
    m.sacar(k % 3 === 2 ? "segundo" : "primero");
    var a = 0;
    while (m.estado === "saque" && a < 900) { m.actualizar(1 / 60); a++; }
    var fr = [];
    var j = m.controlado, p = m.pelota;
    while (m.estado === "juego" && fr.length < 900) {
      var dx = p.pos.x - j.pos.x, dz = p.pos.z - j.pos.z;
      var d = Math.sqrt(dx * dx + dz * dz);
      var s = function (v) { return v > 0 ? 1 : (v < 0 ? -1 : 0); };
      m._intencion = { dx: d > 0.4 ? s(dz * j.mirando) : 0, dz: d > 0.4 ? s(dx * j.mirando) : 0,
                       golpe: d < 1.5, remate: p.pos.y > 2.2 };
      m.actualizar(1 / 60);
      if (p.viva) fr.push({ pel: { pos: { x: p.pos.x, y: p.pos.y, z: p.pos.z } },
                            controlado: { pos: { x: j.pos.x, z: j.pos.z } } });
    }
    if (fr.length) pts.push(fr);
    if (m.estado === "fin") break;
    if (k % 2 === 1) m.cambiarJugador();
  }
  return pts;
}

function enFrustum(cam, p) {
  var f = cam.fov * Math.PI / 180;
  var dist = Math.max(0.05, cam.position.distanceTo(p));
  var h = 2 * dist * Math.tan(f / 2);
  var w = h * cam.aspect;
  var v = _aux.set(p.x - cam.position.x, p.y - cam.position.y, p.z - cam.position.z);
  v.normalize();
  var vz = cam.getWorldDirection(_aux2).normalize();
  var ang = Math.acos(Math.max(-1, Math.min(1, v.dot(vz))));
  var vFov = cam.fov * Math.PI / 180;
  var hFov = 2 * Math.atan(Math.tan(vFov / 2) * cam.aspect);
  return { dentro: ang <= vFov / 2, borde: ang > vFov / 2 * 0.8, ancho: h };
}
var _aux = new THREE.Vector3(), _aux2 = new THREE.Vector3();

var pts = partido(8);
var totalFr = 0;
pts.forEach(function (p) { totalFr += p.length; });

for (var n = 1; n <= 3; n++) {
  var cams = new Camaras({}, { clientWidth: 1320, clientHeight: 805 });
  cams.conmutar(n);
  var fuera = 0, borde = 0, frames = 0;
  pts.forEach(function (punto) {
    punto.forEach(function (f) {
      cams.seguir({ pos: f.controlado.pos }, { pos: f.pel.pos }, 1 / 60);
      var cam = cams.actual;
      cam.updateMatrixWorld(true);
      var p = new THREE.Vector3(f.pel.pos.x, f.pel.pos.y, f.pel.pos.z);
      var r = enFrustum(cam, p);
      frames++;
      if (!r.dentro) fuera++;
      if (r.borde) borde++;
    });
  });
  console.log("  cámara " + n + ": " + (100 * fuera / frames).toFixed(1) + "% fuera, " +
              (100 * borde / frames).toFixed(1) + "% en el borde (" + frames + " frames)");
}
