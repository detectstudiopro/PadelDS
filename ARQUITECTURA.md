# PadelDS — Arquitectura y decisiones técnicas

## FASE 3.1 — Correcciones tras la prueba real (v0.3.1)

La prueba manual en Safari de v0.3.0 dejó cuatro defectos. La lección
arquitectónica de esta fase es que **las medidas se hacen antes de decidir**:
casi todos los defectos venían de asumir tamaños y posiciones sin medirlas.

**Una sola pala por jugador.** `_crearBrazo` no era una pieza cerrada: creaba
la pala sin preguntar a qué brazo servía, y los dos brazos eran idénticos.
Ahora recibe `conPala` y solo la mano derecha lleva pala. El personaje
sigue siendo un árbol de `THREE.Group` con esqueleto real, pero la pala es
**una** y cuelga de la muñeca (0,525 m hasta el centro de la cara).

**Cámara general: posición por ángulo, no por gusto.** Las cámaras 1 y 3
estaban a 1,3 m del marco del cristal de fondo, a la altura de sus ojos: el
marco (verde, 12 cm) ocupaba ~10 % de la imagen y caía en la misma fila de
píxeles que la banda de la red. Ahora están a (∓16, 6, 0) con FOV 60/62. El
cálculo que las justifica: un jugador en la esquina profunda de su mitad
(z = ±4,6) queda a 39,8° del eje, dentro del semi-FOV horizontal de 43,4°.
`test/camaras_prueba.js` comprueba ese peor caso explícitamente.

**Mirada manual sin romper la geometría.** `Camaras.raton(dx, dy)` gira la
dirección de la vista, **nunca la posición**: la cámara no puede meterse dentro
de un cristal, del suelo ni de la red, y el límite de 0,6 rad impide mirar al
cielo. Decisión importante: el giro se aplica a una **copia** de `_vista` al
final de `seguir()`. Al aplicarlo sobre `_vista` (que se reutiliza como estado
de suavizado) el giro se reacumulaba cada frame: 14° pedidos se convertían en
56° medidos.

**Configuración de la escena independiente del renderizador.** `Escena.aplicarCalidad`
se saltaba entera si no había WebGL, y `main.js` solo la llamaba con WebGL: la
estela se quedaba apagada aunque la calidad la pidiera. Ahora lo que no dependa
de WebGL se aplica siempre.

**Visibilidad de la pelota sin tocar la física.** El radio es y sigue siendo
0,032 m. Añadir tamaño habría roto rebotes y tiempos. Lo que se ha añadido es
**luz propia** (`emissive`) y un **halo** de 0,19 m que solo es un disco
billboard con degradado radial: se puede apagar y no sustituye a la pelota.

## FASE 3 — Personajes humanos y acabado visual

```
src/jugadores/Personaje.js   Jugador humano completo: esqueleto con articulaciones,
   └─ lo consume main.js      ropa, pala, poses de los ocho golpes y cinematica
                              inversa para llevar la pala a la pelota.
src/motor/Escena.js          Pista con texturas de canvas (lineas, red, cristal),
   └─ texturas propias        estela de la pelota y sombras en calidad alta.
```

**Decision: los personajes NO tocan la fisica.** El personaje recibe la posicion
y el estado del motor (`Jugador.pos`, `swing`, `tipoGolpe`) y dibuja. Lo unico
que se permite es un desplazamiento VISUAL (lanzamiento hacia la pelota,
agachado) que no altera `jugador.pos`: la fisica sigue usando la posicion real,
asi que la representacion no puede "engañar" al juego.

**Decision: cinematica inversa en forma cerrada, no iterativa.** La pala
prolonga el antebrazo, asi que el problema es de dos huesos y se resuelve con la
interseccion de dos circunferencias. La version iterativa divergia y dejaba la
pala a 0,4 m de la pelota.

**Decision: nada de recursos descargados.** Las texturas (lineas de la pista,
reja de la red, costura de la pelota, reflejos del cristal) se pintan con canvas
en tiempo de ejecucion. Sin descargas, sin problemas de licencia y sin esperas
al cargar.

**Decision: los personajes caminan a su sitio de saque.** Antes
`_colocarSaque()` los teletransportaba (9,5 m en un frame). Ahora les marca un
destino y andan; el saque no se permite hasta que han llegado
(`Motor.preparando`), con aviso en la interfaz.

## FASE 2 — Módulos anadidos y como encajan

```
src/motor/Calidad.js        Ajustes gráficos REALES (pixelRatio, distancia de
   └─ lo consume              dibujo, niebla, antialias, detalle). Se pasa a
      Escena.montar({calidad}) y se aplica en cada frame si es automático.
src/motor/Repeticiones.js   Grabación/reproducción de puntos por DATOS reales
   └─ lo consume main.js      (pelota, 4 jugadores, marcador por frame), cámara
      (_bucle → _grabarPunto → _pasoRepeticion) lenta y criterios de punto
                             destacado. No toca el motor: lo observa.
src/camaras/Camaras.js      3 cámaras con posición y orientación suavizadas por
   └─ Escena.pintar() usa    separado; `conmutar` tambien actualiza
      camaras.actual         `escena.camara` para que el cambio llegue al render.
src/torneos/Torneos.js      Eliminatorias (4/8 parejas ficticias), simulación
   └─ lo consume main.js      por semilla, Progreso local. El motor no sabe de
      (pintarTorneo,         torneos: `main.js` traduce el marcador final a un
       jugarEnfrentamiento,  resultado del cuadro.
       _finPartido)
```

**Decisión importante: el motor no conoce la interfaz.**
El motor (`src/motor/Motor.js`) no sabe qué es un menú, una cámara ni un
torneo. `js/main.js` es la única pieza que traduce: mira el marcador para
saber quién ganó, lee `pelota.pos` para grabar y usa `camaras.actual` para
pintar. Asi cualquier cosa nueva (repeticiones, torneos, ajustes) se puede
probar en Node sin navegador, que es lo que permite tener 278 comprobaciones
automáticas.

**Decisión: el azar se inyecta, no se lee de `Math.random()` directamente.**
`Motor(semilla)` crea un generador y se lo pasa a las IA. Sin esto, dos
ejecuciones de la misma prueba daban 34/35 y 35/35, y no se podía distinguir un
fallo real de la suerte.

**Decisión: la interpolación de la repetición no inventa movimiento.**
A cámara lenta el instante cae entre dos frames grabados. Se interpola entre
las dos posiciones REALES contiguas; no se genera ninguna trayectoria nueva.

## FASE 0 — Inspección del entorno (hecha)

| Dato | Valor |
|---|---|
| Equipo | MacBookAir8,2 (Intel Core i5-8210Y, 1,6 GHz, 2 núcleos / 4 hilos) |
| RAM | 8 GB |
| Sistema | macOS 14.8.9 (23J631) |
| Navegador destino | Safari (presente en /Applications) |
| Node / npm | v24.20.0 / 11.19.0 |
| Disco libre | 4,2 GB (suficiente) |
| Carpeta `~/PadelDS` | no existía: proyecto nuevo, nada que conservar |
| Otros proyectos | `~/LibraryDS`, `/Users/albertruiz/MusicDetectStudio`: **no se tocan** |

## Decisiones y motivos

**1. Three.js (r180), no Babylon.js.**
En este hardware (2 núcleos, 1,6 GHz, 8 GB) manda el peso y el control.
Three.js renderiza WebGL con menos overhead que Babylon y, sobre todo, deja el
bucle de render y la escena bajo control nuestro: podemos fijar LODs, apagar
sombras y mantener 60 fps con modelos sencillos, que es el objetivo de la
Fase 1. Babylon habría sido válido, pero su motor de físicas y su peso no
aportan nada a un pádel con una pelota esférica y colisiones que podemos
resolver exactamente.

**2. Física propia, no motor de físicas genérico (cannon/Ammo).**
La pelota de pádel es una esfera con rebotes contra planos (suelo, cristales),
una red (cilindro) y palas (cajas orientadas). Resolver esfera–plano y
esfera–caja a mano es exacto, baratísimo y, sobre todo, *determinista y
probable en Node sin WebGL*. Un motor genérico añadiría coste y restaría
control (y en un i5 de 1,6 GHz se notaría).

**3. Lógica de reglas, puntuación, física e IA sin dependencia de Three.js.**
Todo el cómputo (pelota, colisiones, reglas, marcador, IA) trabaja con
números propios en `src/fisica/vec3.js`. Three.js solo pinta. Consecuencia
directa: las pruebas automáticas de reglas, física y colisiones se ejecutan en
Node, sin navegador, y valen para producción.

**4. ES modules servidos por un servidor estático propio, sin bundler.**
`vendor/three.module.js` se copia del paquete npm (con `three.core.js`, que
importa) y se importa por ruta relativa. Nada de build, nada de Vite: recarga
inmediata y menos piezas que se rompan. El servidor local es un fichero Node
de 60 líneas en `servidor.js`.

**5. Persistencia local sin servicios externos.**
`localStorage` para configuración y personajes; IndexedDB solo si hace falta
guardar partidas grandes. Nada sale del equipo.

## Arquitectura por capas

```
index.html            HUD, menú, joystick y botones táctiles (DOM)
vendor/               three.module.js + three.core.js (copiados de npm)
servidor.js           servidor local de desarrollo (solo localhost)
src/
  main.js                 arranque: detecta modo (táctil/teclado) y monta el Motor
  motor/
    Motor.js              bucle principal (físicas -> IA -> reglas -> render -> HUD)
    Escena.js              pista, red, cristales, luces, LODs
  fisica/
    vec3.js                vector 3D mínimo (~1 KB, sin dependencias)
    Pelota.js              simulación: velocidad, gravedad, efecto, rebotes
    Colisiones.js          esfera–plano, esfera–caja, red y palas
  jugadores/
    Jugador.js             entidad: posición, pala, estados, swing
    ControladorHumano.js   intención (teclado o táctil) -> movimiento/golpe
    Personaje.js           muñeco procedural (primitivas): sistema original
    Humano.js              personaje con malla y animaciones reales (glTF)
    fabrica.js             elige cuál de los dos se usa (con vuelta atrás)
  ia/
    IA.js                  posicionamiento y decisión de golpe por dificultad
  reglas/
    Reglamento.js          punto, falta, saque, dobles
    Marcador.js            puntos, juegos, sets, partido
  controles/
    Teclado.js  Tactil.js  ConfigControles.js  (redefinir teclas + persistencia)
  camaras/
    Camaras.js             3 cámaras conmuitables en caliente
  ui/
    HUD.js                 marcador, saque, jugador activo, avisos
    Menu.js                menú principal (mínimo en Fase 1)
  datos/
    Persistencia.js        guardar/cargar ajustes y partidas
test/
  *_prueba.js              pruebas en Node (sin navegador)
pruebas-navegador/         comprobaciones reales en Safari por CDP
```

Regla de dependencia: `reglas/` y `fisica/` **nunca** importan Three.js.
`motor/`, `ui/` y `camaras/` son la capa que sí lo hace.

## Estado de fases

| Fase | Estado |
|---|---|
| 0 — Inspección y arquitectura | **completada** |
| 1 — Primer prototipo jugable | **completada** (partido de dobles jugable, 119 pruebas + 28 en navegador) |
| 2 — Reglas y jugabilidad | en curso |
| 2 — Reglas y jugabilidad | pendiente |
| 3 — Contenido y personalización | pendiente |
| 4 — Calidad visual | pendiente |
| 5 — Móvil y optimización | pendiente |
| 6 — Auditoría final | pendiente |

```
