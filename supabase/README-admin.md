# PadelDS Admin sin Muse — puesta en marcha

Panel de administración independiente: página PWA en `admin/` (GitHub Pages) +
Edge Function `admin-api` en Supabase. Las claves secretas nunca están en la página:
viven en los secrets de Supabase. Solo puede entrar tu cuenta.

Dirección final del panel (cuando se despliegue a GitHub):
`https://detectstudiopro.github.io/PadelDS/admin/`

## 1. Crear tu usuario de administrador (Supabase Auth)

1. Entra en [supabase.com](https://supabase.com) → proyecto **PadelDS**.
2. Menú izquierdo → **Authentication** → **Users**.
3. **Add user** → **Create new user**.
4. Email: `detect.studio.pro@gmail.com` y una contraseña fuerte (guárdala en tu gestor).
   Marca **Auto Confirm User** si aparece la opción.
5. Recomendado: en **Authentication → Sign In / Providers → Email**, desactiva
   **Allow new users to sign up** para que nadie más pueda registrarse.
   La función además rechaza cualquier email que no sea el tuyo.

## 2. Desplegar la Edge Function `admin-api`

1. En Supabase → menú izquierdo → **Edge Functions**.
2. **Deploy a new function** → **Via Editor**.
3. Nombre exacto: `admin-api`.
4. Borra el código de ejemplo y pega entero el contenido de
   `supabase/functions/admin-api/index.ts`.
5. **Desactiva «Verify JWT»** si aparece la opción (la función ya verifica el JWT
   y tu email por dentro; con Verify JWT activado también funcionaría, pero así
   los errores salen claros en el panel).
6. **Deploy**.

## 3. Añadir el secret de Brevo

1. En Supabase → **Edge Functions** → **Secrets** (o Settings → Edge Functions).
2. **Add new secret**:
   - Nombre: `BREVO_API_KEY`
   - Valor: tu clave API de Brevo (la que empieza por `xkeysib-`).
3. Guardar. `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` los pone Supabase solo,
   no hay que crearlos.

Recuerda: en Brevo, la restricción de IP para claves API debe seguir
**desactivada** (Settings → Seguridad → IP autorizadas), porque la función
envía desde servidores de Supabase con IP variable.

## 4. Probar

1. Abre el panel: `https://detectstudiopro.github.io/PadelDS/admin/`
   (en el iPhone: Safari → Compartir → Añadir a pantalla de inicio, y queda
   como app «PadelDS Admin» con su icono).
2. Inicia sesión con `detect.studio.pro@gmail.com` y la contraseña del paso 1.
3. Comprueba que el panel muestra contactos y ranking.
4. En el compositor, pulsa **Enviar prueba** y revisa tu correo.
5. Cuando quieras, **Enviar a consentidos** manda la campaña solo a jugadores
   con consentimiento y email (puedes filtrar por idioma).

## Seguridad

- La página solo contiene la clave publicable de Supabase (la misma del juego).
- La clave secreta de Supabase y la de Brevo solo existen en los secrets de la
  Edge Function.
- La función comprueba en cada llamada que el JWT es válido y que el email es
  `detect.studio.pro@gmail.com`; cualquier otra cuenta recibe «No autorizado».
- Los datos de contacto siguen sin poder leerse desde el juego (tabla
  insert/update-only); solo la función, con la clave de servicio, los lee.
