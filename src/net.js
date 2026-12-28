// Co-op: peer-to-peer (WebRTC via PeerJS). One player hosts and shares a short code, friends join with it.
// The host relays messages between guests. A guest that loses the host keeps trying to come back by itself.
import * as THREE from 'three';
import { makePlayerModel, dressPlayer, animatePlayer, applyLook } from './actors.js';
import { EQUIP } from './config.js';

const PREFIX = 'frostholm-v1-', CODE_CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', MAX_GUESTS = 3, SEND_HZ = 15;
const VER = 26;               // bump when messages change: both players must run the same version
const SILENCE = 12000;       // no data for this long = the connection is gone
const HOST_SILENCE = 8000; // a guest gives up on a silent link sooner: the world stands still meanwhile
const LOADING = 90000;       // a friend who has just joined is still generating the world
const RETRY_FOR = 120000;    // how long a guest tries to come back
const VOLATILE = new Set(['s', 'en', 'coopworld', 'boat', 'pets']); // only the newest one matters: skipped when the channel is clogged
// STUN lets two home networks find a direct way to each other. Where that is impossible (mobile internet, strict routers)
// only a TURN relay helps: the ones built into PeerJS no longer exist, so add a working one here: { urls, username, credential }
const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
let PeerCls = null;
async function loadPeer() {
  if (!PeerCls) await new Promise((ok, no) => { // kept next to the game, loaded only when friends play
    const t = document.createElement('script'); t.src = new URL('../vendor/peerjs.min.js', import.meta.url); t.onload = ok; t.onerror = () => { t.remove(); no(new Error('PeerJS')); }; document.head.append(t);
  });
  PeerCls ||= window.peerjs.Peer;
  return PeerCls;
}
const LOG = (globalThis.__netlog = []); const log = (...a) => { LOG.push(a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' ').slice(0, 300)); if (LOG.length > 80) LOG.shift(); };
const COLORS = ['#7fd8ff', '#ffb35a', '#9dff8a', '#ff8ad8'];
const wait = ms => new Promise(r => setTimeout(r, ms));
// stable id of this browser tab, so the host recognises a friend who reconnects
const CID = (() => { try { return sessionStorage.fh_cid ||= Math.random().toString(36).slice(2, 12); } catch { return Math.random().toString(36).slice(2, 12); } })();

export const net = {
  role: null, code: null, name: 'Вікінг', myId: null, peer: null, hostId: null,
  conns: new Map(), // host: guestId -> conn; guest: hostId -> conn
  remotes: new Map(), // id -> { name, model, pos, target, facing, ... }
  onChat: null, onEvent: null, scene: null,
  ready: false, queue: [], lost: false, ping: null, // ready: the game is built and can take world messages
  get active() { return !!this.role; },
  get count() { return this.remotes.size + 1; },
  get shared() { return this.role === 'guest' || this.role === 'host' && this.remotes.size > 0; }, // somebody else is in the world: it can't be paused
};

// Smooth motion: positions are shown ~0.1 s in the past, between two known samples, so uneven packets don't cause jerks.
export class Track {
  constructor(delay = 110) { this.delay = delay; this.b = []; this.off = null; }
  push(ts, x, y, z, ry) {
    const now = performance.now(), off = now - (ts ??= now), last = this.b[this.b.length - 1];
    if (last && (ts < last.ts - 5000 || ts - last.ts > 3000)) { this.b.length = 0; this.off = null; }
    else if (last && ts <= last.ts) return;
    this.off = this.off == null || off < this.off ? off : this.off + (off - this.off) * .03;
    this.b.push({ ts, x, y, z, ry }); if (this.b.length > 14) this.b.shift();
  }
  sample(pos, obj) { // -> writes the position; obj.rotation.y gets the heading
    const b = this.b, n = b.length; if (!n) return;
    const t = performance.now() - this.off - this.delay;
    let i = n - 1; while (i > 0 && b[i - 1].ts > t) i--;
    const q = b[i], p = b[i - 1];
    if (!p || t <= p.ts && i === 1) { const s = p || q; pos.set(s.x, s.y, s.z); obj.rotation.y = s.ry; return; }
    if (Math.hypot(q.x - p.x, q.z - p.z) > 12) { pos.set(q.x, q.y, q.z); obj.rotation.y = q.ry; return; } // teleport
    const span = q.ts - p.ts, k = Math.min((t - p.ts) / span, 1 + Math.min(1, 120 / span)), kr = Math.min(1, k);
    pos.set(p.x + (q.x - p.x) * k, p.y + (q.y - p.y) * kr, p.z + (q.z - p.z) * k);
    const d = Math.atan2(Math.sin(q.ry - p.ry), Math.cos(q.ry - p.ry)); obj.rotation.y = p.ry + d * kr;
  }
}

function newPeer(Peer, id) {
  return new Promise((res, rej) => {
    // Always use TLS to PeerJS Cloud. On localhost the page itself is HTTP,
    // and PeerJS otherwise picks an insecure ws:// signaling socket which the
    // public cloud endpoint may reject.
    const options = { host: '0.peerjs.com', port: 443, path: '/', secure: true, debug: 1, config: { iceServers: ICE } };
    const p = id ? new Peer(id, options) : new Peer(options);
    let opened = false;
    const t = setTimeout(() => { p.destroy(); rej(new Error('PeerJS сервер не відповідає через WSS. Перевір інтернет або блокування порту 443.')); }, 12000);
    p.on('open', () => { opened = true; clearTimeout(t); res(p); });
    // The signaling server is only needed to meet new friends. Losing it later must NOT destroy the peer:
    // that would also cut the players who are already connected directly.
    p.on('error', e => { log('peer error', String(e?.type || e)); if (opened) return; clearTimeout(t); p.destroy(); rej(e); });
  });
}

// ---------- host ----------
// opts.code: try to get the same code again (so friends can come back after a reload); opts.keep: insist on it for a while
export async function host(name, getHello, opts = {}) {
  if (net.role) return net.code;
  const Peer = await loadPeer();
  let peer = null, code = null;
  const tries = opts.code ? (opts.keep ? 14 : 1) : 0;
  for (let k = 0; k < tries + 5 && !peer; k++) {
    code = k < tries ? opts.code : Array.from({ length: 4 }, () => CODE_CH[Math.floor(Math.random() * CODE_CH.length)]).join('');
    try { peer = await newPeer(Peer, PREFIX + code); }
    catch (e) { if (e.type !== 'unavailable-id' && !(k < tries - 1)) throw e; if (k < tries - 1) await wait(5000); } // the server frees an old code within a minute
  }
  if (!peer) throw new Error('Не вдалося отримати код, спробуй ще раз');
  Object.assign(net, { role: 'host', code, name, peer, myId: peer.id, ready: true, lost: false });
  const greet = (conn, d) => {
    if (net.role !== 'host' || net.conns.get(conn.peer) === conn) return;
    if (d.v !== VER) { conn.send({ t: 'old' }); net.onChat?.(null, `${clean(d.name)} має іншу версію гри: обом треба оновити сторінку`); setTimeout(() => conn.close(), 500); return; }
    let back = false;
    for (const r of [...net.remotes.values()]) if (d.cid && r.cid === d.cid) { back = true; dropPeer(r.id, null); } // the same friend reconnects: replace the dead link
    if (net.conns.size >= MAX_GUESTS) { conn.send({ t: 'full' }); setTimeout(() => conn.close(), 500); return; }
    // progress is stored by name, so two friends must not share one
    const base = clean(d.name), taken = n => n === net.name || [...net.remotes.values()].some(r => r.name === n);
    let nm = base; for (let k = 2; taken(nm); k++) nm = `${base.slice(0, 17)} ${k}`;
    try {
      conn.send({ ...getHello(nm), t: 'hello', v: VER, hostName: net.name, you: conn.peer, yourName: nm });
    } catch (e) { log('hello failed', e?.message || String(e)); conn.close(); return; }
    net.conns.set(conn.peer, conn);
    const r = remote(conn.peer); r.name = nm; r.cid = d.cid;
    net.onEvent?.('join', nm, back); send({ t: 'sys', text: `${nm} ${back ? 'повернувся' : 'приєднався'}` }, conn.peer);
  };
  peer.on('connection', conn => {
    log('connection', conn.peer);
    conn.on('data', d => {
      if (d?.t === 'join') { if (conn.open) greet(conn, d); else conn.on('open', () => greet(conn, d)); return; }
      if (net.conns.get(conn.peer) === conn) onData(conn.peer, d);
    });
    conn.on('close', () => { if (net.conns.get(conn.peer) === conn) dropPeer(conn.peer, 'втратив зв’язок'); });
    conn.on('error', e => log('conn error', String(e?.type || e)));
  });
  // keep the code alive for new friends even if the signaling server drops us (sleep, Wi-Fi change…)
  const keep = setInterval(() => {
    if (net.peer !== peer || peer.destroyed) return clearInterval(keep);
    if (peer.disconnected) try { peer.reconnect(); } catch (e) { log('reconnect', String(e)); }
  }, 4000);
  return code;
}

// ---------- guest ----------
const stop = text => Object.assign(new Error(text), { stop: true }); // waiting for the host won't help
const why = (kind, text) => Object.assign(new Error(text), { kind }); // 'absent': no such room now, 'link': the room is there but no way to it, otherwise our own internet
export async function join(code, name) {
  code = String(code || '').trim().toUpperCase();
  if (!/^[A-HJ-NP-Z2-9]{4}$/.test(code)) throw stop('Код має містити 4 символи (без I, O, 0 та 1).');
  return connect(code, name);
}
async function connect(code, name) {
  const Peer = await loadPeer(), peer = await newPeer(Peer);
  return new Promise((res, rej) => {
    const conn = peer.connect(PREFIX + code, { reliable: true });
    let settled = false;
    const fail = err => {
      if (settled) return; settled = true; clearTimeout(t);
      log('join failed', err?.type || err?.message || String(err));
      peer.destroy(); rej(err);
    };
    const t = setTimeout(() => fail(why('link', 'Друг не відповідає. З’єднання з ним не встановилося: перевірте, що обидва відкрили гру з однакової публічної HTTPS адреси, а хост залишив вікно гри відкритим.')), 15000);
    peer.on('error', e => fail(e.type === 'peer-unavailable' ? why('absent', `Світу з кодом ${code} не знайдено. Перевір код і чи хост уже створив кімнату.`) : new Error(`Мережева помилка (${e.type || 'PeerJS'}). Перевірте інтернет і спробуйте ще раз.`)));
    conn.on('error', e => { log('conn error', String(e?.type || e)); fail(why('link', `Не вдалося з’єднатися з хостом (${e.type || 'канал даних'}). Спробуйте іншу мережу або перезапустіть кімнату.`)); });
    conn.on('open', () => conn.send({ t: 'join', name, v: VER, cid: CID }));
    conn.on('data', d => {
      if (d?.t === 'full') return fail(stop('У цьому світі вже максимум гравців (4).'));
      if (d?.t === 'old' || d?.t === 'hello' && d.v !== VER) return fail(stop('У вас різні версії гри. Обидва оновіть сторінку (Cmd+Shift+R або Ctrl+F5) і спробуйте ще раз.'));
      if (d?.t === 'hello') {
        if (settled) return; settled = true; clearTimeout(t);
        net.conns.clear(); net.conns.set(conn.peer, conn);
        Object.assign(net, { role: 'guest', code, name: d.yourName || name, peer, myId: peer.id, hostId: conn.peer, ready: false, queue: [], lastHost: performance.now(), lastWorld: performance.now() });
        res(d); return;
      }
      if (net.conns.get(conn.peer) === conn) onData(conn.peer, d);
    });
    conn.on('close', () => { if (!settled) fail(new Error('Хост закрив з’єднання до завершення входу. Перевірте, що він у грі й кімната ще відкрита.')); else if (net.conns.get(conn.peer) === conn) lostHost(); });
  });
}
// the game is built (or re-synced): deliver what arrived in the meantime
export function setReady() { net.ready = true; const q = net.queue; net.queue = []; for (const d of q) try { net.onWorld?.(d, net.hostId); } catch (e) { console.error('queued', d.t, e); } }
let retryId = 0;
async function lostHost() {
  if (net.role !== 'guest' || net.lost) return;
  log('host lost'); net.lost = true; net.ready = false; net.ping = null;
  clearRemotes(); net.conns.clear(); net.peer?.destroy();
  net.onEvent?.('lost');
  const id = ++retryId, until = performance.now() + RETRY_FOR;
  while (performance.now() < until) {
    await wait(1500); if (id !== retryId) return;
    try {
      const hello = await connect(net.code, net.name);
      if (id !== retryId) { net.role = null; net.conns.clear(); net.peer?.destroy(); return; }
      net.lost = false; net.onEvent?.('back', hello); return;
    } catch (e) { log('retry', e?.message || String(e)); }
    if (id !== retryId) return;
  }
  goSolo();
}
// stop being a guest and play on alone in the local copy
export function goSolo() { if (net.role !== 'guest') return; retryId++; net.lost = false; dropAll(); net.onEvent?.('hostLeft'); }

// ---------- messages ----------
const clogged = c => (c.bufferSize || 0) > 0 || (c.dataChannel?.bufferedAmount || 0) > 65536;
function post(c, msg) { if (!c.open || VOLATILE.has(msg.t) && !msg.end && clogged(c)) return; try { c.send(msg); } catch (e) { log('send failed', String(e)); } }
function send(msg, except) { for (const [id, c] of net.conns) if (id !== except) post(c, msg); }
function onData(from, d) {
  if (!d || typeof d !== 'object') return;
  if (net.role === 'guest') net.lastHost = performance.now();
  if (d.t === 'pi') { post(net.conns.get(from), { t: 'po', ts: d.ts }); return; }
  if (d.t === 'po') { net.ping = Math.round(performance.now() - d.ts); return; }
  if (net.role === 'host') { // relay guests' messages to the other guests
    const known = net.remotes.get(from); if (known) known.last = performance.now();
    if (d.t === 's' || d.t === 'c') { d.id = from; if (known) d.n = known.name; send(d, from); }
    if (d.t === 'bye') { dropPeer(from, 'вийшов'); return; }
    if (d.w) { send(d, from); net.onWorld?.(d, from); return; }
    if (d.rq) { net.onWorld?.(d, from); return; } // guest -> host request (hit, summon, stun…)
    if (d.t === 'prog') { if (known) net.onProgress?.(known.name, d.data); return; }
  }
  if (d.t === 's') {
    const id = d.id || from, r = remote(id);
    r.name = clean(d.n); r.target.set(d.x, d.y, d.z); r.track.push(d.ts, d.x, d.y, d.z, d.f); r.vel.set(d.vx, 0, d.vz); r.onGround = !!d.g; r.space = d.sp; r.last = performance.now();
    r.hp = Math.max(0, Math.min(1, +d.hp || 0));
    if (r.seen && d.dd && !r.dead) net.onChat?.(null, `${r.name} загинув`);
    r.dead = !!d.dd;
    if (d.sw > r.p.swingT + .05) { r.p.swingT = d.sw; r.p.swingDur = d.sd || .45; r.p.combo = d.cb || 0; r.p.style = d.st || 0; }
    r.p.blocking = !!d.bl; if (d.rl > r.p.rollT + .05) r.p.rollT = d.rl;
    if (d.lk) { const lk = JSON.stringify(d.lk); if (lk !== r.lookKey) { r.lookKey = lk; applyLook(r.model, d.lk); r.eqKey = ''; } }
    if (d.eq) r.eq = d.eq; const eqKey = JSON.stringify(r.eq || {}); if (eqKey !== r.eqKey) { r.eqKey = eqKey; dressPlayer(r.model, r.eq || {}, EQUIP); }
    r.seen = true;
  } else if (d.w || d.rq || d.to) {
    if (net.role !== 'guest') return;
    if (d.t === 'coopworld') net.lastWorld = performance.now();
    if (net.ready) net.onWorld?.(d, from); else if (!VOLATILE.has(d.t)) net.queue.push(d); // still loading: keep the world changes for later
  } else if (d.t === 'c') { net.onChat?.(clean(d.n), String(d.text || '').slice(0, 200), colorOf(d.id || from)); }
  else if (d.t === 'sys') net.onChat?.(null, String(d.text || '').slice(0, 200));
  else if (d.t === 'bye') { const id = d.id || from; if (id === net.hostId) { if (d.final) goSolo(); else lostHost(); } else dropPeer(id, null); }
}
const clean = s => String(s || 'Вікінг').replace(/[<>&"]/g, '').slice(0, 20) || 'Вікінг';
function colorOf(id) { const ids = [...net.remotes.keys()]; return COLORS[(ids.indexOf(id) + 1) % COLORS.length]; }

function remote(id) {
  let r = net.remotes.get(id);
  if (r) return r;
  const model = makePlayerModel();
  model.traverse(o => { if (o.isMesh) o.castShadow = true; });
  net.scene?.add(model); // while the world is still loading there is no scene yet: update() adds it later
  r = { id, name: 'Вікінг', model, target: new THREE.Vector3(), vel: new THREE.Vector3(), facing: 0, onGround: true, space: 'surface', hp: 1, dead: false, last: performance.now(), eqKey: '', seen: false, track: new Track(),
    p: { vel: new THREE.Vector3(), phase: 0, rollT: 0, blocking: false, swingT: 0, swingDur: .45, combo: 0, onGround: true } };
  net.remotes.set(id, r);
  return r;
}
function clearRemotes() { for (const r of net.remotes.values()) r.model.removeFromParent(); net.remotes.clear(); }
// why: text for the chat (null = quietly). The host also tells the other guests and closes the link.
function dropPeer(id, why) {
  log('drop', id, why || '');
  const r = net.remotes.get(id), c = net.conns.get(id);
  net.conns.delete(id); net.remotes.delete(id);
  if (r) { r.model.removeFromParent(); if (why) net.onChat?.(null, `${r.name} ${why}`); }
  if (net.role === 'host') { send({ t: 'bye', id }); if (r && why) send({ t: 'sys', text: `${r.name} ${why}` }); if (c) setTimeout(() => c.close(), 100); }
}
function dropAll() { const p = net.peer; clearRemotes(); net.conns.clear(); net.role = null; net.peer = null; net.ping = null; p?.destroy(); }

export function chat(text) {
  text = text.trim().slice(0, 200); if (!text || !net.role) return;
  send({ t: 'c', n: net.name, text, id: net.myId });
  net.onChat?.(net.name, text, COLORS[0]);
}
// shared world: w = broadcast op (everyone applies), rq = request to the host only, to = host -> one guest
export function sendWorld(msg) { if (!net.role) return; msg.w = 1; send(msg); }
export function sendHost(msg) { if (net.role !== 'guest') return; msg.rq = 1; send(msg); }
export function sendTo(id, msg) { const c = net.conns.get(id); if (c?.open) { msg.to = id; c.send(msg); } }
export function sendGuests(msg) { if (net.role === 'host') { msg.to = '*'; send(msg); } }
// players the host's enemies can target
export function players() { return [...net.remotes.values()].filter(r => r.seen).map(r => ({ id: r.id, name: r.name, pos: r.target, vel: r.vel, space: r.space, blocking: r.p.blocking, dead: r.dead, model: r.model, light: !!r.eq?.light, eq: r.eq, roll: r.p.rollT > 0 })); }
export function hostSpace() { if (net.role !== 'guest') return null; const r = net.remotes.get(net.hostId); return r ? r.space : 'surface'; }
// guest -> host: my character's progress, stored in the host's world save
export function sendProgress(data) { if (net.role === 'guest') send({ t: 'prog', data }); }
// final: the player really quits. Otherwise (page reload, crash) friends wait for us to come back.
export function leave(final = false) { if (!net.role) return; retryId++; send({ t: 'bye', id: net.myId, final }); const p = net.peer; net.role = null; setTimeout(() => { clearRemotes(); net.conns.clear(); p?.destroy(); }, 120); }

// ---------- per-frame ----------
let sendT = 0, fullT = 0, pingT = 0, lastTick = 0, sentLook = '';
export function update(dt, g) {
  if (!net.role) return;
  const now = performance.now(), gap = now - lastTick; lastTick = now;
  // this page itself was frozen (laptop sleep, heavy loading): that silence is ours, not the friends'
  if (gap > 1500) { for (const r of net.remotes.values()) r.last += gap; net.lastHost += gap; net.lastWorld += gap; }
  const P = g.P, D = g.dungeon(), space = D ? `${D.site.id}:${D.floor}:${D.heat}` : 'surface';
  sendT -= dt; fullT -= dt; pingT -= dt;
  if (sendT <= 0 && net.conns.size) {
    sendT = 1 / SEND_HZ;
    const m = { t: 's', ts: Math.round(now), id: net.myId, n: net.name, x: +P.pos.x.toFixed(2), y: +P.pos.y.toFixed(2), z: +P.pos.z.toFixed(2), f: +P.facing.toFixed(3), vx: +P.vel.x.toFixed(2), vz: +P.vel.z.toFixed(2), g: P.onGround ? 1 : 0,
      sw: +(P.swingT || 0).toFixed(2), sd: P.swingDur, cb: P.combo, st: P.style || 0, bl: P.blocking ? 1 : 0, rl: +(P.rollT || 0).toFixed(2), sp: space, hp: +(P.hp / g.maxHp()).toFixed(3), dd: g.st.dead ? 1 : 0 };
    const look = JSON.stringify([g.shownEquip(), net.look]); // looks: only when they change, and once in a while for newcomers
    if (look !== sentLook || fullT <= 0) { sentLook = look; fullT = 2; m.eq = g.shownEquip(); m.lk = net.look; }
    send(m);
  }
  if (net.role === 'guest' && !net.lost) {
    if (pingT <= 0) { pingT = 2; send({ t: 'pi', ts: now }); }
    if (now - net.lastHost > HOST_SILENCE) { lostHost(); return; }
  }
  for (const r of [...net.remotes.values()]) {
    if (net.role === 'host' && now - r.last > (r.seen ? SILENCE : LOADING)) { dropPeer(r.id, 'втратив зв’язок'); continue; }
    if (net.scene && r.model.parent !== net.scene) net.scene.add(r.model);
    r.track.sample(r.model.position, r.model);
    r.model.visible = r.seen && r.space === space && !r.dead;
    r.model.userData.far(r.model.position.distanceTo(P.pos) > 30);
    r.p.vel.copy(r.vel); r.p.onGround = r.onGround;
    r.p.swingT = Math.max(0, r.p.swingT - dt); r.p.rollT = Math.max(0, r.p.rollT - dt);
    animatePlayer(r.model, r.p, dt);
  }
}
// guest: why does the shared world stand still? null = it doesn't
export function stall() {
  if (net.role !== 'guest' || net.lost || !net.ready) return null;
  const now = performance.now();
  return now - net.lastHost > 2500 ? 'link' : now - net.lastWorld > 4000 ? 'host' : null;
}
// name tags, party list, map dots for the game's HUD
export function labels() {
  const out = [];
  for (const r of net.remotes.values()) if (r.model.visible) out.push({ pos: r.model.position.clone().add(new THREE.Vector3(0, 2.1, 0)), name: `🧑 ${r.name}`, stars: 0, hp: r.hp, ally: true });
  return out;
}
export function party() { return [...net.remotes.values()].map(r => ({ name: `🧑 ${r.name}`, hp: r.hp, order: !r.seen ? 'завантажується…' : r.dead ? '💀 загинув' : r.model.visible ? 'у грі' : r.space === 'surface' ? 'на поверхні' : 'у кургані' })); }
// map dots: everyone we know about. A friend underground is shown at the entrance of that barrow.
export function dots(g) {
  const D = g.dungeon(), mine = D ? `${D.site.id}:${D.floor}:${D.heat}` : 'surface', out = [];
  for (const r of net.remotes.values()) {
    if (!r.seen) continue;
    const o = { x: r.model.position.x, z: r.model.position.z, c: colorOf(r.id), name: r.name, dead: r.dead };
    if (r.space !== mine) { if (D) continue; const sv = g.sites.find(q => q.id === r.space.split(':')[0]); if (!sv) continue; o.x = sv.x; o.z = sv.z; o.under = true; }
    out.push(o);
  }
  return out;
}
addEventListener('beforeunload', () => leave());
