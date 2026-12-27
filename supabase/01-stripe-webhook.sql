-- =====================================================================
-- PadelDS — Stripe webhook: monedes + comandes botiga (2026-12-27)
-- Executar UNA vegada a Supabase Dashboard > SQL Editor (projecte
-- PadelDS). Idempotent: es pot tornar a executar sense duplicar res.
-- NO conté cap secret. Els secrets viuen només als Edge Function
-- secrets (STRIPE_WEBHOOK_SECRET, STRIPE_SECRET_KEY).
--
-- Disseny:
--  * stripe_events: un fila per esdeveniment Stripe processat. La
--    inserció va DINS la mateixa transacció que l'acreditació: si
--    Stripe reenvia l'esdeveniment, el segon cop és 'duplicate' i no
--    acredita dues vegades. Payload mínim (sense cos cru ni dades de
--    targeta: Stripe no ens les dona i no les guardem).
--  * padelds_coins: saldo AUTORITATIU al servidor, una fila per nick
--    (sense distingir majúscules: 'Albert' = 'albert', es conserva la
--    primera grafia). balance mai negatiu.
--  * padelds_coin_tx: llibre major. Cada moviment amb el seu
--    stripe_event_id únic. Els reemborsaments hi deixen el shortfall
--    (monedes ja gastades que no s'han pogut retirar).
--  * pedidos_bromas: s'hi afegeixen columnes Stripe i l'estat
--    'reembolsado'; el flux Bizum existent no es toca.
--  * RLS tancada a les 3 taules noves: anon/authenticated no hi tenen
--    cap accés. Només service_role (Edge Function) escriu, via RPCs
--    security-definer amb EXECUTE només per a service_role.
--  * Lectura de saldo pel client: dues RPCs per a anon (vegeu §5) amb
--    el mateix model de confiança que la sincronització existent
--    (nick+email / account_key pds1_…). Risc documentat al README.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- 1) Taules ----------
create table if not exists public.stripe_events (
  event_id text primary key check (char_length(event_id) between 1 and 255),
  type text not null,
  status text not null,
  session_id text,
  payment_intent text,
  nick text,
  order_ref text,
  amount_total integer,
  currency text,
  created_at timestamptz not null default now()
);
create index if not exists stripe_events_payment_intent_idx
  on public.stripe_events (payment_intent);
create index if not exists stripe_events_session_idx
  on public.stripe_events (session_id);

create table if not exists public.padelds_coins (
  nick text primary key check (char_length(btrim(nick)) between 1 and 40),
  nick_norm text generated always as (lower(btrim(nick))) stored,
  -- Clau de sincronització existent: 'pds1_' || sha256(lower(nick)||'\n'||lower(email))
  account_key text check (account_key is null or account_key ~ '^pds1_[a-f0-9]{64}$'),
  balance integer not null default 0 check (balance >= 0),
  total_credited integer not null default 0 check (total_credited >= 0),
  total_clawed integer not null default 0 check (total_clawed >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists padelds_coins_nick_norm_idx
  on public.padelds_coins (nick_norm);
create index if not exists padelds_coins_account_key_idx
  on public.padelds_coins (account_key);

create table if not exists public.padelds_coin_tx (
  id bigint generated always as identity primary key,
  nick text not null references public.padelds_coins (nick),
  delta integer not null,
  reason text not null check (reason in
    ('stripe_purchase', 'stripe_refund', 'manual_adjustment', 'spend', 'earn')),
  stripe_event_id text unique,
  stripe_session_id text,
  stripe_payment_intent text,
  stripe_charge_id text,
  original_tx_id bigint references public.padelds_coin_tx (id),
  amount_total integer,       -- cèntims del càrrec original
  amount_refunded integer,    -- cèntims reemborsats acumulats (refund)
  shortfall integer not null default 0 check (shortfall >= 0),
  balance_after integer not null check (balance_after >= 0),
  created_at timestamptz not null default now(),
  check (delta <> 0 or reason = 'stripe_refund')
);
create index if not exists padelds_coin_tx_nick_idx
  on public.padelds_coin_tx (nick, created_at);
-- Un mateix pagament no pot acreditar dues vegades encara que arribin
-- dos esdeveniments diferents (completed + async_payment_succeeded).
create unique index if not exists padelds_coin_tx_purchase_pi_idx
  on public.padelds_coin_tx (stripe_payment_intent)
  where reason = 'stripe_purchase' and stripe_payment_intent is not null;

-- Comandes de la botiga: existeix en producció; aquí només per si
-- s'executa en un projecte nou. Columnes/estat nous, sense trencar Bizum.
create table if not exists public.pedidos_bromas (
  id bigint generated always as identity primary key,
  referencia text not null unique,
  paquete text not null check (paquete in ('broma','grupo','jugador','club')),
  importe numeric(6,2) not null,
  nick text not null,
  email text not null,
  idioma text not null default 'es' check (idioma in ('ca','es')),
  detalle text not null,
  visibilidad text,
  fecha date,
  consentimiento boolean not null default false,
  estado text not null default 'pendiente_pago',
  metodo_pago text not null default 'bizum_manual',
  created_at timestamptz not null default now()
);
alter table public.pedidos_bromas add column if not exists telefono text;
alter table public.pedidos_bromas add column if not exists stripe_session_id text;
alter table public.pedidos_bromas add column if not exists stripe_payment_intent text;
alter table public.pedidos_bromas add column if not exists paid_at timestamptz;
create unique index if not exists pedidos_bromas_stripe_pi_idx
  on public.pedidos_bromas (stripe_payment_intent)
  where stripe_payment_intent is not null;
alter table public.pedidos_bromas drop constraint if exists pedidos_bromas_estado_check;
alter table public.pedidos_bromas add constraint pedidos_bromas_estado_check
  check (estado in ('pendiente_pago','pagado','en_produccion','activado','cancelado','reembolsado'));
alter table public.pedidos_bromas drop constraint if exists pedidos_bromas_metodo_pago_check;
alter table public.pedidos_bromas add constraint pedidos_bromas_metodo_pago_check
  check (metodo_pago in ('bizum_manual','stripe'));

alter table public.stripe_events enable row level security;
alter table public.padelds_coins enable row level security;
alter table public.padelds_coin_tx enable row level security;
alter table public.pedidos_bromas enable row level security;
revoke all on public.stripe_events, public.padelds_coins,
  public.padelds_coin_tx, public.pedidos_bromas from anon, authenticated;

-- ---------- 2) Helper: account_key de sincronització ----------
create or replace function public.padelds_account_key(p_nick text, p_email text)
returns text
language sql immutable
set search_path = public, extensions, pg_temp
as $$
  select case
    when p_nick is null or p_email is null or btrim(p_email) = '' then null
    else 'pds1_' || encode(
      digest(lower(btrim(p_nick)) || E'\n' || lower(btrim(p_email)), 'sha256'),
      'hex')
  end;
$$;
revoke all on function public.padelds_account_key(text, text) from public, anon, authenticated;

-- ---------- 3) RPCs d'escriptura (només service_role) ----------
-- Registre d'esdeveniments sense acreditació (fallada, caducada,
-- ignorada, disputa…). 'duplicate' si ja hi era.
create or replace function public.padelds_stripe_record_event(
  p_event_id text, p_type text, p_status text,
  p_session_id text, p_payment_intent text, p_nick text,
  p_order_ref text, p_amount_total integer, p_currency text)
returns jsonb
language plpgsql security definer
set search_path = public, extensions, pg_temp
as $$
begin
  insert into public.stripe_events
    (event_id, type, status, session_id, payment_intent, nick, order_ref, amount_total, currency)
  values
    (p_event_id, p_type, p_status, p_session_id, p_payment_intent, p_nick, p_order_ref, p_amount_total, p_currency)
  on conflict (event_id) do nothing;
  if not found then
    return jsonb_build_object('status', 'duplicate');
  end if;
  return jsonb_build_object('status', p_status);
end;
$$;

-- Acredita monedes: esdeveniment + saldo + llibre, tot o res.
create or replace function public.padelds_stripe_credit_coins(
  p_event_id text, p_type text, p_status text,
  p_session_id text, p_payment_intent text, p_nick text,
  p_order_ref text, p_amount_total integer, p_currency text,
  p_coins integer, p_email text)
returns jsonb
language plpgsql security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_nick text := btrim(coalesce(p_nick, ''));
  v_existing text;
  v_balance integer;
begin
  if char_length(v_nick) not between 1 and 40 or v_nick ~ '[[:cntrl:]]' then
    raise exception 'invalid nick' using errcode = '22023';
  end if;
  if p_coins is null or p_coins <= 0 or p_coins > 1000000 then
    raise exception 'invalid coins' using errcode = '22023';
  end if;

  insert into public.stripe_events
    (event_id, type, status, session_id, payment_intent, nick, order_ref, amount_total, currency)
  values
    (p_event_id, p_type, 'credited', p_session_id, p_payment_intent, v_nick, p_order_ref, p_amount_total, p_currency)
  on conflict (event_id) do nothing;
  if not found then
    select balance into v_balance from public.padelds_coins
      where nick_norm = lower(v_nick);
    return jsonb_build_object('status', 'duplicate', 'balance', v_balance);
  end if;

  -- Mateix pagament, esdeveniment diferent: no acreditar dues vegades.
  if p_payment_intent is not null and exists (
    select 1 from public.padelds_coin_tx
    where stripe_payment_intent = p_payment_intent and reason = 'stripe_purchase'
  ) then
    update public.stripe_events set status = 'duplicate_payment'
      where event_id = p_event_id;
    select balance into v_balance from public.padelds_coins
      where nick_norm = lower(v_nick);
    return jsonb_build_object('status', 'duplicate', 'balance', v_balance);
  end if;

  -- Upsert atòmic per nick_norm: dues compres simultànies del mateix
  -- nick nou no es trepitgen. Es conserva la primera grafia del nick i
  -- la primera account_key (un pagament amb un altre email, p. ex.
  -- PayPal, no ha de segrestar la lectura del saldo).
  insert into public.padelds_coins (nick, account_key, balance, total_credited)
  values (v_nick, public.padelds_account_key(v_nick, p_email), p_coins, p_coins)
  on conflict (nick_norm) do update
    set balance = public.padelds_coins.balance + excluded.balance,
        total_credited = public.padelds_coins.total_credited + excluded.total_credited,
        account_key = coalesce(public.padelds_coins.account_key, excluded.account_key),
        updated_at = now()
  returning nick, balance into v_existing, v_balance;

  insert into public.padelds_coin_tx
    (nick, delta, reason, stripe_event_id, stripe_session_id,
     stripe_payment_intent, amount_total, balance_after)
  values
    (v_existing, p_coins, 'stripe_purchase', p_event_id, p_session_id,
     p_payment_intent, p_amount_total, v_balance);

  return jsonb_build_object('status', 'credited', 'nick', v_existing, 'balance', v_balance);
end;
$$;

-- Marca una comanda de la botiga com a pagada per Stripe.
-- not_found / amount_mismatch / sku_mismatch / double_payment /
-- already_final: l'esdeveniment NO queda registrat (s'esborra dins la
-- mateixa transacció) perquè el reintent de Stripe el torni a provar
-- i el dashboard segueixi alarmant fins que un humà ho resolgui.
create or replace function public.padelds_stripe_mark_shop_paid(
  p_event_id text, p_type text, p_status text,
  p_session_id text, p_payment_intent text, p_nick text,
  p_order_ref text, p_amount_total integer, p_currency text,
  p_sku text, p_email text)
returns jsonb
language plpgsql security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_order public.pedidos_bromas%rowtype;
begin
  insert into public.stripe_events
    (event_id, type, status, session_id, payment_intent, nick, order_ref, amount_total, currency)
  values
    (p_event_id, p_type, 'shop_paid', p_session_id, p_payment_intent, p_nick, p_order_ref, p_amount_total, p_currency)
  on conflict (event_id) do nothing;
  if not found then
    return jsonb_build_object('status', 'duplicate');
  end if;

  select * into v_order from public.pedidos_bromas
    where referencia = p_order_ref for update;
  if not found then
    delete from public.stripe_events where event_id = p_event_id;
    return jsonb_build_object('status', 'not_found');
  end if;
  if lower(coalesce(p_currency, '')) <> 'eur'
     or round(v_order.importe * 100)::integer <> p_amount_total then
    delete from public.stripe_events where event_id = p_event_id;
    return jsonb_build_object('status', 'amount_mismatch',
      'detail', 'esperat ' || round(v_order.importe * 100)::integer || ' eur, rebut '
                || coalesce(p_amount_total::text, 'null') || ' ' || coalesce(p_currency, 'null'));
  end if;
  if p_sku in ('broma','grupo','jugador','club') and p_sku <> v_order.paquete then
    delete from public.stripe_events where event_id = p_event_id;
    return jsonb_build_object('status', 'sku_mismatch',
      'detail', 'sku ' || p_sku || ' <> paquete ' || v_order.paquete);
  end if;

  if v_order.estado = 'pendiente_pago' then
    update public.pedidos_bromas
    set estado = 'pagado', metodo_pago = 'stripe',
        stripe_session_id = p_session_id,
        stripe_payment_intent = p_payment_intent,
        paid_at = now()
    where referencia = p_order_ref;
    return jsonb_build_object('status', 'paid', 'order_ref', p_order_ref);
  end if;
  if v_order.estado in ('pagado','en_produccion','activado') then
    if v_order.stripe_payment_intent is not distinct from p_payment_intent
       and p_payment_intent is not null then
      return jsonb_build_object('status', 'already_paid', 'order_ref', p_order_ref);
    end if;
    -- Ja pagada per una altra via (Bizum o un altre pagament Stripe):
    -- doble pagament, cal revisió humana / reemborsament manual.
    delete from public.stripe_events where event_id = p_event_id;
    return jsonb_build_object('status', 'double_payment',
      'detail', 'estat actual ' || v_order.estado);
  end if;
  delete from public.stripe_events where event_id = p_event_id;
  return jsonb_build_object('status', 'already_final',
    'detail', 'estat actual ' || v_order.estado);
end;
$$;

-- Reemborsament (charge.refunded, imports ACUMULATS de Stripe).
-- Criteri monedes: retirar proporcionalment al reemborsat, fins a
-- deixar el saldo a 0 com a màxim (mai negatiu). El que ja s'hagi
-- gastat queda com a shortfall al llibre per a revisió manual; no es
-- compensa automàticament amb compres futures.
-- Criteri botiga: reemborsament total -> estat 'reembolsado';
-- parcial -> l'estat no canvia i queda registrat a stripe_events.
create or replace function public.padelds_stripe_refund(
  p_event_id text, p_type text, p_status text,
  p_session_id text, p_payment_intent text, p_nick text,
  p_order_ref text, p_amount_total integer, p_currency text,
  p_charge_id text, p_amount integer, p_amount_refunded integer)
returns jsonb
language plpgsql security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_tx public.padelds_coin_tx%rowtype;
  v_order public.pedidos_bromas%rowtype;
  v_target integer;
  v_already_gross integer;
  v_due integer;
  v_balance integer;
  v_claw integer;
  v_shortfall integer;
begin
  insert into public.stripe_events
    (event_id, type, status, session_id, payment_intent, nick, order_ref, amount_total, currency)
  values
    (p_event_id, p_type, 'refunded', p_session_id, p_payment_intent, p_nick, p_order_ref, p_amount_refunded, p_currency)
  on conflict (event_id) do nothing;
  if not found then
    return jsonb_build_object('status', 'duplicate', 'clawed', 0, 'shortfall', 0);
  end if;

  select * into v_tx from public.padelds_coin_tx
    where stripe_payment_intent = p_payment_intent and reason = 'stripe_purchase'
    limit 1;
  if found then
    v_target := floor(v_tx.delta::numeric * p_amount_refunded / p_amount)::integer;
    select coalesce(sum(-delta + shortfall), 0) into v_already_gross
      from public.padelds_coin_tx
      where original_tx_id = v_tx.id and reason = 'stripe_refund';
    v_due := v_target - v_already_gross;
    select balance into v_balance from public.padelds_coins
      where nick = v_tx.nick for update;
    if v_due <= 0 then
      update public.stripe_events set status = 'refund_noop', nick = v_tx.nick
        where event_id = p_event_id;
      return jsonb_build_object('status', 'refunded', 'clawed', 0,
        'shortfall', 0, 'balance', v_balance);
    end if;
    v_claw := least(v_balance, v_due);
    v_shortfall := v_due - v_claw;
    update public.padelds_coins
    set balance = balance - v_claw,
        total_clawed = total_clawed + v_claw,
        updated_at = now()
    where nick = v_tx.nick
    returning balance into v_balance;
    insert into public.padelds_coin_tx
      (nick, delta, reason, stripe_event_id, stripe_payment_intent,
       stripe_charge_id, original_tx_id, amount_total, amount_refunded,
       shortfall, balance_after)
    values
      (v_tx.nick, -v_claw, 'stripe_refund', p_event_id, p_payment_intent,
       p_charge_id, v_tx.id, p_amount, p_amount_refunded,
       v_shortfall, v_balance);
    update public.stripe_events
    set nick = v_tx.nick,
        status = case when v_shortfall > 0 then 'refunded_shortfall' else 'refunded' end
    where event_id = p_event_id;
    return jsonb_build_object('status', 'refunded', 'clawed', v_claw,
      'shortfall', v_shortfall, 'balance', v_balance);
  end if;

  select * into v_order from public.pedidos_bromas
    where stripe_payment_intent = p_payment_intent for update;
  if found then
    if p_amount_refunded >= p_amount then
      update public.pedidos_bromas set estado = 'reembolsado'
        where referencia = v_order.referencia;
      update public.stripe_events
      set status = 'shop_refunded', order_ref = v_order.referencia
      where event_id = p_event_id;
      return jsonb_build_object('status', 'shop_refunded', 'clawed', 0, 'shortfall', 0);
    end if;
    update public.stripe_events
    set status = 'shop_partial_refund', order_ref = v_order.referencia
    where event_id = p_event_id;
    return jsonb_build_object('status', 'shop_partial_refund', 'clawed', 0, 'shortfall', 0);
  end if;

  delete from public.stripe_events where event_id = p_event_id;
  return jsonb_build_object('status', 'not_found', 'clawed', 0, 'shortfall', 0);
end;
$$;

revoke all on function public.padelds_stripe_record_event(text,text,text,text,text,text,text,integer,text) from public, anon, authenticated;
revoke all on function public.padelds_stripe_credit_coins(text,text,text,text,text,text,text,integer,text,integer,text) from public, anon, authenticated;
revoke all on function public.padelds_stripe_mark_shop_paid(text,text,text,text,text,text,text,integer,text,text,text) from public, anon, authenticated;
revoke all on function public.padelds_stripe_refund(text,text,text,text,text,text,text,integer,text,text,integer,integer) from public, anon, authenticated;
grant execute on function public.padelds_stripe_record_event(text,text,text,text,text,text,text,integer,text) to service_role;
grant execute on function public.padelds_stripe_credit_coins(text,text,text,text,text,text,text,integer,text,integer,text) to service_role;
grant execute on function public.padelds_stripe_mark_shop_paid(text,text,text,text,text,text,text,integer,text,text,text) to service_role;
grant execute on function public.padelds_stripe_refund(text,text,text,text,text,text,text,integer,text,text,integer,integer) to service_role;

-- ---------- 4) Lectura de saldo pel client (anon, només lectura) ----------
-- Mateix model de confiança que la sincronització existent: qui sap
-- nick+email (o l'account_key derivada) pot LLEGIR el saldo. No pot
-- escriure ni gastar: gastar monedes haurà de ser una RPC de servidor
-- separada, mai una actualització del client. Vegeu risc al README.
create or replace function public.padelds_coins_balance(p_nick text, p_email text)
returns table (nick text, balance integer, updated_at timestamptz)
language plpgsql security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_key text := public.padelds_account_key(p_nick, p_email);
  v_contact_ok boolean := false;
begin
  if v_key is null then return; end if;
  -- Si la compra es va fer amb un altre email (PayPal) l'account_key
  -- pot no coincidir: accepta també el parell nick+email registrat a
  -- jugadores_contacto (taula existent; si no hi és, s'ignora).
  if to_regclass('public.jugadores_contacto') is not null then
    execute 'select exists (select 1 from public.jugadores_contacto
             where lower(btrim(nick)) = lower(btrim($1))
               and lower(btrim(email)) = lower(btrim($2)))'
      into v_contact_ok using p_nick, p_email;
  end if;
  return query
    select c.nick, c.balance, c.updated_at
    from public.padelds_coins c
    where c.nick_norm = lower(btrim(p_nick))
      and (c.account_key = v_key or v_contact_ok);
end;
$$;

create or replace function public.padelds_coins_balance_by_key(p_key text)
returns table (nick text, balance integer, updated_at timestamptz)
language sql security definer
set search_path = public, extensions, pg_temp
as $$
  select c.nick, c.balance, c.updated_at
  from public.padelds_coins c
  where c.account_key = p_key
    and p_key ~ '^pds1_[a-f0-9]{64}$';
$$;

revoke all on function public.padelds_coins_balance(text, text) from public;
revoke all on function public.padelds_coins_balance_by_key(text) from public;
grant execute on function public.padelds_coins_balance(text, text) to anon, authenticated;
grant execute on function public.padelds_coins_balance_by_key(text) to anon, authenticated;

-- ---------- 5) Verificació ràpida (opcional, després d'executar) ----------
-- select count(*) from public.stripe_events;      -- 0 al principi
-- select count(*) from public.padelds_coins;      -- 0 al principi
-- select * from public.padelds_coins_balance('ningu', 'ningu@exemple.cat'); -- 0 files
