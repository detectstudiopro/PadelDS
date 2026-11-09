# Evidencia — Fase 3: animación del saque (3 de noviembre de 2026)

**Dónde se ha tomado:** dentro del juego real, en el navegador
(`http://localhost:8585`, `node servidor.cjs`), con el bucle del motor
corriendo. Muestreo con `requestAnimationFrame` sobre `MDS.juego.motor` y la
pala del sacador (`mallas[0].personaje.brazos.der.pala`, posición en mundo).
Serie completa: `serie_navegador.json` (36 muestras).

**Qué se quería demostrar:** que el saque es un gesto recorrido por UN solo
reloj (preparación → lanzamiento → contacto → seguimiento), que la pelota
espera EN LA MANO del sacador mientras dura la preparación y el lanzamiento, y
que no sale hasta el contacto, con la física de siempre.

## Lo que miden los datos

| t (s) | fase | pelota y | pala y | dist. pala↔pelota | vel. horiz. | estado |
|---|---|---|---|---|---|---|
| 0,05 – 0,53 | preparacion | 1,15 (fija, en la mano) | 0,77 → 0,78 | 0,666 → 0,647 | 0 | saque |
| 0,57 – 0,98 | lanzamiento | 1,216 → 2,049 (sube) | 0,78 → 1,92 (sube con ella) | 0,647 → 0,315 (la acerca) | 0 | saque |
| 1,02 | **contacto** | 2,05 | 1,83 | **0,319** | **17,50** | **juego** |
| 1,05 – 1,32 | contacto (seguimiento) | 2,125 → 2,334 | 1,83 → 0,79 | 0,319 → 6,044 | 17,49 → 17,41 | juego |

Lectura:

1. **La pelota no se mueve hasta el contacto.** En las 14 muestras de
   preparación y las 13 de lanzamiento la velocidad horizontal es **0,00** y la
   altura está guionizada: quieta a 1,15 m en la preparación (la altura de la
   mano) y subiendo de 1,216 a 2,049 m en el lanzamiento.
2. **El gesto y la pelota comparten reloj.** El progreso del swing
   (`1 − swing/swDura`) y la altura de la pelota avanzan juntos: a t=0,60 el
   swing lleva 0,45 y la pelota está a 1,344 m; a t=0,98 el swing lleva 0,73 y
   la pelota está a 2,049 m.
3. **La pala llega a la pelota.** La pala sube de 0,78 m a 1,92 m siguiendo el
   lanzamiento (la cinemática inversa está activa en esa fase) y en el frame
   del contacto el centro de la pala queda a **0,319 m** de la pelota, que es
   justo el largo de la pala (0,30 m) más el tramo de la mano: la cara toca.
4. **La salida no cambia.** En el contacto la pelota sale con **17,50 m/s** de
   velocidad horizontal (la de siempre) y `vy = 2,44 m/s` (recalculada para que
   el vuelo siga siendo 0,9418 s desde la nueva altura de 2,05 m). El estado
   pasa a `juego` en ese frame exacto.
5. **El seguimiento es limpio.** Tras el contacto el swing se completa
   (`swingP` 0,75 → 0,97) y la pala baja; al llegar a 1,35 s `_terminarSaque`
   deja `swing = 0`, `tipoGolpe = null`, `saqueFase = null` y `saqueSec = null`
   (comprobado tras la serie: `secuenciaActiva: false`, sin restos).

## Limitación honesta

En este entorno **no se pueden capturar PNG del juego**: el navegador de
pruebas no tiene ventana visible (`screenshot` responde *"needs a visible
tab"*). La evidencia de aquí es **numérica, medida en el juego real**, no
sustituye a la vista: falta que la confirmes tú en tu MacBook con las teclas
(WASD/Espacio) mirando al sacador. Lo que no depende de los fps —la pelota no
antes del contacto, la altura del lanzamiento, la pala llegando al balón— está
medido y además cubierto por `test/saque_gesto_prueba.js` (24/24, determinista
en Node).
