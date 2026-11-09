# Evidencia — Fase de identidad visual y técnica de pádel (v0.4.0, 4 de noviembre de 2026)

**Dónde se ha tomado:** dentro del juego real, en el navegador
(`http://localhost:8585`), con los módulos reales y `Motor.actualizar`
avanzando a 1/60 (la pestaña no es visible en este entorno, así que
`requestAnimationFrame` no dispara y el paso se hace a mano: mismo código, mismo
motor).

**Importante:** en este entorno **no hay ventana de navegador visible**, por lo
que **no hay capturas PNG nuevas** (`screenshot` responde *"needs a visible
tab"*). Lo de abajo son medidas del juego real, no apreciaciones visuales.

## 1. El saque ya es de pádel (lo más importante de la fase)

Serie medida frame a frame durante el saque real (`dificultad: intermedio`):

| t (s) | fase | pelota y | rebotes |
|---|---|---|---|
| 0,02 – 0,52 | preparacion | 0,95 (quieta, EN LA MANO, a la cintura) | 0 |
| 0,62 | caida | 0,91 | 0 |
| 0,72 | caida | 0,78 | 0 |
| 0,82 | caida | 0,55 | 0 |
| 0,92 | caida | 0,22 | 0 |
| 1,02 | caida | 0,17 | **1 (ha Botado en el suelo)** | 
| 1,12 | caida | 0,38 (subiendo) | 1 |
| 1,22 | **contacto** | 0,47 | 0 (rebote consumido) |

- Altura máxima de la pelota **antes** de ser golpeada: **0,95 m**. No pasa por
  encima de la cabeza en ningún momento: no hay lanzamiento de tenis.
- El bote ocurre en **t = 0,97 s** y el contacto en **t = 1,20 s** → el golpe es
  **DESPUÉS del bote**.
- Altura del contacto: **0,47 m**, por debajo de la cintura (reglamento): la
  pala barre hacia abajo.
- Salida: **17,50 m/s horizontal** y **vy = 4,11 m/s** (recalculada desde la
  altura real del contacto para conservar el vuelo de 0,9418 s): mismo punto de
  bote en el cuadro de recepción y mismo tiempo de reacción del receptor que
  siempre.

## 2. La pelota renderizada coincide con la física

| medida | valor |
|---|---|
| separación entre `mallasPelota.position` y `pelota.pos` | **0,000 m** |
| radio de la malla | 0,032 m |
| radio de la física | 0,032 m |

## 3. La pala: la IK apunta a la cara visible

Distancia máxima, en un punto completo con los 4 jugadores, entre el punto que
usa la cinemática inversa (`puntoPala`) y el centro de la malla de la cara:

```
maximaSeparacionCaraVsIK = 0,000000 m
```

El patrón de agujeros (función pura `agujerosPala()`): **45 agujeros**, todos
dentro del disco, sin solaparse (separación mínima 0,125 = 2× el radio).

## 4. Coste real de render (medido con el renderizador del juego)

| medida | valor |
|---|---|
| llamadas de dibujo | 235 |
| triángulos | 8240 |
| geometrías en memoria | 55 |
| texturas | 6 |
| sombras | desactivadas (calidad media) |

Comparación de mallas por jugador (mismo método, misma máquina):

| | v0.3.5 (antes) | v0.4.0 (calidad baja) | v0.4.0 (calidad media) |
|---|---|---|---|
| mallas por jugador | 35 | **30** | 53 |
| triángulos por jugador | 1458 | 1358 | 2000 |
| 4 jugadores | 140 mallas / 5832 tri | 120 mallas / 5432 tri | 212 mallas / 8000 tri |

Es decir: a calidad media la mejora visual cuesta +72 mallas y +2168 triángulos
en total para los cuatro, y a calidad baja **baja** respecto a v0.3.5 (30 vs 35
mallas por jugador). Cuando los fps caen, `auto` reduce el detalle.

## 5. Rally con contacto real (mismo entorno)

4 puntos seguidos con el "humano competente" de siempre:
3 contactos de pala reales (los mismos que eventos `golpe`), la repetición
grabando el gesto de cada jugador (24-30 frames con gesto activo por punto) y
`estadoEn(0,2 s).s = ["saque", null, null, null]` → **la repetición muestra el
golpe registrado**, no jugadores andando.

Cifras deterministas (Node, semilla fija, mismo bot): 2,93 contactos/punto
contra principiante, 4,38 contra intermedio, 4,23 contra profesional.

## Lo que no puedo afirmar

Que **se vea** bien. No hay capturas en este entorno. Lo comprobado aquí es
 geometría, medidas dentro del juego real, animaciones y pruebas automáticas
(537 comprobaciones, 0 fallos). La validación visual es tuya y está anotada en
`PROGRESO.md`.
