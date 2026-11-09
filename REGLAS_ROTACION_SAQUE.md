# PadelDS — Rotación reglamentaria del saque (juegos, sets y desempate)

**Fecha:** 3 de noviembre de 2026
**Alcance:** fija la regla de saque que ya está implantada en el motor (bloque 2 del SUPERPROMPT), la fórmula que la implementa, las pruebas que la cubren y sus límites. No toca física, controles ni gráficos.
**Fuentes:** Reglamento de Juego del Pádel (FIP), tal y como lo cita Wikipedia ES (artículo «Pádel»):

> *«Cada set está integrado por juegos, alternándose en el saque las parejas y los miembros de cada una de ellas.»*
>
> *«El tie break se iniciará sacando el jugador al que le corresponda hacerlo según el orden seguido en el set y lo hará desde el lado derecho de su pista: se jugará un solo punto. A continuación y respetando siempre el orden de saque mencionado anteriormente, se jugarán dos puntos, empezando a hacerlo desde el lado izquierdo y así sucesivamente.»*

---

## 1. Saque por juego (dentro del set)

**Regla:** el saque **cambia de pareja en CADA juego, gane quien gane**, y dentro de la pareja se **mantiene el orden establecido al empezar el set** (cada jugador saca cada 2 juegos de su pareja).

**Fórmula** (`Reglamento.servidorDeJuego(primerSaqueSet, ordenSaqueSet, n)`, `n` = juego 0-based):

```
pareja = (n par)  ? primerSaqueSet : pareja contraria
jugador = (⌊n/2⌋ + ordenSaqueSet) mod 2
```

Con A1 como primer sacador del partido, la secuencia de servidores es:
`A1, B1, A2, B2, A1, B1, A2, B2, …`

**Corrección aplicada:** antes, el equipo que ganaba el juego **conservaba el saque** (y al cambiar de pareja el jugador se reiniciaba a 0): el usuario sacaba todos los juegos. El motor pasó a la rotación reglamentaria en `Marcador._ganarJuego` → `juegosEnSet++` → `_aplicarRotacionSaque()`.

## 2. Elección inicial (decisión documentada)

El reglamento permite sorteo para decidir quién saca primero. **El motor no modela sorteo**: el partido empieza sacando **A1** (jugador controlado). Es una decisión de diseño simplificada, no un invento reglamento: todo lo demás (alternancia, orden, desempate) sigue la regla citada.

## 3. Rotación entre sets

Al ganar set (`Marcador._ganarSet`): `primerSaqueSet` se **invierte** (saca primero la pareja que NO sacó primero en el set anterior), `ordenSaqueSet = 0` (la nueva pareja que saca primera decide quién lo hace — modelado como jugador 0), `juegosEnSet = 0` y se limpia el estado del desempate.

## 4. Desempate (tie-break) — discrepancia detectada y resuelta (3 nov 2026)

**Discrepancia:** la primera implementación hacía `A1, A2, B1, B2` (1 punto por jugador, 2 por pareja). Eso **no** cumple ni el texto FIP («se jugará un solo punto» y después «dos puntos» por servidor) ni el requisito del SUPERPROMPT («desempate con secuencia de 2 puntos por servidor»).

**Regla corregida (FIP):** el jugador que correspondería al **siguiente juego** por la rotación abre el desempate con **UN SOLO punto** desde el derecho; a partir de ahí, **cada servidor juega DOS puntos consecutivos siguiendo la rotación de juegos** del set:

```
A1(1), B1(2), A2(2), B2(2), A1(2), B1(2), A2(2), B2(2), …
```

**Fórmula** (`Reglamento.servidorTieBreak(primerSaqueSet, ordenSaqueSet, juegosEnSet, t)`, `t` = turno 0-based del punto):

```
bloque  = (t === 0) ? 0 : ⌈t/2⌉
servidor = servidorDeJuego(primerSaqueSet, ordenSaqueSet, juegosEnSet + bloque)
```

El turno `t` cae en el «juego» `juegosEnSet + bloque`, así que el desempate **reutiliza la misma rotación que los juegos** y no puede divergir de ella. Como los bloques impares (t = 1, 3, 5…) son los primeros puntos de cada servidor de 2, **cada bloque de dos empieza en el lado izquierdo**, exactamente como pide el reglamento («empezando a hacerlo desde el lado izquierdo y así sucesivamente»).

Estado en `Marcador`: `tbPar`/`tbOrden` quedan anotados como información de quién abrió el desempate; el cálculo del servidor no depende de ellos sino de la rotación. El desempate se juega a 7 con 2 de ventaja (7-6 sigue, 8-6 set) y el set ganado se registra en `historialSets` con `tb: true`.

## 5. Lado del saque

- Cada punto **alterna el lado** (`Motor._punto` → `ladoSaque = ±1`), también dentro del desempate.
- **Todo juego nuevo —y el primer punto del desempate— empieza desde el DERECHO.** Corregido el 3 nov 2026: el flip anterior era incondicional, así que un juego de longitud impar (4-1 = 5 puntos) dejaba el juego siguiente empezando por el izquierdo. Ahora, si el punto termina juego/set/partido, `ladoSaque = 1` (derecho).
- El saque se lanza siempre cruzado hacia el cuadro diagonal correspondiente a ese lado (`objZ = -ladoSaque · 2.1`), validado por `Reglamento.cuadroSaqueValido`.

## 6. Implementación (dónde vive qué)

| Pieza | Archivo | Qué hace |
|---|---|---|
| `servidorDeJuego` | `src/reglas/Reglamento.js` | servidor del juego n (rotación por pareja/orden) |
| `servidorTieBreak` | `src/reglas/Reglamento.js` | servidor del turno t del desempate (bloques 1+2+2… sobre la rotación de juegos) |
| `puntoTieBreak` | `src/reglas/Marcador.js` | anota puntos del TB y recalcula el servidor de cada turno |
| `_ganarJuego` / `_ganarSet` / `_aplicarRotacionSaque` | `src/reglas/Marcador.js` | rota tras cada juego; reinicia/invierte entre sets |
| `nombreSacador()` | `src/reglas/Marcador.js` | **única fuente** del nombre «A1»…«B2» para HUD y pruebas |
| `sacadorActual()` / `_saqueIA` / `ladoSaque` | `src/motor/Motor.js` | quién saca de verdad, IA que saca sola, lado derecho/izquierdo |
| HUD «Saca NOSOTROS (A1)» | `js/main.js` | pinta `marcador.nombreSacador()` — no calcula nada por su cuenta |

## 7. Pruebas

**Unitarias — `test/saque_rotacion_prueba.js` (30 checks, primer paquete de `npm run pruebas`):**

| Grupo | Cubre |
|---|---|
| 1-2 | primer juego; el saque cambia de pareja en **cada** juego |
| 3-4 | set completo 6-0 (cada jugador cada 2 juegos de su pareja); orden dentro de la pareja |
| 5 | cambio de set (la otra pareja empieza; el orden se reestablece) |
| 6 | desempate FIP: A1 un punto, después 2 por servidor (A1,B1,B1,A2,A2,B2,B2,A1,A1) |
| 7 | reinicio de partido (marcador y saque inicial) |
| 8 | coherencia HUD ↔ motor (`nombreSacador()` vs estado real) |
| 9 | Motor en dobles: los 4 jugadores respetan el orden |
| 10 | el equipo del usuario **no** conserva el saque (4 de 8 juegos) |
| 11 | lado del saque: derecho al empezar partido, juego impar (4-1) y desempate; alterna dentro del juego |

**E2E en navegador real (13 checks):** primer saque del controlado; HUD coherente; sin teletransportes al colocarse; el juego acaba y vuelve al saque; el turno pasa a B1; **el botón SACAR NO sirve en turno rival**; el motor saca solo cuando le toca; secuencia `A1,B1,A2,B2,A1,B1,A2` en 7 juegos; A sacó 4 de 7; sin errores de consola; el bucle no falla.

**Estado:** suite completa `npm run pruebas` = **434/434**; E2E rotación = **13/13** (3 nov 2026).

## 8. Límites y decisiones abiertas

- **Sin sorteo inicial** (A1 por defecto, apartado 2) y **sin modo individual** en el motor (es dobles, 4 jugadores fijos).
- El **gesto** de saque (animación de preparación, lanzamiento y contacto) es la **Fase 3** del plan de animaciones: hasta entonces el saque sale sin gesto (auditoría v0.3.4, punto 8). La regla de quién saca ya está cerrada; el que tiene el turno será quien ejecute el gesto.
- **Punto de oro** desactivado por defecto (`ajustes.puntoDeOro: false`): 40-40 clásico con ventaja. La opción existe en Ajustes.
- El sorteo, el cambio de lado entre games (los jugadores cambian de lado a 4-4 en el set, si procede) y la norma de recepción por parejas no están modelados.
