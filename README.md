# PadelDS

**The Ultimate Padel Experience**

Juego web de pádel 3D estilo retransmisión deportiva, jugable en el móvil y en el ordenador, sin instalar nada. **GRATIS 100 %.**

▶️ **Juega aquí:** https://padelds.duckdns.org/

Versión actual en producción: **v6.4.8** (doble falta verificada con test: punto al otro equipo y saque desde el otro lado por paridad; tocar la red y entrar es «net» en banner, árbitro, ayuda y comentarios ca/es/en, «let» solo interferencia; base v6.4.7 correr sin patinar: zancada Run medida en los clips Ara, 2,32 m/ciclo, fase con la velocidad real y cadencia hasta 2,6 ciclos/s — plantado hasta ~6 m/s; Strafe solo a baja velocidad; base v6.4.6 contrarios a contratemps en el descanso: rivales invertidos plátano/botella, picos escalonados después de la pareja propia, nunca a l'unísono; base v6.4.5 descanso aprobado por Albert a vista de dron: caminar diferente sin deslizar, sentados sobre el banco, botella Ø5,9 cm con la mano fuera y pinza, plátano a la boca, cámara dron; port de parámetros GEM-X, no retarget completo; base v6.4.4 manos sin temblar; base v6.4.3 anuncios de marcador sin pausa; base v6.4.2 texto de golpe solo en LED; base v6.4.0 animaciones aprobadas: muñeca en cada golpe, xiquita, split-step, port de parámetros del harness, no retarget Cosindra; pendiente veredicto en iPhone).

## Qué incluye

- **14 parejas reales fijas de Premier Padel** (28 jugadores, cuadros masculino y femenino): nunca parejas inventadas y cada jugador en el lado que juega de verdad. Eliges una pareja entera y juegas contra otra de las reales.
- Reglas oficiales: 15/30/40, deuce y ventaja, juegos a 6 con tiebreak, saque por abajo en diagonal con segundo saque, un bote, cristales en juego tras el bote y fuera en la malla.
- Dobles de verdad: el control pasa automáticamente al jugador de tu pareja más cercano a la pelota.
- Personalización estilo EA: equipación, zapatillas y pala.
- Comentaristas en directo con selector de parejas de voces, sonidos de pala, cristal y público.
- Experiencia de juego v6.4.7: locomoción sin patinaje (zancada medida en los clips, fase bloqueada a la distancia real). Base v6.4.6: descanso con la pareja contraria invertida (plátano/botella) actuando a contratemps después de la propia, sin unísono. Base v6.4.5: descanso con llegada caminando diferente por jugador, sentados sobre el banco, botella con la mano fuera, plátano a la boca y cámara dron que se acerca y se eleva. Base v6.4.4: descanso con manos quietas (dedos en `_basePose`, vida/Idle amortiguados sentado, primer plano anclado al asiento), curl graduado en ambas manos, plátano ~25 cm con la curva a pista, mano a la boca de frente y pies en el suelo. Base v6.4.3: anuncios de marcador seguidos sin silencio entre clips. Base v6.4.2: nombres de golpe en el idioma del juego (globo/chiquita/volea/derecha/revés/saque incluidos) solo en los plafones LED, nada en pantalla, nunca claves crudas (v6.4.1 los puso en pastilla pequeña; Albert pidió LED y basta). Base v6.4.0: muñeca siempre — retardo, latigazo en el impacto y acompañamiento en bandeja, víbora (un solo golpe), volea, remate, rulo, dormilona, globo, contraparet, vidre, saque y xiquita nueva a los pies; split-step con aterrizaje de rodillas dobladas y cadencia Run/Strafe con techo humano. Base v6.3.0: descanso rehecho con contacto real — botella/plátano anclados a la mano de verdad (tapón/punta a la boca con pausa, mordida visible), llegada por delante del banco, sentados con el culo en asiento sólido y pies planos, brazos visibles hacia delante, mano a la boca para beber/comer, palas apoyadas con colores de la pareja, cruce por carriles separados sin atravesarse y reserva apoyada en la mesa. Base v6.2.5: plafones LED en el idioma del juego (ca PUNT!/PUNTÀS!, es ¡PUNTO!/¡PUNTAZO!, en POINT!/HUGE POINT!), textos de punto y subtítulos LED contenidos en pantalla, estadísticas con columnas fijas alineadas y plátano de tamaño real (~20 cm) de piel amarilla lisa y curvada, sin granos de mazorca, agarrado y con mordida. Base v6.2.4: botón SALTAR grande siempre visible en repetición (fuera del panel ocult que lo tapaba), tocar pantalla salta, repetición cinematográfica TV con 4 cortes sin espacio negro, descansos con plano general/banco/primer plano de plátano bien agarrado con mordida visible/banco rival/tracking, y plafón superior de la sede (BARCELONA) que celebra víbora/puntazos y luego vuelve a la sede. Base v6.2.3: pelota de tamaño pádel, salida de cristal guiada («gírate y espera» → «ARA! Colpeja»), botones nunca tapados por repetición/estadísticas/errores, repetición y descanso fáciles de saltar, descansos con bancos, toallas, bolsas, palas, botellas y plátanos detallados, y plafones LED laterales/fondo que celebran víbora, bandeja, smash, salida de cristal y puntazos sin tapar el juego.
- Torneo relámpago cada hora (08:00–23:00), ranking, niveles (jugar es gratis; los niveles piden nick y correo), entrenador con minijuegos, progreso sincronizado entre dispositivos y repetición compartible.
- **En línea contra un amigo**: lobby y sala por Supabase Realtime, con Trystero como refuerzo.
- **PadelDS TV**: la tele muestra doble pantalla (una escena, dos cámaras) con calidad adaptativa; te unes escaneando el código QR como jugador 1 o 2 y usas el teléfono en horizontal como mando.
- Tienda de bromas personalizadas («🎁 Les teves bromas» / «🎁 Tus bromas»), visible solo para los nicks incluidos.
- Panel de administración (Admin).
- Idiomas: català, castellano y English.

## Cómo jugar

Abre el enlace en el navegador. En el móvil, arrastra para moverte y usa los botones de saque y smash. También funciona con teclado y ratón.

## Documentación

- Cambios por versión: [CHANGELOG.md](CHANGELOG.md) y [CAMBIOS.md](CAMBIOS.md).
- Estado actual y pendientes reales: [PROGRESO.md](PROGRESO.md).
- Despliegue a producción: [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md).

## Contribuir

El juego es un único `index.html` autocontenido (Three.js y modelos incluidos). Las propuestas de mejora son bienvenidas: abre un *issue* o un *pull request*.

## Licencia

MIT — ver [LICENSE](LICENSE).

Hecho por [Detect Studio](https://github.com/detectstudiopro).
