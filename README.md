# PadelDS — Padel Direct Strike

Juego de pádel 3D para navegador. Proyecto independiente: no comparte código,
datos, servidores ni configuración con SkateDS/MusicDetectStudio, LibraryDS ni
ningún otro proyecto.

## Cómo jugar en este equipo

```bash
cd ~/PadelDS
node servidor.cjs        # o: npm start
```

Abre **http://localhost:8585** en el navegador.

Para parar: `Ctrl+C` sobre el comando del servidor.

El servidor solo escucha en `127.0.0.1`: no publica nada en Internet, no abre
puertos del router y no necesita red externa.

## Que comprobar a mano (lo que las pruebas automaticas no pueden)

Las pruebas automáticas cubren toda la lógica, pero **no pueden mirar la
imagen**: el Chrome de este equipo no tiene WebGL. En Safari, comprobar:

1. **Que se ve la pista** (fue el fallo de la pantalla negra): si saliera negra,
   en la consola `MDS_PADELDS_DIAG()`. Debe decir `webgl: true` y un `canvas` de
   más de 100x100. Si `canvas` es 0x0, el problema es la medida; si el lienzo
   tiene tamaño pero no se ve nada, serían las luces o los materiales.

## Controles

| Teclado | Acción |
|---|---|
| A / D | izquierda / derecha |
| W / X | adelante / atrás |
| Espacio | golpe normal |
| Enter | remate |
| Tab | cambiar de jugador |
| Esc | pausa |

En móvil: joystick a la izquierda, y a la derecha los botones GOLPE, REMATE y
CAMBIO. Los botones 1/2/3 (o CAM) cambian de cámara durante el partido.

Se pueden reasignar las teclas en **Ajustes → Controles**; los conflictos se
rechazan y siempre hay **Restaurar originales**.

## Arquitectura

Resumida; el detalle y los motivos están en `ARQUITECTURA.md`.

```
index.html            HUD, menús, joystick y botones
css/estilo.css        estilos
js/main.js            arranque: escena + motor + controles + interfaz
vendor/               three.js (copiado de npm, sin bundler)
servidor.cjs          servidor local de desarrollo
src/
  fisica/             vec3, Pelota, Colisiones, Mundo, Pista   (sin Three.js)
  jugadores/          Jugador (logica), Personaje (muñeco 3D procedural)
                       y Humano (personaje con malla y animaciones reales)
  ia/                 IA y niveles de dificultad                (sin ThreeJS)
  reglas/             Marcador, Reglamento                      (sin ThreeJS)
  motor/              Escena (3D), Motor (bucle),               (con ThreeJS)
                      Repeticiones (grabación de puntos) y
                      Calidad (ajustes gráficos reales)
  camaras/            Camaras
  torneos/            Torneo y Progreso                         (sin Three.js)
  controles/          Teclado, Tactil, ConfigControles
  ui/                 HUD
  datos/              Persistencia (localStorage)
test/                 11 baterias en Node, sin navegador (404 comprobaciones)
docs/capturas/        evidencia visual real del canvas de Safari
```

Regla de oro: la física, las reglas, el marcador y la IA **no** dependen de
Three.js. Eso permite probarlas en Node y deja libre sustituir la capa visual.

## Pruebas

```bash
npm run pruebas
```

Diecinueve baterias en Node, sin navegador: reglas 38, fisica 27, motor 53,
controles 15, persistencia 11, camaras 74, repeticiones 29, calidad 39, escena
29, personaje 84, torneos 40, modelos 3D 46 y las demas saque, contacto,
transiciones, rendimiento y caminar (**614 comprobaciones**). El motor, las reglas, la
fisica, la IA, las camaras, las repeticiones, la calidad, la escena, los
personajes y los torneos se prueban sin abrir el navegador porque ninguna de
esas piezas depende de Three.js.

Los **personajes** se dibujan con malla y animaciones reales (glTF: Xbot de Mixamo para los hombres (49.112 triángulos, esqueleto Mixamo sin retarget, ropa del color del equipo pintada por vértices) y Michelle para las mujeres (28.106, con cara y pelo). Un avatar de
ReadyPlayerMe con ropa deportiva y una mujer de Mixamo, uso comercial permitido:
ver `RECURSOS_ASSETS.md`); si los modelos
no están, el juego cae automáticamente al esqueleto procedural de siempre.
El sistema procedural se puede probar asi porque `src/jugadores/Personaje.js` usa
Three.js solo para las mallas, nunca para la logica: de ahi que se verifique en
Node que el cuerpo esta completo, que las proporciones son humanas y que la
pala acaba exactamente donde estaba la pelota.

## Estado

- Fase 0 (inspección) y Fase 1 (prototipo jugable): hechas.
- Fase 2: rallies mejorados (3,1 golpes por punto frente a 1), cámaras
  corregidas, repeticiones con datos reales, ajustes gráficos que si cambian el
  render y torneos de eliminatoria con progreso local.
- Fase 3: **cuatro jugadores humanos completos** (cabeza, torso, brazos,
  piernas, pala y ocho golpes animados), pelota y pista con acabado deportivo, y
  la cámara general colocada para que se vea el partido entero. Evidencia real
  del canvas de Safari en `docs/capturas/`.
- Fase 3.1 (v0.3.1): corrección de los cuatro defectos que dejó la prueba real
  de v0.3.0: **una sola pala por jugador**, sin banda verde sobre la pista,
  **pelota visible** (luz propia, halo y estela) y **control de cámara con
  ratón y trackpad**. Medido en Safari: 35,4 fps en calidad automática y 41,0
  en baja (MacBook Air, ventana de 1320x805).
- Fase 3.2 (v0.3.2-3.3): movimiento relativo al jugador, saque con Espacio
  (golpe de flanco), cámara con rueda y flechas, sistema de swing
  (golpear/remate), zonas táctiles fuera del camino del dedo y umbrales de
  rally ajustados con medición real.
- v0.3.4 (cierre de jugabilidad, defectos de la prueba real): **el boton
  «Partido rápido» no abria el juego** (causa: `Personaje.js` con un error de
  sintaxis que impedia cargar `main.js` entero), **red mal orientada**,
  **palas que no eran palas**, **bucle del juego que podia quedarse congelado**,
  **repeticion sin animar los articulados** y **rodillas dobladas al reves**.
  Verificado con una prueba E2E real en navegador (18/18) y en Safari:
  `CAMBIOS_FASE4_FIX.md`.
- v0.3.5 (animaciones deportivas completas): **rotacion reglamentaria del
  saque** (A1, B1, A2, B2, A1, B1...; el ganador del juego no lo conserva),
  **contacto real de la pala con la pelota** (medido: antes 0 contactos en 68
  puntos; ahora rallies de 2,9-4,9 s con 2,9-4,4 golpes por punto),
  locomocion con el dt real del frame, saque animado con una sola timeline y
  recuperacion reconocible tras cada golpe. 485 comprobaciones en 15 ficheros de
  prueba y E2E 13/13. Ver `CHANGELOG.md`, `PROGRESO.md` y
  `AUDITORIA_ANIMACIONES_v034.md` §9.
- v0.4.0 (identidad visual y técnica de pádel): **saque reglamentario** (la
  pelota se suelta a la cintura, bota y se golpea DESPUÉS del bote, por debajo de
  la cintura —antes era un saque de tenis por encima de la cabeza—), **pala de
  pádel** sólida y perforada con la empuñadura dentro de la mano, **pelota** con
  fieltro y costuras, y **personajes** con torso redondeado, mangas en los dos
  brazos, manos con pulgar y zapatillas con suela. 537 comprobaciones en 17
  ficheros de prueba y E2E 13/13. Sin recursos externos: ver
  `docs/MODELOS_Y_RECURSOS.md` y `CHANGELOG.md`.
- v0.4.1 (jugabilidad, animaciones y gráficos): **el sacador ahora saca desde
  detrás de la línea** (antes lo hacía desde mitad del campo), el saque bota
  dentro del cuadro, el **doble bote puntuaba al revés** (corregido), los tiros salían por el fondo (ahora hay tope de
  velocidad y colocación cruzada), los swings no encontraban la pelota (ahora
  hay anticipación: 8-10 contactos por punto, rallies de 5-10 s), cámara
  **predictiva**, pelvis y cabeza animadas, y antialias + sombras + brillo
  especular en calidad media. 541 comprobaciones en 17 ficheros y E2E 13/13.
  Ver `CHANGELOG.md` y `docs/INSPECCION_IDENTIDAD_VISUAL.md`.
- v0.4.2 (que caminen como personas): **cinemática inversa de piernas con
  ciclo de paso** (el pie de apoyo se quedaba clavado: medido, pasó de moverse
  el 98 % de lo que avanzaba el cuerpo a moverse el 13 %), proporciones humanas
  (pierna 0,87 m, brazo 0,57 m), tobillo a 8 cm del suelo, pie nivelado,
  separación cadera-hombro y cabeza que sigue a la pelota. El sacador se coloca
  en ±9,4 m (en su zona, no pegado a la línea). 554 comprobaciones en 18
  ficheros.
- v0.5.0 (modelos 3D reales): **cuatro personajes GLB** (Mixamo y
  ReadyPlayerMe) en lugar del sistema procedural, locomoción medida sin
  patinaje (< 35 %), zoom (rueda/pinza/teclas/botones), arco de golpe con
  cinemática inversa sobre la pelota e `IK` de contacto, iluminación IBL
  (RoomEnvironment) y ACES. Los recursos y sus licencias, en
  `RECURSOS_ASSETS.md`.
- v0.6.1-v0.6.2 (deportistas de verdad): cuerpos atléticos (Xbot) y femeninos
  con cara real (Eva); **cara trasplantada** del avatar al masculino, ropa del
  equipo por vértices o teñida sobre la textura, malla de articulaciones oculta
  (aspecto de robot eliminado) y **pelota del saque en la mano** del sacador con
  la pose reglamentaria. 619 comprobaciones en 19 ficheros, 0 fallos.
  Ver `CHANGELOG.md`.

**Limitación conocida:** el Chrome de pruebas de este equipo se ejecuta sin GPU
real. Con `--use-angle=swiftshader --enable-unsafe-swiftshader` hay WebGL2 y el
juego se ve entero (comprobado: 1190x691, 160 draw calls, 6k triangulos, 3,8 ms
por render), pero el navegador limita `requestAnimationFrame` a unos pocos
frames por segundo, asi que en las pruebas automatizadas el partido avanza
mucho mas despacio que en una GPU real (por eso las esperas del E2E son largas).
En Safari real (GPU del MacBook) el juego corre a ritmo normal.

Si la pantalla saliera negra, en la consola del navegador:
`MDS_PADELDS_DIAG()` dice el tamano real del lienzo, el del contenedor y el
número de objetos de la escena.

**Pruebas visuales manuales:** `PRUEBAS_MANUALES_SAFARI.md` (lista ordenada de
lo que hay que mirar a mano en Safari, con la direccion del servidor local).

## Licencias y recursos

- three.js: licencia MIT (copia local en `vendor/`).
- Todo lo demás es código y recursos propios.
- Sin marcas, patrocinadores ni deportistas reales.
