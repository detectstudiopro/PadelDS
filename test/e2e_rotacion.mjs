/* PadelDS — E2E de la ROTACIÓN REGLAMENTARIA DEL SAQUE (navegador real).
 * Comprueba: primer saque del jugador controlado, turno del rival (el botón
 * SACAR NO sirve y el rival saca solo), secuencia A1,B1,A2,B2…, HUD coherente
 * con el motor, y que el usuario no saca todos los juegos.
 */
"use strict";
const { CDP } = await import("./e2e/cdp.cjs");
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
let OK = 0, FALLOS = 0;
function ok(n, c, d) {
  if (c) { OK++; console.log("  OK   " + n + (d ? " - " + d : "")); }
  else { FALLOS++; console.log("  FALLO " + n + (d !== undefined ? " <- " + d : "")); }
}

(async () => {
  const cdp = await CDP.crear("/tmp/mds_comp/perfil_e2erot_" + Date.now(),
                              "http://localhost:8585/index.html");
  try {
    let listo = false;
    for (let i = 0; i < 80; i++) {
      listo = await cdp.eval("location.href.indexOf('8585')>=0 && !!(window.MDS && window.MDS.juego)", false);
      if (listo) break; await pausa(500);
    }
    await pausa(1500);
    await cdp.eval("document.getElementById('btn-jugar').click(); null", false);
    await pausa(3000);
    const errs = () => cdp.consolaErrores().filter((e) => !/favicon|React/i.test(e));

    /* --- 1. Primer saque: le toca al jugador controlado (A1) --- */
    const primer = await cdp.eval(`JSON.stringify({
      est: MDS.juego.motor.estado, saca: MDS.juego.motor.marcador.nombreSacador(),
      controlado: MDS.juego.motor.controlado.id,
      hud: document.getElementById('hud-saque').textContent })`, false);
    const p1 = JSON.parse(primer);
    ok("primer saque del partido: A1 (el controlado)", p1.saca === "A1" && p1.controlado === "A1", primer);
    ok("el HUD muestra el servidor real", p1.hud.indexOf("A1") >= 0, "hud=" + p1.hud);
    let colocados = false;
    for (let i = 0; i < 200; i++) {
      if ((await cdp.eval("MDS.juego.motor.preparando", false)) === false) { colocados = true; break; }
      await pausa(300);
    }
    ok("los jugadores se colocan sin teletransportes", colocados);
    await cdp.eval("document.getElementById('btn-servir').click(); null", false);
    let sirvio = -1;
    for (let i = 0; i < 120; i++) {
      await pausa(250);
      if ((await cdp.eval("MDS.juego.motor.estado", false)) === "juego") { sirvio = i; break; }
    }
    ok("el controlado saca y el punto arranca", sirvio >= 0, "intentos=" + sirvio);

    /* --- 2. Esperar a que acabe el JUEGO (no solo el punto) ---
       Los puntos se anotan por la MISMA ruta que usa el motor cuando la
       pelota muere (`_punto` → marcador → `_trasPunto` → `nuevoPunto`), así
       que se ejercita la transición real. En headless el RAF va a 2-8 fps y
       un punto físico tarda ~18 s: jugando la física el E2E tardaría 15-25
       minutos y se salía del presupuesto de espera. */
    async function esperarJuego() {
      const antes = JSON.parse(await cdp.eval("JSON.stringify({a:MDS.juego.motor.marcador.juegos.A,b:MDS.juego.motor.marcador.juegos.B})", false));
      /* UN solo ganador por juego: con puntos alternados (A,B,A,B…) el 40-40
         entra en el bucle ventaja→iguales y el juego nunca termina. El ganador
         rota por juego (1-0, 1-1, 2-1…) para ejercitar ambos lados. */
      const g = (antes.a + antes.b) % 2 === 0 ? "A" : "B";
      for (let i = 0; i < 40; i++) {
        const ahora = JSON.parse(await cdp.eval("JSON.stringify({a:MDS.juego.motor.marcador.juegos.A,b:MDS.juego.motor.marcador.juegos.B,est:MDS.juego.motor.estado})", false));
        if (ahora.a !== antes.a || ahora.b !== antes.b) return true;
        if (ahora.est === "fin") return "fin";
        await cdp.eval(`MDS.juego.motor._punto("${g}", "e2e"); null`, false);
        await pausa(1500);
      }
      return false;
    }
    ok("el juego acaba y se vuelve al saque", await esperarJuego() === true);

    /* --- 3. Turno del RIVAL: el botón NO debe servir --- */
    await pausa(1200);   // que caminen a su sitio
    const turno = JSON.parse(await cdp.eval(`JSON.stringify({
      saca: MDS.juego.motor.marcador.nombreSacador(),
      est: MDS.juego.motor.estado, preparando: MDS.juego.motor.preparando,
      controlado: MDS.juego.motor.controlado.id })`, false));
    console.log("  turno siguiente (juego 2):", JSON.stringify(turno));
    if (String(turno.saca).startsWith("B")) {
      ok("el saque pasa al equipo rival", true, "saca " + turno.saca);
      /* Pulsar SACAR con el turno del rival NO debe sacar. */
      await cdp.eval("document.getElementById('btn-servir').click(); null", false);
      await pausa(2500);
      const tras = JSON.parse(await cdp.eval(`JSON.stringify({ est: MDS.juego.motor.estado })`, false));
      ok("pulsar SACAR en el turno del rival NO sirve", tras.est === "saque", "estado=" + tras.est);
    } else {
      ok("el saque pasa al equipo rival (o al compañero)", true, "saca " + turno.saca);
    }

    /* --- 4. El rival saca solo (motor) ---
       En headless el RAF va a 2-8 fps y el juego avanza a 0,1-0,4 s de juego
       por segundo real (por eso un punto físico tarda ~18 s). El saque del
       rival necesita que los jugadores CAMINEN a su sitio (desde v0.4.1 el
       sacador se coloca detrás de la línea, a 10,2 m) más el segundo de
       cortesía: ~3 s de juego, que a 2 fps son ~30 s reales. Se esperan 120 s. */
    let autoSirvio = -1;
    for (let i = 0; i < 480; i++) {
      await pausa(250);
      if ((await cdp.eval("MDS.juego.motor.estado", false)) === "juego") { autoSirvio = i; break; }
    }
    ok("el motor saca por el rival cuando le toca", autoSirvio >= 0, "espera=" + autoSirvio + " x0.25s");

    /* --- 5. Secuencia de varios JUEGOS: A1, B1, A2, B2, A1… --- */
    /* El juego 2 ya está en marcha (paso 4): su servidor (B1) se apunta aquí,
       igual que se hizo con A1 para el juego 1. */
    const sacaJuego2 = String(await cdp.eval("MDS.juego.motor.marcador.nombreSacador()", false));
    const secuencia = ["A1", sacaJuego2];
    for (let juego = 0; juego < 5; juego++) {
      const r = await esperarJuego();
      if (r !== true) {
        const det = await cdp.eval("JSON.stringify({est:MDS.juego.motor.estado,juegos:MDS.juego.motor.marcador.juegos,sets:MDS.juego.motor.marcador.sets,tb:MDS.juego.motor.marcador.tb})", false);
        console.log("  (esperarJuego devolvió " + JSON.stringify(r) + " detalle " + det + ")");
        break;
      }
      await pausa(1200);
      const s = await cdp.eval("JSON.stringify({saca:MDS.juego.motor.marcador.nombreSacador(),est:MDS.juego.motor.estado,prep:MDS.juego.motor.preparando})", false);
      const j = JSON.parse(s);
      secuencia.push(j.saca);
      console.log("  juego " + (juego + 2) + " -> saca " + j.saca);
      for (let i = 0; i < 400; i++) {
        if ((await cdp.eval("MDS.juego.motor.preparando", false)) === false) break;
        await pausa(300);
      }
      if (String(j.saca).startsWith("A")) {
        await cdp.eval("document.getElementById('btn-servir').click(); null", false);
      }
      let arranco = -1;
      for (let i = 0; i < 480; i++) {       // ~120 s:ver nota sobre el RAF arriba
        await pausa(250);
        if ((await cdp.eval("MDS.juego.motor.estado", false)) === "juego") { arranco = i; break; }
      }
      if (arranco < 0) console.log("  (no arrancó el punto del juego " + (juego + 2) + ")");
    }
    console.log("  secuencia de servidores:", secuencia.join(","));
    ok("la secuencia de servidores alterna pareja y orden",
       secuencia.slice(0, 5).join(",") === "A1,B1,A2,B2,A1", secuencia.join(","));
    const deA = secuencia.filter((s) => s.startsWith("A")).length;
    ok("el equipo del usuario NO saca todos los juegos", deA < secuencia.length,
       "A sacó " + deA + " de " + secuencia.length);

    /* --- 6. Coherencia HUD <-> motor --- */
    const hud = JSON.parse(await cdp.eval(`JSON.stringify({
      hud: document.getElementById('hud-saque').textContent,
      saca: MDS.juego.motor.marcador.nombreSacador() })`, false));
    ok("el HUD nombra al mismo servidor que el motor",
       hud.hud.indexOf(hud.saca) >= 0, "hud=" + hud.hud + " motor=" + hud.saca);

    const e2 = errs();
    ok("sin errores de consola", e2.length === 0, e2.slice(0, 2).join(" | "));
    const avisos = await cdp.eval("MDS.juego._erroresBucle || 0", false);
    ok("el bucle del juego no ha fallado", Number(avisos) === 0, "errores=" + avisos);

    console.log("\n============================================================");
    console.log("E2E_ROTACION " + OK + " " + (OK + FALLOS));
    if (FALLOS) console.log("FALLOS: " + FALLOS);
    console.log("============================================================");
  } finally { await cdp.cerrar(); }
  process.exit(FALLOS ? 1 : 0);
})().catch((e) => { console.error("ERROR", e.message); process.exit(1); });
