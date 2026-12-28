// Hewn stone: rough blocks with broken corners, moss on what faces the sky, carvings. The colour lives in the vertices,
// so everything in one place becomes a single mesh; `propMaterial` adds grain, leaves of moss and winter snow.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry } from './noise.js';

const S = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const h3 = (x, y, z) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return v - Math.floor(v); };
export function n3(x, y, z) { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = S(0, 1, x - X), g = S(0, 1, y - Y), h = S(0, 1, z - Z), m = (a, b, k) => a + (b - a) * k, L = k => m(m(h3(X, Y, Z + k), h3(X + 1, Y, Z + k), f), m(h3(X, Y + 1, Z + k), h3(X + 1, Y + 1, Z + k), f), g); return m(L(0), L(1), h); }
export const STONE = { grey: 0x807f7d, dark: 0x5f5e5d, warm: 0x8b8171, ash: 0x55504c }, MOSS = new THREE.Color(0x4a5626), MOSS2 = new THREE.Color(0x757634), mossC = new THREE.Color();
// Corners that meet in one point: ids[i] = the point of corner i, N = one smooth normal for each point, at = the first corner in it
export function weld(g) {
  const p = g.attributes.position.array, n = p.length / 3, ids = new Int32Array(n), by = new Map(), at = [], N = [];
  for (let i = 0; i < n; i++) { const k = Math.imul(Math.round(p[i * 3] * 500), 73856093) ^ Math.imul(Math.round(p[i * 3 + 1] * 500), 19349663) ^ Math.imul(Math.round(p[i * 3 + 2] * 500), 83492791); let v = by.get(k); if (v === undefined) { by.set(k, v = at.length); at.push(i); N.push(0, 0, 0); } ids[i] = v; }
  for (let i = 0; i < n; i += 3) { const o = i * 3, ax = p[o + 3] - p[o], ay = p[o + 4] - p[o + 1], az = p[o + 5] - p[o + 2], bx = p[o + 6] - p[o], by = p[o + 7] - p[o + 1], bz = p[o + 8] - p[o + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; for (let j = 0; j < 3; j++) { const v = ids[i + j] * 3; N[v] += x; N[v + 1] += y; N[v + 2] += z; } }
  for (let v = 0; v < N.length; v += 3) { const l = Math.hypot(N[v], N[v + 1], N[v + 2]) || 1; N[v] /= l; N[v + 1] /= l; N[v + 2] /= l; }
  return { ids, N, at };
}
// Paints a finished geometry (in its final place) like the pictures: soft strokes of grey, worn light edges, darker near the ground, moss on the shoulders.
const cool = new THREE.Color();
export function weather(g, hex, { moss = .5, seed = 1, y0 = null } = {}) {
  if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, { ids, N, at } = weld(g), a = new Float32Array(p.count * 3), base = new THREE.Color(hex), c = new THREE.Color(), t = .8 + h3(seed, 3, 7) * .38, K = new Float32Array(at.length * 4), E = new Float32Array(p.count);
  const l = Math.max(base.r, base.g, base.b); cool.setRGB(l * .98, l * 1.04, l * 1.22); let sum = 0;
  at.forEach((i, v) => { // strokes and moss point by point: they run into each other softly
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), up = N[v * 3 + 1], w = n3(x * 1.3 + 5, y * 1.3, z * 1.3), low = y0 == null ? 0 : S(.7, 0, y - y0), s = n3(x * 1.9, y * 2.4, z * 1.9 + seed) * .62 + n3(x * 4.6, y * 5.2 + seed, z * 4.6) * .38, k = moss < -1 ? 0 : S(-.08, .1, up * .8 + (w - .5) * 1.1 + low * .35 - 1.02 + moss * .62);
    c.copy(base).multiplyScalar(t * (.46 + 1.08 * s) * (1 - low * .3)).lerp(cool, .2 * S(.1, .9, up)); if (k) c.lerp(mossC.copy(MOSS).lerp(MOSS2, S(.25, .75, n3(x * 2.3, y * 2, z * 2.3 + 9))).multiplyScalar(.85 + w * .4), k); K.set([c.r, c.g, c.b, k], v * 4);
  });
  for (let i = 0; i < p.count; i++) { const v = ids[i], d = 1 - (N[v * 3] * n.getX(i) + N[v * 3 + 1] * n.getY(i) + N[v * 3 + 2] * n.getZ(i)); sum += E[i] = 1 + .55 * S(.1, .55, d) * (1 - .85 * K[v * 4 + 3]); }
  const m = (p.count / sum) ** .7; for (let i = 0; i < p.count; i++) { const v = ids[i] * 4, e = E[i] * m; a[i * 3] = K[v] * e; a[i * 3 + 1] = K[v + 1] * e; a[i * 3 + 2] = K[v + 2] * e; } // small blocks are all edge: they must not turn white
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
// a rough block w × h × d around its middle; taper narrows the top, round rounds it off
export function hewn(w, h, d, seed = 1, { rough = 1, taper = 0, round = 0, cell = .3 } = {}) {
  const s = v => Math.max(2, Math.min(9, Math.round(v / cell))), g = new THREE.BoxGeometry(w, h, d, s(w), s(h), s(d)), p = g.attributes.position, m = Math.min(w, h, d), o = seed * 7.13;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const u = Math.abs(x) / w * 2, v = Math.abs(y) / h * 2, t = Math.abs(z) / d * 2, e = (u > .99) + (v > .99) + (t > .99), k = e > 1 ? (e - 1) * m * (.03 + .07 * h3(Math.round(x * 9) + o, Math.round(y * 9), Math.round(z * 9))) * rough : 0;
    const f = 1 - taper * (y / h + .5), r = round ? Math.sqrt(Math.max(0, 1 - Math.max(0, y / h * 2 - (1 - round)) ** 2 / (round * round) * .92)) : 1; x -= Math.sign(x) * k * (u > .99); y -= Math.sign(y) * k * (v > .99); z -= Math.sign(z) * k * (t > .99); x *= f * r; z *= f;
    const q = m * .1 * rough, a = 1.9 / Math.max(.5, m); p.setXYZ(i, x + (n3(x * a + o, y * a, z * a) - .5) * q, y + (n3(x * a, y * a + o, z * a + 3) - .5) * q, z + (n3(x * a + 7, y * a, z * a + o) - .5) * q);
  }
  return g;
}
// a boulder: a ball cut by a few planes
export function cutRock(r, seed = 1, { cuts = 11, detail = 2, sq = .8 } = {}) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, q = mulberry(seed * 97 + 3), P = Array.from({ length: cuts }, () => { const y = q() * 2 - 1, a = q() * 6.28, s = Math.sqrt(1 - y * y); return [Math.cos(a) * s, y, Math.sin(a) * s, .6 + q() * .3]; });
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); for (const [a, b, c, d] of P) { const k = a * x + b * y + c * z - d; if (k > 0) { x -= a * k; y -= b * k; z -= c * k; } } const w = 1 + (n3(x * 2.4 + seed, y * 2.4, z * 2.4) - .5) * .14; p.setXYZ(i, x * w * r, y * w * r * sq, z * w * r); }
  return g;
}
const M4 = new THREE.Matrix4(), Qt = new THREE.Quaternion(), Eu = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
export const place = (g, x, y, z, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(M4.compose(new THREE.Vector3(x, y, z), Qt.setFromEuler(Eu.set(rx, ry, rz)), one));
// Replaces the plain boxes of a group by masonry of the same size. The boxes stay, unseen: walls are solid because of them.
const r0 = o => Math.abs(o.rotation.z) > 1; // lies on its side
export function dressStones(g, mats, material, seed = 1) {
  const out = []; let n = seed;
  for (const o of g.children) {
    const q = o.geometry?.parameters, hex = mats.get(o.material); const round = o.geometry.type === 'CylinderGeometry'; if (!q || hex == null || o.geometry.type !== 'BoxGeometry' && !round) continue; const h = q.height, w = round ? q.radiusTop * 1.8 : q.width, d = round ? w : q.depth, r = o.rotation, base = o.position.y - (r0(o) ? w : h) / 2, moss = hex.moss; o.visible = false; o.castShadow = false;
    const add = (a, x, y, z, ry = 0) => { place(a, x, y, z, 0, ry, 0); place(a, o.position.x, o.position.y, o.position.z, r.x, r.y, r.z); out.push(weather(a, hex.c, { moss, seed: n, y0: base })); n++; };
    if (w > 1.6 && h > 1) { // a wall: courses of blocks, the upper ones partly fallen
      const rows = Math.round(h / .58), rh = h / rows; for (let i = 0; i < rows; i++) { let x = -w / 2; const off = i % 2 ? .45 : 0; while (x < w / 2 - .05) { let L = .7 + h3(n, i, 3) * .65; if (x === -w / 2 && off) L *= .6; if (w / 2 - x - L < .4) L = w / 2 - x; if (i < rows - 1 || h3(n, 5, i) < .62) add(hewn(L * 1.0, rh * (1 + h3(n, 1, 1) * .04), d * (.92 + h3(n, 2, 8) * .2), n), x + L / 2, -h / 2 + rh * (i + .5), (h3(n, 9, 2) - .5) * .1, (h3(n, 4, 4) - .5) * .07); else n++; x += L; } }
    } else if (h > 2.6) { const k = Math.round(h / 1.35), rh = h / k; for (let i = 0; i < k; i++) add(hewn(w * (1.02 - i * .03), rh * 1.03, d * (1.02 - i * .03), n), 0, -h / 2 + rh * (i + .5), 0, (h3(n, 4, 4) - .5) * (round ? 1.2 : .16)); } // a pillar of drums
    else add(hewn(w * 1.04, h * 1.02, d * 1.04, n, { taper: h > w * 1.4 ? .12 : 0 }), 0, 0, 0);
  }
  if (out.length) { const m = new THREE.Mesh(mergeGeometries(out), material); m.castShadow = m.receiveShadow = true; g.add(m); }
}
// carvings: 'coil' = a beast coiled in knots, 'spiral' = a band of spirals. Dark grooves with a lit lower edge, on a clear plane.
const cut = {};
export function carving(kind, w, h, rune) {
  if (!cut[kind]) {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 512; const c = cv.getContext('2d'), line = (f, W) => { for (const [col, o, k] of [['rgba(255,245,220,.34)', 3, W], ['rgba(24,20,16,.86)', 0, W]]) { c.strokeStyle = c.fillStyle = col; c.lineWidth = k; c.save(); c.translate(o, o); f(); c.restore(); } }; c.lineCap = c.lineJoin = 'round';
    const spiral = (x, y, r, s, a0 = 0) => { c.beginPath(); for (let i = 0; i <= 60; i++) { const t = i / 60, a = a0 + s * t * 13, k = r * (1 - t * .93); c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } c.stroke(); };
    if (kind === 'spiral') { line(() => { c.strokeRect(22, 18, 212, 476); for (let i = 0; i < 3; i++) { const y = 98 + i * 158; spiral(84, y, 46, 1, .4); spiral(172, y, 46, -1, 2.7); c.beginPath(); c.moveTo(128, y + 48); c.lineTo(146, y + 78); c.lineTo(128, y + 108); c.lineTo(110, y + 78); c.closePath(); if (i < 2) c.stroke(); } }, 11); }
    else line(() => {
      const body = off => { c.beginPath(); for (let i = 0; i <= 80; i++) { const t = i / 80, y = 452 - t * 330, x = 128 + Math.sin(t * 9.2 + .3) * (74 - t * 26); const d = off * (1 - .35 * t); c.lineTo(x + d * Math.cos(t * 9.2), y + d * .35); } c.stroke(); };
      body(-13); body(13); spiral(196, 440, 34, 1); c.beginPath(); c.ellipse(150, 98, 34, 19, -.35, 0, 7); c.stroke(); c.beginPath(); c.arc(155, 92, 4, 0, 7); c.fill();
      for (const s of [0, 1]) { c.beginPath(); c.moveTo(136 - s * 16, 82); c.quadraticCurveTo(110 - s * 26, 60, 116 - s * 40, 26); c.moveTo(118 - s * 26, 62); c.lineTo(92 - s * 32, 58); c.moveTo(114 - s * 34, 44); c.lineTo(134 - s * 34, 30); c.stroke(); }
      for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(60 + i * 64, 482, 8, 0, 7); c.stroke(); }
    }, 13);
    const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace; cut[kind] = t;
  }
  const key = kind + rune, m = cut[key] ||= new THREE.MeshStandardMaterial({ map: cut[kind], transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, emissiveMap: cut[kind], emissive: new THREE.Color(rune), emissiveIntensity: .25 });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.receiveShadow = true; return o;
}
