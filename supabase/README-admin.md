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

## 5. Envío automático de la clasificación (parametrizable)

La clasificación con el Top 10 se puede enviar sola, en el idioma de cada
jugador consentido con email. La frecuencia se configura desde el propio
admin, en la sección **«Envío automático de la clasificación»**: activar o
desactivar, cada X días o X semanas, día de la semana si es semanal, y hora.
Las **novedades de la app no tienen automatismo**: se envían a mano cuando
pulses «Enviar a consentidos».

Cómo funciona: pg_cron llama a la función **cada día a las 09:00 UTC**
(10:00 en España en invierno, 11:00 en verano) y la función decide si ese
día toca enviar según tu configuración y la última fecha de envío, guardadas
en la tabla `admin_config`. Si no toca, si está desactivado, si no hay
ranking o si no hay consentidos, no envía nada.

Pasos, una sola vez:

1. **Crea la tabla de configuración.** En Supabase → **SQL Editor**:

```sql
create table if not exists public.admin_config (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.admin_config enable row level security;
grant select, insert, update on public.admin_config to service_role;
```

   Sin políticas para anon/authenticated: solo la Edge Function, con la clave
   de servicio, puede leer y escribir la configuración.

2. **Crea el secreto del cron.** Genera una cadena larga y aleatoria (por
   ejemplo con tu gestor de contraseñas) y añádela en Supabase →
   **Edge Functions → Secrets**:
   - Nombre: `CRON_SECRET`
   - Valor: esa cadena. No la pongas en ningún archivo ni en el chat.

3. **Actualiza la función**: pega de nuevo el contenido actual de
   `supabase/functions/admin-api/index.ts` en el editor de la función
   `admin-api` y despliega. «Verify JWT» debe seguir **desactivado**, porque
   el cron no inicia sesión: la acción `weekly` se protege con `CRON_SECRET`.

4. **Programa la comprobación diaria.** En el **SQL Editor**, ejecuta esto
   sustituyendo `TU_CRON_SECRET` por el mismo valor del paso 2:

```sql
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'padelds-clasificacion-diaria',
  '0 9 * * *',
  $$
  select net.http_post(
    url := 'https://nyxrcbmakzrvisfgdttw.supabase.co/functions/v1/admin-api',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', 'TU_CRON_SECRET'
    ),
    body := jsonb_build_object('action', 'weekly')
  );
  $$
);
```

   **pg_cron trabaja en UTC**: `0 9 * * *` es cada día a las 09:00 UTC, las
   10:00 en España en invierno y las 11:00 en verano. La hora que configures
   en el admin es la hora mínima de envío; como la comprobación es una vez
   al día a esa hora, deja la hora del admin en 10:00 o antes para que el
   envío salga en la comprobación de ese día.

5. **Configura y guarda desde el admin**: entra en el panel, ajusta la
   sección «Envío automático de la clasificación» y pulsa **Guardar**.
   Hasta que no guardes una primera vez, no se envía nada automático.

Para comprobar el cron: `select * from cron.job;` y las últimas ejecuciones
con `select * from cron.job_run_details order by start_time desc limit 5;`
Para quitarlo: `select cron.unschedule('padelds-clasificacion-diaria');`

El secreto queda guardado en la definición del trabajo dentro de tu base de
datos; no lo subas a GitHub ni lo compartas. Si algún día lo cambias, hay que
actualizarlo en los dos sitios: el secret de la función y el SQL del cron.

## Seguridad

- La página solo contiene la clave publicable de Supabase (la misma del juego).
- La clave secreta de Supabase y la de Brevo solo existen en los secrets de la
  Edge Function.
- La función comprueba en cada llamada que el JWT es válido y que el email es
  `detect.studio.pro@gmail.com`; cualquier otra cuenta recibe «No autorizado».
  La única excepción es la acción `weekly` del cron, protegida por el secreto
  `CRON_SECRET`, que solo envía la clasificación a los consentidos.
- Los datos de contacto siguen sin poder leerse desde el juego (tabla
  insert/update-only); solo la función, con la clave de servicio, los lee.
