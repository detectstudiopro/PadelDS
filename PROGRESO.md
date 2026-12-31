# PROGRESO — PadelDS (actualizado el 31 de diciembre de 2026)

**Producción: v6.4.7** en https://padelds.duckdns.org/ (push a `main` → VPS,
≤ 60 s; ver `docs/DESPLIEGUE.md`): correr sin patinar (zancada
Run medida 2,32 m/ciclo, fase con velocidad real, cadencia
2,6 ciclos/s, Strafe solo lento) sobre v6.4.6 contrarios a
contratemps en el
descanso (rivales invertidos plátano/botella, picos después de la
pareja propia, nunca a l'unísono) sobre v6.4.5 descanso aprobado por Albert
a vista de dron (caminar diferente sin deslizar, sobre el banco,
botella Ø5,9 cm mano fuera, plátano a la boca, cámara dron; port
de parámetros GEM-X, no retarget completo), sobre v6.4.4 manos
sin temblar, v6.4.3 anuncios de
marcador sin pausa, v6.4.2 texto de golpe solo en LED y la
base v6.4.0 de animaciones aprobadas (port de parámetros; ver
`CHANGELOG.md`).
Cambios por versión en `CHANGELOG.md`.

Estado resumido: 14 parejas reales fijas de Premier Padel, torneo relámpago
cada hora (08:00–23:00), ranking y niveles, sobres/misiones/monedas con pala
equipable y 150 monedas gratis/día (v6.2.0), tienda de bromas personalizadas
con botón «Pagar» + Bizum alternativo,
en línea con lobby y sala por Supabase Realtime (Trystero de refuerzo),
PadelDS TV doble pantalla una escena/dos cámaras + QR + mandos horizontales, calidad adaptativa 30 fps objetivo/20 mínimo, panel
Admin, català/castellano/English. **GRATIS 100 %.**

## Pendientes reales (sin maquillaje)

-7. **v6.4.6 contrarios a contratemps sin veredicto real.** Falta
   que Albert fuerce el descanso en iPhone: rivales invertidos
   (plátano/botella), picos después de su pareja sin unísono y
   primer plano de la botella rival. Verificado solo con
   diagnóstico headless (lift por jugador) y matemática de
   picos; los modelos no cargan en local.

-6. **v6.4.5 descanso sin veredicto real en producción.** La
   previa se aprobó a vista de dron; falta que Albert fuerce el
   descanso en iPhone: caminata diferente sin deslizar, culo
   sobre el banco, mano fuera de la botella, plátano a la boca,
   dron sin tapar botones y salto del descanso intacto.

-5. **v6.4.4 descanso sin veredicto real.** Manos quietas, plátano
   en el puño y a la boca, botella agarrada, pies en el suelo:
   falta que Albert fuerce el descanso en iPhone y lo confirme.

-4. **v6.4.3 anuncios sin pausa sin veredicto real.** Recorte
   audible de clips encadenados; falta que Albert lo oiga en
   iPhone: ventaja/punto/juego seguidos, sin sílabas cortadas.

-3. **v6.4.2 texto de golpe solo LED sin veredicto real.**
   Globo/chiquita/volea/derecha/revés/saque traducidos ca/es/en,
   guarda anti-clave-cruda y nombre del golpe solo en plafones LED
   (nada en pantalla, también invitado en línea). Falta que Albert
   lo vea en iPhone: LED legible y pantalla limpia jugando.

-2. **v6.4.0 animaciones en producción.** Port de
   parámetros del harness aprobado (muñeca siempre retardo->latigazo->
   acompañamiento, xiquita nueva, split-step 1,15 s, techo de cadencia
   Run/Strafe, muñeca de zurdos); NO retarget Cosindra ni IK de pie
   plantado. Regresión 568 ok con el mismo fallo preexistente de assets
   ausentes (Soldier/Michelle/Deportista) y prueba headless jugando
   (SERVEIX/COLPEJA visibles, contactos). Falta veredicto de Albert en
   iPhone real (desplegado como v6.4.0, v6.4.1 y v6.4.2).

-1. **v6.3.0 descanso rehecho sin veredicto real.** Vídeo de Albert
   en v6.2.5 (brazos que desaparecen, jugadores que se atraviesan,
   bebida/plátano flotando): ítems anclados al hueso de la mano
   (distancia 0,000 m medida), culo en el asiento, carriles de cruce
   separados (mín. 0,73 m), banco pro. Probado en Chromium iPhone
   con GLB reales de producción e inspeccionado; falta iPhone real.
   Base v6.2.5 LED/textos/estadísticas/plátano también sin veredicto.
   LED en ca/es/en (PUNT!/PUNTÀS! en catalán), textos contenidos,
   columnas de estadísticas fijas y plátano liso de tamaño real sin
   granos de mazorca; falta iPhone real de Albert. Base v6.2.4:
   SALTAR visible, sin negro, plafón superior reactivo, plátano con
   mordida. Base v6.2.3: Botones no
   tapados, pelota 8 cm, giro/espera/salida de cristal con feedback,
   salto fácil de repetición/descanso, descansos con plátanos detallados
   y LED que celebran víbora/smash/puntazos están en producción tras
   pruebas automáticas/Chromium; falta que Albert lo confirme en su
   iPhone (y Mac/FireTV para LED/TV). Jugadores hiperrealistas aparcados
   por decisión suya: primero jugar.


0. **v6.2.0 sobres/pagos: webhook de acreditación pendiente** (las monedas
   compradas no se acreditan solas hasta que exista; el cliente no lo finge),
   subida binaria de las 20 fotos de `assets/sobres/` por git/VPS, y
   **veredicto de Albert en su iPhone** (flip/pantalla/compra) pendiente.
   Detalle en `CHANGELOG.md` v6.2.0.

1. **PadelDS TV v6.2.2 doble pantalla sin veredicto en FireTV real.**
   Una escena/dos viewports, resolución adaptativa y watchdog 20 fps;
   falta probar estabilidad/fps en la FireTV de Albert. No se afirma
   que esté arreglado hasta ese veredicto.
2. **«Entradas recientes» del Admin inactivas.** El código está subido, pero la
   Edge Function `admin-api` de Supabase **no se ha redesplegado**, así que la
   función sigue inactiva hasta ese redespliegue.
3. **Jugadores: realismo sin aprobar.** Los jugadores actuales generados con
   Ara se leen como «ninots» (muñecos), no como jugadores reales. La prueba
   con Mesh2Motion (escena separada, producción intacta) mejora el movimiento,
   pero la mano se ve rara y el antebrazo corto/fino frente a una mano grande:
   **sin aprobación para integrarla**.
4. **Parejas con el mismo color de equipación, por norma.** Es la regla
   aplicada hoy (los dos de la pareja visten igual); queda registrada como
   decisión vigente, no como fallo pendiente de arreglo salvo decisión
   contraria.
5. **Ambiente y Android sin veredicto real (v6.0.1).** El ambiente por
   WebAudio y los arreglos de maquetación Android están publicados, pero falta
   la comprobación en iPhone y en un Android real.
6. **En línea v6.1.6 sin veredicto real.** Lobby (v6.1.5) y sala (v6.1.6) por
   Supabase Realtime están publicados; falta la partida real Albert + Dídac en
   dispositivos reales para darlo por verificado.

---

## Histórico (noviembre de 2026, se conserva tal cual)

**v0.6.2 (7 de noviembre de 2026) — jugadores humanos y pelota en la mano:**
el masculino (Xbot) recibe la **cara trasplantada** del avatar de ReadyPlayerMe
(ojos, nariz, boca y bigote reales) sobre su cuerpo atlético; se oculta la malla
de articulaciones que le daba aspecto de robot y se le añaden pelo y cuello. La
ropa se pinta por **hueso** (polo largo, short a la rodilla) y en la mujer se
**tiñe la textura** de la ropa (antes salía con su armadura oscura). La pelota del
saque se ve **en la mano** del sacador, con la pose reglamentaria. Halo de dos
anillos para ver quién manda. 619 comprobaciones en 19 ficheros, 0 fallos.
Detalle en `CHANGELOG.md`.

**v0.4.1 (6 de noviembre de 2026) — jugabilidad, animaciones y gráficos:**
el **sacador ahora saca desde detrás de la línea** (x = −10,2 m; antes lo hacía
desde x = −6 m, dentro del campo), el saque bota dentro del cuadro, el rally es
medible (8-10 contactos por punto, 5-10 s, pelota a 9-11 m/s),
doble bote que ya puntúa a quien golpea, cámara predictiva, pelvis y cabeza
animadas, antialias y sombras en calidad media y equipamiento con brillo.
541 comprobaciones en 17 ficheros + E2E 13/13. Detalle en `CHANGELOG.md`.

## Cómo medir la jugabilidad (instrumentos)
```bash
node test/banco_jugabilidad.mjs intermedio 20   # contactos, duración, velocidad...
node test/partido_completo.mjs intermedio 40    # ¿el partido avanza? ¿se cuelga?
node test/camara_encuadre.mjs                   # % de frames con la pelota fuera
```

**v0.4.0 (4 de noviembre de 2026) — identidad visual y técnica de pádel:**
saque reglamentario (bote antes del contacto, por debajo de la cintura), pala de
pádel sólida y perforada con la empuñadura dentro de la mano, pelota con fieltro
y costuras, y personajes con cuerpo deportivo. 17 ficheros de prueba,
**537 comprobaciones, 0 fallos** + E2E 13/13. Detalle en `CHANGELOG.md` y
`docs/MODELOS_Y_RECURSOS.md`.

## Hecho y verificado

| Bloque | Estado | Prueba |
|---|---|---|
| Rotación reglamentaria del saque | hecho | `saque_rotacion_prueba` 30/30 + `e2e:rotacion` 13/13 |
| Fase 1 — desplazamientos (locomoción, dt real, frenada, bob) | hecho | `personaje_prueba` 68/68 |
| Fase 2 — pala (muñeca, cara orientada, acompañamiento) | hecho | `personaje_prueba` 68/68 |
| Fase 3 — saque animado (una timeline, pelota en la mano) | hecho | `saque_gesto_prueba` 24/24 |
| **Fase 4 — contacto real de la pala** | hecho | `contacto_real_prueba` 18/18 |
| Fase 5 — transiciones, recuperación, repeticiones con golpes | hecho | `transiciones_prueba` 9/9 + `repeticiones_prueba` 29/29 |
| Identidad visual: saque de pádel, pala, pelota, personajes | hecho | `saque_padel_prueba` 11/11 + `personaje_prueba` 84/84 + `escena_prueba` 29/29 + `rendimiento_visual_prueba` 7/7 |
| v0.4.1: ritmo, rally, cámara predictiva, pelvis/cabeza, gráficos | hecho | `banco_jugabilidad` + `partido_completo` + `camara_encuadre` (bancos) y toda la suite en verde |

**v0.4.2 (6 de noviembre de 2026) — que caminen como personas:** cinemática
inversa de piernas con ciclo de paso (el pie de apoyo ya no patina: se mueve el
13 % de lo que avanza el cuerpo, antes el 98 %), proporciones humanas reales,
tobillo a 8 cm del suelo, pie nivelado, y el sacador un metro más adelante
(±9,4 m). 18 ficheros, **554 comprobaciones, 0 fallos**.

**v0.5.0 (6 de noviembre de 2026) — personajes humanos 3D:** malla con piel
y animaciones profesionales (Mixamo, ver RECURSOS_ASSETS.md). La cadencia del
clip se ata a la velocidad real (el pie de apoyo no patina), los clips del
hombre se adaptan al esqueleto de la mujer, hay clamp de planta para que ningún
pie traspase el suelo y el cuerpo se estira/agacha para alcanzar la pelota. El
sistema procedural sigue intacto y se usa como reserva. 19 ficheros, **601
comprobaciones, 0 fallos**. Verificado en el juego: saque, 3 golpes y punto.

**v0.4.3 (6 de noviembre de 2026) — el paso alternado:** corregido el defecto
"las dos piernas a la vez" (estados desincronizados, clamp que modificaba el
punto de apoyo y zancada del ciclo distinta del avance del cuerpo). Medido:
0 frames con las dos piernas apoyadas, 100 % con una, y el pie de apoyo ya no
patina (0 % del avance del cuerpo). 18 ficheros, **557 comprobaciones, 0 fallos**.

**v0.6.0 (7 de noviembre de 2026) — deportistas de verdad:** el masculino pasa
a ser un avatar de ReadyPlayerMe con ropa deportiva y cara (la ropa lleva el
color del equipo), el retarget de animaciones se ha rehecho y comprobado (era
identidad consigo mismo, las unidades y los nombres), hay zoom de cámara con
rueda/pinza/teclas/botones y límites, el brazo recorre un arco de golpe con
impacto a 1,2 cm de la pelota, y el pie de apoyo ya no se arrastra (bloqueo de
planta). 19 ficheros, **614 comprobaciones, 0 fallos**.

**v0.6.1 (7 de noviembre de 2026) — deportistas, no maniquíes:** los dos
masculinos pasan a Xbot de Mixamo (49.112 triángulos, esqueleto Mixamo puro, sin
retarget) vestidos con el color del equipo por vértices; las femeninas siguen con
Michelle (28.106). Metalness corregido (la ropa salía cromada), IBL con
RoomEnvironment, mapeo de tonos ACES, bloqueo de planta movido al final del frame
(y ahora el pie se desliza 16 cm en vez de 52), pala proporcionada y el partido
ya arranca siempre con los modelos. 19 ficheros, **614 comprobaciones, 0 fallos**.

**Suite completa:** 19 ficheros, **614 comprobaciones, 0 fallos**.
`npm run pruebas` · `npm run e2e:rotacion` (13/13, tarda ~6 min porque los
rallies duran 5-10 s).

## El cambio que más se nota (Fase 4)

El contacto entre la pala y la pelota **no existía**: medido en el juego real,
0 contactos de pala en 68 puntos. Los jugadores swingaban y la pelota seguía su
rebote en suelo, cristal y red; aun así cada swing contaba como "golpe".

Ahora el barrido conecta de verdad:

| nivel | contactos/punto | duración del punto |
|---|---|---|
| principiante | 2,93 | 2,87 s |
| intermedio | 4,38 | 4,91 s |
| profesional | 4,23 | 4,28 s |

(Medido en Node con semilla fija y el mismo "humano competente" de siempre, para
que las cifras sean comparables antes/después.)

## Cómo comprobarlo

```bash
cd ~/PadelDS
npm run pruebas        # todo, sin navegador
npm run e2e:rotacion   # navegador real, rotación de saque
node servidor.cjs      # jugar: WASD moverse, Espacio sacar, ratón cámara
```

## Pendiente (necesita tu validación, no se puede medir aquí)

1. **Vista y sensación** en tu MacBook: el rally largo (3-5 golpes), el gesto del
   saque, la recuperación tras el golpe. El entorno de desarrollo no tiene
   ventana de navegador visible, así que **no hay capturas PNG**: la evidencia es
   numérica, medida dentro del juego real.
2. **Potencia de los golpes**: los multiplicadores por tipo (plano 1,00, remate
   1,35, dejada 0,42, globo 0,72...) ya se aplican; falta ver si se leen bien en
   pantalla.
3. **Ritmo**: con rallies de 3-5 golpes el punto dura 3-5 s; ¿lo quieres así de
   largo o más corto?
4. **Repetición**: ahora se ven los golpes; comprobar que en cámara lenta se
   entiende la jugada.
5. **Identidad visual (v0.4.0)**: saque reglamentario de pádel (la pelota bota y
   se golpea después, por debajo de la cintura), la pala con agujeros y
   empuñadura dentro de la mano, la pelota con fieltro y costuras, y los cuerpos
   nuevos. **No hay capturas PNG en este entorno**: falta que los veas tú.
6. **Ritmo del rally**: con rallies de 3-5 golpes el punto dura 3-5 s; ¿lo
   quieres así de largo o más corto?

## Lo que NO se ha tocado

- SkateDS, MusicDetectStudio, LibraryDS, MIDI y REA: ninguno.
- Despliegues, puertos, DNS ni configuración externa: ninguno.
- Dependencias: sigue solo `three` (la que ya estaba).

## Estructura de los ficheros de prueba

```
test/saque_rotacion_prueba.js    rotación del saque (reglamento)
test/saque_gesto_prueba.js       Fase 3: secuencia del saque
test/contacto_real_prueba.js     Fase 4: contacto de la pala
test/transiciones_prueba.js      Fase 5: recuperación y repeticiones
test/motor_prueba.js             motor completo, rally, ritmo
test/personaje_prueba.js         personaje, locomoción, poses, IK
test/camaras_prueba.js           cámaras (datos reales del partido)
test/reglas_prueba.js  test/fisica_prueba.js  test/controles_prueba.js
test/persistencia_prueba.js  test/repeticiones_prueba.js
test/calidad_prueba.js  test/escena_prueba.js  test/torneos_prueba.js
test/e2e_rotacion.mjs            E2E en navegador (npm run e2e:rotacion)
```
