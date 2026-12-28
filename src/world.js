// Procedural island: biomes, heightfield, instanced resources in chunks, boss altars, map image.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cutRock, hewn, weather, place } from './stone.js';
import { makeNoise, mulberry, S } from './noise.js';
import { BIOMES, RES, BIOME_RES, BOSSES, LORDS } from './config.js';
import { terrainMaterial, treeMaterial, propMaterial, notWhereCut } from './gfx.js';
import { heatherCards } from './painted.js';
import { farTree, limb, joinLeafy, leafCrown, leafDepth, firBranch, firCards } from './foliage.js';

export const SIZE = 1400, HALF = SIZE / 2, SEG = 400, STEP = SIZE / SEG, W = SEG + 1, WATER = 0;
const CH = 175, NC = SIZE / CH;

// ---------- resource geometry (merged primitives with vertex colours) ----------
function col(geo, hex) {
  if (geo.index) geo = geo.toNonIndexed();
  const c = new THREE.Color(hex), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  geo.deleteAttribute('uv');
  return geo;
}
const tr = (g, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => {
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
  return g;
};
export function buildKindGeometries() { // also for preview/all-models.html
  const G = {};
  const cyl = (a, b, h, s = 7) => new THREE.CylinderGeometry(a, b, h, s);
  const cone = (r, h, s = 8) => new THREE.ConeGeometry(r, h, s);
  const ico = (r, d = 0) => new THREE.IcosahedronGeometry(r, d);
  const dod = r => new THREE.DodecahedronGeometry(r, 0);
  const oct = r => new THREE.OctahedronGeometry(r, 0);
  // A clump of leaves: a lumpy ball, dark below and sunny on top. The ball's own normals stay, so the light on it is soft.
  const clump = (r, x, y, z, hex, sd, flat = .85) => {
    const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position, c = new THREE.Color(hex), a = new Float32Array(p.count * 3), q = mulberry(sd), k = [q() * 6, q() * 6, q() * 6];
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / r, v = p.getY(i) / r, w = p.getZ(i) / r, m = 1 + .13 * Math.sin(u * 4.1 + k[0]) * Math.sin(w * 3.7 + k[1]) + .1 * Math.sin(v * 5.3 + k[2] + u * 2), l = .62 + .5 * Math.max(0, v * .5 + .5);
      p.setXYZ(i, p.getX(i) * m + x, p.getY(i) * m * flat + y, p.getZ(i) * m + z); a[i * 3] = c.r * l; a[i * 3 + 1] = c.g * l; a[i * 3 + 2] = c.b * l * .95;
    }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g;
  };
  const birchAt = (sd, lean, h) => {
    const q = mulberry(sd * 53), at = k => [lean * h * .55 * k * k + Math.sin(k * 5 + sd) * .07, Math.cos(k * 4 + sd) * .06], parts = [], blobs = [];
    parts.push(limb([-.03, .06, .2, .4, .6, .8, 1].map(k => { const [x, z] = at(Math.max(0, k)); return [x, k * h, z, (.21 - .15 * k) * (k < .07 ? 1.3 : 1)]; }), 0xdcd8cc));
    for (let i = 0; i < 9; i++) { const k = .08 + i * .09 + q() * .04, [x, z] = at(k), r = .218 - .15 * k; parts.push(col(tr(cyl(r, r, .04 + q() * .09, 7), x, k * h, z, 0, q() * 6, 0), 0x2a2622)); }
    for (let i = 0; i < 8; i++) { const k = .5 + i * .055, [x, z] = at(k), a = i * 2.4 + sd, L = (1.55 - .8 * (k - .5) * 2) * (.85 + q() * .3), y = k * h; parts.push(limb([[x, y, z, .055], [x + Math.cos(a) * L * .55, y + L * .5, z + Math.sin(a) * L * .55, .035], [x + Math.cos(a) * L, y + L * .52, z + Math.sin(a) * L, .012]], 0x8a8478, 4)); blobs.push([x + Math.cos(a) * L * .82, y + L * .36, z + Math.sin(a) * L * .82, .62 + q() * .22]); }
    const [tx, tz] = at(1); blobs.push([tx, h + .15, tz, .74], [tx * .9, h * .86, tz, .82]);
    return joinLeafy([...parts, leafCrown(blobs, [0x8c9c52, 0x6f8646, 0x9fab62], { per: 11, size: .78, seed: sd, flat: 1.05 })]);
  };
  G.birch = birchAt(3, 0, 6); G['birch#1'] = birchAt(8, .12, 6.8); G['birch#2'] = birchAt(14, -.09, 5.2);
  const oakAt = (sd, h, sp) => {
    const q = mulberry(sd * 37), parts = [], blobs = [], b0 = 0x5a4634, tw = q() * 6;
    parts.push(limb([[0, -.3, 0, .86], [0, .25, 0, .62], [.1, 1.2, .05, .47], [.02, h * .62, -.06, .42], [-.08, h * .86, .03, .36]], b0, 9));
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + q() * .5, L = 1.1 + q() * .5; parts.push(limb([[Math.cos(a) * .25, .75, Math.sin(a) * .25, .3], [Math.cos(a) * L * .62, .16, Math.sin(a) * L * .62, .2], [Math.cos(a) * L, -.2, Math.sin(a) * L, .07]], b0, 5)); }
    for (let i = 0; i < 6; i++) {
      const a = tw + i * 1.047 + (q() - .5) * .5, L = sp * (.75 + q() * .4), y0 = h * (.66 + (i % 3) * .1), up = 1 + q() * 1.1, X = Math.cos(a), Z = Math.sin(a);
      parts.push(limb([[X * .1, y0 - .15, Z * .1, .25], [X * L * .4, y0 + up * .3, Z * L * .4, .18], [X * L * .75, y0 + up * .95, Z * L * .75, .11], [X * L, y0 + up * 1.35, Z * L, .04]], b0, 6));
      blobs.push([X * L * .98, y0 + up * 1.3, Z * L * .98, 1.02 + q() * .3]); if (i % 2) blobs.push([X * L * .5, y0 + up * 1.2 + .8, Z * L * .5, 1.1]);
    }
    blobs.push([0, h + 1.9, 0, 1.25], [.3, h + 1, -.2, 1.2]);
    return joinLeafy([...parts, leafCrown(blobs, [0x55703a, 0x6d8443, 0x476135], { per: 15, size: .8, seed: sd, flat: .82 })]);
  };
  G.oak = oakAt(21, 4.2, 2.15); G['oak#1'] = oakAt(27, 3.5, 2.6); G['oak#2'] = oakAt(33, 5, 1.85);
  // Firs: whorls of drooping branches, long at the bottom and short at the top, with bare wood showing between them
  const pine = (c1, c2, cap, sd = 1, tall = 1, wide = 1) => {
    const q = mulberry(sd * 77), H = 9.1 * tall, quads = [], parts = [limb([[0, -.2, 0, .36], [0, .4, 0, .27], [.05, H * .4, .03, .17], [0, H * .97, 0, .025]], 0x5a4332, 7)], rows = 13;
    for (let i = 0; i < 5; i++) { const a = q() * 6.28, L = .5 + q() * .6, y = (1.6 + i * .3) * tall; parts.push(limb([[0, y, 0, .045], [Math.cos(a) * L, y - .12, Math.sin(a) * L, .012]], 0x4a3a2e, 3)); } // dead twigs under the crown
    for (let i = 0; i < rows; i++) {
      const k = i / (rows - 1), y = (3.35 + k ** .92 * 5.4) * tall, n = Math.round(7 - 3.4 * k), a0 = i * 2.4 + q();
      for (let j = 0; j < n; j++) firBranch(quads, y + (q() - .5) * .3, a0 + (j + q() * .4) / n * 6.283, (2.2 * (1 - k) ** .85 + .38) * wide * (.8 + q() * .32), .39 + .1 * k, .28 - k * .16 + q() * .1, j % 2 ? c2 : c1, .82 + q() * .4, sd * 991 + i * 31 + j, cap);
    }
    return joinLeafy([...parts, firCards(quads)]);
  };
  G.pine = pine(0x2c5044, 0x41664f, false, 1); G['pine#1'] = pine(0x315443, 0x4a6b50, false, 2, 1.16, .84); G['pine#2'] = pine(0x294b41, 0x3f624c, false, 3, .84, 1.08);
  G.pine_dark = pine(0x24452f, 0x2f573a, false, 4); G['pine_dark#1'] = pine(0x274a33, 0x335c3d, false, 5, 1.2, .82);
  G.pine_snow = pine(0x2b4c3a, 0x2f5440, true, 6); G['pine_snow#1'] = pine(0x2b4c3a, 0x2f5440, true, 7, 1.12, .86);
  G.dead = mergeGeometries([
    col(tr(cyl(.18, .34, 5.5, 6), 0, 2.75, 0, .05, 0, .04), 0x4a4036),
    col(tr(cyl(.06, .12, 2.2, 5), .7, 4, 0, 0, 0, -1), 0x4a4036), col(tr(cyl(.05, .1, 1.8, 5), -.6, 3.2, .2, .3, 0, 1.1), 0x4a4036), col(tr(cyl(.05, .09, 1.5, 5), .1, 4.8, -.6, -1, 0, 0), 0x4a4036),
  ]);
  G.ash_tree = mergeGeometries([
    col(tr(cyl(.22, .4, 4.5, 6), 0, 2.25, 0), 0x231d1a),
    col(tr(cyl(.07, .13, 2, 5), .7, 3.6, 0, 0, 0, -1), 0x231d1a), col(tr(cyl(.06, .12, 1.7, 5), -.6, 3, .2, .3, 0, 1.1), 0x231d1a),
    col(tr(ico(.25, 0), .2, 1.2, .38), 0xff6a1a), col(tr(ico(.18, 0), -.3, 2.2, .32), 0xff8a2a),
  ]);
  const bushBase = () => [limb([[0, 0, 0, .05], [.3, .5, .1, .02]], 0x4a3a2a, 3), limb([[0, 0, 0, .05], [-.3, .45, -.15, .02]], 0x4a3a2a, 3), leafCrown([[0, .62, 0, .62], [.52, .45, .3, .46], [-.48, .42, -.3, .44], [.1, .4, -.5, .4]], [0x4c7a38, 0x3f6a32, 0x5a8640], { per: 12, size: .8, seed: 9 })];
  const berries = [];
  const br = mulberry(5);
  for (let i = 0; i < 14; i++) { const a = br() * 6.28, u = br() * .8; berries.push(col(tr(new THREE.SphereGeometry(.075, 6, 4), Math.cos(a) * .82 * Math.sqrt(1 - u * u), .5 + u * .62, Math.sin(a) * .74 * Math.sqrt(1 - u * u)), i % 3 ? 0x4646d8 : 0x6a5ae8)); }
  G.bush = joinLeafy([...bushBase(), ...berries]);
  G.bush_empty = joinLeafy(bushBase());
  G.mushroom = mergeGeometries([col(tr(cyl(.07, .09, .3, 6), 0, .15, 0), 0xefe6d2), col(tr(new THREE.SphereGeometry(.22, 8, 5, 0, 6.29, 0, 1.6), 0, .3, 0, 0, 0, 0, 1, .7, 1), 0xb8341f), col(tr(cyl(.05, .07, .22, 6), .3, .11, .1), 0xefe6d2), col(tr(new THREE.SphereGeometry(.15, 8, 5, 0, 6.29, 0, 1.6), .3, .22, .1, 0, 0, 0, 1, .7, 1), 0xc24a28)]);
  const rockG = (base, vein, n, moss = 0) => {
    const body = cutRock(1.12, n + 5, { sq: .92 }), parts = [weather(body, base, { moss, seed: n + 2 })], p = body.attributes.position;
    const r = mulberry(n * 7 + 1);
    if (vein) for (let i = 0; i < n * 2; i++) { // ore stands out of the stone in clusters of crystals
      const a = r() * 6.28, y = r() * 1.3 - .35, s = Math.sqrt(Math.max(.1, 1 - y * y)), d = new THREE.Vector3(Math.cos(a) * s, y, Math.sin(a) * s); let R = 0; for (let v = 0; v < p.count; v += 2) { const L = Math.hypot(p.getX(v), p.getY(v), p.getZ(v)), k = (p.getX(v) * d.x + p.getY(v) * d.y + p.getZ(v) * d.z) / L; if (k > .93) R = Math.max(R, L); }
      parts.push(col(tr(oct(.17 + r() * .13), d.x * R * .97 + (r() - .5) * .2, d.y * R * .97 + (r() - .5) * .2, d.z * R * .97 + (r() - .5) * .2, r() * 3, r() * 3, r() * 3, 1, 1.5, .8), vein));
    }
    return mergeGeometries(parts);
  };
  G.branch = mergeGeometries([col(tr(cyl(.05, .07, 1.3, 5), 0, .06, 0, 0, 0, Math.PI / 2), 0x6b4a2f), col(tr(cyl(.03, .04, .5, 4), .25, .1, .15, 0, .6, Math.PI / 2), 0x5b3b24), col(tr(cyl(.025, .035, .4, 4), -.3, .09, -.1, 0, -.8, Math.PI / 2), 0x7a5a38)]).rotateZ(.32).translate(0, .22, 0);
  { const c = mergeGeometries([col(tr(new THREE.BoxGeometry(.6, .34, .42), 0, .16, 0, .08, .3, .1), 0x7a4e2a), col(tr(new THREE.BoxGeometry(.64, .14, .46), 0, .38, 0, .08, .3, .16), 0x5a3a20), col(tr(new THREE.BoxGeometry(.1, .5, .48), 0, .24, 0, .08, .3, .1), 0xc89a3a), col(tr(dod(.2), .45, .08, .1), 0x8a8a84), col(tr(dod(.15), -.42, .06, -.12), 0x77766f)]);
    for (let i = 0; i < 5; i++) G['cache' + i] = c; }
  G.pebble = mergeGeometries([col(tr(dod(.2), 0, .12, 0, 0, 0, 0, 1, .75, 1), 0xa8a7a0), col(tr(dod(.11), .2, .05, .1, .4, .2, 0, 1, .7, 1), 0x7c7b76), col(tr(dod(.09), -.15, .04, .14, 0, 1, .3, 1, .7, 1), 0x9a9993)]);
  { const fl = [], fr = mulberry(11), cols = [0xf2d34a, 0xf4f1ea, 0xb07ad8, 0xe86a5a, 0x6aa8e8];
    for (let i = 0; i < 6; i++) { const a = fr() * 6.28, d = fr() * .45, x = Math.cos(a) * d, z = Math.sin(a) * d, h = .35 + fr() * .3;
      fl.push(col(tr(cyl(.012, .015, h, 3), x, h / 2, z), 0x3f7a2c), col(tr(ico(.07, 0), x, h, z, 0, 0, 0, 1, .55, 1), cols[i % cols.length])); }
    G.flower = mergeGeometries(fl); }
  { const p = [], r = mulberry(21); for (let i = 0; i < 7; i++) { const a = r() * 6.28, d = r() * .15; p.push(col(tr(new THREE.ConeGeometry(.05, .45 + r() * .2, 4), Math.cos(a) * d, .25, Math.sin(a) * d, (r() - .5) * .5, 0, (r() - .5) * .5), 0x4f8a2c)); } p.push(col(tr(new THREE.ConeGeometry(.05, .16, 6), 0, .05, 0, Math.PI), 0xe8812a)); G.wild_carrot = mergeGeometries(p); }
  { const p = [], r = mulberry(23); for (let i = 0; i < 9; i++) { const a = r() * 6.28, d = r() * .2, h = .6 + r() * .25, x = Math.cos(a) * d, z = Math.sin(a) * d; p.push(col(tr(cyl(.01, .014, h, 3), x, h / 2, z), 0xc8a85a), col(tr(new THREE.SphereGeometry(.035, 5, 4), x, h + .05, z, 0, 0, 0, 1, 2.4, 1), 0xe0c070)); } G.wild_barley = mergeGeometries(p); }
  // greenery and stones that only make the land look alive
  { const q = mulberry(41), Q = []; for (let i = 0; i < 11; i++) firBranch(Q, .06, i / 11 * 6.28 + q() * .4, .6 + q() * .34, .26, -.5 + q() * .95, i % 2 ? 0x4c6e30 : 0x5f7a38, .8 + q() * .4, 300 + i, false); G.fern = firCards(Q); }
  { const q = mulberry(43), p = []; for (let i = 0; i < 10; i++) { const a = q() * 6.28, d = q() * .45, h = 1 + q() * .7, x = Math.cos(a) * d, z = Math.sin(a) * d; p.push(col(tr(cyl(.012, .022, h, 3), x, h / 2, z, (q() - .5) * .2, 0, (q() - .5) * .2), 0x7a9a3c)); if (i % 2) p.push(col(tr(cyl(.045, .045, .24, 5), x, h * .95, z), 0x5a3420)); } G.reed = mergeGeometries(p); }
  G.heather = heatherCards(47, 30);
  G.log = mergeGeometries([col(tr(cyl(.36, .42, 3.4, 9), 0, .32, 0, 0, 0, Math.PI / 2), 0x5a4230), col(tr(cyl(.3, .3, .04, 9), 1.72, .32, 0, 0, 0, Math.PI / 2), 0xb08a5a), col(tr(cyl(.1, .14, .9, 5), -.5, .75, .15, .3, 0, .4), 0x5a4230), ...[-1.1, -.3, .6, 1.2].map((x, i) => clump(.36, x, .6, (i % 2 - .5) * .2, 0x5f8a3a, 60 + i, .35))]);
  G.stump = mergeGeometries([col(tr(cyl(.38, .55, .6, 9), 0, .28, 0), 0x5a4230), col(tr(cyl(.35, .35, .03, 9), 0, .6, 0), 0xb89060), ...[.4, 2.4, 4.5].map(a => col(tr(cyl(.06, .16, .7, 5), Math.cos(a) * .5, .1, Math.sin(a) * .5, Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1), 0x503a2a)), clump(.2, .3, .6, .1, 0x5f8a3a, 71, .5)]);
  G.boulder = mergeGeometries([[0, .55, 0, 1.25], [1, .3, .5, .75], [-.85, .25, -.6, .66]].map(([x, y, z, r], i) => weather(place(cutRock(r, 40 + i), x, y, z), i ? 0x7c7a73 : 0x88857d, { moss: .8, seed: 50 + i })));
  G.rock = rockG(0x8a8781, 0, 0, .62);
  G.ore_cu = rockG(0x6e655c, 0xd2783a, 9);
  G.ore_fe = rockG(0x45423f, 0x8a4a2a, 9);
  G.ore_ag = rockG(0x9aa0a8, 0xf2f6fb, 9);
  G.ore_ob = rockG(0x1d1820, 0x6a2a9a, 9);
  G.ore_au = rockG(0x3a3230, 0xf0b63a, 9);
  G.crystal = mergeGeometries([0, 1, 2, 3, 4].map(i => col(tr(oct(.4), Math.cos(i * 1.3) * .35, .5 + (i % 2) * .2, Math.sin(i * 1.3) * .35, i * .3, i, .2 * i, .6, 1.8 + (i % 3) * .5, .6), i % 2 ? 0x9fe8ff : 0xc8f4ff)));
  return G;
}

// ---------- the world ----------
export function createWorld(seed) {
  const N = makeNoise(seed), rng = mulberry(seed ^ 0x2545F491);
  const H = new Float32Array(W * W), B = new Uint8Array(W * W);
  const colors = new Float32Array(W * W * 3), grassData = new Uint8Array(W * W * 4), bio = new Uint8Array(W * W * 4);
  const R = HALF * .9;
  const tmp = new THREE.Color(), gc = new THREE.Color();
  const bg = BIOMES.map(b => new THREE.Color().setRGB(...b.ground, THREE.SRGBColorSpace));
  const bgr = BIOMES.map(b => new THREE.Color().setRGB(...b.grass, THREE.SRGBColorSpace));
  const sand = new THREE.Color().setRGB(.78, .7, .5, THREE.SRGBColorSpace), rockC = new THREE.Color().setRGB(.42, .41, .39, THREE.SRGBColorSpace);

  function sample(x, z) {
    const rd = Math.hypot(x, z) / R;
    const warp = (N.fbm(x * .0035 + 11, z * .0035 + 7, 4) - .5) * .42;
    const r2 = rd + warp;
    const wm = 1 - S(.19, .26, r2);
    let wf = S(.19, .26, r2) * (1 - S(.45, .52, r2));
    const ring3 = S(.45, .52, r2) * (1 - S(.67, .74, r2));
    const wp = S(.67, .74, r2);
    const patch = N.fbm(x * .005 + 40, z * .005 + 90, 3);
    const ws = ring3 * S(.42, .52, patch);
    wf += ring3 - ws;
    const n1 = N.fbm(x * .009, z * .009, 5), n2 = N.fbm(x * .03 + 5, z * .03 + 5, 3);
    let h = wm * (3.4 + (n1 - .5) * 14 + (n2 - .5) * 3) + wf * (6 + (n1 - .5) * 28 + (n2 - .5) * 6)
      + ws * (.45 + (n2 - .5) * 3.6 + (n1 - .5) * 2.5) + wp * (5 + (n1 - .5) * 9 + (n2 - .5) * 2.5);
    const mn = N.fbm(x * .004 + 70, z * .004 + 20, 4);
    const ridge = 1 - Math.abs(N.fbm(x * .011 + 3, z * .011 + 3, 4) * 2 - 1);
    const wmt = S(.57, .69, mn) * S(.24, .34, r2) * (1 - S(.78, .88, rd));
    h += wmt * (30 + ridge * 52);
    const coast = S(.84, 1.0, rd + warp * .4);
    h = h * (1 - coast) - 30 * coast;
    const sd = Math.hypot(x, z);
    if (sd < 32) { const k = S(0, 32, sd); h = 4 * (1 - k) + h * k; }
    let b = 0, best = wm;
    if (wf > best) { best = wf; b = 1; } if (ws > best) { best = ws; b = 2; } if (wp > best) { best = wp; b = 4; }
    if (wmt > .35 && h > 22) b = 3;
    return { h, b, w: [wm, wf, ws, wmt, wp] };
  }

  for (let iz = 0; iz < W; iz++) for (let ix = 0; ix < W; ix++) {
    const x = -HALF + ix * STEP, z = -HALF + iz * STEP, i = iz * W + ix;
    const s = sample(x, z); H[i] = s.h; B[i] = s.b;
    const w = s.w, wsum = w[0] + w[1] + w[2] + w[4] || 1;
    tmp.setRGB(0, 0, 0); gc.setRGB(0, 0, 0);
    [0, 1, 2, 4].forEach(k => { tmp.r += bg[k].r * w[k] / wsum; tmp.g += bg[k].g * w[k] / wsum; tmp.b += bg[k].b * w[k] / wsum; gc.r += bgr[k].r * w[k] / wsum; gc.g += bgr[k].g * w[k] / wsum; gc.b += bgr[k].b * w[k] / wsum; });
    let dens = (w[0] * BIOMES[0].grassDens + w[1] * BIOMES[1].grassDens + w[2] * BIOMES[2].grassDens + w[4] * BIOMES[4].grassDens) / wsum;
    const mt = S(18, 30, s.h) * S(.2, .5, w[3]);
    bio[i * 4] = w[2] / wsum * 255 * (1 - mt); bio[i * 4 + 1] = w[4] / wsum * 255 * (1 - mt * .5); bio[i * 4 + 2] = mt * 255; bio[i * 4 + 3] = 255;
    tmp.lerp(rockC, mt); dens *= 1 - mt;
    gc.lerp(bgr[3], mt);
    if (s.b !== 2) { const k = S(1.6, .7, s.h); tmp.lerp(sand, k); dens *= 1 - k; }
    if (s.h < (s.b === 2 ? .15 : .8)) dens = 0;
    const v = .9 + N.vnoise(x * .05, z * .05) * .2;
    colors[i * 3] = tmp.r * v; colors[i * 3 + 1] = tmp.g * v; colors[i * 3 + 2] = tmp.b * v;
    grassData[i * 4] = Math.min(255, gc.r * 255); grassData[i * 4 + 1] = Math.min(255, gc.g * 255); grassData[i * 4 + 2] = Math.min(255, gc.b * 255); grassData[i * 4 + 3] = Math.min(255, dens * 255);
  }

  // exact height on the PlaneGeometry triangles
  function groundY(x, z) {
    const fx = (x + HALF) / STEP, fz = (z + HALF) / STEP;
    let ix = Math.floor(fx), iz = Math.floor(fz);
    if (ix < 0) ix = 0; else if (ix > SEG - 1) ix = SEG - 1;
    if (iz < 0) iz = 0; else if (iz > SEG - 1) iz = SEG - 1;
    let u = fx - ix, v = fz - iz; u = u < 0 ? 0 : u > 1 ? 1 : u; v = v < 0 ? 0 : v > 1 ? 1 : v;
    const a = H[iz * W + ix], d = H[iz * W + ix + 1], b = H[(iz + 1) * W + ix], c = H[(iz + 1) * W + ix + 1];
    return u + v <= 1 ? a + (d - a) * u + (b - a) * v : c + (b - c) * (1 - u) + (d - c) * (1 - v);
  }
  const biomeAt = (x, z) => { const ix = Math.max(0, Math.min(SEG, Math.round((x + HALF) / STEP))), iz = Math.max(0, Math.min(SEG, Math.round((z + HALF) / STEP))); return B[iz * W + ix]; };
  const slopeAt = (x, z) => Math.abs(groundY(x + 1, z) - groundY(x - 1, z)) / 2 + Math.abs(groundY(x, z + 1) - groundY(x, z - 1)) / 2;

  // ---------- terrain mesh ----------
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const ix = Math.round((pos.getX(i) + HALF) / STEP), iz = Math.round((pos.getZ(i) + HALF) / STEP);
    pos.setY(i, H[iz * W + ix]);
  }
  const vcol = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const ix = Math.round((pos.getX(i) + HALF) / STEP), iz = Math.round((pos.getZ(i) + HALF) / STEP), k = iz * W + ix;
    vcol[i * 3] = colors[k * 3]; vcol[i * 3 + 1] = colors[k * 3 + 1]; vcol[i * 3 + 2] = colors[k * 3 + 2];
  }
  geo.setAttribute('color', new THREE.BufferAttribute(vcol, 3));
  geo.computeVertexNormals();
  // grass: kill on steep slopes
  const nrm = geo.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const ix = Math.round((pos.getX(i) + HALF) / STEP), iz = Math.round((pos.getZ(i) + HALF) / STEP), k = iz * W + ix;
    grassData[k * 4 + 3] *= S(.74, .86, nrm.getY(i));
  }
  // split into 8x8 chunk meshes sharing the vertex buffers → frustum culling per chunk
  const terrain = new THREE.Group(), cutU = { value: null }, bioTex = new THREE.DataTexture(bio, W, W, THREE.RGBAFormat), tmatT = terrainMaterial(cutU, SIZE, { value: bioTex }), TC = 8, TS = SEG / TC;
  bioTex.magFilter = bioTex.minFilter = THREE.LinearFilter; bioTex.needsUpdate = true;
  for (let cz = 0; cz < TC; cz++) for (let cx = 0; cx < TC; cx++) {
    const idx = [];
    let ymin = 1e9, ymax = -1e9;
    for (let j = cz * TS; j < (cz + 1) * TS; j++) for (let i = cx * TS; i < (cx + 1) * TS; i++) {
      const a = j * W + i, b = a + W, c = b + 1, d = a + 1;
      idx.push(a, b, d, b, c, d);
      ymin = Math.min(ymin, H[a]); ymax = Math.max(ymax, H[a]);
    }
    const g = new THREE.BufferGeometry();
    for (const k of ['position', 'normal', 'color']) g.setAttribute(k, geo.attributes[k]);
    g.setIndex(idx);
    const ccx = -HALF + (cx + .5) * TS * STEP, ccz = -HALF + (cz + .5) * TS * STEP;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(ccx, (ymin + ymax) / 2, ccz), Math.hypot(TS * STEP * .72, (ymax - ymin) / 2 + 2));
    g.boundingBox = new THREE.Box3(new THREE.Vector3(ccx - TS * STEP / 2, ymin - 1, ccz - TS * STEP / 2), new THREE.Vector3(ccx + TS * STEP / 2, ymax + 1, ccz + TS * STEP / 2));
    const m = new THREE.Mesh(g, tmatT); m.receiveShadow = true; m.castShadow = false;
    terrain.add(m);
  }

  // textures for shaders (height as half-float, grass tint + density)
  const hHalf = new Uint16Array(W * W);
  for (let i = 0; i < W * W; i++) hHalf[i] = THREE.DataUtils.toHalfFloat(H[i]);
  const heightTex = new THREE.DataTexture(hHalf, W, W, THREE.RedFormat, THREE.HalfFloatType);
  heightTex.magFilter = heightTex.minFilter = THREE.LinearFilter; heightTex.needsUpdate = true;
  const grassTex = new THREE.DataTexture(grassData, W, W, THREE.RGBAFormat);
  grassTex.magFilter = grassTex.minFilter = THREE.LinearFilter; grassTex.needsUpdate = true;
  // grass is cut on its own fine grid (0.7 m): the terrain grid (3.5 m) left big crooked bald patches around buildings
  const MW = 2048, cut = new Uint8Array(MW * MW), cutN = new Uint8Array(MW * MW);
  const cutTex = new THREE.DataTexture(cut, MW, MW, THREE.RedFormat); cutTex.magFilter = cutTex.minFilter = THREE.LinearFilter; cutTex.needsUpdate = true; cutU.value = cutTex;
  function clearGrass(x, z, r, by = 1) { // by = -1: the building is gone, the grass grows back
    const c = v => Math.max(0, Math.min(MW - 1, v)), at = v => (v + HALF) / SIZE * MW - .5;
    for (let j = c(Math.ceil(at(z - r))); j <= c(Math.floor(at(z + r))); j++) for (let i = c(Math.ceil(at(x - r))); i <= c(Math.floor(at(x + r))); i++) { const k = j * MW + i; cutN[k] = Math.max(0, Math.min(255, cutN[k] + by)); cut[k] = cutN[k] ? 255 : 0; }
    cutTex.needsUpdate = true;
  }

  // ---------- boss altars ----------
  const altars = BOSSES.map((bdef, bi) => {
    let best = null, bs = -1e9;
    for (let t = 0; t < 6000; t++) {
      const a = rng() * Math.PI * 2, d = rng() * HALF * .85, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (biomeAt(x, z) !== bdef.biome) continue;
      const h = groundY(x, z); if (h < 1.5 || h > (bdef.biome === 3 ? 70 : 30)) continue;
      const sl = slopeAt(x, z); if (sl > .35) continue;
      let ok = 0; for (let k = 0; k < 8; k++) if (biomeAt(x + Math.cos(k) * 25, z + Math.sin(k) * 25) === bdef.biome) ok++;
      const score = ok * 2 - sl * 10 - Math.abs(d - [140, 300, 450, 380, 560][bi]) * .02 + rng();
      if (score > bs) { bs = score; best = { x, z }; }
    }
    if (!best) best = { x: (bi + 1) * 60, z: 0 };
    return { boss: bdef.id, x: best.x, z: best.z, y: groundY(best.x, best.z) };
  });
  // lords' altars use their own rng so resource layout of existing worlds stays the same
  { const lr = mulberry((seed ^ 0x10AD5) >>> 0);
    for (const ldef of LORDS) {
      let best = null, bs = -1e9;
      for (let t = 0; t < 5000; t++) {
        const a = lr() * Math.PI * 2, d = lr() * HALF * .88, x = Math.cos(a) * d, z = Math.sin(a) * d;
        if (biomeAt(x, z) !== ldef.biome) continue;
        const h = groundY(x, z); if (h < 1.5 || h > (ldef.biome === 3 ? 70 : 32)) continue;
        const sl = slopeAt(x, z); if (sl > .35) continue;
        if (altars.some(o => Math.hypot(o.x - x, o.z - z) < 160)) continue;
        let ok = 0; for (let k = 0; k < 8; k++) if (biomeAt(x + Math.cos(k) * 20, z + Math.sin(k) * 20) === ldef.biome) ok++;
        const score = ok * 2 - sl * 10 + lr();
        if (score > bs) { bs = score; best = { x, z }; }
      }
      if (best) altars.push({ boss: ldef.id, x: best.x, z: best.z, y: groundY(best.x, best.z), lord: true });
    } }

  // ---------- resources ----------
  const KG = buildKindGeometries();
  const resources = [];
  const chunkLists = new Map(); // key -> {kind -> [res]}
  const tooClose = (x, z) => Math.hypot(x, z) < 10 || altars.some(a => !a.lord && Math.hypot(a.x - x, a.z - z) < 12);
  for (let t = 0; t < 140000; t++) {
    const x = (rng() - .5) * SIZE * .94, z = (rng() - .5) * SIZE * .94;
    if (tooClose(x, z)) continue;
    const h = groundY(x, z), b = biomeAt(x, z);
    if (h < (b === 2 ? .25 : 1.0)) continue;
    const sl = slopeAt(x, z);
    const table = BIOME_RES[b]; if (!table) continue;
    const clump = N.fbm(x * .02 + 300, z * .02 + 100, 3);
    let r = rng() * 6.5;
    for (const [kind, d0] of table) {
      const def = RES[kind];
      let d = d0;
      if (def.tree) { d *= S(.38, .62, clump) * 2.2; if (sl > .9) d = 0; }
      if (def.rock && sl > 1.6) d *= .3;
      if (b === 3 && kind === 'pine_snow' && h > 48) d = 0;
      r -= d;
      if (r <= 0) {
        const s = def.tree ? .8 + rng() * .55 : def.rock ? .7 + rng() * .9 : .8 + rng() * .5;
        const res = { id: resources.length, kind, x, y: h - (def.tree ? .15 : def.rock ? s * .25 : 0), z, s, sy: def.rock ? s * (.55 + rng() * .45) : s, rot: rng() * 6.28, hp: def.hp || 1, alive: true, r: (def.r || 0) * s, full: true };
        resources.push(res);
        const cx = Math.min(NC - 1, Math.max(0, Math.floor((x + HALF) / CH))), cz = Math.min(NC - 1, Math.max(0, Math.floor((z + HALF) / CH)));
        res.chunk = cz * NC + cx;
        if (!chunkLists.has(res.chunk)) chunkLists.set(res.chunk, {});
        const kl = chunkLists.get(res.chunk);
        (kl[kind] ||= []).push(res);
        if (kind === 'bush') (kl.bush_empty ||= []).push(res);
        break;
      }
    }
  }

  // ground pickups (branches, pebbles) — separate RNG pass so older saves keep their resource ids
  {
    const pr = mulberry(seed ^ 0x51ED27);
    const PICK = { 0: [['branch', .5], ['pebble', .35]], 1: [['branch', .55], ['pebble', .3]], 2: [['branch', .3], ['pebble', .15]], 3: [['pebble', .45], ['branch', .1]], 4: [['pebble', .4], ['branch', .15]] };
    const place = (kind, x, z) => {
      const h = groundY(x, z);
      const res = { id: resources.length, kind, x, y: h, z, s: 1.25 + pr() * .4, sy: 0, rot: pr() * 6.28, hp: 1, alive: true, r: 0, full: true };
      res.sy = res.s; resources.push(res);
      const cx = Math.min(NC - 1, Math.max(0, Math.floor((x + HALF) / CH))), cz = Math.min(NC - 1, Math.max(0, Math.floor((z + HALF) / CH)));
      res.chunk = cz * NC + cx;
      if (!chunkLists.has(res.chunk)) chunkLists.set(res.chunk, {});
      (chunkLists.get(res.chunk)[kind] ||= []).push(res);
    };
    for (let t = 0; t < 9000; t++) {
      const x = (pr() - .5) * SIZE * .94, z = (pr() - .5) * SIZE * .94;
      if (tooClose(x, z) && Math.hypot(x, z) < 6) continue;
      const h = groundY(x, z), b = biomeAt(x, z);
      if (h < 1 || slopeAt(x, z) > .8) continue;
      let r = pr() * 1.6;
      for (const [kind, d] of PICK[b]) { r -= d; if (r <= 0) { place(kind, x, z); break; } }
    }
    // a guaranteed starter kit around the spawn
    for (let i = 0; i < 26; i++) {
      const a = pr() * 6.28, d = 6 + pr() * 22, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (groundY(x, z) > .8) place(i % 2 ? 'pebble' : 'branch', x, z);
    }
  }

  // meadow flowers (decoration) — own RNG pass, appended after everything else
  {
    const fr = mulberry(seed ^ 0xF10E5);
    for (let t = 0; t < 7000; t++) {
      const x = (fr() - .5) * SIZE * .9, z = (fr() - .5) * SIZE * .9;
      if (biomeAt(x, z) !== 0 || N.fbm(x * .015 + 40, z * .015 - 20, 3) < .52) continue;
      const h = groundY(x, z); if (h < 1.2 || slopeAt(x, z) > .5) continue;
      const res = { id: resources.length, kind: 'flower', x, y: h, z, s: .9 + fr() * .6, sy: 0, rot: fr() * 6.28, hp: 1, alive: true, r: 0, full: true };
      res.sy = res.s; resources.push(res);
      const cx = Math.min(NC - 1, Math.max(0, Math.floor((x + HALF) / CH))), cz = Math.min(NC - 1, Math.max(0, Math.floor((z + HALF) / CH)));
      res.chunk = cz * NC + cx;
      if (!chunkLists.has(res.chunk)) chunkLists.set(res.chunk, {});
      (chunkLists.get(res.chunk).flower ||= []).push(res);
    }
  }

  // wild crops (seed sources) — own RNG pass
  {
    const cr = mulberry(seed ^ 0xC0FFEE);
    for (let t = 0; t < 2600; t++) {
      const x = (cr() - .5) * SIZE * .9, z = (cr() - .5) * SIZE * .9, b = biomeAt(x, z);
      const kind = b === 0 ? 'wild_barley' : b === 1 ? 'wild_carrot' : null; if (!kind) continue;
      const h = groundY(x, z); if (h < 1.2 || slopeAt(x, z) > .5 || Math.hypot(x, z) < 8) continue;
      const res = { id: resources.length, kind, x, y: h, z, s: 1 + cr() * .3, sy: 0, rot: cr() * 6.28, hp: 1, alive: true, r: 0, full: true };
      res.sy = res.s; resources.push(res);
      const cx = Math.min(NC - 1, Math.max(0, Math.floor((x + HALF) / CH))), cz = Math.min(NC - 1, Math.max(0, Math.floor((z + HALF) / CH)));
      res.chunk = cz * NC + cx; if (!chunkLists.has(res.chunk)) chunkLists.set(res.chunk, {});
      (chunkLists.get(res.chunk)[kind] ||= []).push(res);
    }
  }

  // Finds that reward exploring: rich veins, thickets of berries and mushrooms, driftwood and hidden caches.
  // Their ids are given out later (addFinds, after the islands), so older saves keep all their ids.
  const finds = [], golds = []; let into = finds; // gold came later still: its ids follow the finds (addGold)
  const GONE = new Set(['log', 'stump', 'boulder']); // gave nothing, only stood in the way: no longer in the world, but they keep their ids for older saves
  {
    const er = mulberry(seed ^ 0x7E57ED);
    const add = (kind, x, z, s0) => {
      if (Math.abs(x) > HALF * .94 || Math.abs(z) > HALF * .94 || tooClose(x, z)) return;
      const def = RES[kind], h = groundY(x, z); if (h < (kind === 'branch' || kind === 'reed' ? .35 : 1) || slopeAt(x, z) > (def.rock ? 1.4 : .9)) return;
      const s = s0 * (.9 + er() * .35), res = { id: 1e6 + into.length, kind, x, y: h - (def.rock ? s * .25 : 0), z, s, sy: def.rock ? s * (.6 + er() * .4) : s, rot: er() * 6.28, hp: def.hp || 1, alive: true, r: (def.r || 0) * s, full: true };
      into.push(res); if (GONE.has(kind)) { res.alive = false; return; }
      const cx = Math.min(NC - 1, Math.max(0, Math.floor((x + HALF) / CH))), cz = Math.min(NC - 1, Math.max(0, Math.floor((z + HALF) / CH)));
      res.chunk = cz * NC + cx; if (!chunkLists.has(res.chunk)) chunkLists.set(res.chunk, {});
      const kl = chunkLists.get(res.chunk); (kl[kind] ||= []).push(res); if (kind === 'bush') (kl.bush_empty ||= []).push(res);
    };
    const VEIN = [['rock', 'ore_cu'], ['ore_cu', 'ore_cu'], ['ore_fe', 'ore_fe'], ['ore_ag', 'crystal'], ['ore_ob', 'ore_ob']], GROVE = [['bush', 'mushroom'], ['mushroom', 'mushroom'], ['mushroom', 'branch'], null, null];
    let veins = 0, groves = 0, caches = 0, drift = 0;
    for (let t = 0; t < 30000 && (veins < 90 || groves < 60 || caches < 70 || drift < 160); t++) {
      const x = (er() - .5) * SIZE * .92, z = (er() - .5) * SIZE * .92, h = groundY(x, z), b = biomeAt(x, z);
      if (h > .35 && h < 1.3 && drift < 160) { drift++; add('branch', x, z, 1.5); continue; }
      if (h < 1.6 || slopeAt(x, z) > 1.1 || Math.hypot(x, z) < 25) continue;
      const k = er();
      if (k < .4 && veins < 90 && VEIN[b]) { veins++; const n = 3 + Math.floor(er() * 4); for (let i = 0; i < n; i++) add(VEIN[b][er() < .6 ? 1 : 0], x + (er() - .5) * 9, z + (er() - .5) * 9, 1.05); }
      else if (k < .7 && groves < 60 && GROVE[b]) { groves++; const n = 5 + Math.floor(er() * 5); for (let i = 0; i < n; i++) add(GROVE[b][er() < .55 ? 0 : 1], x + (er() - .5) * 8, z + (er() - .5) * 8, 1); }
      else if (caches < 70 && Math.hypot(x, z) > 60) { caches++; add('cache' + b, x, z, 1); }
    }
    // decoration, appended after every find that older saves know about
    const dr = mulberry(seed ^ 0xDEC0), put = (kind, x, z, s0 = 1) => { const n = finds.length; add(kind, x, z, s0); return finds.length > n; }, left = { fern: 2200, reed: 700, heather: 1500, log: 170, stump: 150, boulder: 260 };
    for (let t = 0; t < 26000; t++) {
      const x = (dr() - .5) * SIZE * .92, z = (dr() - .5) * SIZE * .92, h = groundY(x, z), b = biomeAt(x, z), k = dr(), near = Math.hypot(x, z) < 14; if (h < .3 || near) continue;
      if (h < 1.25 && b !== 4 && left.reed > 0) { for (let i = 0; i < 3; i++) if (put('reed', x + (dr() - .5) * 3, z + (dr() - .5) * 3)) left.reed--; continue; }
      if (h < 1.6) continue;
      if (k < .5) { if (b === 1 && left.fern > 0) for (let i = 0; i < 3; i++) if (put('fern', x + (dr() - .5) * 3.5, z + (dr() - .5) * 3.5, 1.1)) left.fern--; if (b === 0 && left.heather > 0 && N.fbm(x * .02 + 9, z * .02 - 4, 3) > .5) for (let i = 0; i < 4; i++) if (put('heather', x + (dr() - .5) * 4, z + (dr() - .5) * 4)) left.heather--; }
      else if (k < .56 && left.boulder > 0) { if (put('boulder', x, z, .8 + dr() * 1.3)) left.boulder--; }
      else if (k < .6 && b < 3 && left.log > 0) { if (put('log', x, z)) left.log--; }
      else if (k < .64 && b < 3 && left.stump > 0) { if (put('stump', x, z)) left.stump--; }
    }
    into = golds; const gr = mulberry(seed ^ 0x601D); let n = 0;
    for (let t = 0; t < 20000 && n < 26; t++) { const x = (gr() - .5) * SIZE * .92, z = (gr() - .5) * SIZE * .92; if (biomeAt(x, z) !== 4 || groundY(x, z) < 1.6 || slopeAt(x, z) > 1.1) continue; n++; for (let i = 2 + Math.floor(gr() * 2); i > 0; i--) add('ore_au', x + (gr() - .5) * 7, z + (gr() - .5) * 7, 1.05); }
  }

  // instanced meshes per chunk (every list of things has to be complete by now)
  const group = new THREE.Group();
  const chunks = [], FAR = {}, drifts = new THREE.Group(); group.add(drifts);
  const tmat = treeMaterial(), pmat = propMaterial(), tCut = notWhereCut(treeMaterial(), cutU, SIZE), pCut = notWhereCut(propMaterial(), cutU, SIZE), DECO = new Set(['flower', 'fern', 'heather']); // these do not grow through floors and paths
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v3 = new THREE.Vector3(), sc = new THREE.Vector3(), cc = new THREE.Color();
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (const [ci, kinds] of chunkLists) {
    const cx = ci % NC, cz = Math.floor(ci / NC);
    const ch = { i: ci, x: -HALF + (cx + .5) * CH, z: -HALF + (cz + .5) * CH, meshes: [] };
    for (const kind in kinds) for (let vr = 0, nv = KG[kind + '#2'] ? 3 : KG[kind + '#1'] ? 2 : 1; vr < nv; vr++) {
      const list = nv > 1 ? kinds[kind].filter(r => Math.floor(Math.abs(r.x * 7 + r.z * 13)) % nv === vr) : kinds[kind]; if (!list.length) continue;
      const isTree = RES[kind]?.tree, soft = isTree || ['bush', 'bush_empty', 'fern', 'reed', 'heather'].includes(kind), geoKey = vr ? kind + '#' + vr : kind;
      const im = new THREE.InstancedMesh(KG[geoKey], DECO.has(kind) ? soft ? tCut : pCut : soft ? tmat : pmat, list.length); if (soft) im.customDepthMaterial = leafDepth();
      im.userData.noShadow = kind === 'mushroom' || kind === 'fern' || kind === 'reed' || kind === 'heather' || kind === 'branch' || kind === 'pebble' || kind === 'flower' || kind === 'wild_carrot' || kind === 'wild_barley'; im.castShadow = !im.userData.noShadow; im.receiveShadow = true;
      list.forEach((r, idx) => {
        e.set(0, r.rot, 0); q.setFromEuler(e);
        if (RES[kind]?.rock) { e.set((r.rot * 3) % .6, r.rot, (r.rot * 7) % .5); q.setFromEuler(e); }
        m4.compose(v3.set(r.x, r.y, r.z), q, sc.set(r.s, r.sy, r.s));
        if (kind === 'bush_empty') { im.setMatrixAt(idx, zero); r.emptyMesh = im; r.emptyIdx = idx; r.matrix = m4.clone(); }
        else { im.setMatrixAt(idx, m4); r.mesh = im; r.idx = idx; r.geoKey = geoKey; if (!r.matrix) r.matrix = m4.clone(); }
        const j = .88 + ((r.id * 9301 + 49297) % 233280) / 233280 * .24;
        const w = isTree ? ((r.id * 4271 + 911) % 1000 / 1000 - .5) * .22 : 0; im.setColorAt(idx, cc.setRGB(j * (1 + w), j, j * (1 - w * .6))); // some a little warmer, some cooler
      });
      if (isTree && KG[geoKey].attributes.aLeaf) { im.userData.near = KG[geoKey]; im.userData.far = FAR[geoKey] ||= farTree(KG[geoKey]); }
      im.userData.small = ['fern', 'reed', 'heather', 'flower', 'mushroom', 'branch', 'pebble', 'stump'].includes(kind); // not worth drawing far away
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      group.add(im); ch.meshes.push(im);
    }
    chunks.push(ch);
  }
  // Heather in drifts among the grass of the first two lands. Not things of the world, only a picture: no ids, its own dice; it vanishes where the grass is cut (houses, paths, barrows).
  {
    const hr = mulberry(seed ^ 0x4EA7), by = new Map(), geos = [KG.heather, heatherCards(53, 30, [0x7a4468, 0xb58a9e])], mat = notWhereCut(treeMaterial(), cutU, SIZE);
    for (let t = 0, n = 0; t < 16000 && n < 3600; t++) {
      const x = (hr() - .5) * SIZE * .9, z = (hr() - .5) * SIZE * .9, b = biomeAt(x, z), k = N.fbm(x * .018 + 9, z * .018 - 4, 3); if (b > 1 || k < (b ? .55 : .5) || groundY(x, z) < 1.7) continue;
      const m = 3 + Math.floor(hr() * 5), r = 1.2 + hr() * 1.6; for (let i = 0; i < m; i++) { const a = hr() * 6.28, d = Math.sqrt(hr()) * r, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d, s = .8 + hr() * .7, rot = hr() * 6.28, tone = .7 + hr() * .28, ci = Math.min(NC - 1, Math.max(0, Math.floor((Z + HALF) / CH))) * NC + Math.min(NC - 1, Math.max(0, Math.floor((X + HALF) / CH))), key = ci * 2 + (n & 1); if (slopeAt(X, Z) > .7 || Math.hypot(X, Z) < 7) continue; n++; if (!by.has(key)) by.set(key, []); by.get(key).push([X, groundY(X, Z) - .04, Z, s, rot, tone]); }
    }
    for (const [key, list] of by) {
      const ch = chunks.find(c => c.i === key >> 1); if (!ch) continue; const im = new THREE.InstancedMesh(geos[key & 1], mat, list.length); list.forEach(([x, y, z, s, rot, tone], i) => { im.setMatrixAt(i, m4.compose(v3.set(x, y, z), q.setFromEuler(e.set(0, rot, 0)), sc.set(s, s, s))); im.setColorAt(i, cc.setScalar(tone)); });
      im.userData.small = im.userData.noShadow = true; im.userData.reach = 58; im.receiveShadow = true; im.computeBoundingSphere(); drifts.add(im); ch.meshes.push(im);
    }
  }

  // spatial hash for queries
  const HC = 8, hash = new Map();
  const HO = 4000; // offset so keys stay positive far outside the main island (archipelago)
  const hkey = (x, z) => (Math.floor((x + HO) / HC) << 16) | Math.floor((z + HO) / HC);
  for (const r of resources) { const k = hkey(r.x, r.z); if (!hash.has(k)) hash.set(k, []); hash.get(k).push(r); }
  function query(x, z, rad, out = []) {
    out.length = 0;
    const x0 = Math.floor((x - rad + HO) / HC), x1 = Math.floor((x + rad + HO) / HC), z0 = Math.floor((z - rad + HO) / HC), z1 = Math.floor((z + rad + HO) / HC);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const l = hash.get((i << 16) | j); if (l) for (const r of l) if (r.alive) out.push(r); }
    return out;
  }
  function hideRes(r) {
    r.alive = false;
    r.mesh.setMatrixAt(r.idx, zero); r.mesh.instanceMatrix.needsUpdate = true;
    if (r.emptyMesh) { r.emptyMesh.setMatrixAt(r.emptyIdx, zero); r.emptyMesh.instanceMatrix.needsUpdate = true; }
  }
  function setBush(r, full) {
    r.full = full;
    r.mesh.setMatrixAt(r.idx, full ? r.matrix : zero); r.mesh.instanceMatrix.needsUpdate = true;
    r.emptyMesh.setMatrixAt(r.emptyIdx, full ? zero : r.matrix); r.emptyMesh.instanceMatrix.needsUpdate = true;
  }
  // chunk visibility / shadow casting around the player
  function updateChunks(px, pz, view) {
    for (const c of chunks) {
      const d = Math.hypot(c.x - px, c.z - pz);
      const ex = Math.max(Math.abs(c.x - px) - CH / 2, 0), ez = Math.max(Math.abs(c.z - pz) - CH / 2, 0);
      const vis = d < view + 120, sh = Math.hypot(ex, ez) < 70; // only chunks that touch the shadow area cast shadows
      const gap = Math.hypot(ex, ez), far = gap > 35;
      for (const m of c.meshes) { m.visible = vis && (!m.userData.small || gap < (m.userData.reach || 60)); m.castShadow = sh && !m.userData.noShadow; if (m.userData.far) m.geometry = far ? m.userData.far : m.userData.near; }
    }
  }

  // ---------- levelling the ground ----------
  // An edit is a list of [vertex, height]. Heights are final values, so a list can be applied twice or in any order.
  function scorch(x, z, r) { // the ground there takes the colour of the burnt lands: it may have been a beach before it was raised
    const C = geo.attributes.color, T = STEP * 1.5, i0 = Math.floor((x - r + HALF) / STEP), j0 = Math.floor((z - r + HALF) / STEP), n = Math.ceil(2 * r / STEP) + 1;
    for (let j = Math.max(0, j0); j <= Math.min(SEG, j0 + n); j++) for (let i = Math.max(0, i0); i <= Math.min(SEG, i0 + n); i++) {
      const px = -HALF + i * STEP, pz = -HALF + j * STEP, k = 1 - S(r - T * 2, r, Math.hypot(px - x, pz - z)); if (k <= 0) continue; const q = j * W + i, v = .8 + N.vnoise(px * .3, pz * .3) * .25;
      C.setXYZ(q, C.getX(q) * (1 - k) + bg[4].r * v * k, C.getY(q) * (1 - k) + bg[4].g * v * k, C.getZ(q) * (1 - k) + bg[4].b * v * k);
    }
    C.needsUpdate = true;
  }
  function setGround(edits) {
    const old = [], touched = new Set(), P = geo.attributes.position, Nn = geo.attributes.normal; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const [i, h] of edits) {
      if (!(i >= 0 && i < W * W) || !Number.isFinite(h)) continue;
      old.push([i, +H[i].toFixed(2)]); H[i] = h; P.setY(i, h); hHalf[i] = THREE.DataUtils.toHalfFloat(h);
      const ix = i % W, iz = Math.floor(i / W); x0 = Math.min(x0, ix); x1 = Math.max(x1, ix); z0 = Math.min(z0, iz); z1 = Math.max(z1, iz);
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (ix + a >= 0 && iz + b >= 0 && ix + a < W && iz + b < W) touched.add((iz + b) * W + ix + a);
    }
    if (!old.length) return old;
    for (const k of touched) {
      const ix = k % W, iz = Math.floor(k / W), at = (a, b) => H[Math.max(0, Math.min(SEG, iz + b)) * W + Math.max(0, Math.min(SEG, ix + a))];
      const dx = (at(1, 0) - at(-1, 0)) / (2 * STEP), dz = (at(0, 1) - at(0, -1)) / (2 * STEP), l = Math.hypot(dx, dz, 1); Nn.setXYZ(k, -dx / l, 1 / l, -dz / l);
    }
    P.needsUpdate = Nn.needsUpdate = heightTex.needsUpdate = true;
    // trees, stones and grass finds move with the ground
    const cx = (x0 + x1) / 2 * STEP - HALF, cz = (z0 + z1) / 2 * STEP - HALF, near = query(cx, cz, Math.hypot(x1 - x0 + 2, z1 - z0 + 2) * STEP / 2 + 1, []);
    for (const r of near) {
      if (r.island != null) continue; const def = RES[r.kind], y = groundY(r.x, r.z) - (def.tree ? .15 : def.rock ? r.s * .25 : 0); if (Math.abs(y - r.y) < .005) continue;
      r.y = y; r.matrix.elements[13] = y; const full = r.full !== false; r.mesh.setMatrixAt(r.idx, full ? r.matrix : zero); r.mesh.instanceMatrix.needsUpdate = true;
      if (r.emptyMesh) { r.emptyMesh.setMatrixAt(r.emptyIdx, full ? zero : r.matrix); r.emptyMesh.instanceMatrix.needsUpdate = true; }
    }
    return old;
  }
  function trails(places, start) { // each place is joined to the nearest one that already has a path; returns the ways: [{ a, b, d, pts }]
    const legs = [], on = [start], rest = places.filter(p => Math.abs(p.x) < HALF - 40 && Math.abs(p.z) < HALF - 40);
    while (rest.length) {
      let best = null; for (const p of rest) for (const q of on) { const d = Math.hypot(p.x - q.x, p.z - q.z); if (!best || d < best.d) best = { p, q, d }; }
      rest.splice(rest.indexOf(best.p), 1); on.push(best.p); if (best.d > 330) continue;
      const { p, q, d } = best, nx = -(p.z - q.z) / d, nz = (p.x - q.x) / d, amp = Math.min(14, d * .1), ph = (p.x * 3 + q.z) % 6.28;
      const pts = []; legs.push({ a: q, b: p, d, pts });
      for (let t = 5; t < d - 6; t += .8) { const k = t / d, o = Math.sin(k * 9 + ph) * amp * Math.sin(k * Math.PI), x = q.x + (p.x - q.x) * k + nx * o, z = q.z + (p.z - q.z) * k + nz * o; pts.push([x, z]); if (groundY(x, z) > .9 && slopeAt(x, z) < .75 && N.vnoise(x * .11, z * .11) > .08) clearGrass(x, z, .95 + .4 * N.vnoise(x * .3, z * .3)); }
    }
    return legs;
  }
  const keepOff = altars.map(a => ({ x: a.x, z: a.z, r: 13 })); // ruins and barrows are added by the game: their stones must not hang in the air
  // The edits that make a box (half sizes hx, hz) flat at height y with a soft edge around it, or null when that is not possible.
  // held: buildings already standing there; their ground stays as it is unless it is the same level.
  function levelPlan(x, z, hx, hz, y, held = [], max = 3.5) {
    if (y < .55 || Math.abs(x) > HALF - 30 || Math.abs(z) > HALF - 30 || keepOff.some(k => Math.hypot(k.x - x, k.z - z) < k.r + Math.max(hx, hz))) return null;
    const out = [], rim = 7, m = hx + rim + STEP, n = hz + rim + STEP;
    for (let iz = Math.ceil((z - n + HALF) / STEP); iz <= (z + n + HALF) / STEP; iz++) for (let ix = Math.ceil((x - m + HALF) / STEP); ix <= (x + m + HALF) / STEP; ix++) {
      const vx = ix * STEP - HALF, vz = iz * STEP - HALF, i = iz * W + ix, h = H[i], d = Math.max(Math.abs(vx - x) - hx, Math.abs(vz - z) - hz, 0); // the triangles that touch the box reach one step further
      const core = d < STEP, k = core ? 1 : 1 - (d - STEP) / rim; if (k <= 0) continue;
      let t = core ? y : h + (y - h) * k * k * (3 - 2 * k), lock = false;
      for (const p of held) if (Math.abs(p.x - vx) < STEP + 1 && Math.abs(p.z - vz) < STEP + 1) { if (Math.abs(p.y - y) < .3) t = Math.min(t, y, p.y); else { lock = true; break; } }
      if (lock) continue;
      if (core && Math.abs(h - y) > max) return null;
      if (Math.abs(t - h) > .01) out.push([i, +t.toFixed(2)]);
    }
    return out;
  }

  // Edits that bring the ground down where it sticks out through a floor. floors: { x, z, y } with y = the height the ground may reach.
  function floorCuts(floors) {
    const out = new Map(), R = 1 + STEP;
    const pokes = p => { for (let a = -1; a <= 1; a += .25) for (let b = -1; b <= 1; b += .25) if (groundY(p.x + a, p.z + b) > p.y + .03) return true; return false; };
    for (const p of floors) if (pokes(p)) for (let iz = Math.ceil((p.z - R + HALF) / STEP); iz <= (p.z + R + HALF) / STEP; iz++) for (let ix = Math.ceil((p.x - R + HALF) / STEP); ix <= (p.x + R + HALF) / STEP; ix++) {
      if (ix < 0 || iz < 0 || ix >= W || iz >= W || Math.abs(ix * STEP - HALF - p.x) > R - .01 || Math.abs(iz * STEP - HALF - p.z) > R - .01) continue;
      const i = iz * W + ix, h = out.get(i) ?? H[i]; if (h > p.y + .01 && h - p.y < 2.5) out.set(i, +p.y.toFixed(2));
    }
    return [...out];
  }

  // ---------- map image ----------
  const MAPN = 1024;
  const mapCanvas = document.createElement('canvas'); mapCanvas.width = mapCanvas.height = MAPN;
  {
    const ctx = mapCanvas.getContext('2d'), img = ctx.createImageData(MAPN, MAPN);
    const c = new THREE.Color();
    for (let j = 0; j < MAPN; j++) for (let i = 0; i < MAPN; i++) {
      const x = (i / MAPN - .5) * SIZE, z = (j / MAPN - .5) * SIZE, h = groundY(x, z), k = (j * MAPN + i) * 4;
      let r, g, b;
      if (h < 0) { const d = Math.min(1, -h / 25); r = 52 - d * 30; g = 112 - d * 50; b = 150 - d * 40; }
      else {
        const ix = Math.round((x + HALF) / STEP), iz = Math.round((z + HALF) / STEP), q2 = iz * W + ix;
        c.setRGB(colors[q2 * 3], colors[q2 * 3 + 1], colors[q2 * 3 + 2]).convertLinearToSRGB();
        if (h > 40) c.lerp(new THREE.Color(.95, .96, .98), S(40, 50, h));
        const shade = 1 + (groundY(x - 2, z - 2) - h) * .12;
        r = c.r * 255 * shade; g = c.g * 255 * shade; b = c.b * 255 * shade;
      }
      img.data[k] = r; img.data[k + 1] = g; img.data[k + 2] = b; img.data[k + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }

  // Trees planted by the players: one instanced mesh for each model, which grows when it is full. They live outside the numbered list (their ids are text), so the numbers of other resources never move.
  const pools = {};
  function setPlanted(r, k) { // k: size, 0..1
    const j = r.idx; r.matrix.compose(v3.set(r.x, r.y, r.z), q.setFromEuler(e.set(0, r.rot, 0)), sc.set(r.s * k, r.s * k, r.s * k)); r.mesh.setMatrixAt(j, r.matrix); r.mesh.instanceMatrix.needsUpdate = true;
  }
  function addPlanted(r) {
    const n = KG[r.kind + '#2'] ? 3 : KG[r.kind + '#1'] ? 2 : 1, vr = Math.floor(Math.abs(r.x * 7 + r.z * 13)) % n; r.geoKey = vr ? r.kind + '#' + vr : r.kind;
    const pool = pools[r.geoKey] ||= { list: [], im: null }; pool.list = pool.list.filter(t => t.alive); pool.list.push(r);
    if (!pool.im || pool.list.length > pool.im.instanceMatrix.count) { const old = pool.im; pool.im = new THREE.InstancedMesh(KG[r.geoKey], tmat, Math.max(16, pool.list.length * 2)); pool.im.customDepthMaterial = leafDepth(); pool.im.castShadow = pool.im.receiveShadow = true; pool.im.frustumCulled = false; if (old) { group.remove(old); old.dispose(); } group.add(pool.im); }
    pool.im.count = pool.list.length; r.matrix = new THREE.Matrix4(); resources[r.id] = r; const k = hkey(r.x, r.z); if (!hash.has(k)) hash.set(k, []); hash.get(k).push(r);
    pool.list.forEach((t, i) => { t.mesh = pool.im; t.idx = i; pool.im.setColorAt(i, cc.setScalar(.88 + (i * 37 % 24) / 100)); if (t !== r) pool.im.setMatrixAt(i, t.matrix); }); pool.im.instanceColor.needsUpdate = true;
  }
  function addResources(list) { for (const r of list) { r.id = resources.length; resources.push(r); const k = hkey(r.x, r.z); if (!hash.has(k)) hash.set(k, []); hash.get(k).push(r); } }
  return { cutAware: m => notWhereCut(m, cutU, SIZE, false), drifts, addPlanted, setPlanted, addFinds: () => { addResources(finds); return finds; }, addGold: () => { addResources(golds); return golds; }, addResources, trails, scorch, setGround, levelPlan, floorCuts, keepOff, zero, seed, H, B, groundY, biomeAt, slopeAt, terrain, group, resources, query, hideRes, setBush, updateChunks, heightTex, grassTex, cutTex, clearGrass, altars, mapCanvas, KG, tmat, pmat };
}
