/* PadelDS — vector 3D mínimo.
 * Sin dependencias: la física y las reglas se prueban en Node sin navegador.
 * Mutación a propósito (evita crear objetos por frame en un i5 de 1,6 GHz).
 */
"use strict";

function Vec3(x, y, z) {
  this.x = x || 0; this.y = y || 0; this.z = z || 0;
}
Vec3.prototype.set = function (x, y, z) { this.x = x; this.y = y; this.z = z; return this; };
Vec3.prototype.copy = function (v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; };
Vec3.prototype.clon = function () { return new Vec3(this.x, this.y, this.z); };
Vec3.prototype.add = function (v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; };
Vec3.prototype.sub = function (v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; };
Vec3.prototype.mul = function (s) { this.x *= s; this.y *= s; this.z *= s; return this; };
Vec3.prototype.addEscalado = function (v, s) { this.x += v.x * s; this.y += v.y * s; this.z += v.z * s; return this; };
Vec3.prototype.longitud = function () {
  return Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z);
};
Vec3.prototype.normalizar = function () {
  var l = this.longitud();
  if (l > 1e-9) { this.x /= l; this.y /= l; this.z /= l; }
  return this;
};
Vec3.prototype.punto = function (v) { return this.x * v.x + this.y * v.y + this.z * v.z; };
Vec3.prototype.cruz = function (v) {
  return new Vec3(this.y * v.z - this.z * v.y,
                  this.z * v.x - this.x * v.z,
                  this.x * v.y - this.y * v.x);
};
/** Refleja este vector respecto a una normal unitaria: v' = v - 2(v·n)n. */
Vec3.prototype.reflejar = function (n) {
  var d = 2 * this.punto(n);
  this.x -= d * n.x; this.y -= d * n.y; this.z -= d * n.z;
  return this;
};

export { Vec3 };
