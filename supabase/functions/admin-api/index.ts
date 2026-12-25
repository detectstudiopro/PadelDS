// PadelDS Admin API — Supabase Edge Function (Deno)
// Solo para Albert: verifica el JWT de Supabase Auth y que el email sea el suyo.
// Secretos necesarios: BREVO_API_KEY y CRON_SECRET (Edge Functions -> Secrets).
// La acción "weekly" no usa login: la protege CRON_SECRET (cabecera
// x-cron-secret o campo "secret"). pg_cron la llama cada día y ella decide
// si toca enviar la clasificación según admin_config (weekly_schedule y
// weekly_last_sent). Las novedades no tienen automatismo: solo manuales.
// SUPABASE_URL, SUPABASE_ANON_KEY y SUPABASE_SERVICE_ROLE_KEY los inyecta Supabase.

const ADMIN_EMAIL = "detect.studio.pro@gmail.com";
const FROM_NAME = "PadelDS · DetectStudio";
const FROM_EMAIL = "detect.studio.pro@gmail.com";
const ICON_URL = "https://padelds.duckdns.org/icons/icon-512.png?v=6.0.0";
const GAME_URL = "https://padelds.duckdns.org/";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? SERVICE_KEY;
const BREVO_API_KEY = Deno.env.get("BREVO_API_KEY") ?? "";
const CRON_SECRET = Deno.env.get("CRON_SECRET") ?? "";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-cron-secret",
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function escapeHtml(s: string): string {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

type Contact = {
  nick: string;
  email: string | null;
  telefono: string | null;
  consentimiento: boolean;
  idioma: string | null;
  updated_at?: string | null;
};

type RankRow = {
  nick: string;
  partidos: number;
  victorias: number;
  puntos: number;
  updated_at?: string | null;
};

type ProgressRow = {
  data: {
    nick?: unknown;
    ranking?: { nick?: unknown; lastPlayed?: unknown };
  } | null;
  updated_at: string | null;
};

type RecentEntry = {
  nick: string;
  at: string;
  kinds: string[];
  idioma: string | null;
  partidos: number | null;
  puntos: number | null;
};

async function rest(path: string): Promise<unknown> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
    },
  });
  if (!res.ok) {
    throw new Error(`Supabase REST ${res.status}: ${await res.text()}`);
  }
  return await res.json();
}

async function getContacts(): Promise<Contact[]> {
  return (await rest(
    "jugadores_contacto?select=nick,email,telefono,consentimiento,idioma,updated_at&order=nick.asc",
  )) as Contact[];
}

async function getRanking(): Promise<RankRow[]> {
  return (await rest(
    "ranking?select=nick,partidos,victorias,puntos,updated_at&order=puntos.desc&limit=10",
  )) as RankRow[];
}

// Actividad reciente privada (solo admin verificado). No existe un
// registro de visitas: combinamos las fechas que ya guardan las
// tablas actuales — alta/actualización de cuenta o perfil
// (jugadores_contacto.updated_at), sincronización de progreso de la
// cuenta (padelds_progress.updated_at) y último partido registrado
// (ranking.updated_at). No se devuelve email, teléfono ni la clave
// de cuenta; solo nick, fecha, tipo de actividad e idioma/partidos.
async function restOptional<T>(path: string): Promise<T[]> {
  try {
    return (await rest(path)) as T[];
  } catch {
    return []; // tabla/columna aún no creada: las demás fuentes siguen
  }
}

async function getRecentEntries(contacts: Contact[]): Promise<RecentEntry[]> {
  const [recentRanking, progress] = await Promise.all([
    restOptional<RankRow>(
      "ranking?select=nick,partidos,victorias,puntos,updated_at&updated_at=not.is.null&order=updated_at.desc.nullslast&limit=50",
    ),
    restOptional<ProgressRow>(
      "padelds_progress?select=data,updated_at&order=updated_at.desc.nullslast&limit=50",
    ),
  ]);

  const byNick = new Map<string, RecentEntry>();
  const add = (
    nickRaw: unknown,
    atRaw: unknown,
    kind: string,
    extra: Partial<RecentEntry> = {},
  ) => {
    const nick = String(nickRaw ?? "").trim().slice(0, 18);
    const atMs = Date.parse(String(atRaw ?? ""));
    if (!nick || !Number.isFinite(atMs)) return;
    const at = new Date(atMs).toISOString();
    const key = nick.toLocaleLowerCase("es");
    const prev = byNick.get(key);
    if (!prev) {
      byNick.set(key, {
        nick,
        at,
        kinds: [kind],
        idioma: extra.idioma ?? null,
        partidos: extra.partidos ?? null,
        puntos: extra.puntos ?? null,
      });
      return;
    }
    if (!prev.kinds.includes(kind)) prev.kinds.push(kind);
    if (at > prev.at) {
      prev.at = at;
      prev.nick = nick;
    }
    if (extra.idioma) prev.idioma = extra.idioma;
    if (extra.partidos != null) prev.partidos = extra.partidos;
    if (extra.puntos != null) prev.puntos = extra.puntos;
  };

  for (const c of contacts) {
    add(c.nick, c.updated_at, "cuenta", { idioma: c.idioma });
  }
  for (const r of recentRanking) {
    add(r.nick, r.updated_at, "partido", {
      partidos: r.partidos,
      puntos: r.puntos,
    });
  }
  for (const p of progress) {
    const nick = p.data?.nick ?? p.data?.ranking?.nick;
    add(nick, p.updated_at, "sincronizacion");
    // lastPlayed es el último partido guardado en el progreso; solo
    // cuenta si es una fecha plausible (ms desde epoch).
    const lastPlayed = Number(p.data?.ranking?.lastPlayed);
    if (Number.isFinite(lastPlayed) && lastPlayed > 0) {
      add(nick, new Date(lastPlayed).toISOString(), "partido");
    }
  }

  return [...byNick.values()]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 50);
}

type ScheduleConfig = {
  enabled: boolean;
  intervalValue: number;
  intervalUnit: "days" | "weeks";
  weekday: number; // ISO: 1 = lunes ... 7 = domingo
  hour: number;
  minute: number;
};

const DEFAULT_SCHEDULE: ScheduleConfig = {
  enabled: true,
  intervalValue: 1,
  intervalUnit: "weeks",
  weekday: 1,
  hour: 10,
  minute: 0,
};

function normalizeSchedule(raw: unknown): ScheduleConfig {
  const r = (raw ?? {}) as Record<string, unknown>;
  const clamp = (v: unknown, min: number, max: number, fallback: number) => {
    const n = Math.trunc(Number(v));
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  };
  return {
    enabled: r.enabled !== false,
    intervalValue: clamp(r.intervalValue, 1, 52, 1),
    intervalUnit: r.intervalUnit === "days" ? "days" : "weeks",
    weekday: clamp(r.weekday, 1, 7, 1),
    hour: clamp(r.hour, 0, 23, 10),
    minute: clamp(r.minute, 0, 59, 0),
  };
}

async function getConfigValue(key: string): Promise<unknown> {
  const rows = (await rest(
    `admin_config?select=value&key=eq.${encodeURIComponent(key)}&limit=1`,
  )) as { value: unknown }[];
  return rows.length ? rows[0].value : null;
}

async function setConfigValue(key: string, value: unknown): Promise<void> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/admin_config?on_conflict=key`, {
    method: "POST",
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal",
    },
    body: JSON.stringify({ key, value, updated_at: new Date().toISOString() }),
  });
  if (!res.ok) {
    throw new Error(`Supabase REST ${res.status}: ${await res.text()}`);
  }
}

async function verifyAdmin(req: Request): Promise<boolean> {
  const auth = req.headers.get("Authorization") ?? "";
  const token = auth.replace(/^Bearer\s+/i, "").trim();
  if (!token) return false;
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return false;
  const user = (await res.json()) as { email?: string };
  return (user.email ?? "").toLowerCase() === ADMIN_EMAIL;
}

const FOOTER: Record<string, string> = {
  ca: "Reps aquest correu perquè vas acceptar rebre la classificació i les novetats de PadelDS. Per donar-te de baixa, desmarca el consentiment a «Edita el perfil» dins del joc.",
  es: "Recibes este correo porque aceptaste recibir la clasificación y las novedades de PadelDS. Para darte de baja, desmarca el consentimiento en «Edita el perfil» dentro del juego.",
  en: "You receive this email because you agreed to get PadelDS rankings and news. To unsubscribe, untick consent in “Edit profile” inside the game.",
};

const RANKING_TITLE: Record<string, string> = {
  ca: "Classificació",
  es: "Clasificación",
  en: "Ranking",
};

function buildEmailHtml(opts: {
  template: string;
  lang: string;
  title: string;
  body: string;
  buttonText: string;
  buttonUrl: string;
  nick: string;
  ranking: RankRow[];
}): string {
  const lang = ["ca", "es", "en"].includes(opts.lang) ? opts.lang : "es";
  const bodyHtml = escapeHtml(opts.body.replaceAll("{{nick}}", opts.nick))
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.55;color:#16233f;">${p.replaceAll("\n", "<br>")}</p>`)
    .join("");

  let rankingHtml = "";
  if (opts.template === "clasificacion") {
    const rows = opts.ranking.length
      ? opts.ranking
          .map(
            (r, i) =>
              `<tr><td style="padding:8px 10px;border-bottom:1px solid #dbe4f5;font-weight:700;color:#0b2a5b;">${i + 1}</td>` +
              `<td style="padding:8px 10px;border-bottom:1px solid #dbe4f5;color:#16233f;">${escapeHtml(r.nick)}</td>` +
              `<td style="padding:8px 10px;border-bottom:1px solid #dbe4f5;text-align:right;color:#16233f;">${r.partidos}</td>` +
              `<td style="padding:8px 10px;border-bottom:1px solid #dbe4f5;text-align:right;color:#16233f;">${r.victorias}</td>` +
              `<td style="padding:8px 10px;border-bottom:1px solid #dbe4f5;text-align:right;font-weight:800;color:#0b2a5b;">${r.puntos}</td></tr>`,
          )
          .join("")
      : `<tr><td colspan="5" style="padding:12px;color:#5b6b8c;">—</td></tr>`;
    rankingHtml =
      `<h2 style="margin:24px 0 10px;font-size:20px;color:#0b2a5b;">🏆 ${RANKING_TITLE[lang]}</h2>` +
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:#f4f8ff;border-radius:12px;overflow:hidden;">` +
      `<tr><th style="padding:8px 10px;text-align:left;color:#5b6b8c;font-size:12px;">#</th>` +
      `<th style="padding:8px 10px;text-align:left;color:#5b6b8c;font-size:12px;">Nick</th>` +
      `<th style="padding:8px 10px;text-align:right;color:#5b6b8c;font-size:12px;">PJ</th>` +
      `<th style="padding:8px 10px;text-align:right;color:#5b6b8c;font-size:12px;">V</th>` +
      `<th style="padding:8px 10px;text-align:right;color:#5b6b8c;font-size:12px;">Pts</th></tr>${rows}</table>`;
  }

  const button = opts.buttonText
    ? `<p style="margin:26px 0 6px;text-align:center;"><a href="${escapeHtml(opts.buttonUrl || GAME_URL)}" style="display:inline-block;background:#ffc21c;color:#071633;font-weight:800;font-size:17px;text-decoration:none;padding:14px 34px;border-radius:999px;">${escapeHtml(opts.buttonText)}</a></p>`
    : "";

  return `<!doctype html><html lang="${lang}"><body style="margin:0;padding:0;background:#04122e;font-family:Arial,Helvetica,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#04122e;padding:24px 12px;"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:20px;overflow:hidden;">
<tr><td style="background:linear-gradient(135deg,#04122e,#0b2a5b);padding:28px;text-align:center;">
<img src="${ICON_URL}" width="96" height="96" alt="PadelDS" style="border-radius:22px;display:block;margin:0 auto 12px;">
<div style="color:#ffffff;font-size:30px;font-weight:900;letter-spacing:2px;">PADEL<span style="color:#ffc21c;">DS</span></div>
<div style="color:#bcd2ff;font-size:13px;letter-spacing:3px;margin-top:4px;">THE ULTIMATE PADEL EXPERIENCE</div>
</td></tr>
<tr><td style="padding:30px 34px 10px;">
<h1 style="margin:0 0 18px;font-size:26px;line-height:1.25;color:#0b2a5b;">${escapeHtml(opts.title.replaceAll("{{nick}}", opts.nick))}</h1>
${bodyHtml}${rankingHtml}${button}
</td></tr>
<tr><td style="padding:20px 34px 28px;border-top:1px solid #e3ebfa;">
<p style="margin:0 0 8px;font-size:12px;line-height:1.5;color:#7a89a8;">${FOOTER[lang]}</p>
<p style="margin:0;font-size:12px;color:#7a89a8;">by DetectStudio · <a href="${GAME_URL}" style="color:#0b2a5b;">padelds.duckdns.org</a></p>
</td></tr>
</table></td></tr></table></body></html>`;
}

async function sendBrevo(to: string, subject: string, html: string): Promise<void> {
  if (!BREVO_API_KEY) {
    throw new Error("Falta el secret BREVO_API_KEY en la Edge Function.");
  }
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": BREVO_API_KEY,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      sender: { name: FROM_NAME, email: FROM_EMAIL },
      to: [{ email: to }],
      subject,
      htmlContent: html,
    }),
  });
  if (!res.ok) {
    throw new Error(`Brevo HTTP ${res.status}: ${await res.text()}`);
  }
}

type Campaign = {
  template: string;
  lang: string;
  subject: string;
  title: string;
  body: string;
  buttonText?: string;
  buttonUrl?: string;
};

function readCampaign(data: Record<string, unknown>): Campaign {
  const c: Campaign = {
    template: String(data.template ?? "novedades"),
    lang: String(data.lang ?? "es"),
    subject: String(data.subject ?? "").trim(),
    title: String(data.title ?? "").trim(),
    body: String(data.body ?? "").trim(),
    buttonText: String(data.buttonText ?? "").trim(),
    buttonUrl: String(data.buttonUrl ?? "").trim(),
  };
  if (!c.subject || !c.title || !c.body) {
    throw new Error("Faltan asunto, título o texto de la campaña.");
  }
  return c;
}

const WEEKLY: Record<string, { subject: string; title: string; body: string; buttonText: string }> = {
  ca: {
    subject: "Classificació setmanal de PadelDS",
    title: "🏆 Classificació setmanal",
    body: "Hola {{nick}},\n\nAixí va la classificació de PadelDS aquesta setmana. Qui s'atreveix a desbancar el líder?",
    buttonText: "Jugar i pujar",
  },
  es: {
    subject: "Clasificación semanal de PadelDS",
    title: "🏆 Clasificación semanal",
    body: "Hola {{nick}},\n\nAsí va la clasificación de PadelDS esta semana. ¿Quién se atreve a desbancar al líder?",
    buttonText: "Jugar y subir",
  },
  en: {
    subject: "PadelDS weekly ranking",
    title: "🏆 Weekly ranking",
    body: "Hi {{nick}},\n\nHere is this week's PadelDS ranking. Who dares to dethrone the leader?",
    buttonText: "Play and climb",
  },
};

function secretOk(given: string): boolean {
  if (!CRON_SECRET || !given || given.length !== CRON_SECRET.length) return false;
  let diff = 0;
  for (let i = 0; i < given.length; i++) diff |= given.charCodeAt(i) ^ CRON_SECRET.charCodeAt(i);
  return diff === 0;
}

function madridNow(): { date: string; weekday: number; hour: number; minute: number } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Madrid",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23", weekday: "short",
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const weekdays: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    weekday: weekdays[get("weekday")] ?? 1,
    hour: Number(get("hour")),
    minute: Number(get("minute")),
  };
}

function daysBetween(fromDate: string, toDate: string): number {
  const a = Date.parse(fromDate + "T00:00:00Z");
  const b = Date.parse(toDate + "T00:00:00Z");
  return Math.round((b - a) / 86400000);
}

// Comprobación diaria del cron: decide si hoy toca enviar la clasificación
// según la configuración guardada y la última fecha de envío.
async function weeklyCheck(): Promise<Response> {
  const rawConfig = await getConfigValue("weekly_schedule");
  if (!rawConfig) {
    return json({ ok: true, sent: 0, due: false, message: "Sin configuración guardada en el admin: no se envía nada." });
  }
  const cfg = normalizeSchedule(rawConfig);
  const last = (await getConfigValue("weekly_last_sent")) as { date?: string } | null;
  const lastDate = typeof last?.date === "string" ? last.date : null;
  const now = madridNow();
  const base = { ok: true, sent: 0, due: false, config: cfg, lastSent: lastDate, today: now.date };

  if (!cfg.enabled) return json({ ...base, message: "Envío automático desactivado: no se envía nada." });
  if (lastDate === now.date) return json({ ...base, message: "Ya se envió hoy: no se repite." });
  if (now.hour * 60 + now.minute < cfg.hour * 60 + cfg.minute) {
    return json({ ...base, message: `Aún no es la hora configurada (${cfg.hour}:${String(cfg.minute).padStart(2, "0")}): no se envía.` });
  }
  if (cfg.intervalUnit === "weeks") {
    if (now.weekday !== cfg.weekday) {
      return json({ ...base, message: "Hoy no es el día de la semana configurado: no se envía." });
    }
    if (lastDate && daysBetween(lastDate, now.date) < cfg.intervalValue * 7) {
      return json({ ...base, message: `Aún no han pasado ${cfg.intervalValue} semana(s) desde el último envío: no se envía.` });
    }
  } else if (lastDate && daysBetween(lastDate, now.date) < cfg.intervalValue) {
    return json({ ...base, message: `Aún no han pasado ${cfg.intervalValue} día(s) desde el último envío: no se envía.` });
  }

  const ranking = await getRanking();
  if (!ranking.length) {
    return json({ ...base, due: true, message: "Tocaba enviar, pero no hay ranking todavía: no se envía nada." });
  }
  const contacts = await getContacts();
  const recipients = contacts.filter((c) => c.consentimiento && c.email);
  if (!recipients.length) {
    return json({ ...base, due: true, message: "Tocaba enviar, pero no hay consentidos con email: no se envía nada." });
  }
  let succeeded = 0;
  const failures: string[] = [];
  for (const r of recipients) {
    const lang = ["ca", "es", "en"].includes(r.idioma ?? "") ? (r.idioma as string) : "es";
    const p = WEEKLY[lang];
    try {
      const html = buildEmailHtml({
        template: "clasificacion",
        lang,
        title: p.title,
        body: p.body,
        buttonText: p.buttonText,
        buttonUrl: GAME_URL,
        nick: r.nick,
        ranking,
      });
      await sendBrevo(r.email as string, p.subject, html);
      succeeded++;
    } catch (e) {
      failures.push(`${r.nick}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  if (succeeded > 0) {
    await setConfigValue("weekly_last_sent", { date: now.date, at: new Date().toISOString(), succeeded });
  }
  return json({
    ok: failures.length === 0,
    due: true,
    sent: succeeded,
    recipients: recipients.length,
    succeeded,
    failed: failures.length,
    failures,
    config: cfg,
    lastSent: succeeded > 0 ? now.date : lastDate,
    message: `Clasificación automática enviada a ${succeeded}/${recipients.length} jugadores.`,
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (req.method !== "POST") return json({ ok: false, error: "Método no permitido." }, 405);
  if (!SUPABASE_URL || !SERVICE_KEY) {
    return json({ ok: false, error: "Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en el entorno." }, 500);
  }

  try {
    const data = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const action = String(data.action ?? "");

    if (action === "weekly") {
      const given = req.headers.get("x-cron-secret") ?? String(data.secret ?? "");
      if (!secretOk(given)) {
        return json({ ok: false, error: "No autorizado: falta o no coincide el secret del cron." }, 401);
      }
      return await weeklyCheck();
    }

    if (!(await verifyAdmin(req))) {
      return json({ ok: false, error: "No autorizado. Inicia sesión con la cuenta de administrador." }, 401);
    }

    if (action === "dashboard") {
      const [contacts, ranking] = await Promise.all([getContacts(), getRanking()]);
      const recentEntries = await getRecentEntries(contacts);
      const byLang: Record<string, number> = {};
      for (const c of contacts) {
        if (c.consentimiento && c.idioma) byLang[c.idioma] = (byLang[c.idioma] ?? 0) + 1;
      }
      return json({
        ok: true,
        contacts: {
          total: contacts.length,
          consented: contacts.filter((c) => c.consentimiento).length,
          withEmail: contacts.filter((c) => c.consentimiento && c.email).length,
          withPhone: contacts.filter((c) => c.consentimiento && c.telefono).length,
          byLang,
        },
        ranking,
        recentEntries,
      });
    }

    if (action === "getconfig") {
      const [rawConfig, last] = await Promise.all([
        getConfigValue("weekly_schedule"),
        getConfigValue("weekly_last_sent"),
      ]);
      return json({
        ok: true,
        config: rawConfig ? normalizeSchedule(rawConfig) : DEFAULT_SCHEDULE,
        configured: Boolean(rawConfig),
        lastSent: (last as { date?: string } | null)?.date ?? null,
      });
    }

    if (action === "saveconfig") {
      const cfg = normalizeSchedule(data.config);
      await setConfigValue("weekly_schedule", cfg);
      return json({ ok: true, config: cfg, message: "Configuración del envío automático guardada." });
    }

    if (action === "recipients") {
      const contacts = await getContacts();
      return json({
        ok: true,
        recipients: contacts
          .filter((c) => c.consentimiento && (c.email || c.telefono))
          .map((c) => ({ nick: c.nick, email: c.email, telefono: c.telefono, idioma: c.idioma })),
      });
    }

    if (action === "sendtest") {
      const campaign = readCampaign(data);
      const toEmail = String(data.toEmail ?? "").trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(toEmail)) {
        return json({ ok: false, error: "Correo de prueba no válido." }, 400);
      }
      const ranking = campaign.template === "clasificacion" ? await getRanking() : [];
      const html = buildEmailHtml({ ...campaign, buttonText: campaign.buttonText ?? "", buttonUrl: campaign.buttonUrl ?? "", nick: "Albert", ranking });
      await sendBrevo(toEmail, campaign.subject, html);
      return json({ ok: true, message: `Prueba enviada a ${toEmail} vía Brevo.` });
    }

    if (action === "sendcampaign") {
      const campaign = readCampaign(data);
      const audience = String(data.audience ?? "all"); // all | ca | es | en
      const contacts = await getContacts();
      const recipients = contacts.filter(
        (c) => c.consentimiento && c.email && (audience === "all" || c.idioma === audience),
      );
      if (!recipients.length) {
        return json({ ok: false, error: "No hay destinatarios consentidos con email para esa audiencia." }, 400);
      }
      const ranking = campaign.template === "clasificacion" ? await getRanking() : [];
      let succeeded = 0;
      const failures: string[] = [];
      for (const r of recipients) {
        try {
          const html = buildEmailHtml({ ...campaign, buttonText: campaign.buttonText ?? "", buttonUrl: campaign.buttonUrl ?? "", nick: r.nick, ranking });
          await sendBrevo(r.email as string, campaign.subject, html);
          succeeded++;
        } catch (e) {
          failures.push(`${r.nick}: ${e instanceof Error ? e.message : String(e)}`);
        }
      }
      return json({
        ok: failures.length === 0,
        recipients: recipients.length,
        succeeded,
        failed: failures.length,
        failures,
        message: `Campaña enviada a ${succeeded}/${recipients.length} jugadores.`,
      });
    }

    return json({ ok: false, error: `Acción desconocida: ${action}` }, 400);
  } catch (e) {
    return json({ ok: false, error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
