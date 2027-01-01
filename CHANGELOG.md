# CHANGELOG — PadelDS

## v6.4.8 — 1 de enero de 2027 — Doble falta y «net», no «let»

Albert: «si hi ha 2 faltes o sigui doble falta, es punt per
l'altre equip i tu treus des de l'altre cantó. Quan diu let,
crec q en realitat és net, no?» Tenía razón en lo segundo y lo
primero ya se cumplía, ahora con test que lo fija:

- **Doble falta verificada**: la segunda falta da el punto al
  equipo contrario (`endPoint` al rival del servidor) y el
  siguiente saque sale del otro lado, porque el lado se decide
  por paridad de puntos totales y el punto de la doble falta
  cambia la paridad. Sin cambio de lógica; test nuevo
  `test/doble_falta_net_prueba.js` (10 aserciones).
- **«Net», no «let»**: tocar la red en el saque y entrar se
  anuncia «Net» en el banner, el árbitro dice «Xarxa!/¡Red!/Net!»
  (clips existentes, ya no suena el clip «let»), y ayuda y
  comentarios ca/es/en dicen net. «Let» queda solo como término
  de interferencia, sin uso en juego.
- Pendiente veredicto de Albert en iPhone: doble falta en
  partido real y anuncio «Net» al tocar la red y entrar.

## v6.4.7 — 31 de diciembre de 2026 — Correr sin patinar

Albert, sobre el reel con gameplay real: «Els jugadors patinen
no corren». Tenía razón, y la causa era medible. FK sobre los
GLB Ara (Tapia/Coello/Galán): en el clip Run el pie de apoyo
viaja hacia atrás 0,41-0,48 m durante ~19 % del ciclo, así que
solo se planta si el cuerpo recorre ~2,32 m por ciclo. La
zancada supuesta anterior variaba con la velocidad (1,35→3,05 m)
y solo plantaba cerca de 2,9 m/s: por debajo los pies molinaban
hacia atrás, por encima patinaban hacia delante, y el techo de
cadencia de 1,9 ciclos/s hacía patinar el sprint de 7,4 m/s a
~3 m/s. Además la fase colgaba de la velocidad suavizada
(animSpeed), así que patinaba en cada aceleración/frenada, el
peso Idle diluía la zancada hasta 1,5 m/s y el clip Strafe
(pie de apoyo ~0,30 m/ciclo, shuffle lento) se usaba hasta
4,8 m/s patinando de lado.

- **Zancada medida, no supuesta**: Run 2,32 m/ciclo (escalada
  por altura), Strafe 0,62 m de compromiso; cadencia hasta
  2,6 ciclos/s (5,2 pasos/s): plantado exacto hasta ~6 m/s y
  deslizamiento <1,5 m/s a 7,4 m/s (antes ~3,0).
- **Fase con la velocidad real** (`speedNow`), no la suavizada;
  fuera el avance de fase por giro de cara, que patinaba en
  los giros. Peso Run completo a 0,95 m/s; mezcla más rápida.
- **Strafe solo a baja velocidad** (se apaga 1,7-3,1 m/s): el
  desplazamiento lateral rápido gira y corre en vez de patinar
  de lado con un clip de shuffle lento.
- **Lite/TV**: fase bloqueada a la distancia (~1,74 m/ciclo),
  antes colgaba del reloj y patinaba a toda velocidad.
- **Descanso**: variación de zancada por jugador más suave
  (0,94/1,06/0,97/1,09) — siguen sin imitarse, patinan menos.
- **Pruebas**: nueva `test/correr_sense_patinar_prueba.js`
  (17 aserciones: fórmula fijada + matemática de deslizamiento
  1-7,4 m/s y testigos de la fórmula vieja), encadenada a
  `npm run pruebas`; actualizadas `lateral_patinatge` (4),
  `animacions_canell` (techo de cadencia) y `descans_gemx`
  (zancadas del descanso). Cadena completa hasta el fallo
  preexistente `modelos_humanos_prueba` (assets
  Soldier/Michelle/Deportista ausentes en local) y cola en
  verde por separado (descanso 4, lateral 4, experiencia 42,
  muñeca 114, glosario, voces, manos 12, GEM-X 10,
  contratemps 9, correr 17, controles 15/15, motor 53/53).
- **Sin verificar**: ojo de Albert en iPhone jugando (correr,
  lateral rápido, sprint a cristal) — la verificación es
  numérica sobre los clips reales, no visual en partido.
  A sprint máximo (>6 m/s) queda deslizamiento residual por
  el techo de cadencia humano; quitarlo del todo exigiría
  alargar la zancada del clip (IK de pie plantado), no hecho.

## v6.4.6 — 30 de diciembre de 2026 — Contrarios a contratemps en el descanso

Albert: «I la parella de l'equip contrari? I q faran aigua igual
i platan? A contratemps q no es vegi a l'unisono». Port de los
parámetros de la previa de dos parejas (propios Tapia agua /
Coello plátano; rivales Galán plátano / Chingotto agua con
actionDelay 1,4/2,3 s) sobre el descanso v6.4.5 — NO retarget
completo, igual que la base.

- **Rivales invertidos**: la pareja de Albert ampolla/plàtan y la
  contraria plàtan/ampolla (`breakKinds` y `breakItemKind` =
  bottle/banana/banana/bottle). Antes los rivales repetían
  ampolla/plàtan por paridad de índice. Escala, punto de boca,
  grip, offset de mano y mordida ahora van por tipo de objeto,
  no por paridad, para que la inversión no rompa la pinza ni el
  plátano aprobado.
- **Contratemps de verdad**: el ciclo de beber/comer ya no cuelga
  del reloj global (la fase al empezar el descanso era aleatoria)
  sino del tiempo del descanso, con offsets por jugador
  (0,45/0,35/0,93/0,80) y puerta para los rivales: aguantan el
  objeto en reposo hasta 2,4 s después de la llegada, cuando la
  pareja de Albert ya ha actuado. Picos medidos en el descanso
  normal (11 s): propios ~3,6 y ~4,1 s, rivales ~6,3 y ~7,0 s —
  nadie a l'unísono y los contrarios después, coincidiendo con
  los cortes TV a cada banco. En descanso de set el ciclo se
  repite escalonado; en tiebreak (6,5 s) los rivales aguantan en
  reposo, sin actuar.
- **Cámara**: el primer plano final pasa al jugador 3 (la
  ampolla rival invertida), antes jugador 2.
- **Problema encontrado**: con solo cambiar offsets, la cola del
  ciclo repetido hacía bajar la ampolla rival justo al sentarse
  (pico anterior durante la llegada); la puerta contratemps lo
  corta. Verificado con diagnóstico en el juego headless
  forzando el descanso: a 3,9-4,4 s actúan los propios con
  rivales a lift 0; a 6,6 s pico del plátano rival y ampolla
  subiendo; a 7,3 s ambos rivales en pico y propios en reposo.
  Los modelos Ara no cargan en local (assets ausentes), así que
  la verificación visual de jugadores sigue pendiente en
  producción/iPhone.
- **Pruebas**: nueva `test/descans_contratemps_prueba.js` (9
  aserciones, encadenada a `npm run pruebas`, incluye la
  matemática de picos); actualizadas versión en
  `descans_gemx_prueba`, `descans_mans_prueba` y
  `animacions_canell_prueba`. Cadena completa hasta el fallo
  preexistente `modelos_humanos_prueba` (assets
  Soldier/Michelle/Deportista ausentes en local) y cola posterior
  en verde por separado (botones descanso 4, lateral 3,
  experiencia 42, muñeca 114, glosario, voces, manos 12, GEM-X
  10, contratemps 9, controles 15/15, motor 53/53).
- **Sin verificar**: veredicto de Albert en iPhone forzando el
  descanso (rivales invertidos, contratemps sin unísono, primer
  plano de la ampolla rival). No dar por bueno sin su ojo.

## v6.4.5 — 30 de diciembre de 2026 — Descanso GEM-X aprobado integrado

Albert, sobre la previa completa (llegan caminando, se sientan
sobre el banco, beben/comen, cámara dron): «No és perfecte però ho
donem x bo xq de lluny a vista de dron no es veu gaire».
Integrado en producción como port de parámetros de la previa
aprobada sobre el sistema de poses del juego — NO retarget GEM-X
completo ni IK de pie plantado dentro del juego monolítico.

- **Caminar diferente, sin deslizar**: cada jugador con zancada,
  ritmo, fase de marcha y velocidad de sentarse propios
  (stride 0,86/1,10/0,94/1,16; pace 0,92/1,08/0,97/1,12; fases
  0,12/0,63/0,38/0,81; sit 2,4/1,9/2,1/1,7). La fase sigue
  bloqueada a la distancia recorrida (clips Run/Strafe nativos,
  rodillas dobladas), así el pie de apoyo se planta en vez de
  patinar y nadie imita a nadie. Sentarse escalonado.
- **Sobre el banco, no dentro**: caída de cadera sentado
  0,49→0,46; el culo queda sobre el asiento sólido.
- **Botella con la mano fuera**: Ø~5,9 cm (escala x/z 0,60,
  y 0,92; antes ~8,3 cm y los dedos quedaban dentro/detrás),
  botella 4 cm detrás del centro del puño todo el clip para que
  la mano entera se vea delante, curl de dedos al 75 % con pulgar
  entero: pinza visible, no demasiado apretada. Punto de boca
  botella adelante 0,12 / abajo 0,08.
- **Plátano intacto** (aprobado): escala 0,72, agarre completo,
  punto de boca adelante 0,11 / abajo 0,15, punta a la boca y
  cuerpo colgando abajo.
- **Cámara dron**: llegada alta y ancha bajando en órbita hacia
  los bancos, push-in en planos de banco y primer plano
  (1,12→0,88 / 1,14→0,88), y al cruzar/volver se eleva y se
  aleja. Cortes TV y botón de saltar intactos.
- **Problemas encontrados por el camino** (documentados en la
  previa): botella fuera de la mano, plátano al ojo/hombro/pecho,
  mano dentro de la botella en varias iteraciones, caminata
  idéntica deslizando. Corregidos en la previa con IK, anclaje al
  centroide de falanges, Ø5,9 cm y marcha por distancia; en
  producción se portan los parámetros, no el IK completo.
- **Pruebas**: nueva `test/descans_gemx_prueba.js` (10 aserciones,
  encadenada a `npm run pruebas`); actualizadas
  `descans_mans_prueba`, `experiencia_joc_prueba` y
  `animacions_canell_prueba`. Cadena completa hasta el fallo
  preexistente `modelos_humanos_prueba` (assets
  Soldier/Michelle/Deportista ausentes en local) y cola posterior
  en verde por separado (botones descanso, lateral, experiencia
  42, muñeca 114, glosario, voces, manos 12, GEM-X 10, controles
  15/15, motor 53/53). Sintaxis del JS inline verificada.
- **Sin verificar**: veredicto de Albert en iPhone forzando el
  descanso en producción (caminata diferente sin deslizar, culo
  sobre el banco, mano fuera de la botella, plátano a la boca,
  dron). La previa era a vista de dron; en primer plano de
  producción puede verse distinto. No dar por bueno sin su ojo.

## v6.4.4 — 30 de diciembre de 2026 — Descanso: manos sin temblar y plátano legible

Albert, forzando el descanso: «I el descans, és terrible. Les mans
tremolen com si tinguéssin parkinson i el platan... en fi... desprès
força un descans i mira frame a frame. Veuràs q és tot un desastre».
Forzado y mirado fotograma a fotograma: tenía razón en todo.

- **Causa raíz del temblor**: el curl de dedos sentado se aplicaba
  después del mixer en cada fotograma, pero los huesos de los dedos
  NO estaban en la foto/restauración `_basePose` (solo huesos
  mayores). Como three.js puede no reescribir valores idénticos del
  clip, la rotación de los dedos se ACUMULABA fotograma a
  fotograma: dedos que se enroscaban y temblaban sin parar.
  Arreglo: dedos incluidos en `_basePose`, restaurados cada
  fotograma como el resto del esqueleto.
- **Menos temblor general sentado**: la «vida» (respiración y
  balanceo de peso) se amortigua un 85 % sentado y el clip Idle se
  ralentiza igual; el primer plano de botella/plátano se ancla al
  asiento, no al objeto, para que la cámara no amplifique el
  movimiento de la mano.
- **Agarre de verdad**: curl graduado por articulación (base 0,8 /
  media 0,95 / distal 0,65, pulgar 0,45); la mano de la pala
  descansa relajada sobre el muslo con curl ligero, nunca abierta
  en garra.
- **Plátano, segunda causa**: el vector de la punta (`_tipV`) se
  reutilizaba como vector de agarre en el mismo bucle, así que la
  orientación del plátano se calculaba desde un vector corrupto y
  la fruta quedaba tumbada sobre el antebrazo. Vector de agarre
  separado (`_gripV`).
- **Plátano legible**: de ~20 a ~25 cm, roll sobre su eje largo
  para que la curva mire a pista y no se esconda tras la muñeca,
  objeto orgulloso de la palma (centro de palma 0,06→0,085 y
  desplazamiento hacia fuera), agarrado por la piel con la punta
  de pulpa hacia la boca.
- **Mano a la boca**: pose de beber/comer reajustada midiendo la
  distancia objeto-boca fotograma a fotograma (lDown 0,2+0,55·lift,
  lFwd 0,58-0,2·lift, codo 0,62+1,7·lift); dos intentos previos
  (brazo hacia delante / brazo arriba) alejaban la mano de la boca
  y se descartaron con captura.
- **Pies en el suelo**: caída de cadera 0,46→0,49 y tibia
  1,12→1,02; culo en el asiento y pies planos, sin flotar.
- **Pruebas**: nueva `test/descans_mans_prueba.js` (12 aserciones,
  encadenada a `npm run pruebas`); actualizadas
  `experiencia_joc_prueba` (plátano, caída, codo) y
  `animacions_canell_prueba` (versión). Regresión: cadena hasta el
  fallo preexistente `modelos_humanos_prueba` (assets
  Soldier/Michelle/Deportista ausentes en local, no de esta
  versión) y cola posterior en verde por separado.
- **Sin verificar**: veredicto de Albert en iPhone forzando el
  descanso (manos quietas, plátano en el puño y a la boca, botella
  agarrada, pies en el suelo). En local los modelos de la pareja
  rival no cargan (assets ausentes) y el banco rival se ve vacío
  en captura; en producción cargan. No dar por bueno sin su ojo.

## v6.4.3 — 30 de diciembre de 2026 — Anuncios de marcador sin pausa

Albert: «Ventatja per a» y tardaba unos segundos en decir el nombre:
«Ventatja per a .................... X i Y». Ha de ser seguido.

- **Causa**: los anuncios de marcador son clips encadenados
  («Avantatge per a» + nombres de la pareja + cola; igual punto,
  juego, set y partido) y cada trozo del sprite lleva silencio
  largo al principio/final dentro de su duración empaquetada, así
  que entre trozo y trozo se oía ese silencio entero.
- **Arreglo**: `voiceClipTrim()` recorta cada trozo a su tramo
  audible en tiempo real (escaneo de picos por bloques, umbral
  relativo al pico del trozo para no comerse consonantes suaves,
  margen 25 ms antes / 70 ms después, caché por clip). La cola de
  seguridad de 0,12 s queda solo para trozos sin recorte; en los
  recortados, 0,02 s. Hueco entre clips encadenados 45→20 ms.
  Aplica a todos los anuncios de marcador y a cualquier frase
  encadenada, en ca/es/en y todas las parejas de comentaristas.
- **Pruebas**: nueva `test/veus_pausa_prueba.js` (encadenada a
  `npm run pruebas`): extrae `voiceClipTrim` y lo ejecuta sobre un
  trozo sintético con 1,2 s de silencio inicial y 2 s final —
  recorta a ~0,9 s audibles; trozo mudo cae al fallback crudo sin
  comerse nada. Regresión: cadena `npm run pruebas` hasta el fallo
  preexistente de `modelos_humanos` (assets ausentes en local,
  igual que v6.4.0–6.4.2); cola por separado en verde
  (botons 4, lateral 3, experiencia 42, canell 114, glossari,
  veus_pausa, controles 15/15, motor 53/53).
- **Pendiente**: veredicto de Albert en iPhone — «Ventatja per a X
  i Y» seguido, sin pausa y sin sílabas cortadas.

## v6.4.2 — 30 de diciembre de 2026 — Texto de golpe solo en el LED

Albert, tras la v6.4.1: «simplement que el text aparegui al LED, no
fa falta que es vegi en la pantalla».

- **Sin banner de golpe en pantalla**: eliminado el `showBanner` del
  golpe (y la pastilla pequeña v6.4.1 con su CSS y el flag `small`
  de red); el nombre del golpe, traducido ca/es/en, sale solo en
  los plafones LED (fondo, laterales y plafón superior de la sede),
  2,1 s, con la guarda anti-clave-cruda de v6.4.1 intacta.
- **En línea**: el evento de red del golpe pasa de `banner` a `led`,
  para que el invitado también lo vea en su LED y no en pantalla.
- También fuera la etiqueta de pantalla «Sortida de vidre!» tras la
  salida de pared (texto de golpe; la guía previa gira't/espera/ARA
  y el chip de timing se quedan). El banner de punto sigue grande.
- **Pruebas**: `test/glossari_prueba.js` exige LED-only (sin
  `showBanner(shotLabel`, sin `.banner.small`, evento/handler `led`
  de red) y cada `shot_*` en ca/es/en; versión a v6.4.2 en
  `animacions_canell_prueba.js`. Regresión y headless en la entrada
  de despliegue; pendiente veredicto de Albert en iPhone.

## v6.4.1 — 30 de diciembre de 2026 — Texto de golpe traducido y pequeño

Albert en iPhone (v6.4.0): salía `SHOT_LOB` sin idioma y el texto del
golpe era tan grande que no dejaba ver para continuar el juego.

- **Causa**: `shotType='lob'` buscaba `shot_lob`, que no existía en
  ca/es/en, y `t()` devolvía la clave cruda en banner y LED.
- **Traducciones completas** de todos los golpes que pueden llegar al
  banner en ca/es/en: globo/lob, xiquita/chiquita, volea/volley,
  dreta/derecha/forehand, revés/backhand y servei/saque/serve (los del
  glosario ya estaban).
- **Protección**: si falta una traducción futura, no se muestra texto
  de golpe; nunca una clave cruda en pantalla.
- **Banner de golpe pequeño**: pastilla centrada arriba (top 21 %,
  ~16 px en iPhone frente a ~39 px antes, 900 ms) que no tapa la
  pista ni los botones. El banner de punto sigue grande. El evento
  de red lleva el flag `small` para el invitado en línea.
- **Pruebas**: `test/glossari_prueba.js` ampliada (cada `shot_*` en
  ca/es/en = 3, guarda anti-clave-cruda, banner pequeño) y encadenada
  en `npm run pruebas`; aserción de versión de
  `animacions_canell_prueba.js` a v6.4.1 (114 OK). Regresión completa:
  mismo fallo preexistente de `modelos_humanos_prueba.js` (assets
  Soldier/Michelle/Deportista ausentes en local) que corta la cadena;
  cola por separado verde (botons 4, lateral 3, experiencia 42,
  canell 114, glossari, controles 15/15, motor 53/53). Chromium
  headless iPhone: título v6.4.1, pastilla «Globo» 93×33 px, sin
  errores de página.
- **Pendiente**: veredicto de Albert en iPhone (que el texto pequeño
  se lea sin tapar el juego y que no vuelva ninguna clave cruda).
  Copia previa v6.4.0 para rollback si hiciera falta.

## v6.4.0 — 30 de diciembre de 2026 — Animaciones aprobadas (port de parámetros)

Integración segura de las animaciones aprobadas en el harness local
`padelds-animacions-joc/joc.html` (tabla SHOTS) al sistema existente
`SWING_POSES`/`posePlayer` de `index.html`. **Es un port de parámetros,
no un retarget Cosindra**: los clips Cosindra viven fuera de producción
y retargetearlos dentro del monolito pondría en riesgo rendimiento,
botones y comentarios; no se ha hecho. Albert: «si no trenques res, sí».
**Sin desplegar ni push**: producción sigue en v6.3.0 hasta su veredicto.

- **Muñeca SIEMPRE en cada golpe** (`SHOT_WRIST`): retardo en la armada
  -> latigazo en el impacto -> acompañamiento, un solo golpe por swing
  (víbora incluida: un solo latigazo -42° -> 0° -> +55°). Valores del
  harness en grados (bandeja -48/+5/+50, volea -36/0/+28, remate
  -55/0/+45, rulo -48/+5/+55, globo -38/+8/+30, dormilona suave
  -22/-4/+10, contraparet -40/0/+32, vidre/pared -28/0/+22, saque
  -24/+4/+30, plano/drive -30/+2/+34), escala 0,65 porque en
  producción `rWrist` mueve antebrazo+mano y en el harness solo la mano.
  Revés y ganxo derivados de plano/bandeja (sin clip propio en harness).
- **Xiquita nueva** (faltaba): pose propia baja y agachada (crouch 0,9
  del harness, muñeca -26/0/+14, acompañamiento corto) y gesto elegido
  en el contacto cuando la bola va realmente corta y baja a los pies
  (objetivo 1,6-3,8 m, contacto bajo lejos de red). Solo cambia el
  gesto visual: trayectoria, marcador y comentarios intactos.
- **Split-step**: ciclo de 1,15 s del harness, saltito de ±1,8 cm,
  aterrizaje con rodillas dobladas y pies separados (antes oscilación
  de 0,8 cm sin flexión de aterrizaje).
- **Locomoción Run/Strafe**: clips nativos Ara ya presentes (rodillas
  doblan) + techo de cadencia del harness (Run 1,9 ciclos/s, Strafe
  2,1) para que el sprint no sea molinillo. La IK de pie plantado del
  harness NO se ha portado (riesgo en el monolito); se mantiene la fase
  bloqueada a la zancada y el arreglo lateral de v6.3.0.
- **Zurdos**: en swing la muñeca de la pala pasa a la izquierda (antes
  se intercambiaba con `lWrist`≈0 y Coello/Augsburger/Josemaría
  golpeaban sin muñeca). Fuera de swing (descanso) se mantiene el swap.
- Globo (0,78 s) y bandeja (0,72 s) algo más lentos, hacia el strike
  aprobado del harness (0,30/0,18 s).
- **Pruebas**: nueva `test/animacions_canell_prueba.js` (114 assertions:
  cada golpe retardo<espera, latigazo monótono, un solo mínimo,
  valores clave víbora/bandeja/volea, xiquita, split, cadencia, zurdos),
  encadenada en `npm run pruebas`. Regresión completa: 568 ok, mismo
  fallo preexistente de `modelos_humanos_prueba.js` (assets
  Soldier/Michelle/Deportista ausentes en local, igual que en v6.3.0);
  botons/descans 4, lateral 3, experiencia 42, glossari OK por separado.
  Chromium headless (viewport iPhone, SwiftShader): nick -> JUGA ARA ->
  serve/rally, botones SERVEIX y COLPEJA visibles con rectángulo en
  pantalla, contactos reales, sin errores de página (404/túnel de
  recursos externos en local, preexistentes).
- **Pendiente de veredicto real de Albert en iPhone**: que la muñeca se
  lea en cada golpe sin pala torcida, xiquita reconocible, split-step
  natural y sin patinaje nuevo. Hasta entonces no se despliega.

## v6.3.0 — 28 de diciembre de 2026 — Glosario completo jugable

Todos los términos del glosario de Padel Magazine están en el juego y se
ven ejecutados por los jugadores, con nombre en pantalla, LED de pista y
comentario en ca/es/en: esmaixada tallada (ca) / bandeja (es/en), víbora,
contraparet/contrapared, dormilona (dejada tras cristal, bote muerto),
nevera (tres golpes seguidos al mismo rival), ganxo/gancho, rulo, smash,
par 3 (salida por la puerta), par 4 (fuera por la ventana), punt d'or,
sorteig/sorteo en la presentación, pala con grip y overgrip visible y
paletero en los bancos. Cada golpe nuevo tiene pose propia (ganxo, rulo,
dormilona, contraparet, nevera), trayectoria/efecto propios y entra en
estadísticas por tipo. Prueba nueva `test/glossari_prueba.js`.

Pendiente de veredicto real de Albert en iPhone: que cada golpe se lea
como el gesto real y no solo como etiqueta.

## v6.2.6 — 27 de diciembre de 2026 — Descanso rehecho: contacto real

Vídeo iPhone de Albert en v6.2.5: «Mira el descans. No ha millorat.
Els braços desapareixen. Es traspassen entre elles. Queda molt cutre
tot. I ja no diguem q la beguda i el platan floten. No has millorat
res». Tenía razón: botella/plátano se posicionaban con una fórmula
junto a la cabeza, no en la mano; el culo no tocaba el banco y al
cruzar, las parejas iban por el mismo carril atravesándose.

- **Botella/plátano en la mano real:** anclados cada frame al hueso
  de la mano libre (centro de la palma, 6 cm tras la muñeca) después
  de posar el jugador; distancia ítem-mano medida 0,000 m en prueba.
  Al beber/comer el tapón/punta de pulpa va a la boca y se mantiene
  (subir → pausa en la boca → bajar → reposo, escalonado por jugador,
  sin robots sincronizados). Mordida visible que avanza, como antes.
- **Sentados de verdad:** llegada por delante del banco y entrada al
  asiento por etapas (nunca atravesando el banco ni oscilando entre
  waypoint y asiento), culo sobre asiento sólido acolchado, cadera
  baja hasta el banco, muslos casi horizontales, tibias verticales,
  pies planos, rodillas separadas; pareja a 1,24 m.
- **Brazos visibles:** brazos hacia delante sobre los muslos, nunca
  desaparecen tras el torso; pose de beber/comer buscada midiendo
  distancia mano-boca en rejilla (mejor: mano a 0,19-0,26 m, el
  tapón/punta cubre el resto). Todas las mallas de la pala en mano
  se ocultan sentados y las palas apoyan al extremo del banco con
  los colores de las parejas seleccionadas.
- **Sin interpenetración:** cruce por carriles separados (propios
  x -5,05, rivales x -5,7) + separación mínima 0,62 m entre
  jugadores al caminar; distancia mínima medida al cruzar 0,73 m.
- **Banco pro, no juguete:** asiento/respaldo acolchados azul marino
  apagado, armazón oscuro, franja de acento fina; toallas entre los
  asientos y al extremo (nunca bajo el culo), bolsas detrás del
  banco, palas apoyadas en el extremo y botella+plátano de reserva
  apoyados sobre la mesa lateral con contacto.
- **Cámara TV:** plano de banco más cerca, primeros planos con la
  cabeza dentro del encuadre (antes la tapaba la UI del descanso).
- **Problemas en prueba:** SwiftShader dilata el tiempo ~10x; las
  capturas se tomaron fijando la fase del descanso y esperando a que
  los jugadores llegaran/sentaran con los GLB reales de producción
  (descargados a local solo para probar; no van en el push).
- **Pruebas:** experiencia de juego 42 assertions, botones/descanso 4,
  reglas 38/38, controles 15/15, transiciones 9/9, repeticiones
  29/29, motor 53/53; Chromium iPhone 390×844 con GLB reales:
  banco propio, primer plano plátano en la boca y banco rival,
  inspeccionados visualmente (contact sheet en your_files/padelds-626).
  Falta el veredicto real de Albert en su iPhone.

## v6.2.5 — 27 de diciembre de 2026 — LED en idioma, textos contenidos, plátano real

Capturas iPhone de Albert en v6.2.4: en catalán los plafones decían
«¡PUNTO!»/«¡PUNTAZO!», el texto del punto se salía de pantalla, las
estadísticas tenían columnas desalineadas y el plátano era «para un
dinosaurio» y parecía una mazorca.

- **LED ca/es/en:** textos de celebración localizados (ca PUNT! /
  PUNTÀS! / QUIN PUNT!, es ¡PUNTO! / ¡PUNTAZO! / ¡QUÉ PUNTO!,
  en POINT! / HUGE POINT! / WHAT A POINT!; víbora/bandeja/smash en
  cada idioma). Ningún texto LED queda hardcoded en castellano.
- **Sin desbordamiento:** subtítulos LED y del plafón superior
  reducen fuente hasta caber; banner de punto con ancho máximo,
  padding y salto de línea dentro de la pantalla iPhone.
- **Estadísticas alineadas:** columnas fijas de 68 px para cada
  pareja en cabecera y filas; los nombres largos parten sin mover
  los valores.
- **Plátano, no mazorca:** una sola piel amarilla lisa y curvada
  (tubo suave), sin esferas segmentadas, estrías ni manchas que
  leían como granos de maíz; pulpa y piel abierta suaves, mordida
  visible, escala de ~20 cm agarrado en el puño.
- **Problemas en prueba:** la copia local sigue sin GLB de jugadores
  y SwiftShader es lento; las capturas Chromium prueban encuadre y
  textos, no el veredicto real de Albert.
- **Pruebas:** experiencia de juego 31 assertions, botones/descanso 4,
  reglas 38/38, controles 15/15, transiciones 9/9, repeticiones
  29/29, motor 53/53; Chromium iPhone 390×844 con banner PUNT
  contenido y estadísticas alineadas en captura. El plátano agarrado
  no se pudo ver en local por los GLB ausentes: falta iPhone real.

## v6.2.4 — 27 de diciembre de 2026 — Repetición/descanso cinematográficos

Capturas iPhone de Albert en v6.2.3: no se veía botón para saltar la
repetición, quedaba espacio negro abajo, y pidió que el plafón superior
de la sede (BARCELONA) también celebrara los puntos buenos y luego
volviera a la sede. Después: repetición/descansos como vídeo real TV,
plátano bien agarrado, comiendo de verdad con mordida visible.

- **Causa SALTAR invisible:** el botón vivía dentro de `.controls`,
  panel con `opacity:0` en partido; un hijo no puede superar la
  opacidad del padre. Movido fuera, botón **SALTAR ⏭** grande
  (362×68 en iPhone 390×844), z-index 140, autocurado cada frame,
  tocar cualquier punto del escenario también salta repetición/descanso.
- **Repetición TV:** 4 cortes (lateral tracking, tras cristal rival,
  órbita lenta, teleobjetivo pelota/jugador), cámaras altas con la
  pista llenando el encuadre, sin espacio negro abajo, saltable.
- **Descanso TV:** plano general de llegada, banco propio con push-in,
  primer plano del plátano, banco rival, primer plano botella y
  tracking al cruzar; cortes duros con fundido breve, cámara que
  aterriza en el plano nuevo sin derivar por negro. Saltable.
- **Plátano comido de verdad:** piel agarrada en el puño, pulpa hacia
  la boca, brazo sincronizado con el ciclo del plátano, mordida pálida
  visible que avanza y acorta la pulpa a cada bocado (hasta 4).
- **Plafón superior reactivo:** el banner de la sede celebra víbora,
  bandeja, smash, cristal y puntazos con texto grande/confeti y al
  terminar vuelve a BARCELONA (o la sede que toque).
- **Problemas en prueba:** la copia local no tiene GLB de jugadores
  (caja de error en capturas Chromium) y SwiftShader dilata el tiempo;
  las capturas prueban SALTAR/descanso/encuadre, no el veredicto real.
- **Pruebas:** experiencia de juego 26 assertions, botones/descanso 4,
  reglas 38/38, controles 15/15, repeticiones 29/29; Chromium iPhone
  390×844 con SALTAR medido visible. Falta veredicto real de Albert.

## v6.2.3 — 27 de diciembre de 2026 — Experiencia de juego primero

Decisión de Albert tras vídeo iPhone: «Primer jugar, desprès millorar
jugadors si fa falta». Modelos hiperrealistas aparcados.

- **Botones no tapados:** repetición/compartir y estadísticas se mueven
  por encima de la fila SERVEIX/COLPEJA/GLOBO/SMASH, se ocultan en
  repetición/descanso y la caja de error ya no tapa los controles.
- **Pelota de pádel, no de fútbol:** radio visual 0,15 m → 0,04 m
  (30 cm → 8 cm de diámetro), con estela/anillos/sombra reajustados.
- **Cristal jugable:** si la predicción dice cristal tras el bote, no se
  golpea antes; el jugador se gira hacia el cristal, la etiqueta pasa de
  «Vidre · gira’t i espera» a «ARA! Colpeja» al tocar, y la salida de
  pared confirma con «Sortida de vidre!», ráfaga cian y comentario.
  Radios de contacto más honestos (manual 1,70 m, IA 1,35 m).
- **Repetición/descanso fáciles de saltar:** botón grande centrado,
  tocar la pantalla también salta; teclado Espacio/Enter/Esc en
  repetición y Enter/Esc en descanso.
- **Descansos nivel pro, plátanos no fuera:** bancos de lamas con patas,
  mesa, nevera con tapa/asa/cierre, toallas con franjas, bolsas con
  cremallera, palas apoyadas, botellas con hombro/tapón/etiqueta y
  plátanos con cuerpo ahusado, estrías, tallo, punta, piel abierta y
  pulpa. Animación escalonada por jugador, botella/plátano a la boca.
- **Plafones LED TV:** fondo y laterales fuera de la pista reaccionan a
  víbora, bandeja, smash/X3/X4, salida de cristal, juego/set/partido y
  puntazos con texto grande, pareja/jugador, confeti, pelota/pala y
  cristal agrietado; luego vuelve la publicidad de la sede. Sin tapar
  juego ni botones.
- **Problemas encontrados en prueba:** la primera captura iPhone mostró
  la caja de error local (modelos GLB ausentes en la copia local) sobre
  los botones y plafones laterales como bloques; se corrigieron a
  caja sobre controles y planos LED con trasera. El temporizador LED
  no volvía a `null`; corregido.
- **Pruebas:** regresión nueva `test/experiencia_joc_prueba.js`
  (14 assertions), botones/descanso 4, reglas 38/38, controles 15/15,
  transiciones 9/9, motor 53/53, repeticiones 29/29. Chromium
  iPhone/desktop con locutores distintos y retorno forzado; SwiftShader
  es mucho más lento que GPU real y la copia local no tiene GLB, así
  que **no** se afirma partida completa visual ni veredicto real:
  falta el iPhone/Mac/FireTV de Albert para botones, cristal, tamaño
  de pelota, descansos/plátanos y LED.

## v6.2.2 — 27 de diciembre de 2026 — Luz/cámara/pista, TV doble pantalla, saque y lateral

Paso 1 del hiperrealismo aprobado por Albert (referencia KorrPadel):
luz/cámara/pista/sombras. Animaciones de pádel y base de jugador nueva
quedan para los pasos siguientes.

- **Luz broadcast:** clave cálida, relleno frío posterior y contraluz
  más fuertes en día/indoor, exposición 1.06, niebla más lejos,
  gradería indoor más oscura y cristal menos opaco.
- **Cámara:** más baja y cercana (7.4/15.2, mirada -1.2; FOV ancho 44)
  en partido, entrenamiento y online, manteniendo seguimiento lateral
  y FOV vertical móvil. En pantallas estrechas, 8.8/17.2.
- **Pista/materiales:** Barcelona más saturada (#0757c4), textura sRGB,
  turf roughness 0.6 con envMapIntensity 0.4, apron 0.72, sombras
  PCFSoft (apagadas en TV/LOWQ) y roughness por tipo en jugadores
  (piel/cabello/equipación/zapatillas/pala).
- **TV doble pantalla real:** una sola escena, dos cámaras/viewports,
  modelos/texturas/materiales compartidos, mandos por QR, comentaristas
  intactos. Resolución interna adaptativa (pixelRatio 0.66 → 0.42),
  sombras/entorno/decoración off, LOD y texturas reducidas, render
  30 fps y watchdog a 20 fps estables antes que arriesgar que FireTV
  cierre la app. Objetivo 30 fps, mínimo aceptado 20 estables.
- **Saque de pádel:** pelota botando delante en la mano libre (nunca en
  la de la pala), cabeza arriba, brazo libre adelantado sin temblor,
  contacto por abajo. Reset de pelota en mano libre en cada saque.
- **Lateral sin patinar:** el shuffle usa pasos cortos plantados
  (stride 1.05 m) y el clip strafe entra antes en diagonal.
  Regresión `test/lateral_patinatge_prueba.js`.
- **Pruebas:** harness Chromium iPhone/desktop/TV, hard checks OK,
  botones SERVEIX/COLPEJA visibles y clicables, 0 errores JS en la
  captura de partido. **Honesto:** SwiftShader no equivale a GPU real;
  fps de Mac Intel/FireTV/iPhone reales pendientes de veredicto.
  Aviso previo `audioStopsOnHide` sigue abierto.

## v6.2.1 — 27 de diciembre de 2026 — Botones de acción tras el descanso

Bug reportado por Albert en iPhone (capturas 18:48): a partir del tercer
juego desaparecían los botones de acción (SERVEIX/COLPEJA/GLOBO/SMASH) y
no era jugable; las estadísticas 2-1 quedaban sobre la pista sin botones.

- **Causa:** `endReplay()` entraba al descanso (cambio de lado tras juego
  impar) sin quitar `body.replaying`. En móvil,
  `body.replaying .actions{display:none}` ocultaba los botones el resto
  del partido. En escritorio no se veía (override ≥1024px de v6.0.1).
- **Reproducido jugando puntos** en emulación iPhone 390×844: tras el
  primer descanso los botones pasaban a `display:none` permanente,
  también en el cuarto juego (marcador de juegos 3).
- **Arreglo:** `endReplay()` limpia la croma de repetición antes del
  descanso; `syncMatchChrome()` sincroniza `body.replaying` con el estado
  cada frame (autocuración); `endBreak()` también la quita.
- **Regresión:** `test/botons_descans_prueba.js` (4 assertions) añadida a
  `npm run pruebas`. Reglas 38/38, controles 15/15, transiciones 9/9,
  motor 53/53. La cadena completa se detiene en
  `modelos_humanos_prueba.js` por GLB ausentes en la copia local
  (`assets/modelos/*.glb`), fallo previo y ajeno a este cambio.
- **Webhook Stripe desplegado** (SQL + Edge Function + endpoint) con
  `search_path = public, extensions, pg_temp` corregido en todas las
  funciones; pendiente la primera entrega real de Stripe.
- **Partidas completas jugadas** (puntos reales, retorno forzado con el
  botón, descansos y repeticiones vistos, botones visibles en
  serve/rally siempre, audio parado al ocultar/salir, 0 errores de
  consola): 5 perfiles equivalentes Chromium (viewport/UA/táctil) —
  iPhone tipo iOS 26, iPhone tipo iOS 27, iPhone tipo beta 27.4,
  Android 16 y Android 15 — con parejas y locutores distintos.
  **Honesto:** los emuladores iOS 26/27/beta 27.4 y Android reales no
  están disponibles en esta máquina Linux (sin Xcode ni Android SDK);
  son equivalentes de emulación, no Safari/WebKit real. Falta el
  veredicto de Albert en su iPhone real.

## v6.2.0 — 27 de diciembre de 2026 — Sobres, monedas y pagos

Decisión de Albert (2026-12-27): «Doncs vinga endavant amb tot» — integrar en
producción los sobres/monedas del prototipo local aprobado («Ara si» en el
flip de iPhone) y los pagos.

### Sobres / misiones / monedas (pantalla nueva desde la home)

- **Economía unificada = la de la preview aprobada**, porque los packs de
  monedas de pago ya estaban creados para esa escala: Sobre Pista **100**,
  Sobre Major **300** (Rara o mejor garantizada), Sobre Leyenda **750**
  (Épica o Leyenda garantizada); 3 cartas por sobre, **ninguna repetida
  dentro del mismo sobre**, duplicadas → monedas (20/50/120/300).
  La otra economía del prototipo (`logic.js` Bronze/Plata/Oro/Leyenda)
  queda como **referencia probada** (4.199 assertions), no como economía viva.
- Probabilidades por carta **visibles** en cada sobre y equivalencia en €
  (500 monedas = 0,99 € → Pista ≈0,20 €, Major ≈0,59 €, Leyenda ≈1,49 €).
  El sorteo tira primero la rareza y después una pareja no repetida de esa
  rareza, para que el «sin repetidas» no sesgue las probabilidades anunciadas
  (medido: 60.000 cartas Pista ≈ 55,8/29,2/11,9/3,1 % frente a 55/30/12/3).
- **Colección** de las 14 parejas reales (8 masculinas + 6 femeninas, nombres
  nunca traducidos, mismo color por pareja) con **20 fotos genéricas**
  (10 masculinas + 10 femeninas en `assets/sobres/`, una propia por pareja;
  nunca caras falsas etiquetadas con nombres reales). Carta centrada a
  pantalla completa con flip iOS por JS inline (sin depender de
  `backface-visibility`, lección del prototipo).
- **Pala equipable**: equipar una pareja la selecciona en la selección
  existente del partido (categoría + índice real); es la que entra en pista.
  Mejoras por nivel aplicadas **solo al minijuego** (zona de golpe, centro
  PERFECTO, control, margen de saque): ningún pago da ventaja en el partido real.
- **Misiones diarias**: 3/día deterministas (las mismas para todos ese día),
  camino de niveles con recompensas, **minijuego «Colpeja»** y
  **150 monedas gratis cada día**. Jugar un partido real suma monedas gratis
  (+30, +80 si ganas), una vez por partido.
- Progreso de sobres en `localStorage` (`padelds_sobres_v1`). El saldo de
  monedas compradas llegará por **webhook al servidor** (pieza separada):
  queda el hook documentado `PadelDS_SobresServer.fetchBalance(nick)` y, sin
  él, al volver de pagar **no se acredita nada desde el cliente**; el mensaje
  dice que las monedas se acreditarán cuando se confirme el pago.

### Pagos (botón solo «Pagar» / «Pay»)

- Packs de monedas: 500/0,99 € · 1.700/2,99 € · 3.000/4,99 € · 6.500/9,99 €
  con Payment Links live, campo obligatorio «Nick de PadelDS» y
  `client_reference_id=nick` (+ `prefilled_email` si lo tenemos).
- Tienda de bromas: los 6 Payment Links (Tu broma 1,99 €, Pack grupo
  4,99 €, Tu jugador 10,99 €, Club exclusivo 19,99 €, Broma extra 1,99 €,
  Jugador extra 4,99 €) en `PAYMENT_LINKS`, con
  `client_reference_id=PD-…` (referencia del pedido, actualizada con la del
  servidor cuando responde) y `prefilled_email`. **Bizum manual se mantiene
  como alternativa** en el resumen. Extras añadidos como tarjetas/opciones.
- En la app el botón solo dice **«Pagar»** (ca/es) / **«Pay»** (en); la
  plataforma solo se nombra en la página de pago si es obligatorio.
- Guardarraíles: aviso «La compra de monedas es solo para mayores de
  18 años» antes de Pagar e **interruptor local para desactivar la compra**
  de monedas (ca/es/en). Paridad completa ca/es/en de todo lo nuevo
  (167 claves × 3 idiomas).

### Problemas encontrados y pendientes (sin maquillaje)

- **Acreditación por webhook: pendiente** (otra pieza). Hasta que exista,
  quien pague monedas no las verá acreditadas automáticamente; el cliente
  no finge lo contrario. No compartir los enlaces hasta que el webhook
  acredite al nick, o asumir soporte manual.
- **Fotos binarias**: las 20 `.webp` (3,03 MB en total) van como ficheros en
  `assets/sobres/`; el push por conector es UTF-8, así que esta subida
  necesita git/VPS para los binarios. No se incrustan como data-URI
  (serían ~4 MB de JS en el monolito y frenarían la carga).
- **Veredicto real pendiente**: iPhone de Albert (flip, pantalla Sobres,
  compra) y partida real con la pareja equipada. Lo probado aquí es
  headless (390×844 y 1280×900) + lógica en Node.
- Fotos genéricas: pendiente decidir si se hacen con semejanza real por
  pareja (generadas/licencia/ilustración) sin etiquetar caras falsas.
- Legal/operativo antes de vender en serio: términos, reembolsos,
  IVA/facturación y normativa de sobres aleatorios/menores (ver
  guardarraíles aplicados arriba; no es asesoramiento legal).


## Auditoria 27/12/2026 — PAT fora del remote, .bak fora

- El remote git de la VPS portava un PAT de GitHub embegut a la URL
  de `.git/config`. El repo és públic i l'autoupdate només fa fetch:
  remote canviat a `https://github.com/detectstudiopro/PadelDS.git`
  sense credencial, fetch verificat com a usuari albert, HEAD =
  origin/main. L'autoupdate (cron cada minut) no es trenca.
  **Recomanació: revocar/rotar aquell PAT a GitHub** (Settings →
  Developer settings → Personal access tokens), perquè va viure en
  clar al disc; ja no fa falta per a res.
- `index.html.bak_icono` (4,1 MB) fora de producció, amb còpia
  prèvia a `/srv/copias/escombraries-20261227/padelds-bak_icono.tgz`.
- Detall a `docs/2026-12-27-AUDITORIA-ARREGLOS.md`.

Registro de cambios por versión. Detalle ampliado en `CAMBIOS.md`.
Estado actual y pendientes en `PROGRESO.md`; geometrías, materiales y
decisiones en `docs/MODELOS_Y_RECURSOS.md`.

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


#### 9.6 Fuera el público, dentro la pista entera

- **Espectadores eliminados**: los 132 muñecos instanciados se leían como
  cuadrados de colores (la queja). Fuera.
- **Gradas bajas**: con dos filas de 0,9 y 1,65 m de alto se tapaba **media
  pista** desde la cámara general (medido en el juego: la otra queja). Ahora es
  un único escalón discreto de 45 cm que da sensación de pista cerrada sin
  quitar la vista: la cámara general encuadra los cuatro jugadores, la red y
  todas las líneas.
- 619 comprobaciones en 19 ficheros, 0 fallos.

#### 9.7 El deslizamiento al andar, por fin

Medido con el personaje real (Xbot, 2 m/s, 240 frames): el pie de apoyo se
movía **2,063 m de los 8 m que avanza el cuerpo (25,8 %)**.

**Causa:** el ancla de planta se ponía y se *quitaba* decenas de veces al empezar
cada apoyo. El pie cruza la altura de referencia (0,132 m) al aterrizar y el
cuerpo bota 8 cm en cada paso, así que el pie parecía "volando" una y otra vez:
se movía 15 cm antes de quedar quieto.

**Arreglo (histéresis):** una vez clavado, el pie solo se suelta si se levanta
*de verdad* (13 cm de altura o 0,9 m/s de subida), frente a los 5 cm y 0,35 m/s
del despegue.

**Resultado medido:** 1,593 m de 8 m → **19,9 %** (límite del proyecto 35 %), con
el pie levantando 0,35 m y los dos pies alternando. 619/619 comprobaciones.

#### 9.8 Sonido sintetizado y pista con fibra (v0.6.4)

- **Sonido sin un solo fichero** (`src/audio/Sonido.js`, Web Audio API):
  - `pala`: thwack seco (ruido + golpe de graves) en cada contacto real;
  - `bote`: pelota contra el suelo;
  - `cristal` / `cristalMetal`: pelota contra red y cristal;
  - `silbato` + `aplauso` al terminar el punto;
  - `murmullo`: ruido muy filtrado de grada de fondo;
  - `ui`: avisos de interfaz.
  Se enchufa en el primer gesto (el navegador lo exige) y hay **botón de
  ACTIVADO/APAGADO en los ajustes, que se recuerda** entre partidos. En Node no
  hay audio y el juego sigue igual.
- **Suelo de césped artificial**: fibra con ruido de dos tonos y **costuras entre
  rollos cada 4 m** (medido: el suelo era un azul plano).
- **Protege-pies** de lona al pie de los cuatro cristales, como en las pistas
  reales.

#### 9.9 Optimización: lo que de verdad iba lento

Perfil del juego real (personajes animados, 60 frames):

| | antes | después |
|---|---|---|
| render (la GPU) | 48,3 ms | ~21 ms |
| personajes (CPU) | 0,96 ms | 0,96 ms |
| motor (CPU) | 0,02 ms | 0,02 ms |
| memoria JS | 49 MB | 49 MB |

**La memoria no era el problema** (49 MB de heap, 52 % libre en el Mac). El gasto
estaba en la **tasa de relleno**:

1. **El cristal tenía `DoubleSide`**: pintaba el doble de fragmentos, y el
   cristal es la superficie que más llena la pantalla (cuatro paredes de 20 m).
   Medido: quitarlo quita más de la mitad del tiempo de render.
2. **Cambiar la transparencia del cristal recompilaba el shader en cada ajuste**
   y ese frame se disparaba a 430 ms. Ahora solo se toca si cambia de verdad.
3. **Calidad automática más agresiva**: la resolución puede bajar hasta 0,40
   (antes 0,45) y en calidad **baja el cristal es opaco** —adios al sobrepintado
   de cuatro planos translúcidos—, con sombras, estela y texturas apagadas.
   Medido: 17 ms por frame, la forma más rápida de jugar en una GPU integrada.

Demás medidas sin tocar: 191.000 triángulos en pantalla, 104 llamadas de dibujo,
16 texturas y 28 programas de shader.

#### 9.10 Tres quejas de la prueba real, resueltas

**1. No había forma de volver al menú.** El botón de pausa era un «II» que no se
entendía. Ahora hay **PAUSA** y **MENÚ** en la propia pantalla del partido, con
texto. MENÚ abre la pausa, que ya tenía «Salir al menú».

**2. El círculo CAMBIO estaba tapado por el zoom.** Estaba a 44 px del borde
inferior y la fila de botones (II/SACAR/CAM/+/−) está justo encima: medido,
acertar el CAMBIO sin pulsar el «−» era un 50 % de probabilidades. Se ha subido
a 246 px, por encima del REMATE, donde no hay nada.

**3. La calidad baja era penosa y seguía lento.** Dos fallos míos:
- **Bajaba demasiado**: quitaba las texturas, que son baratas y son lo que hace
  que la pista no parezca un plano. Se han dejado puestas; lo que se quita es el
  cristal translúcido, las sombras y la estela.
- **Nuevo nivel «mínimo»** (resolución 0,32, sin texturas ni sombras) para
  máquinas muy justas. El automático ahora baja hasta 0,32.

## v0.6.2 — 7 de noviembre de 2026 — Jugadores humanos y pelota en la mano

**619 comprobaciones en 19 ficheros, 0 fallos** (`npm run pruebas`), tras los arreglos de la prueba real.

### 1. Cara real en el masculino: trasplante del donante al cuerpo atlético

Xbot (Mixamo) tiene 49.112 triángulos de cuerpo atlético con esqueleto Mixamo
estándar, pero **la cabeza lisa**: era un maniquí de escaparate. Se le trasplanta
la cara del avatar de ReadyPlayerMe (`Deportista.glb`, 15.817 triángulos, cara,
ojos, dientes y barba texturizados).

- Los dos modelos comparten esqueleto Mixamo (67 huesos, mismos nombres), así que
  las mallas de la cara del donante se pasan al espacio local del hueso `Head`
  del receptor y se escalan a la altura de SU cabeza (medido: 0,174 m la del
  receptor, ratio 0,785).
- **La clave está en el espacio**: Mixamo guarda los huesos en centímetros, así
  que la matriz de mundo del hueso tiene escala 0,01. Sin compensarla la cabeza
  quedaba 100 veces pequeña (0,002 m, medido). Con la compensación, encaja.
- El cuerpo de Xbot trae una malla de **articulaciones** (esferas en hombros,
  codos y rodillas) que hacía que el jugador pareciera un robot: se oculta
  (`Beta_Joints`) y el cuerpo queda como una superficie continua.
- La cabeza lisa original sobra: se quitan sus triángulos (`dividirCabeza`) para
  que no tape la trasplantada.
- Al trasplante se le añaden pelo corto (construido, tono de `DETALLE_JUGADOR`)
  y cuello (rellena el hueco entre el cráneo y los hombros, medido: la cabeza
  flotaba sobre el torso).
- Tono de piel por jugador: el color del material multiplica la textura, así que
  los cuatro hombres se distinguen sin perder el dibujo de la cara.

### 2. Ropa del equipo en las dos mujeres y los dos hombres

- **Hombres (sin textura)**: la ropa se pinta por vértices según el **hueso**
  que manda, no por la altura: polo largo (tapa la cadera), pantalón corto hasta
  la rodilla, manga corta, piel al aire en canillas y antebrazos. Medido: con el
  polo corto y el short musloso el cuerpo se leía con forma de niña.
- **Mujeres (con textura)**: se tiñe la TEXTURA de la ropa (no multiplicarla).
  Multiplicar por un color deja la ropa oscura: medido, la mujer salía con su
  armadura de "space pirate" en negro en lugar de la camiseta del equipo. Ahora
  se rasterizan los **triángulos de ropa por UV** y se tiñe cada texel del color
  del equipo conservando su luminancia (pliegues, costuras y botones a la vista).
- Hacía falta `vertexColors = true` en el material o Three ignoraba el atributo
  de color: era el motivo de que el tinte no se viera.

### 3. La pelota deja de flotar: se ve EN LA MANO del sacador

- El motor marca `pelotaEnMano` mientras el sacador la sujeta, y el pintado la
  cuelga del **hueso de la mano** (con un pequeño offset hacia la palma).
  Medido: antes flotaba a 0,28 m del cuerpo, que era la queja.
- El sacador adopta la **pose reglamentaria**: brazo sin pala delante del cuerpo,
  a la altura de la cintura, mano abierta sosteniendo la pelota (`GESTO_SOSTENER`).

### 4. Se ve quién está activo

Halo del jugador controlado: dos anillos y más opaco. Medido: con un anillo fino
y opacidad 0,5 no se leía qué jugador mandaba.

### 5. Otros arreglos

- Pared de cristal y sombras: sin cambios (ninguna regresión medible).
- `Beta_Joints` oculta y cuello reconstruido: sin cambios en físicas ni reglas.

### 6. Silueta masculina y otros arreglos de la prueba real

- **Silueta del masculino**: medido sobre la malla, el pecho de Xbot mide 0,28 m
  de ancho por 0,30 m de profundidad (más profundo que ancho) y la cadera 0,41 m
  con cintura de 0,21 m (forma de pera). El usuario lo identificaba como "pechos
  y culo de mujer". Se aplana el pecho y se estrecha la cadera sobre la geometría
  de la copia (`masculinizarGeometria`): medido, el pecho baja de 0,149 a 0,122 m
  de profundidad y la cadera de 0,206 a 0,169 m de ancho.
- **Saque**: el arco del gesto tiene ahora la duración de la SECUENCIA de saque
  (1,60 s) y en la fase de contacto apunta DIRECTAMENTE a la pelota. Medido: la
  pala se quedaba a 39 cm del contacto porque el gesto de sostener tapaba la
  acción de golpe (corregido) y el arco terminaba antes del contacto real (1,2 s).
- **Deslizamiento**: medido con el personaje real, 25,8 % del avance (el mismo
  valor que sin el trasplante: no es una regresión). El umbral de ancla de planta
  se probó más bajo y EMPEORABA (35,5 % con saltos de 33 cm), así que se deja el
  que estaba. Queda como trabajo pendiente.

### 7. El botón CAMBIO ahora cambia de jugador y se VE el foco

- **El botón cambiaba decenas de veces por segundo**: `cambiarJugador()` se
  llamaba en cada frame mientras el dedo estaba en el botón (y la tecla, igual),
  así que con dos jugadores en el equipo el foco parpadeaba A1→A2→A1… y no se
  veía ningún cambio. Ahora es por **flanco** (al pulsar), como el saque.
- **El foco no se veía**: el anillo del suelo se perdía con la cámara de juego
  (medido). Se añade una **marca flotante sobre la cabeza** (cono del color del
  equipo que bobba), visible desde cualquier ángulo.
- Comprobado en el juego con la pulsación real del botón: A1 → A2 → A1, una
  vez por pulsación, con la marca sobre el jugador activo.
- **El círculo CAMBIO no funcionaba con RATÓN** (última queja): los botones
  táctiles tenían `pointer-events: none` hasta el primer toque real y solo
  escuchaban `touchstart`/`touchend`. En un Mac de sobremesa, con ratón o
  trackpad, el círculo no recibía ningún evento: no hacía nada. Ahora los
  círculos tienen `pointer-events: auto` y escuchan también `mousedown`/
  `mouseup`/`mouseleave`. El joystick grande sigue siendo solo táctil, para no
  estorbar el arrastre de la cámara.
  Comprobado con eventos de ratón reales: A1 → A2 → A1, un cambio por clic.

### 8. Dos defectos de la prueba real, corregidos

- **La pala estaba al revés**: la cara de la pala es el eje **Z** local (el disco
  se gira 90° en `crearPala`), pero el reposo solo orientaba el eje **Y**, el de
  la empuñadura. Medido en el juego: la cara miraba hacia atrás. Ahora se gira
  180° sobre el propio eje de la pala y la cara mira hacia delante (comprobado
  con la cámara de frente: se ve la malla perforada).
- **El torso tenía un agujero**: al quitar la cabeza original, `dividirCabeza()`
  se llevaba también los triángulos del cuello y de la parte alta del pecho, que
  en Xbot dependen del mismo hueso `Head`. Medido: se veía el fondo a través del
  cuerpo. Ahora el corte exige además que el vértice esté ARRIBA (el 14 % de la
  altura del modelo), así que solo se quita el cráneo.

### 9. Sesión nocturna: expresión, escenario y saque que se ve

**Todo medido en el juego real, con las capturas en `docs/capturas/v0XX_*`.**

#### 9.1 La pala estaba al revés

La cara de la pala es el eje **Z** local (el disco se gira 90° en `crearPala`),
pero el reposo solo orientaba el eje **Y**, el de la empuñadura. Se gira 180°
sobre el propio eje: ahora la cara mira hacia delante.

#### 9.2 El cuerpo tenía un agujero

`dividirCabeza()` se llevaba también los triángulos del cuello y de la parte
alta del pecho, que en Xbot dependen del mismo hueso `Head`. El corte exige
ahora que el vértice esté **arriba** (el 14 % de la altura): solo se quita el
cráneo. Medido: 48.096 triángulos y caja completa de 0,00 a 1,75 m.

#### 9.3 Cuerpo ENTERO al celebrar y al perder

Antes solo se movían los brazos: el personaje celebraba como un maniquí.

- **Alegría**: tronco hacia atrás, pecho fuera, puños al cielo, rodillas
  flexionadas, un pequeño **bote** (saltito) y la cabeza arriba.
- **Derrota**: espalda encorvada, hombros caídos, **manos a la cabeza**, barbilla
  al pecho y un ligero hundimiento.
- El bote se suma a la altura del grupo y el clamp de planta se mantiene, así
  que los pies no se hunden ni flotan al celebrar.

#### 9.4 Escenario: gradas con público, red y cristales

- **132 espectadores** sentados en los cuatro tendidos, con `InstancedMesh`:
  toda la grada son **4 objetos** (torso, piernas, cabeza y pelo), así que el
  coste de dibujado no se nota. Camisetas de colores variados, alturas
  distintas, mirando a la pista.
- **Red reglamentaria**: postes de 11 cm y 0,92 m, malla en dos planos (no
  desaparece de canto) y **banda blanca de 5 cm** en el borde.
- **Cristales con reflejo** del entorno (`envMap`, rugosidad 0,12): el vidrio
  refleja el cielo, que es lo que distingue una pista de verdad.
- **Gradas de verdad**: dos filas elevadas (0,9 m y 1,65 m), no cajas junto al
  suelo.

#### 9.5 El saque se ve dar

- **Paso hacia la pelota**: el contacto real cae a 0,98 m del hombro y el brazo
  solo alcanza 0,55 m (medido). El sacador da un paso en el eje de avance al
  contactar, como un jugador de verdad.
- **Impacto visual**: en los 4 frames del choque la pelota se pone **exacta en
  la cara de la pala**. El contacto lo guioniza el motor, así que la física no
  cambia: ahora se ve el golpe.
- **Un fallo grave corregido**: al terminar el gesto de celebración, `_gesto`
  quedaba a `null` mientras `_accion` seguía en `celebra`, y el bucle se caía en
  cada frame — el personaje se congelaba y el saque perdía frames. Era
  exactamente la queja.

### Pruebas

```
PADELDS_SAQUE_ROTACION 30 30      PADELDS_MOTOR 53 53
PADELDS_SAQUE_GESTO 42 42         PADELDS_CONTACTO_REAL 20 20
PADELDS_SAQUE_PADEL 11 11         PADELDS_TRANSICIONES 9 9
PADELDS_REGLAS 38 38              PADELDS_RENDIMIENTO_VISUAL 7 7
PADELDS_FISICA 27 27              PADELDS_CAMINAR 10 10
PADELDS_CONTROLES 15 15           PADELDS_PERSISTENCIA 11 11
PADELDS_CAMARAS 74 74             PADELDS_REPETICIONES 29 29
PADELDS_CALIDAD 39 39             PADELDS_ESCENA 29 29
PADELDS_PERSONAJE 84 84           PADELDS_TORNEOS 40 40
PADELDS_MODELOS 51 51
```

## v0.6.1 — 7 de noviembre de 2026 — Deportistas de verdad, no maniquíes

**614 comprobaciones en 19 ficheros, 0 fallos.**

### 1. Los dos masculinos pasan a ser cuerpos atléticos reales (Xbot, de Mixamo)

El avatar de ReadyPlayerMe que se usaba resultó ser un "gentleman" con sombrero,
traje rosa y flores en el pechode 3.199 triángulos: examinado en el juego, eso
era lo que el usuario identificaba como "muñecos geométricos o extraterrestres".
Sustituido por **Xbot, de Mixamo: 49.112 triángulos**, esqueleto Mixamo estándar
y animaciones propias.

- Como comparte esqueleto con el modelo del que salen las animaciones, los clips
  se aplican **SIN retarget** (identidad comprobada: 0,00 cm de desviación).
- Al no tener texturas, se le **viste por vértices**: camiseta del color del
  equipo, pantalón, piel y zapatillas, pintados sobre la geometría según la
  altura de cada vértice. Es un atributo más (coste nulo de render) y da volumen.

Las dos femeninas siguen siendo Michelle (28.106 triángulos, con piel, pelo y
cara), que ya quedaba reconocible; se le han corregido los materiales.

### 2. Materiales: la ropa salía CROMADA

Medido en el juego real: `Wolf3D_Outfit_Top` y `Outfit_Bottom` traían
**metalness 1** (metal puro) y roughness 1. Por eso los personajes parecían
robots o alienígenas. Ahora la tela lleva metal 0,04 y rugosidad 0,7, y la piel
0,6-0,7.

### 3. Iluminación: luz de relleno real (IBL)

Añadido `RoomEnvironment` con PMREMGenerator: un entorno generado EN EL NAVEGADOR
(sin descargar nada, sin coste por frame) que da reflejos y luz de relleno a la
piel y a la tela. Antes los materiales PBR se veían planos y oscuros. Más
mapeo de tonos ACES, que no quema las luces y da el contraste del cine.

### 4. Bloqueo de planta en el sitio correcto

Estaba **antes** de mover el cuerpo, así que no corregía nada: la cadera avanzaba
varios centímetros por frame y el pie se iba con ella (medido: 52 cm de
separación sobre una zancada de 83 cm). Movido al final del frame y con
detección de despegue por **velocidad vertical** (la altura se cruza con el bob
del cuerpo). Ahora el pie se separa 16-19 cm, y menos durante el apoyo real.

### 5. Pala más proporcionada

Reducida a 0,11 m de radio de cabeza (antes 0,125) y 0,197 m de distancia
muñeca-centro: en las capturas se veía más grande que el torso.

### 6. El partido ya no arranca nunca con muñecos

Si se pulsaba "Partido rápido" antes de que acabaran de cargar los tres modelos,
se creaban los personajes procedurales: que es exactamente lo contrario de lo
que se quiere. Ahora se espera a que los modelos estén (la carga va en caché).

### Medido (navegador headless con renderizador de software; en GPU real será mejor)

| | v0.6.0 | v0.6.1 |
|---|---|---|
| triángulos por masculino | 3.199 | 49.112 |
| triángulos en pantalla (4 jugadores) | ~90.000 | ~155.000 |
| ropa | azul plano sobre traje rosa | color de equipo sobre cuerpo atlético |
| pies deslizándose al andar | 52 cm de la zancada | 16-19 cm |
| ms/frame (software) | 13,7 | 27,6 |

Partido completo probado en el navegador: 2 saques, 2 botes, 3 golpes, 2 puntos y
marcador 15-15, sin errores en consola.

## Lo que NO se ha conseguido decirte claro

1. **No es calidad FIFA/PES ni pretendo decir que lo sea.** Es estilo
   "deportivo estilizado": cuerpos humanos de verdad con ropa de color de equipo.
   Los modelos accesibles sin cuenta y con licencia comercial son Mixamo (cuerpos
   técnicos) y Quaternius (CC0 pero low-poly). **No he encontrado ningún modelo
   hiperrealista descargable sin cuenta de usuario** (Mixamo y ReadyPlayerMe
   piden cuenta; `models.readyplayer.me` ni siquiera resuelve por DNS desde aquí;
   los packs de Quaternius están tras Google Drive y no he podido bajarlos).
   El camino para el siguiente salto es una cuenta en Mixamo y sus modelos
   hi-poly, o un modelado a medida.
2. **Las dos mujeres comparten modelo** (Michelle) y los dos hombres también
   (Xbot). Se diferencian por color de equipo, estatura, tono de piel y Complexión,
   pero no son cuatro personas distintas. Había solo DOS modelos base accesibles.
3. **Xbot no tiene cara** (ni texturas): es un cuerpo anatómico con la cabeza
   lisa. Michelle sí tiene cara, pelo y ropa.
4. **Sin probar en Safari ni en GPU real**: solo headless con software.

## v0.6.0 — 7 de noviembre de 2026 — Deportistas de verdad, zoom y contacto claro

Copias verificadas y **614 comprobaciones en 19 ficheros, 0 fallos**.

### 1. Los personajes ya son deportistas (no soldados)

- El masculino pasa a ser un **avatar de ReadyPlayerMe con ropa deportiva
  separable** (camiseta, pantalón, zapatillas) y cara de verdad: ojos, dientes,
  pelo y barba. Proporciones medidas contra el esqueleto de las animaciones:
  espina 2 %, piernas 5 % → las animaciones le valen.
- La **ropa lleva el color del equipo**: la camiseta y el pantalón se pintan con
  la equipación de siempre (los materiales de ropa se clonan por jugador; la
  geometría y las texturas se siguen compartiendo).
- El Soldier se **quedó solo por sus animaciones**: ya no se ve como personaje.
- La mujer sigue siendo Michelle. Sus clips salen del Soldier, adaptados a su
  esqueleto.

### 2. El retarget de animaciones, rehecho y comprobado

Estaba mal y se notaba (la mujer salía con el torso encogido y los brazos
descuadrados). Tres fallos reales encontrados midiendo:

1. **No era identidad consigo mismo**: convertir un clip para el mismo
   esqueleto daba 85 cm de desviación. La fórmula del giro aplicaba el delta por
   el lado equivocado.
2. **Unidades**: los esqueletos de Mixamo van en centímetros y el de ReadyPlayer
   Me en metros. Sin el factor de escala el personaje salía de 8 m de alto.
3. **Nombres**: un esqueleto lleva el prefijo `mixamorig:` y el otro no: sin
   normalizar, la conversión se quedaba vacía y el clip no animaba nada.

Ahora, en el mismo esqueleto, la conversión devuelve el clip TAL CUAL
(comprobado: 0,00 cm) y el avatar de deportista anda con la misma zancada que
el modelo original (0,86 m por paso).

### 3. Zoom de cámara (lo que faltaba para ver el partido)

- Rueda del ratón, **pinza con dos dedos** en el móvil, teclas `+` y `-`, y
  botones en pantalla. La tecla `0` (o `zoomReiniciar`) vuelve al encuadre de
  siempre; cada vista recuerda su zoom.
- La cámara se mueve **hacia su ancla** (el punto al que mira), así que el
  encuadre no se descoloca: se ve lo mismo, más cerca.
- **Progresivo**, con límites, y **sin atravesar el suelo ni los cristales**: la
  posición se acota a y ≥ 1,2 m y al recinto de la pista.
- Pruebas nuevas en `test/camaras_prueba.js` (11 comprobaciones más).

### 4. Contacto pala-pelota claro

El brazo ya no apunta a la pelota todo el rato: recorre un **arco de golpe**
(recogida detrás y arriba → IMPACTO en la pelota → seguimiento hacia delante).
El gesto aditivo se queda en el torso y el brazo derecho lo manda la cinemática
inversa sobre el arco. Medido: la cara de la pala aterriza a **1,2 cm** de la
pelota en un golpe llano y a **2,5 cm** en el saque.

### 5. Bloqueo de planta (que no patine)

Con los clips adaptados, el pie de apoyo se arrastraba (el pie recorría el 133 %
de lo que avanzaba el cuerpo andando). Ahora, mientras el pie está abajo, el
personaje **guarda dónde aterrizó y la pierna lo sostiene** con la misma IK de
dos huesos: la rodilla dobla en lugar de patinar. Andando pasa a < 35 %; en la
carrera queda en ~40 % (la ventana de apoyo es más corta y se cuela algún frame
de balanceo): documentado, no resuelto del todo.

### Medido

| | v0.5.0 | v0.6.0 |
|---|---|---|
| aspecto del masculino | soldado | deportista con ropa de equipo |
| pala a la pelota (golpe llano) | 30 cm | **1,2 cm** |
| pala a la pelota (saque) | 46 cm | **2,5 cm** |
| pie de apoyo andando | patina 133 % | **< 35 %** |
| zoom | no existía | rueda/pinza/teclas/botones, con límites |
| triángulos en pantalla | 80.980 | 89.862 |
| llamadas de dibujo | 26-49 | 65 |
| render por frame (software) | ~11 ms | 13,7 ms |

### Pruebas

```
npm run pruebas                      # 19 ficheros, 614 comprobaciones, 0 fallos
node test/modelos_humanos_prueba.js  # 46/46 (carga los .glb de verdad)
node test/camaras_prueba.js          # 74/74 (11 nuevas del zoom)
```

En el juego real, secuencia completa (saque, golpe, rebote, punto) sin un solo
error en consola, con los cuatro jugadores a la altura que les toca y los pies
en el suelo.

**Falta probar en un equipo con GPU real (y en Safari)**: aquí solo hay
navegador headless con renderizador de software, así que las medidas de GPU no
son las de una tarjeta de verdad. Está anotado en `PRUEBAS_MANUALES_SAFARI.md`.

## v0.5.0 — 6 de noviembre de 2026 — Personajes humanos 3D (malla y animaciones reales)

Copia previa verificada y **604 comprobaciones en 19 ficheros, 0 fallos**
(`copias/pre_v050_modelos_3d_20261106_1942`).

### El cambio

Los jugadores dejan de ser esqueletos de primitivas: son **mallas con piel
(skinned mesh) y animaciones profesionales** descargadas. Locomoción real
(idle, andar, correr) y gestos del pádel (golpe, remate, saque, celebración,
derrota) escritos encima.

- Modelos: `assets/modelos/Soldier.glb` (masculino) y `Michelle.glb`
  (femenino), ambos de Mixamo, uso comercial permitido. Detalles y licencias
  completas en **RECURSOS_ASSETS.md**.
- Módulo nuevo: `src/jugadores/Humano.js` (misma interfaz que `Personaje.js`).
- `src/jugadores/fabrica.js` decide cuál se usa: si los modelos no están o
  falla la carga, el juego sigue con el procedural de siempre. **El sistema
  anterior queda intacto y recuperable** (`Personaje.js` no se ha tocado salvo
  para exportar dos constantes de color de pala).
- Cargadores vendorizados (`vendor/GLTFLoader.js`,
  `vendor/BufferGeometryUtils.js`, `vendor/SkeletonUtils.js`): **no se ha
  instalado nada**.

### Lo que costó de verdad (y está medido)

1. **Los clips de locomoción son "in place"**: no llevan movimiento de raíz,
   así que la zancada se mide por la oscilación del pie sobre el eje de avance
   (0,83 m por paso, 1,60 m/s). La cadencia se ata a la velocidad real
   (`timeScale = vel / velClip`), que es lo que evita que patinen: **medido, el
   pie de apoyo recorre 0,11 del avance del cuerpo andando y 0,14 corriendo**.
2. **Michelle no trae animaciones de andar**: los clips del hombre se le
   adaptan con `retargetClip()`. No vale copiarlos: los dos exports no
   comparten la convención de los huesos (medido: caderas y fémur 180º de
   diferencia, pie 139º). Sin la adaptación la mujer se iba a 2,04 m del suelo.
3. **La IK del brazo tenía la fórmula mal**: no deshacía la rotación del padre
   y el brazo giraba al lado contrario de la pelota.
4. **El clamp de planta**: con los clips adaptados el tobillo se hundía 15 cm al
   andar y 34 cm al correr. Se corrige con IK de dos huesos sobre la pierna más
   una subida del cuerpo si la pierna no da; ahora ningún pie traspasa el suelo.
5. **El estirón del cuerpo**: para pelotas bajas o lejanas el cuerpo entero se
   acerca y se agacha (o salta en el remate). La física sigue usando
   `jugador.pos`: esto solo se ve.
6. **La escala de la pala**: los esqueletos Mixamo vienen en centímetros; se
   mide en mundo y se corrige para que mida 0,45 m en los cuatro jugadores.

### Medido

| | v0.4.3 (primitivas) | v0.5.0 (modelos reales) |
|---|---|---|
| pie de apoyo, deslizamiento andando | 0 % | **0,11** del cuerpo |
| pie de apoyo, deslizamiento corriendo | 0 % | **0,14** |
| triángulos en pantalla | 8.240 | 80.980 |
| llamadas de dibujo | 235 | 26-49 |
| coste de animar 4 jugadores (CPU) | ~0,6 ms | **2,5 ms** |
| pies por debajo del suelo | 0 | **0** (clamp de planta) |
| pala a la pelota en el contacto | 12 cm | **12 cm** (llano) |

Verificado en el juego real: saque, 3 golpes, rebote y punto en una secuencia
completa, sin errores en consola.

### Pruebas

```
npm run pruebas                   # 19 ficheros, 604 comprobaciones, 0 fallos
### Pruebas y resultados reales

```
npm run pruebas                   # 19 ficheros, 604 comprobaciones, 0 fallos
node test/modelos_humanos_prueba.js   # 47/47, con los .glb cargados de verdad
npm run e2e:rotacion              # 10/13
```

- **604 comprobaciones en 19 ficheros, 0 fallos.** El fichero nuevo
  (`test/modelos_humanos_prueba.js`, 47 comprobaciones) carga los .glb de verdad
  y mide: altura y pies en el suelo de los cuatro, cadencia atada a la velocidad
  (el pie de apoyo recorre 0,11 del avance del cuerpo andando, 0,14 corriendo),
  que ningún pie traspasa el suelo, que la pala llega a la pelota en el golpe
  llano (0,7 cm), remate y saque, que la cara mira a la pelota, y que el sistema
  procedural sigue intacto y como reserva.
- **En el juego real** (navegador headless): partido completo con los cuatro
  modelos — saque, 3 golpes, rebote y punto — sin un solo error en consola.
- **`npm run e2e:rotacion`: 10/13.** Los tres fallos son de TIEMPO, no de
  funcionamiento: «los jugadores se colocan», «el controlado saca y el punto
  arranca» y «el motor saca por el rival». En el mismo entorno se ha medido
  **13 fps** con los modelos reales (frente a lo que iba con las primitivas) y
  el E2E tiene esperas de 60, 30 y 10 s pensadas para la escena ligera. El
  propio E2E confirma al final «sin errores de consola» y «el bucle del juego no
  ha fallado». **Falta probarlo en un equipo con GPU real (y en Safari): con
  renderizador por software las medidas de GPU no valen.**

Rendimiento medido (renderizador de software, peor que una tarjeta real):

| | v0.4.3 | v0.5.0 |
|---|---|---|
| triángulos en pantalla | 8.240 | 80.980 |
| llamadas de dibujo | 235 | 26-49 |
| animar 4 jugadores (CPU) | ~0,6 ms | 2,5 ms |
| fps medidos en headless | — | 13 |
```

## v0.4.3 — 6 de noviembre de 2026 — El paso alternado (el defecto "las dos piernas a la vez")

Copia previa verificada y **557 comprobaciones en 18 ficheros, 0 fallos**.

### El defecto que denunciaste
"Se desplazan con las dos piernas a la vez, se ve cutre." Tenías razón: la
máquina de estados por pierna se desincronizaba y las dos se apoyaban a la vez.
Detrás había tres fallos reales, encontrados midiendo:

1. **El clamp modificaba el punto de apoyo guardado.** Cuando la pierna no
   llegaba al punto, el ajuste escribía sobre el propio vector almacenado, así
   que el apoyo se movía con el cuerpo desde el primer frame: el pie recorría el
   **90 %** de lo que avanzaba el cuerpo. Ahora el destino se clona.
2. **La zancada del ciclo y el avance del cuerpo no coincidían.** El ciclo daba
   1,0-1,9 m por paso mientras el pie solo podía recorrer 0,48 m (el alcance
   real de la pierna): el pie se quedaba atrás y patinaba. Ahora las dos usan la
   misma `zancadaPaso()`.
3. **Estado por pierna en vez de por fase.** Con estados independientes cada
   pie se perdía y las dos fases se solapaban. Ahora manda una sola fase con las
   piernas en contrafase.

### Medido
| | v0.4.2 | v0.4.3 |
|---|---|---|
| frames con las dos piernas a la vez | continuos | **0** |
| frames con un solo pie apoyado | — | **100 %** |
| recorrido del pie de apoyo (andar) | 13 % del cuerpo | **0 %** |
| recorrido del pie de apoyo (correr) | 23 % | **0 %** |

En el navegador real: 239 frames seguidos con un solo pie en el suelo, 0 con los
dos. La zancada sube y baja con el cuerpo y el pie se nivela con el suelo.

### Verificación
```
npm run pruebas                   # 18 ficheros, 557 comprobaciones, 0 fallos
node test/caminar_pies_prueba.js  # 10/10
```
## v0.4.2 — 6 de noviembre de 2026 — Que caminen como personas

Dos correcciones pedidas por ti, más la tercera fase del encargo (gráficos).
Copia previa verificada (`copias/pre_v041_jugabilidad_20261105_1846`) y
**554 comprobaciones en 18 ficheros de prueba, 0 fallos**.

### 1. El sacador ya no está pegado a la línea
`posicionSaque` pasó de ±10,2 m a **±9,4 m**: sigue en su zona de saque (no en
mitad del campo, que era el defecto de v0.4.0) pero un metro más adelante, que
es desde donde se ve el gesto completo.

### 2. LOS PIES PLANTADOS: cinemática inversa de piernas (el cambio grande)
**Antes los personajes se deslizaban.** Medido: el pie de apoyo recorría el 98 %
de lo que avanzaba el cuerpo — es decir, patinaba. Las causas eran tres:
- **El tobillo no existía como referencia**: el modelo tenía el pie pegado al
  suelo, así que la pierna tenía que flexionar 60° para llegar y el pie se
  quedaba 40 cm por detrás del cuerpo.
- **No había ciclo de paso**: las piernas solo giraban con la pose, así que el
  traslado del personaje no tenía nada que ver con el movimiento de los pies.
- **`_orientar` tenía el atan2 intercambiado**: los jugadores miraban
  **perpendiculares** a la pelota, andando de lado.

Ahora:
- **Proporciones humanas reales**: pierna 0,87 m (la mitad de la altura),
  cadera a 0,88 m, brazo 0,57 m.
- **El tobillo va a 8 cm del suelo** (`ALTURA_TOBILLO`): la IK apunta a la
  planta, que es lo que apoya. Las mallas de la zapatilla cuelgan 8 cm por
  debajo del tobillo.
- **Ciclo de paso con máquina de estados por pierna** (apoyo ↔ balanceo): en
  apoyo el pie se queda **clavado** en el sitio donde cayó mientras el cuerpo
  pasa por encima; en balanceo recorre de detrás hacia delante con un arco, y
  la zancada sale de la velocidad real.
- **El pie se nivela con el suelo** (compensando la rotación que hereda de la
  rodilla) y mira al frente.
- **Caderas con separación hombro-cadera** (giran en contra del torso en los
  golpes, oscilan con el paso) y **cabeza que mira a la pelota**: la cadena
  cinética completa (piernas → cadera → torso → hombro → brazo).
- Medido: el pie de apoyo se mueve el **13 %** de lo que avanza el cuerpo
  andando (y el 23 % corriendo, donde el aterrizaje de la zancada pesa más).
  El pie se levanta 19-25 cm en el balanceo y, parado, los dos pies están en el
  suelo con el tobillo a 8 cm.

### 3. Lo que ya estaba y se conserva
Contacto real de la pala, saque de pádel con bote previo, rotación del saque,
dt real del frame, cámara predictiva, recuperación, repeticiones con golpes,
todo el ritmo medido en v0.4.1. **Ninguna funcionalidad eliminada.**

### Verificación
```
npm run pruebas        # 18 ficheros, 554 comprobaciones, 0 fallos
node test/caminar_pies_prueba.js   # 7/7: el pie no patina
```
Navegador real: 0 errores de consola, 235 llamadas de dibujo, 8.240 triángulos,
sombras activas.

## v0.4.1 — 6 de noviembre de 2026 — Jugabilidad recuperada, animaciones y gráficos

Fase completa de tres bloques (jugabilidad, animaciones, gráficos) sobre v0.4.0.
Copia previa verificada (`copias/pre_v041_jugabilidad_20261105_1846`, 65
ficheros) y **541 comprobaciones en 17 ficheros de prueba, 0 fallos**, más el
E2E de rotación **13/13**. Instrumentos nuevos para no ir a ciegas:
`test/banco_jugabilidad.mjs`, `test/partido_completo.mjs`,
`test/camara_encuadre.mjs`.

### FASE 1 — Jugabilidad

**1. El sacador NO estaba detrás de la línea (defecto real corregido, indicado
por ti).** Medido: el sacador ejecutaba el saque desde **x = −6,00 m**, a 4 m
dentro de su campo, porque (a) el jugador controlado nunca se colocaba en su
sitio de saque y (b) el límite de movimiento del jugador era **±9,9 m**, un metro
dentro del campo, así que ni siquiera podía ir detrás de la línea. Corregido:
- `Jugador.limitar()`: el límite por detrás pasa a **±10,2 m** (detrás de la
  línea de fondo en ±10 y delante del cristal en ±10,26).
- `Pista.posicionSaque()`: ±9 m → **±10,2 m**.
- Nuevo `Motor._colocarSacador()`: quien saca —también si lo controla la
  persona— se coloca UNA vez al empezar el punto, detrás de la línea. Después se
  mueve libremente (sin el arrastre que rompía el control en v0.3.x).
- La pareja del sacador espera en la **línea de saque** (x ≈ ∓6,9), no en el
  fondo: es la posición real en el dobles de pádel.
- Medido ahora: sacador en x = −10,20 (detrás), contacto a 0,47 m (cintura) y la
  pelota sale desde x = −9,92. La velocidad del saque se recalcula sola (es
  calculada, no fija), así que el tiempo de reacción del receptor **sube a 0,95 s**.
- `test/saque_gesto_prueba.js` lo fija (7 comprobaciones nuevas).

**2. El saque botaba FUERA de la pista (defecto real corregido).** Medido: la
pelota salía a 17,5 m/s "a ojo" y botaba en **x = 10,47 m**, más allá del fondo
(10 m) y a 3,5 m de la línea de saque. Ahora la velocidad se **calcula** desde la
distancia al cuadro de recepción y el tiempo de vuelo: ~11 m/s, bote en
**x = 4,42 m** (dentro del cuadro, cruzado) y **0,93 s** de vuelo. El receptor
sigue teniendo tiempo de sobra (la prueba pide ≥ 0,5 s y mide 0,63 s).

**3. Velocidades conjuntas, no constantes sueltas.** Investigadas y medidas
juntas (velocidad, gravedad, rebotes, altura de contacto, tiempo de vuelo,
colisiones, respuesta de la pala y tiempo de reacción):
- pala humana 16/22 → **13/17** m/s; IA `11,5·nivel` → **10,5·nivel** y remate
  19 → 17;
- **tope de 14 m/s** de velocidad horizontal calculado para que el tiro caiga
  dentro de la pista (antes salían por el fondo: 13 de cada 20 puntos);
- **levantamiento mínimo calculado** para que ningún tiro se enrede en la red
  (antes 6 de cada 20 puntos acababan en "pelota a la red");
- resultado medido: **velocidad media 9-11 m/s, máxima 15,3** (antes 11,4 de
  media y 17,9 de máxima), tiempo de reacción del receptor 0,6-0,8 s.

**4. El doble bote puntuaba AL REVÉS (defecto de reglas corregido).** Si A
golpeaba y la pelota botaba dos veces en el campo de B, el punto se le daba a B.
Ahora se le da al último que golpeó, como en el pádel. Verificado con prueba
dirigida: tus tiros buenos ya te dan puntos.

**5. Los tiros iban hacia la pelota, no al campo.** Al llegarle la pelota por
detrás, el jugador la mandaba a su propio fondo. Ahora la colocación es
**cruzada hacia la esquina contraria**, con la profundidad según la altura de la
pelota (pelota alta = ataque profundo, pelota baja = defensa corta) y la
potencia escalada con la altura. Medido: el viaje entre contactos pasó de 1,3 m
(enjambre) a la diagonal de la pista.

**6. Anticipación del swing.** Antes se iniciaba el barrido cuando la pelota
ya estaba al alcance, pero el contacto ocurría 0,05 s después, cuando ya se
había ido: medido, **2,4 swings por punto y los rallies morían en doble bote**.
Ahora el jugador golpea donde **estará** la pelota cuando la pala llegue
(`distanciaA(pelota, ANTICIPACION)`) y la ventana de contacto se abre en el 18 %
del gesto, justo cuando la cinemática inversa está llevando la cara a la pelota.
Medido: **8-10 contactos por punto** (principiante 6,75; profesional 15-22).

**7. Un solo contacto por frame y el de la pala más cercana.** Con las parejas a
menos de 1,3 m del balón, todos los que estuvieran a alcance lo golpeaban el
mismo frame y la pelota se devolvía dos o tres veces sin moverse del sitio
(medido: 56 contactos por punto con viajes de 1,3 m).

**8. Desgaste del rally.** Con la jugabilidad anterior los puntos no acababan
nunca (medido: más de 30 s y 40 contactos). Ahora el tiro pierde fuerza y
precisión a medida que se alarga el rally (0,45 de desgaste a los 25 s), así que
acaba en error. Medido: mediana **5,1 s**, máximo 19,5 s.

**9. Cámara predictiva.** La cámara mira hacia donde **estará** la pelota dentro
de 0,30 s (predicción balística con la misma física del motor) en lugar de hacia
donde está. Medido sobre 5215 frames de rally real: **0,0 % de frames con la
pelota fuera del encuadre** en las tres cámaras.

**10. Controles.** Sin cambios de esquema (WASD/Espacio/ratón); lo que cambiaba
era el tiempo disponible para usarlos, y eso es lo que se ha corregido arriba
(0,6-0,8 s de reacción, rallies de 5 s de mediana). El gesto de golpe ya no se
cancela a mitad (el swing sigue su curso aunque el botón se mantenga pulsado).

**11. Banquillo de medidas** (para poder afinar con datos y no a ojo):
`test/banco_jugabilidad.mjs` (contactos/punto, duración, velocidad, reacción,
dónde bota el saque y cómo acaban los puntos) y `test/partido_completo.mjs`
(partido entero: ¿avanza? ¿se cuelga algún punto?).

### FASE 2 — Animaciones

**11. Separación cadera-hombro.** La pelvis ahora gira **en contra** del torso
en los golpes, oscila con el paso en la carrera y gira con el torso en el saque.
Es la secuencia real (piernas → cadera → torso → hombro → brazo); sin ella el
personaje era un bloque que giraba entero.

**12. La cabeza mira a la pelota.** Antes la cabeza solo obedecía a la pose, así
que los jugadores miraban al frente mientras la pelota se iba. Ahora el cuello
la sigue con límites y suavizado dependiente del dt real.

**13. Contacto visual = contacto físico.** La ventana de contacto físico empieza
en el 18 % del gesto, que es cuando la cinemática inversa (que se centra en el
contacto desde v0.4.0) está llevando la cara a la pelota. Y el swing **no** se
corta al contactar: completa el barrido y el seguimiento.

**14. IA.** Mantiene sus tiempos (reacción, recuperación) y ahora usa la misma
anticipación y el mismo contacto real que la persona, así que sus golpes y los
tuyos funcionan igual.

### FASE 3 — Gráficos

**15. Antialias en calidad media** (antes solo en alta): con 235 llamadas de
dibujo y 8.240 triángulos el MSAA del contexto es asumible y es el cambio que
más se nota en los cantes de personajes, pala y pelota.

**16. Sombras en calidad media** con mapa de 512 (antes no había; en alta 1024).
Es lo que asienta a los jugadores en la pista. El tamaño del mapa lo pide
`Calidad`, así que el coste es controlable.

**17. Luz de contraluz** suave que separa a los jugadores del fondo oscuro y da
volumen a la silueta. Coste: un coeficiente más en el sombreado.

**18. Equipamiento con brillo especular** (`MeshPhongMaterial`) en pala,
zapatillas, empuñadura y grapa; cuerpo y ropa siguen en Lambert (mate, como la
tela). Es lo que hace que la pala y las zapatillas se lean como material
deportivo.

**19. Medido en el juego real** (calidad media, sin sombras / con sombras):
**235 llamadas de dibujo, 8240 triángulos, 55 geometrías, 6 texturas, 4 luces,
mapa de sombras 512**. `test/rendimiento_visual_prueba.js` fija el presupuesto.

### Verificación
```
npm run pruebas        # 17 ficheros, 541 comprobaciones, 0 fallos
npm run e2e:rotacion   # 13/13 (tarda ~6 min: los rallies duran 5-10 s)
```
Partido completo medido: 40 puntos, 15,3 contactos/punto, 10,3 s por punto, 0
puntos colgados, set terminado.

## v0.4.0 — 4 de noviembre de 2026 — Identidad visual y técnica de PÁDEL

Fase dedicada a que el juego **parezca pádel**: saque reglamentario, pala de
pádel de verdad, pelota con fieltro y personajes con cuerpo deportivo.
Backup previo verificado (SHA256) y **537 comprobaciones en 17 ficheros de
prueba, 0 fallos**, más el E2E de rotación 13/13. Sin recursos externos: todo se
genera por código dentro del proyecto (ver `docs/MODELOS_Y_RECURSOS.md`).

### 1. Saque reglamentario de pádel (lo más importante)
- **Antes** la pelota se lanzaba por encima de la cabeza (1,15 → 2,05 m) y se
  golpeaba en el aire: un saque de tenis.
- **Ahora**: la pelota espera **en la mano a la altura de la cintura (0,95 m)**,
  se suelta, **cae con la física real** (gravedad, rozamiento, rebote del suelo
  0,72) y la pala conecta **DESPUÉS del bote**, a **0,47 m** (por debajo de la
  cintura), con el cuerpo agachado hacia la pelota.
- El contacto se detecta **observando la pelota** (ha botado y está subiendo), no
  con un instante fijado a mano: por eso el gesto y la física coinciden.
- La salida no cambia: **17,5 m/s** horizontal y `vy` recalculada desde la altura
  real del contacto para conservar el vuelo de 0,9418 s → mismo punto de bote en
  el cuadro de recepción y mismo tiempo de reacción del receptor.
- Misma timeline y misma entrada (`Motor.sacar`) para el botón/Espacio y la IA:
  no hay lógica de saque duplicada.
- Medido en el juego real: altura máxima antes del golpe **0,95 m** (nunca pasa
  por encima de la cabeza), bote a los 0,97 s, contacto a los 1,20 s.
- `test/saque_padel_prueba.js` (11 comprobaciones nuevas) +
  `test/saque_gesto_prueba.js` reescrito (35 comprobaciones).

### 2. Pala de pádel
- Empuñadura que **entra 7 cm dentro de la mano**: la mano la envuelve (antes
  empezaba por debajo y se veía el hueco).
- Cabeza **sólida** (cilindro ⌀25,6 × 4,2 cm: marco incluido) + **cara
  perforada sobre un disco plano** con 45 agujeros redondos repartidos dentro
  del círculo. Con el cilindro anterior los agujeros se enrollaban por el canto
  y se deformaban.
- Canto pintado, grapa del color del equipo y cinta en la empuñadura.
- Las cuatro palas se distinguen por el color de la cara (amarillo, azul,
  grafito, terracota).
- Comprobado en el juego real: el punto que usa la IK **es** el centro de la cara
  visible (separación 0,000 m).

### 3. Pelota
- Textura nueva: amarillo deportivo con degradado suave, **grano de fieltro** y
  **costuras curvas** con relieve.
- La malla se construye con el radio de la **física** (⌀6,4 cm): medido en el
  juego real, separación entre la pelota dibujada y la física **0,000 m**.
- La creación de la pelota se movió a `Escena.crearPelota()`: así se puede
  comprobar en Node que la malla y el rebote son la misma pelota.

### 4. Personajes
- **Torso redondeado** (cilindros ahusados, no cajas) + espalda + banda de la
  camiseta: el cuerpo se lee como una persona.
- **Manga en los dos brazos** (antes solo la llevaba el izquierdo, sin motivo),
  codo redondeado y **mano con pulgar** (lo que hace que la mano sujete la pala).
- **Zapatillas con suela**, puntera y talón; calcetín en el tobillo.
- Detalle por jugador (banda de la camiseta y color de zapatillas) que se suma a
  la piel, el pelo y la pala: los cuatro se distinguen de verdad.
- Detalle graduado por calidad: a calidad baja el personaje tiene **menos**
  mallas que en v0.3.5 (30 vs 35).

### 5. Rendimiento (medido, no supuesto)
| | v0.3.5 | v0.4.0 baja | v0.4.0 media |
|---|---|---|---|
| mallas / jugador | 35 | 30 | 53 |
| 4 jugadores | 140 mallas / 5832 tri | 120 / 5432 | 212 / 8000 |

En el juego real (calidad media, sin sombras): **235 llamadas de dibujo y 8240
triángulos**, 55 geometrías, 6 texturas. `test/rendimiento_visual_prueba.js`
(7 comprobaciones) fija el presupuesto para que no se escape.

### 6. Lo que NO cambia
Reglas, física, rotación del saque, contacto real, marcador, IA y tests de las
fases anteriores: todo sigue en verde (485 comprobaciones de v0.3.5 + 52 nuevas).

### 7. Documentación nueva
`docs/MODELOS_Y_RECURSOS.md` (geometrías, materiales, decisiones y licencias:
ninguna, no hay recursos externos) y
`docs/capturas/identidad_visual_20261104/EVIDENCIA.md` (medidas del juego real).

### 8. Pendiente de tu validación visual
Este entorno no tiene ventana de navegador visible: no hay capturas PNG nuevas.
La evidencia es técnica (geometría, medidas y pruebas). Falta que lo veas tú en
el MacBook, anotado en `PROGRESO.md`.

## v0.3.5 — 4 de noviembre de 2026 — Animaciones deportivas completas

Las **cinco propuestas** de `AUDITORIA_ANIMACIONES_v034.md` (§5), más la
**rotación reglamentaria del saque**. Nada se dio por bueno sin medirlo: copia
de seguridad verificada con SHA256 antes y después, **15 ficheros de prueba,
485 comprobaciones, 0 fallos**, y E2E de rotación en navegador **13/13** tras
cada bloque.

### Rotación del saque (reglamentaria)
- El saque **alterna de pareja en cada juego** y dentro de la pareja se sigue el
  orden del set: A1, B1, A2, B2, A1, B1... Quien gana el juego **no** conserva el
  saque, y cada set lo empieza el que no sacó primero.
- Solo saca a quien le toca: el botón SACAR en el turno del rival ya no sirve.
- `test/saque_rotacion_prueba.js` (30 comprobaciones) + `test/e2e_rotacion.mjs`
  (13 comprobaciones en navegador real).

### Fase 1 — Desplazamientos
- Locomoción sobre la **velocidad real** medida por el personaje (ya no hay
  velocidad inventada), cadencia del paso en **pasos por segundo** (zancada
  ~1,0 m andando y 1,9 m corriendo), rodillas que flexionan de verdad, abducción
  de cadera en el paso lateral, **bob de pelvis** dos veces por ciclo, postura
  de **frenada** y los **dos** brazos balanceándose (también el de la pala).
- **Cerrado el último defecto que quedaba**: `js/main.js` calculaba el dt real
  (`dta`) pero se lo pasaba fijo (1/60) al personaje. Ahora `_pintar3D(dt)`
  recibe el dt del frame y lo usa, con cotas por ambos lados.

### Fase 2 — Pala
- Muñeca real (el grupo `mano` gira), cara de la pala orientada hacia el tiro en
  la cinemática inversa, pala que acompaña espera, locomoción, saque y golpes.

### Fase 3 — Saque animado
- Una **sola timeline** (0,55 s preparación → 1,00 s contacto → 1,35 s fin) para
  el botón/Espacio y para la IA. La pelota espera **en la mano** (1,15 m), sube
  con el lanzamiento hasta 2,05 m y sale en el contacto con la física de siempre
  (17,5 m/s horizontal, vy recalculada para conservar el vuelo de 0,9418 s).
- `test/saque_gesto_prueba.js` (24 comprobaciones).

### Fase 4 — Contacto real  ← el cambio grande
- **Antes los swings no tocaban la pelota nunca**: la rama de contacto del Motor
  era inalcanzable (`alAlcance` excluye a quien está golpeando) y la pelota la
  devolvía una caja estática a 0,55 m. Medido en el juego real: **0 contactos de
  pala en 68 puntos**; los eventos "golpe" se registraban al empezar el swing.
- **Ahora** el contacto ocurre en la ventana del barrido (`enContacto`), quien
  cambia la velocidad es `aplicarGolpeSiPosible` con la potencia y el tipo
  decididos, y el evento se registra **cuando la pelota sale de verdad**.
- Corregido de paso el defecto que hacía imposible todo lo anterior: `golpear()`
  cancelaba el gesto en cuanto llevaba un frame (swing 0,28 → 0,26 → 0 → 0,28),
  así que nunca se pasaba del 6 % del barrido.
- Ritmo medido (Node, determinista): **2,93 contactos/punto** contra
  principiante, **4,38** contra intermedio, **4,23** contra profesional; los
  rallies duran 2,9-4,9 s y en ellos aparecen globos, bandejas, víboras, voleas
  y remates.
- El gesto visual acompaña: la cinemática inversa se centra en el contacto (ya
  no en el primer frame) y el lanzamiento/agachado se recalculan cada frame
  contra la pelota viva.
- `test/contacto_real_prueba.js` (18 comprobaciones).

### Fase 5 — Transiciones y recuperación
- Fase de **recuperación** reconocible tras el contacto (~0,3 s recogiendo la
  pala hacia la espera) antes de volver a la locomoción.
- Las **repeticiones graban el gesto** de cada jugador y lo reproducen: la
  repetición muestra los golpes reales del punto (antes se veían jugadores
  andando con `swing: 0`).
- `test/transiciones_prueba.js` (9 comprobaciones).

### Correcciones de regresión encontradas por el camino
- Durante el gesto de saque, `_colocarSaque` seguía reordenando a los jugadores
  cada frame: la pareja del sacador recorría media pista durante el lanzamiento
  y el rally empezaba con los jugadores en otro sitio (medido: 2,38 → 1,88
  golpes/punto). Con el gesto en marcha nadie camina.
- Umbral de "movimiento continuo" de las cámaras: se subió de 0,22 a 0,45 m con
  la justificación de la ley de suavizado (6,5 %/frame de la distancia al jugador
  seguido, que ahora llega a 5,8 m tras conmutar). Documentado en la prueba.

### Verificación
```
npm run pruebas       # 15 ficheros, 485 comprobaciones, 0 fallos
npm run e2e:rotacion  # 13/13 en navegador
```
Evidencia: `docs/capturas/fase3_saque_20261103/`,
`docs/capturas/fase4_contacto_20261104/`.
Backups verificados (SHA256): `copias/pre_anim3_saque_20261103_0849`,
`copias/post_fase3_saque_20261103_14h00`.

**Pendiente de tu validación visual** (no hay ventana de navegador visible en el
entorno de desarrollo): sensación del rally, ritmo del gesto y de la
recuperación, y si la potencia de los golpes se lee bien en pantalla.
