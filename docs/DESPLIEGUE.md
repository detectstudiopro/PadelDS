# Despliegue de PadelDS

## Cómo llega a producción

- La producción es https://padelds.duckdns.org/ (VPS propio).
- **Desplegar = hacer push a la rama `main` de este repositorio**
  (`detectstudiopro/PadelDS`). Un temporizador en el VPS sincroniza el
  repositorio y la nueva versión está en producción en **≤ 60 segundos**.
- **NO es GitHub Pages.** GitHub Pages no es la producción de PadelDS; no hay
  que publicar ni verificar nada ahí.
- Como el push a `main` es producción casi inmediata, verificar antes de
  subir: pruebas y revisión del cambio, y copia previa cuando el cambio es
  grande.

## Verificación tras desplegar

1. Esperar a que el VPS sincronice (≤ 60 s).
2. Abrir https://padelds.duckdns.org/ y comprobar que la versión mostrada es
   la recién subida (si el navegador cachea, recargar forzando).
3. Solo entonces dar el despliegue por hecho, indicando la versión en
   producción y la dirección.

## Notas

- La documentación (README, CHANGELOG, etc.) viaja en el mismo repositorio:
  un push solo de documentación también sincroniza el VPS, pero no cambia el
  juego.
- Sin secretos en el repositorio: las claves y credenciales viven fuera
  (secretos del proveedor / Secure Vault), nunca en el código ni en la
  documentación.
