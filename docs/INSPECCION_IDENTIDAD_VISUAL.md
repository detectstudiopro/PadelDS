# Inspección previa — Fase de identidad visual y técnica de pádel

**Fecha:** 4 de noviembre de 2026 · **Parte de:** v0.3.5 (485 comprobaciones, 0
fallos; E2E rotación 13/13)
**Backup previo verificado (SHA256):** `copias/pre_identidad_visual_20261104`
(62 ficheros, hash idéntico al original).

## 1. Cómo está construido cada elemento ahora

### Personajes (`src/jugadores/Personaje.js`, 1278 líneas)
Todo son **primitivas de Three.js** encajadas en un esqueleto de grupos
(`pelvis → torso → cuello → cabeza`; `hombro → codo → mano → pala`;
`cadera → rodilla → pie`). Sin modelos externos ni dependencias: correcto, se
conserva.

| pieza | geometría actual | problema visual |
|---|---|---|
| torso | dos **cajas** (abdomen 0,30×0,30×0,20; pecho 0,375×0,24×0,225) | se lee como un bloque rectangular |
| brazos | cilindros (radio 0,052→0,045 y 0,045→0,036) + hombro y rodilla esféricos | vale; falta el codo y la mano con relieve |
| mano | **caja** 0,075×0,10×0,045 | no se distingue la muñeca ni los dedos |
| piernas | cilindros (muslo 0,078→0,062, espinilla 0,058→0,042) | vale |
| pie | **caja** 0,098×0,062×0,26 | zapatilla sin suela ni puntera |
| cabeza | esfera escalada + pelo (semiesfera) + ojos/nariz/orejas | vale, mejorable la mandíbula |
| ropa | color plano por equipo (EQUIPACION[2]) | sin textura ni rayas; los 4 se distinguen solo por piel/pelo |
| manga | solo el brazo **izquierdo** lleva el color de la camiseta | asimétrico sin motivo |

### Pala (una por jugador, en la mano derecha)
- mango: cilindro 0,019→0,024 de radio, 0,20 m, + tope.
- cabeza: **dos cilindros** de 0,128 m de radio y 0,042/0,044 m de grosor (el
  "marco" y la "cara") → un disco redondo de ~26 cm.
- La textura de la cara (128×128, agujeros de 4,6 px cada 16 px) se aplica a un
  **cilindro**, así que los agujeros envuelven el canto: se deforman.
- El mango empieza **por debajo de la mano** (`pala.position.y = -P.mano`): hay
  un tramo de empuñadura visible sin mano y la unión mano-muñeca-empuñadura no
  es convincente.

### Pelota
- `SphereGeometry(0.032)` (radio real: 32 mm ✓) con textura de canvas
  amarilla (`#e8e34a`) y **dos costuras curvas** ✓, halo de ayuda.
- La malla se coloca en `m.pelota.pos` cada frame: coincidencia física exacta ✓.

### Saque (el punto débil)
`Motor.sacar()` arranca una secuencia de **un solo reloj**: preparación (0,55 s,
pelota en la mano a 1,15 m) → **lanzamiento** (0,55-1,00 s, la pelota SUBE hasta
2,05 m) → contacto (1,00 s, la pelota sale a 17,5 m/s con vy=2,44). Es decir:
**lanzamiento por encima de la cabeza y golpe aéreo**, que es un saque de
tenis, no de pádel. La pose `POSES_GOLPE.saque` está diseñada para ese gesto.

### Resto
- Iluminación: `HemisphereLight` + `DirectionalLight` (sol, sombras solo en
  calidad alta) + luz de relleno. Antialias y pixelRatio por `Calidad`.
- Animaciones, IK, contacto real, rotación y reglas: **no se tocan salvo lo
  imprescindible**.

## 2. Qué se aprovecha y qué se sustituye

| se queda | se sustituye/mejora |
|---|---|
| esqueleto, poses, IK de dos huesos, contacto real, dt real | timeline del saque (tenis → pádel) |
| caché de geometrías compartidas (4 jugadores) | geometría del torso/manos/pies (más volumen) |
| pelota física (radio, rebote 0,72, rozamiento) y su posición exacta | textura/acabado de la pelota (más fieltro y costura) |
| materiales `MeshLambert` (baratos) | pala: cilindro-cilindro → marco + cara perforada de verdad + empuñadura dentro de la mano |
| `Calidad` y sus niveles | ropa: color plano → acabado con detalle por jugador |

## 3. Plan de trabajo (orden pedido)

1. **Saque de pádel**: pelota en la mano a la altura de la cintura → se suelta →
   bota en el suelo (física real, `REBOTE_SUELO`) → la pala contacta **después
   del bote** y a la altura reglamentaria (cintura o menos) → salida hacia el
   cuadro de recepción con el vuelo de siempre. Sin lanzamiento por encima de la
   cabeza.
2. **Pala**: cara sólida con agujeros de verdad sobre un disco (no envueltos), 
   marco con canto, empuñadura que entra en la mano, acabados por jugador.
3. **Pelota**: fieltro amarillo con grano, costuras marcadas, volumen.
4. **Personajes**: torso y extremidades con volumen, zapatillas, mangas en los
   dos brazos, detalle por jugador.
5. **Integración** con animaciones, IK y contacto; iluminación, materiales,
   cámara y rendimiento (conteo de polígonos y llamadas de dibujo).
6. Pruebas específicas para cada punto + suite completa + E2E.

## 4. Límites conocidos de este entorno

El navegador de pruebas **no tiene ventana visible**: no hay capturas PNG
nuevas (comprobado: `screenshot` responde *"needs a visible tab"*). La
validación de esta fase es **técnica**: geometría, medidas dentro del juego
real, animaciones y pruebas. La validación visual queda para tu MacBook y está
anotada como pendiente en `PROGRESO.md`.
