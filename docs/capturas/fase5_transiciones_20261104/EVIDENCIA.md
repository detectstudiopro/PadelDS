# Evidencia — Fase 5: transiciones, recuperación y repeticiones con golpes (4 de noviembre de 2026)

**Dónde se ha tomado:** dentro del juego real, en el navegador
(`http://localhost:8585`), con los módulos reales. La pestaña no es visible en
este entorno, así que `requestAnimationFrame` no dispara: el paso del motor y de
la grabación se hicieron a mano a 1/60 (mismo código, mismo motor).

## 1. La repetición graba el gesto de cada jugador

Tres puntos seguidos (`dificultad: intermedio`), contando los frames grabados
que tienen un gesto activo (`swing > 0`):

| punto | frames jugados | frames grabados | frames con gesto activo |
|---|---|---|---|
| 1 | 111 | 110 | 23 |
| 2 | 241 | 240 | 32 |
| 3 | 180 | 179 | 29 |

Al terminar el tercer punto la repetición queda lista:

```
lista = true
frames = 179
info = { duracion: 2,98 s, golpes: 3, motivos: ["junto al cristal"] }
estadoEn(0,3 s).s = ["saque", null, null, null]   ← el GESTO grabado, no posiciones
```

Es decir: `Repeticiones.grabar` guarda `[swing, tipoGolpe]` por jugador y
`estadoEn` lo devuelve, y `_pasoRepeticion` se lo pasa al personaje. **Antes**
`_pasoRepeticion` pasaba `swing: 0` siempre, así que en la repetición no había
ningún golpe animado: se veían cuatro jugadores andando.

## 2. La recuperación tras el contacto

Tras el contacto el personaje entra en la acción `recupera` (~0,3 s recogiendo
la pala hacia la posición de espera) y solo después vuelve a la locomoción.
Medido con `Personaje` + `Jugador` reales (`test/transiciones_prueba.js`):

```
contacto  -> _accion = "recupera"   (pala recogiéndose: > 0,02 m de movimiento)
0,32 s    -> _accion = "espera"     (locomoción normal)
```

ANTES se pasaba del golpe a la espera en el mismo frame: el brazo caía sin
seguimiento.

## Limitación honesta

Sin capturas PNG (el navegador de pruebas no tiene ventana visible). Falta que
lo veas tú: abre un partido, mira la repetición en cámara lenta y comprueba que
se ven los golpes, y que tras cada golpe el jugador recoge la pala antes de
volver a correr.
