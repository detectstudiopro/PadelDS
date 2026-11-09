/* Verificación de la Fase 2 (pala) en navegador real.
 * Mide: ángulo de la CARA de la pala contra la dirección del golpe, distancia
 * de la cara al balón, y movimiento de la MUÑECA durante el golpe. Capturas.
 */
"use strict";
import { CDP } from "./e2e/cdp.cjs";
import fs from "fs";
import { fileURLToPath } from "url";
/* La evidencia se guarda en el repo: docs/capturas/auditoria_animaciones_v034/fase2/ */
const OUT = fileURLToPath(new URL("../docs/capturas/auditoria_animaciones_v034/fase2/", import.meta.url));
fs.mkdirSync(OUT, { recursive: true });
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const cdp = await CDP.crear("/tmp/mds_comp/perfil_f2b_" + Date.now(),
                              "http://localhost:8585/index.html");
  try {
    for (let i = 0; i < 80; i++) {
      if (await cdp.eval("location.href.indexOf('8585')>=0 && !!(window.MDS && window.MDS.juego)", false)) break;
      await pausa(500);
    }
    await pausa(1500);
    await cdp.eval("document.getElementById('btn-jugar').click(); null", false);
    for (let i = 0; i < 300; i++) {
      if (await cdp.eval("MDS.juego.motor.preparando === false && MDS.juego.motor.estado === 'saque'", false)) break;
      await pausa(300);
    }
    console.log("listo:", await cdp.eval("MDS.juego.motor.estado", false));

    /* --- Sonda en la página: golpes deterministas con la pala real --- */
    const sonda = await cdp.eval(`(function () {
      var j = MDS.juego.motor.controlado;
      var per = null;
      for (var k in MDS.juego.mallas) {
        var pk = MDS.juego.mallas[k].personaje;
        if (pk && pk.nombre === j.id) { per = pk; break; }
      }
      if (!per) throw new Error("personaje no encontrado para " + j.id);
      var filas = [];
      var casos = [
        { n: "al frente",       dx: 1.0,  dy: 0.0,  dz: 0.0  },
        { n: "izquierda-abajo", dx: 0.85, dy: -0.35, dz: 0.35 },
        { n: "derecha-arriba",  dx: 0.9,  dy: 0.35, dz: -0.35 }
      ];
      function medir(etapa) {
        /* Las matrices del mundo se refrescan AQUI: _brazoHacia y aplicarIK
           cambian cuaterniones sin actualizarlas al salir, y leerlas antes
           daba la orientacion del frame anterior (angCara ilusorio). */
        per.grupo.updateMatrixWorld(true);
        var m = per.brazos.der.pala.matrixWorld.elements;
        var n = { x: m[8], y: m[9], z: m[10] };
        var nl = Math.hypot(n.x, n.y, n.z); n.x /= nl; n.y /= nl; n.z /= nl;
        var hm = per.brazos.der.hombro.matrixWorld.elements;
        var pel = etapa.pel;
        var s = { x: pel.x - hm[12], y: pel.y - hm[13], z: pel.z - hm[14] };
        var sl = Math.hypot(s.x, s.y, s.z); s.x /= sl; s.y /= sl; s.z /= sl;
        var punto = per.puntoPala();
        return {
          angCara: +(Math.acos(Math.max(-1, Math.min(1,
            n.x * s.x + n.y * s.y + n.z * s.z))) * 180 / Math.PI).toFixed(1),
          distCara: +Math.hypot(punto.x - pel.x, punto.y - pel.y, punto.z - pel.z).toFixed(3),
          munecaX: +per.brazos.der.mano.rotation.x.toFixed(3),
          munecaY: +per.brazos.der.mano.rotation.y.toFixed(3),
          palaX: +per.brazos.der.pala.rotation.x.toFixed(2)
        };
      }
      /* Un frame en espera para reiniciar la detección de contacto */
      j.swing = 0;
      per.actualizar(1 / 60, { jugador: j, pelota: { pos: { x: j.pos.x, y: 1.05, z: j.pos.z } } });
      var espera = { munecaX: +per.brazos.der.mano.rotation.x.toFixed(3),
                     munecaY: +per.brazos.der.mano.rotation.y.toFixed(3) };
      casos.forEach(function (c) {
        var pel = { x: j.pos.x + c.dx, y: 1.05 + c.dy, z: j.pos.z + c.dz };
        j.tipoGolpe = "plano";
        j.swing = j.swDura;                       /* contacto (t = 0) */
        per.actualizar(1 / 60, { jugador: j, pelota: { pos: pel } });
        var contacto = medir({ pel: pel });
        j.swing = j.swDura * 0.35;                /* continuación (t = 0.65) */
        per.actualizar(1 / 60, { jugador: j, pelota: { pos: pel } });
        var sigue = medir({ pel: pel });
        j.swing = 0;
        per.actualizar(1 / 60, { jugador: j, pelota: { pos: pel } });
        filas.push({ caso: c.n, contacto: contacto, continuacion: sigue });
      });
      window.__f2filas = filas;
      return { espera: espera, filas: filas };
    })()`, false);
    console.log(JSON.stringify(sonda, null, 1));
    fs.writeFileSync(OUT + "/mediciones.json", JSON.stringify(sonda, null, 1));

    /* --- Capturas en el momento del contacto ---
     * Se PARA el bucle RAF y se pinta de forma sincrona: con el bucle vivo,
     * la captura salia con el frame anterior (a 2-8 fps en headless). */
    await cdp.eval("if (MDS.juego._raf) { cancelAnimationFrame(MDS.juego._raf); MDS.juego._raf = 0; } null", false);
    async function capturar(nombre, dx, dy, dz, modo) {
      await cdp.eval(`(function () {
        var j = MDS.juego.motor.controlado;
        var per = null;
        for (var k in MDS.juego.mallas) {
          var pk = MDS.juego.mallas[k].personaje;
          if (pk && pk.nombre === j.id) { per = pk; break; }
        }
        if (!per) throw new Error("personaje no encontrado");
        j.tipoGolpe = "plano";
        j.swing = j.swDura;
        var pel = { x: j.pos.x + ${dx}, y: 1.05 + ${dy}, z: j.pos.z + ${dz} };
        per.actualizar(1 / 60, { jugador: j, pelota: { pos: pel } });
        per.grupo.updateMatrixWorld(true);
        if (MDS.juego.mallaPelota) MDS.juego.mallaPelota.position.set(pel.x, pel.y, pel.z);
        /* Camara propia: frontal (de cara, lado de la red) y lateral. */
        var cam = MDS.juego.escena.camara;
        if (cam) {
          if (${JSON.stringify(modo)} === "lateral") {
            var zL = j.pos.z > 0 ? j.pos.z - 3.0 : j.pos.z + 3.0;
            cam.position.set(j.pos.x + 0.4, 1.5, zL);
          } else {
            cam.position.set(j.pos.x + 2.6, 1.5, j.pos.z);
          }
          cam.lookAt(j.pos.x, 1.05, j.pos.z);
        }
        MDS.juego.escena.pintar();
      })()`, false);
      const r = await cdp.send("Page.captureScreenshot", { format: "png" });
      fs.writeFileSync(OUT + "/" + nombre + ".png", Buffer.from(r.data, "base64"));
      console.log("captura:", nombre);
    }
    await capturar("f2_contacto_frontal", 1.0, 0.0, 0.0, "frontal");
    await capturar("f2_contacto_lateral", 0.85, -0.35, 0.35, "lateral");

    const errs = cdp.consolaErrores().filter((e) => !/favicon|React/i.test(e));
    console.log("errores_consola:", errs.length, errs.slice(0, 5).join(" | "));
    console.log("FASE2_EVIDENCIA_LISTO");
  } finally {
    await cdp.cerrar();
  }
})().catch((e) => { console.error("ERROR", e); process.exit(1); });
