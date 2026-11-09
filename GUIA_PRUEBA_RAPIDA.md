# PadelDS — guía rápida de prueba (v0.3.4)

## Arrancar (2 pasos)

```bash
cd ~/PadelDS
node servidor.cjs        # o: npm start
```

Abrir **http://localhost:8585** en Chrome o Safari y pulsar **Partido rápido**.

No hay nada más: sin instalar, sin compilar, sin build. Para parar el
servidor: `Ctrl+C` (solo escucha en 127.0.0.1:8585, no publica nada).

## Controles

| Acción            | Tecla                        | En pantalla |
|-------------------|------------------------------|-------------|
| Mover             | W adelante · X atrás · A izq · D der | joystick (dedo) |
| Golpe             | Espacio                      | GOLPE       |
| Remate            | Enter                        | REMATE      |
| Cambiar jugador   | Tab                          | CAMBIO      |
| Sacar             | Espacio o botón SACAR        | SACAR       |
| Cámara            | 1 · 2 · 3 · rueda/dos dedos · flechas | CAM |
| Pausa             | Escape                       | II          |

## Qué observar (lo que las pruebas automáticas no ven)

1. **Sensación del punto**: ¿fluye? saque → golpe → remate, si la IA responde,
   y cuánto dura cada punto (que no se sienta ni lento ni trepidante).
2. **Trackpad**: girar la vista con dos dedos (rueda) y arrastrando; que sea
   suave y con el mismo peso en los dos gestos.
3. **Animación**: al correr, sacar y golpear deben moverse brazos y pies;
   rodillas dobladas hacia delante (nunca hacia atrás); pala redonda con
   agujeros en la mano, no un rectángulo.
4. **Red**: de lado a lado, con la banda blanca arriba.
5. **Repeticiones**: si aparece la banda «REPETICIÓN», los jugadores deben
   seguir moviéndose; cualquier tecla la salta.
6. **Rendimiento en tu MacBook**: fluidez percibida. Si va lento: Ajustes →
   Calidad (baja).
7. **Marcador**: 15 · 30 · 40 · iguales · ventaja · juego, y el siguiente
   saque tras cada punto.

Si algo falla: `F12` → consola, o `MDS_PADELDS_DIAG()` en la consola.

## Pendiente (hasta tu veredicto, sin tocar)

- Sensación real de trackpad y ritmo del punto.
- Rendimiento medido en tu MacBook Air.
- Torneos y dobles con IA coordinada.
