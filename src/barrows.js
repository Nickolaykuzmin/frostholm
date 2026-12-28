// Kinds of barrows. «Зал присяги»: sworn guards in the side rooms hold up the shields of the Guardian. «Згасла кузня»: glowing
// channels lead to cold braziers; when all burn, the forge wakes, its gate opens and shows the treasure and a short way out.
// A barrow without a kind is an ordinary one: several floors, one of the old layouts and a twist of its own (dungeon.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry } from './noise.js';
import { place, carving } from './stone.js';
import { LOOK, litMat, mason, mesh, make, cryptMat, shine, tint, flame, portal } from './crypt.js';
import { U } from './gfx.js';

export const KINDS = {
  oath: { n: 'Зал присяги', of: 'Залу присяги', tip: 'щити біля входу обіцяють бій', d: 'Присяжні тримають щити Стража', prize: 'Скарб присяги', c: '#ff9d7a' },
  forge: { n: 'Згасла кузня', of: 'Згаслої кузні', tip: 'холодне горно чекає на вогонь', d: 'Іди за жаром у жолобах і запали жаровні', prize: 'Скарб майстерні', c: '#ffc06a' },
};
export const kindOf = s => KINDS[s?.barrow] || null, barrowName = s => kindOf(s)?.n || 'Курган';
// Neighbours in one land are always different; the first barrow of all is an easy hall. The order depends on the seed only.
export function setKinds(sites, seed) {
  const L = ['oath', 'forge', null], n = {}, turn = (seed >>> 0) % 3; let first = null;
  for (const s of sites) if (s.kind === 'dungeon') { first ??= s.biome; const k = n[s.biome] = (n[s.biome] ?? -1) + 1; s.barrow = L[(k + (s.biome === first ? 0 : s.biome + turn)) % 3]; }
}
const HUES = [0xb8402c, 0x2f6f9e, 0xc9952e, 0x4d8a3f], GLOWS = [0xff6a3c, 0x5ab8ff, 0xffc84a, 0x86e86a];
// Who stands there: [guard, lord, health of the lord], [smith, health]
const FOE = { oath: { 1: ['skel_guard', 'skeleton', 2.5], 2: ['skel_guard', 'skeleton', 2.8], 3: ['drowned', 'drowned', 2.5], 4: ['skel_guard', 'skeleton', 3], 5: ['ashbone', 'savage', 2.4] }, forge: { 1: ['skeleton', 2.2], 2: ['skeleton', 2.4], 3: ['drowned', 2.1], 4: ['skeleton', 2.6], 5: ['magma', 1.3] } };

// ---------- plans ----------
const grid = N => { const open = new Uint8Array(N * N); return { N, open, carve: (i, j) => { if (i > 0 && j > 0 && i < N - 1 && j < N - 1) open[j * N + i] = 1; } }; };
const room = (P, r) => { for (let b = 0; b < r.h; b++) for (let a = 0; a < r.w; a++) P.carve(r.i + a, r.j + b); P.rooms.push(r); return r; };
const EXTRA = ['shrine', 'vault', 'vein', 'captive', 'normal', 'traps', 'mimic', 'ambush'], shuffle = (l, rng) => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const k = Math.floor(rng() * (i + 1)); [l[i], l[k]] = [l[k], l[i]]; } return l; };
export const PLANS = {
  // a long or a broad hall with a throne at its end, chambers on both sides
  oath(site, rng) {
    const first = site.id === 'd1', wide = !first && rng() < .5, N = first ? 13 : 15, P = { ...grid(N), rooms: [], first }, mid = N >> 1, w = wide ? 5 : 3, h = first ? 4 : 6, j1 = N - 6, j0 = j1 - h + 1, i0 = mid - (w >> 1);
    room(P, { i: mid, j: N - 4, w: 1, h: 3, start: true }); P.carve(mid, N - 5); P.hall = room(P, { i: i0, j: j0, w, h, role: 'throne', hub: true });
    const slots = []; for (const s of [-1, 1]) for (let r = j1; r > j0 - 2 && r > 0; r -= 3) slots.push([s, r]);
    const want = first ? 2 : site.tier < 4 ? 3 : 4, order = shuffle(slots, rng), G = order.slice(0, want).sort((a, b) => b[1] - a[1] || a[0] - b[0]), rest = shuffle(first ? ['shrine', 'normal'] : EXTRA, rng);
    order.forEach(([s, r]) => { const g = G.findIndex(q => q[0] === s && q[1] === r), gap = !wide && !first && rng() < .5 ? 2 : 1, i = s < 0 ? i0 - gap - 2 : i0 + w + gap, door = Math.max(r, j0); for (let k = 1; k <= gap; k++) P.carve(s < 0 ? i0 - k : i0 + w - 1 + k, door); room(P, { i, j: r, w: 2, h: 2, side: s, door, role: g >= 0 ? 'guard' : rest.pop() || 'normal', guard: g }); });
    P.tall = new Set(); for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) P.tall.add((j0 + b) * N + i0 + a); P.guards = want; return P;
  },
  // the forge in the middle, the closed workshop behind it, braziers at the ends of winding passages
  forge(site, rng) {
    const N = site.tier === 1 ? 15 : 17, P = { ...grid(N), rooms: [] }, mid = N >> 1, hj = N - 9, want = site.tier < 4 ? 3 : 4;
    room(P, { i: mid, j: N - 4, w: 1, h: 3, start: true }); for (let j = hj + 3; j <= N - 4; j++) P.carve(mid, j);
    P.hall = room(P, { i: mid - 1, j: hj, w: 3, h: 3, role: 'forge', hub: true }); P.shop = room(P, { i: mid - 1, j: hj - 3, w: 3, h: 2, role: 'workshop' }); P.gate = [mid, hj - 1]; P.carve(...P.gate);
    const rows = [1, hj, N - 5], L = shuffle([0, 1, 2], rng), Rr = shuffle([0, 1, 2], rng), slots = [[-1, L[0]], [1, Rr[0]], ...shuffle([[-1, L[1]], [1, Rr[1]]], rng), ...shuffle([[-1, L[2]], [1, Rr[2]]], rng)].slice(0, want + (site.tier === 1 ? 1 : 2)), rest = shuffle(EXTRA.filter(r => r !== 'vault'), rng); // levers would only confuse here
    const col = { [-1]: 3 + Math.floor(rng() * (mid - 5)), 1: N - 4 - Math.floor(rng() * (mid - 5)) }, y0 = hj + 1;
    slots.forEach(([s, k], n) => { const j = rows[k] + (k === 1 ? 1 : 0), i = s < 0 ? 1 : N - 3, c = col[s], door = k === 2 ? j : k ? y0 : j + 1; for (let x = mid + s * 2; x !== c + s; x += s) P.carve(x, y0); for (let y = y0; y !== door; y += Math.sign(door - y)) P.carve(c, y); for (let x = c; x !== (s < 0 ? 2 : N - 3); x += s) P.carve(x, door); P.carve(c, door); room(P, { i, j: Math.min(j, N - 4), w: 2, h: 2, side: s, role: n < want ? 'coal' : rest.pop(), coal: n < want ? n : -1 }); });
    P.tall = new Set(); for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) P.tall.add((hj + b) * N + mid - 1 + a); P.coals = want; return P;
  },
};

// ---------- things ----------
// A round shield of painted boards, looking along +z
export function shieldGeo(i, r = .5) {
  const c = HUES[i % 4], g = [], q = mulberry(i + 3); for (let k = 0; k < 7; k++) { const x = -r + (k + .5) * r * 2 / 7, h = Math.sqrt(Math.max(.02, r * r - x * x)) * 2, s = Math.floor(k / 2) % 2; g.push(tint(place(new THREE.BoxGeometry(r * 2 / 7 * .96, h, .05), x, 0, .04 - (x / r) ** 2 * .06), new THREE.Color(s ? 0xc9b68c : c).multiplyScalar(.75 + q() * .3).getHex())); }
  g.push(tint(new THREE.TorusGeometry(r, .05, 6, 20), 0x4a4e55, 0x7a7f88), tint(place(new THREE.SphereGeometry(r * .27, 10, 6, 0, 6.3, 0, 1.6).rotateX(Math.PI / 2), 0, 0, .06), 0x6a6f78, 0xa3a8b0), tint(place(new THREE.BoxGeometry(r * 1.9, .07, .03), 0, 0, .075), 0x4a4e55));
  return mergeGeometries(g.map(e => { for (const k in e.attributes) if (!['position', 'normal', 'color'].includes(k)) e.deleteAttribute(k); return e; }));
}
let shMat = null, outMat = null; const shieldMat = () => shMat ||= litMat({ roughness: .6, metalness: .1, side: THREE.DoubleSide });
function shield(i, r = .5) { // the ring glows as long as the oath holds
  const g = new THREE.Group(), b = mesh(shieldGeo(i, r), shieldMat()), ring = mesh(new THREE.TorusGeometry(r * .62, r * .055, 5, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(GLOWS[i % 4]).multiplyScalar(2.6) }), 0, 0, .085); g.add(b, ring); g.userData = { b, ring }; return g;
}
function putOut(s) { s.userData.ring.visible = false; s.userData.b.material = outMat ||= litMat({ roughness: .8, side: THREE.DoubleSide, color: 0x383634 }); }
// The channel from a brazier to the forge. Dark: sparks run along it to the brazier. Lit: fire runs back to the forge.
const RUN = { vertexShader: 'attribute vec2 aR; varying vec2 vR; varying vec3 vP; void main() { vR = aR; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform float uTime, uFire; uniform vec3 uC; varying vec2 vR; varying vec3 vP; float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    void main() { vec2 c = vP.xz * 4.6; float g = 9., h = 0.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 q = floor(c) + vec2(i, j); float r = h21(q); vec2 o = vec2(r, h21(q + 7.)) * .8 + .1; float d = length(fract(c) - vec2(i, j) - o) / (.7 + .5 * r); if (d < g) { g = d; h = h21(q + 3.); } } float e = smoothstep(1., .8, abs(vR.y)) * smoothstep(.62, .2, g); float p = fract(vR.x * .085 + uTime * .42), s = smoothstep(.72, 1., p) + .5 * smoothstep(.93, 1., p);
      float on = smoothstep(uFire, uFire - 1.2, vR.x), head = on * smoothstep(uFire - 3.5, uFire, vR.x) * step(vR.x, uFire); vec3 cold = vec3(1.5, .28, .05) * (.1 + 1.25 * s) * (.35 + h), hot = uC * (1.5 + 1.2 * h) * (.75 + .25 * sin(uTime * 5. + h * 30.)) + vec3(3., 2., .9) * head;
      gl_FragColor = vec4(mix(cold, hot, on) * e, e * .95); }` };
function channel(path, off, c) {
  const P = [], D = [], A = [], R = []; let s = 0; const pts = []; // even steps along the path, a little to its side
  for (let k = 0; k < path.length - 1; k++) { const [x, z] = path[k], [X, Z] = path[k + 1], L = Math.hypot(X - x, Z - z), n = Math.max(1, Math.round(L / .5)); for (let i = 0; i < n; i++) pts.push([x + (X - x) * i / n, z + (Z - z) * i / n]); } pts.push(path[path.length - 1]);
  for (let pass = 0; pass < 3; pass++) for (let i = 1; i < pts.length - 1; i++) pts[i] = [(pts[i - 1][0] + pts[i][0] * 2 + pts[i + 1][0]) / 4, (pts[i - 1][1] + pts[i][1] * 2 + pts[i + 1][1]) / 4];
  const side = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l]; });
  const strip = (w, y, out, rr) => { let d = 0; for (let i = 0; i < pts.length - 1; i++) { const o = off * Math.min(1, i / 6, (pts.length - 1 - i) / 6), o2 = off * Math.min(1, (i + 1) / 6, (pts.length - 2 - i) / 6), [x, z] = pts[i], [X, Z] = pts[i + 1], [u, v] = side[i], [U2, V] = side[i + 1], e = d + Math.hypot(X - x, Z - z), a = [x + u * (o - w), y, z + v * (o - w)], b = [x + u * (o + w), y, z + v * (o + w)], c = [X + U2 * (o2 + w), y, Z + V * (o2 + w)], f = [X + U2 * (o2 - w), y, Z + V * (o2 - w)]; out.push(...a, ...b, ...c, ...a, ...c, ...f); rr?.push(d, -1, d, 1, e, 1, d, -1, e, 1, e, -1); d = e; } return d; };
  strip(.44, .028, D); s = strip(.33, .045, P, R); const bed = new THREE.BufferGeometry(); bed.setAttribute('position', new THREE.Float32BufferAttribute(D, 3));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(R, 2));
  const uFire = { value: -9 }, col = new THREE.Color(c), m = new THREE.ShaderMaterial({ ...RUN, uniforms: { uTime: U.uTime, uFire, uC: { value: new THREE.Vector3(col.r, col.g, col.b).multiplyScalar(3.2) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  return { len: s, uFire, m: mesh(g, m), bed: mesh(tint(bed, 0x0d0b0a), bedMat ||= litMat({ roughness: 1, side: THREE.DoubleSide })), pts };
}
let bedMat = null;
// the kerb of a channel: small rough stones on both sides
function kerb(M, t, off) { let d = 0; for (let i = 1; i < t.pts.length - 2; i++) { const [x, z] = t.pts[i], [X, Z] = t.pts[i + 1], l = Math.hypot(X - x, Z - z) || 1; d += l; if (d < .62) continue; d = 0; const u = -(Z - z) / l, v = (X - x) / l, o = off * Math.min(1, i / 6, (t.pts.length - 1 - i) / 6); for (const s of [-1, 1]) M.st(.6, .13 + M.q() * .06, .13, x + u * (o + s * .47), .03, z + v * (o + s * .47), { cell: 1, ry: -Math.atan2(Z - z, X - x), rough: .8 }); } }

// Fills a planned floor. K: tools of buildDungeon { group, tier, cx, cz, at, okPt, addChest, spawns, braziers, solids, rng, tag, C }
export const FURNISH = {
  oath(P, K) {
    const { group, tier, cx, cz, solids, spawns } = K, L = LOOK[tier], h = P.hall, x0 = cx(h.i) - 3, x1 = cx(h.i + h.w - 1) + 3, top = cz(h.j) - 3, bot = cz(h.j + h.h - 1) + 3, mx = (x0 + x1) / 2, mat = cryptMat(tier), foe = FOE.oath[tier], O = { mask: 0, all: 0, guards: [], tz: top + 4.6, x: mx };
    // the throne on its steps, behind it the stones of the sworn: each carries the shield of one guard
    const M = mason(tier, 77); M.st(7.4, .24, 3.4, mx, .06, top + 1.7, { rough: .6, cell: .9 }).st(5.4, .24, 2.6, mx, .26, top + 1.35, { rough: .6, cell: .9 }).st(1.7, .75, 1.2, mx, .7, top + 1.15, {}).st(1.75, 3.4, .5, mx, 1.9, top + .72, { taper: .16, round: .35 }); for (const s of [-1, 1]) M.st(.36, .55, 1.15, mx + s * .82, 1.2, top + 1.2, {}); solids.push([mx, top + 1, .95, .9]);
    const n = P.guards, span = Math.min(x1 - x0 - 3, 9); for (let i = 0; i < n; i++) { const x = mx + ((i < n / 2 ? i - n / 2 - .2 : i - n / 2 + 1.2)) * span / (n + 1.4), g = O.guards[i] = { x: 0, z: 0, box: null }; M.st(1.25, 3.2, .5, x, 1.5, top + .55, { taper: .12, round: .4 }); const s = g.stone = shield(i, .5); s.position.set(x, 2.15, top + .92); group.add(s); }
    const c = carving('coil', .95, 1.9, 0xffb070); c.position.set(mx, 2.35, top + 1.0); group.add(c);
    group.add(mesh(M.done(), mat)); O.chest = K.addChest(h, 0, true, { guardian: true, prize: 'oath', p: { x: mx + 2.3, z: top + 2.2 } });
    // two rows of pillars, fires between them, a worn runner of pale flags to the throne
    for (let j = 1; j < h.h; j++) for (const s of [-1, 1]) K.posts.push([mx + s * (h.w > 3 ? 7.4 : 5.6), top + j * 6, 7.3]);
    { const R = mason(tier, 78); for (let z = bot - .5, i = 0; z > top + 4; z -= 1.02, i++) R.st(1.5, .1, .96, mx - .8 + (i % 2) * .12, .0, z, { rough: .6, c: L.stone[2], moss: -9 }).st(1.5, .1, .96, mx + .82 - (i % 2) * .1, .0, z, { rough: .6, c: L.stone[2], moss: -9 }); group.add(mesh(R.done(), mat)); }
    for (const s of [-1, 1]) for (const z of P.first ? [bot - 6] : [bot - 6, top + 9]) { const b = make.brazier(tier); b.g.position.set(mx + s * 3, 0, z); b.flame.visible = true; group.add(b.g); solids.push([mx + s * 3, z, .3, .3]); K.lamps.push({ x: mx + s * 3, y: 2, z, c: L.lamp === 'crystal' ? 0xff9a3c : L.c, i: 20, r: 17 }); }
    spawns.push({ x: mx, z: O.tz, elite: true, guardian: true, held: true, type: foe[1], hpK: foe[2] });
    for (const r of P.rooms) if (r.role === 'guard') { // the shield over the door shows whose room it is
      const g = O.guards[r.guard], X = cx(r.i) + 3, Z = cz(r.j) + 3, dx = r.side < 0 ? x0 + .62 : x1 - .62, s = g.door = shield(r.guard, .62); Object.assign(g, { x: X, z: Z, box: { x0: X - 6, x1: X + 6, z0: Z - 6, z1: Z + 6 } }); s.position.set(dx, 4.05, cz(r.door)); s.rotation.y = -r.side * Math.PI / 2; group.add(s);
      const S = mason(tier, 80 + r.guard), bx = X + r.side * 4.6; S.st(.5, 2.7, 1.3, bx, 1.3, Z, { taper: .14, round: .4 }).st(1.9, .18, 2.6, bx - r.side * .3, .02, Z, { rough: .6 }); group.add(mesh(S.done(), mat)); const e = carving('coil', .8, 1.6, GLOWS[r.guard]); e.position.set(bx - r.side * .28, 1.55, Z); e.rotation.y = -r.side * Math.PI / 2; group.add(e); K.lamps.push({ x: bx - r.side * 1.2, y: 1.8, z: Z, c: GLOWS[r.guard], i: 12, r: 12 }, { x: cx(r.side < 0 ? h.i - 1 : h.i + h.w), y: 2.6, z: cz(r.door), c: GLOWS[r.guard], i: 5, r: 9, low: true });
      spawns.push({ x: X + r.side * 2.4, z: Z, oath: r.guard, held: true, type: foe[0], turn: -r.side * Math.PI / 2 }); if (!P.first && r.guard % 2) for (const q of [-2.6, 2.6]) spawns.push({ x: X + r.side * 1.2, z: Z + q, band: r.guard, held: true, elite: false });
      if (P.first ? r.guard === 1 : r.guard % 2 === 0) K.addChest(r, 10 + r.guard, false, { p: { x: X + r.side * 3.6, z: Z - 3.2 } });
    }
    O.all = O.mask = (1 << n) - 1; return O;
  },
  forge(P, K) {
    const { group, tier, cx, cz, solids, spawns, braziers, lamps } = K, L = LOOK[tier], h = P.hall, x0 = cx(h.i) - 3, top = cz(h.j) - 3, mx = cx(h.i + 1), mat = cryptMat(tier), c = L.lamp === 'crystal' ? 0xff9a3c : L.c, F = { gate: P.gate, run: [], trails: [], awake: false, open: 0, c };
    // the hearth under its hood, an anvil, bellows, a trough and a heap of coal
    const hx = x0 + 3.4, hz = top + 1.35, M = mason(tier, 83); M.st(4.2, .95, 2, hx, .45, hz, {}).st(4.5, .22, 2.3, hx, 1, hz, { rough: .6 }); for (const s of [-1, 1]) M.st(.62, 1.6, 1.6, hx + s * 1.75, 1.9, hz - .1, {}); M.st(4.6, .6, 2, hx, 2.95, hz - .1, {}); for (let i = 0; i < 6; i++) M.st(3.7 - i * .3, .78, 1.75 - i * .06, hx + (i % 2 - .5) * .08, 3.55 + i * .74, hz - .25, {}); solids.push([hx, hz, 2.25, 1.15]);
    for (let i = 0; i < 26; i++) M.rock(.13 + (i % 3) * .04, hx - 1.2 + (i % 9) * .3, 1.16 + (i % 2) * .05, hz - .55 + Math.floor(i / 9) * .5, { c: 0x17130f, detail: 0, moss: -9 });
    const ax = mx + 3.6, az = top + 4.6; M.cyl(.42, .5, .72, ax, .34, az, 0x5a3d26, 10).bar(1.05, .26, .36, ax, .88, az, 0x4a4e55).bar(.5, .18, .28, ax, .72, az, 0x3a3d43); M.add(tint(place(new THREE.ConeGeometry(.17, .6, 8).rotateZ(-Math.PI / 2), ax + .8, .92, az), 0x5a5e66)); M.bar(.05, .05, .9, ax - .1, 1.05, az, 0x5a3d26, 0, .7).bar(.14, .16, .34, ax - .32, 1.08, az - .26, 0x5a5e66, 0, .7); solids.push([ax, az, .5, .3]);
    const bx = hx + 3.4; M.add(tint(place(new THREE.CylinderGeometry(.08, .75, 1.5, 9, 1).scale(1, 1, .55).rotateZ(Math.PI / 2), bx - .1, .95, hz), 0x3a2e24, 0x5e4c3a)); M.bar(.1, 1, .1, bx + .2, .45, hz + .4, 0x46301f).bar(.1, 1, .1, bx + .2, .45, hz - .4, 0x46301f).bar(1.3, .06, .8, bx, 1.36, hz, 0x5a3d26, 0, 0, .22);
    M.bar(2, .5, .8, x0 + 1, .25, top + 9.5, 0x46301f, 0, Math.PI / 2).bar(1.8, .04, .6, x0 + 1, .47, top + 9.5, 0x0c1418, 0, Math.PI / 2); for (let i = 0; i < 22; i++) M.rock(.16 + (i % 4) * .05, x0 + 1.1 + (i % 5) * .3, .1 + (i % 3) * .16, top + 5.6 + (i * 7 % 6) * .3, { c: 0x17130f, detail: 0, moss: -9 });
    // the gate: a heavy frame, iron bars between
    const gz = cz(P.gate[1]) + 3; for (const s of [-1, 1]) M.st(1.7, 4.4, 1.2, mx + s * 2.2, 2.1, gz, { y0: 0 }); M.st(6.2, .8, 1.3, mx, 4.15, gz, { cell: .7 }); const B = mason(tier, 85); for (let i = 0; i < 9; i++) B.bar(.09, 3.7, .09, mx - 1.3 + i * .325, 1.85, 0); for (const y of [.35, 1.35, 2.35, 3.35]) B.bar(2.9, .12, .14, mx, y, 0); F.bars = mesh(B.done(), mat, 0, 0, gz); group.add(F.bars);
    const cr = carving('spiral', .5, 2.6, c); cr.position.set(mx, 4.15, gz + .67); cr.rotation.z = Math.PI / 2; group.add(cr); F.rune = cr;
    F.fire = mesh(mergeGeometries([[-1, 1], [-.35, 1.35], [.4, 1.25], [1.05, .95]].map(([a, s], i) => place(flame(2.5 * s, c), a, 0, (i % 2 - .5) * .4))), shine(2.6, 1), hx, 1.12, hz); F.fire.visible = false; group.add(F.fire); lamps.push({ x: hx, y: 1.6, z: hz + 2, c: 0xff6a2c, i: 13, r: 15 }); F.hearth = { x: hx, y: 2.2, z: hz + 1.6, c, i: 44, r: 26 };
    // the workshop: benches, tools, the treasure and a stair straight up to daylight
    const s = P.shop, sx = cx(s.i) - 3, sz = cz(s.j) - 3; for (const [X, Z, w] of [[sx + 1, sz + 8.6, 2.6], [sx + 17, sz + 8.4, 2.4]]) { M.bar(.9, .12, w, X, .95, Z, 0x6a4a2e).bar(.7, .9, .12, X, .45, Z - w / 2 + .2, 0x46301f).bar(.7, .9, .12, X, .45, Z + w / 2 - .2, 0x46301f).bar(.5, .16, .9, X, 1.08, Z + .3, 0x8a8f98).bar(.4, .16, .8, X, 1.24, Z + .2, 0xb08a4a); solids.push([X, Z, .4, w / 2 - .2]); }
    F.out = { x: mx + 5.2, z: sz + 1.6 }; const [pg, day] = portal(tier, 6); group.add(mesh(pg, mat, F.out.x, 0, sz), mesh(day, shine(1.5), F.out.x, 0, sz)); K.doors.push([s.i + 2, s.j, 0, -1]); lamps.push({ x: F.out.x, y: 2.6, z: sz + 1.2, c: 0xbfdcff, i: 12, r: 11 });
    group.add(mesh(M.done(), mat)); F.chest = K.addChest(s, 0, true, { guardian: true, prize: 'forge', p: { x: mx - 4.2, z: sz + 1.7 } });
    spawns.push({ x: mx, z: sz + 5.4, elite: true, guardian: true, held: true, type: FOE.forge[tier][0], hpK: FOE.forge[tier][1], smith: true });
    // braziers and the channels that lead to them
    const N = P.N, from = [P.hall.i + 1, P.hall.j + 1], prev = new Int32Array(N * N).fill(-1), q = [from[1] * N + from[0]]; prev[q[0]] = q[0]; for (let k = 0; k < q.length; k++) for (const d of [1, -1, N, -N]) { const v = q[k] + d; if (P.open[v] && prev[v] < 0 && v !== P.gate[1] * N + P.gate[0]) { prev[v] = q[k]; q.push(v); } }
    const KB = mason(tier, 87); for (const r of P.rooms) if (r.role === 'coal') {
      const X = cx(r.i) + 3 + r.side * 1.6, Z = cz(r.j) + 3, b = make.brazier(tier, 1.25); b.g.position.set(X, 0, Z); group.add(b.g); braziers[r.coal] = { x: X, z: Z, lit: 0, flame: b.flame }; solids.push([X, Z, .35, .35]);
      let v = r.j * N + r.i + (r.side < 0 ? 1 : 0); for (const o of [0, N]) if (prev[v + o] >= 0 && Math.abs(prev[v + o] - v - o) === 1) { v += o; break; } const path = [[X, Z], [cx(v % N) + (r.side < 0 ? 1 : -1), cz(Math.floor(v / N))]]; while (prev[v] !== v) { v = prev[v]; path.push([cx(v % N), cz(Math.floor(v / N))]); } path.pop(); path.push([hx + (r.coal - 1) * .5, top + 5.2], [hx + (r.coal - 1) * .6, hz + 1.25]);
      const t = F.trails[r.coal] = channel(path, (r.coal - (P.coals - 1) / 2) * 1.08, c); group.add(t.bed, t.m); kerb(KB, t, (r.coal - (P.coals - 1) / 2) * 1.08);
      for (let e = 0; e < (tier === 1 ? 1 : 2); e++) spawns.push({ ...K.okPt(r, 1), elite: false }); if (r.coal === 1) K.addChest(r, 10 + r.coal, false, { p: { x: cx(r.i) + 3 + r.side * 3.8, z: cz(r.j) + .8 } });
    }
    group.add(mesh(KB.done(), mat)); return F;
  },
};

// ---------- what happens there ----------
export function createBarrows({ P, D: floor, enemies, NW, UI, AU, burst, snd, dop, targets, relight, shake }) {
  let said = 0; const V3 = THREE.Vector3, lord = () => enemies.find(e => e.guardian && e.hp > 0), count = m => { let n = 0; for (; m; m >>= 1) n += m & 1; return n; };
  const own = () => !NW.remoteMode(), wake = e => { e.held = false; e.aggro = true; };
  // the shields that circle around the Guardian
  function ring(O, e) { if (O.ring) return; O.ring = O.guards.map((_, i) => { const s = shield(i, .46); floor().group.add(s); return s; }); O.guards.forEach((_, i) => { if (!(O.mask >> i & 1)) O.ring[i].visible = false; }); }
  function fallen(O, i) { // a guard is dead: his shield goes out everywhere
    const g = O.guards[i], n = count(O.mask); putOut(g.stone); if (g.door) putOut(g.door); const s = O.ring?.[i]; if (s) { putOut(s); s.userData.fall = 0; burst(s.position.clone(), GLOWS[i], 22, 5, .9, true); }
    burst(g.stone.position.clone(), GLOWS[i], 14, 3, .9, true); AU.sfx('parry', { pitch: .6 }); shake(.25); UI.banner(n ? 'Щит згас' : 'Усі щити згасли', n ? `Страж слабшає: щитів лишилося ${n}` : 'Страж беззахисний', '#ff9d7a');
  }
  function wakeRoom(i) { for (const e of enemies) if (e.held && (e.oath === i || e.band === i)) { wake(e); if (e.oath === i) { UI.floatText(e.g.position.clone().add(new V3(0, e.size * 2.2, 0)), 'Присягу тримаю!', '#ffd0a0'); snd('roar', e.g.position, { vol: .4, pitch: 1.3 }); } } }
  function challenge(i, fromNet) {
    const D = floor(), O = D?.oath; if (!O || O.called) return; O.called = true; dop('oath', 0); const n = count(O.mask);
    if (own()) { const e = lord(); if (e) wake(e); } AU.sfx('howl', { vol: .5, pitch: .5 }); shake(.4); UI.banner('Страж піднімає зброю', n ? `Його береже щитів: ${n}. Кожен присяжний, що впаде, гасить один` : 'Щитів більше немає', '#ff9d7a');
  }
  return {
    // marks a foe that was just put on the floor
    born(e, sp) { if (sp.held) { e.held = true; e.aggro = false; } if (sp.turn != null) e.g.rotation.y = sp.turn; if (sp.oath != null) { e.oath = sp.oath; e.def.n = 'Присяжний'; e.def.guard = true; this.dress(e); } if (sp.band != null) e.band = sp.band; if (sp.guardian) { e.g.rotation.y = 0; if (floor().oath && !sp.held) floor().oath.called = true; } },
    dress(e) { if (e.dressed) return; e.dressed = true; const s = shield(e.oath, .36), arm = e.g.userData.elbows?.[0]; if (arm) { s.position.set(-.2, -.21, .25); s.rotation.y = -Math.PI / 2; arm.add(s); } else { s.position.set(-.42, 1.18, .34); e.g.add(s); } },
    // co-op: how the state of a foe travels (bits 10-13 shields of the Guardian or 1 + number of a guard, 14 standing still, 15 a sworn guard)
    flags: e => { const O = floor()?.oath; return (e.held ? 16384 : 0) | (e.oath != null ? 32768 | e.oath + 1 << 10 : 0) | (e.guardian && O ? O.mask << 10 : 0); },
    read(e, fl) { const O = floor()?.oath; floor().gave = true; e.held = !!(fl & 16384); if (fl & 32768) { e.oath = (fl >> 10 & 15) - 1; this.dress(e); } else if (e.guardian && O) { O.net = fl >> 10 & 15; if (!e.held) O.called = true; } },
    // a blow on somebody who stands still wakes him; every shield takes a part of the damage
    hit(e, dmg) {
      const O = floor().oath; if (e.held) { if (e.guardian) { wake(e); if (O) challenge(0); } else wakeRoom(e.oath ?? e.band); }
      const n = e.guardian && O ? count(O.mask) : 0; if (!n) return dmg; const s = O.ring?.[O.guards.findIndex((_, i) => O.mask >> i & 1)]; if (s) burst(s.position.clone(), 0xffe0b0, 7, 4, .4, true); AU.sfx('block', { vol: .6 });
      if (performance.now() - said > 5000) { said = performance.now(); UI.floatText(e.g.position.clone().add(new V3(0, e.size * 2.4 + .6, 0)), `Щити тримають удар: ${n}`, '#9fd8ff'); } return dmg / (1 + .6 * n);
    },
    interact(res) {
      const D = floor(), O = D.oath, F = D.forge;
      if (O && !O.called) { const e = lord(); if (e?.held) { const d = Math.hypot(e.g.position.x - P.pos.x, e.g.position.z - P.pos.z), n = count(O.mask); if (d < 4.2) res.push({ d, text: n ? `кинути виклик Стражу зараз (щитів: ${n}) ⚔️` : 'кинути виклик Стражу ⚔️', act: () => challenge(0) }); } }
      if (F?.awake) { const d = Math.hypot(F.out.x - P.pos.x, F.out.z - P.pos.z); if (d < 2.8) res.push({ d, text: 'вийти коротким ходом на поверхню ☀️', act: () => D.leave() }); }
    },
    goal() { // [what to do, how]
      const D = floor(), O = D.oath, F = D.forge, e = lord(), n = O ? count(O.mask) : 0;
      if (O) return e ? n ? [O.called ? 'Здолай Стража або загаси його щити' : 'Здолай присяжних у бічних залах', `${KINDS.oath.n} · щитів у Стража ${n}`] : ['Здолай Стража кургану', `${KINDS.oath.n} · щити згасли`] : ['Забери скарб присяги', KINDS.oath.n];
      const lit = D.braziers.filter(b => b.lit > 0).length; return !F.awake ? [lit < D.braziers.length ? `Запали жаровні: ${lit} з ${D.braziers.length}` : 'Вогонь біжить до горна', `${KINDS.forge.n} · іди за жаром у жолобах`] : e ? ['Здолай Стража кузні', `${KINDS.forge.n} · майстерню відчинено`] : ['Забери скарб майстерні', `${KINDS.forge.n} · там є короткий хід нагору`];
    },
    challenge,
    lit(i, fromNet) { // a brazier of the forge: it burns for good
      const D = floor(), b = D.braziers[i]; b.lit = 1e9; b.flame.visible = true; AU.sfx('fireup'); burst(new V3(b.x, 1.5, b.z), 0xffb060, 20, 4, .8, true); D.torches.push({ x: b.x, y: 2, z: b.z, c: D.forge.c, i: 26, r: 18 }); relight();
      const n = D.braziers.filter(q => q.lit > 0).length; if (n < D.braziers.length) UI.toast(`Жаровня горить${fromNet ? ' (запалив друг)' : ''}: ${n} з ${D.braziers.length}. Вогонь побіг до горна`, 'gold');
    },
    update(dt, now) {
      const D = floor(), O = D.oath, F = D.forge;
      if (O) {
        const e = lord(); let m = O.mask; if (own()) { if (D.own && !D.gave) { m = 0; for (const q of enemies) if (q.oath != null && q.hp > 0) m |= 1 << q.oath; } } else if (O.net != null) m = O.net;
        const lost = O.mask & ~m; O.mask &= m; if (lost) O.guards.forEach((_, i) => { if (lost >> i & 1) fallen(O, i); });
        if (e) { ring(O, e); const p = e.g.position, r = 1.05 * e.size + .25, up = O.guards.map((_, i) => i).filter(i => O.mask >> i & 1); up.forEach((i, k) => { const a = now * (e.held ? .5 : 1.5) + k / up.length * 6.283, s = O.ring[i]; s.position.lerp(new V3(p.x + Math.sin(a) * r, p.y + 1.15 * e.size + Math.sin(now * 2 + k) * .08, p.z + Math.cos(a) * r), Math.min(1, dt * 12)); s.rotation.y = a; }); }
        O.ring?.forEach((s, i) => { if (s.userData.fall != null) { const f = s.userData.fall += dt; s.position.y = Math.max(.12, s.position.y - f * 9 * dt * 2); s.rotation.x = Math.min(1.5, f * 3); if (f > 7) s.visible = false; } else if (!e) s.visible = false; });
        if (own()) O.guards.forEach((g, i) => { if (!g.up && g.box && targets().some(T => T.pos.x > g.box.x0 + .5 && T.pos.x < g.box.x1 - .5 && T.pos.z > g.box.z0 && T.pos.z < g.box.z1)) { g.up = true; wakeRoom(i); } });
      }
      if (F) {
        let done = D.braziers.length > 0; D.braziers.forEach((b, i) => { const t = F.trails[i]; if (b.lit > 0) { F.run[i] = Math.min(t.len + 2, (F.run[i] ?? 0) + dt * 15); t.uFire.value = F.run[i]; } if (!(F.run[i] >= t.len)) done = false; });
        if (done && !F.awake) { F.awake = true; F.open = .001; F.fire.visible = true; F.rune.material = F.rune.material.clone(); F.rune.material.emissiveIntensity = 2.2; D.open[F.gate[1] * D.N + F.gate[0]] = 1; D.changed(); D.torches.push(F.hearth); relight(); burst(new V3(F.hearth.x, 1.8, F.hearth.z), 0xffa040, 46, 7, 1.3, true); AU.sfx('fireup'); AU.sfx('door', { pitch: .5 }); AU.sfx('victory', { vol: .5 }); shake(.6); UI.banner('Кузня прокинулась', 'Ґрати майстерні піднімаються. Страж кузні йде', '#ffc06a'); if (own()) { const e = lord(); if (e) wake(e); } }
        if (F.open && F.open < 1) { F.open = Math.min(1, F.open + dt * .6); F.bars.position.y = 3.5 * F.open; }
      }
    },
  };
}
