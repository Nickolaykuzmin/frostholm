// Co-op, stage 1: peer-to-peer (WebRTC via PeerJS). One player hosts and shares a short code, friends join with it.
// The host relays messages between guests. Synced so far: positions/animation/equipment, chat, time of day.
import * as THREE from 'three';
import { makePlayerModel, dressPlayer, animatePlayer, applyLook } from './actors.js';
import { EQUIP } from './config.js';

const PREFIX = 'frostholm-v1-', CODE_CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', MAX_GUESTS = 3, SEND_HZ = 12;
let PeerCls = null;
async function loadPeer() {
  if (!PeerCls) PeerCls = (await import('https://cdn.jsdelivr.net/npm/peerjs@1.5.4/+esm')).Peer;
  return PeerCls;
}
const LOG = (globalThis.__netlog = []); const log = (...a) => { LOG.push(a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' ')); if (LOG.length > 80) LOG.shift(); };
const COLORS = ['#7fd8ff', '#ffb35a', '#9dff8a', '#ff8ad8'];

export const net = {
  role: null, code: null, name: 'Вікінг', myId: null, peer: null,
  conns: new Map(), // host: guestId -> conn; guest: hostId -> conn
  remotes: new Map(), // id -> { name, model, pos, target, facing, ... }
  onChat: null, onEvent: null, scene: null,
  get active() { return !!this.role; },
  get count() { return this.remotes.size + 1; },
};

function newPeer(Peer, id) {
  return new Promise((res, rej) => {
    // Always use TLS to PeerJS Cloud. On localhost the page itself is HTTP,
    // and PeerJS otherwise picks an insecure ws:// signaling socket which the
    // public cloud endpoint may reject.
    const options = { host: '0.peerjs.com', port: 443, path: '/', secure: true, debug: 1 };
    const p = id ? new Peer(id, options) : new Peer(options);
    const t = setTimeout(() => { p.destroy(); rej(new Error('PeerJS сервер не відповідає через WSS. Перевір інтернет або блокування порту 443.')); }, 12000);
    p.on('open', () => { clearTimeout(t); res(p); });
    p.on('error', e => { clearTimeout(t); p.destroy(); rej(e); });
  });
}

// ---------- host ----------
export async function host(name, getHello) {
  if (net.role) return net.code;
  const Peer = await loadPeer();
  let peer = null, code = null;
  for (let k = 0; k < 5 && !peer; k++) {
    code = Array.from({ length: 4 }, () => CODE_CH[Math.floor(Math.random() * CODE_CH.length)]).join('');
    try { peer = await newPeer(Peer, PREFIX + code); } catch (e) { if (e.type !== 'unavailable-id') throw e; }
  }
  if (!peer) throw new Error('Не вдалося отримати код, спробуй ще раз');
  Object.assign(net, { role: 'host', code, name, peer, myId: peer.id });
  peer.on('connection', conn => {
    log('connection', conn.peer, conn.open);
    const greet = guestName => {
      const r = remote(conn.peer); r.name = clean(guestName); conn._pendingJoin = null;
      try {
        conn.send({ ...getHello(r.name), t: 'hello', hostName: net.name, you: conn.peer });
        net.onEvent?.('join', r.name); send({ t: 'sys', text: `${r.name} приєднався` }, conn.peer);
      } catch (e) { log('hello failed', e?.message || String(e)); conn.close(); dropPeer(conn.peer, false); }
    };
    const onOpen = () => {
      log('open', conn.peer);
      if (conn._fhOpen) return; conn._fhOpen = true;
      if (net.conns.size >= MAX_GUESTS) { conn.send({ t: 'full' }); setTimeout(() => conn.close(), 300); return; }
      net.conns.set(conn.peer, conn);
      if (conn._pendingJoin) greet(conn._pendingJoin);
    };
    conn.on('open', onOpen); if (conn.open) onOpen();
    conn.on('data', d => {
      if (d?.t === 'join') {
        if (net.conns.get(conn.peer) !== conn) { conn._pendingJoin = d.name; return; }
        greet(d.name); return;
      }
      onData(conn.peer, d, true);
    });
    conn.on('close', () => dropPeer(conn.peer, true));
    conn.on('error', e => { log('conn error', String(e?.type || e)); dropPeer(conn.peer, true); });
  });
  peer.on('disconnected', () => { try { peer.reconnect(); } catch { } }); // keep the code alive for new friends
  return code;
}

// ---------- guest ----------
export async function join(code, name) {
  code = String(code || '').trim().toUpperCase();
  if (!/^[A-HJ-NP-Z2-9]{4}$/.test(code)) throw new Error('Код має містити 4 символи (без I, O, 0 та 1).');
  const Peer = await loadPeer();
  const peer = await newPeer(Peer);
  Object.assign(net, { role: 'guest', code, name, peer, myId: peer.id });
  return new Promise((res, rej) => {
    const conn = peer.connect(PREFIX + net.code, { reliable: true });
    let settled = false;
    const fail = err => {
      if (settled) return; settled = true; clearTimeout(t);
      log('join failed', err?.type || err?.message || String(err));
      peer.destroy(); net.role = null; net.peer = null; net.conns.clear(); net.remotes.clear();
      rej(err);
    };
    const t = setTimeout(() => fail(new Error('Друг не відповідає. З’єднання з ним не встановилося: перевірте, що обидва відкрили гру з однакової публічної HTTPS адреси, а хост залишив вікно гри відкритим.')), 15000);
    peer.on('error', e => fail(e.type === 'peer-unavailable' ? new Error(`Світу з кодом ${net.code} не знайдено. Перевір код і чи хост уже створив кімнату.`) : new Error(`Мережева помилка (${e.type || 'PeerJS'}). Перевірте інтернет і спробуйте ще раз.`)));
    conn.on('error', e => fail(new Error(`Не вдалося з’єднатися з хостом (${e.type || 'канал даних'}). Спробуйте іншу мережу або перезапустіть кімнату.`)));
    conn.on('open', () => conn.send({ t: 'join', name }));
    conn.on('data', d => {
      if (d.t === 'full') { fail(new Error('У цьому світі вже максимум гравців (4).')); return; }
      if (d.t === 'hello') { if (settled) return; settled = true; clearTimeout(t); net.conns.set(conn.peer, conn); net.hostId = conn.peer; res(d); return; }
      onData(conn.peer, d, false);
    });
    conn.on('close', () => { if (!settled) fail(new Error('Хост закрив з’єднання до завершення входу. Перевірте, що він у грі й кімната ще відкрита.')); else if (net.role) { net.onEvent?.('hostLeft'); dropAll(); } });
  });
}

// ---------- messages ----------
function send(msg, except) { for (const [id, c] of net.conns) if (id !== except && c.open) c.send(msg); }
function onData(from, d, viaHost) {
  if (d?.t !== 's') log('data', from, d);
  if (!d || typeof d !== 'object') return;
  if (net.role === 'host') { // relay guests' messages to the other guests
    if (d.t === 'join') return; // handled when the host-side DataConnection opens
    if (d.t === 's' || d.t === 'c' || d.t === 'bye') { d.id = from; send(d, from); }
    if (d.w) { send(d, from); net.onWorld?.(d, from); return; }
    if (d.rq) { net.onWorld?.(d, from); return; } // guest -> host request (hit, summon, stun…)
    if (d.t === 'prog') { const r = net.remotes.get(from); if (r) net.onProgress?.(r.name, d.data); return; }
  }
  if (d.t === 's') {
    const id = d.id || from, r = remote(id);
    r.name = clean(d.n); r.target.set(d.x, d.y, d.z); r.facing = d.f; r.vel.set(d.vx, 0, d.vz); r.onGround = !!d.g; r.space = d.sp; r.hp = d.hp; r.last = performance.now();
    if (d.sw > r.p.swingT + .05) { r.p.swingT = d.sw; r.p.swingDur = d.sd || .45; r.p.combo = d.cb || 0; }
    r.p.blocking = !!d.bl; if (d.rl > r.p.rollT + .05) r.p.rollT = d.rl;
    if (d.lk) { const lk = JSON.stringify(d.lk); if (lk !== r.lookKey) { r.lookKey = lk; applyLook(r.model, d.lk); r.eqKey = ''; } }
    const eqKey = JSON.stringify(d.eq || {}); if (eqKey !== r.eqKey) { r.eqKey = eqKey; dressPlayer(r.model, d.eq || {}, EQUIP); }
    if (d.day != null && net.role === 'guest') net.time = { day: d.day, t: d.tm, blood: !!d.bm, wx: d.wx || null };
    if (!r.seen) { r.seen = true; r.model.position.copy(r.target); }
  } else if (d.w || d.rq || d.to) { if (net.role === 'guest') net.onWorld?.(d, from);
  } else if (d.t === 'c') { net.onChat?.(clean(d.n), String(d.text || '').slice(0, 200), colorOf(d.id || from)); }
  else if (d.t === 'sys') net.onChat?.(null, d.text);
  else if (d.t === 'bye') dropPeer(d.id || from, net.role === 'host');
}
const clean = s => String(s || 'Вікінг').replace(/[<>&"]/g, '').slice(0, 20) || 'Вікінг';
function colorOf(id) { const ids = [...net.remotes.keys()]; return COLORS[(ids.indexOf(id) + 1) % COLORS.length]; }

function remote(id) {
  let r = net.remotes.get(id);
  if (r) return r;
  const model = makePlayerModel();
  model.traverse(o => { if (o.isMesh) o.castShadow = true; });
  net.scene?.add(model);
  r = { id, name: 'Вікінг', model, target: new THREE.Vector3(), vel: new THREE.Vector3(), facing: 0, onGround: true, space: 'surface', hp: 1, last: performance.now(), eqKey: '', seen: false,
    p: { vel: new THREE.Vector3(), phase: 0, rollT: 0, blocking: false, swingT: 0, swingDur: .45, combo: 0, onGround: true } };
  net.remotes.set(id, r);
  return r;
}
function dropPeer(id, announce) {
  log('drop', id);
  const r = net.remotes.get(id);
  if (r) { net.scene?.remove(r.model); net.remotes.delete(id); net.onChat?.(null, `${r.name} вийшов`); if (announce) send({ t: 'sys', text: `${r.name} вийшов` }); send({ t: 'bye', id }, id); }
  net.conns.delete(id);
}
function dropAll() { for (const id of [...net.remotes.keys()]) dropPeer(id, false); net.peer?.destroy(); net.role = null; net.conns.clear(); }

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
export function players() { return [...net.remotes.values()].map(r => ({ id: r.id, pos: r.target, vel: r.vel, space: r.space, blocking: r.p.blocking, dead: r.hp <= 0 })); }
export function hostSpace() { if (net.role !== 'guest') return null; const r = net.remotes.get(net.hostId); return r ? r.space : 'surface'; }
// guest -> host: my character's progress, stored in the host's world save
export function sendProgress(data) { if (net.role === 'guest') send({ t: 'prog', data }); }
export function leave() { if (!net.role) return; send({ t: 'bye', id: net.myId }); setTimeout(dropAll, 50); }

// ---------- per-frame ----------
let sendT = 0;
export function update(dt, g) {
  if (!net.role) return;
  const P = g.P, D = g.dungeon(), space = D ? `${D.site.id}:${D.floor}:${D.heat}` : 'surface';
  sendT -= dt;
  if (sendT <= 0 && net.conns.size) {
    sendT = 1 / SEND_HZ;
    const m = { t: 's', id: net.myId, n: net.name, x: +P.pos.x.toFixed(2), y: +P.pos.y.toFixed(2), z: +P.pos.z.toFixed(2), f: +P.facing.toFixed(3), vx: +P.vel.x.toFixed(2), vz: +P.vel.z.toFixed(2), g: P.onGround ? 1 : 0,
      sw: +(P.swingT || 0).toFixed(2), sd: P.swingDur, cb: P.combo, bl: P.blocking ? 1 : 0, rl: +(P.rollT || 0).toFixed(2), eq: g.st.equip, lk: net.look, sp: space, hp: +(P.hp / g.maxHp()).toFixed(2) };
    if (net.role === 'host') { m.day = g.st.day; m.tm = +g.st.t.toFixed(5); m.bm = g.st.blood ? 1 : 0; m.wx = g.st.wx || null; }
    send(m);
  }
  if (net.role === 'guest' && net.time) { const T = net.time; net.time = null; if (T.day !== g.st.day || Math.abs(T.t - g.st.t) > .002) { g.st.day = T.day; g.st.t = T.t; } g.st.blood = T.blood; if (T.wx) g.st.wx = T.wx; }
  const now = performance.now();
  for (const r of net.remotes.values()) {
    if (now - r.last > 15000) { dropPeer(r.id, net.role === 'host'); continue; }
    const k = 1 - Math.exp(-dt * 12);
    r.model.position.lerp(r.target, k);
    let df = r.facing - r.model.rotation.y; df = Math.atan2(Math.sin(df), Math.cos(df)); r.model.rotation.y += df * k;
    r.model.visible = r.space === space;
    r.p.vel.copy(r.vel); r.p.onGround = r.onGround;
    r.p.swingT = Math.max(0, r.p.swingT - dt); r.p.rollT = Math.max(0, r.p.rollT - dt);
    animatePlayer(r.model, r.p, dt);
  }
}
// name tags, party list, map dots for the game's HUD
export function labels() {
  const out = [];
  for (const r of net.remotes.values()) if (r.model.visible) out.push({ pos: r.model.position.clone().add(new THREE.Vector3(0, 2.5, 0)), name: `🧑 ${r.name}`, stars: 0, hp: r.hp });
  return out;
}
export function party() { return [...net.remotes.values()].map(r => ({ name: `🧑 ${r.name}`, hp: r.hp, order: r.model.visible ? 'поруч' : r.space === 'surface' ? 'на поверхні' : 'у кургані' })); }
export function dots() { return [...net.remotes.values()].filter(r => r.model.visible).map(r => ({ x: r.model.position.x, z: r.model.position.z, c: colorOf(r.id) })); }
addEventListener('beforeunload', () => leave());
