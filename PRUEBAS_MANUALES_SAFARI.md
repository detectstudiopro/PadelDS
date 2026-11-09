# PadelDS - Pruebas visuales manuales (Safari)

> **Por que existe este documento.** Las 619 pruebas automaticas cubren toda la
> logica, la geometria y la cinematica inversa de los personajes, pero **no
> pueden mirar la imagen**: el Chrome de este equipo no tiene WebGL (comprobado:
> `getContext('webgl2')` y `getContext('webgl')` devuelven null) y
> `safaridriver --enable` pide contraseña. Esta guia es lo que hay que hacer a
> mano en Safari, con el orden en el que conviene mirar.

## v0.6.2 — comprobado en el juego real (7 de noviembre de 2026)

Mismo método: se avanza el partido con el JavaScript real de la página, se
captura el canvas y se envía a un receptor local. Todo lo de abajo está
**medido**, no estimado.

### Lo que se ve y funciona

- **Los cuatro jugadores son humanos**: dos hombres (Xbot con la cara
  trasplantada del avatar: ojos, nariz, boca y bigote) y dos mujeres (Eva, con su
  pelo y su cara). Equipos diferenciados: azul el A, verde el B.
- **Ropa del equipo**: los hombres llevan polo azul, pantalón corto hasta la
  rodilla y zapatillas blancas; las mujeres, camiseta del color del equipo sobre
  su ropa original (pliegues y costuras a la vista).
- **La pelota ya no flota**: durante el saque se ve EN LA MANO del sacador
  (posición de la malla a 6 cm del hueso de la mano, medido) y el sacador adopta
  la pose reglamentaria, con el brazo sin pala delante del cuerpo a la altura de
  la cintura.
- **Se ve quién manda**: el halo del jugador controlado son ahora dos anillos.

### Medidas tomadas

| Medida | Valor |
|---|---|
| Cabeza trasplantada (alto, en mundo) | 0,34 m (con pelo) sobre 0,174 m de cabeza del esqueleto |
| Desviación de la cabeza trasplantada | encaja: alto del hueso 0,174 m, piezas hasta 0,160-0,19 m |
| Pelota en la mano | malla a 6 cm del hueso de la mano, a 0,86 m de altura |
| Triángulos por jugador | ~48.000 el masculino, ~27.000 la femenina |
| Comprobaciones automáticas | 619, 0 fallos |

### Lo que NO se ha podido comprobar aquí

- **Safari real con GPU real**: este equipo no tiene WebGL en el navegador
  disponible (`getContext('webgl2')` devuelve null), así que las capturas son de
  un renderizado por software. El rendimiento medido aquí (ms/frame) es
  **pesimista**: con GPU real será bastante mejor.
- **Rendimiento en el MacBook Air de referencia** (Intel i5 1,6 GHz, 8 GB,
  gráficos integrados): no medido en ese equipo.


## Lo que ya esta comprobado en la Fase 3.1 (v0.3.1)

Con el mismo metodo (JavaScript real de la pagina, captura del canvas de Safari
y su envio a un receptor local en 127.0.0.1:8686), comprobado en esta version:

- **Una pala por jugador.** Recorriendo el esqueleto de los cuatro personajes:
  1 pala, 1 cara y 1 mango por jugador (antes salian dos). La mano izquierda
  queda vacia y la pala cuelga de la derecha.
- **Sin banda verde.** El marco del cristal de fondo pasó de ~10 % a ~1,5 % del
  alto de la imagen (medido por su tamaño angular desde la camara).
- **Pelota visible en vuelo.** Capturada en pleno recorrido a 17,4 m/s con su
  halo y su estela (`docs/capturas/safari_pelota_estela_v031.png`).
- **Control de camara con raton.** Arrastre real de 168 px sobre el lienzo:
  40,2 grados de giro, la posicion NO cambia (`-16,6,0` antes y despues).
  Captura de la vista girada: `docs/capturas/safari_control_raton_v031.png`.
- **Vista general.** Camara 1 en (-16, 6, 0) con los cuatro jugadores enteros
  dentro (`docs/capturas/safari_vista_general_v031.png`).
- **FPS medidos** con un contador de `requestAnimationFrame` durante 6 s:
  35,4 fps en calidad automatica y 41,0 fps en calidad baja (lienzo de
  1320x805, cuatro personajes, sombras activas en automatica).

Lo que **sigue sin poderse comprobar** automaticamente: el tacto del trackpad,
como se ve en pantalla completa y en un monitor externo. Para eso estan las
pruebas de abajo.

## Lo que ya esta comprobado (Fase 3)

En Safari, con WebGL, sobre el renderizador real:

- `MDS_PADELDS_DIAG()` devuelve `webgl: true`, `personajes: 4`, `pelota: true`,
  `objetos: 27`, el tamaño real del lienzo y la camara activa.
- Captura real del canvas de Safari en `docs/capturas/safari_partido_4_jugadores.png`:
  se ven los **cuatro personajes humanos** (cabeza, torso, brazos, piernas y
  pala), la pista con sus lineas, la red con su banda blanca, los cristales con
  marco y las gradas.

Lo que **no** se puede comprobar asi: como se ve en pantalla completa, a cuantos
fps va en este Mac, o como sienta en un monitor externo. Para eso estan las
pruebas de abajo.

## Como ponerlo en marcha

```bash
cd ~/PadelDS
node servidor.cjs
```

Y en Safari abre:

```
http://localhost:8585
```

El servidor responde HTTP 200 y solo escucha en `127.0.0.1`, asi que no sale de
este Mac. Para pararlo, `Ctrl+C`.

Conviene tener la consola de Safari abierta (`Option + Cmd + C`), porque la
primera comprobacion se hace con una funcion de diagnostico.

---

## 1. Que se ve la pista y los cuatro jugadores

Es la comprobacion mas importante de la Fase 3.

1. Pulsa **Partido rapido**.
2. **Deben verse los cuatro personajes humanos**: dos con camiseta azul
   (nosotros) y dos con camiseta verde (rivales), cada uno con su pala.
3. Comprueba en cada uno: cabeza, torso, brazos que se mueven, piernas que dan
   el paso, y la pala en la mano.
4. En la consola:

   ```js
   MDS_PADELDS_DIAG()
   ```

   | campo | valor esperado | si no es asi |
   |---|---|---|
   | `webgl` | `true` | el navegador no ha dado contexto WebGL |
   | `personajes` | `4` | la escena no construyo los personajes: pantalla negra |
   | `pelota` | `true` | igual: falta la pelota |
   | `canvas.w` / `canvas.h` | mas de 100 | pantalla negra por medida |
   | `objetos` | 20-30 (pista, red, cristales, gradas, 4 grupos de personaje) | la escena no se construyo |
   | `estado` | `"jugando"` | el partido no arranco |

5. Redimensiona la ventana: la pista debe seguir viendose entera.

**Si sale el aviso "Sin 3D en este navegador"**: el juego sigue funcionando
(marcador y saque avanzan), pero sin pista dibujada. Eso es correcto en un
navegador sin WebGL; el objetivo es que en Safari NO salga.

## 2. Un punto de principio a fin

1. Pulsa **SACAR**. Los jugadores caminan primero a su sitio de saque (si pulsas
   antes, el juego avisa de que se estan colocando).
2. La pelota debe salir y **botar en el cuadro de recepcion**.
3. Mueve al jugador y golpea. Fijate en que **la pala toca la pelota** en el
   momento del golpe, y que el personaje se lanza o se agacha cuando hace falta.
4. Al terminar el punto, los jugadores deben **celebrar o mostrar derrota**
   (brazos en alto o manos a la cadera) durante un momento, y luego volver a su
   sitio andando.

## 3. Las tres camaras

Pulsa **CAM** (o los botones 1/2/3 de arriba a la derecha) durante el partido:

| Camara | Que debe pasar |
|---|---|
| 1 (general) | Se ve la pista ENTERA con los cuatro jugadores, desde detras de nuestro fondo. Es la comoda para jugar. |
| 2 (primer plano) | Camara cerca de nuestro jugador, siguiendole. No debe meterse dentro del cristal ni salirse de la pista. |
| 3 (lado contrario) | Vista desde el fondo del campo rival. Orientacion distinta pero util. |

En las tres: la pelota no debe perderse de vista y el cambio no debe dar un
salto seco (es un travelling suave; al cruzar la pista la camara sube un poco,
como una grua).

## 4. Los ocho golpes

Da unos toques con cada golpe y comprueba que el personaje cambia de postura:

- **Volea** y **plano**: golpe corto de delante, torso girado.
- **Globo**: el personaje se agacha y la pala sube de abajo hacia arriba.
- **Remate**: el brazo sube por encima del hombro.
- **Dejada** y **defensivo**: postura recogida, pala baja.
- **Vibora** y **bandeja**: torso muy girado.

## 5. Repeticiones

1. Juega hasta un punto con 5 o mas golpes, con un remate, o con la pelota
   yendose al cristal.
2. **Debe salir sola** una banda morada arriba con "REPETICION" y el motivo, y
   el punto debe volver a verse a camara lenta (los personajes se mueven).
3. Pulsa cualquier tecla: la repeticion se corta y el partido sigue.
4. Los puntos cortos **no** deben provocar repeticion.
5. En **Pausa / Ajustes**, desmarca "Repeticiones": a partir de ahi no debe
   aparecer ninguna.

## 6. Ajustes graficos

En **Pausa / Ajustes / Calidad**, cambia entre Bajo / Medio / Alto:

| Nivel | Que debe cambiar en pantalla |
|---|---|
| Bajo | Imagen mas basta (menos resolucion de render), se ve menos lejos y los personajes tienen menos detalles (sin ojos ni orejas). |
| Medio | Termino medio, con la estela de la pelota y las texturas. |
| Alto | Imagen mas nitida, se ve hasta el fondo de las gradas, bordes suavizados y **sombras** en el suelo. |

El antialias y el detalle de las esferas se aplican al empezar el siguiente
partido; la resolucion, la distancia de dibujo, la niebla y las sombras cambian
al momento.

Con **Automatico**, el juego se ajusta solo segun los fps: si va justo, debe
bajar la resolucion y aparecer un aviso abajo ("Graficos: bajada a x...").

## 7. Torneos

1. En el menu, **Torneos** -> **Nuevo torneo (4 parejas)**.
2. Debe aparecer el cuadro: "Semifinales (ronda 1 de 2)" con 2 enfrentamientos;
   el nuestro sale resaltado y con boton **Jugar**.
3. Pulsa **Jugar**. Al acabar el partido (ganes o pierdas) se vuelve solo a la
   pantalla del cuadro: el otro partido debe estar resuelto y aparecer la
   **Final**.
4. Juega la final. Al terminar debe decir **Campeon** y el progreso de arriba
   (torneos jugados / titulos / finales) debe haber subido.
5. Prueba tambien el torneo de 8: debe tener Cuartos -> Semifinales -> Final.

## 8. Controles y pausa

- Mueve con las teclas configuradas; **Tab** cambia de jugador y el HALO debe
  pasar al otro.
- **Esc** pausa y muestra el menu de pausa.
- En pantalla tactil: joystick a la izquierda, botones a la derecha.

---

## 9. Camara con raton y trackpad (nuevo en v0.3.1)

Con el partido en marcha y la camara general (boton 1 o CAM):

1. Arrastrar con el raton sobre la pista: la vista gira a la izquierda o a la
   derecha. Tiene que ser suave y continuo, sin saltos.
2. Arrastrar hacia arriba o abajo: cambia el angulo vertical, pero con tope: no
   se puede terminar mirando al cielo ni al suelo.
3. Soltar y no tocar nada: la camara se queda mirando donde la dejaste, pero
   **sigue en su sitio** (no se desplaza): no debe atravesar cristales ni suelo.
4. Pulsar 1 (o CAM): vuelve la vista normal de la camara general.
   Nota: si ya estas en la 1 y pulsas 1, tambien tiene que volver.
5. Trackpad: el mismo arrastre con dos dedos o con el dedo sobre la superficie,
   segun como lo tengas configurado. Lo que importa es que gire en los dos
   ejes y que no haya movimiento invertido.
6. Durante todo el rato: el joystick y los botones de golpe tienen que seguir
   respondiendo (los gestos de toque no mueven la camara).

## Que no se ha podido comprobar automaticamente

- La imagen en pixeles en Chrome (no tiene WebGL en este equipo).
- El tacto real del trackpad: lo automatico dispatcha eventos pointer, que no
  son exactamente lo mismo que arrastrar el dedo.
- Como se ve en pantalla completa y en un monitor externo.
- El acabado fino (colores, tamaño aparente de los personajes, texturas) en una
  pantalla grande.

Los fps si que estan medidos (35,4 en automatica y 41,0 en baja, lienzo de
1320x805), pero en una ventana: en pantalla completa pueden bajar.

Si algo falla, lo mas util es apuntar: que pantalla, que accion justo antes, que
pone `MDS_PADELDS_DIAG()` en la consola y si hay errores en la consola.


## v0.5.0 — personajes con malla y animaciones reales (pendiente de probar en Safari)

Los modelos se cargan con GLTFLoader, que en Safari usa `createImageBitmap` a
partir de Safari 15; por debajo de eso cae solo al camino antiguo con `Image`.
No hay nada más específico de Safari en el código nuevo, pero HAY QUE MIRAR:

1. **Que los cuatro jugadores se vean como personas** (no como siluetas
   desarmadas). Si alguno saliera torcido o con los pies por el suelo, es la
   adaptación de clips (`retargetClip`), no la carga.
2. **Que anden sin patinar**: al mover al jugador, el pie de apoyo se queda
   clavado y el cuerpo pasa por encima.
3. **Que la pala llegue a la pelota** en el contacto (se ve el toque).
4. **Rendimiento con los cuatro**: si va a tirones, bajar la calidad gráfica en
   Ajustes (sombras y detalle), que no toca los modelos.
5. **Que el saque, los golpes y el marcador sigan funcionando igual** (la
   física no ha cambiado: se ha comprobado en Chrome con saque, 3 golpes y
   punto en una secuencia completa).


## v0.6.0 — qué mirar además (zoom, ropa y contacto)

1. **Zoom**: rueda del ratón acercay aleja sin tirones; en el móvil, pinza con
   dos dedos sobre la pista. Las teclas `+`, `-` y `0` hacen lo mismo. Comprobar
   que la cámara NUNCA se mete en el suelo ni atraviesa un cristal.
2. **La ropa**: los dos hombres llevan la camiseta y el pantalón del color de su
   equipo; las dos mujeres, su propia ropa. Si alguien saliera sin color o con el
   color cambiado, es el clon de materiales de `Humano.js`.
3. **El contacto**: en el golpe, la pala debe acompañar a la pelota (medido en
   Node: 1,2 cm de desfase). Si la pala pasa de largo, es el arco de golpe.
4. **Que no patinen**: al andar, el pie de apoyo se queda en el sitio donde
   aterrizó. En la carrera puede patinar un poco (~40 %): es el punto que queda
   documentado como no resuelto del todo.
5. **Que sigan funcionando** saque, golpes, marcador y las reglas: la física no
   ha cambiado.


## v0.6.1 — revisión tras el cambio de modelos (pendiente en Safari)

Los modelos cambiaron (Xbot + Michelle) y se añadió IBL con `RoomEnvironment`.
Cosas que Safari puede tratar distinto:

1. **`PMREMGenerator` / `scene.environment`**: necesita WebGL2 en la práctica. En
   Safari antiguo (sin WebGL2) el juego debe seguir funcionando igual, solo que
   más plano; está dentro de un try/catch.
2. **`geometry.attributes.color` + `vertexColors`** (la ropa por vértices): es un
   atributo estándar, pero conviene mirar que los colores de equipo se vean bien
   y no apagados.
3. **Tres modelos cargando a la vez** (~8 MB): comprobar el tiempo hasta el menú.
   Si tarda, el partido ya espera, así que no debería salir con muñecos.
4. **Rendimiento con 4 jugadores**: 155.000 triángulos en pantalla frente a los
   ~90.000 de v0.6.0. En el MacBook Air con gráficos integrados, si va a tirones,
   bajar los ajustes gráficos a "bajo" (baja el `environmentIntensity` y las
   sombras).
5. **Que el pie no patine** al andar y que la pala se vea proporcionada.
