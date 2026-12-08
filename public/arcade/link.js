import { read, store, token } from './ui.js';

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const protocol = 'duo-arcade-2';
const prefix = 'duoa2';
const hostId = (code) => `${prefix}-room-${code}`;
const guestId = (id) => `${prefix}-player-${id}`;
export const cleanCode = (value) => String(value ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
export const validCode = (value) => value.length === 6 && Array.from(value).every((letter) => alphabet.includes(letter));
const makeCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => alphabet[n % 32]).join('');

let peerLibrary;
function loadPeer() {
  if (window.Peer) return Promise.resolve(window.Peer);
  if (!peerLibrary) peerLibrary = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = new URL('./vendor/peerjs.min.js', import.meta.url).href;
    script.onload = () => window.Peer ? resolve(window.Peer) : reject(new Error('PeerJS unavailable'));
    script.onerror = () => { script.remove(); reject(new Error('PeerJS unavailable')); };
    document.head.append(script);
  }).catch((error) => { peerLibrary = null; throw error; });
  return peerLibrary;
}

export function createLink(callbacks = {}, peerOptions = {}) {
  let session = null, peer = null, channel = null, trusted = false;
  let status = 'idle', detail = '', openedBefore = false, remoteVisible = true;
  let lastSeen = 0, issued = 0, rtt = null, offset = 0, best = Infinity, sampleAt = 0;
  let attempt = 0, retryAt = 0, signalAt = 0, dialUntil = 0, peerUntil = 0, startAt = 0, generation = 0;
  let lastPing = 0, negotiating = false, collisionRetries = 0, visibility = !document.hidden;

  function update(next, note = '') {
    if (status === next && detail === note) return;
    status = next; detail = note;
    callbacks.change?.();
  }
  function save() { store('session', session, true); }
  function clearChannel() {
    const previous = channel;
    channel = null; trusted = false; dialUntil = 0;
    try { previous?.close(); } catch { /* The browser may have closed it already. */ }
  }
  function closePeer() {
    const old = peer;
    peer = null; peerUntil = 0;
    try { old?.destroy(); } catch { /* Signaling is already closed. */ }
  }
  function sendRaw(packet, conn = channel) {
    if (!conn?.open) return false;
    try { return conn.send(packet) !== false; } catch { return false; }
  }
  const send = (packet) => trusted && sendRaw(packet);
  function stop(tell = true) {
    if (tell) send({ t: 'leave' });
    generation++; negotiating = false; clearChannel(); closePeer();
    session = null; openedBefore = false; attempt = 0; collisionRetries = 0;
    save(); update('idle');
  }
  function scheduleDial() { retryAt = performance.now() + Math.min(3600, 460 * 1.65 ** (attempt++)); }
  function loseChannel(conn = channel) {
    if (channel !== conn) return;
    clearChannel();
    if (!session) return;
    if (session.role === 1) scheduleDial();
    if (openedBefore || session.partner) update('reconnecting');
    else if (session.role === 0) update('waiting');
  }
  function goodConnection(conn) {
    if (channel !== conn || trusted) return;
    trusted = true; dialUntil = 0; retryAt = 0; attempt = 0; lastSeen = performance.now();
    openedBefore = true; remoteVisible = true; rtt = null; offset = 0; best = Infinity; sampleAt = 0;
    if (session.role === 0) { session.partner = conn.peer; save(); sendRaw({ t: 'welcome' }); }
    else { session.partner = conn.peer; save(); }
    send({ t: 'presence', visible: visibility });
    ping(); update('connected'); callbacks.ready?.();
  }
  function attach(conn) {
    clearChannel();
    channel = conn; dialUntil = performance.now() + 9500;
    conn.on('open', () => { if (channel === conn && session?.role === 0) goodConnection(conn); });
    conn.on('data', (packet) => {
      if (channel !== conn || !packet || typeof packet.t !== 'string') return;
      if (!trusted) {
        if (session?.role === 1 && packet.t === 'welcome') goodConnection(conn);
        else if (session?.role === 1 && packet.t === 'reject') {
          clearChannel(); update('error', 'That room already has two players.');
        }
        return;
      }
      lastSeen = performance.now();
      if (packet.t === 'ping') {
        if (Number.isFinite(packet.echo)) send({ t: 'pong', echo: packet.echo, at: lastSeen });
      } else if (packet.t === 'pong') {
        if (packet.echo !== issued || !Number.isFinite(packet.at)) return;
        const sample = lastSeen - issued;
        if (sample < 0 || sample > 8000) return;
        rtt = rtt == null ? sample : .64 * rtt + .36 * sample;
        if (sample <= best + 25 || lastSeen - sampleAt > 8500) {
          best = sample; sampleAt = lastSeen; offset = packet.at - (issued + sample / 2);
        }
      } else if (packet.t === 'presence') {
        if (typeof packet.visible === 'boolean' && remoteVisible !== packet.visible) { remoteVisible = packet.visible; callbacks.change?.(); }
      } else if (packet.t === 'leave') {
        callbacks.depart?.();
        if (session?.role === 0) {
          clearChannel(); session.partner = null; openedBefore = false; save(); update('waiting');
        } else stop(false);
      } else callbacks.packet?.(packet);
    });
    conn.on('close', () => loseChannel(conn));
    conn.on('error', () => loseChannel(conn));
    conn.on('iceStateChanged', (state) => {
      if (state === 'failed' || state === 'closed') loseChannel(conn);
    });
  }
  function dial() {
    if (session?.role !== 1 || !peer?.open || channel || !visibility || status === 'error') return;
    try {
      attach(peer.connect(hostId(session.code), { label: protocol, metadata: { v: 2 }, serialization: 'binary', reliable: true }));
    } catch { scheduleDial(); }
  }
  async function signal() {
    if (!session || negotiating || peer || status === 'error') return;
    const current = generation;
    negotiating = true;
    try {
      const Peer = await loadPeer();
      if (!session || current !== generation) return;
      const id = session.role === 0 ? hostId(session.code) : guestId(session.token);
      const live = new Peer(id, { secure: true, pingInterval: 4500, ...peerOptions });
      peer = live; peerUntil = performance.now() + 11000;
      live.on('open', () => {
        if (peer !== live || !session) return;
        peerUntil = 0;
        if (trusted) return;
        if (session.role === 0) update(session.partner ? 'reconnecting' : 'waiting');
        else { retryAt = 0; dial(); }
      });
      live.on('connection', (conn) => {
        if (peer !== live || session?.role !== 0 || conn.label !== protocol || conn.metadata?.v !== 2 || !/^duoa2-player-[0-9a-f]{20}$/.test(conn.peer)) { conn.close(); return; }
        if ((session.partner && session.partner !== conn.peer) || (channel && channel.peer !== conn.peer)) {
          conn.on('open', () => { sendRaw({ t: 'reject' }, conn); setTimeout(() => conn.close(), 350); });
          setTimeout(() => conn.close(), 9000);
          return;
        }
        attach(conn);
      });
      live.on('disconnected', () => {
        if (peer === live) signalAt = performance.now() + 600;
      });
      live.on('error', (error) => {
        if (peer !== live || !session) return;
        if (error.type === 'peer-unavailable' && session.role === 1 && !trusted) { loseChannel(); return; }
        if (error.type === 'webrtc') return;
        if (error.type === 'browser-incompatible') { closePeer(); update('error', 'This browser does not support direct play. Try a current mobile browser.'); return; }
        if (error.type === 'unavailable-id' && session.role === 0 && !openedBefore && !session.partner && status === 'opening' && collisionRetries++ < 2) {
          session.code = makeCode(); save();
        }
        if (!trusted) closePeer();
        signalAt = performance.now() + 1400;
      });
    } catch {
      if (current === generation) update('error', 'Could not start PeerJS. Refresh or try again.');
    } finally { if (current === generation) negotiating = false; }
  }

  function ping() {
    issued = performance.now(); lastPing = issued;
    send({ t: 'ping', echo: issued });
  }
  function wake() {
    visibility = !document.hidden;
    if (!session) return;
    send({ t: 'presence', visible: visibility });
    callbacks.change?.();
    if (!visibility) return;
    const now = performance.now();
    if (trusted && now - lastSeen > 7200) loseChannel();
    if (trusted) ping();
    else if (status !== 'error') { retryAt = 0; signalAt = 0; check(); }
  }
  function check() {
    if (!session || status === 'error' || !visibility || !navigator.onLine) return;
    const now = performance.now();
    if (trusted) {
      if (now - lastSeen > 7400) loseChannel();
      else if (now - lastPing > 1280) ping();
    } else if (channel && dialUntil && now > dialUntil) loseChannel();
    if (peer && !trusted && peerUntil && now > peerUntil) { closePeer(); signalAt = now + 1200; }
    if (now >= signalAt) {
      if (!peer) signal();
      else if (peer.disconnected && !peer.destroyed) {
        signalAt = now + 2500; peerUntil = now + 9500;
        try { peer.reconnect(); } catch { if (!trusted) closePeer(); }
      } else if (peer.destroyed) { closePeer(); signal(); }
    }
    if (!trusted && !channel && now >= retryAt) dial();
    if (!openedBefore && !session.partner && !trusted && now - startAt > 15500 && ['joining', 'opening'].includes(status)) {
      clearChannel(); closePeer();
      update('error', session.role === 1 ? 'Room not found. Check the code and ask your friend to keep the lobby open.' : 'Signaling is not responding. Check your internet and try again.');
    }
  }
  setInterval(check, 380);
  document.addEventListener('visibilitychange', wake);
  window.addEventListener('pageshow', wake);
  window.addEventListener('online', wake);
  window.addEventListener('offline', () => { if (channel) loseChannel(); callbacks.change?.(); });
  window.addEventListener('pagehide', () => { send({ t: 'presence', visible: false }); });

  function begin(data) {
    session = data; openedBefore = Boolean(data.partner); startAt = performance.now();
    retryAt = 0; signalAt = 0; attempt = 0;
    save(); update(data.partner ? 'reconnecting' : data.role === 0 ? 'opening' : 'joining'); signal();
  }
  return {
    send, stop,
    start(role, code) {
      stop();
      begin({ role, code: role === 0 ? makeCode() : code, token: token(), partner: null });
    },
    restore() {
      const saved = read('session', null, true);
      if (!saved || ![0, 1].includes(saved.role) || typeof saved.code !== 'string' || !validCode(saved.code) || !/^[0-9a-f]{20}$/.test(saved.token)) return false;
      begin(saved); return true;
    },
    retry() { if (session && status === 'error') { clearChannel(); closePeer(); begin(session); } },
    get room() { return session; }, get role() { return session?.role ?? 0; },
    get status() { return status; }, get detail() { return detail; }, get connected() { return trusted; },
    get latency() { return rtt ?? 0; },
    get buffered() { return (channel?.dataChannel?.bufferedAmount ?? 0) + (channel?.bufferSize ?? 0) * 1000; },
    toLocal(remote) { return best === Infinity ? performance.now() : remote - offset; },
    pauseReason(realtime) {
      if (!trusted) return 'Reconnecting both players';
      if (!visibility || !remoteVisible) return 'Waiting for both players to return';
      if (realtime && ((rtt ?? 0) > 610 || performance.now() - lastSeen > 3100)) return 'Waiting for a steadier connection';
      if (performance.now() - lastSeen > 5200) return 'Checking the connection';
      return '';
    },
  };
}