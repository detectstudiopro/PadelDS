import { Vec3 } from "./vec3.js";
/* PadelDS — colisiones de la pelota contra el mundo.
 *
 * Resueltas de forma exacta y barata: esfera contra plano (suelo, cristales,
 * techo) y esfera contra AABB alineada a ejes (postes y palas, que se tratan
 * como cajas). Sin Three.js.
 *
 * Cada devuelve true si ha habido rebote, para que el mundo sepa qué ha
 * pasado (la IA y las reglas lo usan: un globo que toca cristal es válido,
 * una pelota que se para en el suelo es punto).
 */
"use strict";



/** Esfera contra plano horizontal en altura y. Devuelve el punto de impacto. */
function reboteSuelo(pelota, alturaY, restitucion) {
  if (pelota.pos.y - alturaY > pelota.RADIO) return null;
  if (pelota.pos.y - alturaY < -pelota.RADIO) return null;
  if (pelota.vel.y > 0) return null;
  pelota.pos.y = alturaY + pelota.RADIO;
  pelota.vel.y = -pelota.vel.y * restitucion;
  pelota.vel.x *= 0.86;   // rozamiento con el suelo
  pelota.vel.z *= 0.86;
  return { tipo: "suelo", punto: pelota.pos.clon() };
}

/** Esfera contra un muro vertical en el plano `valor`, en el eje indicado.
 *  `lado` dice por dónde queda el juego: -1 si el muro está en el tope
 *  positivo (z=+5, el juego queda por debajo) y +1 si está en el negativo
 *  (z=-5). Solo rebota si la pelota está apoyada en el muro y va hacia él. */
function rebotePared(pelota, eje, valor, lado, restitucion) {
  var r = pelota.RADIO;
  var dist = (pelota.pos[eje] - valor) * lado;   // >0 = del lado del juego
  if (dist < 0 || dist > r) return null;
  var haciaMuro = pelota.vel[eje] * -lado;        // >0 = se acerca al muro
  if (haciaMuro < 0) return null;                 // se aleja: no es rebote
  pelota.pos[eje] = valor + r * lado;             // sacarla fuera del muro
  pelota.vel[eje] = -pelota.vel[eje] * restitucion;
  return { tipo: "pared", punto: pelota.pos.clon() };
}

/** Esfera contra AABB: devuelve null o el impacto con su normal. */
function reboteCaja(pelota, caja, restitucion) {
  var min = caja.min, max = caja.max, p = pelota.pos, r = pelota.RADIO;
  /* Punto más cercano de la caja a la esfera */
  var cx = Math.max(min.x, Math.min(p.x, max.x));
  var cy = Math.max(min.y, Math.min(p.y, max.y));
  var cz = Math.max(min.z, Math.min(p.z, max.z));
  var dx = p.x - cx, dy = p.y - cy, dz = p.z - cz;
  var d2 = dx * dx + dy * dy + dz * dz;
  if (d2 > r * r) return null;
  var d = Math.sqrt(d2);
  var nx, ny, nz;
  if (d > 1e-9) {          // centro fuera de la caja
    nx = dx / d; ny = dy / d; nz = dz / d;
    p.x = cx + nx * r; p.y = cy + ny * r; p.z = cz + nz * r;
  } else {                 // centro dentro: expulsar por la cara más cercana
    var ex = Math.min(p.x - min.x, max.x - p.x);
    var ey = Math.min(p.y - min.y, max.y - p.y);
    var ez = Math.min(p.z - min.z, max.z - p.z);
    if (ex <= ey && ex <= ez) { nx = (p.x - min.x < max.x - p.x) ? -1 : 1; ny = 0; nz = 0; p.x += nx * r; }
    else if (ey <= ez) { nx = 0; ny = (p.y - min.y < max.y - p.y) ? -1 : 1; nz = 0; p.y += ny * r; }
    else { nx = 0; ny = 0; nz = (p.z - min.z < max.z - p.z) ? -1 : 1; p.z += nz * r; }
  }
  var n = new Vec3(nx, ny, nz);
  var vn = pelota.vel.punto(n);
  if (vn > 0) return null;                 // separándose: no es rebote
  pelota.vel.reflejar(n);
  pelota.vel.mul(restitucion);
  return { tipo: "caja", normal: n, punto: p.clon() };
}

/** Red: cilindro fino (radio pequeño) y una caja que la aproxima. */
function reboteRed(pelota, config) {
  var caja = {
    min: { x: config.x - config.radioCuerda,
           y: 0, z: config.z - config.radioCuerda },
    max: { x: config.x + config.radioCuerda,
           y: config.altura, z: config.z + config.radioCuerda }
  };
  var imp = reboteCaja(pelota, caja, 0.35);
  if (imp) imp.tipo = "red";
  return imp;
}

/** Pala del jugador: caja orientada; se pasa ya transformada a mundo. */
function rebotePala(pelota, cajaMundo, restitucion) {
  var imp = reboteCaja(pelota, cajaMundo, restitucion);
  if (imp) imp.tipo = "pala";
  return imp;
}

export { reboteSuelo, rebotePared, reboteCaja, reboteRed, rebotePala };
