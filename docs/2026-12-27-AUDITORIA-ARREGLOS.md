# Auditoria 27/12/2026 — arreglos (PadelDS)

Auditoria externa de només lectura verificada punt per punt.
Errors de l'informe: la VPS és Time4VPS (no OuiHeberg).

## 3. PAT de GitHub embegut al remote — ARREGLAT

- `.git/config` de /srv/apps/padelds portava un PAT (`github_pat_…`,
  no reproduït aquí) embegut a la URL del remote origin. No consta
  filtració (a lds-backups només puja el JSON de Supabase), però si
  es copiava el `.git`, el token viatjava.
- El repo detectstudiopro/PadelDS és públic i l'autoupdate
  (/etc/cron.d/padelds-autoupdate, cada minut, fetch + pull
  --ff-only com a albert) només necessita lectura.
- Remote canviat a `https://github.com/detectstudiopro/PadelDS.git`
  sense credencial. Fetch verificat com a albert després del canvi;
  HEAD = origin/main (b4e31f7). Producció HTTP 200.
- **Pendent d'Albert: revocar/rotar aquell PAT** a GitHub
  (Settings → Developer settings → Personal access tokens).
  Ja no el fa servir res; revocar-lo no trenca l'autoupdate.

## 4. Escombraries — ARREGLAT

- `index.html.bak_icono` (4,1 MB, 17/12) fora de producció, amb
  còpia prèvia verificada a
  `/srv/copias/escombraries-20261227/padelds-bak_icono.tgz`.
  Arbre git net després.
