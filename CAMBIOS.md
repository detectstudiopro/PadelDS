# PadelDS — Registro de cambios

## v6.4.7 — 31 de diciembre de 2026 — Correr sin patinar

Albert: «Els jugadors patinen no corren». Zancada del clip Run
medida por FK en los GLB Ara: el pie de apoyo solo se planta
con ~2,32 m de cuerpo por ciclo; la fórmula vieja (1,35→3,05 m
según velocidad, techo 1,9 ciclos/s, fase con velocidad
suavizada) solo plantaba cerca de 2,9 m/s y patinaba ~3 m/s en
sprint. Ahora zancada medida constante, fase con la velocidad
real, cadencia hasta 2,6 ciclos/s (plantado hasta ~6 m/s),
Strafe solo a baja velocidad, lite/TV bloqueado a distancia y
zancadas del descanso más suaves. Prueba nueva
`test/correr_sense_patinar_prueba.js` (17); regresión en verde
salvo fallo preexistente de assets en local. Detalle en
`CHANGELOG.md` v6.4.7. **Producción v6.4.7**; pendiente ojo de
Albert en iPhone jugando.

## v6.4.6 — 30 de diciembre de 2026 — Contrarios a contratemps

Albert: «I la parella de l'equip contrari? … A contratemps q no
es vegi a l'unisono». Rivales invertidos (plàtan/ampolla frente
a ampolla/plàtan de la pareja de Albert), ciclo anclado al
tiempo del descanso con offsets 0,45/0,35/0,93/0,80 y puerta
para que los contrarios aguanten en reposo hasta después de los
propios: picos ~3,6/4,1 s propios y ~6,3/7,0 s rivales, nunca a
l'unísono. Primer plano final a la ampolla rival (jugador 3).
Prueba nueva `test/descans_contratemps_prueba.js`; regresión en
verde salvo fallo preexistente de assets en local. Detalle en
`CHANGELOG.md` v6.4.6. **Producción v6.4.6**; pendiente veredicto
de Albert en iPhone forzando el descanso.

## v6.4.5 — 30 de diciembre de 2026 — Descanso aprobado (GEM-X/dron)

Albert: «No és perfecte però ho donem x bo xq de lluny a vista de
dron no es veu gaire». Port de parámetros de la previa aprobada:
caminar diferente por jugador (zancada/ritmo/fase/sentarse) con
fase bloqueada a distancia, culo sobre el banco (caída 0,46),
botella Ø~5,9 cm 4 cm detrás del puño con curl 75 % (mano fuera,
pinza), plátano intacto a la boca, cámara dron que baja, empuja
y se eleva. NO retarget GEM-X completo en el juego. Prueba nueva
`test/descans_gemx_prueba.js`; regresión en verde salvo fallo
preexistente de assets en local. Detalle en `CHANGELOG.md`
v6.4.5. **Producción v6.4.5**; pendiente veredicto de Albert en
iPhone forzando el descanso.

## v6.4.4 — 30 de diciembre de 2026 — Descanso: manos sin temblar

Albert: «Les mans tremolen com si tinguéssin parkinson i el
platan... tot un desastre». Causa: los dedos no estaban en la
restauración `_basePose` y su curl sentado se acumulaba cada
fotograma. Dedos restaurados, vida/Idle amortiguados sentado,
primer plano anclado al asiento, curl graduado por articulación
en ambas manos, plátano ~25 cm con la curva a pista agarrado por
la piel, mano a la boca de frente y pies en el suelo. Prueba
nueva `test/descans_mans_prueba.js`; regresión en verde salvo el
fallo preexistente de assets en local. Detalle en `CHANGELOG.md`
v6.4.4. **Producción v6.4.4**; pendiente veredicto de Albert en
iPhone forzando el descanso.

## v6.4.3 — 30 de diciembre de 2026 — Anuncios de marcador sin pausa

Albert: «Ventatja per a» y pausa larga antes de los nombres. Los
clips encadenados del marcador llevaban silencio empaquetado;
`voiceClipTrim()` recorta cada trozo a su tramo audible (umbral
relativo, márgenes cortos, caché) y el hueco entre clips baja a
20 ms. Todos los anuncios (ventaja/punto/juego/set/partido),
ca/es/en. Prueba nueva `test/veus_pausa_prueba.js`; regresión en
verde salvo el fallo preexistente de assets en local. Detalle en
`CHANGELOG.md` v6.4.3. **Producción v6.4.3**; pendiente veredicto
de Albert en iPhone.

## v6.4.2 — 30 de diciembre de 2026 — Texto de golpe solo en el LED

Albert: el texto del golpe que aparezca en el LED y basta, nada en
pantalla. Fuera el banner/pastilla de golpe v6.4.1 (y la etiqueta
«Sortida de vidre!»); nombre traducido ca/es/en solo en plafones
LED, también para el invitado en línea (evento de red `led`).
Guarda anti-clave-cruda intacta; banner de punto grande como antes.
Detalle en `CHANGELOG.md` v6.4.2. **Producción v6.4.2**; pendiente
veredicto de Albert en iPhone.

## v6.4.1 — 30 de diciembre de 2026 — Texto de golpe traducido y pequeño

Albert: `SHOT_LOB` sin idioma y texto de golpe tan grande que tapaba
el juego. Faltaba `shot_lob` en ca/es/en; añadidos globo/lob,
xiquita/chiquita, volea/volley, dreta/derecha/forehand,
revés/backhand y servei/saque/serve en los tres idiomas, guarda
anti-clave-cruda (sin traducción no hay texto) y banner de golpe en
pastilla pequeña arriba (900 ms, no tapa pista ni botones; el de
punto sigue grande). Detalle y pruebas en `CHANGELOG.md` v6.4.1.
**Producción v6.4.1**; pendiente veredicto de Albert en iPhone.

## v6.4.0 — 30 de diciembre de 2026 — Animaciones aprobadas

Port de parámetros del harness `padelds-animacions-joc/joc.html` a
`SWING_POSES`/`posePlayer`: muñeca siempre (retardo -> latigazo en el
impacto -> acompañamiento, un solo golpe por swing), xiquita nueva
conectada al contacto corto/bajo, split-step de 1,15 s con aterrizaje
de rodillas dobladas, techo de cadencia Run/Strafe (1,9/2,1 ciclos/s)
y muñeca de zurdos corregida. **No es retarget Cosindra** (clips fuera
de producción; riesgo no asumido) ni IK de pie plantado. Detalle y
pruebas en `CHANGELOG.md` v6.4.0. **Producción v6.4.0**;
pendiente veredicto de Albert en iPhone antes de desplegar.

## v6.1.6 — 26 de diciembre de 2026 — Sala en línea por Supabase

- La **sala** de la partida en línea pasa a Supabase Realtime (en la v6.1.5 ya
  había pasado el lobby). Trystero queda como refuerzo.
- **Pendiente de veredicto real:** partida en línea probada por Albert y Dídac
  en dispositivos reales. Hasta entonces no se da por verificada.

## v6.1.5 — 26 de diciembre de 2026 — Lobby en línea por Supabase

- El **lobby** en línea (ver quién espera e invitar) pasa a Supabase Realtime,
  con Trystero como refuerzo.

## v6.1.4 — 25 de diciembre de 2026 — PadelDS TV: vista única de retransmisión

- PadelDS TV abandona la pantalla partida y pasa a **una sola vista de
  retransmisión** en la tele, con código QR para unirse como jugador 1 o 2 y
  el teléfono en horizontal como mando.
- **Pendiente de veredicto real** en la FireTV de Albert (sin probar en el
  momento de publicar esta documentación; no se afirma que esté arreglado).

## v6.1.0–v6.1.3 — diciembre de 2026 — PadelDS TV: iteraciones de pantalla partida

- Primeras versiones de PadelDS TV con pantalla partida (una vista por
  jugador en la tele), QR para unirse y mandos con el teléfono en horizontal.
- **Fallaron en la FireTV real**: rendimiento de ~1 fps y salidas a la pantalla
  de inicio. Una variante ultraligera se descartó porque sacrificaba los
  jugadores reales y los comentaristas, que son el gancho del juego.
- De ahí el cambio de rumbo de la v6.1.4 a la vista única de retransmisión.

## v6.0.1 — diciembre de 2026 — Ambiente iOS/Android

- Ambiente sonoro generado con WebAudio (ganancia controlada) para que no tape
  a los comentaristas, y arreglos de maquetación en Android.
- **Pendiente de veredicto real** en iPhone (ambiente) y en un Android real;
  no se da por confirmado en dispositivos.

## v6.0.0 — diciembre de 2026 — Logo A, torneos, ranking, niveles y tienda de bromas

- **Logo A** de PadelDS aplicado en todo el juego (los vídeos ya publicados se
  quedan como están).
- **Torneo relámpago cada hora** (08:00–23:00, hora peninsular), con repetición
  compartible.
- **Ranking** y **niveles**: jugar es gratis; los niveles piden nick y correo.
  El progreso se sincroniza entre dispositivos con nick + correo.
- **Entrenador** con minijuegos.
- **Tienda de bromas personalizadas** («🎁 Les teves bromas» / «🎁 Tus
  bromas»), visible solo para los nicks incluidos, con vista previa antes de
  activar.
- Selector de comentaristas y juego en català, castellano y English.
- **14 parejas reales fijas de Premier Padel** (28 jugadores, cuadros masculino
  y femenino): nunca parejas inventadas y cada jugador en el lado que juega
  de verdad. Eliges una pareja entera; el rival es otra pareja real.

> Nota de documentación (26 de diciembre de 2026): entre la v0.6.x de noviembre
> y la v6.0.0 hubo versiones intermedias que no quedaron detalladas en este
> fichero. El histórico de abajo se conserva tal cual; no se reconstruye a
> posteriori lo que no se registró en su momento.


## v0.4.1 — 6 de noviembre de 2026 — Jugabilidad, animaciones y gráficos

Copia previa verificada (`copias/pre_v041_jugabilidad_20261105_1846`, 65
ficheros). **541 comprobaciones en 17 ficheros, 0 fallos** + E2E 13/13.
Detalle completo en `CHANGELOG.md`.

**Lo primero fue medir, no tocar.** Bancos nuevos
(`test/banco_jugabilidad.mjs`, `test/partido_completo.mjs`,
`test/camara_encuadre.mjs`) y con ellos salieron defectos que no se veían en las
pruebas automáticas:

1. **El sacador NO sacaba desde detrás** (señalado por ti): ejecutaba el saque
   desde x = −6 m, a 4 m dentro de su campo, porque el jugador controlado nunca
   se colocaba en su sitio y porque `Jugador.limitar()` ni le dejaba pasar de
   −9,9 m. Corregido: límite ±10,2 m (detrás de la línea, delante del cristal),
   `posicionSaque` ±10,2 m, y `Motor._colocarSacador()` coloca a quien saca una
   vez al empezar el punto. Medido: sacador en x = −10,20, contacto a 0,47 m,
   pelota saliendo desde x = −9,92, y el tiempo de reacción del receptor sube a
   0,95 s. La pareja del sacador espera en la línea de saque.
2. **El saque botaba fuera de la pista**: 17,5 m/s "a ojo" -> bote en x = 10,47 m
   (el fondo está en 10). Ahora la velocidad se calcula para botar en el cuadro
   de recepción: ~11 m/s, bote en x = 4,42 m, 0,93 s de vuelo.
2. **El doble bote puntuaba al revés**: si A golpeaba y B no devolvía, el punto
   era de B. Corregido y verificado con prueba dirigida.
3. **Los tiros salían por el fondo** (13 de cada 20 puntos): la potencia no
   tenía en cuenta la distancia. Ahora hay tope de velocidad, dirección al campo
   contrario y colocación cruzada.
4. **Los swings no encontraban la pelota**: se iniciaban cuando ya estaba al
   alcance y el contacto ocurría 0,05 s después. Con anticipación
   (`distanciaA(pelota, ANTICIPACION)`) y ventana en el 18 % del gesto, el
   contacto es fiable: 8-10 contactos por punto (eran 2,4).
5. **Varios jugadores tocaban la pelota en el mismo frame** (56 contactos por
   punto con viajes de 1,3 m): ahora contacta solo la pala más cercana.
6. **Los rallies no acababan** (más de 30 s): desgaste del rally, baja la fuerza
   y la precisión. Mediana 5,1 s, máximo 19,5 s.

**Animaciones:** pelvis con separación cadera-hombro en golpes, oscilación en la
carrera y giro en el saque; la cabeza mira a la pelota; el swing completa su
barrido tras el contacto.

**Gráficos:** antialias y sombras (mapa de 512) también en calidad media, luz de
contraluz y equipamiento (pala, zapatillas, empuñadura) con brillo especular.
Medido en el juego real: 235 llamadas de dibujo, 8240 triángulos, 4 luces.

**Pendiente de validación visual** (no hay ventana de navegador visible en este
entorno): ritmo del rally, encuadre con la cámara predictiva, y el aspecto con
las sombras y el brillo nuevos.

## v0.4.0 — 4 de noviembre de 2026 — Identidad visual y técnica de pádel

Copia de seguridad previa verificada (`copias/pre_identidad_visual_20261104`,
62 ficheros), **537 comprobaciones en 17 ficheros de prueba, 0 fallos** y E2E
13/13. Detalle completo en `CHANGELOG.md`; geometrías, materiales y decisiones
en `docs/MODELOS_Y_RECURSOS.md`; medidas del juego real en
`docs/capturas/identidad_visual_20261104/EVIDENCIA.md`.

**Saque reglamentario (el cambio principal)** — medido en v0.3.5: la pelota se
lanzaba de 1,15 m a 2,05 m y se golpeaba en el aire (gesto de tenis). Ahora se
sujeta a la altura de la cintura (0,95 m), se suelta, baja con la física real y
bota en el suelo; la pala conecta DESPUÉS del bote, a 0,47 m (por debajo de la
cintura), con el cuerpo agachado. El contacto se detecta observando la pelota
(ha botado y sube), y la salida conserva los 17,5 m/s y el vuelo de 0,9418 s.
Medido en el juego real: altura máxima antes del golpe 0,95 m, bote a los 0,97 s,
contacto a los 1,20 s.

**Pala** — empuñadura que entra 7 cm dentro de la mano; cabeza sólida de 25,6 cm
con el marco incluido y cara perforada sobre un disco plano (45 agujeros dentro
del círculo, sin solaparse; con el cilindro antiguo se enrollaban por el canto);
canto pintado, grapa y cinta; cuatro colores de cara. El punto de la IK es el
centro de la cara visible (separación 0,000 m medida en el juego).

**Pelota** — textura con grano de fieltro y costuras curvas; malla construida con
el radio de la física (⌀6,4 cm), separación 0,000 m medida en el juego; la crea
`Escena.crearPelota()`.

**Personajes** — torso redondeado con espalda y banda de camiseta, manga en los
dos brazos, codo y mano con pulgar, zapatillas con suela/puntera/talón y calcetín.
Detalle graduado por calidad: a calidad baja son 30 mallas por jugador (eran 35).

**Rendimiento medido** — 235 llamadas de dibujo y 8240 triángulos en el juego
real a calidad media sin sombras; a calidad baja, menos mallas que v0.3.5.
`test/rendimiento_visual_prueba.js` fija el presupuesto.

**Pendiente de validación visual** — este entorno no tiene ventana de navegador
visible, así que no hay capturas PNG nuevas: lo comprobado es geometría, medidas
del juego real y pruebas automáticas.

## v0.3.5 — 4 de noviembre de 2026 — Animaciones deportivas completas y contacto real

Las cinco propuestas de `AUDITORIA_ANIMACIONES_v034.md` y la rotación
reglamentaria del saque, con copia de seguridad verificada (SHA256) y **485
comprobaciones en 15 ficheros de prueba, 0 fallos**, más el E2E de rotación
13/13 en navegador. Detalle en `CHANGELOG.md`; estado y pendientes en
`PROGRESO.md`.

**Rotación del saque** — el saque alterna de pareja en cada juego siguiendo el
orden del set (A1, B1, A2, B2, A1, B1...), quien gana el juego no lo conserva y
cada set lo empieza el que no sacó primero. Solo saca a quien le toca.
`test/saque_rotacion_prueba.js` + `test/e2e_rotacion.mjs`.

**Fase 4 — el contacto real (el cambio grande)** — medido en el juego real, la
pala **no tocaba la pelota nunca**: 0 contactos en 68 puntos, porque la rama de
contacto del Motor era inalcanzable (`alAlcance` excluye a quien está golpeando)
y la devolvía una caja estática a 0,55 m; y porque `golpear()` cancelaba el
gesto en cuanto llevaba un frame (swing 0,28 → 0,26 → 0 → 0,28), así que nunca
se pasaba del 6 % del barrido. Ahora el barrido conecta: ventana de contacto
(`enContacto`), velocidad aplicada por `aplicarGolpeSiPosible` con la potencia y
el tipo decididos, evento registrado **cuando la pelota sale**, y la caja solo
actúa sin gesto. Ritlo medido (Node, semilla fija): 2,93 contactos/punto contra
principiante, 4,38 contra intermedio, 4,23 contra profesional; rallies de
2,9-4,9 s con globos, bandejas, víboras y remates. El gesto visual acompaña: la
IK se centra en el contacto y el lanzamiento se recalcula cada frame contra la
pelota viva.

**Fase 1 (desplazamientos) y Fase 2 (pala)** — cerrado el último defecto de la
Fase 1: `_pintar3D` recibe el dt real del frame (se calculaba `dta` y se pasaba
1/60 fijo, así que a cualquier fps distinto de 60 la animación medía otra
velocidad). Muñeca real, cara de la pala orientada al tiro, bob de pelvis,
frenada, abducción de cadera.

**Fase 3 (saque)** — una sola timeline para botón/Espacio e IA: la pelota espera
en la mano (1,15 m), sube a 2,05 m en el lanzamiento y sale en el contacto con la
física de siempre (17,5 m/s horizontal, vy recalculada para conservar el vuelo
de 0,9418 s). Evidencia de 36 muestras tomadas dentro del juego real.

**Fase 5 (transiciones)** — recuperación reconocible de ~0,3 s tras el contacto
y repeticiones que graban y reproducen el gesto de cada jugador (antes se veían
jugadores andando con `swing: 0`).

**Regresiones corregidas por el camino** — durante el gesto de saque,
`_colocarSaque` seguía reordenando a los jugadores cada frame y la pareja del
sacador recorría media pista durante el lanzamiento (el rally empezaba con los
jugadores en otro sitio: 2,38 → 1,88 golpes/punto); con el gesto en marcha nadie
camina. Umbral de "movimiento continuo" de las cámaras ajustado a 0,45 m con la
justificación de la ley de suavizado.

**Pendiente de tu validación visual** — el entorno no tiene ventana de navegador
visible, así que no hay capturas PNG nuevas: la evidencia es numérica
(`docs/capturas/fase3_saque_20261103/`, `docs/capturas/fase4_contacto_20261104/`).


## v0.3.4 — Fase 4 (parcial): los botones, la red, las palas y las articulaciones

Cierre de jugabilidad a partir de la prueba real del usuario. **Nada se dio por
bueno sin medirlo**: copias previas en `copias/pre_fase4fix_*.bak-*` (7
ficheros, verificados con md5), suite completa en verde (404 comprobaciones) y
prueba E2E real en navegador **18/18**. Detalle completo con evidencia en
`CAMBIOS_FASE4_FIX.md`.

**Los botones del menú no abrían el juego (causa raíz)**

- Causa: `src/jugadores/Personaje.js` quedó con el `}` del `if (conPala)` y el
  `};` de `_crearBrazo` perdidos al rehacer la pala: todo el fichero caía
  dentro de una función sin cerrar y el `export` final daba
  `SyntaxError: Unexpected token 'export'` (visto en la consola del navegador).
  Como `main.js` importa `Personaje`, **no se cargaba el módulo principal y los
  `onclick` de los botones nunca se cableaban** (`window.MDS` no existía).
- Corregido: bloque reconstruido; `node --check` limpio en todos los ficheros.

**Red orientada al revés** (`Escena.js`): `PlaneGeometry` pone el ancho en el
eje X (el largo de la pista), así que la red cruzaba la pista a lo largo.
Añadido `red.rotation.y = Math.PI / 2`: ahora cruza de lado a lado.

**Las palas no eran palas** (`Personaje.js`): cabeza ahora **disco redondo de
25 cm y 4,2 cm de grosor en vertical** (medido en navegador: 0,253 × 0,042 ×
0,256 m), mango de 20 cm con tope, canto oscuro alrededor y **textura cuadrada
128×128 con agujeros grandes** (la alargada los deformaba). El punto de impacto
de la cinemática inversa se movió al centro de la cabeza nueva.

**Los jugadores no movían brazos ni pies** (dos causas reales):

- El bucle podía **congelarse en silencio**: `_bucle` ahora envuelve el paso en
  `try/catch`, reprograma siempre y avisa en pantalla si algo falla.
- Durante la **repetición** solo se trasladaba el grupo y nunca se llamaba a
  `personaje.actualizar()`: los jugadores salían congelados. Ahora se animan
  con las posiciones grabadas (velocidad medida del propio movimiento grabado).
  Medido: en la repetición rodilla, codo y pie oscilan en los 4 jugadores.

**Rodillas dobladas al revés**: 24 valores de `rodilla` de las poses estaban
con signo negativo (hiperextensión) y el ciclo de paso restaba más. Invertidos
a positivo, **clamp fisiológico** (la rodilla nunca baja de 0,05 rad; el codo
no hiperextiende) y el ciclo escala con la amplitud real (en reposo se mantiene
la flexión deportiva, antes quedaba rígida). Medido en navegador con 400 frames
de andar/lateral/frenar/reposo: rodilla siempre entre 0,05 y 0,34.

**Verificación en navegador real (no solo pruebas de Node)**

- Chrome + WebGL2 (E2E de flujo con eventos reales): **18/18** — carga sin
  errores, pulsación real de «Partido rápido» → menú oculto y juego visible,
  canvas 1190×691 con render real (160 draw calls, 6k triángulos), jugadores
  colocados, **saque con Espacio**, jugador que responde al teclado,
  articulaciones moviéndose (40-42 de 45 frames con pose distinta), **punto
  completo contra la IA** (termina de forma natural, la IA golpea), **marcador
  15-0**, siguiente saque y segundo punto servido, 0 errores de consola.
- Safari (AppleScript sobre la app real): app montada, clic en «Partido
  rápido» → menú oculto y juego visible, canvas WebGL2 con 100 % de píxeles
  dibujados, jugadores colocados, **botón SACAR → estado `juego` y pelota viva**
  (x=7,54), articulaciones animándose (velocidad medida 2,16 m/s, rodilla
  0,29→0,34→0,07, pie 0,12→0,28), 0 errores del bucle.

**Limitación honesta del entorno de pruebas:** el Chrome headless sin GPU
limita `requestAnimationFrame` (2-8 fps medidos), así que el E2E tarda minutos;
es un artefacto del entorno (render medido: 3,8 ms), no del juego. La tecla
Espacio no pudo enviarse a Safari desde la automatización del sistema (limitación
del método), pero el flanco de Espacio está demostrado en Chrome y el botón
SACAR en Safari.

## v0.3.1 — Fase 3.1: corrección de los defectos vistos en la prueba real

La prueba manual en Safari de v0.3.0 mostró cuatro defectos. Todos estaban
medidos antes de tocar nada (copias en `copias/pre_fase31_*.bak-*`).

**Dos palas por jugador (`src/jugadores/Personaje.js`)**

- Causa: `_crearBrazo` montaba la pala en **los dos** brazos, así que cada
  personaje salía con una pala por mano. Medido antes de corregir: 2 palas, 2
  caras y 2 mangos por jugador.
- Solución: `_crearBrazo(lado, signo, mat, conPala)` solo la pone en la mano
  derecha. Medido después: 1 pala por jugador, 4 en total para los 4.
- `test/personaje_prueba.js` lo comprueba ahora (14 comprobaciones nuevas):
  una sola pala, mano izquierda vacía, la pala cuelga de la mano a 0,525 m y
  se mueve cuando gira el hombro.

**La banda verde que tapaba la pista (`src/motor/Escena.js`, `src/camaras/Camaras.js`)**

- Causa medida, no supuesta: el marco del cristal de fondo (una barra verde de
  20,4 m x 12 cm) estaba a **1,3 m de la cámara general y a la altura de sus
  ojos**, así que ocupaba ~10 % del alto de la imagen y coincidía en la
  pantalla con la banda de la red (ambas caían en y=0,25 de la imagen).
- Solución: marcos de 4,5 cm y en gris oscuro (como los postes), y las cámaras
  de retransmisión alejadas a x = ∓16, y = 6 (3,9 m del cristal en vez de
  1,3 m). El marco pasó de ~10 % a ~1,5 % de la imagen.
- La red se llevó a la altura reglamentaria: 0,92 m (antes 0,86 m).

**Pelota casi invisible (`js/main.js`)**

- La física no se toca: el radio sigue siendo 0,032 m, el real.
- `emissive` en el material para que la pelota no se pierda en las sombras.
- Halo discreto (disco de 0,19 m con degradado radial en canvas) que sigue a
  la pelota y mira a la cámara. Se apaga con la calidad baja.
- La estela opcional ya existía y sigue siendo configurable.

**Control de cámara con ratón y trackpad (`src/camaras/Camaras.js`, `js/main.js`)**

- `Camaras.raton(dx, dy)` gira la mirada horizontal y vertical (tope de 0,6 rad
  ≈ 34°) **sin mover la posición** de la cámara, así que no puede acabar dentro
  de un cristal, del suelo o de la red.
- Bug encontrado al probarlo: el giro se aplicaba sobre `_vista`, que se
  reutiliza cada frame, así que se **acumulaba** (un arrastre de 60 px acababa
  girando 56° en vez de 14°). Ahora se aplica a una copia: 14,1° estables
  medidos tras 60 frames.
- Amarre con `pointerdown/move/up` sobre el lienzo, solo para puntero de tipo
  ratón: los gestos de toque se quedan con el joystick. Los botones 1/2/3 y CAM
  recuperan la mirada automática.
- Defecto descubierto al probarlo en Safari: `conmutar` salía en seco si la
  cámara pedida era la que ya estaba activa, así que estando en la 1, girar con
  el ratón y pulsar "1" **no devolvía la mirada**. Ahora el botón de la cámara
  activa sí la restaura (medido en Safari: `manual` pasa de `true` a `false`).

**Encuadre de las cámaras generales (`src/camaras/Camaras.js`)**

- El test anterior solo medía el encuadre con las posiciones de saque
  (z = ±2,25). Con los jugadores en las esquinas profundas de su mitad
  (z = ±4,6), dos de ellos se salían del encuadre. Medido: 39,8° de ángulo
  horizontal contra un semi-FOV de 43,4°.
- Cámaras 1 y 3 a (∓16, 6, 0) con FOV 60/62. Ahora caben los cuatro con los
  pies y la cabeza dentro, incluso en las esquinas.

**Estela que no seguía la calidad (`src/motor/Escena.js`, `js/main.js`)**

- `aplicarCalidad` se saltaba entera si no había renderizador, y en el arranque
  `main.js` solo la llamaba cuando había WebGL: la estela se quedaba apagada
  aunque la calidad la pidiera. Ahora se aplica siempre lo que no dependa de
  WebGL.

**Pruebas**

- Nueva batería `test/escena_prueba.js` (22 comprobaciones): red reglamentaria
  (10 m x 0,92 m en x=0, translúcida), banda pequeña, cuatro marcos finos,
  ningún objeto opaco alto tapa más de un 35 % de la imagen, estela con las
  posiciones reales y pista de una sola maya texturada.
- `test/camaras_prueba.js`: +13 comprobaciones (peor caso de encuadre, mirada
  manual con ratón —incluido el no-acumularse— y restaurar con el botón de la
  cámara activa).
- Total: **384 comprobaciones en 11 baterías, 0 fallos**.

**Medido en Safari real (MacBook Air, ventana de 1320x805, cuatro personajes)**

- FPS con contador de `requestAnimationFrame` durante 6 s: **35,4 fps** en
  calidad automática (con sombras) y **41,0 fps** en calidad baja (pixel ratio
  0,55, estela apagada, halo encendido).
- Arrastre de ratón real de 168 px sobre el lienzo: **40,2° de giro** con la
  posición intacta antes y después (-16,6,0).
- Pelota capturada en vuelo a 17,4 m/s con halo y estela.

**Evidencia visual guardada (`docs/capturas/`)**

- `safari_vista_general_v031.png`: cámara 1 en (-16, 6, 0), los cuatro
  jugadores enteros, sin banda verde.
- `safari_control_raton_v031.png`: la misma cámara tras el arrastre, girada
  sobre su eje.
- `safari_pelota_estela_v031.png`: la pelota en vuelo con halo y estela.

**Prueba final de navegador (E2E)**

- Batería E2E con Chrome sobre el servidor local (pala única, red reglamentaria,
  pelota y halo, lógica de mirada manual con ratón, encuadre de los cuatro en
  las esquinas y consola sin errores). Limitación: el Chrome de este equipo no
  tiene WebGL, así que ahí no hay lienzo y el amarre de los eventos del ratón
  solo se comprueba en Safari.

## v0.3.0 — Fase 3: jugadores humanos, acabado visual y correcciones

**Cuatro personajes humanos completos (`src/jugadores/Personaje.js`, nuevo)**

- Sustituyen las cápsulas provisionales. Cada uno tiene cabeza (con pelo, ojos,
  nariz y orejas), cuello, torso, pelvis, brazos, antebrazos, manos, piernas y
  pies, montados sobre un esqueleto con articulaciones reales (hombros, codos,
  muñecas, caderas, rodillas, tobillos) y proporciones humanas (1,78 m).
- Ropa deportiva: camiseta y pantalón corto del color del equipo, zapatillas y
  muñequeras. Los cuatro se distinguen por piel, pelo, altura y equipación.
- Pala de padel reconocible (marco, cara con agujeros dibujados en canvas y
  mango) sujeta en la mano derecha.
- **Cinematica inversa de dos huesos en forma cerrada**: al conectar un golpe,
  la pala se coloca en el punto EXACTO donde estaba la pelota. Medido en
  `test/personaje_prueba.js`: 0,000 m de error en golpe normal, alcance maximo,
  pelota rasa y remate alto.
- Animaciones: espera (posicion de padel), caminar, correr, desplazamiento
  lateral, frenada, los ocho golpes con su pose caracteristica, lanzamiento
  hacia la pelota (maximo 0,55 m, un paso real), agachado para pelotas rasas,
  celebracion y derrota. La velocidad de la locomocion se MIDE de la posicion
  real que da el motor: nada de velocidades inventadas.

**Pelota y pista (`src/motor/Escena.js`)**

- Pelota de padel con textura de costura (canvas), rebotes coherentes con la
  fisica existente y **estela** con las posiciones reales recorridas.
- Pista: UNA maya con la textura de las lineas reglamentarias pintadas en
  canvas (antes eran 3 cajas y 8 mayas de linea): mas nitida y menos llamadas
  de dibujo. Red con postes, malla con rejilla y banda blanca; cristales
  translucidos con marco; tres alturas de grada para dar escala.
- Iluminacion con sombras proyectadas **solo en calidad alta**.

**Camaras (corregidas)**

- La camara general estaba DENTRO del campo (x = -6,5), con nuestros jugadores
  entre la camara y la pista. Ahora esta detras del cristal de fondo
  (x = -11,5, y = 3,5, justo por encima del cristal) y mira a nuestra mitad,
  asi que se ven los cuatro jugadores.
- El cambio entre camaras ya no teletransporta la camara entrante, hace un
  travelling a velocidad limitada (0,20 m por frame como maximo) y con un
  **arco hacia arriba** al cruzar la pista: la linea recta atravesaba las dos
  paredes de cristal y la red.
- La camara 2 (primer plano) escolta al jugador sin salirse del campo.

**Defectos reales encontrados y corregidos en esta fase**

1. **Pantalla negra en Safari (de nuevo, por mi cambio):** creaba los
   personajes usando `this.motor`, que todavia no existia en ese punto del
   arranque. La excepcion dejaba la escena sin mallas ni pelota y `_pintar3D`
   reventaba en cada frame: negro total. Ademas se anyade al diagnostico
   `personajes` y `pelota`, que es lo que delata este fallo al instante.
2. **Jugadores teletransportados al empezar cada punto:** `_colocarSaque`
   movia a los jugadores de golpe (A1 saltaba 9,57 m en un frame), que con
   personajes en pantalla se ve como un parpadeo. Ahora caminan hasta su sitio
   y no se puede sacar hasta que han llegado (`Motor.preparando`), con aviso en
   la interfaz.
3. **Alcance de pala irrealizable visualmente:** 1,75 m no lo cubre un brazo y
   una pala. Bajado a 1,45 m, que si es alcanzable con el lanzamiento. Medido:
   el rally se mantiene en 3,1 golpes por punto (la prueba exige 1,5).
4. **La cinematica inversa no llegaba a la pelota** por tres fallos distintos:
   media una direccion que no era la real, usaba una longitud de antebrazo
   mayor que la del esqueleto, y `slerpQuaternions` se anulaba a si mismo con
   peso 1. Ahora la pala acierta (0,000 m).
5. **La camara se congelaba** a mitad de travelling: mi limite de salto por
   frame interpolaba hacia si mismo (`position.copy(antes).lerp(position, t)`).

**Pruebas**

- Node: **335 comprobaciones, 0 fallos** en 10 baterias. Nueva
  `test/personaje_prueba.js` (51 comprobaciones): cuerpo completo,
  proporciones, distincion de los cuatro, locomocion con la velocidad real,
  las ocho poses distintas, IK exacta, sin NaN en 400 frames, y menos piezas en
  calidad baja.
- Camaras: 49 comprobaciones, incluida una nueva de que **los cuatro jugadores
  caben en el encuadre** de las vistas de retransmision.
- Navegador: E2E general **30/30** sin errores de consola, mas la bateria de Fase 2 (27/27).

**Evidencia visual real (Safari)**

- `docs/capturas/safari_partido_4_jugadores.png`: captura del canvas de Safari
  con WebGL. Se ven los cuatro personajes humanos con su pala, la pista con las
  lineas, la red con su banda, los cristales con marco y las gradas.
- `MDS_PADELDS_DIAG()` en Safari: `webgl: true`, `personajes: 4`,
  `pelota: true`, `objetos: 27`, lienzo medido y camara correcta.

**Pendiente de validacion visual**

- Como se ve en pantalla completa y a que fps va en este Mac (no hay forma de
  medirlo aqui: el Chrome del equipo no tiene WebGL).
- El sentido de los colores, el tamaño aparente de los personajes y el acabado
  de la pista en una pantalla grande.

---

## v0.2.0 — Fase 2: rallies, repeticiones, gráficas reales y torneos

**Corrección de la pantalla negra en Safari**

- **Causa:** `#juego` estaba oculto (`display:none`) cuando se medía el
  contenedor para crear el lienzo, así que `clientWidth/clientHeight` eran 0 y
  el renderizador se creaba de 0x0. No era un fallo de WebGL ni de Safari.
- **Corrección:** la pantalla de juego se muestra ANTES de montar el
  renderizador, la medición se repite tras colgar el lienzo, a los 60 ms y en
  cada `resize` (`Escena.medir()`).
- **Diagnóstico:** `window.MDS_PADELDS_DIAG()` da el tamaño real del lienzo, el
  del contenedor, el número de objetos y la cámara activa. Si vuelve a verse
  negro, esto dice de inmediato si el problema es el tamaño o la escena.

**Fase 2A — rallies**

- `src/ia/IA.js` reescrita: predice el **punto de bote real** de la pelota
  (simulando la física, no "a ojo") y va allí; el compañero cubre el hueco
  contrario en vez de perseguir la misma pelota.
- Alcance de pala corregido de 0,95 m a 1,75 m: con 0,95 el receptor llegaba a
  1,5 m y no tocaba la pelota, así que todos los puntos morían en doble bote.
- La decisión de golpe se separó de su ejecución (`trasGolpear()`), porque el
  motor consulta la IA dos veces por frame y el enfriamiento se la comía.
- Saque bajado de 20,5 a 17,5 m/s: con 20 salía por el fondo y todo punto
  acababa en falta.
- Azar inyectado por semilla (`Motor` → `IA`) para que las pruebas no fluctúen.
- Medido con un "humano competente" (persigue la pelota y golpea cuando la
  tiene cerca): **45 golpes en 12 puntos = 3,75 golpes por punto, 2,21 s**,
  frente a 1 golpe por punto antes. Pruebas de regresión en los grupos 9 y 9b
  de `test/motor_prueba.js`.

**Fase 2D — cámaras**

- `src/camaras/Camaras.js` reescrita: posición y orientación se suavizan por
  separado, y al cambiar de cámara se interpolan las dos (antes la nueva
  "entraba teletransportada" a su posición base).
- La cámara 2 ya no se sale de la pista siguiendo al jugador: va fijada a
  x ∈ [-9,4; -7,2], siempre por encima del cristal y lejos de las paredes.
- La cámara 3 mira al centro de la pista, no a la grada (apuntaba a z ≈ 6 y la
  pelota quedaba fuera de encuadre el 87 % del tiempo).
- **Fallo encontrado y corregido:** `Escena.pintar()` renderizaba siempre la
  cámara con la que se montó el partido: el HUD decía "cámara 2" y se seguía
  viendo la 1. Ahora `Escena` usa la cámara activa en cada frame.
- `test/camaras_prueba.js` (nuevo, 46 comprobaciones): cámara fuera de objetos,
  mirando al campo, sin saltos al cambiar y con la pelota dentro del encuadre
  durante puntos reales.

**Fase 2E — repeticiones (datos reales)**

- `src/motor/Repeticiones.js` (nuevo): graba la posición de la pelota, de los
  cuatro jugadores y el marcador en cada frame del punto, y reproduce esos
  mismos datos a cámara lenta (0,35x) con interpolación entre frames.
- Memoria acotada (1500 frames = 25 s). Se puede desactivar en Ajustes.
- Solo se repiten los puntos destacados, por hechos medibles: intercambio de 5+
  golpes, remate, pelota que se va al cristal o ganador junto a la red.
- Cualquier tecla corta la repetición; la banda del HUD lo dice.
- `test/repeticiones_prueba.js` (nuevo, 29 comprobaciones), incluye integración
  con el motor real.

**Fase 2F — ajustes gráficos reales**

- `src/motor/Calidad.js` (nuevo). El selector de "Calidad" existía pero no
  tocaba nada. Ahora cada nivel cambia de verdad:
  - **resolución de render** (pixelRatio): bajo x0,55, medio x0,85, alto x1.
  - **distancia de dibujo**: bajo 90 m, medio 170 m, alto 300 m (con su niebla).
  - **antialias y detalle de geometría**: se piden al crear el renderizador/la
    escena, así que se aplican al empezar el siguiente partido.
  - **automático**: mide los fps y sube o baja la resolución (sin oscilar:
    como mucho un cambio cada 2,5 s).
- `test/calidad_prueba.js` (nuevo, 39 comprobaciones).

**Fase 2G — torneos**

- `src/torneos/Torneos.js` (nuevo): eliminatoria de 4 u 8 parejas ficticias,
  con semifinales/final (y cuartos en el de 8), partido opcional por el 3o y
  4o, sorteo por semilla determinista y simulación de los partidos que no
  juega la persona (ponderada por el nivel de cada pareja).
- `Progreso` guarda torneos jugados, títulos, finales e historial en local.
- Pantalla `#torneos` con el cuadro y botón "Jugar" en nuestro partido; al
  terminar el partido el resultado se anota en el cuadro y los demás se
  resuelven solos.
- Todos los nombres son ficticios: no se usa ningún jugador real.
- `test/torneos_prueba.js` (nuevo, 40 comprobaciones).

- Al terminar el partido de un torneo se vuelve a la pantalla del cuadro, no al
  menú general, para poder seguir la eliminatoria sin dar rodeos.
- El estado del torneo también ofrece el partido por el 3º/4º como
  enfrentamiento jugable mientras esté pendiente.

**Correcciones encontradas durante la verificación**

- **Texto mal codificado en la interfaz** (detectado en la revisión final): las
  cadenas que ve el jugador llegaban al navegador con acentos doblemente
  codificados, así que se veía "Títulos" en vez de "Títulos", "¡Ganado!" en vez
  de "¡Ganado!", "Campeón" en vez de "Campeón", etc. Afectaba a 12 archivos
  (`js/main.js`, `src/motor/Motor.js`, `src/torneos/Torneos.js`,
  `src/motor/Escena.js`, `src/motor/Repeticiones.js`,
  `src/jugadores/Jugador.js`, `src/ia/IA.js`, `src/controles/Teclado.js`,
  `src/controles/ConfigControles.js`, `src/fisica/Mundo.js`,
  `src/fisica/Colisiones.js` y dos baterías de prueba). Corregido normalizando
  los bytes afectados: 0 secuencias corruptas restantes, comprobado en el
  navegador sobre el DOM real y sin que cambie ninguna prueba.

- `requestAnimationFrame` recibía `_bucle` como función suelta y perdía el
  `this`: en modo estricto el primer frame moría con "Cannot read properties of
  undefined". Ahora se pasa fijado con `bind`.
- `MDS_PADELDS_DIAG()` tenía el mismo defecto de `this` y reventaba al
  llamarlo desde la consola.
- El botón "Jugar" del cuadro llamaba a una función que no existía.

**Pruebas**

- `npm run pruebas`: 9 baterias en Node, **280 comprobaciones, 0 fallos**
  (reglas 38, fisica 27, motor 35, controles 15, persistencia 11, cámaras 46,
  repeticiones 29, calidad 39, torneos 40).
- E2E en el Chrome del equipo: 28/28 sin errores de consola, más una bateria
  especifica de Fase 2 (arranque, repeticiones, calidad, cámaras y torneo en
  el DOM real).

**No verificado automáticamente**

- **Pixeles:** el Chrome de este equipo no tiene WebGL (ni con swiftshader) y
  `safaridriver --enable` pide contraseña. No se puede afirmar cómo se ve la
  imagen; hace falta una comprobación visual manual en Safari.

---

## v0.1.0 — Fase 1: primer prototipo jugable

**Qué se ha construido**

- Pista 3D reglamentaria (20 x 10 m): suelo, líneas de saque y central, red con
  su banda, cuatro cristales con marco y gradas.
- Cuatro jugadores (dos por equipo) con malla, pala y halo del controlado.
- Pelota con física propia: gravedad, rozamiento del aire, efecto (Magnus),
  rebotes con pérdida de energía en suelo, paredes, techo y red.
- Colisiones esfera-plano y esfera-caja resueltas a mano, con subpasos de 4 ms
  para que una pelota a 60 m/s no atraviese el cristal.
- Ocho tipos de golpe con físicas distintas (plano, volea, globo, bandeja,
  víbora, remate, dejada, defensivo).
- IA de compañero y rivales con cinco niveles de dificultad que cambian
  reacción, colocación, anticipación, potencia y velocidad de desplazamiento.
- Marcador de pádel completo: 15-30-40, iguales, ventaja, punto de oro, juego,
  set y partido (al mejor de 3 o de 5 sets).
- Saque calculado para botar en el cuadro correcto; falta, doble falta y
  orden de saque en dobles.
- Controles de teclado reasignables (con detección de conflictos, restauración
  y persistencia), joystick y botones táctiles, pausa y tres cámaras
  conmutables en caliente.
- Servidor local (`servidor.cjs`) que solo escucha en 127.0.0.1.

**Defectos encontrados y corregidos durante la fase**

1. El saque genérico botaba antes de la red y el punto moría solo: ahora se
   calcula la velocidad para que bote en el cuadro de recepción.
2. Los jugadores del equipo A miraban hacia su propio campo (`mirando`
   invertido): la pelota se servía hacia atrás.
3. `textoPunto` devolvía "IGS" en 40-0 y el cuarto punto no cerraba el juego:
   reescrito el marcador; 38 pruebas.
4. `rebotePared` tenía invertida la lógica de lado: ningún cristal devolvía la
   pelota. Reescrito con signatura explícita.
5. La pelota no llevaba `RADIO` en la instancia: las colisiones daban NaN.
6. El efecto Magnus empujaba en vertical en lugar de curvar hacia un lado.
7. **Al cambiar de jugador, el que dejabas de controlar se quedaba sin IA y el
   bucle reventaba en cada frame: el partido se congelaba.** Ahora los cuatro
   tienen IA. Lo encontró la prueba en navegador y queda regresión en Node.
8. Sin WebGL el juego se quedaba en silencio con el menú abierto: ahora avisa
   "Sin 3D en este navegador" y el partido se sigue jugando.

**Pruebas**

| Batería | Resultado |
|---|---|
| Reglamento y puntuación (Node) | 38/38 |
| Físicas y colisiones (Node) | 27/27 |
| Motor completo (Node) | 28/28 |
| Controles y ajustes (Node) | 15/15 |
| Persistencia local (Node) | 11/11 |
| Navegador real (Chrome sin GPU) | 28/28 |

**Limitación conocida del entorno de pruebas**

El Chrome automatizado de este equipo no tiene WebGL (sin GPU), así que la
verificación en navegador cubre la lógica del partido y la geometría de la
escena (objetos, posiciones, colores, cámaras), **no los píxeles**. Falta
probarlo con GPU (Safari en este Mac) para validar el render.

**Siguiente (Fase 2)**: rallies más largos (la IA devuelve poco), falta de
saque en la interfaz, repeticiones, ajustes gráficos aplicados al render y
torneos.

**Modelos y recursos utilizados (licencias)**

- **Personajes:** construidos por codigo propio con primitivas de Three.js
  (esferas, cajas, cilindros y conos). No se ha descargado ningun modelo, asi
  que no hay ninguna licencia de terceros que cumplir.
- **Texturas:** pintadas por codigo propio con canvas 2D en tiempo de
  ejecucion (lineas de la pista, reja de la red, costura de la pelota,
  reflejos del cristal, agujeros de la pala). Cerrado, sin ficheros externos.
- **Three.js:** licencia MIT, copia local en `vendor/` (sin CDN).
- **Nombres de jugadores:** A1, A2, B1, B2. Ningun deportista real.
- **No se usa** ninguna marca, logotipo, equipacion real ni personaje real.
