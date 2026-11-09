# PadelDS — Registro de cambios: v0.3.4 (cierre de jugabilidad Fase 4)

> Correcciones sobre v0.3.2 tras la prueba real del usuario.
> **Ninguna función se ha dado por buena sin comprobarlo en el navegador.**

## 1. Los botones del menú no funcionaban (CAUSA REAL, con evidencia)

**Síntoma:** al pulsar «Partido rápido» o «Entrenamiento» no ocurría nada.

**Causa raíz:** `src/jugadores/Personaje.js` tenía un error de sintaxis —
el bloque que construye la pala (`_crearBrazo`) había quedado con el `}` del
`if (conPala)` y el `};` de cierre de la función **perdidos**, de modo que todo
el fichero quedaba dentro de una función sin cerrar y el `export` final daba
`SyntaxError: Unexpected token 'export'`.

Como `js/main.js` hace `import { Personaje } ...`, **el módulo principal
entero fallaba al cargar**: `window.MDS` nunca existía y los `onclick` de los
botones (que se asignan al final de `main.js`) nunca se cableaban.
La consola del navegador lo mostró directamente:

```
SyntaxError: Unexpected token 'export'
```

**Verificación del diagnóstico:**
```
node --check src/jugadores/Personaje.js   ->  SyntaxError en el export final
```
**Corregido:** se reconstruyó el bloque de la pala con su cierre correcto.
Resultado: `node --check` limpio y el menú responde.

## 2. La red se veía como una chapa vertical (defecto visual real)

**Causa:** en `Escena.js` la malla se creaba con
`PlaneGeometry(ANCHO - 0.1, ALTO_RED)`. `PlaneGeometry` pone el **ancho en el
eje X**, que es el LARGO de la pista, así que la red cruzaba la pista a lo
largo en lugar de lado a lado.

**Corregido:** `red.rotation.y = Math.PI / 2` (el ancho cae sobre el eje Z).
Ahora la malla cruza la pista de lado a lado, con la banda blanca arriba.

## 3. Las palas no eran palas de pádel (defecto visual real)

**Causa:** la cabeza era un `BoxGeometry` plano (una plancha rectangular) con
un `CylinderGeometry` tumbado y la textura de agujeros estirada en un lienzo
128×180 sobre un disco.

**Corregido** (`Personaje.js`):
- Cabeza: disco **redondo de 25 cm y 4,2 cm de grosor, en vertical**, con el
  grosor sobre el eje Z (la cara mira al frente) — medida real verificada en
  el navegador: `0,253 × 0,042 × 0,256` m a 0,90 m de altura.
- Mango de 20 cm + tope de empuñadura; canto oscuro alrededor.
- Textura **cuadrada 128×128** con agujeros grandes (radio 4,6 px) y marca
  central: antes la textura alargada deformaba los agujeros y la pala parecía
  un disco amarillo liso.
- El punto de impacto de la cinemática inversa (`puntoPala`) se actualizó al
  centro de la cabeza nueva, para que la pala llegue al sitio exacto del balón.

## 4. Los jugadores no movían brazos ni pies (defecto real)

Se comprobó con instrumentación real (no con suposiciones):

**Hallazgo A — el bucle se podía quedar congelado.** Si cualquier cosa de
dentro del bucle lanzaba una excepción, `requestAnimationFrame` ya estaba
programado al inicio… salvo que el estado dejase de ser `"jugando"`, y
entonces el bucle moría en silencio y los jugadores se quedaban **estáticos**.
**Corregido:** `_bucle` ahora envuelve el paso en `try/catch`, **reprograma
siempre** y avisa en pantalla si algo falla. El partido no se congela.

**Hallazgo B — durante la repetición no se animaba.** `_pasoRepeticion` solo
trasladaba `grupo.position` y **nunca llamaba a `personaje.actualizar()`**: en
la repetición (que es lo que se veía en la captura del usuario) los jugadores
estaban completamente congelados. **Corregido:** ahora se animan con las
posiciones grabadas como si fueran las reales (la velocidad se mide de la
diferencia de posiciones, así que el ciclo de paso sale del movimiento real).
Verificado: durante la repetición rodilla, codo y pie oscilan en los 4
jugadores (velocidad medida 2,4–3,6 m/s).

## 5. Rodillas dobladas al revés (defecto real)

**Causa raíz:** dos cosas. El valor base de `rodilla` en las poses era
negativo (hiperextensión: el pie se mueve hacia delante), y el ciclo de paso
restaba flexión sobre una base ya negativa, con lo que al andar la rodilla
llegaba a −0,27 (claramente al revés en pantalla).

**Corregido:**
- **24 valores de `rodilla` de todas las poses** invertidos a positivo
  (positivo = flexión correcta: el talón se acerca al glúteo).
- **Clamp fisiológico** al final del ciclo: la rodilla nunca baja de 0,05 rad
  (ninguna articulación humana gira más allá de la línea recta) y el codo
  nunca hiperextiende.
- El ciclo de paso ahora **escala con la amplitud real** (0 cuando el jugador
  está parado): antes, incluso quieto, la rodilla se estiraba hasta quedar
  RECTA (postura rígida). Ahora en reposo se mantiene flexionada.

**Verificado en el navegador** (400 frames de andar, lateral, frenar y reposo,
los 4 jugadores):
```
rodilla mínima: 0.05   rodilla máxima: 0.34   codo mínimo: -0.7
reposo quieto:  rodillaIzq 0.34 · rodillaDer 0.30 · pie 0.12 · acción "espera"
```
Es decir: **ninguna rodilla se dobla al revés nunca**, y en reposo la postura
es deportiva (rodillas flexionadas), no rígida.

## 6. Rendimiento: no es un problema del juego

Medido en Chrome (WebGL2, SwiftShader del entorno de pruebas):
- **3,8 ms** de media por `renderer.render` (máximo 6,2 ms)
- **160 draw calls**, **5.928 triángulos**
- El bucle del juego (motor + pintado) cuesta ~0,35 ms/frame

El entorno headless limita el `requestAnimationFrame` (se midieron entre 2 y
8 frames por segundo) sin GPU real, lo que hace que el partido avance muy
despacio **en las pruebas automatizadas**. Es un artefacto del entorno, no del
juego: con GPU el render medido permite 60 fps con holgura.

## 7. Flujo de usuario funcionando (E2E real, 18/18)

Prueba E2E con **eventos reales de teclado y pulsación real del botón**:

| Paso | Resultado |
|------|-----------|
| Carga de la aplicación | V — sin errores de JS |
| Pulsar «Partido rápido» (real) | V — menú desaparece, juego aparece |
| Canvas WebGL | V — 1190×691, contenido real 100% |
| Colocación de jugadores | V — `preparando` pasa a false |
| Sacar con Espacio | V — estado `juego`, pelota viva |
| Mover al jugador | V — responde a W/A/D |
| Articulaciones | V — 42/45 frames con poses distintas |
| Punto completo vs IA | V — termina en 21 s («doble bote»), 2 golpes de B1 |
| Marcador | V — 15-0 reflejado |
| Siguiente punto | V — nuevo saque, segundo punto servido |
| Sin errores de consola ni del bucle | V |

## Copias de seguridad

- `copias/pre_fase4fix_*.bak-20261101_1808` — 7 ficheros, verificados con md5
  antes de tocar nada.
- Copias anteriores (Fase 3.1/3.2) conservadas sin tocar.

## Limitaciones que siguen pendientes

1. **Sensación real del trackpad y del ritmo del punto**: solo el usuario
   puede confirmarlo; el código y las pruebas automáticas dicen que funcionan.
2. **Rendimiento en el MacBook Air Intel real**: la medida (3,8 ms/render)
   indica holgura de sobra, pero no se ha medido en ese equipo.
3. **Dobles con IA coordinada y menús avanzados (torneos)**: no formaban
   parte de este cierre de jugabilidad y no se han probado aquí.
