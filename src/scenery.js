// What makes each land look like itself: giants on the horizon, small things on the ground, things in the air.
// Only for the eyes (the giants also hold a treasure): the land, the resources and their ids stay exactly as they were, so old worlds open.
import * as THREE from 'three';
import { recarve, remember } from './timber.js';
import { leafCrown, leafDepth } from './foliage.js';
import { treeMaterial } from './gfx.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry } from './noise.js';
import { detail } from './detail.js';
import { U } from './gfx.js';
import { HALF, SIZE } from './world.js';
import { makeBoat } from './ships.js';

const V3 = THREE.Vector3, CELL = 100;
const col = (g, hex, dark = .55) => { // vertex colours, darker towards the ground
  if (g.index) g = g.toNonIndexed(); g.computeVertexNormals(); const c = new THREE.Color(hex), p = g.attributes.position, a = new Float32Array(p.count * 3); g.computeBoundingBox(); const y0 = g.boundingBox.min.y, h = g.boundingBox.max.y - y0 || 1;
  for (let i = 0; i < p.count; i++) { const k = dark + (1 - dark) * (p.getY(i) - y0) / h; a[i * 3] = c.r * k; a[i * 3 + 1] = c.g * k; a[i * 3 + 2] = c.b * k; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g;
};
const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => { const M = new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(sx, sy, sz)); return remember(g, M).applyMatrix4(M); };
const cyl = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n), box = (a, b, c) => new THREE.BoxGeometry(a, b, c), ico = (r, d = 1) => new THREE.IcosahedronGeometry(r, d), cone = (r, h, n = 6) => new THREE.ConeGeometry(r, h, n);
function tube(pts, r0, r1, seg = 20, side = 9) { // a tapering bent trunk, root or bone
  const c = new THREE.CatmullRomCurve3(pts.map(p => new V3(...p))), g = new THREE.TubeGeometry(c, seg, 1, side), p = g.attributes.position, q = new V3();
  for (let i = 0; i <= seg; i++) { c.getPointAt(i / seg, q); const r = r0 + (r1 - r0) * i / seg; for (let j = 0; j <= side; j++) { const k = i * (side + 1) + j; p.setXYZ(k, q.x + (p.getX(k) - q.x) * r, q.y + (p.getY(k) - q.y) * r, q.z + (p.getZ(k) - q.z) * r); } } g.computeVertexNormals(); return g;
}
const lump = (r, sd, flat = .8) => { const g = ico(r, 2), p = g.attributes.position, q = mulberry(sd), k = [q() * 6, q() * 6, q() * 6]; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, m = 1 + .14 * Math.sin(x * 4 + k[0]) * Math.sin(z * 3.6 + k[1]) + .1 * Math.sin(y * 5 + k[2]); p.setXYZ(i, x * r * m, y * r * m * flat, z * r * m); } return g; };

// ---------- small things on the ground ----------
// solid: lit geometry, glow: parts that shine. n: how many in the whole land
function kinds() {
  const M = (...g) => mergeGeometries(g);
  const shroom = (x, z, h, r, sd) => [col(at(cyl(.06 * h + .02, .1 * h + .03, h, 6), x, h / 2, z), 0xb9b4c8), at(new THREE.SphereGeometry(r, 9, 5, 0, 6.3, 0, 1.5), x, h * .92, z, 0, sd, .1, 1, .7, 1)];
  const S1 = shroom(0, 0, 1.1, .42, 1), S2 = shroom(.5, .25, .65, .26, 2), S3 = shroom(-.4, .35, .45, .2, 3), glow = (...g) => { const m = M(...g.map(q => { q = q.index ? q.toNonIndexed() : q; q.deleteAttribute('uv'); return q; })); return m; };
  const spike = (x, z, h, r, tilt, a, c, d) => col(at(cone(r, h, 5), x, h * .42, z, Math.cos(a) * tilt, a, Math.sin(a) * tilt), c, d);
  return {
    poppy: { b: 0, n: 700, clump: 7, far: 95, solid: M(...[0, 1, 2].flatMap(i => { const a = i * 2.1, x = Math.cos(a) * .22, z = Math.sin(a) * .22, h = .55 + i * .08; return [col(at(cyl(.012, .016, h, 3), x, h / 2, z), 0x4a7a30), col(at(new THREE.SphereGeometry(.085, 6, 4, 0, 6.3, 0, 1.7), x, h, z, .3, 0, .2), 0xd8402c, .8)]; })) },
    shroom: { b: 1, n: 230, clump: 3, far: 190, solid: M(S1[0], S2[0], S3[0]), glow: glow(S1[1], S2[1], S3[1]), c: 0x1f9fe8, k: .95 },
    moss: { b: 1, n: 260, clump: 1, far: 200, solid: M(col(lump(1.3, 4, .7), 0x3c5a2c), col(at(lump(.75, 9, .7), 1.2, -.1, .5), 0x46682f), col(at(lump(.5, 2, .7), -1, -.1, .8), 0x5d6258)) },
    lily: { b: 2, n: 420, clump: 5, far: 120, water: true, solid: M(...[[0, 0, .5], [.8, .4, .36], [-.5, .7, .42]].flatMap(([x, z, r], i) => [col(at(new THREE.CircleGeometry(r, 12, .3, 5.7).rotateX(-Math.PI / 2), x, .02 + i * .004, z, 0, i * 2, 0), 0x3f7a34, 1), ...(i ? [] : [col(at(cone(.13, .2, 6), x + .1, .13, z), 0xf0c8dc, .7)])])) },
    root: { b: 2, n: 360, clump: 1, far: 200, solid: M(col(tube([[-1.7, -.4, 0], [-1.1, 1.1, .2], [0, 1.7, 0], [1, .9, -.3], [1.5, -.4, -.2]], .3, .13), 0x3a3022), col(tube([[-.4, -.3, 1.2], [-.1, .8, .6], [.2, 1.5, 0]], .18, .1, 12, 7), 0x3f3526), col(tube([[.3, -.3, -1.3], [.3, .7, -.7], [0, 1.5, -.05]], .16, .09, 12, 7), 0x3a3022)) },
    bulb: { b: 2, n: 460, clump: 4, far: 170, solid: col(M(tube([[0, 0, 0], [.1, .7, 0], [.35, 1.15, 0]], .05, .03, 8, 5), tube([[.1, 0, .2], [0, .5, .3], [-.2, .8, .35]], .04, .025, 8, 5)), 0x4a5a2a), glow: glow(at(ico(.14, 1), .4, 1.05, 0), at(ico(.1, 1), -.24, .74, .36)), c: 0x86e02a, k: 1.1 },
    ice: { b: 3, n: 330, clump: 2, far: 240, solid: M(spike(0, 0, 3.4, .55, .1, 0, 0xaedcf2, .5), spike(.7, .2, 2.1, .4, .35, 1.2, 0x9cd0ec, .5), spike(-.6, .4, 1.7, .34, .4, 3.4, 0xbfe6f8, .5), spike(.1, -.7, 1.3, .3, .5, 5, 0xaedcf2, .5)) },
    drift: { b: 3, n: 260, clump: 1, far: 200, solid: col(at(lump(2.2, 6, .3), 0, -.15, 0, 0, 0, 0, 1.4, 1, .8), 0xe6eef6, .85) },
    spire: { b: 4, n: 250, clump: 2, far: 240, solid: M(spike(0, 0, 4.2, .7, .08, 0, 0x2a2230, .5), spike(.9, .3, 2.4, .5, .32, .8, 0x322838, .5), spike(-.7, -.5, 1.8, .42, .4, 4, 0x2a2230, .5)), glow: glow(at(cone(.1, 1.2, 4), .28, 1.2, .5, .1, 0, 0), at(cone(.07, .8, 4), -.3, 1.7, .32, .1, 0, 0)), c: 0xff5a1a, k: 1.7 },
    bones: { b: 4, n: 130, clump: 1, far: 160, solid: M(...[0, 1, 2, 3].map(i => col(at(new THREE.TorusGeometry(.75 - i * .09, .055, 5, 10, 2.7), 0, .05, i * .42 - .6, 0, 0, .22), 0xcabf9f, .7)), col(at(ico(.34, 1), 0, .26, 1.15, 0, 0, 0, .85, .8, 1.15), 0xd6ccae, .7)) },
  };
}

// ---------- giants ----------
const carved = o => { o.stone.userData.carve = o.dark.userData.carve = 'block'; return o; };
let MT = null; const mats = () => MT ||= carved({
  stone: detail(new THREE.MeshStandardMaterial({ color: 0xa6a69c, flatShading: true, roughness: .92 }), 'rock', { box: true, s: .3, bump: .1 }), dark: detail(new THREE.MeshStandardMaterial({ color: 0x74776f, flatShading: true, roughness: .95 }), 'rock', { box: true, s: .3, bump: .1 }),
  bark: detail(new THREE.MeshStandardMaterial({ color: 0x4a382a, roughness: .95 }), 'bark', { s: .3, bump: .16 }), leaf: detail(new THREE.MeshStandardMaterial({ color: 0x2f6a4c, roughness: .85 }), 'leaf', { s: .22, bump: .12 }), leaf2: detail(new THREE.MeshStandardMaterial({ color: 0x3f8a5a, roughness: .85 }), 'leaf', { s: .22, bump: .12 }),
  bone: detail(new THREE.MeshStandardMaterial({ color: 0xc9bf9f, roughness: .8 }), 'rock', { s: .4, bump: .05 }), ice: new THREE.MeshStandardMaterial({ color: 0xa8d8f0, roughness: .16, metalness: .1, flatShading: true, emissive: 0x1d4a66, emissiveIntensity: .5 }),
  steel: detail(new THREE.MeshStandardMaterial({ color: 0x6a6f78, metalness: .7, roughness: .5, flatShading: true }), 'rock', { box: true, s: .25, bump: .05 }), gold: new THREE.MeshStandardMaterial({ color: 0xb98a3a, metalness: .75, roughness: .45, flatShading: true }), black: new THREE.MeshStandardMaterial({ color: 0x241d2a, roughness: .25, flatShading: true }),
});
const glowM = (c, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });
function giant(parts) { // one mesh for each material
  const g = new THREE.Group(), by = new Map(); for (const [m, geo0] of parts) { const geo = m.userData.carve ? recarve(geo0, m.userData.carve) : geo0; let q = geo.index ? geo.toNonIndexed() : geo; q.computeVertexNormals(); for (const k in q.attributes) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); if (!by.has(m)) by.set(m, []); by.get(m).push(q); }
  for (const [m, l] of by) { if (l.some(q => !q.attributes.uv)) l.forEach(q => q.deleteAttribute('uv')); const o = new THREE.Mesh(mergeGeometries(l), m); o.castShadow = !m.isMeshBasicMaterial; o.receiveShadow = true; g.add(o); } return g;
}
// solid: [x, z, turn, half width, half depth, from, to] for walking around it
export const GIANTS = [
  { id: 'g0', b: 0, n: 'Кам’яний Вартовий', r: 13, build: () => { const m = mats(), q = mulberry(5), p = [], B = (a, b, c, x, y, z, rx = 0, ry = 0, rz = 0, t = m.stone) => p.push([t, at(box(a, b, c), x, y, z, rx, ry, rz)]);
    B(11, 1.4, 9, 0, .4, 0, 0, 0, 0, m.dark); B(9, 1, 7, 0, 1.5, 0); for (const s of [-1, 1]) { B(2, 6.4, 2.3, s * 1.6, 5, 0); B(2.3, 1, 3.3, s * 1.6, 2.2, .5, 0, 0, 0, m.dark); } B(5.4, 2.2, 2.9, 0, 8.9, 0, 0, 0, 0, m.dark); B(5.8, 5, 3, 0, 12, 0); B(6.6, 1.3, 3.4, 0, 14.6, 0, 0, 0, 0, m.dark);
    B(1.7, 6, 1.9, -4, 11.6, .5, -.25, 0, -.12); B(1.8, 3, 1.9, 4, 13, 0, 0, 0, .1); // the right arm is broken off
    p.push([m.stone, at(lump(1.75, 8, 1.1), 0, 16.9, .1)], [m.dark, at(new THREE.SphereGeometry(1.95, 12, 7, 0, 6.3, 0, 1.5), 0, 17.2, 0)]); for (const s of [-1, 1]) p.push([m.stone, tube([[s * 1.8, 17.6, 0], [s * 3, 18.6, 0], [s * 3.1, 20.3, .3]], .42, .06, 10, 6)]); B(1.3, 2.4, .5, 0, 15.3, 1.6, .15);
    p.push([m.dark, at(cyl(3.3, 3.3, .55, 18), -5, 6.6, 2.4, Math.PI / 2 - .12, 0, 0)], [m.stone, at(cyl(.9, .9, .9, 12), -5, 6.6, 2.75, Math.PI / 2 - .12, 0, 0)]); // shield
    B(1.5, 11, .5, 9.5, 1.3, 4, 1.35, .7, 0); B(3.6, .8, .9, 8, 1.6, -1.6, .2, .7, 0, m.dark); B(1.6, 4.4, 1.7, 7, .9, -5, .1, .4, 1.4); for (let i = 0; i < 9; i++) { const a = q() * 6.3, d = 7 + q() * 5; B(.7 + q() * 1.3, .6 + q(), .7 + q(), Math.cos(a) * d, .2, Math.sin(a) * d, q(), q() * 3, q(), q() < .5 ? m.stone : m.dark); }
    const eye = glowM(0x9fe8ff, 2.6); for (const s of [-1, 1]) p.push([eye, at(box(.42, .16, .2), s * .62, 17, 1.72)]); return giant(p); }, solid: [[0, 0, 0, 5.5, 4.5, -2, 1.1], [0, 0, 0, 4.5, 3.5, 1.1, 2], [-1.6, 0, 0, 1.1, 1.3, 2, 9], [1.6, 0, 0, 1.1, 1.3, 2, 9]], chest: [0, 6.6] },
  { id: 'g1', b: 1, n: 'Прадерево', r: 12, build: () => { const m = mats(), q = mulberry(11), p = [], crown = [];
    p.push([m.bark, tube([[0, -1, 0], [.6, 7, .3], [-.5, 15, -.4], [.3, 23, 0], [0, 31, .4]], 3.5, 1.5, 26, 13)], [m.bark, tube([[1.6, -1, .6], [2, 7, 1], [.4, 15, .8], [-1.2, 22, .4]], 1.9, .8, 22, 9)]);
    for (let i = 0; i < 9; i++) { const a = i * .7 + q() * .3, L = 8 + q() * 4; p.push([m.bark, tube([[Math.cos(a) * 1.8, 3.6, Math.sin(a) * 1.8], [Math.cos(a) * 4.4, 1.9 + q(), Math.sin(a) * 4.4], [Math.cos(a + .2) * L * .8, .6, Math.sin(a + .2) * L * .8], [Math.cos(a + .3) * L, -1, Math.sin(a + .3) * L]], 1.15, .25, 14, 8)]); }
    for (let i = 0; i < 8; i++) { const a = i * .785 + q() * .4, y = 20 + q() * 9, L = 7 + q() * 5; p.push([m.bark, tube([[0, y, 0], [Math.cos(a) * L * .5, y + 2.4, Math.sin(a) * L * .5], [Math.cos(a) * L, y + 4.5, Math.sin(a) * L]], .8, .25, 10, 7)]); crown.push([Math.cos(a) * L, y + 5.6, Math.sin(a) * L, 4.6 + q() * 1.8]); }
    crown.push([0, 37.5, 0, 6.6], [3.5, 34.5, 3, 5.8], [-4, 35, -2.6, 5.4]);
    const g = glowM(0x1fa8ec, 1.05), s = glowM(0xffe9a0, 2.2); for (let i = 0; i < 15; i++) { const a = q() * 6.3, y = 2.4 + i * .75; p.push([g, at(new THREE.SphereGeometry(.5 + q() * .5, 9, 5, 0, 6.3, 0, 1.5), Math.cos(a) * (3.3 - y * .04), y, Math.sin(a) * (3.3 - y * .04), 0, 0, 0, 1, .38, 1)]); }
    for (let i = 0; i < 16; i++) { const a = q() * 6.3, d = 5 + q() * 9; p.push([s, at(ico(.16, 0), Math.cos(a) * d, 13 + q() * 12, Math.sin(a) * d)]); } const g0 = giant(p), top = new THREE.Mesh(leafCrown(crown, [0x3f6a4a, 0x4f7d50, 0x356045], { per: 46, size: .46, seed: 5, flat: .6 }), treeMaterial()); top.castShadow = top.receiveShadow = true; top.customDepthMaterial = leafDepth(); g0.add(top); return g0; }, solid: [[0, 0, 0, 2.7, 2.7, -2, 30], [0, 0, .785, 2.7, 2.7, -2, 30], [1.7, .8, 0, 1.6, 1.6, -2, 16]], chest: [4.6, 5.4] },
  { id: 'g2', b: 2, n: 'Кістяк Левіафана', r: 17, build: () => { const m = mats(), p = [], rib = (z, h, w, t) => { for (const s of [-1, 1]) p.push([m.bone, tube([[s * .5, h * .55 - 1, z], [s * w * .8, h * .85, z + .4 * t], [s * w, h * .45, z + .9 * t], [s * w * .72, -1.2, z + 1.3 * t]], .5, .16, 16, 8)]); };
    for (let i = 0; i < 8; i++) { const k = i / 7; rib(-13 + i * 3, 9.5 * Math.sin(.6 + k * 1.7), 5.4 * Math.sin(.6 + k * 1.7), 1 - k); } for (let i = 0; i < 13; i++) { const z = -16 + i * 2.4, k = i / 12, y = Math.max(.1, 4.2 * Math.sin(k * 2.7) + .1); p.push([m.bone, at(cyl(.75, .85, 1.7, 8), 0, y, z, Math.PI / 2 + (k - .5) * .5, 0, 0)], [m.bone, at(cone(.32, 1.7, 5), 0, y + 1.3, z)]); }
    p.push([m.bone, at(lump(3.3, 3, .72), 0, 1.7, 16.5, .12, 0, 0, .9, 1, 1.35)], [m.bone, at(box(3.6, .8, 4.6), 0, .1, 19.4, .16, 0, 0)]); for (const s of [-1, 1]) { p.push([m.bone, tube([[s * 1.5, 1.7, 19.6], [s * 2.5, .9, 21.6], [s * 2.2, 2.8, 23]], .42, .06, 12, 7)], [m.dark, at(new THREE.SphereGeometry(.82, 10, 7), s * 1.85, 2.5, 18.2)]); for (let i = 0; i < 5; i++) p.push([m.bone, at(cone(.18, 1, 5), s * (.4 + i * .28), .2, 21.6 - i * .35, Math.PI, 0, 0)]); }
    const e = glowM(0xa8ff5a, 2); for (const s of [-1, 1]) p.push([e, at(ico(.3, 1), s * 2.1, 2.5, 18.7)]); return giant(p); }, solid: [[0, 16.5, 0, 2.7, 4, -2, 3.4], [0, 19.6, 0, 1.8, 2.3, -2, .6]], chest: [0, 4] },
  { id: 'g3', b: 3, n: 'Вмерзлий Драккар', r: 13, build: () => { const m = mats(), q = mulberry(21), p = []; for (let i = 0; i < 34; i++) { const a = i / 34 * 6.28 + q() * .2, e = 1 + q() * .35, x = Math.cos(a) * 6 * e, z = Math.sin(a) * 13 * e, h = 3 + q() * 8 * (Math.abs(Math.sin(a)) * .5 + .5); p.push([m.ice, at(cone(.7 + q() * .9, h, 5), x, h * .36, z, (q() - .5) * .6, q() * 3, (q() - .5) * .6)]); }
    p.push([m.ice, at(lump(5, 13, .4), 1, -.3, 2, 0, 0, 0, 1.2, 1, 2.3)]); const g = giant(p), b = makeBoat('drakkar'); b.scale.setScalar(2.5); b.position.set(0, 1.9, 0); b.rotation.set(-.17, 0, .24); b.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); g.add(b); return g; }, solid: [[0, 0, 0, 3.4, 10.5, -2, 2.6]], chest: [7.6, -3] },
  { id: 'g4', b: 4, n: 'Меч Змієборця', r: 13, build: () => { const m = mats(), q = mulberry(31), p = [], tilt = o => at(o, 0, 0, 0, .13, 0, .2); const bl = box(3.4, 26, .9), bp = bl.attributes.position; for (let i = 0; i < bp.count; i++) if (bp.getY(i) < 0) bp.setX(i, bp.getX(i) * .8);
    p.push([m.steel, tilt(at(bl, 0, 12, 0))], [m.black, tilt(at(box(.8, 25, 1), 0, 12.4, 0))], [m.gold, tilt(at(box(10.5, 1.5, 1.9), 0, 25.6, 0))], [m.black, tilt(at(cyl(.62, .7, 6, 9), 0, 29.2, 0))], [m.gold, tilt(at(ico(1.35, 1), 0, 33, 0))]); for (const s of [-1, 1]) p.push([m.gold, tilt(at(ico(1.1, 0), s * 5.4, 25.6, 0))]); for (let i = 0; i < 5; i++) p.push([m.gold, tilt(at(new THREE.TorusGeometry(.74, .13, 5, 10), 0, 27 + i, 0, Math.PI / 2))]);
    const g = glowM(0xff5a1a, 2.6), l = glowM(0xff6a1a, 1.7); for (let i = 0; i < 8; i++) { const y = 6 + i * 2.1; p.push([g, tilt(at(box(.16, 1.2, 1.06), 0, y, 0))], [g, tilt(at(box(.7, .15, 1.06), 0, y + (i % 2 ? .3 : -.3), 0, 0, 0, i % 3 - 1))]); }
    p.push([l, at(new THREE.CircleGeometry(4.4, 20).rotateX(-Math.PI / 2), 0, .22, 0)]); for (let i = 0; i < 20; i++) { const a = i / 20 * 6.28, r = 4.4 + q() * 1.6, h = 1 + q() * 3.4; p.push([m.black, at(cone(.6 + q() * .7, h, 5), Math.cos(a) * r, h * .32, Math.sin(a) * r, Math.sin(a) * .4, 0, -Math.cos(a) * .4)]); } return giant(p); }, solid: [[0, 0, 0, 3, 3, -2, 8]], chest: [0, 8.2] },
];

export function createScenery(c) { // c: { scene, world, seed, RES, builds, busy(x, z, r) }
  const { scene, world, seed } = c, group = new THREE.Group(), cells = [], giants = []; scene.add(group);
  const solidM = world.cutAware(detail(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide }), 'rock', { s: .5, bump: .04, amt: .6 })); // nothing of this grows through floors and camp fires
  // ---- giants: each stands where the land is flat enough and nothing else is near
  GIANTS.forEach((d, i) => {
    const r = mulberry(seed ^ (0x61A27 + i * 977)); let best = null, bs = 1e9;
    for (let t = 0; t < 6000; t++) {
      const a = r() * 6.28, q = (d.b ? 90 : 48) + r() * (d.b ? 520 : 330), x = Math.cos(a) * q, z = Math.sin(a) * q, h = world.groundY(x, z); if (world.biomeAt(x, z) !== d.b || h < (d.b === 2 ? .8 : 2.5) || c.busy(x, z, d.r + (d.b ? 24 : 5)) || giants.some(o => Math.hypot(o.x - x, o.z - z) < (d.b ? 150 : 90))) continue;
      let s = 0; for (let k = 0; k < 8; k++) { const px = x + Math.cos(k * .785) * d.r * .8, pz = z + Math.sin(k * .785) * d.r * .8; s += Math.abs(world.groundY(px, pz) - h) + (world.biomeAt(px, pz) === d.b ? 0 : 2); } if (s < bs) { bs = s; best = { x, z, h }; } if (s < 5) break;
    }
    if (!best) return; const g = d.build(), turn = r() * 6.28; let y = best.h; for (let k = 0; k < 6; k++) y = Math.min(y, world.groundY(best.x + Math.cos(k) * 5, best.z + Math.sin(k) * 5)); g.position.set(best.x, y - .15, best.z); g.rotation.y = turn;
    const cs = Math.cos(turn), sn = Math.sin(turn), put = (x, z) => [x * cs + z * sn, -x * sn + z * cs], [hx, hz] = put(...d.chest);
    scene.add(g); giants.push({ ...d, x: best.x, z: best.z, y, g, turn, solids: d.solid.map(([x, z, t, ...o]) => [...put(x, z), t + turn, ...o]), cx: best.x + hx, cz: best.z + hz });
  });
  // ---- small things, drawn by squares of land
  const K = kinds(), solid = new Map(), up = new V3(0, 1, 0), q4 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), sc = new V3(), nm = new V3(), tq = new THREE.Quaternion(), cc = new THREE.Color();
  Object.entries(K).forEach(([name, k], ki) => {
    const r = mulberry(seed ^ (0x5CE2E + ki * 7919)), by = new Map(), glow = k.glow && world.cutAware(glowM(k.c, k.k)); let left = k.n;
    for (let t = 0; t < 24000 && left > 0; t++) {
      const x0 = (r() - .5) * SIZE * .9, z0 = (r() - .5) * SIZE * .9; if (k.water ? !(world.groundY(x0, z0) < -.25 && world.groundY(x0, z0) > -1.6) : world.biomeAt(x0, z0) !== k.b) continue;
      if (k.water && ![0, 1, 2, 3].some(i => world.biomeAt(x0 + Math.cos(i * 1.57) * 26, z0 + Math.sin(i * 1.57) * 26) === k.b)) continue;
      for (let i = 0; i < k.clump && left > 0; i++) {
        const x = x0 + (i ? (r() - .5) * 11 : 0), z = z0 + (i ? (r() - .5) * 11 : 0), h = world.groundY(x, z), sl = world.slopeAt(x, z), s = .7 + r() * .75, rot = r() * 6.28;
        if (k.water ? h > -.2 || h < -2.2 : h < 1.2 || sl > (k.b === 3 ? 1.1 : .8) || c.busy(x, z, 9)) continue;
        left--; q4.setFromAxisAngle(up, rot); if (!k.water && sl > .1) { nm.set(world.groundY(x - 1, z) - world.groundY(x + 1, z), 2, world.groundY(x, z - 1) - world.groundY(x, z + 1)).normalize(); tq.setFromUnitVectors(up, nm); q4.premultiply(tq.slerp(new THREE.Quaternion(), .5)); }
        const key = Math.floor((x + HALF) / CELL) + ':' + Math.floor((z + HALF) / CELL); if (!by.has(key)) by.set(key, []); by.get(key).push(m4.compose(new V3(x, k.water ? .05 : h - .08, z), q4, sc.setScalar(s)).clone());
      }
    }
    for (const [key, l] of by) {
      const [i, j] = key.split(':').map(Number), cell = { x: -HALF + (i + .5) * CELL, z: -HALF + (j + .5) * CELL, far: k.far, l: [] };
      for (const [geo, mat] of [[k.solid, solidM], [k.glow, glow]]) if (geo) { const im = new THREE.InstancedMesh(geo, mat, l.length); l.forEach((m, n) => { im.setMatrixAt(n, m); if (mat === solidM) im.setColorAt(n, cc.setScalar(.86 + (n * 37 % 10) * .028)); }); im.receiveShadow = true; im.computeBoundingSphere(); im.visible = false; group.add(im); cell.l.push(im); }
      cells.push(cell);
    }
    solid.set(name, by);
  });
  // ---- the air: motes that follow the eye. Colour, size, rise, flicker by land and hour
  const n = 420, bx = 38, pos = new Float32Array(n * 3), pr = mulberry(77); for (let i = 0; i < n * 3; i++) pos[i] = pr() * bx;
  const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const au = { uTime: U.uTime, uCam: { value: new V3() }, uCol: { value: new THREE.Color() }, uSize: { value: 1 }, uAmt: { value: 0 }, uRise: { value: 0 }, uBlink: { value: 0 }, uPart: { value: 1 } };
  const air = new THREE.Points(ag, new THREE.ShaderMaterial({ uniforms: au, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uTime, uSize, uRise, uBlink, uPart; uniform vec3 uCam; varying float vA; void main(){ vec3 p = position; float h = fract(position.x * 3.17 + position.z * 1.31); p.y += uTime * uRise * (.6 + h); p.x += sin(uTime * (.3 + h * .5) + position.y * 2.) * 1.4; p.z += cos(uTime * (.25 + h * .4) + position.x * 2.) * 1.4;
      vec3 o = uCam - ${(bx / 2).toFixed(1)}; p = o + mod(p - o, ${bx.toFixed(1)}); vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = uSize * (.6 + h) * 90. / max(-mv.z, .6);
      vA = smoothstep(${(bx / 2).toFixed(1)}, ${(bx / 4).toFixed(1)}, length(p - uCam)) * smoothstep(1., 3., -mv.z) * mix(1., pow(max(sin(uTime * (1. + h * 1.6) + h * 40.), 0.), 3.), uBlink) * step(h, uPart); }`,
    fragmentShader: 'uniform vec3 uCol; uniform float uAmt; varying float vA; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(uCol, (smoothstep(.5, 0., d) * .5 + smoothstep(.16, 0., d)) * vA * uAmt); }' }));
  air.frustumCulled = false; air.renderOrder = 9; scene.add(air);
  // ---- birds: a few wide circles high above
  const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .35, 0, 0, -.35, -1.25, 0, -.18, 0, 0, .35, 0, 0, -.35, 1.25, 0, -.18, 0, .02, .75, -.12, 0, 0, .12, 0, 0], 3));
  const bi = new THREE.InstancedBufferGeometry(); bi.setAttribute('position', wing.attributes.position); const ph = new Float32Array(26 * 2); for (let i = 0; i < 26; i++) { ph[i * 2] = pr(); ph[i * 2 + 1] = pr(); } bi.setAttribute('aP', new THREE.InstancedBufferAttribute(ph, 2)); bi.instanceCount = 26;
  const bu = { uTime: U.uTime, uC: { value: new V3() }, uDay: U.uDayL, uH: U.uSkyH, uOn: { value: 1 } }, birds = new THREE.Mesh(bi, new THREE.ShaderMaterial({ uniforms: bu, side: THREE.DoubleSide, transparent: true,
    vertexShader: 'attribute vec2 aP; uniform float uTime; uniform vec3 uC; varying float vD; void main(){ float fl = floor(aP.x * 4.), sp = .1 + fl * .02, a = uTime * sp + fl * 1.7 + aP.y * .55, R = 46. + fl * 26. + aP.x * 9.; vec3 p = position; float flap = sin(uTime * (7. + aP.y * 3.) + aP.x * 30.) * smoothstep(-.3, .6, sin(uTime * .5 + aP.y * 9.)); p.y += abs(p.x) * flap * .6; float c = cos(-a), s = sin(-a); p = vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c); vec3 w = uC + vec3(cos(a) * R, 34. + fl * 7. + sin(a * 3. + aP.y * 6.) * 3., sin(a) * R) + p; vec4 mv = viewMatrix * vec4(w, 1.); vD = -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform float uDay, uOn; uniform vec3 uH; varying float vD; void main(){ float f = smoothstep(90., 330., vD); gl_FragColor = vec4(mix(vec3(.03, .035, .04), uH, f), uOn * (1. - f) * smoothstep(.35, .7, uDay)); }' }));
  birds.frustumCulled = false; birds.renderOrder = 4; scene.add(birds);

  // by land: [day, night], each [colour, size, amount, rise, blink, part of the motes]
  const AIR = [[[0xfff0b0, .35, .32, .12, 0, .5], [0xd8ff6a, .8, 1, .08, 1, .55]], [[0xd8f0b0, .35, .3, .1, 0, .6], [0x6ae8ff, .8, .9, .12, 1, .7]], [[0xb8e070, .5, .3, .16, .3, .8], [0xa8ff5a, 1, .85, .2, 1, .8]], [[0xeaf6ff, .4, .6, -.5, .8, 1], [0xbfe8ff, .45, .7, -.4, .8, 1]], [[0xff8a3a, .6, .75, .8, .2, .8], [0xff6a1a, .8, 1, .9, .2, 1]]];
  let slow = 0; const want = new THREE.Color();
  function update(dt, p, b, night, open) { // open = under the sky and no storm
    const [cl, sz, am, ri, bl, pt] = AIR[b][night > .5 ? 1 : 0], k = Math.min(1, dt * .8); au.uCol.value.lerp(want.setHex(cl), k); au.uSize.value += (sz - au.uSize.value) * k; au.uAmt.value += ((open ? am : 0) - au.uAmt.value) * k; au.uRise.value = ri; au.uBlink.value += (bl - au.uBlink.value) * k; au.uPart.value = pt;
    bu.uC.value.x += (p.x - bu.uC.value.x) * Math.min(1, dt * .03); bu.uC.value.z += (p.z - bu.uC.value.z) * Math.min(1, dt * .03); bu.uC.value.y = Math.max(8, p.y); if (Math.hypot(p.x - bu.uC.value.x, p.z - bu.uC.value.z) > 260) bu.uC.value.set(p.x, p.y, p.z); bu.uOn.value += ((open && b < 4 ? 1 : 0) - bu.uOn.value) * k;
    if ((slow -= dt) > 0) return; slow = .4; for (const q of cells) { const on = Math.hypot(q.x - p.x, q.z - p.z) < q.far + CELL * .5; for (const m of q.l) m.visible = on; }
    for (const g of giants) g.g.visible = Math.hypot(g.x - p.x, g.z - p.z) < 640;
  }
  function clear(x, z, r) { // nothing small grows where something big was put later
    const m = new THREE.Matrix4(), v = new V3(), none = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const q of cells) { if (Math.abs(q.x - x) > r + CELL || Math.abs(q.z - z) > r + CELL) continue; for (const im of q.l) for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, m); v.setFromMatrixPosition(m); if (Math.hypot(v.x - x, v.z - z) < r) { im.setMatrixAt(i, none); im.instanceMatrix.needsUpdate = true; } } }
  }
  return { update, clear, giants, group, air, birds, cam: au.uCam.value, hide(on) { group.visible = air.visible = birds.visible = !on; for (const g of giants) g.g.visible = !on; } };
}
