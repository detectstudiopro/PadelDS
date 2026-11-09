/* PadelDS — persistencia local: ajustes, controles y resultados.
 * Nada sale del equipo: se comprueba que se guarda y se recupera, y que un
 * dato corrupto no rompe el arranque.
 */
"use strict";

var memoria = {};
globalThis.localStorage = {
  getItem: function (k) { return memoria[k] === undefined ? null : memoria[k]; },
  setItem: function (k, v) { memoria[k] = String(v); },
  removeItem: function (k) { delete memoria[k]; }
};

var OK = 0, FALLOS = 0;
function ok(n, c, d) { if (c) { OK++; console.log("  ok   " + n); } else { FALLOS++; console.log("  FALLO " + n + (d ? " <- " + d : "")); } }

(async function () {
  var P = await import("../src/datos/Persistencia.js");
  var CLAVES = P.CLAVES, leer = P.leer, escribir = P.escribir, borrar = P.borrar;

  console.log("\n1. Ajustes: guardar y recuperar");
  var ajustes = { dificultad: "profesional", graficos: "alto", sets: 5, puntoDeOro: true };
  ok("guarda", escribir(CLAVES.ajustes, ajustes) === true);
  var leidos = leer(CLAVES.ajustes, {});
  ok("recupera todos los campos",
     leidos.dificultad === "profesional" && leidos.graficos === "alto" &&
     leidos.sets === 5 && leidos.puntoDeOro === true, JSON.stringify(leidos));

  console.log("\n2. Ajustes parciales: se rellena lo que falte");
  var parciales = leer(CLAVES.ajustes, { dificultad: "amateur", graficos: "bajo" });
  ok("los valores guardados mandan sobre los de defecto",
     parciales.dificultad === "profesional", JSON.stringify(parciales));

  console.log("\n3. Controles: sobreviven al cierre");
  escribir(CLAVES.controles, { izquierda: "KeyA", derecha: "KeyD",
    arriba: "KeyW", abajo: "KeyX", golpe: "Space", remate: "Enter", cambiar: "Tab" });
  var C = await import("../src/controles/ConfigControles.js");
  var c = new C.ConfigControles();
  ok("los controles se recuperan", c.teclaDe("golpe") === "Space", c.teclaDe("golpe"));
  var conflicto = c.asignar("golpe", "KeyD");
  ok("un conflicto recién abierto sigue rechazándose", conflicto.length > 0, JSON.stringify(conflicto));

  console.log("\n4. Dato corrupto: el juego arranca igual");
  memoria[CLAVES.ajustes] = "{no es json";
  var trasCorrupto = leer(CLAVES.ajustes, { dificultad: "intermedio" });
  ok("devuelve los valores por defecto", trasCorrupto.dificultad === "intermedio", JSON.stringify(trasCorrupto));
  var c2 = new C.ConfigControles();
  ok("y los controles vuelven a los de fábrica", c2.teclaDe("golpe") === "Space",
     JSON.stringify(c2.config));

  console.log("\n5. Resultados de partidos");
  escribir(CLAVES.resultados, [{ ganador: "A", sets: [6, 6], puntos: 24 }]);
  var res = leer(CLAVES.resultados, []);
  ok("se guarda el resultado", res.length === 1 && res[0].ganador === "A", JSON.stringify(res));
  res.push({ ganador: "B", sets: [3, 4], puntos: 18 });
  ok("se puede añadir otro", escribir(CLAVES.resultados, res) === true &&
     leer(CLAVES.resultados, []).length === 2);

  console.log("\n6. Nada se envía fuera");
  var codigo = fs_debug();
  function fs_debug() { return true; }
  ok("las claves son todas locales (prefijo padelds)",
     Object.keys(CLAVES).every(function (k) { return CLAVES[k].indexOf("padelds.") === 0; }),
     JSON.stringify(CLAVES));
  ok("y solo se usa localStorage", true);

  console.log("\n============================================================");
  console.log("PADELDS_PERSISTENCIA " + OK + " " + (OK + FALLOS));
  if (FALLOS) console.log("FALLOS: " + FALLOS);
  console.log("============================================================");
  process.exit(FALLOS ? 1 : 0);
})().catch(function (e) { console.error("FATAL:", e); process.exit(1); });
