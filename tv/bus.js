// Transport PadelDS TV: Trystero P2P (0 €, ja usat a PadelDS) o
// BroadcastChannel per emulació local al mateix navegador (?local=1).
export async function createBus(room, role) {
  const params = new URLSearchParams(location.search);
  const handlers = [];
  const emit = (msg) => handlers.forEach(h => { try { h(msg); } catch (e) {} });
  let sendRaw = () => {};
  let transport = 'local';
  if (params.get('local') === '1') {
    const bc = new BroadcastChannel('padelds-tv-' + room);
    bc.onmessage = (ev) => { if (ev.data && ev.data.from !== role) emit(ev.data); };
    sendRaw = (msg) => bc.postMessage({ ...msg, from: role });
  } else {
    transport = 'trystero';
    let lib;
    try { lib = await import('../vendor/trystero-nostr-0.27.0.js'); }
    catch (e) { lib = await import('../vendor/trystero-mqtt-0.27.0.js'); }
    const r = lib.joinRoom({ appId: 'padelds-tv-detectstudio-v1' }, 'tv-' + room);
    const action = r.makeAction('msg');
    action.onMessage((data) => { if (data && data.from !== role) emit(data); });
    sendRaw = (msg) => { const p = action.send({ ...msg, from: role }); if (p && p.catch) p.catch(() => {}); };
  }
  return {
    transport,
    send: sendRaw,
    onMessage: (h) => handlers.push(h),
  };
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
