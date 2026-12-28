// Procedural low-poly models for the player, enemies and bosses + their animation.
import * as THREE from 'three';
import { refine } from './timber.js';
import { detail, addFur, copyFur } from './detail.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { quadruped, people, crawler, giant, soft, toad, hydra, serpent } from './beasts.js';
export { loft, tube, strap, SM, mk, pivot, glowMat }; // for beasts.js

const M = (color, o = {}) => detail(new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: .85, ...o }), 'rock', { s: .6, bump: .04 });
const glowC = {}, glowMat = (hex, k = 6) => glowC[hex + '_' + k] ||= new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) });
function box(w, h, d, mat, x = 0, y = 0, z = 0, parent) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = true; parent?.add(m); return m; }
function sph(r, mat, x = 0, y = 0, z = 0, parent, ws = 10, hs = 8) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), mat); m.position.set(x, y, z); m.castShadow = true; parent?.add(m); return m; }
function cyl(a, b, h, mat, x = 0, y = 0, z = 0, parent, s = 8) { const m = new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, s), mat); m.position.set(x, y, z); m.castShadow = true; parent?.add(m); return m; }
function pivot(parent, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }

// smooth-shaded materials for the detailed models
// t = surface pattern; metals get reflections instead
const LOOKS = {
  cloth: { s: 2.9, bump: .0018, amt: .7, rim: .5 }, leather: { s: 3.6, bump: .0014, amt: .7, rim: .45 }, skin: { s: 1.4, bump: .0004, amt: .45, rim: .3 }, wood: { s: 1.6, bump: .004, rim: .2 },
  hide: { s: 1.1, bump: .003, rim: .5 }, hair: { s: 2.4, bump: .004, amt: .75, rim: .45 }, scale: { s: .8, bump: .014, rim: .4 }, bone: { s: 1.2, bump: .002, amt: .55, rim: .3 }, wet: { s: .9, bump: .006, amt: .7, rim: .35, env: .5 }, pelt: { s: 3.2, bump: .003, amt: .42, rim: .5 }, metal: { s: 2, bump: .0003, amt: .5, rim: .1, env: 1.1 },
};
const PATN = { hair: 'bark', pelt: 'bark', hide: 'cloth', bone: 'rock', wet: 'leather', metal: 'skin' };
let smCache = null; // while one creature is being built, equal materials are shared so its parts can be merged
const SM = (color, o = {}) => { if (!smCache) return newSM(color, o); const key = color + JSON.stringify(o); return smCache[key] ||= newSM(color, o); };
const newSM = (color, { t = 'leather', ...o }) => { const k = o.metalness > .3 ? 'metal' : t; return detail(new THREE.MeshStandardMaterial({ color, roughness: .75, ...o }), PATN[k] || k, LOOKS[k]); };
// Joins the parts of each joint that share a material into one mesh: many small details, few draw calls. `keep` = meshes the game touches later.
function bake(root, keep) {
  const groups = []; root.traverse(o => { if (!o.isMesh) groups.push(o); });
  for (const g of groups) {
    if (g.isLOD) continue; const by = new Map();
    for (const o of g.children) if (o.isMesh && !o.isInstancedMesh && !o.children.length && o.visible && !Array.isArray(o.material) && !keep.has(o)) { const k = o.material.uuid + o.castShadow; if (!by.has(k)) by.set(k, []); by.get(k).push(o); }
    for (const list of by.values()) {
      if (list.length < 2) continue;
      const geos = list.map(o => {
        o.updateMatrix(); const q = o.geometry.clone(); q.morphAttributes = {}; q.clearGroups(); for (const a in q.attributes) if (!['position', 'normal', 'uv'].includes(a) && !(a === 'color' && o.material.vertexColors)) q.deleteAttribute(a);
        if (!q.index) q.setIndex([...Array(q.attributes.position.count).keys()]); return q.applyMatrix4(o.matrix);
      });
      if (geos.some(q => !q.attributes.uv)) geos.forEach(q => q.deleteAttribute('uv'));
      const geo = mergeGeometries(geos); if (!geo) continue;
      const m = new THREE.Mesh(geo, list[0].material); m.castShadow = list[0].castShadow; for (const o of list) g.remove(o); g.add(m);
    }
  }
}
function mk(geo, mat, x = 0, y = 0, z = 0, parent) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent?.add(m); return m; }
const capsule = (r, l, seg = 12) => new THREE.CapsuleGeometry(r, l, 4, seg);

// ---------- weapons ----------
function weaponModels(parent) {
  const metal = SM(0xc3cad2, { metalness: .85, roughness: .3 }), wood = SM(0x6b4a2f, { roughness: .85, t: 'wood' }), leather = SM(0x3a2a1a, { roughness: .9 }), gold = SM(0xd9a441, { metalness: .9, roughness: .3 });
  const W = {};
  const g = (k) => { W[k] = pivot(parent, 0, 0, 0); W[k].rotation.x = -1.15; return W[k]; }; // `parent` is the hand: turning it is the wrist
  { const w = g('club'); mk(new THREE.CylinderGeometry(.035, .045, .6, 8).rotateX(Math.PI / 2), wood, 0, 0, .2, w); const h = mk(new THREE.CylinderGeometry(.09, .14, .5, 10).rotateX(Math.PI / 2), wood.clone(), 0, 0, .7, w); w.userData.head = h; for (let k = 0; k < 5; k++) mk(new THREE.ConeGeometry(.03, .09, 5), metal, Math.cos(k * 1.26) * .12, Math.sin(k * 1.26) * .12, .75, w).rotation.z = k * 1.26 - Math.PI / 2; }
  { const w = g('axe'); mk(new THREE.CylinderGeometry(.03, .035, 1.05, 8).rotateX(Math.PI / 2), wood, 0, 0, .42, w); const hd = new THREE.Shape(); hd.moveTo(0, -.05); hd.quadraticCurveTo(.12, -.2, .1, -.32); hd.quadraticCurveTo(.22, -.12, .22, .14); hd.quadraticCurveTo(.12, .1, 0, .07); hd.lineTo(0, -.05); const geo = new THREE.ExtrudeGeometry(hd, { depth: .03, bevelEnabled: false }); geo.rotateY(Math.PI / 2); w.userData.head = mk(geo, SM(0x8a8a86, { metalness: .7, roughness: .4 }), -.015, .05, .82, w); w.userData.head.rotation.x = Math.PI / 2; mk(new THREE.TorusGeometry(.035, .012, 6, 10), leather, 0, 0, .1, w); }
  { const w = g('pick'); mk(new THREE.CylinderGeometry(.03, .035, 1.05, 8).rotateX(Math.PI / 2), wood, 0, 0, .42, w); const h = mk(new THREE.CylinderGeometry(.02, .05, .75, 8), metal.clone(), 0, 0, .9, w); h.rotation.x = 0; w.userData.head = h; }
  { const w = g('sword'); mk(new THREE.CylinderGeometry(.03, .03, .22, 8).rotateX(Math.PI / 2), leather, 0, 0, .04, w); mk(new THREE.SphereGeometry(.05, 10, 8), gold, 0, 0, -.09, w); mk(new THREE.BoxGeometry(.32, .045, .06), gold, 0, 0, .17, w);
    const bg = new THREE.BoxGeometry(.075, .018, .95, 1, 1, 4); bg.translate(0, 0, .67); const bp = bg.attributes.position; for (let i = 0; i < bp.count; i++) if (bp.getZ(i) > 1.1) bp.setX(i, 0); bg.computeVertexNormals();
    w.userData.blade = mk(bg, metal.clone(), 0, 0, 0, w); mk(new THREE.BoxGeometry(.015, .022, .75), SM(0x8a9098, { metalness: .8 }), 0, 0, .6, w); }
  { const w = g('spear'); mk(new THREE.CylinderGeometry(.024, .03, 2, 8).rotateX(Math.PI / 2), wood, 0, 0, .55, w); w.userData.head = mk(new THREE.ConeGeometry(.075, .36, 4).rotateX(Math.PI / 2), metal.clone(), 0, 0, 1.7, w); mk(new THREE.CylinderGeometry(.04, .04, .14, 8).rotateX(Math.PI / 2), leather, 0, 0, 1.48, w); }
  { const w = g('bow'); w.rotation.set(-.2, 0, 0); const arc = mk(new THREE.TorusGeometry(.62, .028, 6, 20, Math.PI * .8), wood.clone(), 0, 0, .12, w); arc.rotation.set(0, Math.PI / 2, Math.PI / 2 + Math.PI * .1); w.userData.head = arc;
    mk(new THREE.CylinderGeometry(.006, .006, 1.18, 4), SM(0xeeeeee), 0, 0, -.06, w); mk(new THREE.CylinderGeometry(.035, .035, .16, 8), leather, 0, 0, .1, w); }
  { const w = g('rod'); mk(new THREE.CylinderGeometry(.012, .03, 1.9, 6).rotateX(Math.PI / 2), wood, 0, 0, .8, w); mk(new THREE.TorusGeometry(.05, .012, 6, 10), metal, 0, -.04, .15, w); w.userData.tip = pivot(w, 0, 0, 1.75); }
  for (const k in W) W[k].visible = false;
  return W;
}

// ---------- player viking (smooth, detailed) ----------
function shieldTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d');
  c.fillStyle = '#e6d6b0'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#8a2a22';
  for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(128, 128); c.arc(128, 128, 130, k * Math.PI / 2, k * Math.PI / 2 + Math.PI / 4); c.fill(); }
  c.strokeStyle = 'rgba(60,40,20,.35)'; c.lineWidth = 3; for (let x = 0; x < 256; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 256); c.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// ---------- shapes for the hero ----------
const S3 = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
// A smooth body part: elliptic rings [y, rx, rz, x, z, squareness] joined from the bottom up. Angle 0 looks forward (+z).
// fold(angle, t, y) swells or narrows the surface, shift(p, angle, t) moves a finished point, arc: only a part of the way round
function loft(rings, { seg = 20, sub = 3, fold = null, shift = null, arc = null, cap = false } = {}) {
  if (rings[0][0] > rings[rings.length - 1][0]) rings = rings.slice().reverse();
  rings = rings.map(r => [r[0], r[1], r[2] ?? r[1], r[3] || 0, r[4] || 0, r[5] || 2]);
  const R = [], n = rings.length; if (cap) R.push([rings[0][0], 0, 0, rings[0][3], rings[0][4], 2]);
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < sub; k++) { const a = rings[Math.max(0, i - 1)], b = rings[i], c = rings[i + 1], d = rings[Math.min(n - 1, i + 2)]; R.push(b.map((_, j) => j === 1 || j === 2 ? Math.max(.001, cr(a[j], b[j], c[j], d[j], k / sub)) : cr(a[j], b[j], c[j], d[j], k / sub))); }
  R.push(rings[n - 1]); if (cap) R.push([rings[n - 1][0], 0, 0, rings[n - 1][3], rings[n - 1][4], 2]);
  const P = [], uv = [], ix = [], [a0, a1] = arc || [0, Math.PI * 2], y0 = rings[0][0], yr = rings[n - 1][0] - y0 || 1;
  R.forEach(([y, rx, rz, x, z, e]) => { for (let j = 0; j <= seg; j++) {
    const a = a0 + (a1 - a0) * j / seg, s = Math.sin(a), c = Math.cos(a), t = (y - y0) / yr, k = 1 + (fold ? fold(a, t, y) : 0), q = v => Math.sign(v) * Math.abs(v) ** (2 / e), p = [x + q(s) * rx * k, y, z + q(c) * rz * k]; if (shift) shift(p, a, t); P.push(...p); uv.push(j / seg, t);
  } });
  for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, u = a + seg + 1; ix.push(a, a + 1, u, a + 1, u + 1, u); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  if (!arc) { const N = g.attributes.normal; for (let i = 0; i < R.length; i++) { const a = i * (seg + 1), b = a + seg, v = new THREE.Vector3(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } }
  return g;
}
// A tube through points, its thickness follows `rad` (list or number)
function tube(pts, rad, { n = 12, seg = 7, flat = 1 } = {}) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(c, n, 1, seg), p = g.attributes.position, o = new THREE.Vector3(), L = Array.isArray(rad) ? rad : [rad, rad];
  for (let i = 0; i <= n; i++) { const t = i / n, k = t * (L.length - 1), a = Math.min(L.length - 2, Math.floor(k)), r = L[a] + (L[a + 1] - L[a]) * (k - a); c.getPointAt(t, o); for (let j = 0; j <= seg; j++) { const q = i * (seg + 1) + j; p.setXYZ(q, o.x + (p.getX(q) - o.x) * r, o.y + (p.getY(q) - o.y) * r, o.z + (p.getZ(q) - o.z) * r * flat); } }
  g.computeVertexNormals(); return g;
}
// A flat strap: points [x, y, z, nx, ny, nz] with the direction away from the body
function strap(pts, w, th = .012) {
  const P = [], ix = [], a = new THREE.Vector3(), t = new THREE.Vector3(), nn = new THREE.Vector3(), b = new THREE.Vector3(), k = pts.length;
  pts.forEach((p, i) => { const u = pts[Math.max(0, i - 1)], v = pts[Math.min(k - 1, i + 1)]; t.set(v[0] - u[0], v[1] - u[1], v[2] - u[2]).normalize(); nn.set(p[3], p[4], p[5]).normalize(); b.copy(t).cross(nn).normalize(); for (const [e, f] of [[-1, 0], [-.86, 1], [.86, 1], [1, 0]]) { a.set(p[0], p[1], p[2]).addScaledVector(b, e * w / 2).addScaledVector(nn, f * th); P.push(a.x, a.y, a.z); } });
  for (let i = 0; i < k - 1; i++) for (let j = 0; j < 3; j++) { const q = i * 4 + j; ix.push(q, q + 4, q + 1, q + 1, q + 4, q + 5); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(ix); g = g.toNonIndexed(); g.computeVertexNormals(); return g;
}
const brick = (w, h, d, e = 5) => loft([[-h / 2, w * .43, d * .4, 0, 0, e], [-h * .4, w * .5, d * .5, 0, 0, e], [h * .4, w * .5, d * .5, 0, 0, e], [h / 2, w * .43, d * .4, 0, 0, e]], { seg: 20, sub: 1, cap: true });
let hemTex = null;
function hemTexture() { // the woven border of the coat
  if (hemTex) return hemTex; const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const c = cv.getContext('2d'); c.fillStyle = '#6f2a1f'; c.fillRect(0, 0, 128, 64); c.fillStyle = '#2b1a14'; c.fillRect(0, 0, 128, 7); c.fillRect(0, 57, 128, 7);
  c.strokeStyle = '#d9a45c'; c.lineWidth = 7; c.lineJoin = 'miter'; c.beginPath(); for (let i = -1; i < 6; i++) { c.lineTo(i * 32, 48); c.lineTo(i * 32 + 16, 17); } c.stroke(); c.fillStyle = '#d9a45c'; for (let i = 0; i < 4; i++) { c.save(); c.translate(i * 32 + 32, 23); c.rotate(.785); c.fillRect(-4, -4, 8, 8); c.restore(); }
  hemTex = new THREE.CanvasTexture(cv); hemTex.wrapS = hemTex.wrapT = THREE.RepeatWrapping; hemTex.repeat.set(9, 1); hemTex.colorSpace = THREE.SRGBColorSpace; hemTex.anisotropy = 4; return hemTex;
}
export function makePlayerModel() {
  const g = new THREE.Group(), PI = Math.PI;
  const skin = SM(0xf0c4a6, { roughness: .6, t: 'skin' }), hair = SM(0x9a5a26, { roughness: .8, t: 'hair' }), tunic = SM(0x7a2a22, { roughness: .95, t: 'cloth' }), wool = SM(0x4a4038, { roughness: 1, t: 'cloth', side: THREE.DoubleSide });
  const leather = SM(0x5a3a22, { roughness: .8 }), dark = SM(0x33241a, { roughness: .85 }), saddle = SM(0x7d4a2a, { roughness: .75 }), metal = SM(0xc3cad2, { metalness: .85, roughness: .3 }), dmetal = SM(0x6a6f76, { metalness: .8, roughness: .45 });
  const gold = SM(0xc9973f, { metalness: .9, roughness: .35 }), fur = SM(0xa8937a, { roughness: 1, t: 'hide', side: THREE.DoubleSide }), horn = SM(0xe6d8b6, { roughness: .5, t: 'bone' }), eyeW = SM(0xe9e4da, { roughness: .3, t: 'skin' }), eyeM = SM(0x2c3a40, { roughness: .2 }), lip = SM(0xa8604e, { roughness: .6, t: 'skin' });
  const canvas = SM(0xa8916c, { roughness: 1, t: 'cloth' }), bootM = SM(0x5a3a22, { roughness: .8 }), plate = SM(0x6e4426, { roughness: .75 }), amuM = SM(0xddcfae, { metalness: .5, roughness: .4 });
  const hem = new THREE.MeshStandardMaterial({ map: hemTexture(), roughness: .95, side: THREE.DoubleSide }); tunic.side = THREE.DoubleSide;
  const body = pivot(g, 0, 0, 0), hip = pivot(body, 0, 1.06, 0), upper = pivot(hip, 0, -1.06, 0); // the upper body turns and leans at the waist
  const folds = (n, k, sd = 0) => (a, t) => k * (Math.sin(a * n + t * 5 + sd) * .6 + Math.sin(a * 3 - t * 11 + sd * 2) * .6);
  // ---- legs: loose trousers tucked into fur-topped boots bound with cords
  const knees = [], elbows = [], furs = [];
  const legs = [-1, 1].map(s => {
    const p = pivot(body, s * .115, 1.06, 0); p.rotation.z = s * .055;
    mk(loft([[.07, .07, .09], [-.04, .098, .118], [-.2, .106, .122], [-.36, .098, .108], [-.5, .092, .098], [-.56, .07, .075]], { seg: 18, fold: folds(5, .035, s) }), wool, 0, 0, 0, p);
    const q = pivot(p, 0, -.49, 0); knees.push(q);
    mk(loft([[.06, .07, .076, 0, .005], [0, .093, .1, 0, .006], [-.09, .1, .102, 0, -.006], [-.17, .088, .09, 0, -.01]], { seg: 18, fold: folds(6, .04, s + 2) }), wool, 0, 0, 0, q);
    mk(loft([[-.12, .092, .098, 0, -.008], [-.22, .088, .098, 0, -.014], [-.34, .07, .078, 0, -.008], [-.44, .063, .075, 0, .004], [-.5, .068, .09, 0, .016]], { seg: 18, fold: (a, t) => .025 * Math.sin(t * 34 + Math.sin(a) * 2) * S3(.5, .1, t) }), bootM, 0, 0, 0, q);
    mk(loft([[-.105, .036, .032, 0, -.012], [-.075, .064, .056, 0, -.005], [.02, .064, .062, 0, .006], [.12, .072, .042, 0, -.014], [.19, .06, .032, 0, -.022], [.228, .03, .018, 0, -.03]], { seg: 14, cap: true }).rotateX(PI / 2).scale(1, 1, 1), bootM, 0, -.512, .015, q);
    mk(loft([[-.1, .042, .012], [-.05, .066, .013], [.06, .064, .013], [.14, .076, .013], [.195, .058, .013], [.222, .028, .012]], { seg: 14, cap: true, sub: 2 }).rotateX(PI / 2), dark, 0, -.558, .015, q);
    for (let k = 0; k < 4; k++) for (const e of [-1, 1]) { const y = -.24 - k * .062, r = .091 - k * .0062; mk(new THREE.TorusGeometry(1, .075, 5, 18).rotateX(PI / 2).scale(r, r * .8, r * 1.13), dark, 0, y, -.006 + k * .004, q).rotation.z = e * .3; }
    const cuff = mk(loft([[-.24, .086, .096, 0, -.01], [-.2, .118, .124, 0, -.01], [-.14, .124, .13, 0, -.008], [-.1, .1, .106, 0, -.006]], { seg: 16, sub: 2 }), fur, 0, 0, 0, q); furs.push([cuff, .05]);
    return p;
  });
  // ---- torso: wool coat, leather jerkin over it, belts
  const ring = [[1.0, .2, .152], [1.1, .185, .142], [1.22, .192, .147], [1.38, .235, .168, 0, .008], [1.52, .262, .178, 0, .01], [1.64, .245, .155], [1.73, .15, .112], [1.8, .088, .086]];
  const at = (a, y, off = 0) => { let i = 0; while (i < ring.length - 2 && ring[i + 1][0] < y) i++; const A = ring[i], B = ring[i + 1], k = S3(0, 1, (y - A[0]) / (B[0] - A[0])) * .4 + Math.max(0, Math.min(1, (y - A[0]) / (B[0] - A[0]))) * .6, rx = A[1] + (B[1] - A[1]) * k + off, rz = A[2] + (B[2] - A[2]) * k + off, z = (A[4] || 0) + ((B[4] || 0) - (A[4] || 0)) * k, s = Math.sin(a), c = Math.cos(a); return [s * rx, y, z + c * rz, s / rx, (A[1] - B[1]) / (B[0] - A[0]) * 2, c / rz]; };
  const path = (list, off, n = 18) => { const out = []; for (let i = 0; i <= n; i++) { const k = i / n * (list.length - 1), j = Math.min(list.length - 2, Math.floor(k)), f = k - j; out.push(at(list[j][0] + (list[j + 1][0] - list[j][0]) * f, list[j][1] + (list[j + 1][1] - list[j][1]) * f, off)); } return out; };
  mk(loft(ring, { seg: 26, fold: folds(7, .012) }), tunic, 0, 0, 0, upper);
  mk(loft([[1.7, .075, .075], [1.8, .066, .068], [1.92, .064, .068, 0, .008]], { seg: 16 }), skin, 0, 0, 0, upper);
  mk(loft([[1.735, .14, .118], [1.79, .1, .098], [1.825, .104, .102]], { seg: 20, sub: 2, fold: a => .05 * Math.sin(a * 5) }), tunic, 0, 0, 0, upper);
  mk(loft(ring.slice(1, 6).map(r => [Math.min(r[0], 1.6), r[1] + .014, r[2] + .015, 0, r[4]]), { seg: 28, fold: a => -.05 * Math.max(0, 1 - Math.abs(Math.sin(a / 2)) * 26) }), plate, 0, 0, 0, upper);
  for (let k = 0; k < 3; k++) { const y = 1.24 + k * .115; mk(strap(path([[-.42, y], [.42, y]], .018, 6), .034), dark, 0, 0, 0, upper); const b = at(.1, y, .034); mk(new THREE.TorusGeometry(.019, .0055, 5, 10), gold, b[0], b[1], b[2], upper); }
  for (const s of [-1, 1]) for (let k = 0; k < 7; k++) { const b = at(s * .95, 1.17 + k * .062, .02); mk(new THREE.SphereGeometry(.0085, 6, 5), gold, b[0], b[1], b[2], upper); }
  // the skirt of the coat: the front and the back half follow the legs
  const half = (front) => {
    const p = pivot(upper, 0, 1.1, 0), arc = front ? [-1.72, 1.72] : [PI - 1.72, PI + 1.72], fo = (a, t) => (1 - t) * (.055 * Math.sin(a * 11) + .035 * Math.sin(a * 5 + 1)), sh = (q, a) => { if (front) q[1] += .05 * Math.max(0, 1 - Math.abs(a) * 3) * S3(-.05, -.4, q[1]); };
    mk(loft([[.03, .196, .152], [-.07, .238, .186], [-.24, .28, .226], [-.4, .312, .26]], { seg: 30, fold: fo, shift: sh, arc }), tunic, 0, 0, 0, p);
    mk(loft([[-.33, .3, .2455], [-.395, .312, .2595]].map(r => [r[0], r[1] + .001, r[2] + .001]), { seg: 30, sub: 1, fold: (a, t) => fo(a, (t * .065 + .005) / .43) + .012, shift: sh, arc }), hem, 0, 0, 0, p);
    return p;
  };
  const skirtF = half(true), skirtB = half(false);
  const belt = (y, off, w, m, tilt = 0) => mk(strap(path(Array.from({ length: 25 }, (_, i) => { const a = i / 24 * PI * 2; return [a, y + Math.sin(a) * tilt]; }), off, 40), w, .016), m, 0, 0, 0, upper);
  belt(1.115, .02, .066, leather); belt(1.06, .04, .036, dark, .045);
  mk(brick(.092, .082, .022, 6), gold, 0, 1.115, .188, upper); mk(brick(.05, .042, .026, 6), dark, 0, 1.115, .19, upper);
  for (const [a, w] of [[1.15, .1], [-.95, .085]]) { const b = at(a, 1.03, .075), q = pivot(upper, b[0], b[1], b[2]); q.rotation.y = a; mk(brick(w, .105, .055, 4), saddle, 0, 0, 0, q); mk(brick(w * 1.06, .05, .064, 4), leather, 0, .032, .002, q); mk(new THREE.SphereGeometry(.0095, 7, 6), gold, 0, .012, .036, q); }
  { const q = pivot(upper, -.235, 1.02, -.06); q.rotation.set(.25, 0, -.12); mk(brick(.034, .2, .046, 4), dark, 0, -.06, 0, q); mk(new THREE.CylinderGeometry(.013, .015, .09, 8), saddle, 0, .085, 0, q); mk(new THREE.SphereGeometry(.018, 8, 6), gold, 0, .135, 0, q); } // a knife
  // ---- fur over the shoulders, longer on the left
  const mantle = mk(loft([[1.5, .372, .222, 0, 0, 2.5], [1.575, .386, .236, 0, 0, 2.5], [1.665, .335, .212, 0, 0, 2.3], [1.74, .215, .168], [1.8, .132, .126]], { seg: 34, fold: (a, t) => .06 * Math.sin(a * 6 + 1) * (1 - t) + .03 * Math.sin(a * 11), shift: (p, a, t) => { const l = S3(.35, 1, -Math.sin(a) * .85 - Math.cos(a) * .5), e = 1 - t; p[1] -= e * (.03 + .035 * Math.sin(a * 9) + .19 * l - .1 * S3(.55, 1, Math.cos(a))); p[2] += e * (Math.cos(a) > 0 ? -.02 : -.035); } }), fur, 0, 0, 0, upper); furs.push([mantle, .075]);
  mk(new THREE.TorusGeometry(.026, .008, 6, 14), gold, .075, 1.665, .19, upper); mk(tube([[.03, 1.67, .192], [.075, 1.655, .206], [.125, 1.65, .19]], .006, { n: 6, seg: 5 }), gold, 0, 0, 0, upper);
  // ---- backpack: canvas body, leather lid, bedroll, side pocket, rope and a cup
  const pack = pivot(upper, 0, 1.17, -.255);
  mk(brick(.33, .36, .17, 3.6), canvas, 0, -.01, 0, pack); mk(brick(.35, .13, .19, 3.4), saddle, 0, .135, -.004, pack); mk(brick(.2, .15, .06, 3.6), saddle, 0, -.07, -.1, pack); mk(brick(.21, .05, .068, 3.6), leather, 0, -.012, -.101, pack);
  for (const s of [-1, 1]) {
    mk(strap([[s * .1, .2, -.075, 0, .6, -1], [s * .1, .15, -.103, 0, .1, -1], [s * .1, .06, -.1, 0, 0, -1], [s * .1, -.04, -.09, 0, 0, -1]], .03, .01), dark, 0, 0, 0, pack); mk(new THREE.TorusGeometry(.019, .005, 5, 10), gold, s * .1, .062, -.115, pack);
    mk(strap(path([[PI + s * -.75, 1.05], [PI + s * -.85, 1.35], [PI + s * -1.0, 1.58]], .02, 8), .045, .014), leather, 0, 0, 0, upper);
    mk(strap(path([[s * 1.5, 1.6], [s * .85, 1.55], [s * .82, 1.35], [s * 1.35, 1.17]], .026, 14), .042, .014), leather, 0, 0, 0, upper);
    mk(strap(Array.from({ length: 15 }, (_, i) => { const a = i / 14 * PI * 2; return [s * .12, .275 + Math.cos(a) * .083, -.01 + Math.sin(a) * .083, 0, Math.cos(a), Math.sin(a)]; }), .028, .01), dark, 0, 0, 0, pack);
  }
  mk(loft([[-.235, .074], [-.22, .081], [.22, .081], [.235, .074]], { seg: 18, sub: 2, cap: true, fold: (a, t) => .03 * Math.sin(a * 3 + t * 9) }).rotateZ(PI / 2), wool, 0, .275, -.01, pack);
  for (const s of [-1, 1]) for (const r of [.058, .034]) mk(new THREE.TorusGeometry(r, .009, 5, 18).rotateY(PI / 2), canvas, s * .236, .275, -.01, pack);
  for (let k = 0; k < 4; k++) mk(new THREE.TorusGeometry(.062 - k * .004, .0095, 5, 18).scale(.72, 1.25, 1), canvas, .195 + k * .008, -.09, -.02, pack).rotation.y = PI / 2 - .1; // a coil of rope
  { const c = pivot(pack, -.2, -.1, -.01); mk(loft([[-.05, .038], [-.045, .043], [.04, .046], [.048, .049]], { seg: 14, sub: 1 }), dmetal, 0, 0, 0, c); mk(new THREE.CylinderGeometry(.043, .04, .012, 14), dmetal, 0, -.044, 0, c); mk(new THREE.TorusGeometry(.024, .006, 5, 12), dmetal, -.052, 0, 0, c); }
  // ---- cloak (a fur cloak item): hangs in folds from the shoulders
  const cloak = pivot(upper, 0, 1.62, -.04); cloak.visible = false;
  const cloakM = SM(0x6a5a4a, { roughness: 1, side: THREE.DoubleSide, t: 'hide' }), cl = mk(loft([[.02, .26, .16], [-.12, .345, .21], [-.5, .36, .25], [-.95, .4, .3], [-1.2, .44, .34]], { seg: 34, arc: [PI - 1.75, PI + 1.75], fold: (a, t) => (1 - t) * (.07 * Math.sin(a * 8) + .04 * Math.sin(a * 13 + 1)), shift: (p, a, t) => p[1] += (1 - t) * .03 * Math.sin(a * 17) }), cloakM, 0, 0, 0, cloak); furs.push([cl, .055]);
  // ---- head
  const head = pivot(upper, 0, 1.822, .016), HY = .165;
  const skull = (k, ws, hs, f) => { const q = new THREE.SphereGeometry(1, ws, hs), p = q.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const j = S3(.05, .95, -y), G = (cx, cy, r) => Math.exp(-((Math.abs(x) - cx) ** 2 + (y - cy) ** 2) / r) * S3(.3, .8, z), m = f ? f(x, y, z) : 0;
    let X = x * .134 * (1 - .3 * j), Y = y * .178, Z = z * (z > 0 ? .152 : .162) * (1 - (z < 0 ? .42 : .02) * j); Z += -.02 * G(.42, .1, .035) + .01 * G(.2, .34, .06) + .018 * G(0, -.86, .05) + .006 * G(.55, -.2, .04); p.setXYZ(i, X * (k + m), Y * (k + m) + HY, Z * (k + m)); } q.computeVertexNormals(); return q; };
  mk(skull(1, 34, 26), skin, 0, 0, 0, head);
  mk(tube([[0, HY + .035, .138], [0, HY - .005, .158], [0, HY - .04, .176], [0, HY - .05, .15]], [.012, .015, .021, .012], { n: 9, seg: 8 }), skin, 0, 0, 0, head);
  for (const s of [-1, 1]) {
    mk(new THREE.SphereGeometry(.015, 8, 6), skin, s * .016, HY - .046, .155, head);
    mk(new THREE.SphereGeometry(.019, 14, 10), eyeW, s * .049, HY + .014, .1165, head); mk(new THREE.SphereGeometry(.0125, 12, 9), eyeM, s * .0485, HY + .0135, .1245, head);
    mk(new THREE.SphereGeometry(.0222, 16, 7, 0, PI * 2, 0, 1.36), skin, s * .049, HY + .0155, .1158, head).rotation.x = .1; mk(new THREE.SphereGeometry(.0212, 14, 6, 0, PI * 2, 0, 1.12), skin, s * .049, HY + .0125, .1155, head).rotation.x = PI - .1;
    mk(tube([[s * .016, HY + .036, .148], [s * .048, HY + .046, .143], [s * .086, HY + .035, .116]], [.009, .0125, .005], { n: 7, seg: 6 }), hair, 0, 0, 0, head);
    const ear = mk(new THREE.SphereGeometry(.03, 10, 8), skin, s * .13, HY - .005, -.01, head); ear.scale.set(.4, 1.1, .75); ear.rotation.y = s * .35;
  }
  mk(tube([[-.034, HY - .09, .13], [0, HY - .086, .147], [.034, HY - .09, .13]], [.004, .0095, .004], { n: 8, seg: 6 }), lip, 0, 0, 0, head); mk(tube([[-.026, HY - .1, .13], [0, HY - .101, .144], [.026, HY - .1, .13]], [.004, .0095, .004], { n: 8, seg: 6 }), lip, 0, 0, 0, head);
  // hair is combed back over the skull; under the forehead line it sinks beneath the skin
  const hairCap = pivot(head, 0, 0, 0);
  mk(skull(1.07, 60, 26, (x, y, z) => { const face = S3(.12, .5, z) * S3(.62, .4, y) + S3(-.62, -.8, y) * .6; return -.24 * Math.min(1, face) + .02 * Math.sin(Math.atan2(x, y + .15) * 15) * S3(.95, .3, Math.abs(z)); }), hair, 0, 0, 0, hairCap);
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) mk(tube([[s * (.03 + k * .03), HY + .172 - k * .022, .09 - k * .012], [s * (.085 + k * .024), HY + .15 - k * .035, -.02], [s * (.09 + k * .012), HY + .05 - k * .035, -.115], [s * .025, HY - .075, -.155]], [.012, .024, .024, .014], { n: 12, seg: 6 }), hair, 0, 0, 0, hairCap);
  const braid = pivot(head, 0, HY - .06, -.165);
  mk(new THREE.SphereGeometry(.05, 12, 9), hair, 0, 0, 0, braid).scale.set(1.15, .9, .8);
  for (let k = 0; k < 15; k++) { const t = k / 14, m = mk(new THREE.SphereGeometry(.045 - .017 * t, 9, 7), hair, (k % 2 ? 1 : -1) * (.022 - .008 * t), -.03 - .031 * k, -.015 - .09 * S3(0, .4, t), braid); m.scale.set(1, .92, .85); m.rotation.z = (k % 2 ? 1 : -1) * .75; }
  for (const k of [3, 14]) mk(new THREE.CylinderGeometry(.041 - k * .001, .041 - k * .001, .026, 12), gold, 0, -.03 - .031 * k - .012, -.015 - .09 * S3(0, .4, k / 14), braid);
  mk(new THREE.ConeGeometry(.026, .09, 8).rotateX(PI), hair, 0, -.53, -.105, braid);
  // beard: strands from the cheeks to a point, moustache, two small braids
  const beard = pivot(head, 0, 0, 0);
  mk(loft([[HY + .0, .136, .06, 0, .0], [HY - .06, .131, .1, 0, .034], [HY - .125, .108, .108, 0, .048], [HY - .19, .082, .086, 0, .066], [HY - .25, .05, .056, 0, .08], [HY - .3, .014, .018, 0, .086]], { seg: 40, arc: [-1.75, 1.75], fold: (a, t) => .035 * Math.sin(a * 17 + t * 4) + .02 * Math.sin(a * 9), shift: (p, a, t) => { const f = Math.max(0, Math.cos(a * 1.15)); p[1] -= .1 * f * f * S3(.35, 1, t); } }), hair, 0, 0, 0, beard);
  for (const s of [-1, 1]) { mk(tube([[0, HY - .066, .165], [s * .034, HY - .074, .156], [s * .066, HY - .112, .13], [s * .078, HY - .165, .118]], [.012, .0165, .013, .004], { n: 10, seg: 7 }), hair, 0, 0, 0, beard); for (let k = 0; k < 4; k++) mk(new THREE.SphereGeometry(.02 - k * .002, 8, 6), hair, s * .036, HY - .245 - k * .03, .132, beard); mk(new THREE.TorusGeometry(.016, .006, 6, 10).rotateX(PI / 2), gold, s * .036, HY - .345, .132, beard); }
  // helmet: ribbed dome, brow band, nose guard, cheek plates, curved horns
  const helm = pivot(head, 0, HY, 0);
  mk(loft([[.03, .16, .184, 0, -.004], [.1, .156, .178, 0, -.004], [.16, .125, .142, 0, -.004], [.2, .07, .08, 0, -.004], [.213, .012, .014, 0, -.004]], { seg: 26, cap: true }), metal, 0, 0, 0, helm);
  mk(loft([[.012, .164, .189, 0, -.004], [.02, .17, .195, 0, -.004], [.056, .169, .194, 0, -.004], [.064, .162, .186, 0, -.004]], { seg: 28, sub: 1 }), gold, 0, 0, 0, helm);
  mk(strap(Array.from({ length: 13 }, (_, i) => { const a = -1.35 + i / 12 * 2.7; return [0, .045 + Math.cos(a) * .17, Math.sin(a) * .184 - .004, 0, Math.cos(a), Math.sin(a)]; }), .034, .012), gold, 0, 0, 0, helm);
  mk(brick(.026, .1, .014, 4), metal, 0, -.012, .186, helm); for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283 + .31; mk(new THREE.SphereGeometry(.0085, 6, 5), metal, Math.sin(a) * .171, .038, Math.cos(a) * .196 - .004, helm); }
  for (const s of [-1, 1]) { const c = mk(brick(.012, .12, .085, 3), leather, s * .148, -.045, .035, helm); c.rotation.z = s * .12; mk(new THREE.CylinderGeometry(.036, .04, .03, 12), gold, s * .165, .085, 0, helm).rotation.z = PI / 2; mk(tube([[s * .15, .085, 0], [s * .225, .095, .005], [s * .285, .155, .02], [s * .295, .245, .045], [s * .262, .315, .075]], [.034, .032, .025, .015, .003], { n: 16, seg: 10 }), horn, 0, 0, 0, helm); }
  // ---- the bone set: ribs and a breastbone tied over the leather
  const boneM = SM(0xd8d0bc, { roughness: .6, t: 'bone' }), ribs = pivot(upper, 0, 0, 0); ribs.visible = false;
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const y = 1.24 + k * .085; mk(tube(path([[s * .06, y + .02], [s * .5, y + .035], [s * 1.0, y + .005], [s * 1.5, y - .05]], .03, 10), [.016, .017, .015, .007], { n: 12, seg: 6 }), boneM, 0, 0, 0, ribs); }
  mk(tube(path([[0, 1.2], [0, 1.4], [0, 1.56]], .03, 8), [.014, .022, .018], { n: 10, seg: 6 }), boneM, 0, 0, 0, ribs);
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) mk(new THREE.ConeGeometry(.019, .12 - k * .018, 6), boneM, s * (.2 + k * .045), 1.715 - k * .022, -.01, ribs).rotation.z = -s * (.35 + k * .28);
  // ---- arms: gathered sleeve, bracer with a steel plate, fingerless glove
  const pads = [], pauld = [];
  const arm = s => {
    const a = pivot(upper, s * .272, 1.625, 0);
    mk(loft([[.055, .035, .045], [.03, .075, .082], [-.05, .088, .094], [-.18, .078, .084], [-.29, .078, .084], [-.35, .064, .068]], { seg: 18, cap: true, fold: folds(4, .04, s) }), tunic, 0, 0, 0, a);
    const q = pivot(a, 0, -.33, 0); elbows.push(q);
    mk(loft([[.05, .056, .06], [-.02, .073, .078], [-.09, .068, .072], [-.13, .058, .06]], { seg: 16, fold: folds(5, .04, s + 1) }), tunic, 0, 0, 0, q);
    const cf = mk(loft([[-.135, .056, .058], [-.115, .075, .079], [-.08, .074, .078], [-.06, .06, .064]], { seg: 14, sub: 2 }), fur, 0, 0, 0, q); furs.push([cf, .032]);
    mk(loft([[-.1, .06, .062], [-.18, .054, .056], [-.265, .043, .046]], { seg: 16 }), leather, 0, 0, .002, q);
    mk(loft([[-.12, .066, .068], [-.13, .067, .069], [-.24, .053, .055], [-.25, .049, .051]], { seg: 12, sub: 1, arc: s > 0 ? [.35, 2.75] : [-2.75, -.35] }), dmetal, 0, 0, .002, q); for (const y of [-.15, -.225]) mk(new THREE.TorusGeometry(1, .09, 5, 16).rotateX(PI / 2).scale(.062 + (y + .15) * .17, .06, .064 + (y + .15) * .17), dark, 0, y, .002, q);
    // the hand, closed around a grip
    mk(loft([[-.255, .04, .043], [-.3, .035, .05, 0, .006, 2.6], [-.355, .03, .05, 0, .014, 2.8], [-.385, .022, .04, 0, .018, 2.6]], { seg: 14, cap: true }), dark, 0, 0, 0, q);
    for (let k = 0; k < 4; k++) { const z = -.02 + k * .0245; mk(tube([[s * .016, -.36, z + .002], [s * .014, -.39, z + .004], [-s * .008, -.402, z + .006], [-s * .027, -.388, z + .006], [-s * .026, -.364, z + .004]], [.0135, .0145, .0138, .0125, .009], { n: 9, seg: 6 }), skin, 0, 0, 0, q); }
    mk(tube([[-s * .012, -.31, .045], [-s * .03, -.335, .066], [-s * .042, -.366, .06], [-s * .04, -.388, .045]], [.016, .0155, .013, .008], { n: 8, seg: 6 }), skin, 0, 0, 0, q);
    // shoulder: leather by default on the right, metal with armour
    const lames = (m, edge, big) => { const p = pivot(a, s * .012, .012, 0); p.rotation.z = s * .2; for (let k = 0; k < 3; k++) { const y = .07 - k * .06, r = .098 + k * .006 + big; mk(loft([[y, .02, .02], [y - .012, r * .72, r * .82], [y - .055, r, r * 1.08], [y - .095, r * 1.02, r * 1.1]], { seg: 16, sub: 2, arc: s > 0 ? [-.45, PI + .45] : [-PI - .45, .45] }), m, 0, 0, 0, p); mk(loft([[y - .088, r * 1.035, r * 1.115], [y - .1, r * 1.045, r * 1.125]], { seg: 16, sub: 1, arc: s > 0 ? [-.45, PI + .45] : [-PI - .45, .45] }), edge, 0, 0, 0, p); } return p; };
    const pd = lames(plate, gold, .012); pd.visible = false; pads.push(pd); if (s > 0) pauld.push(lames(saddle, dark, .004));
    return a;
  };
  const armR = arm(1), hand = pivot(elbows[0], -.012, -.368, .02), weapons = weaponModels(hand), armL = arm(-1);
  const shield = new THREE.Group(); shield.position.set(-.1, -.12, .1); shield.rotation.y = -PI / 2 + .25; elbows[1].add(shield);
  const shMat = SM(0x6a4a2a, { t: 'wood' }), face = new THREE.MeshStandardMaterial({ map: shieldTexture(), roughness: .85 });
  const disc = mk(new THREE.CylinderGeometry(.46, .46, .035, 40), [shMat, face, shMat], 0, 0, 0, shield); disc.rotation.x = PI / 2;
  const rim = mk(new THREE.TorusGeometry(.46, .024, 8, 40), dmetal, 0, 0, 0, shield);
  mk(new THREE.SphereGeometry(.105, 18, 9, 0, PI * 2, 0, PI / 2), dmetal, 0, 0, .012, shield).rotation.x = PI / 2; mk(new THREE.CylinderGeometry(.135, .14, .012, 22).rotateX(PI / 2), dmetal, 0, 0, .022, shield);
  for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; mk(new THREE.SphereGeometry(.013, 7, 5), dmetal, Math.cos(a) * .46, Math.sin(a) * .46, .024, shield); if (k % 2) mk(new THREE.SphereGeometry(.01, 6, 5), dmetal, Math.cos(a) * .12, Math.sin(a) * .12, .03, shield); }
  // the bow that waits on the back, and the amulet on the chest
  const backBow = pivot(upper, 0, 1.3, -.32); backBow.rotation.set(0, PI, .7); const bw = weaponModels(backBow); for (const k in bw) if (k !== 'bow') backBow.remove(bw[k]); bw.bow.visible = true; bw.bow.rotation.set(0, PI / 2, 0); backBow.visible = false;
  const amulet = pivot(upper, 0, 1.45, .222); mk(new THREE.CylinderGeometry(.036, .036, .014, 14).rotateX(PI / 2), amuM, 0, 0, 0, amulet); mk(new THREE.TorusGeometry(.036, .006, 6, 16), gold, 0, 0, 0, amulet); mk(tube([[-.07, .15, -.02], [-.03, .06, .004], [0, .036, 0]], .005, { n: 6, seg: 4 }), dark, 0, 0, 0, amulet); mk(tube([[.07, .15, -.02], [.03, .06, .004], [0, .036, 0]], .005, { n: 6, seg: 4 }), dark, 0, 0, 0, amulet); amulet.visible = false;
  // hand lantern: hangs from the left hand
  const lantern = pivot(elbows[1], 0, -.38, .02); lantern.rotation.x = 1.05; lantern.visible = false;
  mk(new THREE.TorusGeometry(.055, .009, 6, 16), dmetal, 0, -.045, 0, lantern); mk(new THREE.ConeGeometry(.1, .075, 8), dmetal, 0, -.125, 0, lantern);
  mk(new THREE.CylinderGeometry(.062, .062, .15, 10), glowMat(0xffb84a, 3), 0, -.235, 0, lantern).castShadow = false;
  for (let k = 0; k < 4; k++) { const a = k * PI / 2 + PI / 4; mk(new THREE.CylinderGeometry(.008, .008, .165, 5), dmetal, Math.cos(a) * .08, -.235, Math.sin(a) * .08, lantern); } mk(new THREE.CylinderGeometry(.092, .1, .03, 10), dmetal, 0, -.325, 0, lantern);
  const keep = new Set([disc, rim, bw.bow.userData.head, ...furs.map(f => f[0])]); for (const k in weapons) for (const q in weapons[k].userData) keep.add(weapons[k].userData[q]);
  g.userData = { pack, braid, backBow, backHead: bw.bow.userData.head, amulet, amuM, ribs, boneM, bootM, pads, pauld, plate, skirtF, skirtB, mantle, body, hip, head, knees, elbows, hand, legs, armR, armL, weapons, shield, lantern, cloak, cloakM, tunic, rim, shMat, skin, hair, helm, hairCap, beard };
  for (const k in weapons) weapons[k].scale.setScalar(k === 'bow' || k === 'rod' || k === 'spear' ? 1 : .94);
  bake(g, keep); for (const [m, len] of furs) addFur(m, { len });
  g.scale.setScalar(.79); // 1.8 m: rooms are 2 m high and doors 1.8 m
  return g;
}
// a piece of gear by itself, for the stands in a house: weapons point up, armour is a torso
export function gearModel(id, EQUIP) {
  const g = new THREE.Group(), e = EQUIP[id]; if (!e) return g;
  if (e.slot === 'armor') {
    const cloth = SM(e.color || 0x7a5a3a, { t: 'cloth', metalness: /_(lea|bone\d?|hunt\d?)$/.test(id) ? 0 : .45 }), trim = SM(0x3a2a1a, { roughness: .9 });
    const b = mk(capsule(.24, .34), cloth, 0, 1.12, 0, g); b.scale.set(1.1, 1, .72); const belt = mk(new THREE.CylinderGeometry(.262, .262, .08, 16), trim, 0, .92, 0, g); belt.scale.set(1.04, 1, .74);
    for (const s of [-1, 1]) mk(new THREE.SphereGeometry(.14, 12, 8), cloth, s * .27, 1.33, 0, g).scale.set(1, .75, 1);
  } else if (e.model) {
    const W = weaponModels(g), w = W[e.model]; for (const k in W) if (W[k] !== w) g.remove(W[k]);
    w.visible = true; w.rotation.set(-Math.PI / 2, 0, 0); const h = w.userData.blade || w.userData.head; if (h && e.color) h.material.color.setHex(e.color);
  }
  bake(g, new Set()); return g;
}
// what a strong foe leaves: a horned skull bound to a board
export function makeTrophy() {
  const g = new THREE.Group(), bone = SM(0xddcfae, { roughness: .55, t: 'bone' }), wood = SM(0x5a3a22, { roughness: .85, t: 'wood' }), cord = SM(0x8a2f22, { t: 'cloth' }), pit = SM(0x120d0a, { roughness: 1 });
  mk(loft([[-.3, .02, .03], [-.18, .17, .035], [.1, .23, .035], [.28, .16, .035], [.33, .04, .03]], { seg: 18, cap: true }), wood, 0, 0, -.1, g);
  mk(loft([[-.2, .05, .05, 0, .13], [-.08, .075, .08, 0, .08], [.04, .13, .12, 0, .02], [.14, .125, .12, 0, 0], [.2, .06, .07, 0, 0]], { seg: 18, cap: true }), bone, 0, 0, .02, g);
  for (const s of [-1, 1]) { mk(new THREE.SphereGeometry(.036, 10, 8), pit, s * .065, .035, .125, g).scale.set(1, .8, .6); mk(new THREE.SphereGeometry(.014, 6, 5), pit, s * .02, -.16, .195, g); mk(tube([[s * .1, .14, 0], [s * .24, .2, .02], [s * .33, .34, .03], [s * .27, .47, .08]], [.045, .04, .026, .004], { n: 14, seg: 9 }), bone, 0, 0, 0, g); mk(tube([[s * .05, -.13, .16], [s * .1, -.19, .22], [s * .11, -.12, .27]], [.018, .014, .003], { n: 8, seg: 7 }), bone, 0, 0, 0, g); }
  mk(new THREE.TorusGeometry(.13, .014, 6, 20).rotateX(Math.PI / 2), cord, 0, .12, .01, g); bake(g, new Set()); g.scale.setScalar(1.15); return g;
}
export function dressPlayer(model, eq, EQUIP) {
  const u = model.userData;
  for (const k in u.weapons) u.weapons[k].visible = false;
  const w = EQUIP[eq.weapon];
  if (w?.model) {
    const m = u.weapons[w.model]; m.visible = true;
    if (w.model === 'sword') m.userData.blade.material.color.setHex(w.color || 0xb9c2cc);
    if (w.model === 'pick') m.userData.head.material.color.setHex(w.color || 0xb9c2cc);
    if (w.model === 'axe') m.userData.head.material.color.setHex(w.color || 0x8a8a86);
    if (w.model === 'club') m.userData.head.material.color.setHex(w.color || 0x6b4a2f);
    if (w.model === 'spear') m.userData.head.material.color.setHex(w.color || 0x8a8a86);
    if (w.model === 'bow') m.userData.head.material.color.setHex(w.color || 0x6b4a2f);
  }
  u.lantern.visible = !!eq.light; u.shield.visible = !!eq.shield && !eq.light; // one hand: lantern or shield
  if (eq.shield) u.shMat.color.setHex(eq.shield === 'shield_fe' ? 0x6a6f76 : eq.shield === 'shield_cu' ? 0xb8683a : eq.shield === 'shield_ag' ? 0xd8e0ea : eq.shield === 'shield_fort' ? 0x5a4470 : 0x7d5530);
  u.backBow.visible = !!eq.back && eq.weapon !== eq.back; if (eq.back) u.backHead.material.color.setHex(EQUIP[eq.back]?.color || 0x6b4a2f);
  u.bootM.color.setHex(EQUIP[eq.boots]?.color || 0x5a3a22); u.bootM.metalness = /^boots_(fe|ag|ice)$/.test(eq.boots) ? .45 : 0;
  const am = eq.amulet || eq.amulet2; u.amulet.visible = !!am; if (am) u.amuM.color.setHex(EQUIP[am]?.color || 0xddcfae);
  u.pack.visible = !eq.cloak && !u.backBow.visible; u.cloak.visible = !!eq.cloak; if (eq.cloak) u.cloakM.color.setHex(EQUIP[eq.cloak]?.color || CLOAK[eq.cloak] || 0x6a5a4a);
  const hunt = /^armor_hunt/.test(eq.armor), bony = /^armor_bone/.test(eq.armor); for (const p of u.pads) p.visible = !!eq.armor && !hunt; for (const p of u.pauld) p.visible = !eq.armor || hunt; u.ribs.visible = bony; if (bony) u.boneM.color.setHex(EQUIP[eq.armor].color);
  const mail = eq.armor && !hunt && !bony && eq.armor !== 'armor_lea'; u.plate.color.setHex(bony ? 0x3b2c22 : eq.armor ? EQUIP[eq.armor].color : 0x6e4426); u.plate.metalness = mail ? .75 : 0; u.plate.roughness = mail ? .4 : .75;
  u.tunic.color.setHex(u.tunicBase ?? 0x7c2f24); // armour is worn over the coat: the coat keeps its own colour
}
const CLOAK = { cloak: 0x6a5a4a, cloak_wolf: 0x4a4c54, cloak_wind: 0x5a7690 };
// hero look: skin, hair & beard colour, tunic colour, helmet on/off, beard on/off
export const LOOK = {
  skin: [0xf0c4a6, 0xdcaa84, 0xb07a52, 0x7a5236], hair: [0x7d432a, 0x2a1d14, 0xd8c07a, 0xbdbdbd, 0x6a2e14],
  tunic: [0x7c2f24, 0x2f4f7c, 0x3f6a2f, 0x5a3f7c, 0x8a6a2a, 0x3a3a3a],
  skinN: ['Світла', 'Смаглява', 'Засмагла', 'Темна'], hairN: ['Руде', 'Чорне', 'Русяве', 'Сиве', 'Каштанове'], tunicN: ['Червона', 'Синя', 'Зелена', 'Фіолетова', 'Вохра', 'Чорна'],
};
export const randomLook = () => ({ skin: Math.floor(Math.random() * 4), hair: Math.floor(Math.random() * 5), tunic: Math.floor(Math.random() * 6), helm: Math.random() < .6, beard: Math.random() < .8 });
export function applyLook(model, L) {
  const u = model.userData; if (!L || !u.skin) return;
  u.skin.color.setHex(LOOK.skin[L.skin] ?? LOOK.skin[0]); u.hair.color.setHex(LOOK.hair[L.hair] ?? LOOK.hair[0]);
  u.helm.visible = L.helm !== false; /* hair fits under the helmet */ u.beard.visible = L.beard !== false;
  u.tunicBase = LOOK.tunic[L.tunic] ?? LOOK.tunic[0];
}
// ---------- movement ----------
const ease = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x), mix = (a, b, k) => a + (b - a) * k;
// One blow on a 0..2 clock: 0..1 = wind-up, the blow lands at 1, 1..2 = recovery.
// `a` is the weight of the wind-up pose, `b` of the strike pose. The wind-up is held for a moment and the strike is quick, so it can be read.
const W = { a: 0, b: 0 };
function blow(k) {
  if (k < 1) { const s = k < .78 ? 0 : ((k - .78) / .22) ** 2; W.a = ease(k / .5) * (1 - s); W.b = s; }
  else { W.a = 0; W.b = k < 1.25 ? 1 : 1 - ease((k - 1.25) / .75); }
  return W;
}
// Hero poses, a pair for each blow (wind-up, strike).
// r: weapon arm [x, y, z], re: its elbow, w: wrist, l: other arm, le: its elbow, tw: turn of the waist, ln: lean, st: step
const HERO = {
  slash: [{ r: [-.5, .6, 1.8], re: -.9, w: 1.1, l: [-.5, 0, -.35], le: -.8, tw: .6, ln: .02, st: -.25 }, { r: [.25, -1.75, 1.05], re: -.15, w: 2.2, l: [.45, 0, -.45], le: -.5, tw: -.65, ln: .2, st: .4 }],
  back: [{ r: [-.15, -1.8, 1.05], re: -1, w: 1.2, l: [.3, 0, -.3], le: -.6, tw: -.55, ln: .1, st: -.1 }, { r: [-.2, .35, 1.4], re: -.1, w: 2.1, l: [-.5, 0, -.4], le: -.7, tw: .55, ln: .12, st: .35 }],
  over: [{ r: [-2.7, 0, .15], re: -.8, w: .5, l: [-1, 0, -.3], le: -1, tw: .35, ln: -.18, st: -.3 }, { r: [-.55, -.3, -.05], re: -.1, w: 1.9, l: [.4, 0, -.3], le: -.4, tw: -.4, ln: .42, st: .5 }],
  wide: [{ r: [-.15, .75, 1.5], re: -.5, w: 1.9, l: [-.6, 0, -.3], le: -1, tw: .8, ln: .08, st: -.3 }, { r: [.2, -1.9, 1.2], re: -.1, w: 2.4, l: [.3, 0, -.6], le: -.4, tw: -.8, ln: .22, st: .4 }],
  stab: [{ r: [.75, 0, .2], re: -1.7, w: 2.1, l: [-.9, 0, .2], le: -.5, tw: .5, ln: .02, st: -.25 }, { r: [-1.35, -.1, 0], re: -.1, w: 2.25, l: [.4, 0, -.25], le: -.8, tw: -.5, ln: .28, st: .55 }],
  punch: [{ r: [.5, 0, .25], re: -1.9, w: 0, l: [-1, 0, .25], le: -1.5, tw: .4, ln: .05, st: -.15 }, { r: [-1.5, -.15, 0], re: -.1, w: 0, l: [-.5, 0, .15], le: -1.9, tw: -.55, ln: .15, st: .35 }],
  jab: [{ r: [-1, 0, -.25], re: -1.5, w: 0, l: [.5, 0, -.25], le: -1.9, tw: -.4, ln: .05, st: .15 }, { r: [-.5, 0, -.15], re: -1.9, w: 0, l: [-1.5, .15, 0], le: -.1, tw: .55, ln: .15, st: -.3 }],
  shot: [{ r: [-1.5, 0, 0], re: 0, w: 1.45, l: [-1.45, -.35, 0], le: -1.7, tw: -.3, ln: 0, st: 0 }, { r: [-1.6, 0, .05], re: -.1, w: 1.45, l: [-1.1, -.5, -.5], le: -1.6, tw: -.4, ln: -.06, st: 0 }],
};
const HIT_AT = [.4, .4, .45, .55]; // the part of a swing at which it lands: light, light back, finisher, heavy
function heroBlow(u, p) {
  const w = u.weapons || {}, s = p.style ?? p.combo % 2;
  if (w.bow?.visible) return HERO.shot;
  if (w.spear?.visible) return s === 3 ? HERO.over : HERO.stab;
  if (w.pick?.visible || s >= 2) return HERO.over;
  if (w.axe?.visible) return s ? HERO.back : HERO.wide;
  if (w.sword?.visible || w.club?.visible) return s ? HERO.back : HERO.slash;
  return w.rod?.visible ? HERO.over : s ? HERO.jab : HERO.punch;
}
const J = { r: [0, 0, 0], l: [0, 0, 0] };
export function animatePlayer(model, p, dt) {
  const u = model.userData, hs = Math.hypot(p.vel.x, p.vel.z), run = Math.min(1, hs / 5), fast = Math.min(1, Math.max(0, (hs - 5) / 4));
  p.phase += dt * hs * 1.5; u.t = (u.t || 0) + dt;
  const sw = run * (.62 + fast * .2), sn = Math.sin(p.phase), cs = Math.cos(p.phase), idle = Math.sin(u.t * 1.9) * (1 - run);
  // steps: the knee bends while the leg swings forward
  let h0 = sn * sw, h1 = -sn * sw, k0 = .06 + Math.max(0, -cs) * run * (.95 + fast * .5), k1 = .06 + Math.max(0, cs) * run * (.95 + fast * .5);
  let y = -Math.abs(sn) * run * .055 - .004 * idle, z = 0, rx = 0, tw = sn * run * .16, ln = run * .06 + fast * .16 + idle * .012, w = 0;
  J.r[0] = sn * sw * .75 + .06; J.r[1] = 0; J.r[2] = .1 + idle * .02; J.l[0] = -sn * sw * .75 - .05; J.l[1] = 0; J.l[2] = -.1 - idle * .02;
  let re = -.3 - run * .35 - fast * .5, le = -.35 - run * .35 - fast * .5;
  if (u.lantern?.visible) { J.l[0] = -.75 + sn * sw * .08; le = -.35; J.l[2] = .1; }
  // guard: shield up; it starts with a short push forward
  u.gT = p.blocking ? (u.gT || 0) + dt : 0; u.g = mix(u.g || 0, p.blocking ? 1 : 0, Math.min(1, dt * 22));
  if (u.g > .01) {
    const push = u.gT > 0 && u.gT < .28 ? Math.sin(u.gT / .28 * Math.PI) : 0, g = u.g;
    if (u.shield.visible) { J.l[0] = mix(J.l[0], -.75 - push * .5, g); J.l[1] = mix(J.l[1], 0, g); J.l[2] = mix(J.l[2], .35, g); le = mix(le, -.75 + push * .5, g); }
    else { J.r[0] = mix(J.r[0], -1.3 - push * .3, g); J.r[1] = mix(J.r[1], -.45, g); J.r[2] = mix(J.r[2], -.3, g); re = mix(re, -.95 + push * .4, g); w = mix(w, -.2, g); J.l[0] = mix(J.l[0], -.7, g); J.l[2] = mix(J.l[2], .3, g); le = mix(le, -1.1, g); } // no shield: the blade across the body
    tw -= (.3 + push * .3) * g; ln += (.12 + push * .12) * g; y -= .05 * g; h0 -= .3 * g; k0 += .35 * g; h1 += .12 * g; k1 += .3 * g;
  }
  if (p.swingT > 0) {
    const k = 1 - p.swingT / p.swingDur, at = HIT_AT[p.style ?? 0] ?? .4; blow(k < at ? k / at : 1 + (k - at) / (1 - at));
    const [A, B] = heroBlow(u, p), a = W.a, b = W.b, q = 1 - a - b, keepL = u.g > .5 || u.lantern?.visible;
    for (let i = 0; i < 3; i++) { J.r[i] = J.r[i] * q + A.r[i] * a + B.r[i] * b; if (!keepL) J.l[i] = J.l[i] * q + A.l[i] * a + B.l[i] * b; }
    re = re * q + A.re * a + B.re * b; if (!keepL) le = le * q + A.le * a + B.le * b;
    w = w * q + A.w * a + B.w * b; tw = tw * q + A.tw * a + B.tw * b; ln += A.ln * a + B.ln * b;
    const st = (A.st * a + B.st * b) * (1 - run); h0 -= st; h1 += st * .8; k0 += Math.abs(st) * .5; k1 += Math.abs(st) * .4; y -= Math.abs(st) * .09;
  }
  if (!p.onGround && p.rollT <= 0) { h0 = -.75; k0 = 1; h1 = .3; k1 = .5; J.l[2] -= .35; J.r[2] += .35; }
  if (p.rollT > 0) { // tucked in, turning around the middle of the body
    const k = 1 - p.rollT / .55, c = Math.min(1, Math.sin(k * Math.PI) * 2.2), q = 1 - c; rx = ease(k) * Math.PI * 2;
    y = 1.2 - 1.2 * Math.cos(rx) - .42 * c; z = -1.2 * Math.sin(rx);
    h0 = h1 = -1.9 * c; k0 = k1 = 2.1 * c; ln = .75 * c; tw = 0; w = 0;
    J.r[0] = mix(J.r[0], -1.1, c); J.l[0] = mix(J.l[0], -1.1, c); J.r[2] *= q; J.l[2] *= q; re = le = -1.6 * c;
  }
  u.body.rotation.x = rx; u.body.position.set(0, y, z);
  u.legs[0].rotation.x = h0; u.legs[1].rotation.x = h1; u.knees[0].rotation.x = k0; u.knees[1].rotation.x = k1;
  if (u.skirtF) { u.skirtF.rotation.x = Math.min(0, h0, h1) * .62 - ln * .4; u.skirtB.rotation.x = Math.max(0, h0 + k0 * .3, h1 + k1 * .3) * .5; u.cloak.rotation.x = .04 + run * .16 + fast * .22 + sn * run * .03; }
  u.hip.rotation.set(ln, tw, 0); u.head.rotation.set(-ln * .6, -tw * .7, 0);
  u.armR.rotation.set(J.r[0], J.r[1], J.r[2]); u.armL.rotation.set(J.l[0], J.l[1], J.l[2]);
  u.elbows[0].rotation.x = re; u.elbows[1].rotation.x = le; u.hand.rotation.x = w;
}

// ---------- creatures ----------
// The first of a kind is built part by part; the others are copies that share its geometry, so a new foe costs almost nothing.
const molds = new Map();
export function makeCreature(def, scale = 1, opts = {}) {
  const key = [def.n, def.shape, def.part, def.c1, def.c2, def.weapon, !!opts.boss, !!(opts.crown || def.crown)].join(); let m = molds.get(key);
  if (!m) { m = buildCreature(def, opts); m.traverse(o => { if (o.geometry) o.geometry.userData.shared = true; }); molds.set(key, m); }
  const g = cast(m); g.scale.setScalar(scale); return g;
}
function cast(src) {
  const to = new Map(), own = new Map(src.userData.mats.map(m => [m, m.clone()])), mat = m => own.get(m) || m; // only what flashes when hit belongs to one creature
  const copy = o => {
    const q = o.isLOD ? copyFur(o, mat) : o.isMesh ? new THREE.Mesh(o.geometry, mat(o.material)) : new THREE.Group(); to.set(o, q); if (o.isLOD) return q;
    q.position.copy(o.position); q.rotation.copy(o.rotation); q.scale.copy(o.scale); q.castShadow = o.castShadow; q.receiveShadow = o.receiveShadow; q.visible = o.visible; q.userData = { ...o.userData }; for (const c of o.children) q.add(copy(c)); return q;
  };
  const link = v => v && typeof v === 'object' ? to.get(v) || own.get(v) || (Array.isArray(v) ? v.map(link) : v.isMaterial || v.isObject3D ? v : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, link(x)]))) : v;
  const g = copy(src); g.userData = link(src.userData); g.userData.phase = Math.random() * 6; return g;
}
function buildCreature(def, opts) {
  smCache = {}; const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner);
  const skinT = { spider: 'hide', beetle: 'wet', frog: 'wet', blob: 'wet', hydra: 'scale', serpent: 'scale' }[def.shape] || 'hide', gloss = { beetle: .35, frog: .4, hydra: .55, serpent: .5 }[def.shape] ?? .85;
  const m1 = SM(def.c1, { t: skinT, roughness: gloss }), m2 = SM(def.c2 ?? def.c1, { t: skinT, roughness: gloss }), eye = glowMat(def.eyes ?? 0xff3a22, opts.boss ? 8 : 4);
  const u = { inner, legs: [], mats: [m1, m2], shape: def.shape, phase: Math.random() * 6 };
  const fur = (m, o) => addFur(m, { mats: u.mats, ...o });
  switch (def.shape) {
    case 'deer': case 'boar': case 'wolf': quadruped(def, { u, inner, eye, fur, boss: opts.boss }); break;
    case 'spider': case 'beetle': crawler(def, { u, inner, eye, fur, boss: opts.boss }); break;
    case 'biped': people(def, { u, inner, eye, fur, boss: opts.boss, crown: opts.crown || def.crown }); break;
    case 'golem': giant(def, { u, inner, eye, boss: opts.boss, crown: opts.crown || def.crown }); break;
    case 'fort': { // parts of a stronghold: a gate, an engine that throws bolts, a furnace of bones. The front looks along +z
      const B = (a, b, c, m, x, y, z, p = inner) => mk(new THREE.BoxGeometry(a, b, c), m, x, y, z, p), iron = SM(0x55585e, { roughness: .5, t: 'hide' }); u.mats.push(iron);
      if (def.part === 'gate') {
        for (let k = 0; k < 8; k++) B(.27, 2.1 + (k % 3) * .06, .16, k % 2 ? m1 : m2, -.98 + k * .28, 1.02, -.3); for (const y of [.4, 1.1, 1.75]) B(2.3, .14, .22, iron, 0, y, -.28);
        for (const x of [-.75, 0, .75]) for (const y of [.4, 1.1, 1.75]) mk(new THREE.ConeGeometry(.08, .3, 6).rotateX(Math.PI / 2), iron, x, y, -.05, inner); B(.08, .62, .06, eye, 0, 1.4, -.17); for (const [y, s] of [[1.58, -1], [1.42, -1]]) B(.26, .07, .06, eye, .11, y, -.17).rotation.z = s * .7;
      } else if (def.part === 'bow') {
        for (let k = 0; k < 3; k++) { const a = k * 2.09, l = mk(new THREE.CylinderGeometry(.05, .07, .95, 6), m1, Math.sin(a) * .28, .42, Math.cos(a) * .28, inner); l.rotation.set(Math.cos(a) * -.5, 0, Math.sin(a) * .5); }
        B(.2, .18, 1.7, m1, 0, .95, .15); for (const s of [-1, 1]) { const w = B(.95, .12, .14, m1, s * .5, .98, .72); w.rotation.y = s * .42; const r = mk(new THREE.CylinderGeometry(.012, .012, 1.02, 4), m2, s * .46, .98, .18, inner); r.rotation.set(0, s * .62, Math.PI / 2); } mk(new THREE.CylinderGeometry(.035, .035, 1.4, 6).rotateX(Math.PI / 2), iron, 0, 1.08, .35, inner); mk(new THREE.ConeGeometry(.09, .28, 5).rotateX(Math.PI / 2), eye, 0, 1.08, 1.15, inner); B(.5, .5, .06, iron, 0, 1.1, -.35);
      } else {
        mk(new THREE.CylinderGeometry(.62, .85, 1.1, 8), m1, 0, .5, 0, inner); mk(new THREE.CylinderGeometry(.4, .62, .6, 8), m1, 0, 1.3, 0, inner); const f = mk(new THREE.SphereGeometry(.36, 12, 8), eye, 0, .55, .6, inner); f.scale.set(1, 1.1, .35); mk(new THREE.ConeGeometry(.26, .75, 7), eye, 0, 1.85, 0, inner);
        for (let k = 0; k < 7; k++) { const a = -1.1 + k * .37 + Math.PI / 2, r = mk(new THREE.TorusGeometry(.42, .045, 5, 9, 2.2), m2, Math.cos(k * .9) * .62, .7 + (k % 2) * .4, Math.sin(k * .9) * .62, inner); r.rotation.set(0, a, .4); } for (const s of [-1, 1]) mk(new THREE.SphereGeometry(.17, 10, 8), m2, s * .42, 1.05, .52, inner);
      }
      refine(inner, new Map([[m1, 'wood'], [m2, 'wood']])); break;
    }
    case 'blob': soft(def, { u, inner, eye }); break;
    case 'frog': toad(def, { u, inner, eye }); break;
    case 'hydra': hydra(def, { u, inner, eye }); break;
    case 'serpent': serpent(def, { u, inner, eye, g }); break;
  }
  smCache = null; bake(g, new Set([u.blob, u.head, u.tail]));
  g.userData = u;
  return g;
}

// How foes strike. Each clip is a wind-up pose and a strike pose, blended by the 0..2 clock of blow().
// The order is part of the co-op messages: add new ones at the end.
export const CLIPS = ['over', 'sweep', 'slam', 'shot', 'cast', 'charge', 'leap', 'roar', 'breath'];
// on two legs. r/l: arms, re/le: elbows, w: wrist, tw: turn, ln: lean, c: crouch, z: step forward, hd: head
const TWO = {
  over: [{ r: [-2.75, 0, .2], re: -.9, w: .2, l: [-.8, 0, -.3], le: -.9, tw: .5, ln: -.2, c: .12, z: -.1, hd: .1 }, { r: [-.55, -.25, -.1], re: -.1, w: .9, l: [.5, 0, -.35], le: -.3, tw: -.5, ln: .36, c: .28, z: .28, hd: -.2 }],
  sweep: [{ r: [-.25, .75, 1.5], re: -.6, w: .7, l: [-.6, 0, -.3], le: -.9, tw: .85, ln: .06, c: .22, z: -.08, hd: 0 }, { r: [.15, -1.9, 1.15], re: -.1, w: 1.2, l: [.4, 0, -.6], le: -.3, tw: -.85, ln: .2, c: .2, z: .24, hd: 0 }],
  slam: [{ r: [-2.9, 0, -.15], re: -.5, w: .3, l: [-2.9, 0, .15], le: -.5, tw: 0, ln: -.32, c: 0, z: -.05, hd: -.15 }, { r: [-.75, 0, -.1], re: -.1, w: .8, l: [-.75, 0, .1], le: -.1, tw: 0, ln: .55, c: .5, z: .2, hd: -.3 }],
  shot: [{ r: [-1.5, 0, 0], re: 0, w: 1.5, l: [-1.45, -.35, 0], le: -1.8, tw: -.35, ln: 0, c: .06, z: 0, hd: 0 }, { r: [-1.65, 0, .05], re: -.1, w: 1.5, l: [-1, -.6, -.5], le: -1.6, tw: -.45, ln: -.08, c: .06, z: 0, hd: 0 }],
  cast: [{ r: [-2.5, 0, .3], re: -.3, w: 1.6, l: [-1.3, 0, -.6], le: -.9, tw: .25, ln: -.18, c: 0, z: 0, hd: -.2 }, { r: [-1.45, 0, 0], re: -.05, w: 1, l: [-1.4, 0, 0], le: -.05, tw: 0, ln: .24, c: .15, z: .1, hd: 0 }],
  charge: [{ r: [.6, 0, .3], re: -1.3, w: 0, l: [.6, 0, -.3], le: -1.3, tw: 0, ln: .25, c: .4, z: -.15, hd: -.2 }, { r: [.8, 0, .4], re: -.6, w: .4, l: [-1, 0, .4], le: -1.2, tw: .35, ln: .45, c: .1, z: .1, hd: -.35 }],
  leap: [{ r: [.9, 0, .3], re: -.4, w: 0, l: [.9, 0, -.3], le: -.4, tw: 0, ln: .4, c: .75, z: -.1, hd: -.3 }, { r: [-2.3, 0, .1], re: -.3, w: .5, l: [-2.3, 0, -.1], le: -.3, tw: 0, ln: .2, c: .3, z: .1, hd: -.2 }],
  roar: [{ r: [-.9, 0, -.6], re: -1.6, w: 0, l: [-.9, 0, .6], le: -1.6, tw: 0, ln: .35, c: .4, z: 0, hd: .4 }, { r: [-.4, 0, 1.5], re: -.4, w: .4, l: [-.4, 0, -1.5], le: -.4, tw: 0, ln: -.25, c: .1, z: 0, hd: -.5 }],
};
// everything else. ln: nose down, y/z: body, hd: head, fl/hl: front and hind legs, ry: turn, sq: squash (slimes and frogs)
const BEAST = {
  over: [{ ln: .1, y: -.06, z: -.25, hd: -.35, fl: .3, hl: -.25, ry: 0, sq: -.25 }, { ln: -.08, y: .06, z: .45, hd: .4, fl: -.7, hl: .5, ry: 0, sq: .3 }],
  sweep: [{ ln: 0, y: 0, z: -.1, hd: 0, fl: .1, hl: 0, ry: -.8, sq: -.15 }, { ln: .05, y: 0, z: .1, hd: .1, fl: -.2, hl: .2, ry: .95, sq: .15 }],
  slam: [{ ln: -.6, y: .22, z: -.1, hd: -.2, fl: -.9, hl: .55, ry: 0, sq: .35 }, { ln: .14, y: -.05, z: .3, hd: .3, fl: -.15, hl: .2, ry: 0, sq: -.35 }],
  shot: [{ ln: -.2, y: .02, z: -.15, hd: -.35, fl: 0, hl: 0, ry: 0, sq: .2 }, { ln: .12, y: 0, z: .15, hd: .25, fl: 0, hl: 0, ry: 0, sq: -.2 }],
  charge: [{ ln: .14, y: -.05, z: -.22, hd: .45, fl: 0, hl: -.2, ry: 0, sq: -.2 }, { ln: .1, y: 0, z: .1, hd: .4, fl: 0, hl: 0, ry: 0, sq: .1 }],
  leap: [{ ln: .16, y: -.14, z: -.25, hd: -.3, fl: .45, hl: -.45, ry: 0, sq: -.35 }, { ln: -.2, y: .05, z: .15, hd: .1, fl: -1.1, hl: 1, ry: 0, sq: .35 }],
  roar: [{ ln: .1, y: -.05, z: -.1, hd: .5, fl: 0, hl: 0, ry: 0, sq: -.2 }, { ln: -.14, y: .05, z: .05, hd: -.75, fl: -.2, hl: .1, ry: 0, sq: .25 }],
};
BEAST.cast = BEAST.breath = BEAST.roar; TWO.breath = TWO.roar;

// k: the blow on the 0..2 clock (0 = none), clip: which one. u.stun is set by the game while the foe is stunned.
export function animateCreature(g, dt, speed, k, t, clip) {
  const u = g.userData, n = u.inner;
  u.phase += dt * (speed * 2.2 + .5);
  const ph = u.phase, mv = Math.min(1, speed / 3);
  if (k > 0) { blow(k); if (!(u.k > 0) && u.necks) u.neck = Math.floor(t * 7) % 3; u.a = W.a; u.b = W.b; u.clip = clip; }
  else { const f = Math.exp(-dt * 11); u.a = u.a > .004 ? u.a * f : 0; u.b = u.b > .004 ? u.b * f : 0; } // cut short or done: ease back
  u.k = k;
  if (u.stun && !(u.s > 0)) u.reel = 1; // knocked back first, then it sways
  u.reel = Math.max(0, (u.reel || 0) - dt * 2.6); u.s = u.stun ? Math.min(1, (u.s || 0) + dt * 9) : Math.max(0, (u.s || 0) - dt * 5);
  const a = u.a, b = u.b, s = u.s, reel = u.reel * u.reel;
  if (u.arms) {
    const [A, B] = TWO[u.clip] || TWO.over, q = 1 - a - b, sn = Math.sin(ph), cs = Math.cos(ph), br = Math.sin(t * 1.8 + u.legs[0].id), big = u.golem ? .7 : 1;
    const c = (A.c * a + B.c * b) * (1 - mv * .6) * big + s * .3, step = (b * .4 - a * .2) * (1 - mv);
    for (let i = 0; i < 2; i++) {
      const o = i ? 1 : -1, P = i ? 'r' : 'l', E = i ? 're' : 'le', R = u.arms[i].rotation, gait = -o * sn * .55 * mv * big;
      R.x = -gait * q + A[P][0] * a + B[P][0] * b + s * .25 - reel * .9; R.y = A[P][1] * a + B[P][1] * b;
      R.z = o * (.07 + br * .02) * q + A[P][2] * a + B[P][2] * b + o * s * .3 + o * reel * .7;
      u.elbows[i].rotation.x = (-.22 - mv * .5) * q * big + A[E] * a + B[E] * b - s * .15;
      const f = i ? -1 : 1; // the legs mirror each other
      u.legs[i].rotation.x = f * sn * .62 * mv * big - c - f * step;
      if (u.knees[i]) u.knees[i].rotation.x = .07 + Math.max(0, -f * cs) * .9 * mv + c * 2 + Math.abs(step) * .4;
    }
    if (u.guard) { const h = 1 - b * .45 - s * .7, R = u.arms[0].rotation, m = (v, w) => v + (w - v) * h; R.set(m(R.x, -.72 - br * .02), m(R.y, .3), m(R.z, .12)); u.elbows[0].rotation.x = m(u.elbows[0].rotation.x, -.85); } // the shield stays up
    if (u.jaw) u.jaw.rotation.x = .03 + (TWO[u.clip] === TWO.roar ? b * .55 : a * .28) + s * .3;
    if (u.wp) u.wp.rotation.x = A.w * a + B.w * b + s * .5 + (u.wr || 0) * q;
    const y = (u.golem ? 0 : -(u.legL || .8) * (1 - Math.cos(c))) - Math.abs(sn) * mv * .04, z = (A.z * a + B.z * b) * (1 - mv) - reel * .25;
    u.torso.rotation.set((A.ln * a + B.ln * b) * .55 + mv * .1 + br * .018 + s * .22, A.tw * a + B.tw * b + sn * .13 * mv, 0);
    u.head.rotation.x = A.hd * a + B.hd * b + s * .4 - br * .02; u.head.rotation.y = -(A.tw * a + B.tw * b) * .7;
    n.position.set(0, y, z); n.rotation.set((A.ln * a + B.ln * b) * .45 - reel * .5, 0, 0);
    if (u.light) u.light.intensity = 25 + Math.sin(t * 7) * 8;
    return;
  }
  const [A, B] = BEAST[u.clip] || BEAST.over, v = f => A[f] * a + B[f] * b, sq = v('sq'), hd = v('hd'), paw = u.clip === 'charge' ? a * Math.sin(t * 15) * .5 : 0;
  n.position.set(0, v('y'), v('z') - reel * .3); n.rotation.set(v('ln') - reel * .35 + s * .08, v('ry'), 0);
  switch (u.shape) {
    case 'deer': case 'boar': case 'wolf': case 'frog': {
      const gait = (1 - a * .8) * mv * (.55 + .2 * Math.min(1, speed / 7)), fast = speed > 5 ? .6 : 0; // a run turns the trot into a bound
      u.legs.forEach((l, i) => { const hind = i > 1; l.rotation.x = Math.sin(ph + (i === 0 || i === 3 ? 0 : Math.PI) * (1 - fast) + (hind ? fast * 2.2 : 0)) * gait + v(hind ? 'hl' : 'fl') + (i === 0 ? paw : 0); });
      if (u.shins) u.shins.forEach((q, i) => { const hind = i > 1, c = Math.cos(ph + (i === 0 || i === 3 ? 0 : Math.PI) * (1 - fast) + (hind ? fast * 2.2 : 0)), lift = Math.max(0, -c) * gait * 1.5 + Math.max(0, -v(hind ? 'hl' : 'fl')) * .8 + (i === 0 ? Math.max(0, -paw) * 1.8 : 0); q.rotation.x = hind ? -lift * .7 : lift; });
      if (u.jaw) u.jaw.rotation.x = .04 + (u.clip === 'charge' ? 0 : a * .5) + (BEAST[u.clip] === BEAST.roar ? b * .6 : 0) + s * .25;
      if (u.shape === 'frog') { n.position.y += Math.abs(Math.sin(ph * .8)) * .25 * mv; n.scale.set(1 - sq * .4, 1 + sq, 1 - sq * .4); break; } // its "head" is the whole body
      if (fast) n.rotation.x += Math.sin(ph) * .07;
      if (u.head) u.head.rotation.x = hd + Math.sin(ph * .5) * .05 + s * .45;
      if (u.tail) u.tail.rotation.y = Math.sin(t * 6) * .3;
      break;
    }
    case 'spider': case 'beetle': {
      const up = u.clip === 'charge' ? 0 : a * 1.1 - b * .35;
      u.legs.forEach(l => { const q = l.userData; l.rotation.x = Math.sin(ph * 1.4 + q.i * 1.7 + (q.side > 0 ? Math.PI : 0)) * .45 * mv; l.rotation.z = q.side * (q.i === 0 ? up : q.i === 1 ? up * .35 : 0) + q.side * s * -.2; }); // front legs up: a threat
      n.rotation.x -= a * .22; if (u.head) u.head.rotation.x = hd * .7 + s * .3; if (u.jaw) u.jaw.rotation.x = -a * .5 + Math.sin(t * 3) * .04;
      break;
    }
    case 'blob': {
      const w = 1 + Math.sin(ph * 1.5) * .12 - sq * .7, h = .85 / (1 + Math.sin(ph * 1.5) * .12) * (1 + sq) * (1 - s * .25);
      u.blob.scale.set(w, h, w); n.position.y = Math.abs(Math.sin(ph * 1.5)) * .2 * mv;
      break;
    }
    case 'hydra': { // one neck bites, all of them spit or roar
      const one = u.clip === 'over' || u.clip === 'slam';
      n.rotation.x *= .3; n.position.z *= .5;
      u.necks.forEach((e, i) => {
        const on = !one || i === u.neck ? 1 : .15, bend = (-.34 * a + .4 * b) * on;
        e.segs.forEach((q, j) => { q.rotation.x = Math.sin(t * 1.3 + i * 2 + j * .6) * .16 * (1 - a - b) + bend * (j ? 1 : .6) + s * .22; q.rotation.z = Math.sin(t * .9 + i + j) * .12; });
        e.head.rotation.x = .6 + Math.sin(t * 2 + i) * .1 + (a * .5 - b * .5) * on; if (e.jaw) e.jaw.rotation.x = .06 + (a * .6 + (one ? 0 : b * .5)) * on;
      });
      u.legs.forEach((l, i) => l.rotation.x = Math.sin(ph + (i % 2 ? Math.PI : 0)) * .4 * mv);
      break;
    }
    case 'serpent':
      n.rotation.set(0, v('ry') * .5, 0); n.position.set(0, a * .4, 0);
      u.jaw.rotation.x = .06 + a * .35 + (u.clip === 'breath' || u.clip === 'roar' ? b * .6 : 0);
      u.head.rotation.x = Math.sin(t * 2) * .1 * (1 - a - b) - a * .5 + b * .15 + s * .35; u.head.rotation.z = u.clip === 'breath' ? b * Math.sin(t * 13) * .06 : 0;
      break;
  }
  if (u.light) u.light.intensity = 25 + Math.sin(t * 7) * 8;
}
// Death. k 0..1: the fall, side: which way it rolls, back: 1 = thrown on its back by a blow from the front, -1 = on its face.
// People fall like a tree and drop their weapon, bones and stones fall apart, animals roll on their side, spiders turn over, slime melts.
const DQ = new THREE.Quaternion(), DE = new THREE.Euler();
function scatter(u, side, list) { // parts come loose: [object, height it ends at, final rotation, how far it flies]
  const n = u.inner; n.position.set(0, 0, 0); n.rotation.set(0, 0, 0); n.scale.set(1, 1, 1); n.updateWorldMatrix(true, true);
  return list.filter(p => p[0]).map(([o, y, r, far], i) => { n.attach(o); const a = i * 2.4 + side, d = far * (.6 + .4 * Math.sin(i * 5.3) ** 2); return { o, p: o.position.clone(), q: o.quaternion.clone(), r: new THREE.Quaternion().setFromEuler(DE.set(...r)), y, x: Math.sin(a) * d, z: Math.cos(a) * d }; });
}
function tumble(L, k) { const t = Math.min(1, k / .72), after = Math.max(0, k - .72) / .28; for (const p of L) { p.o.position.set(p.p.x + p.x * Math.min(1, k * 1.15), p.y + Math.max(0, p.p.y - p.y) * (1 - t * t) + Math.sin(after * Math.PI) * .07 * (1 - after), p.p.z + p.z * Math.min(1, k * 1.15)); p.o.quaternion.copy(DQ.copy(p.q).slerp(p.r, ease(t))); } }
export function animateDeath(g, k, side, back = 1) {
  const u = g.userData, n = u.inner, f = k < .8 ? (k / .8) ** 2 : 1 - .05 * Math.sin((k - .8) / .2 * Math.PI), arc = Math.sin(Math.min(1, k / .8) * Math.PI), PI = Math.PI;
  if (u.arms && (u.bony || u.golem)) {
    const s = u.golem ? 1 : 0; u.fall ||= scatter(u, side, [[u.head, s ? .3 : .1, [.5, side * 1.2, side * .9], s ? .5 : .75], [u.torso, s ? .55 : .17, [-back * (s ? .5 : 1.4), side * .5, side * .2], .12], [u.arms[0], s ? .28 : .06, [1.5, -.9, 0], .4], [u.arms[1], s ? .28 : .06, [1.45, 1.1, 0], .45], [u.wp, .04, [0, side * 1.1, 1.45], .55], [u.legs[0], s ? .35 : .07, [s ? .9 : 1.5, .5, 0], .3], [u.legs[1], s ? .35 : .07, [s ? .8 : 1.5, -.7, 0], .32]].filter(p => p[0] !== u.wp || !s));
    return tumble(u.fall, k);
  }
  if (u.ghost) { const h = 1 - f * .95; n.scale.set(1 + f * .45, h, 1 + f * .45); n.position.y = arc * .15; n.rotation.set(0, side * f * 1.2, 0); return; } // an empty robe sinks to the ground
  if (u.arms) {
    if (u.wp) { u.fall ||= scatter(u, side, [[u.wp, .05, [0, side * .8, 1.5], .5]]); } const kneel = Math.sin(Math.min(1, k * 1.2) * PI) * .9;
    n.position.y = f * .15 - kneel * .3; n.rotation.set(-back * f * PI / 2, 0, side * f * .14); if (u.fall) { const w = u.fall[0]; tumble(u.fall, k); w.o.position.applyQuaternion(DQ.copy(n.quaternion).invert()); w.o.position.y -= n.position.y * Math.cos(n.rotation.x); w.o.position.z += n.position.y * Math.sin(n.rotation.x); w.o.quaternion.premultiply(DQ); }
    u.torso.rotation.set(kneel * .3 - back * f * .06, side * f * .25, 0); u.head.rotation.set(kneel * .5 - back * f * .25, side * f * .6, 0); if (u.jaw) u.jaw.rotation.x = .35 * f;
    for (let i = 0; i < 2; i++) { const o = i ? 1 : -1; u.legs[i].rotation.x = -kneel - f * (back > 0 ? i ? .12 : .4 : -.1); if (u.knees[i]) u.knees[i].rotation.x = kneel * 1.9 + f * (i ? .1 : .7); u.arms[i].rotation.set(back > 0 ? f * .12 : -f * 2.2, 0, o * (.2 + f * (i ? 1.25 : .8))); u.elbows[i].rotation.x = -.25 * (1 - f) - (back > 0 ? .05 : .5) * f; }
    return;
  }
  switch (u.shape) {
    case 'boar': case 'wolf': case 'deer': {
      const [h, w] = u.lie || [.8, .25], buck = Math.sin(Math.min(1, k * 1.5) * PI); n.scale.set(1, 1, 1);
      n.position.set(side * h * .55 * f, w * f - buck * h * .12, 0); n.rotation.set(back * buck * -.16, side * f * .25, side * f * 1.46);
      u.legs.forEach((l, i) => { l.rotation.x = l.rotation.x * (1 - f) + [.5, -.2, -.5, .15][i] * f - buck * .3 * (i > 1 ? -1 : 1); u.shins[i].rotation.x = (i > 1 ? -.55 : .7) * Math.max(f, buck * .8); });
      if (u.head) u.head.rotation.set(.25 * f - buck * .3, -side * f * .35, 0); if (u.jaw) u.jaw.rotation.x = .4 * Math.max(f, buck); return;
    }
    case 'spider': case 'beetle': case 'frog': {
      const top = u.shape === 'frog' ? .95 : 1.16; n.scale.set(1, 1, 1); n.rotation.set(0, 0, side * f * PI); n.position.set(0, f * top + arc * .35, 0);
      if (u.shape === 'frog') u.legs.forEach((l, i) => l.rotation.x = (i > 1 ? .9 : -.7) * f); else u.legs.forEach(l => { l.rotation.z = -l.userData.side * f * (.75 + .1 * l.userData.i); l.rotation.x = Math.sin(k * 26 + l.userData.i * 2) * .25 * (1 - k); }); return;
    }
    case 'blob': n.scale.set(1 + f * .6, 1 - f * .86, 1 + f * .6); n.position.y = 0; n.rotation.set(0, 0, 0); return;
    case 'hydra':
      n.position.set(0, -.3 * f, 0); n.rotation.set(0, 0, side * f * .1); u.legs.forEach((l, i) => { l.rotation.x = (i > 1 ? .5 : -.5) * f; l.rotation.z = (i % 2 ? 1 : -1) * f * .4; });
      u.necks.forEach((e, i) => { e.segs.forEach((q, j) => { q.rotation.x = f * (j ? .42 : .75) - arc * .3; q.rotation.z = (i - 1) * -.12 * f; }); e.head.rotation.x = .6 - f * .5; e.jaw.rotation.x = .5 * f; }); return;
    case 'serpent':
      n.position.set(0, 0, 0); n.rotation.set(0, 0, 0); u.head.position.y = 1.2 + arc * .5 - f * .62; u.head.rotation.set(-arc * .5, side * f * .3, side * f * .5); u.jaw.rotation.x = .5 * f;
      u.segs.forEach((q, i) => { u.segY ||= u.segs.map(s => s.position.y); q.position.y = u.segY[i] + (.4 - u.segY[i]) * Math.min(1, f * (1.4 - i * .03)); }); return;
  }
  n.rotation.z = side * f * PI / 2; n.position.y = arc * .3;
}

export function updateSerpentTrail(g, trail) {
  const u = g.userData; if (!u.segs) return;
  const s = g.scale.x;
  u.segs.forEach((sg, i) => {
    const k = Math.min(trail.length - 1, (i + 1) * 4);
    const p = trail[k]; if (!p) return;
    sg.position.set((p.x - g.position.x) / s, (p.y - g.position.y) / s + 1.0 + Math.sin(i * .8 + performance.now() / 300) * .12, (p.z - g.position.z) / s);
    sg.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), -g.rotation.y);
  });
}

export function makeAltar(def) {
  const g = new THREE.Group();
  const stone = M(0x6f716e), dark = M(0x4a4b49);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const p = box(.6, 1.2 + (i % 2) * .6, .6, i % 2 ? stone : dark, Math.cos(a) * 3.6, .6, Math.sin(a) * 3.6, g); p.rotation.y = -a; }
  cyl(2.4, 2.6, .35, dark, 0, .17, 0, g, 12);
  const rune = box(.9, 2.4, .5, stone, 0, 1.5, 0, g);
  const glyph = box(.5, .5, .05, glowMat(def.glow, 4), 0, 1.9, .27, g);
  const glyph2 = box(.5, .5, .05, glowMat(def.glow, 4), 0, 1.9, -.27, g);
  // no lamps of their own here: every lamp in the world costs each pixel, near or far, so the few nearest come from updateLights
  g.userData = { glyph };
  return g;
}

export function makeGrave() {
  const g = new THREE.Group();
  box(.5, .8, .12, M(0x6f716e), 0, .4, 0, g);
  box(.9, .12, 1.6, M(0x4a3a2a), 0, .06, .9, g);
  const glow = sph(.12, glowMat(0x9fd8ff, 5), 0, .95, 0, g);
  return g;
}
