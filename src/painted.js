// The painted look: chunky stone with worn light edges, blankets of snow, carved lines, twisted wood, paving, a brass lantern, the fire of the dead.
// Used by the trial scene (look.js) and by the barrows of the whole game (dungeon.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry } from './noise.js';
import { place, n3, weld } from './stone.js';
import { U } from './gfx.js';
import { detail } from './detail.js';
import { loft, tube, SM } from './actors.js';
import { firCards } from './foliage.js';


export const S = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const mix = (a, b, k) => a + (b - a) * k, C = h => new THREE.Color(h), PI = Math.PI;
export const fbm = (x, y, z) => n3(x, y, z) * .55 + n3(x * 2.1 + 7, y * 2.1, z * 2.1) * .3 + n3(x * 4.3, y * 4.3 + 3, z * 4.3) * .15;
export const stoneM = () => detail(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .92 }), 'rock', { s: .7, bump: .012, amt: .4, rim: .35 });
export const softM = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, ...o });

// ---------- painting ----------
export const flat = g => { g = g.index ? g.toNonIndexed() : g; for (const k in g.attributes) if (k !== 'position') g.deleteAttribute(k); return g; };
function smoothNormals(g) { // one normal for all corners that meet in a point
  const { ids, N } = weld(g), v = Array.from({ length: N.length / 3 }, (_, i) => new THREE.Vector3(N[i * 3], N[i * 3 + 1], N[i * 3 + 2])); return Array.from(ids, i => v[i]);
}
// chunky stone: every face its own brush stroke, moss on the shoulders, worn light edges
export function paintStone(g, hex, { moss = .4, seed = 1, y0 = null } = {}) {
  g = flat(g); g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, sn = smoothNormals(g), a = new Float32Array(p.count * 3), base = C(hex), m1 = C(0x4c5423), m2 = C(0x7d7a34), cool = C(0x8c93a2), c = C(0);
  for (let i = 0; i < p.count; i += 3) {
    const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3, up = n.getY(i), w = fbm(x * 1.1 + seed, y * 1.1, z * 1.1);
    c.copy(base).multiplyScalar(.72 + .5 * n3(x * 1.9, y * 2.4, z * 1.9 + seed)).lerp(cool, .22 * S(.1, .9, up)); if (y0 != null) c.multiplyScalar(.62 + .38 * S(0, .9, y - y0));
    const mossy = up * .55 + (w - .5) * 1.7 + (y0 == null ? 0 : S(.7, 0, y - y0) * .3) > 1.02 - moss; if (mossy) c.copy(m1).lerp(m2, S(.3, .7, n3(x * 3, y * 3, z * 3))).multiplyScalar(.85 + up * .3);
    for (let j = 0; j < 3; j++) { const e = mossy ? 1 : 1 + .55 * S(.1, .55, 1 - (sn[i + j].x * n.getX(i) + sn[i + j].y * n.getY(i) + sn[i + j].z * n.getZ(i))); a[(i + j) * 3] = c.r * e; a[(i + j) * 3 + 1] = c.g * e; a[(i + j) * 3 + 2] = c.b * e; }
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
// a thick soft blanket of snow on whatever faces the sky
export function snowCap(g, th = .12, lo = .5, seed = 1) {
  g = flat(g.clone()); const p = g.attributes.position, sn = smoothNormals(g), P = [], Cc = [], w = sn.map((v, i) => S(lo, lo + .22, v.y + (fbm(p.getX(i) * 1.4 + seed, p.getY(i), p.getZ(i) * 1.4) - .5) * .75)), a = C(0x7f94c2), b = C(0xc9d5ee), c = C(0);
  for (let i = 0; i < p.count; i += 3) { if (Math.max(w[i], w[i + 1], w[i + 2]) < .04) continue; for (let j = i; j < i + 3; j++) { const k = w[j], v = sn[j], d = k > .02 ? th * Math.sqrt(k) : -.03; P.push(p.getX(j) + v.x * d * .7, p.getY(j) + v.y * d * .5 + (d > 0 ? d * .5 : 0), p.getZ(j) + v.z * d * .7); c.copy(a).lerp(b, S(0, .8, k)); Cc.push(c.r, c.g, c.b); } }
  if (!P.length) return null; const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3));
  const nn = smoothNormals(o), N = new Float32Array(P.length); nn.forEach((v, i) => N.set([v.x, v.y, v.z], i * 3)); o.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return o;
}
// carved lines: dark grooves with one lit edge
export function carve(draw, w, h, W = 512, H = 1024) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d'); c.lineCap = c.lineJoin = 'round';
  for (const [col, o] of [['rgba(222,226,240,.5)', 5], ['rgba(22,20,26,.92)', 0]]) { c.strokeStyle = c.fillStyle = col; c.save(); c.translate(o, o); draw(c); c.restore(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return [new THREE.PlaneGeometry(w, h, 4, 12), new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 })];
}
export const swirl = (c, x, y, r, s, a0, turns = 1.9) => { for (let i = 0; i <= 70; i++) { const t = i / 70, a = a0 + s * t * turns * 2 * PI, k = r * (1 - t * .9); c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } };

// ---------- paving ----------
// A net of cells around scattered points, corners rounded. put(geometry, x, z) lays every stone (its top at y = h) where it belongs.
export function paving({ q, path, wide, from, rows, to, soft = 2 }, put) {
  const pts = []; for (let r = 0; r < rows; r++) for (let k = -4; k <= 4; k++) { const z = from + r * .86; pts.push([path(z) + (k + (r % 2 ? .5 : 0)) * 1.12 + (q() - .5) * .5, z + (q() - .5) * .42, k]); }
  for (const [x, z] of pts) {
    const d = Math.abs(x - path(z)); if (z < from + .05 || z > to || d > wide(z) + .3 * q()) continue; let P = [[-1.3, -1.3], [1.3, -1.3], [1.3, 1.3], [-1.3, 1.3]];
    for (const [X, Z] of pts) { const dx = X - x, dz = Z - z, l = Math.hypot(dx, dz); if (l < .01 || l > 2.6) continue; const lim = l / 2 - .03, f = p => (p[0] * dx + p[1] * dz) / l - lim, o = []; P.forEach((a, i) => { const b = P[(i + 1) % P.length], u = f(a), v = f(b); if (u <= 0) o.push(a); if (u * v < 0) { const t = u / (u - v); o.push([mix(a[0], b[0], t), mix(a[1], b[1], t)]); } }); P = o; if (P.length < 3) break; }
    if (P.length < 3) continue; for (let i = 0; i < soft; i++) P = P.flatMap((a, j) => { const b = P[(j + 1) % P.length]; return [[mix(a[0], b[0], .16), mix(a[1], b[1], .16)], [mix(a[0], b[0], .84), mix(a[1], b[1], .84)]]; });
    let A = 0; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; A += a[1] * b[0] - a[0] * b[1]; }); if (A < 0) P.reverse(); if (Math.abs(A) < .25) continue;
    const h = .115 + q() * .025, V = [], T = (a, b, c) => V.push(...a, ...b, ...c), ring = (k, y) => P.map(([a, b]) => [a * k, y + (k < .5 ? (n3(a * 3 + x, 1, b * 3 + z) - .5) * .035 : 0), b * k]), R = [ring(1, -.2), ring(.995, h - .035), ring(.94, h), ring(.42, h + .012)];
    for (let r = 0; r < 3; r++) P.forEach((_, i) => { const j = (i + 1) % P.length; T(R[r][i], R[r][j], R[r + 1][i]); T(R[r][j], R[r + 1][j], R[r + 1][i]); }); P.forEach((_, i) => T(R[3][i], R[3][(i + 1) % P.length], [0, h + .015, 0]));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); put(g, x, z);
  }
}

// ---------- the lantern: a brass cage on a chain, hung at (0, 0, 0) ----------
let lampParts = null;
export function lantern() {
  if (!lampParts) {
    const L0 = -.98, out = [], add = (g, x = 0, y = 0, z = 0, ry = 0) => { g = g.index ? g.toNonIndexed() : g; for (const k in g.attributes) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k); out.push(place(g, x, y, z, 0, ry, 0)); };
    for (let i = 0; i < 4; i++) add(new THREE.TorusGeometry(.055, .016, 6, 12).scale(1, 1.35, 1), 0, -.02 - i * .115, 0, i % 2 * PI / 2);
    add(loft([[.33, .03], [.3, .09], [.2, .2], [.17, .26], [.14, .26]], { seg: 8, sub: 1 }), 0, L0, 0); add(loft([[-.3, .2], [-.27, .26], [-.2, .26], [-.18, .2]], { seg: 8, sub: 1, cap: true }), 0, L0, 0);
    for (let i = 0; i < 8; i++) { const a = i * PI / 4, b = a + PI / 4, r = .21; for (const [x, y] of [[a, b], [b, a]]) add(tube([[Math.sin(x) * r, L0 - .19, Math.cos(x) * r], [Math.sin((x + y) / 2) * r * .95, L0 - .02, Math.cos((x + y) / 2) * r * .95], [Math.sin(y) * r, L0 + .15, Math.cos(y) * r]], .011, { n: 3, seg: 4 })); add(new THREE.CylinderGeometry(.016, .016, .36, 5), Math.sin(a) * .215, L0 - .02, Math.cos(a) * .215); }
    add(new THREE.SphereGeometry(.05, 8, 6), 0, L0 - .33, 0); for (const g of out) if (!g.attributes.uv) for (const e of out) e.deleteAttribute('uv');
    const glow = new THREE.MeshBasicMaterial({ color: C(0xffa03c).multiplyScalar(2.2) }), cv = document.createElement('canvas'); cv.width = cv.height = 128;
    { const c = cv.getContext('2d'), g = c.createRadialGradient(64, 64, 2, 64, 64, 64); g.addColorStop(0, 'rgba(255,190,100,.75)'); g.addColorStop(.3, 'rgba(255,140,50,.26)'); g.addColorStop(1, 'rgba(255,110,30,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }
    lampParts = [mergeGeometries(out), SM(0x9a6a34, { metalness: .75, roughness: .42 }), new THREE.CylinderGeometry(.165, .165, .34, 12).translate(0, L0 - .02, 0), glow, new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), blending: THREE.AdditiveBlending, depthWrite: false, fog: false })];
  }
  const [cage, brass, light, glow, halo] = lampParts, g = new THREE.Group(), s = new THREE.Sprite(halo); s.scale.setScalar(2.6); s.position.set(0, -.98, .1); g.add(new THREE.Mesh(cage, brass), new THREE.Mesh(light, glow), s); g.scale.setScalar(1.12); return g;
}

// ---------- the fire of the dead in a doorway: blue, in the burnt lands orange. It sinks into the haze like everything else. ----------
const fires = {};
export const fireM = (hot = false) => fires[hot] ||= new THREE.ShaderMaterial({ fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), t: U.uTime, a: { value: hot ? C(0x000000).setRGB(.03, .008, .002) : C(0).setRGB(.004, .03, .075) }, b: { value: hot ? C(0).setRGB(.3, .06, .008) : C(0).setRGB(.008, .17, .34) }, c: { value: hot ? C(0).setRGB(1.05, .26, .02) : C(0).setRGB(.01, .5, .95) }, d: { value: hot ? C(0).setRGB(2, 1.05, .3) : C(0).setRGB(.35, 1.35, 1.8) } },
  vertexShader: 'varying vec2 v;\n#include <fog_pars_vertex>\nvoid main(){ v = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
  fragmentShader: `uniform float t; uniform vec3 a, b, c, d; varying vec2 v;
#include <fog_pars_fragment>
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
      void main(){ float p = n(v * vec2(7., 2.6) - vec2(0., t * .8)), o = n(v * vec2(15., 5.) - vec2(3., t * 1.5)), m = 1. - abs(v.x - .5) * 1.35, k = (p * .65 + o * .35) * m + .5 - v.y * 1.35;
        vec3 e = mix(a, b, smoothstep(1., .1, v.y)); e = mix(e, c, smoothstep(.25, .75, k)); e = mix(e, d, smoothstep(.62, 1.02, k));
        #ifdef USE_FOG
          e = mix(e, fogColor, smoothstep(fogNear, fogFar, vFogDepth) * .85);
        #endif
        gl_FragColor = vec4(e, 1.); }` });

// ---------- wood and plants ----------
// a twisted trunk: grooves run around it like rope. pts: [x, y, z, radius]
export const limbs = (pts, { seg = 26, n = 34, ridge = .2, tw = 2.2, hex = [0x1d1613, 0x8a6a50], snow = 0 } = {}) => {
  const cur = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2]))), P = [], K = [], ix = [], o = new THREE.Vector3(), t = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), up = new THREE.Vector3(.2, .1, 1), a = C(hex[0]), b = C(hex[1]), c = C(0), sA = C(0x8297c4), sB = C(0xc9d5ee), nrm = new THREE.Vector3();
  for (let i = 0; i <= n; i++) { const k = i / n, f = k * (pts.length - 1), j = Math.min(pts.length - 2, Math.floor(f)), r = mix(pts[j][3], pts[j + 1][3], S(0, 1, f - j)); cur.getPoint(k, o); cur.getTangent(k, t); u.copy(up).cross(t).normalize(); v.copy(t).cross(u);
    for (let s = 0; s <= seg; s++) { const e = s / seg * PI * 2, w = e * 5 + k * tw * 6 + Math.sin(e * 2 + k * 9) * .7, g = Math.sin(w) * .62 + Math.sin(e * 9 - k * tw * 9) * .38, R = r * (1 + ridge * g + .05 * Math.sin(k * 23 + e * 3)); nrm.copy(u).multiplyScalar(Math.cos(e)).addScaledVector(v, Math.sin(e)); const sn = snow * S(.55, .78, nrm.y + (fbm(o.x * 1.6 + e, o.y, o.z) - .5) * .8); c.copy(a).lerp(b, S(-.75, .8, g + (n3(k * 30, e * 3, 1) - .5) * .5)); c.lerp(sA.clone().lerp(sB, sn), S(.05, .3, sn)); const q2 = R + sn * .11; P.push(o.x + nrm.x * q2, o.y + nrm.y * q2, o.z + nrm.z * q2); K.push(c.r, c.g, c.b); } }
  for (let i = 0; i < n; i++) for (let s = 0; s < seg; s++) { const x = i * (seg + 1) + s, y = x + seg + 1; ix.push(x, x + 1, y, x + 1, y + 1, y); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
};
export const heather = seed => { const k = mulberry(seed), P = [], K = [], c = C(0), lo = C(0x4e2a52), hi = C(0xb878a8), gr = C(0x3d5226), bud = (x, y, z, r, col) => { const g = new THREE.OctahedronGeometry(r, 0).scale(1, 1.25, 1).translate(x, y, z), p = g.attributes.position; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); const l = .8 + .35 * (p.getY(i) > y ? 1 : 0); K.push(col.r * l, col.g * l, col.b * l); } };
  for (let i = 0; i < 30; i++) { const a = i * 2.4 + k() * .5, d = Math.sqrt(i / 30) * .9, L = .42 + (1 - d) * .32 + k() * .14, dx = Math.cos(a) * d, dz = Math.sin(a) * d; for (let j = 0; j < 15; j++) { const t = j / 14, x = dx * (.14 + t * .36 * (.5 + d)), z = dz * (.14 + t * .36 * (.5 + d)), y = L * (.12 + .88 * t) * (1 - d * .18), f = t < .28; c.copy(f ? gr : lo).lerp(f ? C(0x6a7a38) : hi, f ? k() * .6 : Math.min(1, t * .85 + k() * .3)); bud(x + (k() - .5) * .04, y, z + (k() - .5) * .04, f ? .024 : .026 * (1.25 - t * .75), c); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.computeVertexNormals(); return g; };
export const tuft = (seed, blades = 26, cols = [0x414b22, 0x9a9a50]) => { const k = mulberry(seed), P = [], K = [], N = [], ix = [], a = C(cols[0]), b = C(cols[1]); for (let i = 0; i < blades; i++) { const r = k() * 6.28, d = k() * .24, L = .15 + k() * .22, lean = .2 + k() * .45, w = .013 + k() * .01, X = Math.cos(r), Z = Math.sin(r), o = P.length / 3; for (let j = 0; j < 4; j++) { const t = j / 3, h = L * t * (1 - lean * t * .5), f = d + lean * t * t * .8, e = w * (1 - t * .94); for (const s of [-1, 1]) { P.push(X * f - Z * e * s, h, Z * f + X * e * s); N.push(X * .25, .95, Z * .25); const c = a.clone().lerp(b, t * (.6 + k() * .4)); K.push(c.r, c.g, c.b); } } for (let j = 0; j < 3; j++) { const v = o + j * 2; ix.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(ix); return g; };
// heather out of cut-out cards: every stalk is two crossed sprays, green below and purple above. About 400 triangles, for the wide land.
export function heatherCards(seed, n = 50, cols = [0x71395c, 0xa8698a]) {
  const k = mulberry(seed), quads = [], g1 = C(0x3d5226), g2 = C(0x5d6c34), a = C(cols[0]), b = C(cols[1]), v3 = (x, y, z) => new THREE.Vector3(x, y, z);
  for (let i = 0; i < n; i++) {
    const an = i * 2.4 + k() * .5, d = Math.sqrt(i / n), L = .4 + (1 - d) * .24 + k() * .16, base = v3(Math.cos(an) * d * .16, -.03, Math.sin(an) * d * .16), dir = v3(Math.cos(an) * d * .75, 1, Math.sin(an) * d * .75).normalize(), side = v3(-Math.sin(an + k()), 0, Math.cos(an + k())), l = .8 + k() * .4, hi = a.clone().lerp(b, k()), lo = g1.clone().lerp(g2, k());
    for (let c = 0; c < 2; c++) { const s = c ? side.clone().cross(dir) : side, w = (.04 + k() * .02) * (n < 40 ? 1.25 : 1), at = (u, v) => base.clone().addScaledVector(dir, u * L).addScaledVector(s, v * w).toArray(), nn = v3(dir.x * 1.2, .8, dir.z * 1.2).normalize().toArray();
      for (const [u0, u1, c0, c1, l0, l1] of [[0, .34, lo, hi, .6, .8], [.34, 1, hi, hi, .75, 1.05]]) { const e0 = [c0.r * l0 * l, c0.g * l0 * l, c0.b * l0 * l], e1 = [c1.r * l1 * l, c1.g * l1 * l, c1.b * l1 * l]; quads.push({ p: [at(u0, -1), at(u1, -1), at(u1, 1), at(u0, 1)], n: [nn, nn, nn, nn], c: [e0, e1, e1, e0], uv: [[u0, 0], [u1, 0], [u1, 1], [u0, 1]] }); } }
  }
  return firCards(quads);
}
