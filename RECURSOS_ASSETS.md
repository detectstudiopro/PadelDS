# Recursos gráficos de PadelDS y sus licencias

Todo lo que hay en `assets/` es de descarga libre y se usa con su licencia. Este
fichero existe para que se sepa, sin abrir el modelo, de dónde viene cada cosa y
qué se puede hacer con ello.

## Resumen

| Fichero | Origen | Licencia | Peso |
|---|---|---|---|
| `assets/modelos/Xbot.glb` | **Mixamo** (personaje "Xbot": cuerpo masculino atlético, esqueleto Mixamo estándar con 67 huesos y 7 animaciones propias), publicado en los ejemplos de three.js | Mixamo EULA: uso gratuito, **uso comercial incluido**, con atribución | 2,93 MB |
| `assets/modelos/Eva.glb` | **Mixamo** (personaje "Eva J. Gonzales": cuerpo femenino, piel, pelo y cara de verdad, con SUS PROPIAS animaciones Idle/Walk/Run/Dance; convertido de FBX a GLB con texturas de 1024) | Mixamo EULA: uso gratuito, **uso comercial incluido**, con atribución | 10,16 MB |
| `assets/modelos/Deportista.glb` | **ReadyPlayerMe** (avatar con cara texturizada, ojos, dientes, barba y ropa en mallas separadas). **Solo se usa como DONANTE DE CARA** para Xbot: su cuerpo necesita retarget y se retuerce (medido: torso y rodillas en posturas imposibles) | ReadyPlayerMe: assets con licencia Apache 2.0 / RPM, gratuitos con atribución | 1,84 MB |
| `assets/modelos/Soldier.glb` | Mixamo (personaje "Soldier"). **Ya no se usa como personaje**: se quedó solo por sus animaciones (idle/andar/correr), que son las que se adaptan a los otros dos | Mixamo EULA: uso gratuito, **uso comercial incluido**, con atribución | 2,16 MB |
| `assets/modelos/eve_anims/*.fbx` | Mixamo: animaciones propias de Eva (Idle, Walk, Run, Dance), fuente de la conversión | Mixamo EULA | 2,30 MB |

Nada más se ha descargado: no hay texturas, ni sonidos, ni tipografías externas.
La pista, la pelota, la red, el marcador y las cámaras son del proyecto.

## Atribución (exigida por las licencias)

> Contiene recursos de **Mixamo** (mixamo.com) y de **ReadyPlayerMe**
> (readyplayer.me), usados bajo sus licencias gratuitas que permiten uso
> comercial con atribución.

Los modelos **no se redistribuyen como parte de una obra derivada**: el código
de PadelDS es del proyecto y los modelos se sirven desde `assets/` solo para
ejecutar el juego en local.

## Cómo se usan

- **Masculinos (A1, B1)**: Xbot + la cara trasplantada del avatar de
  ReadyPlayerMe. Xbot porque con sus propias animaciones la locomoción es exacta
  (sin retarget); el avatar como donante de cara porque es el único accesible sin
  cuenta que la tiene texturizada.
- **Femeninas (A2, B2)**: Eva, con sus propias animaciones.
- La ropa del equipo se tiñe en memoria (por vértices o sobre la textura): los
  ficheros de `assets/` no se modifican.

## De dónde salen exactamente

Los dos modelos están publicados en el repositorio de **three.js**
(`mrdoob/three.js`), en `examples/models/gltf/`. Se tomaron de ahí porque es un
repositorio cuyo código es MIT y que lleva años sirviendo estos ficheros como
material de ejemplo; los modelos en sí son de **Mixamo** (Adobe), que los
publicó como assets gratuitos.

- Xbot.glb → `https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/Xbot.glb`
- Soldier.glb → `https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/Soldier.glb`
- Michelle.glb → `https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/Michelle.glb`

Sumas de comprobación (SHA256), por si se quieren volver a bajar y verificar:

```
002f8d269de68e5dce3d25195caf390d1aa359bbfaae3fcf4c8dc78ec36c3ba5  Xbot.glb
7a87e15a99ccbc5e5877be66e1e4ecae0a581adcafa0cce1a5569f49909e968e  Michelle.glb
dfb230fc1f942f259dd00281a1186953ad602fc5d69067ce63e24b2aa439736b  Soldier.glb
```

## Qué licencia permiten

**Mixamo** (el origen de los dos personajes) permite, según sus términos de uso:

- usar los personajes y animaciones gratis, también en proyectos comerciales;
- usarlos dentro de un juego, una aplicación o un vídeo;
- **no** redistribuir los ficheros originales tal cual (por eso este documento
  dice de dónde salen en vez de tratarlos como material propio).

PadelDS los usa como mallas animadas dentro del juego, que es el uso previsto.
Los modelos **no** se vuelven a publicar como assets sueltos en ningún sitio.

## Animaciones

| Clip | De dónde | Para qué |
|---|---|---|
| Idle, Walk, Run (masculino) | dentro del propio `Xbot.glb`, aplicadas **SIN retarget** | locomoción de A1 y B1 |
| Idle, Walk, Run (femenino) | **adaptados** del masculino al esqueleto de Michelle | locomoción de B1 y B2 |
| SambaDance, TPose (femenino) | dentro de `Michelle.glb` | se mantienen por si se quieren usar; el juego no los usa |

**Michelle no trae clips de locomoción**: solo baile. Como los dos personajes
comparten esqueleto Mixamo, los de andar y correr del hombre se le adaptan con
`retargetClip()` (`src/jugadores/Humano.js`). La adaptación no es un "copiar y
pegar": se mide la diferencia de convención de cada hueso (en estos dos exports
las caderas y el fémur difieren 180° y el pie 139°) y se reescriben giros y
traslaciones hueso a hueso. Está medido y probado en
`test/modelos_humanos_prueba.js`: la mujer anda con la zancada del clip
(0,86 m por paso) y con los pies en el suelo.

Los gestos del pádel (golpe, remate, saque, celebración, derrota) **no** son
descargas: son rotaciones del esqueleto escritas en el proyecto, encima del clip
de locomoción, igual que se hacía en el sistema procedural.

## Lo que NO se ha usado y por qué

- **Mixamo directamente** (su web): obliga a tener cuenta de Adobe. Los modelos
  son los mismos que publica three.js, así que no hacía falta.
- Modelos "hi-poly realistas" de pago o de bibliotecas comerciales: el encargo
  era no instalar software de pago ni contratar nada.
- Personajes de Quaternius, Kenney u otros packs CC0: se valoraron, pero los de
  Mixamo son los que traen animaciones profesionales listas para usar y son los
  que están en three.js, que es de donde ya salía el motor.

## Rendimiento medido con estos modelos

En el equipo de desarrollo (navegador con renderizador de software, por lo que
las cifras de GPU son peores que en una tarjeta real):

- 4 jugadores: **80.980 triángulos** en total (11.376 el masculino, 28.106 el
  femenino) frente a 8.240 del sistema de primitivas.
- **26-49 llamadas de dibujo** frente a 235: los personajes reales son 1 o 2
  mallas cada uno, y comparten geometrías, materiales y texturas (las cuatro
  copias suben a la GPU una sola vez).
- Animar los cuatro cuesta **2,5 ms por frame** de CPU.
- Dibujar la escena completa cuesta ~11 ms por frame con renderizador de
  software; los personajes suman ~4 ms de eso. Con GPU real es bastante menos.

Si un equipo va justo, `src/motor/Calidad.js` permite bajar la calidad gráfica
(sombras, detalle) sin tocar los modelos.


## Ropa por vértices (v0.6.1)

Xbot no trae texturas: es un cuerpo desnudo. Para que no se vea un maniquí, el
juego le pinta la ropa encima coloreando los vértices según su altura (camiseta
del color del equipo, pantalón, piel y zapatillas). No es un recurso externo: se
genera en tiempo de carga con `vestirGeometria()` en `src/jugadores/Humano.js`.

## Encontrado en esta revisión (noviembre 2026, aún sin integrar)

| Fichero | Origen | Licencia | Qué es |
|---|---|---|---|
| `assets/modelos/cabeza_real/LeePerrySmith.glb` (+ Map-COL, Map-SPEC, Infinite-Level_02_Tangent) | **three.js** (`mrdoob/three.js`, ejemplos) — "Infinite, 3D Head Scan by Lee Perry-Smith", basado en un trabajo de triplegangers.com | **Creative Commons Attribution 3.0 Unported** (uso comercial permitido, con atribución) | **Escaneo 3D real de cabeza humana**: 17.684 triángulos, con mapas de color, especular y detalle tangente. Es un busto (cabeza + cuello + hombros) |
| `assets/modelos/cabeza_real/facecap.glb` | three.js (ejemplos) | pendiente de revisar | Captura facial |

**Atribución exigida por el escaneo (CC BY 3.0):** "Infinite, 3D Head Scan by Lee
Perry-Smith is licensed under a Creative Commons Attribution 3.0 Unported
License. Based on a work at www.triplegangers.com." — copiada tal cual en
`assets/modelos/cabeza_real/LeePerrySmith_License.txt`.

Otras vías comprobadas en la misma revisión: **Quaternius** (CC0, humanos
modulares) responde, pero los ZIP van por descarga en página y no pude sacar el
enlace directo; **Mixamo** sigue pidiendo cuenta de Adobe (la puede usar la
propia persona del proyecto, que es quien tiene la cuenta).

## Busto escaneado: encontrado, integrado a medias y DESACTIVADO (v0.6.2)

El escaneo de Lee Perry-Smith está **descargado y documentado**, pero su uso en el
juego está **desactivado** hasta resolver un defecto concreto:

- El asset es correcto: escaneo real de 17.684 triángulos, mapa de color con una
  cara de verdad (`Map-COL.jpg`), mapa de especular y de detalle, UV correctas
  (comprobado: U [0,005-0,995], V [0,009-0,998], 9.279 pares, ninguno a cero).
- **Lo que falla**: puesto sobre el hueso `Head` de la jugadora, la textura **no
  se pinta**: con `MeshStandardMaterial` y también con `MeshBasicMaterial` la
  cabeza sale de un color plano. No es la imagen (carga, 1024x1024) ni las UV.
- También quedó sin resolver la orientación (el escaneo mira hacia −Z) y el corte
  del busto (viene recortado plano a la altura del pecho y esa base se veía como
  una repisa alrededor del cuello).

Por eso las jugadoras usan su cara modelada de siempre. El cargador
(`cargarCabezaReal` en `src/jugadores/fabrica.js`) y `prepararCabezaEscaneada()`
(en `src/jugadores/Humano.js`) siguen en el código, listos para reintentarlo en
cuanto se sepa por qué no se pinta la textura.

## Lo que se intentó y no se pudo bajar (para no repetir el intento)

- **`models.readyplayer.me`**: no resuelve por DNS desde este entorno.
- **Packs de Quaternius** (CC0, 4 hombres + 4 mujeres animados): la descarga está
  en una carpeta de Google Drive; el listado anidado de subcarpetas no es
  accesible sin sesión, y los IDs sueltos devuelven GIFs de vista previa.
- **Poly Pizza**: su API pide clave.
