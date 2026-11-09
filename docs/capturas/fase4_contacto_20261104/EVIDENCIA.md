# Evidencia — Fase 4: contacto real de la pala con la pelota (4 de noviembre de 2026)

**Dónde se ha tomado:** dentro del juego real, en el navegador
(`http://localhost:8585`), con los módulos reales del juego y `Motor.actualizar`
avanzando a 1/60 (la pestaña no es visible en este entorno, así que
`requestAnimationFrame` no dispara y el paso se hizo a mano: mismo código, mismo
motor, sin navegador visible).

**Qué se quería demostrar:** que el contacto entre la pala y la pelota es real —
ocurre en la ventana del gesto y quien cambia la velocidad de la pelota es ese
contacto— y que ya no lo resuelve una caja estática.

## Antes (medido en el mismo entorno, mismo `humanoCompetente`)

| medida | valor |
|---|---|
| contactos de pala que la física registraba | **0** (0 en 68 puntos) |
| eventos "golpe" | se registraban **al empezar el swing** (140 gestos → 140 eventos) |
| quién cambiaba la velocidad de la pelota | suelo, cristal y red. Los swings **no la tocaban nunca** |
| rally medido | 2,0 "golpes"/punto que en realidad eran gestos al aire |

Causa: `alAlcance` incluía `!estaGolpeando()`, así que la rama de contacto del
Motor era inalcanzable y `aplicarGolpeSiPosible` era código muerto. Peor: como
`golpear()` entraba por "sin alcance" en cuanto el swing llevaba un frame, la
pelota/no-pelota **cancelaba el gesto** (swing 0,28 → 0,26 → 0 → 0,28), así que
nunca pasaba del 6 % del barrido.

## Después (5 puntos seguidos, `dificultad: intermedio`, mismo humano de mentira)

| punto | frames | contactos de pala | cómo acaba |
|---|---|---|---|
| 1 | 447 (7,5 s) | 9 | doble bote, con globo, plano y víbora en el rally |
| 2 | 695 (11,6 s) | 19 | pelota fuera |
| 3 | 111 | 20 (acumulado) | pelota fuera / doble bote |
| 4 | 241 | 24 (acumulado) | doble bote / pelota fuera |
| 5 | 180 | 27 (acumulado) | pelota fuera |

Primer punto, golpe a golpe (velocidad de la pelota justo después del contacto):

```
t=1,73 s  B1 contacto  |v|=10,8 m/s  (devuelve el saque, y=1,19 m)
t=2,43 s  A1 contacto  |v|=16,1 m/s  (y=0,32 m)
...
punto: doble bote tras 7,5 s de rally
```

- La pelota sale con la potencia y el tipo decididos: los multiplicadores de
  `Pelota.golpear` (plano 1,00, remate 1,35, dejada 0,42, globo 0,72 con el
  doble de vertical...) ya se notan, y en los rallies aparecen globos, bandejas,
  víboras, voleas y remates según decide la IA.
- El evento "golpe" se registra **en el contacto**: un gesto que no llega a la
  pelota no cuenta (comprobado en `test/contacto_real_prueba.js`).
- La caja estática (`cajaPala`, la placa de 4 cm a 0,55 m) **deja de actuar
  mientras dura el gesto** para no rebotar dos veces en el mismo frame; sin
  gesto sigue haciendo de red de seguridad.
- El gesto del personaje ahora acompaña a la pelota: la cinemática inversa se
  centra en la ventana de contacto (antes se aplicaba entera en el primer frame
  del swing, con la pala apuntando a un sitio por el que la pelota ya había
  pasado) y el lanzamiento/agachado se recalculan cada frame contra la pelota
  viva.

## Medidas de ritmo (Node, determinista, semilla fija)

| nivel | contactos/punto | duración del punto |
|---|---|---|
| principiante | 2,93 | 2,87 s |
| intermedio | 4,38 | 4,91 s |
| profesional | 4,23 | 4,28 s |

Y la dificultad se nota en el resultado: con el mismo humano de mentira, A gana
16/30 contra un rival principiante y 14/30 contra uno profesional.

## Limitación honesta

No hay capturas PNG: el navegador de pruebas no tiene ventana visible
(`screenshot` responde *"needs a visible tab"*). Falta que lo veas tú en tu
MacBook: ahora los rallies son de verdad (3-5 golpes por punto) y el saque, la
devolución y el gesto deberían leerse como una jugada, no como una simulación.
