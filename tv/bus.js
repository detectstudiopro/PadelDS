// Transport PadelDS TV (0 €).
//
// 2026-12-25: a la tele real d'Albert (sala M6UD) el QR s'escanejava
// però la tele es quedava «Esperant jugador 1…». El transport era
// només Trystero (Nostr + WebRTC): si la tele vella no arriba als
// relays o el WebRTC no s'estableix, no arriba res i no hi ha error
// visible. Ara el camí principal és Supabase Realtime broadcast
// (WebSocket pla, el mateix projecte gratuït del rànquing, clau
// publicable) i Trystero va en paral·lel com a reforç. S'envia pels
// dos i es deduplica per id, així tele i mòbil es troben encara que
// un dels dos camins falli a un dels aparells.
// ?local=1 = BroadcastChannel per emulació al mateix navegador.
const SUPABASE_WS =
  'wss://nyxrcbmakzrvisfgdttw.supabase.co/realtime/v1/websocket' +
  '?apikey=sb_publishable_eLjXAV_ps06Z7BoDJY71ew_37hrc451&vsn=1.0.0';

export async function createBus(room, role) {
  const params = new URLSearchParams(location.search);
  const handlers = [];
  const emit = (msg) => handlers.forEach(h => { try { h(msg); } catch (e) {} });
  const seen = new Set();
  const recv = (msg) => {
    if (!msg || msg.from === role) return;
    if (msg._id) {
      if (seen.has(msg._id)) return;
      seen.add(msg._id);
      if (seen.size > 4000) seen.clear();
    }
    emit(msg);
  };
  let seq = 0;
  const session = Math.random().toString(36).slice(2, 9); // reload = new session: TV dedupe must not drop a rejoined phone
  const senders = [];
  const send = (msg) => {
    const full = { ...msg, from: role, _id: role + ':' + session + ':' + (++seq) };
    senders.forEach(fn => { try { fn(full); } catch (e) {} });
  };

  if (params.get('local') === '1') {
    const bc = new BroadcastChannel('padelds-tv-' + room);
    bc.onmessage = (ev) => recv(ev.data);
    senders.push((msg) => bc.postMessage(msg));
    return { transport: 'local', send, onMessage: (h) => handlers.push(h) };
  }

  // --- Camí 1: Supabase Realtime broadcast (principal) ---
  const topic = 'realtime:padelds-tv-' + room;
  let ws = null, joined = false, queue = [], retryMs = 1000, ref = 0, lastRx = Date.now();
  const wsSend = (obj) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj)); };
  const connectSupabase = () => {
    try { ws = new WebSocket(SUPABASE_WS); } catch (e) { return; }
    ws.onopen = () => {
      retryMs = 1000;
      wsSend({ topic, event: 'phx_join', ref: String(++ref),
        payload: { config: { broadcast: { self: false, ack: false },
          presence: { key: '' }, private: false } } });
    };
    ws.onmessage = (ev) => {
      lastRx = Date.now();
      let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.event === 'phx_reply' && m.payload && m.payload.status === 'ok') {
        joined = true;
        queue.forEach(q => wsSend(q)); queue = [];
      } else if (m.event === 'broadcast' && m.payload) {
        recv(m.payload.payload);
      }
    };
    const down = () => {
      joined = false;
      setTimeout(connectSupabase, retryMs);
      retryMs = Math.min(retryMs * 2, 15000);
    };
    ws.onclose = down;
    ws.onerror = () => { try { ws.close(); } catch (e) {} };
  };
  connectSupabase();
  setInterval(() => wsSend({ topic: 'phoenix', event: 'heartbeat',
    payload: {}, ref: String(++ref) }), 25000);
  // Stale-socket watchdog: a half-dead WS (phone slept, NAT dropped)
  // never fires onclose. If nothing arrived for 35 s, force reconnect.
  setInterval(() => {
    if (ws && ws.readyState === 1 && Date.now() - lastRx > 35000) {
      try { ws.close(); } catch (e) {}
    }
  }, 5000);
  senders.push((msg) => {
    const frame = { topic, event: 'broadcast', ref: String(++ref),
      payload: { type: 'broadcast', event: 'msg', payload: msg } };
    if (joined) wsSend(frame);
    else if (queue.length < 20) queue.push(frame);
  });

  // --- Camí 2: Trystero P2P (reforç, sense bloquejar) ---
  (async () => {
    try {
      let lib;
      try { lib = await import('../vendor/trystero-nostr-0.27.0.js'); }
      catch (e) { lib = await import('../vendor/trystero-mqtt-0.27.0.js'); }
      const r = lib.joinRoom({ appId: 'padelds-tv-detectstudio-v1' }, 'tv-' + room);
      const action = r.makeAction('msg');
      action.onMessage((data) => recv(data));
      senders.push((msg) => {
        const p = action.send(msg);
        if (p && p.catch) p.catch(() => {});
      });
    } catch (e) { /* Supabase ja cobreix */ }
  })();

  return { transport: 'supabase+trystero', send,
    onMessage: (h) => handlers.push(h) };
}
export function roomCode() {
  const p = new URLSearchParams(location.search);
  const given = (p.get('sala') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  if (given) return given;
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}
