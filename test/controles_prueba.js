/* PadelDS — pruebas de controles y ajustes (Node, sin navegador).
 * Reasignación de teclas, detección de conflictos, restauración y
 * persistencia. Se monta un localStorage de mentira: el módulo usa el global.
 */
"use strict";

/* El módulo de persistencia lee `localStorage` del entorno: se pone uno. */
var memoria = {};
globalThis.localStorage = {
  getItem: function (k) { return memoria[k] === undefined ? null : memoria[k]; },
  setItem: function (k, v) { memoria[k] = String(v); },
  removeItem: function (k) { delete memoria[k]; }
};

var ConfigControles, TECLAS_DEFECTO, validarConfig;
var OK = 0, FALLOS = 0;
function ok(n, c, d) { if (c) { OK++; console.log("  ok   " + n); } else { FALLOS++; console.log("  FALLO " + n + (d ? " <- " + d : "")); } }

(async function () {
  var mod = await import("../src/controles/ConfigControles.js");
  ConfigControles = mod.ConfigControles;
  var tel = await import("../src/controles/Teclado.js");
  TECLAS_DEFECTO = tel.TECLAS_DEFECTO;
  validarConfig = tel.validarConfig;

  console.log("\n1. Valores por defecto");
  var c = new ConfigControles();
  ok("las siete acciones existen",
     ["izquierda", "derecha", "arriba", "abajo", "golpe", "remate", "cambiar"]
       .every(function (a) { return c.teclaDe(a) === TECLAS_DEFECTO[a]; }),
     JSON.stringify(c.config));
  ok("los nombres son legibles", c.nombreDe("golpe") === "Espacio" && c.nombreDe("izquierda") === "A",
     c.nombreDe("golpe") + "/" + c.nombreDe("izquierda"));

  console.log("\n2. Reasignar sin conflicto");
  var e1 = c.asignar("golpe", "KeyJ");
  ok("se puede cambiar el golpe a la J", e1.length === 0 && c.teclaDe("golpe") === "KeyJ", JSON.stringify(e1));
  ok("y se guarda", c.guardar() === true);

  console.log("\n3. Conflicto: la misma tecla en dos acciones");
  var e2 = c.asignar("remate", "KeyJ");
  ok("se rechaza con aviso", e2.length > 0 && c.teclaDe("remate") === "Enter",
     JSON.stringify(e2));
  ok("y la configuración no cambia", c.config.remate === TECLAS_DEFECTO.remate);

  console.log("\n4. Recuperación tras recargar el juego");
  var c2 = new ConfigControles();
  ok("la tecla reasignada se recuerda", c2.teclaDe("golpe") === "KeyJ", c2.teclaDe("golpe"));
  var otro = new ConfigControles();
  ok("y sigue disponible en otra instancia", otro.teclaDe("golpe") === "KeyJ");

  console.log("\n5. Restaurar los originales");
  c2.restaurar();
  var c3 = new ConfigControles();
  ok("vuelven las teclas de fábrica", c3.teclaDe("golpe") === "Space", c3.teclaDe("golpe"));
  ok("y queda guardado", JSON.parse(memoria["padelds.controles"]).golpe === "Space");

  console.log("\n6. Configuración guardada rota: se empieza de cero");
  memoria["padelds.controles"] = '{"golpe": null, "remate": 123}';
  var c4 = new ConfigControles();
  ok("no deja al jugador sin controles", c4.teclaDe("golpe") === "Space",
     JSON.stringify(c4.config));
  ok("y no da errores", c4.errores.length === 0, JSON.stringify(c4.errores));

  console.log("\n7. Un ajuste jamás anula la acción de mover");
  var e5 = c.asignar("izquierda", "");
  ok("una tecla vacía se rechaza", e5.length > 0, JSON.stringify(e5));
  var e6 = c.asignar("izquierda", null);
  ok("tampoco se acepta null", e6.length > 0, JSON.stringify(e6));
  ok("y las cuatro direcciones siguen asignadas",
     ["izquierda", "derecha", "arriba", "abajo"].every(function (a) { return !!c.teclaDe(a); }),
     JSON.stringify(c.config));

  console.log("\n============================================================");
  console.log("PADELDS_CONTROLES " + OK + " " + (OK + FALLOS));
  if (FALLOS) console.log("FALLOS: " + FALLOS);
  console.log("============================================================");
  process.exit(FALLOS ? 1 : 0);
})().catch(function (e) { console.error("FATAL:", e); process.exit(1); });
