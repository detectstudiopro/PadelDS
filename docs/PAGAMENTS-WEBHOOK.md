# PadelDS — Webhook Stripe: monedes + comandes de la botiga

**Desplegat el 2026-12-27** (SQL + Edge Function a Supabase i endpoint
a Stripe, amb la passkey d'Albert). Proves locals: 64 assertions amb
payloads signats, inclosa idempotència per `event.id` i per
`payment_intent`. **Pendent: la primera entrega real** d'un esdeveniment
de Stripe contra l'endpoint desplegat (cap compra real feta per provar;
no es promocionen els enllaços de monedes fins verificar-la).
Correcció 2026-12-27: `search_path = public, extensions, pg_temp` a
totes les funcions del SQL (pgcrypto viu a `extensions` a Supabase).

## 1. Fitxers

| Fitxer | Què és |
|---|---|
| `stripe-webhook/index.ts` | Edge Function Deno, **un sol fitxer** (enganxable sencer a l'editor de Supabase). Verifica signatura, acredita monedes, marca comandes pagades, processa reemborsaments. |
| `01-stripe-webhook.sql` | SQL idempotent: taules `stripe_events`, `padelds_coins`, `padelds_coin_tx`, columnes Stripe a `pedidos_bromas`, RPCs d'escriptura (només `service_role`) i de lectura de saldo. |
| `test/test-webhook.mjs` + `test/memory-store.mjs` | Proves locals amb payloads signats amb un secret de TEST local i un magatzem en memòria que replica la semàntica del SQL. `node test/test-webhook.mjs` → **64 assertions, totes passen** (2026-12-27). |

## 2. Com funciona (en pla)

1. L'usuari paga a la pàgina de Stripe (targeta / PayPal / Apple Pay).
   A l'app només hi diu «Pagar».
2. Stripe avisa el servidor (webhook signat). La funció verifica la
   signatura HMAC-SHA256 sobre el **cos cru**, amb tolerància de
   timestamp de 300 s. Sense signatura vàlida: 400, res acreditat.
3. **Només llavors** s'acrediten les monedes al nick o es marca la
   comanda com a pagada. Mai a la URL de tornada: si tanca el
   navegador després de pagar, no perd res; si manipula la URL, no
   guanya res.
4. Idempotència atòmica a Postgres: l'esdeveniment (`event.id`) es
   registra dins la mateixa transacció que l'acreditació. Stripe pot
   reenviar el que vulgui: el segon cop és `duplicate` i no acredita.
   Un mateix pagament (`payment_intent`) tampoc acredita dues vegades
   encara que arribin dos esdeveniments diferents.
5. Respostes: **200** només si processat o duplicat exacte. **400**
   signatura/forma invàlida. **500** error transitori o «cal revisió»
   (comanda inexistent, import que no quadra, pack desconegut, sense
   nick, doble pagament): Stripe reintenta i l'endpoint surt com a
   fallant al dashboard de Stripe — aquesta és l'alarma. Res es perd
   en silenci. En aquests casos l'esdeveniment **no** queda registrat,
   perquè el reintent el torni a processar de debò un cop arreglat.
6. Saldo **autoritatiu al servidor** (`padelds_coins`), amb llibre
   major (`padelds_coin_tx`). El localStorage no mana.

### D'on surt cada dada

- **Què s'ha comprat**: metadata del producte (`app=PadelDS`,
  `type=coins|shop`, `coins=500|1700|3000|6500`, `sku=…`). Com que els
  Payment Links guarden la metadata al producte i no a la sessió, la
  funció primer mira la sessió i, si no hi és, llegeix els line items
  a l'API de Stripe (per això cal `STRIPE_SECRET_KEY`, pot ser una
  clau restringida de només lectura de Checkout Sessions). Si la
  metadata no apareix enlloc o el pack no és un dels quatre coneguts:
  500, no endevina. Altres apps DS al mateix compte Stripe
  (`app != PadelDS`) s'ignoren amb 200.
- **Nick (monedes)**, per ordre de confiança: 1) `client_reference_id`
  preomplert per l'app a l'URL del Payment Link
  (`?client_reference_id=<nick exacte>`, sense teclejar); 2) camp
  personalitzat obligatori «Nick de PadelDS» teclejat al checkout;
  3) `metadata.nick` (futures sessions creades pel servidor). El nick
  es guarda sense distingir majúscules (`Laia` = `laia`, es conserva
  la primera grafia).
- **Comanda (botiga)**: `client_reference_id` amb la referència
  prèvia `PD-AAAA-NNNNNN` (també accepta metadata
  `order_ref`/`referencia` o un camp personalitzat amb la
  referència). Es comprova que l'import pagat quadra **exactament**
  amb `pedidos_bromas.importe` en EUR i, si `sku` és un dels quatre
  paquets coneguts, que coincideix amb `paquete`. **El coordinador
  ha de crear els productes de la botiga amb `sku` = `paquete`**
  (`broma|grupo|jugador|club`) perquè aquesta comprovació funcioni.
  Només es marca `pagado` des de `pendiente_pago`; el flux Bizum no
  es toca. Si ja estava pagada per una altra via: 500
  `double_payment` per a revisió/reemborsament manual.
- **Pagament asíncron**: `checkout.session.completed` amb
  `payment_status != paid` no acredita; acredita
  `checkout.session.async_payment_succeeded` quan arriben els diners.
  `async_payment_failed`, `checkout.session.expired` i
  `payment_intent.payment_failed`: registrat, cap moneda, la comanda
  queda `pendiente_pago` per poder tornar a pagar (o per Bizum).

### Reemborsaments i disputes (criteri)

- `charge.refunded` (imports acumulats): monedes retirades en
  proporció al reemborsat (`floor(monedes × reemborsat / total)`),
  acumulant parcials sense retirar dues vegades. **Mai saldo
  negatiu**: es retira el que hi ha; el que ja s'hagi gastat queda
  com a `shortfall` al llibre per a revisió manual i **no** es
  compensa automàticament amb compres futures.
- Botiga: reemborsament total → `estado='reembolsado'`; parcial →
  l'estat no canvia i queda registrat a `stripe_events`.
- `charge.dispute.created`: registrat com a `needs_attention`, **no**
  es retira res automàticament (la disputa es pot guanyar). Revisió
  manual.

## 3. Lectura del saldo pel client i risc honest

Dues RPCs de només lectura per a `anon` (RLS tancada a les taules;
ningú pot escriure saldo des del client):

- `padelds_coins_balance(p_nick, p_email)` — accepta el parell si
  l'`account_key` derivada coincideix amb la guardada en acreditar
  (email del pagament) **o** si el parell existeix a
  `jugadores_contacto` (cobreix pagar amb un altre email, p. ex.
  PayPal).
- `padelds_coins_balance_by_key(p_key)` — amb l'`account_key`
  `pds1_…` que el client ja calcula per a la sincronització
  existent (`sha256(lower(nick) + '\n' + lower(email))`; verificar
  que el client normalitza exactament així abans de fer-la servir).

**Risc, sense maquillatge**: és el mateix model de confiança actual
de PadelDS (sincronització nick+email sense contrasenya). Qui sap el
nick i l'email d'algú pot **llegir** el seu saldo. No pot escriure,
ni gastar, ni acreditar: això només ho fa el webhook amb
`service_role`. El saldo és una dada de baixa sensibilitat, però si
algún dia les monedes valen diners de debò (canviables, premis),
caldrà autenticació real (Supabase Auth) abans. **Gastar** monedes
encara no té RPC de servidor: quan s'integri la despesa a sobres,
ha de ser una RPC atòmica de servidor, mai una actualització del
client ni localStorage.

Altres riscos coneguts: nick teclejat malament al checkout (si l'app
no preomple `client_reference_id`) = monedes a un nick que no és el
seu, recuperable només a mà des del llibre; per això el preomplert
és el camí principal i el camp teclejat només el recanvi.

## 4. Desplegament pas a pas (amb Albert i la seva passkey)

Qui fa què: Albert només aprova la passkey i, si cal, entra als
dashboards. **No ha d'enganxar SQL ni codi**: ho fa el coordinador a
la seva sessió iniciada, un pas cada vegada. Cap secret passa pel
xat, per documents ni pel repo: es copien de dashboard a dashboard.

1. **SQL** — Supabase (projecte PadelDS) → SQL Editor → enganxar
   sencer `01-stripe-webhook.sql` → Run. És idempotent. Verificar a
   Table Editor que existeixen `stripe_events`, `padelds_coins` i
   `padelds_coin_tx` amb RLS activat i sense polítiques, i que
   `pedidos_bromas` té les columnes `stripe_session_id`,
   `stripe_payment_intent`, `paid_at`.
2. **Edge Function** — Supabase → Edge Functions → crear
   `stripe-webhook` → enganxar sencer `stripe-webhook/index.ts` →
   Deploy. **«Verify JWT» DESACTIVAT** (Stripe no envia JWT de
   Supabase; l'autenticitat és la signatura). URL resultant:
   `https://nyxrcbmakzrvisfgdttw.supabase.co/functions/v1/stripe-webhook`
3. **Clau de lectura de Stripe** — Stripe dashboard → Developers →
   API keys → crear clau restringida amb només lectura de Checkout
   Sessions (o, si es prefereix simplicitat, la clau secreta
   estàndard; la restringida és més segura). Copiar-la directament
   al pas 5, sense passar pel xat.
4. **Endpoint webhook a Stripe** — Stripe dashboard → Developers →
   Webhooks → Add endpoint → URL del pas 2 → esdeveniments:
   `checkout.session.completed`,
   `checkout.session.async_payment_succeeded`,
   `checkout.session.async_payment_failed`,
   `checkout.session.expired`, `payment_intent.payment_failed`,
   `charge.refunded`, `charge.dispute.created`.
   En crear-lo, Stripe mostra el **signing secret** (`whsec_…`) de
   l'endpoint: copiar-lo directament al pas 5, sense passar pel xat.
5. **Secrets a Supabase** — Edge Functions → Secrets → afegir
   `STRIPE_WEBHOOK_SECRET` (pas 4) i `STRIPE_SECRET_KEY` (pas 3).
   `SUPABASE_URL` i `SUPABASE_SERVICE_ROLE_KEY` ja els injecta
   Supabase. Sense aquests secrets la funció falla tancada (500) i
   no acredita res. Si els secrets s'afegeixen després del deploy,
   tornar a desplegar la funció perquè els reculli.
6. **Prova real petita abans de compartir cap enllaç** — Albert
   compra el pack de 0,99 € amb el seu nick (preomplert o teclejat).
   Verificar: webhook 200 al dashboard de Stripe, fila a
   `stripe_events` (`credited`), saldo a `padelds_coins` i fila a
   `padelds_coin_tx`. Després reemborsar des del dashboard de Stripe
   i verificar que el saldo torna a baixar (`refunded`). La comissió
   de Stripe del reemborsament pot no tornar sencera: és el cost de
   la prova. Alternativa sense diners reals: duplicar productes,
   endpoint i funció en mode test de Stripe — més feina i més peces
   que poden divergir; decisió del coordinador amb Albert.
7. **Botiga** — crear una comanda de prova, pagar-la pel Payment Link
   amb `?client_reference_id=PD-…` i verificar `estado='pagado'`,
   `metodo_pago='stripe'`. Esborrar la comanda de prova.
8. **Documentar a GitHub** (regla d'Albert 2026-12-26): README/
   CHANGELOG/pendents de PadelDS amb la versió desplegada, problemes
   trobats i què queda sense verificar. Una sola pujada verificada.

**Fins que no es facin els passos 1–6, els Payment Links de monedes
no s'han de compartir**: qui pagués no rebria monedes automàticament
i caldria acreditar a mà des del dashboard de Stripe.

## 5. Proves locals fetes (2026-12-27)

`node test/test-webhook.mjs` → **ALL TESTS PASSED · 64 assertions**,
sense xarxa i sense cobrar ningú (secret de test local, magatzem en
memòria que replica el SQL):

- Signatura: vàlida acceptada; secret equivocat, cos manipulat,
  timestamp vell (>300 s) i futur, i sense capçalera, rebutjats;
  rotació de secret (dos `v1`) acceptada.
- Monedes: acredita 3.000 pel camp «Nick de PadelDS»; duplicat per
  `event.id` i per `payment_intent` no acredita dues vegades;
  `client_reference_id` preomplert mana sobre el camp teclejat;
  metadata només al producte (API simulada) acredita; sense metadata
  enlloc = 500 i res acreditat.
- Rebuigs: signatura invàlida 400, timestamp vell 400, pack
  desconegut 500, sense nick 500, sense secret configurat 500
  (falla tancada) — cap acredita.
- Sense càrrec: `payment_failed` / `expired` /
  `async_payment_failed` registren sense acreditar; `completed`
  unpaid no acredita i `async_payment_succeeded` acredita un cop.
- Botiga: marca `pagado`/`stripe`; duplicat no repeteix; segon
  pagament = 500 `double_payment`; comanda inexistent = 500 i el
  reintent un cop creada la comanda la marca pagada; import que no
  quadra = 500 i no marca.
- Reemborsaments: parcial proporcional exacte
  (`floor(3000×250/499)=1503`), duplicat no retira dues vegades,
  total amb monedes ja gastades retira el que hi ha amb `shortfall`
  registrat i saldo a 0; sense compra coneguda = 500; comanda
  reemborsada → `reembolsado`.
- Altra app DS al mateix compte ignorada; esdeveniment desconegut
  ignorat amb 200; disputa registrada sense retirar.

**No provat** (no es pot en local): el SQL contra Postgres real (no
hi ha Postgres ni Deno en aquesta màquina; el SQL s'ha revisat a mà
i la seva semàntica és la que replica el magatzem de proves), la
lectura real de line items a l'API de Stripe, i el desplegament a
Supabase. Tot això ho cobreix la prova del pas 6.

## 6. Pendents exactes (fora d'aquest backend)

1. Desplegament §4 (passkey d'Albert) + prova de 0,99 € i
   reemborsament. Fins llavors, enllaços de monedes sense compartir.
2. Client PadelDS: botó «Pagar» que obre el Payment Link amb
   `?client_reference_id=<nick>`; mostrar saldo llegit de
   `padelds_coins_balance[_by_key]`; reconciliar amb les monedes
   locals del prototip de sobres (una sola economia, decisió
   pendent d'Albert).
3. Despesa de monedes al servidor (RPC atòmica de spend/earn) abans
   que les monedes comprades es puguin gastar de debò.
4. Botiga: que el flux de comanda ofereixi el Payment Link amb
   `?client_reference_id=<referència>` (avui `admin-api` només
   envia instruccions Bizum per email); avís per email a Albert quan
   una comanda passi a `pagado` per Stripe (el webhook no envia
   correu; avui ho veuria a la taula).
5. Productes de botiga amb metadata `app=PadelDS,type=shop,sku=<paquete>`
   (en creació pel coordinador) i verificació visual que PayPal surt
   als Payment Links sense pagar.
6. Legal/fiscal abans de vendre de debò: sobres aleatoris de
   pagament i menors, termes, reemborsaments, IVA/facturació
   (secció 4.3 del document de continuació). No donar per fet que
   és legal sense comprovar-ho.
7. Documentació a GitHub en desplegar (regla 2026-12-26).
