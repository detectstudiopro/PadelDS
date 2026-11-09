# Modelos, geometrías y recursos — PadelDS v0.4.0

**Ningún recurso externo.** Todo el juego se genera por código dentro del propio
proyecto: geometrías primitivas de Three.js y texturas pintadas con `canvas` en
tiempo de ejecución. No hay ficheros `.glb`, `.fbx`, `.ktx`, ni imágenes
descargadas, así que **no hay licencias de terceros que gestionar** ni assets de
procedencia dudosa. Esto es una decisión, no una limitación: se puede mantener y
modificar desde el repo, y no depende de nada externo.

## Personaje (`src/jugadores/Personaje.js`)

Esqueleto de grupos: `pelvis → torso → cuello → cabeza`,
`hombro → codo → mano → pala`, `cadera → rodilla → pie`. Cada articulación es un
`THREE.Group`, así que las rotaciones de la animación y la cinemática inversa
trabajan sobre el mismo esqueleto.

| pieza | geometría | por qué |
|---|---|---|
| torso | cilindros ahusados (abdomen 0,155→0,135, pecho 0,175→0,165) + espalda | un cuerpo cilíndrico se lee como persona desde cualquier ángulo; las cajas antiguas eran un bloque |
| cabeza | esfera escalada + pelo (semiesfera) + ojos, nariz y orejas (calidad ≥ 2) | suficiente a la distancia de la cámara |
| brazos | cilindros (radio 0,055→0,047 y 0,048→0,038) + hombro y codo esféricos + mano con pulgar | el pulgar es lo que hace que la mano **sujete** la empuñadura |
| piernas | cilindros (muslo 0,078→0,062, espinilla 0,058→0,042) + rodilla esférica | la rodilla redonda lee la articulación |
| zapatilla | caja + **suela** oscura más ancha + puntera y talón (calidad ≥ 2) | sin suela parecía una caja en el pie |
| ropa | `MeshLambertMaterial` de color por equipo + **banda** y borde de manga por jugador | distingue a los 4 sin romper la identidad de equipo |

Las geometrías se **comparten entre los cuatro jugadores** (caché `_cacheGeo`):
34 geometrías distintas en total, no 4×.

## Pala (v0.4.0)

| pieza | geometría | notas |
|---|---|---|
| empuñadura | cilindro cónico 0,0205→0,0245 × 0,28 m | **sube 7 cm dentro de la mano** (la mano la envuelve) y baja 21 cm |
| grapa / tope | cilindro 0,0255 × 0,028 en el color del equipo | se lee el extremo de la empuñadura |
| cinta | cilindro 0,0226 × 0,03 (calidad ≥ 2) | muñequera, detalle deportivo |
| cabeza | cilindro **sólido** ⌀0,256 × 0,042 m | marco incluido: **superficie sólida, sin cuerdas** |
| canto | anillo (`RingGeometry`) claro | el marco pintado alrededor de la cara |
| cara | **disco** (`CircleGeometry`, ⌀0,239) con textura | los agujeros van en un disco plano: con un cilindro se enrollaban por el canto y se deformaban |

Los agujeros salen de `agujerosPala()`, una función **pura** (sin canvas) que
devuelve 45 posiciones `(u, v, r)` en filas desplazadas, dentro del círculo
inscrito de la textura y sin solaparse. La textura es neutra (blanca + grano) y
el color de la cara lo da el material de cada jugador (`COLORES_PALA`:
amarillo, azul, grafito, terracota).

El punto que usa la cinemática inversa (`puntoPala`) es el centro de la cara
**visible**: medido en el juego real, separación 0,000 m.

## Pelota

- **Tamaño real**: ⌀6,4 cm (`RADIO = 0.032` en la física). La malla se construye
  con ese mismo radio, así que lo que se ve y lo que rebota no pueden separarse
  (comprobado: separación 0,000 m en el juego real).
- **Acabado** (v0.4.0): textura de canvas 256×128 con amarillo deportivo,
  degradado suave, grano de fieltro y **costuras curvas** con relieve. La malla
  la crea `Escena.crearPelota()`; `main.js` solo la coloca y la posiciona con la
  posición física exacta cada frame.
- `emissive` bajo: la pelota sigue viéndose en zona de sombra.

## Escena, luces y rendimiento

- Luces: `HemisphereLight` + `DirectionalLight` (sol) + luz de relleno. Sombras
  solo en calidad alta (como estaba).
- Medido en el juego real (calidad media, sin sombras): **235 llamadas de dibujo,
  8240 triángulos, 55 geometrías, 6 texturas**. En calidad baja los personajes
  bajan a 30 mallas cada uno (120 en total).
- Antialias y `pixelRatio` los decide `Calidad` (sin cambios).

## Decisiones técnicas (y por qué)

1. **No se importan modelos externos**: no hay addon de `three/examples` ni
   descargas. El coste es que el cuerpo se monta con primitivas; el beneficio es
   que todo el proyecto sigue siendo un repo sin assets binarios.
2. **La pala pasa de cilindro-cilindro a cilindro + disco**: es lo que arregla
   los agujeros deformados y lo que permite leer el canto y la empuñadura.
3. **La pelota se crea en `Escena`**: así su radio se puede comprobar contra el
   de la física en una prueba de Node, no solo a ojo.
4. **El detalle se gradúa por calidad** (`calidad >= 2`): ojos, orejas, pulgar,
   suela, puntera, talón, calcetín, banda y canto de la pala solo a calidad
   media/alta; el esqueleto y el gesto son idénticos en todas.
