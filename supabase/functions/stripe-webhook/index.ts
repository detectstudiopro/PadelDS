// PadelDS — Stripe webhook (Supabase Edge Function, Deno). Single file:
// paste it whole into the Supabase dashboard editor, or deploy the folder
// with the Supabase CLI. "Verify JWT" must be OFF for this function:
// Stripe does not send a Supabase JWT; authenticity comes from the Stripe
// signature verified below against the RAW request body.
//
// Secrets (Supabase Edge Function secrets ONLY — never in the repo, the
// client, a document or chat):
//   STRIPE_WEBHOOK_SECRET  signing secret of THIS endpoint (whsec_…)
//   STRIPE_SECRET_KEY      restricted/secret key, used ONLY to read the
//                          Checkout Session line items when the session
//                          itself does not carry the product metadata
//                          (Payment Links keep app/type/coins/sku on the
//                          PRODUCT). Read-only restricted key is enough
//                          (Checkout Sessions: read).
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are injected by Supabase.
// The handler fails closed (500, nothing credited) if a secret is missing.
//
// Rules (design 2026-12-27 §4.2): credit ONLY here, on a signed webhook,
// never on the return URL; idempotent per Stripe event id (atomic in
// Postgres, see 01-stripe-webhook.sql); balance authoritative server-side.
// 200 = processed or exact duplicate. 400 = bad signature/shape (Stripe
// will not fix it by retrying). 500 = transient or needs-attention
// (order not found, amount mismatch, unknown pack): Stripe retries with
// backoff and the endpoint shows as failing in the Stripe dashboard,
// which is the alarm bell — nothing is silently swallowed.

declare const Deno: any;

export const SIGNATURE_TOLERANCE_SECONDS = 300; // Stripe default
// Packs sold today (metadata coins=…). A paid session claiming any other
// amount of coins is a configuration error: refuse (500) instead of
// crediting an invented number. Update this set when packs change.
export const ALLOWED_COIN_PACKS = new Set([500, 1700, 3000, 6500]);
const ORDER_REF_RE = /^PD-\d{4}-\d{6}$/;

// ---------------------------------------------------------------- types
export interface StoreResult {
  status: string;
  balance?: number;
  clawed?: number;
  shortfall?: number;
  detail?: string;
}
export interface Store {
  recordEvent(e: EventRecord): Promise<StoreResult>;
  creditCoins(c: CreditInput): Promise<StoreResult>;
  markShopPaid(s: ShopInput): Promise<StoreResult>;
  refund(r: RefundInput): Promise<StoreResult>;
}
export interface EventRecord {
  eventId: string; type: string; status: string;
  sessionId?: string | null; paymentIntent?: string | null;
  nick?: string | null; orderRef?: string | null;
  amountTotal?: number | null; currency?: string | null;
}
export interface CreditInput extends EventRecord {
  nick: string; coins: number; email: string | null;
}
export interface ShopInput extends EventRecord {
  orderRef: string; amountTotal: number; currency: string;
  sku: string | null; email: string | null;
}
export interface RefundInput extends EventRecord {
  chargeId: string; amount: number; amountRefunded: number;
  currency: string;
}
export interface HandlerDeps {
  store: Store;
  webhookSecret: string;
  // Fetches product metadata for a session (line items). Injected so
  // tests never touch the network. Returns null when unavailable.
  fetchSessionMetadata?: (sessionId: string) => Promise<Record<string, string> | null>;
  nowSeconds?: () => number;
  log?: (msg: string) => void;
}

// ------------------------------------------------------- signature check
function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function verifyStripeSignature(
  rawBody: string,
  signatureHeader: string | null,
  secret: string,
  nowSeconds: number,
  toleranceSeconds: number = SIGNATURE_TOLERANCE_SECONDS,
): Promise<{ ok: boolean; reason?: string }> {
  if (!secret) return { ok: false, reason: "missing_secret" };
  if (!signatureHeader) return { ok: false, reason: "missing_header" };
  let timestamp = NaN;
  const signatures: string[] = [];
  for (const part of signatureHeader.split(",")) {
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    if (k === "t") timestamp = Number(v);
    else if (k === "v1") signatures.push(v);
  }
  if (!Number.isFinite(timestamp) || signatures.length === 0) {
    return { ok: false, reason: "malformed_header" };
  }
  if (Math.abs(nowSeconds - timestamp) > toleranceSeconds) {
    return { ok: false, reason: "timestamp_out_of_tolerance" };
  }
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, enc.encode(`${timestamp}.${rawBody}`));
  const expected = [...new Uint8Array(mac)]
    .map((b) => b.toString(16).padStart(2, "0")).join("");
  // Accept if ANY v1 matches (secret rotation sends several).
  if (!signatures.some((s) => timingSafeEqualHex(s.toLowerCase(), expected))) {
    return { ok: false, reason: "signature_mismatch" };
  }
  return { ok: true };
}

// ------------------------------------------------------------ extraction
function cleanNick(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const nick = raw.trim();
  if (nick.length < 1 || nick.length > 40) return null;
  if (/[\u0000-\u001f\u007f]/.test(nick)) return null;
  return nick;
}

// The mandatory Payment Link field «Nick de PadelDS» arrives in
// session.custom_fields[] as {key, label:{custom}, text:{value}}; the key
// is chosen by whoever created the link, so match key OR label.
export function nickFromCustomFields(session: any): string | null {
  const fields = Array.isArray(session?.custom_fields) ? session.custom_fields : [];
  for (const f of fields) {
    const key = String(f?.key ?? "").toLowerCase();
    const label = String(f?.label?.custom ?? "").toLowerCase();
    if (key.includes("nick") || label.includes("nick")) {
      const v = cleanNick(f?.text?.value);
      if (v) return v;
    }
  }
  return null;
}

export function orderRefFrom(session: any, metadata: Record<string, string>): string | null {
  const candidates = [
    session?.client_reference_id,
    metadata.order_ref, metadata.referencia, metadata.reference,
  ];
  for (const c of candidates) {
    if (typeof c === "string" && ORDER_REF_RE.test(c.trim())) return c.trim();
  }
  const fields = Array.isArray(session?.custom_fields) ? session.custom_fields : [];
  for (const f of fields) {
    const v = typeof f?.text?.value === "string" ? f.text.value.trim() : "";
    if (ORDER_REF_RE.test(v)) return v;
  }
  return null;
}

// Nick resolution for coins, most trustworthy first:
// 1) client_reference_id prefilled by the app with the exact nick
//    (Payment Link URL ?client_reference_id=<nick>) — no typing, no typo.
// 2) the «Nick de PadelDS» custom field typed at checkout.
// 3) metadata.nick (future server-created Checkout Sessions).
export function nickFromSession(session: any, metadata: Record<string, string>): string | null {
  const ref = session?.client_reference_id;
  if (typeof ref === "string" && !ORDER_REF_RE.test(ref.trim())) {
    const v = cleanNick(ref);
    if (v) return v;
  }
  return nickFromCustomFields(session) ?? cleanNick(metadata.nick);
}

function sessionEmail(session: any): string | null {
  const e = session?.customer_details?.email ?? session?.customer_email;
  return typeof e === "string" && e.includes("@") ? e.trim().toLowerCase() : null;
}

function jsonResponse(data: unknown, status: number): Response {
  return new Response(JSON.stringify(data), {
    status, headers: { "Content-Type": "application/json" },
  });
}

// ---------------------------------------------------------------- handler
export async function handleWebhook(req: Request, deps: HandlerDeps): Promise<Response> {
  const log = deps.log ?? ((m: string) => console.log(m));
  if (req.method !== "POST") return jsonResponse({ ok: false, error: "method" }, 405);
  if (!deps.webhookSecret) {
    log("stripe-webhook: STRIPE_WEBHOOK_SECRET missing — failing closed");
    return jsonResponse({ ok: false, error: "not_configured" }, 500);
  }
  const rawBody = await req.text(); // RAW body: signature covers these bytes
  const now = deps.nowSeconds ? deps.nowSeconds() : Math.floor(Date.now() / 1000);
  const verdict = await verifyStripeSignature(
    rawBody, req.headers.get("stripe-signature"), deps.webhookSecret, now,
  );
  if (!verdict.ok) {
    log(`stripe-webhook: rejected (${verdict.reason})`);
    return jsonResponse({ ok: false, error: "invalid_signature" }, 400);
  }
  let event: any;
  try { event = JSON.parse(rawBody); } catch {
    return jsonResponse({ ok: false, error: "invalid_json" }, 400);
  }
  const eventId = typeof event?.id === "string" ? event.id : "";
  const type = typeof event?.type === "string" ? event.type : "";
  const obj = event?.data?.object ?? {};
  if (!eventId || !type) return jsonResponse({ ok: false, error: "invalid_event" }, 400);

  try {
    switch (type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
        return await handleCheckoutPaid(eventId, type, obj, deps, log);
      case "checkout.session.async_payment_failed":
      case "checkout.session.expired":
      case "payment_intent.payment_failed": {
        // No charge, no coins, shop order stays pendiente_pago so the
        // client can pay again (or by Bizum). Recorded for audit only.
        const r = await deps.store.recordEvent({
          eventId, type, status: "no_charge",
          sessionId: obj?.id?.startsWith?.("cs_") ? obj.id : null,
          paymentIntent: typeof obj?.payment_intent === "string"
            ? obj.payment_intent : (obj?.id?.startsWith?.("pi_") ? obj.id : null),
          orderRef: orderRefFrom(obj, obj?.metadata ?? {}),
        });
        return jsonResponse({ ok: true, status: r.status }, 200);
      }
      case "charge.refunded":
        return await handleRefund(eventId, type, obj, deps, log);
      case "charge.dispute.created": {
        // Chargeback: do NOT claw back automatically (the dispute may be
        // won); record as needs_attention for manual review.
        const r = await deps.store.recordEvent({
          eventId, type, status: "needs_attention",
          paymentIntent: typeof obj?.payment_intent === "string" ? obj.payment_intent : null,
          amountTotal: Number.isFinite(obj?.amount) ? obj.amount : null,
          currency: typeof obj?.currency === "string" ? obj.currency : null,
        });
        log(`stripe-webhook: DISPUTE ${eventId} pi=${obj?.payment_intent} — manual review`);
        return jsonResponse({ ok: true, status: r.status }, 200);
      }
      default: {
        const r = await deps.store.recordEvent({ eventId, type, status: "ignored" });
        return jsonResponse({ ok: true, status: r.status }, 200);
      }
    }
  } catch (e) {
    // Transient (DB/network): 500 so Stripe retries. Idempotency in
    // Postgres makes the retry safe even if we actually committed.
    log(`stripe-webhook: transient error on ${eventId} (${type}): ${e instanceof Error ? e.message : String(e)}`);
    return jsonResponse({ ok: false, error: "transient" }, 500);
  }
}

async function handleCheckoutPaid(
  eventId: string, type: string, session: any, deps: HandlerDeps,
  log: (m: string) => void,
): Promise<Response> {
  if (session?.mode && session.mode !== "payment") {
    const r = await deps.store.recordEvent({ eventId, type, status: "ignored_mode", sessionId: session.id ?? null });
    return jsonResponse({ ok: true, status: r.status }, 200);
  }
  // checkout.session.completed can arrive BEFORE the money (async payment
  // methods). Only a paid session credits; async_payment_succeeded is a
  // separate event that will credit then.
  if (session?.payment_status !== "paid") {
    const r = await deps.store.recordEvent({
      eventId, type, status: "pending_payment", sessionId: session?.id ?? null,
      paymentIntent: typeof session?.payment_intent === "string" ? session.payment_intent : null,
    });
    return jsonResponse({ ok: true, status: r.status }, 200);
  }

  // Metadata: session first; Payment Links keep it on the product, so
  // fall back to reading the line items from the Stripe API.
  let metadata: Record<string, string> = { ...(session?.metadata ?? {}) };
  if (!metadata.type && deps.fetchSessionMetadata && typeof session?.id === "string") {
    const fromProduct = await deps.fetchSessionMetadata(session.id);
    if (fromProduct) metadata = { ...fromProduct, ...metadata };
  }
  const base: EventRecord = {
    eventId, type, status: "processed",
    sessionId: session?.id ?? null,
    paymentIntent: typeof session?.payment_intent === "string" ? session.payment_intent : null,
    amountTotal: Number.isFinite(session?.amount_total) ? session.amount_total : null,
    currency: typeof session?.currency === "string" ? session.currency : null,
  };

  if (metadata.app && metadata.app !== "PadelDS") {
    // Another DS app sharing the Stripe account: not ours to credit.
    const r = await deps.store.recordEvent({ ...base, status: "ignored_other_app" });
    return jsonResponse({ ok: true, status: r.status }, 200);
  }

  if (metadata.type === "coins") {
    const coins = Number(metadata.coins);
    const nick = nickFromSession(session, metadata);
    if (!ALLOWED_COIN_PACKS.has(coins) || !nick) {
      // Paid but uncreditable (unknown pack / no nick): 500 keeps Stripe
      // retrying and the dashboard alarming until a human fixes it.
      // The event is NOT recorded, so the retry reprocesses for real.
      log(`stripe-webhook: NEEDS ATTENTION coins session=${session?.id} coins=${metadata.coins} nick=${nick ?? "(none)"}`);
      return jsonResponse({ ok: false, error: "needs_attention" }, 500);
    }
    const r = await deps.store.creditCoins({
      ...base, nick, coins, email: sessionEmail(session),
    });
    log(`stripe-webhook: coins ${r.status} nick=${nick} +${coins} balance=${r.balance ?? "?"}`);
    return jsonResponse({ ok: true, status: r.status, balance: r.balance }, 200);
  }

  if (metadata.type === "shop") {
    const orderRef = orderRefFrom(session, metadata);
    if (!orderRef || base.amountTotal == null || !base.currency) {
      log(`stripe-webhook: NEEDS ATTENTION shop session=${session?.id} ref=${orderRef ?? "(none)"}`);
      return jsonResponse({ ok: false, error: "needs_attention" }, 500);
    }
    const r = await deps.store.markShopPaid({
      ...base, orderRef, amountTotal: base.amountTotal, currency: base.currency,
      sku: metadata.sku ?? null, email: sessionEmail(session),
    });
    if (["not_found", "amount_mismatch", "sku_mismatch", "double_payment", "already_final"].includes(r.status)) {
      log(`stripe-webhook: NEEDS ATTENTION shop ${r.status} ref=${orderRef} amount=${base.amountTotal}`);
      return jsonResponse({ ok: false, error: r.status }, 500);
    }
    log(`stripe-webhook: shop ${r.status} ref=${orderRef}`);
    return jsonResponse({ ok: true, status: r.status }, 200);
  }

  // Paid session with no recognisable type: never guess what was bought.
  log(`stripe-webhook: NEEDS ATTENTION unknown type session=${session?.id} metadata=${JSON.stringify(metadata)}`);
  return jsonResponse({ ok: false, error: "needs_attention" }, 500);
}

async function handleRefund(
  eventId: string, type: string, charge: any, deps: HandlerDeps,
  log: (m: string) => void,
): Promise<Response> {
  if (charge?.metadata?.app && charge.metadata.app !== "PadelDS") {
    const r = await deps.store.recordEvent({ eventId, type, status: "ignored_other_app" });
    return jsonResponse({ ok: true, status: r.status }, 200);
  }
  const paymentIntent = typeof charge?.payment_intent === "string" ? charge.payment_intent : null;
  const amount = Number(charge?.amount);
  const amountRefunded = Number(charge?.amount_refunded);
  if (!paymentIntent || !Number.isFinite(amount) || amount <= 0
      || !Number.isFinite(amountRefunded) || amountRefunded <= 0) {
    log(`stripe-webhook: NEEDS ATTENTION refund shape charge=${charge?.id}`);
    return jsonResponse({ ok: false, error: "needs_attention" }, 500);
  }
  const r = await deps.store.refund({
    eventId, type, status: "processed",
    chargeId: String(charge.id ?? ""), paymentIntent,
    amount, amountRefunded,
    currency: typeof charge?.currency === "string" ? charge.currency : "",
  });
  if (r.status === "not_found") {
    // Refund for a payment we never credited/marked (e.g. credited
    // before this webhook existed): keep alarming until reviewed.
    log(`stripe-webhook: NEEDS ATTENTION refund not_found pi=${paymentIntent}`);
    return jsonResponse({ ok: false, error: "not_found" }, 500);
  }
  log(`stripe-webhook: refund ${r.status} pi=${paymentIntent} clawed=${r.clawed ?? 0} shortfall=${r.shortfall ?? 0}`);
  return jsonResponse({ ok: true, status: r.status, clawed: r.clawed, shortfall: r.shortfall }, 200);
}

// ------------------------------------------------- production store (RPC)
export function supabaseStore(supabaseUrl: string, serviceKey: string): Store {
  async function rpc(fn: string, args: Record<string, unknown>): Promise<StoreResult> {
    const res = await fetch(`${supabaseUrl}/rest/v1/rpc/${fn}`, {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(args),
    });
    if (!res.ok) throw new Error(`RPC ${fn} ${res.status}: ${await res.text()}`);
    const data = await res.json();
    return (typeof data === "object" && data !== null ? data : { status: String(data) }) as StoreResult;
  }
  const ev = (e: EventRecord) => ({
    p_event_id: e.eventId, p_type: e.type, p_status: e.status,
    p_session_id: e.sessionId ?? null, p_payment_intent: e.paymentIntent ?? null,
    p_nick: e.nick ?? null, p_order_ref: e.orderRef ?? null,
    p_amount_total: e.amountTotal ?? null, p_currency: e.currency ?? null,
  });
  return {
    recordEvent: (e) => rpc("padelds_stripe_record_event", ev(e)),
    creditCoins: (c) => rpc("padelds_stripe_credit_coins", {
      ...ev(c), p_nick: c.nick, p_coins: c.coins, p_email: c.email,
    }),
    markShopPaid: (s) => rpc("padelds_stripe_mark_shop_paid", {
      ...ev(s), p_order_ref: s.orderRef, p_sku: s.sku, p_email: s.email,
    }),
    refund: (r) => rpc("padelds_stripe_refund", {
      ...ev(r), p_charge_id: r.chargeId,
      p_amount: r.amount, p_amount_refunded: r.amountRefunded,
    }),
  };
}

// Reads product metadata via line items (Payment Link products carry
// app/type/coins/sku). Throws on network/HTTP errors so the webhook
// returns 500 and Stripe retries instead of guessing.
export function stripeMetadataFetcher(secretKey: string) {
  return async (sessionId: string): Promise<Record<string, string> | null> => {
    const url = "https://api.stripe.com/v1/checkout/sessions/"
      + encodeURIComponent(sessionId)
      + "/line_items?limit=10&expand[]=data.price.product";
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${secretKey}` },
    });
    if (!res.ok) throw new Error(`Stripe line_items ${res.status}`);
    const data: any = await res.json();
    const items = Array.isArray(data?.data) ? data.data : [];
    // Exactly one distinct product expected; if several, they must agree
    // on type or we refuse to guess (return null -> needs_attention).
    let found: Record<string, string> | null = null;
    for (const item of items) {
      const md = item?.price?.product?.metadata;
      if (md && typeof md === "object" && md.type) {
        if (found && found.type !== md.type) return null;
        found = { ...md };
      }
    }
    return found;
  };
}

// ------------------------------------------------------------ Deno entry
if (typeof Deno !== "undefined" && Deno?.serve) {
  const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET") ?? "";
  const stripeSecret = Deno.env.get("STRIPE_SECRET_KEY") ?? "";
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  Deno.serve((req: Request) => {
    if (!supabaseUrl || !serviceKey || !stripeSecret) {
      console.log("stripe-webhook: missing SUPABASE_URL / SERVICE_ROLE / STRIPE_SECRET_KEY — failing closed");
      return jsonResponse({ ok: false, error: "not_configured" }, 500);
    }
    return handleWebhook(req, {
      store: supabaseStore(supabaseUrl, serviceKey),
      webhookSecret,
      fetchSessionMetadata: stripeMetadataFetcher(stripeSecret),
    });
  });
}
