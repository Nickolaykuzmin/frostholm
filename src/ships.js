// Ships: a clinker-built drakkar with a carved dragon, moving oars and a painted sail; a raft of logs. The bow looks along +z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SM, tube, loft, pivot, glowMat } from './actors.js';
import { carve } from './timber.js';

const T3 = THREE, half = 4.7, beam = t => 1.5 * Math.max(0, 1 - Math.abs(t) ** 2.5) ** .72, rail = t => .78 + .95 * Math.abs(t) ** 3, keel = t => -.5 + 1.15 * Math.abs(t) ** 3.4;
// the side of the ship at station t (-1 stern .. 1 bow), s: 0 keel .. 1 rail
const side = (t, s, out = 0) => { const b = beam(t), a = s * Math.PI / 2; return [(b * Math.sin(a) ** .72 + out), keel(t) + (rail(t) - keel(t)) * s ** 1.45, t * half]; };
function hullGeo() { // seven planks a side, each lapping over the one below
  const P = [], N = 26, K = 7, quad = (a, b, c, d) => P.push(...a, ...b, ...c, ...a, ...c, ...d), mir = p => [-p[0], p[1], p[2]];
  for (let k = 0; k < K; k++) for (let i = 0; i < N; i++) { const t0 = -1 + 2 * i / N, t1 = -1 + 2 * (i + 1) / N, s0 = Math.max(0, k / K - .012), s1 = (k + 1) / K, lap = k ? .045 : 0, a = side(t0, s0, lap), b = side(t1, s0, lap), c = side(t1, s1), d = side(t0, s1); quad(a, b, c, d); quad(mir(d), mir(c), mir(b), mir(a)); if (k) { const e = side(t0, s0), f = side(t1, s0); quad(e, f, b, a); quad(mir(a), mir(b), mir(f), mir(e)); } }
  const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
}
function sailTexture() {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 512; const c = cv.getContext('2d'); for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#d9cba8' : '#8d2c22'; c.fillRect(i * 64, 0, 64, 512); } c.fillStyle = 'rgba(60,40,20,.16)'; for (let i = 0; i < 420; i++) c.fillRect((i * 97) % 512, (i * 211) % 512, 26 + i % 40, 1.5); c.strokeStyle = 'rgba(50,30,18,.5)'; c.lineWidth = 3; for (let y = 64; y < 512; y += 128) { c.beginPath(); c.moveTo(0, y); c.lineTo(512, y); c.stroke(); }
  // a coiled wyrm, painted in black
  c.strokeStyle = '#20150f'; c.lineCap = 'round'; for (const [w, col] of [[34, '#20150f'], [12, '#d9a45c']]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); for (let i = 0; i <= 90; i++) { const t = i / 90, a = t * 11 + .6, r = 150 * (1 - t * .84); c.lineTo(256 + Math.cos(a) * r, 262 + Math.sin(a) * r); } c.stroke(); } c.fillStyle = '#20150f'; c.beginPath(); c.moveTo(368, 330); c.lineTo(440, 392); c.lineTo(352, 398); c.fill();
  const t = new T3.CanvasTexture(cv); t.colorSpace = T3.SRGBColorSpace; t.anisotropy = 4; return t;
}
function sailMesh(w, h, mat, belly) { const g = new T3.PlaneGeometry(w, h, 14, 12).translate(0, -h / 2, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / w * 2, v = -p.getY(i) / h; p.setX(i, p.getX(i) * (1 - .1 * Math.sin(v * Math.PI))); p.setZ(i, belly * (1 - u * u * .85) * Math.max(0, Math.sin(Math.min(1, v * 1.08) * Math.PI)) ** .8); } g.computeVertexNormals(); const m = new T3.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; }
// joins what does not move: one mesh for each material
function join(parts) { const g = new T3.Group(), by = new Map(); for (const [m, q0] of parts) { const q = q0.index ? q0.toNonIndexed() : q0; for (const k in q.attributes) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k); if (!by.has(m)) by.set(m, []); by.get(m).push(q); } for (const [m, l] of by) { const o = new T3.Mesh(mergeGeometries(l), m); o.castShadow = !m.isMeshBasicMaterial; o.receiveShadow = true; g.add(o); } return g; }
const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new T3.Matrix4().compose(new T3.Vector3(x, y, z), new T3.Quaternion().setFromEuler(new T3.Euler(rx, ry, rz)), new T3.Vector3(1, 1, 1)));

let mold = null;
function drakkarMold() {
  if (mold) return mold;
  const hull = SM(0x8a6442, { t: 'wood', side: T3.DoubleSide }), dark = SM(0x5c4029, { t: 'wood' }), plank = SM(0xa07a52, { t: 'wood' }), rope = SM(0xa38a5e, { t: 'cloth' }), iron = SM(0x5a5e64, { metalness: .7, roughness: .5 }), gold = SM(0xc9973f, { metalness: .85, roughness: .4 }), red = SM(0x8d2c22, { t: 'wood' }), cream = SM(0xcdbb92, { t: 'wood' }), fur = SM(0x7a6450, { t: 'hide', roughness: 1 }), eye = glowMat(0xffb347, 2.4), lampM = glowMat(0xff9a38, 3), p = [];
  p.push([hull, hullGeo()]);
  for (const s of [-1, 1]) { const line = (o, y) => Array.from({ length: 15 }, (_, i) => { const t = -.985 + i / 14 * 1.97, q = side(t, 1, o); return [q[0] * s, q[1] + y, q[2]]; }); p.push([dark, tube(line(.03, .02), .062, { n: 40, seg: 6 })], [gold, tube(line(.06, -.13), .02, { n: 40, seg: 5 })]); for (let i = 0; i < 9; i++) { const t = -.8 + i * .2, rib = Array.from({ length: 7 }, (_, k) => { const q = side(t, k / 6 * .98, -.05); return [q[0] * s, q[1] + .03, q[2]]; }); p.push([dark, tube(rib, .045, { n: 10, seg: 5 })]); } }
  // deck of long planks that follows the sides
  for (let i = -4; i <= 4; i++) { const x = i * .265; let a = -.84, b = .84; while (a < 0 && beam(a) * .9 < Math.abs(x) + .14) a += .02; while (b > 0 && beam(b) * .9 < Math.abs(x) + .14) b -= .02; p.push([plank, at(carve('wood', .255, .07, (b - a) * half), x, .3 + (i * 37 % 5) * .004, (a + b) / 2 * half)]); }
  for (const z of [-1.7, -.6, 1.75, 2.75]) p.push([dark, at(carve('wood', 2 * beam(z / half) * .93, .08, .3), 0, .66, z)]);
  // the stem rises into a dragon, the stern into its tail
  p.push([dark, tube([[0, -.3, 3], [0, .02, 3.8], [0, .62, 4.62], [0, 1.45, 4.92], [0, 2.2, 5.08], [0, 2.85, 4.98], [0, 3.2, 5.12]], [.1, .14, .17, .17, .15, .14, .17], { n: 30, seg: 9 })], [gold, tube([[0, .7, 4.84], [0, 1.45, 5.09], [0, 2.2, 5.24], [0, 2.8, 5.15]], .035, { n: 22, seg: 5 })]);
  p.push([dark, tube([[0, -.3, -3], [0, .02, -3.8], [0, .62, -4.62], [0, 1.45, -4.95], [0, 2.2, -5.02], [0, 2.75, -4.75], [0, 2.8, -4.3], [0, 2.45, -4.2], [0, 2.4, -4.5]], [.1, .14, .16, .16, .13, .11, .09, .07, .03], { n: 40, seg: 8 })]);
  for (let i = 0; i < 6; i++) p.push([red, at(new T3.ConeGeometry(.055, .3, 5), 0, 1.15 + i * .36, 4.86 + .1 * Math.sin(i), -1.9 + i * .12)]);
  // seven shields a side, hung over the rail
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const t = (-2.75 + i * .92) / half, q = side(t, .93, .09), m = [red, cream][i % 2], n = Math.PI / 2; p.push([m, at(new T3.CylinderGeometry(.37, .37, .045, 18), q[0] * s, q[1], q[2], 0, 0, n)], [i % 2 ? red : cream, at(new T3.CylinderGeometry(.372, .372, .047, 18, 1, false, 0, 1.57), q[0] * s, q[1], q[2], 0, 0, n)], [iron, at(new T3.SphereGeometry(.1, 10, 7), (q[0] + .02) * s, q[1], q[2])], [iron, at(new T3.TorusGeometry(.37, .02, 5, 20).rotateY(n), q[0] * s, q[1], q[2])]); }
  // mast, yard and rigging
  const mz = .75, top = 6.1; p.push([dark, tube([[0, .2, mz], [0, 3, mz], [0, top + .4, mz]], [.13, .11, .07], { n: 8, seg: 9 })], [dark, tube([[-2.35, 5.42, mz + .16], [0, 5.5, mz + .18], [2.35, 5.42, mz + .16]], [.045, .075, .045], { n: 10, seg: 7 })], [gold, at(new T3.SphereGeometry(.12, 10, 8), 0, top + .48, mz)], [iron, at(new T3.TorusGeometry(.15, .03, 5, 14).rotateX(Math.PI / 2), 0, 5.5, mz + .06)]);
  for (const [x, y, z] of [[0, 2.6, 5], [0, 2.3, -5], [1.35, .85, -.6], [-1.35, .85, -.6], [1.35, .85, 1.9], [-1.35, .85, 1.9]]) p.push([rope, tube([[0, top + .2, mz], [x * .5, (top + y) / 2 - .12, (mz + z) / 2], [x, y, z]], .017, { n: 10, seg: 4 })]);
  // what a crew takes along: a barrel, a chest, rolled furs, coils of rope; the steering oar and a lantern at the stern
  p.push([plank, at(loft([[-.32, .2], [-.12, .26], [.12, .26], [.32, .2]], { seg: 14, cap: true }), -.62, .66, 2.9)], [iron, at(new T3.TorusGeometry(.252, .018, 5, 18).rotateX(Math.PI / 2), -.62, .8, 2.9)], [iron, at(new T3.TorusGeometry(.252, .018, 5, 18).rotateX(Math.PI / 2), -.62, .52, 2.9)], [dark, at(carve('wood', .72, .36, .42), .5, .54, 2.7, 0, .2)], [fur, at(loft([[-.42, .15], [-.38, .18], [.38, .18], [.42, .15]], { seg: 12, cap: true }), -.7, .5, -.9, Math.PI / 2, 0, .2)], [fur, at(loft([[-.42, .15], [-.38, .17], [.38, .17], [.42, .15]], { seg: 12, cap: true }), -.75, .52, -.5, Math.PI / 2, 0, -.1)]);
  for (let i = 0; i < 3; i++) p.push([rope, at(new T3.TorusGeometry(.2 - i * .02, .035, 5, 16).rotateX(Math.PI / 2), .8, .37 + i * .055, 1.1)]);
  p.push([plank, tube([[.75, 1.35, -3.1], [1.25, .85, -3.55], [1.45, -.5, -4.1]], [.04, .05, .05], { n: 10, seg: 6 })], [plank, at(carve('wood', .07, 1, .34), 1.46, -.5, -4.1, .3)], [iron, at(new T3.CylinderGeometry(.13, .15, .05, 8), 0, 2.02, -4.32)], [iron, at(new T3.ConeGeometry(.16, .14, 8), 0, 2.36, -4.32)], [lampM, at(new T3.CylinderGeometry(.09, .1, .24, 8), 0, 2.17, -4.32)]);
  // two heads for the bow: the ship's own dragon, and the sea serpent's for him who has killed one
  const head = (skin, horn, s) => { const q = []; q.push([skin, at(loft([[-.34, .1, .1], [-.2, .19, .2], [.02, .2, .19], [.3, .13, .12], [.55, .09, .075], [.62, .04, .04]], { seg: 12, cap: true }), 0, 3.42, 5.3, Math.PI / 2 - .12)], [skin, at(loft([[-.1, .1, .05], [.2, .09, .05], [.46, .05, .035]], { seg: 10, cap: true }), 0, 3.2, 5.42, Math.PI / 2 + .3)]); for (const e of [-1, 1]) { q.push([horn, tube([[e * .12, 3.55, 5.05], [e * .24, 3.75, 4.78], [e * .22, 3.98, 4.6], [e * .14, 4.06, 4.72]], [.05, .042, .026, .006], { n: 14, seg: 7 })], [eye, at(new T3.SphereGeometry(.035, 8, 6), e * .155, 3.5, 5.42)]); for (let i = 0; i < 4; i++) q.push([horn, at(new T3.ConeGeometry(.017, .08, 5), e * .075, 3.31, 5.55 + i * .08, Math.PI)]); for (let i = 0; i < s; i++) q.push([skin, at(new T3.ConeGeometry(.04, .34, 5), e * (.14 + i * .03), 3.42 - i * .12, 4.98 - i * .05, -1.9, 0, e * .5)]); } return join(q); };
  const bone = SM(0xdccfa8, { t: 'bone', roughness: .5 }); mold = { body: join(p), dragon: head(gold, bone, 2), serpent: head(SM(0x2b7c86, { t: 'scale', roughness: .45 }), glowMat(0x6af0ff, 1.8), 4), oar: null, sailM: new T3.MeshStandardMaterial({ map: sailTexture(), side: T3.DoubleSide, roughness: .95 }) };
  mold.oar = join([[plank, tube([[0, 0, 0], [1.5, 0, 0], [2.75, 0, 0]], [.035, .032, .028], { n: 6, seg: 6 })], [plank, at(carve('wood', .72, .03, .2), 3, 0, 0)], [plank, tube([[-.7, 0, 0], [0, 0, 0]], [.025, .035], { n: 3, seg: 6 })]]);
  return mold;
}
export function makeBoat(type) {
  const g = new THREE.Group();
  if (type === 'raft') {
    const wood = SM(0x7d5a3a, { t: 'wood' }), dark = SM(0x563d28, { t: 'wood' }), rope = SM(0xa38a5e, { t: 'cloth' }), p = [];
    for (let i = -3; i <= 3; i++) { const L = 3.5 + (i * 53 % 7) * .07, r = .2 + (i * 31 % 5) * .008; p.push([i % 2 ? wood : dark, at(loft([[-L / 2, r * .9], [-L / 4, r], [L / 4, r * .97], [L / 2, r * .86]], { seg: 10, sub: 2, cap: true, fold: (a, t) => .05 * Math.sin(a * 3 + t * 9 + i) }), i * .4, .05, (i % 2) * .08, Math.PI / 2)]); }
    for (const z of [-1.15, 0, 1.15]) { p.push([dark, tube([[-1.4, .27, z], [0, .29, z + .03], [1.4, .27, z]], .075, { n: 8, seg: 7 })]); for (let i = -3; i <= 3; i++) p.push([rope, at(new THREE.TorusGeometry(.2, .024, 5, 12).rotateY(Math.PI / 2), i * .4, .1, z)]); }
    p.push([dark, tube([[0, .1, .6], [.03, 1.5, .6], [0, 2.75, .6]], [.075, .065, .045], { n: 8, seg: 7 })], [dark, tube([[-.95, 2.45, .68], [.95, 2.5, .68]], .035, { n: 4, seg: 6 })], [wood, at(loft([[-.24, .16], [0, .2], [.24, .16]], { seg: 12, cap: true }), .85, .5, -.9)], [rope, tube([[0, 2.7, .6], [0, 1.4, -.5], [0, .3, -1.5]], .014, { n: 6, seg: 4 })]);
    g.add(join(p)); const s = sailMesh(1.75, 1.6, SM(0xcbb98f, { t: 'cloth', side: THREE.DoubleSide }), .3); s.position.set(0, 2.45, .72); g.add(s); g.userData.sail = s; g.userData.deck = .3; g.userData.stand = 0; return g;
  }
  const m = drakkarMold(); g.add(...m.body.children.map(o => o.clone())); const dragon = m.dragon.clone(), serpent = m.serpent.clone(); serpent.visible = false; g.add(dragon, serpent);
  const sail = sailMesh(4.3, 3.9, m.sailM, .85); sail.position.set(0, 5.42, .95); sail.scale.y = .16; g.add(sail);
  const oars = []; for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const z = -1.9 + i * .95 + (i > 2 ? .35 : 0), o = pivot(g, s * (beam(z / half) + .02), rail(z / half) + .05, z), a = m.oar.clone(); a.rotation.y = s < 0 ? Math.PI : 0; o.add(a); o.userData.s = s; oars.push(o); }
  Object.assign(g.userData, { sail, oars, deck: .36, stand: -2.75, figure: on => { dragon.visible = !on; serpent.visible = !!on; } }); return g;
}
// k: how hard the crew rows (0..1), up: the sail is set
export function animateBoat(g, dt, speed, up, t) {
  const u = g.userData; if (u.sail) { const q = u.sail.scale; q.y += ((up || !u.oars ? 1 : .16) - q.y) * Math.min(1, dt * 2.6); u.sail.scale.z = (up ? 1 : .35) * (1 + Math.sin(t * 2.3) * .07); }
  if (u.oars) { const row = !up && Math.abs(speed) > .6 ? 1 : 0; u.row = (u.row || 0) + (row - (u.row || 0)) * Math.min(1, dt * 3); u.ph = (u.ph || 0) + dt * (2.2 + Math.abs(speed) * .12) * Math.sign(speed || 1); const a = Math.sin(u.ph), b = Math.cos(u.ph); for (const o of u.oars) { const s = o.userData.s; o.rotation.set(0, s * (.12 + a * .42 * u.row) + s * (1 - u.row) * 1.15, s * (-(.3 + b * .16) * u.row + .12 * (1 - u.row))); } }
}
export const BOATS = { raft: { n: 'Пліт', speed: 7, turn: 1.2 }, drakkar: { n: 'Драккар', speed: 11, sail: 17, turn: .8 } };
