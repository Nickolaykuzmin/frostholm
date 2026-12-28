// Archipelago: four extra islands around the main one (each its own biome & difficulty), boats and the sea.
import * as THREE from 'three';
import { leafDepth } from './foliage.js';
import { detail } from './detail.js';
import { makeNoise, mulberry, S } from './noise.js';
import { BIOMES, RES, BIOME_RES } from './config.js';
import { HALF } from './world.js';
import { terrainMaterial } from './gfx.js';

export const ISLAND_DEFS = [
  { name: 'Острів Скарбів', biome: 1, tier: 2, ang: .7, d: 'Лісовий острів з багатьма руїнами' },
  { name: 'Острів Туманів', biome: 2, tier: 3, ang: 2.3, d: 'Болотяний острів у вічному тумані' },
  { name: 'Крижаний острів', biome: 3, tier: 4, ang: 3.9, d: 'Скелі, лід і срібло' },
  { name: 'Вулканічний острів', biome: 4, tier: 5, ang: 5.4, d: 'Вулкан, попіл і обсидіан' },
];
const G = 121; // grid resolution per island

export function createIslands(world, seed, scene) {
  const rng = mulberry(seed ^ 0x15A7D), N = makeNoise(seed ^ 0x1515);
  const col = new THREE.Color(), sand = new THREE.Color().setRGB(.78, .7, .5, THREE.SRGBColorSpace), rock = new THREE.Color().setRGB(.42, .41, .39, THREE.SRGBColorSpace), snow = new THREE.Color(.9, .93, .97);
  const islands = ISLAND_DEFS.map((def, k) => {
    const r = 150 + rng() * 60, dist = 1150 + rng() * 120, a = def.ang + (rng() - .5) * .3;
    const cx = Math.cos(a) * dist, cz = Math.sin(a) * dist, size = r * 2 + 80, step = size / (G - 1), x0 = cx - size / 2, z0 = cz - size / 2;
    const H = new Float32Array(G * G);
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
      const x = x0 + i * step, z = z0 + j * step, dx = x - cx, dz = z - cz, dd = Math.hypot(dx, dz) / r;
      const n1 = N.fbm(x * .008 + k * 31, z * .008 - k * 17, 4), n2 = N.fbm(x * .03 + 5, z * .03 + k, 3);
      const mask = 1 - S(.5, 1.02, dd + (n1 - .5) * .4);
      let h = mask * (6 + 22 * n1 + 6 * n2) - (1 - mask) * 18 - 2;
      if (def.biome === 3) h += mask * 30 * S(.35, .8, n1);
      if (def.biome === 4) { const v = Math.exp(-Math.pow(dd * 2.4, 2)); h += 55 * v - 26 * Math.exp(-Math.pow(dd * 8, 2)); }
      if (def.biome === 2) h = mask > .2 ? Math.min(h, 3 + n2 * 4) : h;
      H[j * G + i] = h;
    }
    // mesh
    const geo = new THREE.PlaneGeometry(size, size, G - 1, G - 1); geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, vc = new Float32Array(pos.count * 3), bg = new THREE.Color().setRGB(...BIOMES[def.biome].ground, THREE.SRGBColorSpace);
    for (let v = 0; v < pos.count; v++) {
      const i = Math.round((pos.getX(v) + size / 2) / step), j = Math.round((pos.getZ(v) + size / 2) / step), h = H[j * G + i];
      pos.setY(v, h);
      col.copy(bg); if (h < 1.6) col.lerp(sand, S(1.6, .4, h)); if (h > 24) col.lerp(def.biome === 3 ? snow : rock, S(24, 34, h));
      col.multiplyScalar(.9 + N.fbm(i * .2, j * .2 + k, 2) * .2);
      vc[v * 3] = col.r; vc[v * 3 + 1] = col.g; vc[v * 3 + 2] = col.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(vc, 3)); geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, terrainMaterial(undefined, undefined, undefined, new THREE.Vector4(def.biome === 2 ? .8 : 0, def.biome === 4 ? .9 : 0, def.biome === 3 ? 1 : 0, 0))); mesh.position.set(cx, 0, cz); mesh.receiveShadow = true; scene.add(mesh);
    const isl = { ...def, k, cx, cz, r, size, step, x0, z0, H, mesh, group: new THREE.Group() };
    scene.add(isl.group);
    return isl;
  });
  const hAt = (isl, x, z) => {
    const fx = (x - isl.x0) / isl.step, fz = (z - isl.z0) / isl.step;
    if (fx < 0 || fz < 0 || fx >= G - 1 || fz >= G - 1) return null;
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, Hh = isl.H;
    const a = Hh[j * G + i], b = Hh[j * G + i + 1], c = Hh[(j + 1) * G + i], d = Hh[(j + 1) * G + i + 1];
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  };
  // ---- composite terrain queries (main island + archipelago) ----
  const mainGY = world.groundY, mainBiome = world.biomeAt;
  const inMain = (x, z) => Math.abs(x) < HALF - 2 && Math.abs(z) < HALF - 2;
  const islandAt = (x, z) => islands.find(i => Math.abs(x - i.cx) < i.size / 2 && Math.abs(z - i.cz) < i.size / 2);
  world.groundY = (x, z) => { if (inMain(x, z)) return mainGY(x, z); const i = islandAt(x, z); const h = i && hAt(i, x, z); return h ?? -40; };
  world.biomeAt = (x, z) => { if (inMain(x, z)) return mainBiome(x, z); const i = islandAt(x, z); return i ? i.biome : 0; };
  world.slopeAt = (x, z) => Math.abs(world.groundY(x + 1, z) - world.groundY(x - 1, z)) / 2 + Math.abs(world.groundY(x, z + 1) - world.groundY(x, z - 1)) / 2;
  world.islandAt = (x, z) => { const i = islandAt(x, z); return i && Math.hypot(x - i.cx, z - i.cz) < i.r * 1.1 ? i : null; };
  world.islands = islands;

  // ---- resources (instanced per island, ids appended after the main island's) ----
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v3 = new THREE.Vector3(), sc = new THREE.Vector3(), cc = new THREE.Color();
  const plant = (list, byKind, isl) => {
    world.addResources(list);
    for (const kind in byKind) {
      const arr = byKind[kind], im = new THREE.InstancedMesh(world.KG[kind], RES[kind].tree || /^bush/.test(kind) ? world.tmat : world.pmat, arr.length); if (im.material === world.tmat) im.customDepthMaterial = leafDepth();
      im.castShadow = !RES[kind].pickup; im.receiveShadow = true;
      arr.forEach((r, idx) => {
        e.set(RES[kind].rock ? (r.rot * 3) % .6 : 0, r.rot, RES[kind].rock ? (r.rot * 7) % .5 : 0); q.setFromEuler(e);
        m4.compose(v3.set(r.x, r.y, r.z), q, sc.set(r.s, r.sy, r.s)); im.setMatrixAt(idx, m4); r.mesh = im; r.idx = idx; r.matrix = m4.clone();
        const j = .88 + ((r.id * 9301 + 49297) % 233280) / 233280 * .24; im.setColorAt(idx, cc.setRGB(j, j, j));
      });
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.computeBoundingSphere();
      isl.group.add(im);
    }
  };
  for (const isl of islands) {
    const rr = mulberry(seed ^ (0xA11 + isl.k * 977)), byKind = {}, list = [];
    const table = BIOME_RES[isl.biome].filter(([k]) => !RES[k].bush);
    for (let t = 0; t < 4200; t++) {
      const a = rr() * 6.28, d = Math.sqrt(rr()) * isl.r, x = isl.cx + Math.cos(a) * d, z = isl.cz + Math.sin(a) * d;
      const h = world.groundY(x, z); if (h < 1.4) continue;
      if (world.slopeAt(x, z) > 1.1) continue;
      let pr = rr() * 3.2;
      for (const [kind, w] of table) {
        const def = RES[kind]; pr -= w * (def.rock && def.tier ? 2.2 : 1);
        if (pr <= 0) {
          const s = def.tree ? .8 + rr() * .55 : def.rock ? .7 + rr() * .9 : .9 + rr() * .4;
          const r = { kind, x, y: h - (def.tree ? .15 : def.rock ? s * .25 : 0), z, s, sy: def.rock ? s * (.55 + rr() * .45) : s, rot: rr() * 6.28, hp: def.hp || 1, alive: true, r: (def.r || 0) * s, full: true, island: isl.k };
          list.push(r); (byKind[kind] ||= []).push(r); break;
        }
      }
    }
    plant(list, byKind, isl);
    // small map image
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const ctx = cv.getContext('2d'), img = ctx.createImageData(128, 128);
    const bg = new THREE.Color().setRGB(...BIOMES[isl.biome].ground, THREE.SRGBColorSpace);
    for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) {
      const x = isl.x0 + i / 127 * isl.size, z = isl.z0 + j / 127 * isl.size, h = hAt(isl, x, z) ?? -40, o = (j * 128 + i) * 4;
      if (h < 0) { img.data[o + 3] = 0; continue; }
      col.copy(bg); if (h < 1.6) col.lerp(sand, .7); if (h > 24) col.lerp(isl.biome === 3 ? snow : rock, S(24, 34, h));
      const sh = 1 + ((hAt(isl, x - 3, z - 3) ?? h) - h) * .08;
      img.data[o] = col.r * 255 * sh; img.data[o + 1] = col.g * 255 * sh; img.data[o + 2] = col.b * 255 * sh; img.data[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0); isl.canvas = cv;
  }
  // gold on the island of ash. Called after the finds of the main island: ids of older resources must not move
  islands.addGold = () => {
    const isl = islands.find(i => i.biome === 4), gr = mulberry(seed ^ 0x601E), list = []; if (!isl) return list;
    for (let t = 0; t < 3000 && list.length < 26; t++) {
      const a = gr() * 6.28, d = Math.sqrt(gr()) * isl.r, x = isl.cx + Math.cos(a) * d, z = isl.cz + Math.sin(a) * d, h = world.groundY(x, z), s = .8 + gr() * .6, sy = s * (.6 + gr() * .4), rot = gr() * 6.28;
      if (h < 1.6 || world.slopeAt(x, z) > 1.1) continue;
      list.push({ kind: 'ore_au', x, y: h - s * .25, z, s, sy, rot, hp: RES.ore_au.hp, alive: true, r: RES.ore_au.r * s, full: true, island: isl.k });
    }
    if (list.length) plant(list, { ore_au: list }, isl); return list;
  };
  // a flat spot for the altar of the island's master, away from the ruin and the barrow
  islands.altarSpot = k => {
    const isl = islands[k], rr = mulberry(seed ^ (0xB055 + k * 71)); let best = null, bs = 1e9;
    for (let t = 0; t < 4000; t++) {
      const a = rr() * 6.28, d = rr() * isl.r * .72, x = isl.cx + Math.cos(a) * d, z = isl.cz + Math.sin(a) * d, h = world.groundY(x, z); if (h < 2 || h > 34 || islands.siteSpots[k].some(o => Math.hypot(o.x - x, o.z - z) < 48)) continue;
      let sl = world.slopeAt(x, z); for (let i = 0; i < 6; i++) { const q = world.groundY(x + Math.cos(i) * 10, z + Math.sin(i) * 10); sl += q < 1 ? 9 : Math.abs(q - h) / 14; } if (sl < bs) { bs = sl; best = { x, z, y: h }; }
    }
    return best;
  };
  // flat spots for a ruin and a barrow on each island
  islands.siteSpots = islands.map(isl => {
    const rr = mulberry(seed ^ (0xB22 + isl.k * 131)), out = [];
    for (let t = 0; t < 3000 && out.length < 2; t++) {
      const a = rr() * 6.28, d = rr() * isl.r * .7, x = isl.cx + Math.cos(a) * d, z = isl.cz + Math.sin(a) * d, h = world.groundY(x, z);
      if (h < 2 || h > 30 || world.slopeAt(x, z) > .3 || world.slopeAt(x + 4, z) > .4 || out.some(o => Math.hypot(o.x - x, o.z - z) < 50)) continue;
      out.push({ x, z, y: h });
    }
    return out;
  });
  return islands;
}

// ---------- boats ----------
const BM = (c, o = {}) => detail(new THREE.MeshStandardMaterial({ color: c, roughness: .85, flatShading: true, ...o }), 'wood', { box: true, bump: .03 });
export function makeBoat(type) {
  const g = new THREE.Group(), wood = BM(0x7a5232), dark = BM(0x5a3a22);
  if (type === 'raft') {
    for (let i = -2; i <= 2; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, 3.6, 8), i % 2 ? wood : dark); l.rotation.x = Math.PI / 2; l.position.set(i * .44, .05, 0); l.castShadow = true; g.add(l); }
    for (const z of [-1.2, 1.2]) { const b = new THREE.Mesh(new THREE.BoxGeometry(2.3, .1, .2), dark); b.position.set(0, .28, z); g.add(b); }
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(.06, .07, 2.4, 6), dark); mast.position.set(0, 1.3, .6); g.add(mast);
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.3), BM(0xe8dcc0, { side: THREE.DoubleSide })); sail.position.set(0, 1.6, .64); g.add(sail);
  } else {
    const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), BM(0x6a4426, { side: THREE.DoubleSide }));
    hull.scale.set(1.5, .9, 4.6); hull.position.y = .55; hull.castShadow = true; g.add(hull);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.4, .08, 7.6), wood); deck.position.y = .3; g.add(deck);
    for (const s of [-1, 1]) { const neck = new THREE.Mesh(new THREE.CylinderGeometry(.12, .2, 1.8, 8), dark); neck.position.set(0, 1.2, s * 4.4); neck.rotation.x = -s * .45; g.add(neck); const head = new THREE.Mesh(new THREE.ConeGeometry(.22, .6, 6), BM(0xd8a640)); head.position.set(0, 2.1, s * 4.75); head.rotation.x = s * 1.2; g.add(head); }
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const sh = new THREE.Mesh(new THREE.CylinderGeometry(.34, .34, .06, 12), BM(i % 2 ? 0x8a2a22 : 0xd8c890)); sh.rotation.z = Math.PI / 2; sh.position.set(s * 1.42, .75, -2.4 + i * 1.2); g.add(sh); }
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(.1, .12, 5.5, 8), dark); mast.position.set(0, 3, 0); g.add(mast);
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'); for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#e8dcc0' : '#9a2a22'; c.fillRect(i * 8, 0, 8, 64); }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.8), new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: .9 })); sail.position.set(0, 3.6, .14); g.add(sail); g.userData.sail = sail;
  }
  return g;
}
export const BOATS = { raft: { n: 'Пліт', speed: 7, turn: 1.2 }, drakkar: { n: 'Драккар', speed: 11, sail: 17, turn: .8 } };
