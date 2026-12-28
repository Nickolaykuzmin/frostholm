// Tools for the shapes of creatures: painted lofts, big locks of fur (also leaves, feathers, scales and torn cloth), straps and small brass things.
import * as THREE from 'three';
import { loft, tube, strap, SM } from './actors.js';

export const PI = Math.PI, S = Math.sin, K = Math.cos, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, bell = (x, m, w) => Math.exp(-(((x - m) / w) ** 2)), lerp = (a, b, k) => a + (b - a) * k;
const hue = {}; export const col = c => c.isColor ? c : hue[c] ||= new THREE.Color(c), mixC = (a, b, t) => col(a).clone().lerp(col(b), clamp(t)), dim = (c, k) => col(c).clone().multiplyScalar(k);
let seed = 1; export const sow = n => { const k = seed; seed = n; return k; }, rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, rr = (a, b) => a + (b - a) * rnd(); // the same creature is always built the same way
export const GOLD = 0xd9a24a, HIDE = 0x5f412d;
// c: a colour or a function (x, y, z, ny) => colour
export function paint(g, c) {
  const p = g.attributes.position, n = g.attributes.normal, a = new Float32Array(p.count * 3), f = typeof c === 'function' ? c : null, one = f ? null : col(c);
  for (let i = 0; i < p.count; i++) { const q = one || col(f(p.getX(i), p.getY(i), p.getZ(i), n.getY(i))); a[i * 3] = q.r; a[i * 3 + 1] = q.g; a[i * 3 + 2] = q.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
export const PM = (t, o = {}) => SM(0xffffff, { t, roughness: .9, vertexColors: true, ...o });
// a loft lying along z, from the tail to the nose: rings [z, rx, ry, y, squareness]; move(v, t) shifts a finished point {x, y, z}
export function along(rings, o = {}) {
  const v = { x: 0, y: 0, z: 0 }, { move, ...rest } = o;
  return loft(rings.map(([z, rx, ry, y = 0, e = 2]) => [z, rx, ry ?? rx, 0, -y, e]), { cap: true, seg: 22, ...rest, shift: move ? (p, a, t) => { v.x = p[0]; v.z = p[1]; v.y = -p[2]; move(v, t); p[0] = v.x; p[1] = v.z; p[2] = -v.y; } : null }).rotateX(PI / 2);
}
export const girth = (R, z) => { let i = 0; while (i < R.length - 2 && R[i + 1][0] < z) i++; const a = R[i], b = R[i + 1], t = clamp((z - a[0]) / (b[0] - a[0])); return [0, 1, 2, 3, 4].map(k => (a[k] || 0) + ((b[k] || 0) - (a[k] || 0)) * t); }; // [z, rx, ry, y] of a body at z
// a swelling on both sides of a body: a shoulder, a haunch, a cheek
export const swell = (v, y, z, ry, rz, k) => { const w = Math.exp(-(((v.y - y) / ry) ** 2) - ((v.z - z) / rz) ** 2); v.x += Math.sign(v.x) * k * w * Math.min(1, Math.abs(v.x) * 8); };
// turned and moved in place, so that small parts need no joint of their own
const E = new THREE.Euler(), M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), P3 = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
export const place = (g, x, y, z, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(M4.compose(P3.set(x, y, z), Q4.setFromEuler(E.set(rx, ry, rz, 'YXZ')), ONE));
// a sheet: f(u, v) => [x, y, z]
export function grid(nu, nv, f) {
  const P = [], uv = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { P.push(...f(i / nu, j / nv)); uv.push(i / nu, j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
// spikes: [x, y, z, dx, dy, dz, length, radius, sag]
export function tufts(list) {
  const P = [], ix = [], d = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), sd = new THREE.Vector3(1, 0, 0);
  for (const [x, y, z, dx, dy, dz, l, r, sag = .25] of list) {
    d.set(dx, dy, dz).normalize(); a.crossVectors(d, Math.abs(d.y) > .9 ? sd : up).normalize(); b.crossVectors(a, d); const o = P.length / 3;
    for (const [t, k] of [[0, 1], [.45, .75]]) for (let j = 0; j < 4; j++) { const q = j * PI / 2, u = S(q) * r * k, v = K(q) * r * k * .6; P.push(x + d.x * l * t + a.x * u + b.x * v, y + d.y * l * t + a.y * u + b.y * v - sag * l * t * t, z + d.z * l * t + a.z * u + b.z * v); }
    P.push(x + d.x * l, y + d.y * l - sag * l, z + d.z * l);
    for (let j = 0; j < 4; j++) { const n = (j + 1) % 4; ix.push(o + j, o + 4 + j, o + n, o + n, o + 4 + j, o + 4 + n, o + 4 + j, o + 8, o + 4 + n); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
// a pointed ear: flat, hollow in front, standing along +y
export const leaf = (w, h, d = .3) => loft([[0, w * .55, w * d], [h * .3, w, w * d], [h * .65, w * .7, w * d * .8], [h, .004, .004]], { seg: 10, cap: true, shift: (p, a) => { if (K(a) > 0) p[2] -= w * d * 1.5 * K(a); } });
export const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1, n = 9) => new THREE.SphereGeometry(r, n, Math.round(n * .7)).scale(sx, sy, sz).translate(x, y, z);
export const slab = (w, h, d) => { const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0) p.setXY(i, p.getX(i) - Math.sign(p.getX(i)) * Math.min(w, h) * .09, p.getY(i) - Math.sign(p.getY(i)) * Math.min(w, h) * .09); g.computeVertexNormals(); return g; }; // a plate with a slanted edge

// ---------- locks: broad blades with a ridge, dark at the root, pale at the tip, one side lit more than the other like a brush stroke ----------
// Lit the same from both sides, so a lock never turns black. A clone keeps the patch: every creature flashes on its own.
export function lockMat(o = {}) {
  const make = () => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88, side: THREE.DoubleSide, ...o }); m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); }; m.customProgramCacheKey = () => 'locks'; m.clone = () => { const c = make(); c.color.copy(m.color); c.emissive.copy(m.emissive); return c; }; return m; };
  return make();
}
// list: [x, y, z, normal x 3, direction x 3, length, half width, lift, curl]; c and tip: colours or functions of the root point
export function locks(list, { c, tip = null, root = .5, seg = 3, vary = .3, lobe = 0 } = {}) {
  const P = [], N = [], C = [], ix = [], D = new THREE.Vector3(), U = new THREE.Vector3(), R = new THREE.Vector3(), a = new THREE.Color(), b = new THREE.Color(), q = new THREE.Color(), pick = (f, L) => col(typeof f === 'function' ? f(L[0], L[1], L[2]) : f);
  for (const L of list) {
    const [x, y, z, nx, ny, nz, dx, dy, dz, l, w, lift = .2, curl = 0] = L; D.set(dx, dy, dz).normalize(); U.set(nx, ny, nz); U.addScaledVector(D, -U.dot(D)); if (U.lengthSq() < 1e-4) U.set(0, 0, 1).addScaledVector(D, -D.z); U.normalize(); R.crossVectors(D, U);
    const k = 1 - vary / 2 + rnd() * vary, o = P.length / 3; q.copy(pick(c, L)); a.copy(q).multiplyScalar(root * k); if (tip) b.copy(pick(tip, L)); else b.copy(q).lerp(col(0xf4ead8), .2); b.multiplyScalar(k);
    for (let j = 0; j <= seg; j++) {
      const u = j / seg, wd = w * S(PI * Math.min(1, .22 + u * .78)) ** .7 * (1 - u ** 5) * (lobe && j && j < seg ? 1 + lobe * (j % 2 ? 1 : -1) : 1), h = l * (.1 * S(PI * u) + lift * u + curl * u ** 3) - .012; q.copy(a).lerp(b, ss(-.1, .8, u));
      for (const f of [-1, -.001, .001, 1]) { const e = Math.abs(f) > .5, g = f < 0 ? .84 : 1.1, m = e ? h - wd * .42 : h, r = e ? f * wd : 0, s = f < 0 ? -.62 : .62; P.push(x + D.x * l * u + U.x * m + R.x * r, y + D.y * l * u + U.y * m + R.y * r, z + D.z * l * u + U.z * m + R.z * r); N.push(U.x * .8 + R.x * s + D.x * .2, U.y * .8 + R.y * s + D.y * .2, U.z * .8 + R.z * s + D.z * .2); C.push(q.r * g, q.g * g, q.b * g); }
    }
    for (let j = 0; j < seg; j++) for (const f of [0, 2]) { const v = o + j * 4 + f; ix.push(v, v + 4, v + 1, v + 1, v + 4, v + 5); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(ix); return g;
}
// rows of locks over a body that lies along z: they follow its shape back and down the sides. a: angle from the spine
const pa = new THREE.Vector3(), pb = new THREE.Vector3(), pc = new THREE.Vector3();
export function overBody(R, move, { z0, z1, dz, w, l, a0 = 0, a1 = 2.5, lift = .16, curl = 0, down = .5, up = 0, grow = null }) {
  const T = [], end = R[0][0], at = (a, z, o) => { const [, rx, ry, y] = girth(R, Math.max(end, z)); o.x = S(a) * rx; o.y = y + K(a) * ry; o.z = Math.max(end, z); move?.(o, 0); return o; }; let row = 0;
  for (let z = z0; z <= z1 + 1e-6; z += dz, row++) { const [, rx, ry] = girth(R, z), n = Math.max(3, Math.round(a1 * (rx + ry) / (w * 1.5)));
    for (let i = 0; i < n; i++) { const a = -a1 + (i + .25 + (row % 2) * .5 + rr(-.18, .18)) / n * 2 * a1; if (Math.abs(a) < a0) continue; const s = S(a), g = grow ? grow(z, a) : 1, q = z + rr(-.25, .25) * dz; if (g <= 0) continue; at(a, q, pa); const x = pa.x, y = pa.y, e = Math.min(.12, l * .55); at(a, q - e, pb).sub(pa); if (pb.length() < e * .4) pb.set(0, 0, -1); pb.normalize(); at(a + .06, q, pc); pc.sub(at(a - .06, q, pa)).normalize(); const nx = -pc.y * pb.z + pc.z * pb.y, ny = -pc.z * pb.x + pc.x * pb.z, nz = -pc.x * pb.y + pc.y * pb.x, f = nx * s + ny * K(a) < 0 ? -1 : 1, t = down * s + rr(-.12, .12);
      T.push([x, y, q, nx * f, ny * f, nz * f, pb.x + pc.x * t, pb.y + pc.y * t + up * Math.max(0, K(a)), pb.z + pc.z * t, l * g * rr(.85, 1.2), w * rr(.85, 1.15) * Math.sqrt(g), lift, curl]); } }
  return T;
}
// rows of locks round a limb or a trunk that stands along y: rings [y, rx, rz, x, z], they hang down. arc: from, to (0 looks forward)
export function overRings(rings, { y0, y1, dy, w, l, arc = [0, PI * 2], lift = .14, curl = 0, out = .06, grow = null, jag = .2 }) {
  const R = rings[0][0] > rings[rings.length - 1][0] ? rings.slice().reverse() : rings, T = []; let row = 0;
  for (let y = y0; y <= y1 + 1e-6; y += dy, row++) { const [, rx, rz, x0, z0] = girth(R, y), e = Math.min(.12, l * .5), [, qx, qz, u0, w0] = girth(R, Math.max(R[0][0], y - e)), full = arc[1] - arc[0] > 6.2, n = Math.max(3, Math.round((arc[1] - arc[0]) * (rx + rz) / 2 / (w * 1.5)));
    for (let i = 0; i < n; i++) { const a = arc[0] + (i + (full ? 0 : .25) + (row % 2) * .5 + rr(-.15, .15)) / n * (arc[1] - arc[0]), s = S(a), k = K(a), g = grow ? grow(y, a) : 1; if (g <= 0) continue; T.push([x0 + s * rx, y + rr(-jag, jag) * dy, z0 + k * rz, s, .1, k, s * (out + (qx - rx) / e) + (u0 - x0) / e + rr(-.08, .08), -1, k * (out + (qz - rz) / e) + (w0 - z0) / e, l * g * rr(.85, 1.2), w * rr(.85, 1.15), lift, curl]); } }
  return T;
}
// a collar of fur: rows { y, rx, rz, z, n, down, k } from the outer to the inner one; gap = half of the opening in front
export function ruff(rows, { l, w, gap = 0, lift = .12 }) {
  const T = []; rows.forEach((r, ri) => { for (let i = 0; i < r.n; i++) { const t = (i + .5 * (ri % 2) + rr(-.17, .17)) / r.n, a = gap + t * (PI * 2 - gap * 2), s = S(a), k = K(a), d = r.down; T.push([s * r.rx, r.y + rr(-.006, .006), k * r.rz + (r.z || 0), s * S(d), K(d), k * S(d), s * K(d) + k * rr(-.17, .17), -S(d), k * K(d) - s * rr(-.17, .17), l * (r.k || 1) * rr(.85, 1.25), w * rr(.85, 1.2), lift]); } }); return T;
}
// ---------- small things ----------
// a flat band through points [x, y, z, nx, ny, nz], its face looks away from the body
export const band = (pts, w, th = .014) => strap(pts, w, th);
export const buckle = (w, h, t = .018) => { const L = []; for (const s of [-1, 1]) { L.push(slab(w, t, t).translate(0, s * (h - t) / 2, 0), slab(t, h, t).translate(s * (w - t) / 2, 0, 0)); } L.push(slab(w * .62, t * .7, t).translate(w * .12, 0, .004)); return L; };
export const disc = r => [new THREE.CylinderGeometry(r * .92, r, r * .3, 18).rotateX(PI / 2), new THREE.TorusGeometry(r * .82, r * .13, 5, 18).translate(0, 0, r * .16), new THREE.ConeGeometry(r * .5, r * .24, 5).rotateX(PI / 2).translate(0, 0, r * .24)]; // a round clasp, it looks along +z
// a jagged line of light: a few points, thin at both ends
export const crack = (pts, r) => tube(pts, [r * .25, r, r * .8, r, r * .2], { n: Math.max(6, pts.length * 3), seg: 4 });
// an eye that lies deep under the brow: dark socket, a narrow bright slit, a heavy lid. s: side, k: size
export function deepEye(add, eye, mk, parent, s, x, y, z, yaw, k, lid, tilt = .35, pitch = 0) {
  const put = g => place(g, s * x, y, z, pitch, s * yaw, s * tilt * .6); add(put(ball(k, 0, 0, 0, 1.45, .8, .4)), 0x0c0909, parent);
  mk(put(ball(k, 0, -k * .06, k * .2, 1.12, .56, .34)), eye, 0, 0, 0, parent); if (lid !== null) add(put(ball(k, 0, k * .74, k * .12, 1.75, .5, .7)), lid, parent);
}
