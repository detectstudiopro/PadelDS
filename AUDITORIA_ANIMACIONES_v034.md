# PadelDS v0.3.4 — Auditoría de calidad de animaciones y movimientos deportivos

**Fecha:** 2 de noviembre de 2026
**Alcance:** solo lectura. **No se ha modificado código, física, controles, ritmo, marcador ni reglas.** No se toca SkateDS, LibraryDS ni MIDI/REA. No se despliega.
**Estado:** informe para revisión. **La Fase 4 NO está cerrada** y la jugabilidad no se declara terminada hasta que el usuario pruebe personalmente los movimientos y los valide.
**Evidencia visual:** `docs/capturas/auditoria_animaciones_v034/` (8 capturas, más abajo la tabla). Series numéricas tomadas dentro del juego real (medias de 300-640 muestras por fase).

> **ACTUALIZACIÓN — 4 de noviembre de 2026 (v0.3.5).** Las cinco propuestas de la
> sección 5 están **implementadas y medidas**, junto con la rotación reglamentaria
> del saque. Resumen y cifras en el §9; detalle en `CHANGELOG.md` y
> `PROGRESO.md`; evidencia en `docs/capturas/fase3_saque_20261103/` y
> `docs/capturas/fase4_contacto_20261104/`. Queda pendiente **tu validación
> visual** (este entorno no tiene ventana de navegador visible, así que no hay
> capturas nuevas: la evidencia es numérica, medida dentro del juego real).

---

## 1. Diagnóstico: por qué se ve rígido aunque las articulaciones registren cambios

Los jugadores no son "estáticos": el sistema calcula y escribe rotaciones en cada frame. El problema es **qué rota, cuánto y en qué momento**. Las causas, ordenadas por impacto visual:

1. **Las articulaciones tienen un solo grado de libertad.** `_aplicarPose` escribe únicamente `rotation.x` (`set(x, 0, 0)`) en caderas, rodillas, pies, hombros y codos. No hay rotación Z ni Y: **las piernas no pueden abrirse, el brazo no puede elevarse de lado y no hay muñeca** (el grupo `mano` existe pero nunca se rota). Todo el movimiento ocurre en el plano sagital, así que cualquier gesto se ve plano y mecánico.

2. **Un clamp deja los dos brazos rectos todo el tiempo.** `_poseCaminar` (Personaje.js, ~línea 680) hace `p.brazos.*.codo = Math.max(0, ...)`. En este rig el codo flexionado es **negativo** (todas las poses usan −0,25 … −1,85), así que el clamp convierte el brazo flexionado en **brazo estirado**. Y como fuera de golpe/celebración el objetivo de pose es **siempre** `_poseCaminar` (nunca más `_poseEspera` tras el primer frame), los codos quedan rígidos y extendidos **parado, caminando y corriendo**.
   *Medido:* en 341/341 muestras de carrera `codI = 0.00` y `codD = 0.00`; también de pie en el estado de saque (evolución de −0,074 → 0 en pocos segundos).

3. **La animación mide una velocidad que no es la real.** `_pintar3D` llama a `personaje.actualizar(1/60, …)` con **dt fijo**: `vel = distancia / (1/60)`. A cualquier fps distinto de 60 la velocidad medida se dispara (medido **8-12 m/s** mientras el cuerpo avanzaba ~0,6-1,5 m/s). La pose de "correr" se satura (amplitud máxima) mientras el cuerpo apenas se mueve: incoherencia entre pose y desplazamiento.

4. **La cadencia del paso no depende de la velocidad real de avance.** `_fase += dt·(1,25 + vel·0,42)` con `s = sin(fase·zancada)`. Con dt fijo, a menos de 60 fps el ciclo se ralentiza mientras el cuerpo sigue avanzando a velocidad física → **los pies se deslizan**. Incluso a 60 fps estables la zancada resulta demasiado larga para el barrido posible de la pierna (~1,2-1,8 m): a 5,2 m/s salen ~2,2 m por paso → deslizamiento del 20-50 %. A los fps bajos se multiplica (en el entorno de medición, ~7 m de avance en 11 s con **menos de un ciclo de paso completo**: ~3,5 m por paso).

5. **El pie no se apoya y la pelvis no oscila.** La posición sale directamente de `jugador.pos`: no hay IK de pie, ni bloqueo del pie de apoyo, ni bob vertical de pelvis → el cuerpo se traslada como una tabla y los pies patinan.

6. **No hay arranque ni frenada.** `mover`/`moverRelativo` aplican velocidad constante instantánea (sin rampa) y la pose se mezcla a k≈11/s. Al soltar la tecla el cuerpo se detiene de golpe: medido en la primera muestra tras soltar, **rodillas a 0,05 rad (estiradas) con las piernas aún abiertas en zancada** — no existe postura de frenada ni de cambio de dirección; solo un fundido a la pose de espera.

7. **La animación de golpe está desenganchada de la pelota.**
   - El swing se detecta **al iniciar** (`swing > 0 && _swingAnt <= 0`) y `_impacto` guarda la posición de la pelota **en ese instante**; la pelota se va y la IK apunta a un punto obsoleto, y solo durante `t < 0,45` con peso 1→0 (salto de peso 1 en el primer frame: tirón del brazo hacia la pelota y retroceso).
   - **El contacto real nunca depende del gesto:** Motor.js:143 exige `this.controlado.swing > 0 && this.controlado.alAlcance(this.pelota)`, pero `alAlcance` incluye `!estaGolpeando()` (= `swing ≤ 0`) → **contradicción lógica**: la rama es inalcanzable y `aplicarGolpeSiPosible` (con `pelota.golpear(potencia/tipo/efecto)`) es **código muerto**. Golpe/remate no afectan a la pelota.
   - La pelota la devuelve la **caja estática** de `cajaPala()` (Jugador.js:156): prisma de 0,45 × 0,26 × 0,04 m a **y = 0,55-0,59**, definido cada frame con independencia del swing, con rebote físico 0,75. *Medido:* pelota lanzada a 0,95 m del jugador sin pulsar nada → rebota (−2,19 → +1,64 m/s, exactamente 0,75) mientras el jugador está en `acc=espera`, `swing=0` y codo recto (ev06).
   - Con el botón **mantenido**, `golpear()` cancela el swing al expirar el enfriamiento (0,25 s < 0,28 s) y lo reinicia: medido **247/449 muestras con swing, mínimo 0,03, 4 reinicios en 18 s** → el brazo repite el tramo inicial (preparación + tirón de IK) y **nunca completa el golpe ni hace seguimiento**.

8. **El saque no tiene animación.** `Motor.sacar()` coloca la pelota en `sacador.pos + mirando·0,35` y le da velocidad; **nunca** toca `j.swing` ni `tipoGolpe`. La pose `POSES_GOLPE.saque` es código muerto. *Medido y fotografiado:* en el frame del lanzamiento los **cuatro** jugadores están en `swing=0, acc=espera, codo=0, pala (0,5, 0,35)` sin cambios, con la pelota saliendo a 17,4 m/s (ev01, ev02, ev08).

9. **La pala no se orienta con el gesto.** `_aplicarPose` solo le escribe (x, 0, y) de la pose; durante la IK `_brazoHacia` la deja en (0, 0, 0) → la cara de la pala no apunta a la trayectoria. En locomoción cuelga de un brazo recto e inmóvil (medido: `homD` varía solo −0,90 … −0,78 durante toda la carrera, frente a −1,06 … −0,08 del brazo libre).

10. **Normal y repetición no muestran lo mismo.** `_pasoRepeticion` pasa `swing: 0` siempre → en la repetición **no hay ningún golpe animado**; las poses salen de las posiciones grabadas.

11. **Fragilidad detectada en el arranque (artefacto del entorno, pero real).** `iniciar()`, `seguir()` y `saltarRepeticion()` fijan `ultimoT = performance.now()`, mientras `requestAnimationFrame` entrega su propio reloj. Si el reloj de RAF va por detrás (páginas recién cargadas, entornos lentos), `Math.min(0.05, negativo)` = **negativo** (no acota por abajo): `motor.tiempo` se vuelve negativo (medido −9,03) y `_swEnfriamiento` se infla a 11-19 s, dejando **al jugador humano sin poder golpear** hasta que decae. En un navegador a 60 fps estables no se reproduce, pero conviene acotar el dt por abajo.

---

## 2. Fase 1 — Mapa del sistema actual (resumen)

- **Jerarquía:** `grupo` → `pelvis` → `torso` → {`cuello`→`cabeza`, `brazos.izq/der`: hombro→codo→mano→pala (pala solo en la derecha, hija de la mano)}; `piernas.izq/der`: cadera→rodilla→pie. El `grupo` se rota 90° (Z local = adelante).
- **Rotaciones:** `_aplicarPose` (1 DOF por articulación, X) + `mezclarPose` (k = dt·11, o dt·26 en golpe). La IK (`_brazoHacia` + `aplicarIK`) trabaja con quaterniones completos pero **solo en el brazo derecho y solo mientras `_ik` esté activo**, y al terminar devuelve el brazo a la pose plana.
- **Desplazamiento:** posición del motor (`jugador.pos`) más `_posVisual` (lanzamiento visual `_salto`/`_bajada`); velocidad medida por diferencia de posición entre llamadas.
- **Golpes:** detección por flanco de `j.swing` en `Personaje.actualizar`; `_golpeTipo`, `_impacto` (posición de la pelota al **iniciar** el swing), `_ladoGolpe`.
- **Saque:** `Motor.sacar()` (coloca y lanza) + `servir()` en main (botón SACAR o Espacio). Sin gesto.
- **Pala:** hija de `mano`; IK de 2 huesos; `puntoPala` a 0,30-0,50 m de la mano.
- **Repeticiones:** `_pasoRepeticion` anima con las posiciones grabadas y `swing: 0`.

---

## 3. Fase 2 — Los cuatro problemas investigados

| Problema observado | Hallazgo principal | Evidencia |
|---|---|---|
| 1. Rígidos / se deslizan | clamp de codo → brazos rectos; cadencia desacompasada; sin apoyo de pie; sin arranque/frenada; velocidad animada inflada por dt fijo | visual + 640 muestras |
| 2. El saque no tiene gesto | `sacar()` no toca `swing` ni `tipoGolpe`; `POSES_GOLPE.saque` muerto | visual + 229 muestras de 4 jugadores |
| 3. La pala no se mueve | brazo derecho sin balanceo (`homD` ≈ constante), pala sin orientación, codo clavado a 0 | visual + series |
| 4. Los golpes no se corresponden con la pelota | rama de contacto inalcanzable; devuelve la caja estática; swing reiniciado sin completar; timing invertido (IK al inicio) | visual + 449 muestras montadas + experimento de la caja |

---

## 4. Fase 3 — Referencia deportiva: qué existe, qué falta, qué haría falta

| Movimiento | Existe hoy | Qué falta | Qué haría falta desarrollar |
|---|---|---|---|
| Posición de espera | pose `_poseEspera` (rodilla 0,34 rad ≈ 19°, pala delante) | flexión deportiva real (40-60°), balanceo del peso, muñeca | nuevos valores de pose + bob de pelvis |
| Desplazamiento lateral | rama `lateral` de `_poseCaminar` (tijera sagital, torsión ±0,28) | abducción de cadera (rotación Z), paso lateral real, split step | 2.º y 3.er grado de libertad en cadera y torso |
| Carrera adelante/atrás | ciclo de paso (`_poseCaminar`) | cadencia ligada a la velocidad real; brazos alternos incl. pala; inclinación; pie de apoyo | fase del paso en función de metros, no de frames |
| Frenada / cambio de dirección | nada (velocidad instantánea, fundido a espera) | rampa de aceleración, postura de frenada, transición de dirección | modelo de inercia + poses de frenada |
| Preparación de derecha / revés | solo la pose final de `POSES_GOLPE` al iniciar el swing | recogida previa (wind-up) y preparación reconocible | fases de anticipación por tipo de golpe |
| Volea / remate / bandeja / víbora / globo / dejada | poses (`POSES_GOLPE.*`), aplicadas con timing invertido | que la pala llegue a la pelota en el contacto; recuperación | contacto real sincronizado (propuesta 4) |
| Saque | nada (pose `saque` muerta) | preparación, lanzamiento, brazo, contacto, salida, recuperación | máquina de estados del saque (propuesta 2) |
| Recuperación entre golpes | fundido a `_poseEspera` (k≈11/s) | vuelta reconocible a la posición de espera con la pala arriba | pose y curva de recuperación (propuesta 5) |

---

## 5. Fase 4 — Las cinco propuestas (para revisión; **no implementadas**)

### Propuesta 1 — Desplazamientos y flexión de articulaciones
- **Problema que resuelve:** rigidez al moverse (codos rectos, rodillas casi sin flexión, pies deslizando, sin arranque ni frenada).
- **Archivos:** `src/jugadores/Personaje.js` (`_poseCaminar`: retirar/corregir el clamp del codo, añadir componentes Y/Z, bob de pelvis, poses de arranque/frenada), `js/main.js` (`_pintar3D`: pasar **dt real** con clamp por ambos lados, p. ej. `Math.max(0, Math.min(0.05, dt))`), opcional `src/jugadores/Jugador.js` (rampa de velocidad).
- **Resultado visual:** rodilla flexionando 40-60° al correr, codos ~90° balanceándose (también el de la pala), zancada acorde a la velocidad, inclinación al arrancar, agachado al frenar, pelvis con bob.
- **Complejidad:** media-alta (cambiar el formato de poses a 3 DOF obliga a revisar las 10 poses de golpe y las de celebración/derrota).
- **Riesgos de regresión:** romper tests/anclajes de poses (68 pruebas de personaje); en pantallas de 120 Hz las animaciones irían más rápidas si no se normaliza el dt; reajuste del "sabor" del ritmo visual.
- **Cómo se probaría:** script de navegador midiendo rango de rodilla (objetivo ≥ 0,5 rad de flexión), codo sostenido ≤ −0,7 rad y metros por paso (< 1,3 m a 5,2 m/s); capturas antes/después del mismo recorrido; `npm run pruebas` (404) y E2E 18/18; prueba del usuario en su MacBook.

### Propuesta 2 — Animación completa del saque
- **Problema que resuelve:** el saque no muestra gesto alguno; la pelota aparece y sale.
- **Archivos:** `src/motor/Motor.js` (`sacar`: estados del saque — preparación, lanzamiento visual, gesto, contacto, salida — o al menos programar `swing` + `tipoGolpe="saque"` sincronizado), `src/jugadores/Personaje.js` (fases sobre `POSES_GOLPE.saque`: brazo atrás con pala, torsión, pelota visible en la mano, subida, impacto), `js/main.js` (`servir`, HUD y botón SACAR/Espacio).
- **Resultado visual:** el sacador se coloca, echa el brazo atrás, la pelota sube en la mano, el brazo sube con torsión, impacto y salida de la pelota, y recuperación.
- **Complejidad:** media (gesto guionizado de ~1 s reutilizando la pose existente).
- **Riesgos:** sincronizar pelota y gesto (la pelota no debe salir antes del impacto visual); el E2E 5 ("Espacio sirve") debe seguir verde; no cambia la física del saque salvo que tú lo decidas.
- **Cómo se probaría:** secuencia de 8-10 capturas del saque verificando que la pelota sale **después** del impacto visual; `npm run pruebas`; E2E.

### Propuesta 3 — Vinculación y movimiento de la pala
- **Problema que resuelve:** la pala no acompaña el gesto y su cara no mira a la trayectoria.
- **Archivos:** `src/jugadores/Personaje.js` (muñeca real sobre el grupo `mano`; `_brazoHacia`/`aplicarIK`: orientar la cara de la pala sin perderla; `_aplicarPose`: pala con 3 componentes siguiendo el rumbo), `src/jugadores/Jugador.js` (alinear `cajaPala` con la pala visual si se mueve).
- **Resultado visual:** la pala acompaña espera, desplazamiento, saque y golpes; su cara apunta en la dirección del tiro; no "desaparece" del gesto.
- **Complejidad:** media.
- **Riesgos:** desalineación entre la pala visual y la caja de colisión (fija a y=0,55): el rebote visual no coincidiría con el gesto; `puntoPala` y sus tests.
- **Cómo se probaría:** medición en navegador de `pala.rotation` en locomoción (variación continua) y durante el swing (barrido de atrás hacia delante); capturas cercanas; `npm run pruebas`.

### Propuesta 4 — Golpes coordinados con la pelota (contacto real)
- **Problema que resuelve:** el contacto físico no depende del gesto (rama inalcanzable); la pelota la devuelve una caja estática; el swing se reinicia sin completarse; timing invertido.
- **Archivos:** `src/jugadores/Jugador.js` (`alAlcance`/`golpear`/`aplicarGolpeSiPosible`: no cancelar el swing mientras la pelota siga cerca; enfriamiento ≤ duración del swing), `src/motor/Motor.js` (rama 143: aplicar el contacto en el frame correcto; limpiar la rama muerta; acotar `dt` por abajo), `src/jugadores/Personaje.js` (`_impacto` = posición **predicha** de contacto; IK centrada en t≈0,5-0,9; suavizar `_salto`/`_bajada`).
- **Resultado visual:** preparación → la pala llega a la pelota en el contacto → seguimiento → recuperación; sin lanzamientos instantáneos; potencia y tipo (plano/remate) se notan.
- **Complejidad:** media-alta (toca el contacto y por tanto el ritmo del juego).
- **Riesgos:** al activarse el contacto real cambia todo el ritmo (rebotes, dobles, faltas): revalidar E2E 18/18 y las 404 pruebas; decidir si la caja física se elimina o queda como red de seguridad.
- **Cómo se probaría:** registro de `pelota.golpear` alcanzado (potencia aplicada); comparación de velocidades de salida antes/después; E2E del punto completo; capturas del swing con la pelota saliendo **en** el contacto.

### Propuesta 5 — Transiciones y recuperación entre movimientos
- **Problema que resuelve:** saltos de pose (k=26 en golpe, IK 1→0 de golpe, `_salto`/`_bajada` instantáneos) y repeticiones sin golpes.
- **Archivos:** `src/jugadores/Personaje.js` (curvas de mezcla por fase, pose de recuperación, suavizado del lanzamiento), `src/motor/Repeticiones.js` + `js/main.js` (grabar `swing`/`tipoGolpe` por frame para que la repetición muestre los golpes).
- **Resultado visual:** recuperación reconocible a la posición de espera con la pala arriba; repeticiones que muestran los golpes reales; sin tirones.
- **Complejidad:** baja-media.
- **Riesgos:** cambiar el formato de `Repeticiones.grabar` puede romper tests/HUD de repetición; curva mal ajustada = sensación pegajosa.
- **Cómo se probaría:** reproducir un punto con golpes y capturar frames de la repetición; `npm run pruebas`; E2E.

---

## 6. Fase 5 — Evidencia (lo comprobado visualmente vs lo deducido)

### Comprobado visualmente (capturas del juego real)
| Archivo | Qué muestra |
|---|---|
| `ev01_saque_servidor_sin_gesto.png` | frame del saque: servidor con la pala quieta junto a la pierna y la pelota ya saliendo hacia la red; los 4 jugadores sin gesto |
| `ev02_saque_pelota_en_vuelo.png` | la pelota cruza la red; nadie ha movido un brazo |
| `ev03_carrera_zancada.png` | zancada amplia con el cuerpo desplazándose: piernas ciclan poco frente a lo recorrido |
| `ev04_carrera_pala_colgando.png` | en carrera, la pala cuelga de un brazo recto; el brazo libre se balancea |
| `ev05_frenada_rodillas_rectas.png` | al soltar la tecla: rodillas estiradas con las piernas aún abiertas, sin postura de frenada |
| `ev06_caja_devuelve_sin_gesto.png` | jugador parado en pose de espera mientras la caja física devuelve la pelota (sin pulsar nada) |
| `ev07_rally_evento.png` |rally real observado en pasivo (eventos de velocidad de la pelota sin gesto del jugador cercano) |
| `ev08_saque_primer_plano.png` | primer plano tras pulsar SACAR: brazo abajo, pelota que ya se fue, "¡Saque!" |

*Nota honesta:* el navegador de pruebas (Chrome headless con SwiftShader) limita el render a ~2-8 fps, así que las capturas muestran el juego **más lento** de lo real y con más deslizamiento del que verías en tu MacBook. Los Defectos 2 (codos), 7 (caja) y 8 (saque) **no dependen de los fps**; el 4 (deslizamiento) se acentúa aquí pero existe también a 60 fps.

### Medido numéricamente en el juego real (apoyo, no sustituto de la vista)
- Carrera: `codI = 0,00` y `codD = 0,00` en **341/341** muestras; rodilla 0,05-0,29 rad (3-17°); hombro derecho −0,90…−0,78 vs hombro libre −1,06…−0,08; velocidad que ve la animación 8-12 m/s vs ~0,6-1,5 m/s reales; 7 m de avance con menos de un ciclo de paso.
- Frenada: rodillas a 0,05 rad con piernas en zancada en la primera muestra tras soltar.
- Saque: en el frame del lanzamiento, los 4 jugadores con `swing=0`, `acc=espera`, `codo=0`, `pala (0,5; 0,35)`; durante los 229 muestras del vuelo el servidor nunca pasa de `espera`.
- Golpe montado (pelota sostenida a 1,1 m, Espacio mantenido): 247/449 muestras con swing, **mínimo 0,03** (nunca completa), 4 reinicios, IK con peso 0,21-0,6 y pala en (0, 0).
- Caja física: pelota lanzada a 0,95 m sin pulsar nada → rebote −2,19 → +1,64 m/s (= 0,75 exacto de `reboteCaja`) con `swing=0`, `acc=espera`.
- Artefacto del entorno: enfriamiento inflado a 11-19 s al arrancar por `dt` negativo (ver diagnóstico 11) y `motor.tiempo` negativo.

### Deducido examinando el código (pendiente de confirmación visual tuya)
- Que el deslizamiento a 60 fps es del 20-50 % (cálculo sobre la fórmula de `_fase`, no medido a 60 fps).
- Que la rama de contacto inalcanzable deja `pelota.golpear()` (potencia/tipo/efecto) sin efecto: demostrado por código y por la caja (la pelota solo responde a la caja), no por una medida de potencia aplicada.
- Que `POSES_GOLPE.saque` es código muerto (nadie pone `tipoGolpe = "saque"`).
- Comportamiento en tu MacBook (fps reales, trackpad, ritmo percibido).

---

## 7. Pendientes sin resolver
1. **Prueba real del usuario**: trackpad, ritmo, sensación de los movimientos (solo tú puedes validarla).
2. **Rendimiento en tu MacBook**: fps reales, si la calidad "auto" baja resolución, comportamiento con 4 jugadores y estela.
3. **Torneos y dobles con IA** (no auditados en esta ronda).
4. **Fase 4 sin cerrar**: estas propuestas quedan a tu revisión; no se implementa nada sin tu autorización explícita.

---

## 8. Resumen para decidir
- **Causa raíz de la rigidez:** 1 DOF por articulación + clamp de codo que estira los brazos + animación con dt fijo que desajusta velocidad y cadencia + gesto de golpe desenganchado de la pelota (contacto muerto, caja física) + saque sin gesto.
- **Orden sugerido de trabajo:** 1 (locomoción) → 4 (contacto real) → 2 (saque) → 3 (pala) → 5 (transiciones), porque 1 y 4 son las que notarías al primer toque; 2 y 5 construyen sobre ellas.
- **Nada de esto está implementado.** Cuando autorices, propongo hacerlo por propuestas, con `npm run pruebas` (404) + E2E (18/18) después de cada una.

---

## 9. Estado de la implementación (v0.3.5, 4 de noviembre de 2026)

> Esta sección se añade después de la auditoría: recoge qué se hizo con cada
> propuesta, con la medida que lo justifica. El diagnóstico de arriba se
> conserva tal cual (es lo que se encontró).

| Propuesta | Estado | Qué se hizo | Medida |
|---|---|---|---|
| 1 — Desplazamientos y flexión | **hecha** | locomoción sobre velocidad real, cadencia en pasos por segundo, rodilla flexionando, abducción de cadera, bob de pelvis, frenada, dos brazos; y `_pintar3D` recibe el **dt real** (el fallo que quedaba: se calculaba `dta` y se pasaba 1/60) | `personaje_prueba` 68/68; rodilla 0,05-1,7 rad, 0,98 m de zancada a 1 m/s |
| 2 — Animación completa del saque | **hecha** | una sola timeline (0,55 s preparación → 1,00 s contacto → 1,35 s fin) compartida por botón/Espacio e IA; pelota en la mano, sube a 2,05 m, sale con la física de siempre | `saque_gesto_prueba` 24/24; serie de 36 muestras en el juego real (`docs/capturas/fase3_saque_20261103/`) |
| 3 — Vinculación y movimiento de la pala | **hecha** | muñeca real sobre el grupo `mano`, cara de la pala orientada hacia el tiro en la IK, pala que acompaña espera, locomoción, saque y golpes | `personaje_prueba` (pala en la mano, cara perpendicular al brazo) |
| 4 — Golpes coordinados con la pelota | **hecha** (la grande) | contacto real en la ventana del barrido (`enContacto`), la velocidad la aplica `aplicarGolpeSiPosible` con potencia y tipo, el evento se registra en el contacto, la caja estática solo actúa sin gesto, y `golpear()` ya no cancela el swing cada frame | **antes: 0 contactos de pala en 68 puntos**; ahora 2,93/4,38/4,23 contactos por punto (principiante/intermedio/profesional), rallies de 2,9-4,9 s |
| 5 — Transiciones y recuperación | **hecha** | fase de recuperación de ~0,3 s tras el contacto; las repeticiones graban y reproducen el gesto de cada jugador | `transiciones_prueba` 9/9, `repeticiones_prueba` 29/29 |

**Rotación del saque** (no era una propuesta de esta auditoría, venía de
`REGLAS_ROTACION_SAQUE.md`): hecha. Secuencia A1, B1, A2, B2, A1, B1...; el
ganador del juego no conserva el saque y cada set lo empieza el que no sacó
primero. `saque_rotacion_prueba` 30/30 + E2E 13/13.

**Identidad visual y técnica de pádel (v0.4.0, 4 de noviembre de 2026)** — con
esta auditoría como mapa de defectos, y ya cerrados los cinco, se hizo una fase
específica de representación (detalle y medidas en
`docs/capturas/identidad_visual_20261104/EVIDENCIA.md` y
`docs/MODELOS_Y_RECURSOS.md`):

| elemento | antes (lo que denunciaba el §1) | ahora (medido en el juego real) |
|---|---|---|
| saque | lanzamiento por encima de la cabeza y golpe aéreo (tenis) | pelota en la mano a la cintura (0,95 m), cae, **bota a los 0,97 s** y la pala conecta **después del bote a 0,47 m**; salida de 17,5 m/s con el vuelo de siempre |
| pala | cara perforada envuelta en un cilindro (agujeros deformados) y empuñadura que nacía fuera de la mano | disco sólido + cara perforada en un **disco plano** (45 agujeros) y **empuñadura 7 cm dentro de la mano**; el punto de la IK coincide con la cara visible (0,000 m) |
| pelota | esfera amarilla lisa | fieltro con grano y **costuras curvas**; malla con el radio de la física (⌀6,4 cm), separación **0,000 m** |
| personaje | torso de cajas, un solo brazo con manga, manos y pies de caja | torso redondeado, mangas en los dos brazos, mano con pulgar, zapatillas con suela; detalle por jugador |

Coste medido (calidad media, sin sombras): 235 llamadas de dibujo y 8240
triángulos; a calidad baja los personajes tienen **menos** mallas que en v0.3.5.
Sin recursos externos ni licencias de terceros: todo se genera por código. Secuencia A1, B1, A2, B2, A1, B1...; el
ganador del juego no conserva el saque y cada set lo empieza el que no sacó
primero. `saque_rotacion_prueba` 30/30 + E2E 13/13.

**Suite completa:** 15 ficheros, 485 comprobaciones, 0 fallos
(`npm run pruebas`), E2E 13/13 (`npm run e2e:rotacion`).

**Lo que sigue siendo de tu cuenta:** la vista y la sensación. Sin ventana de
navegador visible en este entorno no hay capturas PNG nuevas; la evidencia es
numérica y está en `docs/capturas/fase3_saque_20261103/` y
`docs/capturas/fase4_contacto_20261104/`. Cuando lo pruebes, los puntos a
juzgar son: ritmo del rally (3-5 golpes por punto, 3-5 s), gesto del saque,
recuperación tras el golpe y si la potencia de cada tipo se lee en pantalla.
