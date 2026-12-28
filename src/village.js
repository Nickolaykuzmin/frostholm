// Houses and furniture after the painted sheet: thatched roofs, a workbench with a vice, a bed with carved posts, a laid table, a forge with a hood,
// a portal of two standing stones. Sizes and what stops the hero are those of build.js; here is only how it looks.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hewn, place, weather, carving } from './stone.js';
import { propMaterial } from './gfx.js';

const PI = Math.PI, h2 = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .85, flatShading: true, ...o }), kept = {}, once = (n, f) => kept[n] ||= f();
const M = { brass: mat(0xc8963e, { metalness: .7, roughness: .4 }), steel: mat(0x8b929c, { metalness: .65, roughness: .4 }), linen: mat(0xd9cdb4, { roughness: 1 }), red: mat(0x8f342c, { roughness: 1 }), wool: mat(0xe2d8c4, { roughness: 1 }), apple: mat(0xb5352a, { roughness: .5 }), straw: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }) };
let rock = null; const rockM = () => rock ||= propMaterial();
const add = (g, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
const cyl = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n), stud = (g, x, y, z, r = .03) => add(g, new THREE.SphereGeometry(r, 7, 5), M.brass, x, y, z);

// one slope of thatch, in the place of a slab 2.1 × 2.9 leaning by 45 degrees: rows of straw locks, each row over the next one down (z). No large spots in the
// colour: the same piece stands many times side by side.
const strawGeo = () => once('straw', () => {
  const P = [], K = [], c = new THREE.Color(), lo = new THREE.Color(0x5c4a2c), mid = new THREE.Color(0x927848), hi = new THREE.Color(0xb9a06c), rows = 7, n = 34, W = 1.06, L = 2.94 / rows;
  const tri = (a, b, d, ka, kb, kd) => { P.push(...a, ...b, ...d); for (const q of [ka, kb, kd]) K.push(q.r, q.g, q.b); };
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
    const s = j * 57 + i, x0 = -W + i / n * W * 2, w = W * 2 / n, x1 = x0 + w * 1.12, m = x0 + w * (.4 + h2(s, 1) * .3), z0 = -1.47 + j * L - .06, z1 = z0 + L + .12 + (h2(s, 2) - .5) * .1, up = .03 + h2(s, 3) * .02, y0 = .035, y1 = .105 + h2(s, 4) * .025, t = h2(s, 5);
    const root = c.copy(lo).lerp(mid, .35 + t * .3).clone(), tip = c.copy(mid).lerp(hi, t * .9).clone(), dark = c.copy(lo).multiplyScalar(.7).clone(), A = [x0, y0, z0], B = [x1, y0, z0], M0 = [m, y0 + up, z0], C = [x0, y1 - .02, z1 - .05], D = [x1, y1 - .02, z1 - .05], M1 = [m, y1 + up * .5, z1], F = [m, y1 - .075, z1 - .03];
    tri(A, C, M0, root, tip, root); tri(M0, C, M1, root, tip, tip); tri(M0, M1, B, root, tip, root); tri(B, M1, D, root, tip, tip); tri(C, F, M1, dark, dark, tip); tri(M1, F, D, tip, dark, dark);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.computeVertexNormals(); return g;
});
const ringPic = () => { const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); const r = g.createRadialGradient(128, 128, 20, 128, 128, 126); r.addColorStop(0, 'rgba(20,70,90,.35)'); r.addColorStop(.62, 'rgba(30,130,150,.42)'); r.addColorStop(.82, 'rgba(110,240,245,.95)'); r.addColorStop(.88, 'rgba(230,255,255,1)'); r.addColorStop(.94, 'rgba(60,200,215,.7)'); r.addColorStop(1, 'rgba(20,120,140,0)'); g.fillStyle = r; g.fillRect(0, 0, N, N); g.lineWidth = 3; g.lineCap = 'round'; for (let i = 0; i < 16; i++) { const a = i * .4, q = 30 + i * 5; g.strokeStyle = `rgba(150,250,250,${.12 + i % 4 * .07})`; g.beginPath(); g.arc(128, 128, q, a, a + 1.2 + i % 3 * .5); g.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

export const VILLAGE = {
  roof(g, { bx, BMAT: B }) {
    bx(g, 2.1, .07, 2.9, B.wood2, 0, .94, 0, PI / 4); for (let i = 0; i < 2; i++) bx(g, 2.12, .12, .14, B.post, 0, i ? 1.93 : .02, i ? -.99 : .99, PI / 4);
    add(g, strawGeo().clone(), M.straw, 0, .97, .02, PI / 4);
  },
  bench(g, { bx, BMAT: B }) {
    for (let i = 0; i < 4; i++) bx(g, 1.8, .15, .195, B.wood, 0, .85, -.3 + i * .2); bx(g, 1.84, .1, .06, B.post, 0, .8, .41); bx(g, 1.84, .1, .06, B.post, 0, .8, -.41);
    for (const x of [-1, 1]) { for (const z of [-1, 1]) { const l = bx(g, .17, .82, .17, B.post, x * .74, .39, z * .29); l.rotation.set(z * -.07, 0, x * .06); stud(g, x * .77, .16, z * .4, .032); } bx(g, .1, .12, .5, B.post, x * .75, .27, 0); }
    bx(g, 1.4, .06, .46, B.wood2, 0, .32, 0); for (const [x, y, r] of [[.1, .39, .1], [.3, .39, -.06], [.2, .46, .02]]) bx(g, .7, .07, .13, B.wood, x, y, (x - .2) * 1.2).rotation.y = r;
    add(g, cyl(.15, .13, .3, 12), B.wood2, -.52, .5, .02); for (const y of [.42, .58]) add(g, new THREE.TorusGeometry(.148, .014, 5, 16).rotateX(PI / 2), B.iron, -.52, y, .02);
    // a vice at the corner, a hammer, a saw, a stack of beams, shavings
    bx(g, .3, .16, .12, B.iron, .66, .86, .48); bx(g, .26, .2, .07, M.steel, .66, .85, .59); add(g, cyl(.028, .028, .2, 8), M.brass, .66, .84, .68, PI / 2); add(g, cyl(.014, .014, .26, 6), M.brass, .66, .84, .77); for (const y of [-.13, .13]) stud(g, .66, .84 + y, .77, .026);
    add(g, cyl(.022, .026, .36, 7), B.wood2, .12, .96, .12, 0, 0, PI / 2 - .05); bx(g, .1, .1, .2, M.steel, .32, .97, .12); bx(g, .62, .1, .12, B.wood2, .42, .98, -.24); bx(g, .56, .1, .12, B.wood, .46, .98, -.1); bx(g, .58, .1, .12, B.wood, .42, 1.08, -.2);
    { const s = new THREE.Shape(); s.moveTo(0, 0); for (let i = 0; i < 12; i++) { s.lineTo(i * .045 + .022, -.02); s.lineTo((i + 1) * .045, 0); } s.lineTo(.54, .06); s.lineTo(0, .13); add(g, new THREE.ExtrudeGeometry(s, { depth: .008, bevelEnabled: false }), M.steel, -.62, .935, .02, -PI / 2, 0, .2); add(g, new THREE.TorusGeometry(.065, .024, 6, 12), B.wood2, -.7, .95, -.02, PI / 2); }
    for (let i = 0; i < 5; i++) add(g, new THREE.TorusGeometry(.03, .007, 4, 9, 4.4), B.straw, -.28 + h2(i) * .3, .945, .12 + h2(i, 2) * .18, PI / 2 + h2(i, 3), i, 0);
  },
  bed(g, { bx, BMAT: B }) {
    bx(g, 1.2, .2, 2.16, B.wood2, 0, .22, 0); for (const x of [-1, 1]) { bx(g, .07, .2, 2.1, B.wood, x * .59, .3, 0); for (const [z, h] of [[-1.06, 1.08], [1.06, .66]]) { bx(g, .15, h, .15, B.post, x * .59, h / 2, z); add(g, cyl(.07, .1, .07, 8), B.wood, x * .59, h + .03, z); add(g, new THREE.ConeGeometry(.095, .09, 8), B.wood, x * .59, h + .11, z); stud(g, x * .59, h * .72, z + (z < 0 ? .08 : .08)); stud(g, x * .59, .3, z + .08); } }
    bx(g, 1.06, .5, .08, B.wood, 0, .62, -1.07); add(g, cyl(.53, .53, .08, 20).rotateX(PI / 2).scale(1, .42, 1), B.wood, 0, .87, -1.07); bx(g, 1.06, .26, .08, B.wood, 0, .36, 1.07);
    { const c = carving('spiral', .3, .86, 0xc8a878); c.position.set(0, .82, -1.022); c.rotation.z = PI / 2; g.add(c); }
    bx(g, 1.08, .17, 2, M.linen, 0, .42, 0); { const p = add(g, new THREE.SphereGeometry(.3, 14, 9).scale(1.35, .34, .72), M.linen, 0, .57, -.74); p.rotation.x = -.14; }
    bx(g, 1.2, .1, 1.3, M.red, 0, .485, .3); for (const x of [-1, 1]) { bx(g, .035, .26, 1.28, M.red, x * .605, .41, .3); for (let i = 0; i < 11; i++) add(g, cyl(.014, .018, .08, 5), M.linen, x * .61, .25, -.28 + i * .116); } for (const z of [-.26, .74, .86]) bx(g, 1.215, .104, .05, M.linen, 0, .486, z);
    for (let i = 0; i < 30; i++) { const a = h2(i, 4) * 6.3, r = Math.sqrt(h2(i, 5)) * .5; add(g, new THREE.IcosahedronGeometry(.085 + h2(i, 6) * .05, 0).scale(1, .5, 1), M.wool, Math.cos(a) * r * 1.02 + .04, .55, .28 + Math.sin(a) * r * .78, h2(i) * 3, i, 0); }
  },
  table(g, { bx, BMAT: B }) {
    for (let i = 0; i < 4; i++) bx(g, 1.66, .11, .225, B.wood, 0, .84, -.345 + i * .23); for (const x of [-1, 1]) { bx(g, .1, .09, .84, B.post, x * .62, .76, 0); bx(g, .16, .11, .8, B.post, x * .58, .06, 0); for (const z of [-1, 1]) { const l = bx(g, .13, .82, .14, B.post, x * .58, .42, z * .02); l.rotation.x = z * .52; stud(g, x * .67, .09, z * .3, .034); } bx(g, .15, .24, .2, B.wood2, x * .58, .42, 0); } bx(g, 1.14, .1, .1, B.post, 0, .42, 0);
    bx(g, .42, .012, .94, M.linen, .08, .902, 0); for (const x of [-.17, .33]) bx(g, .06, .014, .95, M.red, x, .903, 0); for (const z of [-1, 1]) { bx(g, .42, .2, .012, M.linen, .08, .8, z * .472); for (const x of [-.17, .33]) bx(g, .06, .2, .014, M.red, x, .8, z * .473); for (let i = 0; i < 8; i++) add(g, cyl(.009, .012, .06, 5), M.linen, -.1 + i * .052, .68, z * .474); }
    add(g, new THREE.LatheGeometry([[0, 0], [.09, 0], [.17, .07], [.2, .13], [.18, .13], [.14, .07], [0, .03]].map(p => new THREE.Vector2(...p)), 16), B.wood2, .08, .91, .04); for (const [x, z, y] of [[0, 0, 0], [.1, .05, 0], [.12, -.04, 0], [.07, .02, .07]]) add(g, new THREE.SphereGeometry(.058, 10, 8), M.apple, x + .02, 1.02 + y, z + .03);
    add(g, new THREE.LatheGeometry([[0, 0], [.09, 0], [.115, .06], [.1, .16], [.06, .22], [.075, .29], [.062, .29], [0, .2]].map(p => new THREE.Vector2(...p)), 16), M.brass, .52, .9, -.18); add(g, new THREE.TorusGeometry(.065, .013, 6, 12, 3.6), M.brass, .62, 1.05, -.18, 0, 0, -1.8); for (const [x, z] of [[-.5, .16], [.55, .24]]) { add(g, cyl(.055, .05, .13, 10), B.wood2, x, .965, z); for (const y of [.92, 1.01]) add(g, new THREE.TorusGeometry(.055, .008, 5, 14).rotateX(PI / 2), M.brass, x, y, z); }
  },
  forge(g, { bx, BMAT: B, GLOW }) {
    const S = [], st = (w, h, d, x, y, z, o = {}) => S.push(weather(place(hewn(w, h, d, S.length + 3, { cell: .2, rough: .9, ...o }), x, y, z, 0, o.ry || 0, o.rz || 0), o.c ?? 0x7a7872, { moss: o.moss ?? .3, seed: S.length + 9, y0: 0 }));
    for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) for (const z of [-.3, .3]) st(.52, .42, .6, -.5 + i * .5, .2 + j * .4, z); st(1.6, .13, 1.3, 0, .86, 0, { c: 0x8a867e, moss: .1 });
    for (const x of [-1, 1]) for (let j = 0; j < 2; j++) st(.36, .36, .92, x * .56, 1.08 + j * .34, -.12); st(1.2, .8, .2, 0, 1.3, -.5); for (let i = 0; i <= 4; i++) { const a = i / 4 * PI; st(.3, .3, .34, Math.cos(a) * .5, 1.5 + Math.sin(a) * .36, .3, { rz: a - PI / 2, c: 0x8d8982, moss: .15 }); } st(1.42, .34, .86, 0, 1.98, -.12); st(1.05, .32, .72, 0, 2.28, -.16); st(.72, .5, .56, 0, 2.66, -.18);
    let P = [], K = []; for (const q of S) { P.push(...q.attributes.position.array); K.push(...q.attributes.color.array); } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); geo.computeVertexNormals(); add(g, geo, rockM());
    add(g, cyl(.2, .22, .09, 12), M.brass, 0, 2.95, -.18); for (let i = 0; i < 6; i++) add(g, cyl(.018, .018, .18, 5), M.brass, Math.cos(i * 1.05) * .16, 3.07, -.18 + Math.sin(i * 1.05) * .16); add(g, new THREE.ConeGeometry(.29, .16, 14), M.brass, 0, 3.23, -.18);
    bx(g, .8, .08, .72, B.coal, 0, .95, 0); for (let i = 0; i < 14; i++) add(g, new THREE.DodecahedronGeometry(.06 + h2(i) * .04), B.coal, -.32 + h2(i, 1) * .64, 1, -.2 + h2(i, 2) * .5); const c = new THREE.Mesh(new THREE.BoxGeometry(.66, .05, .5), GLOW(0xff5a10, 3.4)), f = new THREE.Mesh(new THREE.ConeGeometry(.2, .46, 7), GLOW(0xff8a24, 3.6)), f2 = new THREE.Mesh(new THREE.ConeGeometry(.11, .34, 6), GLOW(0xffd060, 4)); c.position.set(0, 1.01, 0); f.position.set(-.06, 1.24, -.08); f2.position.set(.14, 1.18, .02); g.add(c, f, f2); g.userData.flames = [c, f, f2];
    // the anvil on its stump, a tub of water, tongs on the wall
    add(g, cyl(.2, .23, .36, 11), B.post, 1.0, .18, .2); add(g, new THREE.TorusGeometry(.212, .016, 5, 16).rotateX(PI / 2), B.iron, 1.0, .26, .2); bx(g, .3, .1, .22, M.steel, 1.0, .41, .2); bx(g, .16, .13, .13, M.steel, 1.0, .52, .2); bx(g, .46, .12, .19, M.steel, 1.02, .63, .2); add(g, new THREE.ConeGeometry(.065, .3, 9), M.steel, .66, .64, .2, 0, 0, PI / 2);
    add(g, cyl(.2, .17, .34, 12), B.wood2, -.98, .17, .3); for (const y of [.08, .27]) add(g, new THREE.TorusGeometry(y > .2 ? .197 : .181, .014, 5, 18).rotateX(PI / 2), M.brass, -.98, y, .3); add(g, new THREE.CircleGeometry(.17, 14).rotateX(-PI / 2), once('water', () => mat(0x3a6a80, { roughness: .1 })), -.98, .325, .3); for (const e of [-1, 1]) add(g, cyl(.013, .013, .5, 5), B.iron, -.76, 1.36, .28 + e * .03, e * .1);
  },
  portal(g, { GLOW }) {
    for (const s of [-1, 1]) { const q = place(hewn(.74, 3.1, .58, 31 + s, { taper: .3, round: .42, cell: .26 }), s * 1.18, 1.45, 0, 0, s * -.12, s * .045); add(g, weather(q, 0x7d7b76, { moss: .55, seed: 5 + s, y0: 0 }), rockM()); const c = carving('coil', .5, 1.9, 0x7ff0f4); c.position.set(s * 1.17, 1.42, .31); c.rotation.set(-.02, s * -.12, s * .045); g.add(c); for (let i = 0; i < 3; i++) { const r = .17 + h2(i, s) * .1; add(g, weather(place(hewn(r * 2, r * 1.5, r * 1.8, i * 7 + s, { rough: 1.4 }), s * (1.0 + i * .3), r * .5, .32 - (i % 2) * .14, 0, i), 0x75736e, { moss: .5, seed: i, y0: 0 }), rockM()); } }
    const disc = new THREE.Mesh(new THREE.CircleGeometry(.95, 40), new THREE.MeshBasicMaterial({ map: once('ring', ringPic), color: new THREE.Color(1.7, 1.7, 1.7), transparent: true, side: THREE.DoubleSide, depthWrite: false })); const hold = new THREE.Group(); hold.position.y = 1.5; hold.scale.set(.86, 1.42, 1); hold.add(disc); g.add(hold); g.userData.swirl = disc;
  },
  window(g, { bx, BMAT: B }) { for (const e of [-1, 1]) for (let i = -1; i <= 1; i++) { const o = bx(g, .028, .62, .028, B.post, i * .3 + e * .06, 1.15, 0); o.rotation.z = e * .62; } },
  door(g, { BMAT: B }) { const h = g.userData.hinge; for (const s of [-1, 1]) { const c = carving('coil', .2, 1.5, 0xc8a878); c.position.set(s * .875, 1.02, .135); g.add(c); } for (const z of [-1, 1]) { add(h, new THREE.TorusGeometry(.075, .016, 6, 18), M.brass, 1.3, .9, z * .085); stud(h, 1.3, .985, z * .075, .035); for (const y of [.4, 1.4]) for (const x of [.2, .7, 1.2]) stud(h, x, y, z * .075, .026); } },
};

// A chest: boards under a rounded lid, bands of iron; a rich one has a cloth over it, a golden lock and golden corners. The lid turns on its back edge.
const CH = { wood: mat(0x8d5c34), dark: mat(0x5e3b22), iron: mat(0x7d828b, { metalness: .5, roughness: .5 }), gold: mat(0xd09a3c, { metalness: .7, roughness: .38 }), cloth: mat(0x7c2a30, { roughness: 1 }), hole: mat(0x140d09) };
export function chestMesh(fancy) {
  const g = new THREE.Group(), lid = new THREE.Group(); lid.position.set(0, .56, -.35); g.add(lid); g.userData.lid = lid;
  const make = (key, build) => { for (const [k, geo] of once(key + !!fancy, () => { const by = {}; build((k, q, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { q = q.index ? q.toNonIndexed() : q; for (const a in q.attributes) if (a !== 'position' && a !== 'normal') q.deleteAttribute(a); (by[k] ||= []).push(place(q, x, y, z, rx, ry, rz)); }); return Object.entries(by).map(([k, l]) => [k, mergeGeometries(l)]); })) { const o = new THREE.Mesh(geo, CH[k]); o.castShadow = o.receiveShadow = true; (key === 'lid' ? lid : g).add(o); } };
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d), knob = r => new THREE.SphereGeometry(r, 7, 5), trim = fancy ? 'gold' : 'iron';
  make('box', p => {
    for (let i = 0; i < 3; i++) { p(i % 2 ? 'dark' : 'wood', B(1.06, .172, .66), 0, .1 + i * .18, 0); } p('iron', B(1.12, .07, .72), 0, .055, 0); for (const z of [-1, 1]) p('iron', B(1.12, .075, .06), 0, .52, z * .33); for (const x of [-1, 1]) p('iron', B(.06, .075, .72), x * .53, .52, 0); p('hole', B(1, .01, .6), 0, .548, 0); if (fancy) for (let i = 0; i < 26; i++) p('gold', new THREE.CylinderGeometry(.045, .045, .014, 8), (h2(i, 1) - .5) * .8, .556 + h2(i, 4) * .02, (h2(i, 2) - .5) * .44, h2(i, 3) * .5, 0, h2(i) * .5);
    for (const x of [-1, 1]) { p('iron', B(.09, .54, .73), x * .5, .29, 0); for (const z of [-1, 1]) { p(trim, B(.13, .15, .13), x * .51, .085, z * .31); for (const y of [.085, .3, .52]) p(fancy ? 'gold' : 'iron', knob(.022), x * .5, y, z * .372); } }
    if (fancy) p('cloth', B(.28, .5, .71), 0, .29, 0);
  });
  make('lid', p => { // the lid is an arch of boards; its middle lies over the box
    const n = 6; for (let i = 0; i < n; i++) { const a = (i + .5) / n * PI, y = Math.sin(a) * .25, z = .35 - Math.cos(a) * .31, t = -Math.atan2(Math.cos(a) * .25, Math.sin(a) * .31); p(i % 2 ? 'wood' : 'dark', B(1.04, .06, .185), 0, y, z, t); for (const x of [-1, 1]) p('iron', B(.1, .085, .195), x * .49, y, z, t); if (fancy) p('cloth', B(.28, .072, .19), 0, y, z, t); else p('iron', B(.09, .078, .19), 0, y, z, t); for (const x of [-1, 1]) p(trim, knob(.022), x * .49, y + Math.sin(a) * .045, z - Math.cos(a) * .045); }
    for (const x of [-1, 1]) p('dark', new THREE.CircleGeometry(.29, 16, 0, PI).scale(1.05, .87, 1).rotateY(x * PI / 2), x * .5, 0, .35);
    p('iron', B(1.12, .05, .72), 0, .015, .35); p(trim, B(.2, .24, .05), 0, -.06, .725); p(trim, new THREE.CylinderGeometry(.075, .075, .055, 12).rotateX(PI / 2), 0, -.05, .73); p('hole', new THREE.CylinderGeometry(.022, .022, .06, 8).rotateX(PI / 2), 0, -.035, .735); p('hole', B(.022, .06, .06), 0, -.075, .735);
  });
  return g;
}
