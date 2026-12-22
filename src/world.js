// Procedural island: biomes, heightfield, instanced resources in chunks, boss altars, map image.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeNoise, mulberry, S } from './noise.js';
import { BIOMES, RES, BIOME_RES, BOSSES, LORDS } from './config.js';
import { terrainMaterial, treeMaterial, propMaterial } from './gfx.js';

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
function buildKindGeometries() {
  const G = {};
  const cyl = (a, b, h, s = 7) => new THREE.CylinderGeometry(a, b, h, s);
  const cone = (r, h, s = 8) => new THREE.ConeGeometry(r, h, s);
  const ico = (r, d = 0) => new THREE.IcosahedronGeometry(r, d);
  const dod = r => new THREE.DodecahedronGeometry(r, 0);
  const oct = r => new THREE.OctahedronGeometry(r, 0);
  G.birch = mergeGeometries([
    col(tr(cyl(.17, .26, 6), 0, 3, 0), 0xe8e4d8),
    col(tr(cyl(.172, .2, .25), 0, 1.6, 0), 0x2a2622), col(tr(cyl(.17, .19, .2), 0, 3.4, 0), 0x2a2622),
    col(tr(ico(1.5, 1), 0, 5.6, 0, 0, 0, 0, 1, 1.25, 1), 0x8fbf4d), col(tr(ico(1.1, 1), .8, 4.6, .3), 0x7fae45), col(tr(ico(1.0, 1), -.7, 4.9, -.4), 0x9ac85a),
  ]);
  G.oak = mergeGeometries([
    col(tr(cyl(.45, .75, 4.4, 8), 0, 2.2, 0), 0x5a3e28),
    col(tr(cyl(.18, .28, 2.4), .9, 4, 0, 0, 0, -.8), 0x5a3e28), col(tr(cyl(.16, .25, 2.2), -.8, 4.2, .3, .3, 0, .8), 0x5a3e28),
    col(tr(ico(2.6, 1), 0, 6.2, 0, 0, 0, 0, 1, .8, 1), 0x4f7f2f), col(tr(ico(1.8, 1), 1.9, 5.2, .4), 0x5a8a33), col(tr(ico(1.7, 1), -1.8, 5.5, -.5), 0x46752a),
  ]);
  const pine = (c1, c2, cap) => {
    const parts = [col(tr(cyl(.2, .34, 3.4, 6), 0, 1.7, 0), 0x5b3b24)];
    [[2.3, 3.4, 3.2], [1.8, 3.0, 4.9], [1.25, 2.6, 6.4], [.7, 1.8, 7.7]].forEach(([r, h, y], i) => {
      parts.push(col(tr(cone(r, h, 8), 0, y, 0, 0, i * .4), i % 2 ? c2 : c1));
      if (cap) parts.push(col(tr(cone(r * .82, h * .45, 8), 0, y + h * .3, 0, 0, i * .4), 0xf2f6fa));
    });
    return mergeGeometries(parts);
  };
  G.pine = pine(0x2d5a32, 0x346639);
  G.pine_dark = pine(0x1d3d26, 0x234a2d);
  G.pine_snow = pine(0x2b4c3a, 0x2f5440, true);
  G.dead = mergeGeometries([
    col(tr(cyl(.18, .34, 5.5, 6), 0, 2.75, 0, .05, 0, .04), 0x4a4036),
    col(tr(cyl(.06, .12, 2.2, 5), .7, 4, 0, 0, 0, -1), 0x4a4036), col(tr(cyl(.05, .1, 1.8, 5), -.6, 3.2, .2, .3, 0, 1.1), 0x4a4036), col(tr(cyl(.05, .09, 1.5, 5), .1, 4.8, -.6, -1, 0, 0), 0x4a4036),
  ]);
  G.ash_tree = mergeGeometries([
    col(tr(cyl(.22, .4, 4.5, 6), 0, 2.25, 0), 0x231d1a),
    col(tr(cyl(.07, .13, 2, 5), .7, 3.6, 0, 0, 0, -1), 0x231d1a), col(tr(cyl(.06, .12, 1.7, 5), -.6, 3, .2, .3, 0, 1.1), 0x231d1a),
    col(tr(ico(.25, 0), .2, 1.2, .38), 0xff6a1a), col(tr(ico(.18, 0), -.3, 2.2, .32), 0xff8a2a),
  ]);
  const bushBase = () => [col(tr(ico(.85, 1), 0, .6, 0, 0, 0, 0, 1, .75, 1), 0x3d7834), col(tr(ico(.6, 1), .5, .45, .3), 0x356d2e), col(tr(ico(.55, 1), -.45, .42, -.3), 0x447f38)];
  const berries = [];
  const br = mulberry(5);
  for (let i = 0; i < 9; i++) { const a = br() * 6.28; berries.push(col(tr(new THREE.SphereGeometry(.1, 6, 4), Math.cos(a) * .75, .45 + br() * .5, Math.sin(a) * .65), 0x3a3ac8)); }
  G.bush = mergeGeometries([...bushBase(), ...berries]);
  G.bush_empty = mergeGeometries(bushBase());
  G.mushroom = mergeGeometries([col(tr(cyl(.07, .09, .3, 6), 0, .15, 0), 0xefe6d2), col(tr(new THREE.SphereGeometry(.22, 8, 5, 0, 6.29, 0, 1.6), 0, .3, 0, 0, 0, 0, 1, .7, 1), 0xb8341f), col(tr(cyl(.05, .07, .22, 6), .3, .11, .1), 0xefe6d2), col(tr(new THREE.SphereGeometry(.15, 8, 5, 0, 6.29, 0, 1.6), .3, .22, .1, 0, 0, 0, 1, .7, 1), 0xc24a28)]);
  const rockG = (base, vein, n) => {
    const parts = [col(dod(1), base)];
    const r = mulberry(n * 7 + 1);
    if (vein) for (let i = 0; i < n; i++) { const a = r() * 6.28, y = r() * .9 - .2; parts.push(col(tr(oct(.22 + r() * .12), Math.cos(a) * .78, y, Math.sin(a) * .78, r(), r(), r()), vein)); }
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
  G.rock = rockG(0x8a8a86, 0, 0);
  G.ore_cu = rockG(0x6e655c, 0xd2783a, 9);
  G.ore_fe = rockG(0x45423f, 0x8a4a2a, 9);
  G.ore_ag = rockG(0x9aa0a8, 0xf2f6fb, 9);
  G.ore_ob = rockG(0x1d1820, 0x6a2a9a, 9);
  G.crystal = mergeGeometries([0, 1, 2, 3, 4].map(i => col(tr(oct(.4), Math.cos(i * 1.3) * .35, .5 + (i % 2) * .2, Math.sin(i * 1.3) * .35, i * .3, i, .2 * i, .6, 1.8 + (i % 3) * .5, .6), i % 2 ? 0x9fe8ff : 0xc8f4ff)));
  return G;
}

// ---------- the world ----------
export function createWorld(seed) {
  const N = makeNoise(seed), rng = mulberry(seed ^ 0x2545F491);
  const H = new Float32Array(W * W), B = new Uint8Array(W * W);
  const colors = new Float32Array(W * W * 3), grassData = new Uint8Array(W * W * 4);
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
  const terrain = new THREE.Group(), tmatT = terrainMaterial(), TC = 8, TS = SEG / TC;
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
  const cutTex = new THREE.DataTexture(cut, MW, MW, THREE.RedFormat); cutTex.magFilter = cutTex.minFilter = THREE.LinearFilter; cutTex.needsUpdate = true;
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
  const finds = [];
  {
    const er = mulberry(seed ^ 0x7E57ED);
    const add = (kind, x, z, s0) => {
      if (Math.abs(x) > HALF * .94 || Math.abs(z) > HALF * .94 || tooClose(x, z)) return;
      const def = RES[kind], h = groundY(x, z); if (h < (kind === 'branch' ? .35 : 1) || slopeAt(x, z) > (def.rock ? 1.4 : .9)) return;
      const s = s0 * (.9 + er() * .35), res = { id: 1e6 + finds.length, kind, x, y: h - (def.rock ? s * .25 : 0), z, s, sy: def.rock ? s * (.6 + er() * .4) : s, rot: er() * 6.28, hp: def.hp || 1, alive: true, r: (def.r || 0) * s, full: true };
      finds.push(res); const cx = Math.min(NC - 1, Math.max(0, Math.floor((x + HALF) / CH))), cz = Math.min(NC - 1, Math.max(0, Math.floor((z + HALF) / CH)));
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
  }

  // instanced meshes per chunk
  const group = new THREE.Group();
  const chunks = [];
  const tmat = treeMaterial(), pmat = propMaterial();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v3 = new THREE.Vector3(), sc = new THREE.Vector3(), cc = new THREE.Color();
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (const [ci, kinds] of chunkLists) {
    const cx = ci % NC, cz = Math.floor(ci / NC);
    const ch = { i: ci, x: -HALF + (cx + .5) * CH, z: -HALF + (cz + .5) * CH, meshes: [] };
    for (const kind in kinds) {
      const list = kinds[kind];
      const isTree = RES[kind]?.tree;
      const im = new THREE.InstancedMesh(KG[kind], isTree ? tmat : pmat, list.length);
      im.userData.noShadow = kind === 'mushroom' || kind === 'branch' || kind === 'pebble' || kind === 'flower' || kind === 'wild_carrot' || kind === 'wild_barley'; im.castShadow = !im.userData.noShadow; im.receiveShadow = true;
      list.forEach((r, idx) => {
        e.set(0, r.rot, 0); q.setFromEuler(e);
        if (RES[kind]?.rock) { e.set((r.rot * 3) % .6, r.rot, (r.rot * 7) % .5); q.setFromEuler(e); }
        m4.compose(v3.set(r.x, r.y, r.z), q, sc.set(r.s, r.sy, r.s));
        if (kind === 'bush_empty') { im.setMatrixAt(idx, zero); r.emptyMesh = im; r.emptyIdx = idx; r.matrix = m4.clone(); }
        else { im.setMatrixAt(idx, m4); r.mesh = im; r.idx = idx; if (!r.matrix) r.matrix = m4.clone(); }
        const j = .88 + ((r.id * 9301 + 49297) % 233280) / 233280 * .24;
        im.setColorAt(idx, cc.setRGB(j, j, j));
      });
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      group.add(im); ch.meshes.push(im);
    }
    chunks.push(ch);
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
      for (const m of c.meshes) { m.visible = vis; m.castShadow = sh && !m.userData.noShadow; }
    }
  }

  // ---------- levelling the ground ----------
  // An edit is a list of [vertex, height]. Heights are final values, so a list can be applied twice or in any order.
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
      for (const p of held) if (Math.abs(p.x - vx) < STEP + 1 && Math.abs(p.z - vz) < STEP + 1) { if (Math.abs(p.y - y) < .3) t = y; else { lock = true; break; } }
      if (lock) continue;
      if (core && Math.abs(h - y) > max) return null;
      if (Math.abs(t - h) > .01) out.push([i, +t.toFixed(2)]);
    }
    return out;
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

  function addResources(list) { for (const r of list) { r.id = resources.length; resources.push(r); const k = hkey(r.x, r.z); if (!hash.has(k)) hash.set(k, []); hash.get(k).push(r); } }
  return { addFinds: () => { addResources(finds); return finds; }, addResources, setGround, levelPlan, keepOff, zero, seed, H, B, groundY, biomeAt, slopeAt, terrain, group, resources, query, hideRes, setBush, updateChunks, heightTex, grassTex, cutTex, clearGrass, altars, mapCanvas, KG, tmat, pmat };
}
