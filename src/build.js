// Building: piece meshes, grid snapping, structural integrity, colliders & walkable surfaces.
import * as THREE from 'three';
import { PIECES, STABILITY, PIECE_HP } from './config.js';
import { makeChest } from './dungeon.js';

// ---------- ready-made blueprints (offsets in metres from the centre, r = quarter turns) ----------
function houseParts(W, L, o = {}) { // W×L cells of 2 m; door in the middle of the front (−z) wall; gable roof along z
  const F = o.stone ? 'sfloor' : 'floor', WL = o.stone ? 'swall' : 'wall', P = [];
  const xs = [...Array(W)].map((_, i) => (i - (W - 1) / 2) * 2), zs = [...Array(L)].map((_, j) => (j - (L - 1) / 2) * 2);
  const ft = o.stone ? .3 : .2, storeys = o.storeys || 1;
  for (const x of xs) for (const z of zs) P.push({ id: F, x, z, y: 0, r: 0 });
  let base = ft;
  for (let lv = 0; lv < storeys; lv++) {
    const top = lv === storeys - 1;
    xs.forEach((x, i) => {
      P.push({ id: lv === 0 && i === (W - 1) >> 1 ? 'door' : (lv > 0 && i % 2 === 0) ? 'window' : WL, x, z: -L, y: base, r: 0 });
      P.push({ id: i % 2 === 1 || W === 1 ? 'window' : WL, x, z: L, y: base, r: 0 });
    });
    zs.forEach((z, j) => { for (const sx of [-1, 1]) P.push({ id: j % 2 === 1 ? 'window' : WL, x: sx * W, z, y: base, r: 1 }); });
    base += 2;
    if (!top) { // upper floor with a stairwell over the stairs cell
      const sxc = xs[xs.length - 1], szc = zs[(L - 1) >> 1];
      P.push({ id: 'stairs', x: sxc, z: szc, y: ft, r: 2 });
      for (const x of xs) for (const z of zs) if (!(x === sxc && z === szc)) P.push({ id: 'floor', x, z, y: base, r: 0 });
      base += .2;
    }
  }
  // roof: slopes from both long sides, flat cap over the middle column when the width is odd
  const half = Math.floor(W / 2);
  for (const z of zs) {
    for (let k = 0; k < half; k++) {
      P.push({ id: 'roof', x: xs[k], z, y: base + k * 2, r: 3 });
      P.push({ id: 'roof', x: xs[W - 1 - k], z, y: base + k * 2, r: 1 });
    }
    if (W % 2) P.push({ id: 'floor', x: xs[half], z, y: base + half * 2, r: 0 });
  }
  return P;
}
function barnParts() { // open shed 4×6 on pillars + a fenced yard 10×12 with a gate
  const P = [];
  for (const x of [-2, 2]) for (const z of [-3, -1, 1, 3]) P.push({ id: 'pillar', x, z, y: 0, r: 0, post: 1 });
  for (const z of [-2, 0, 2]) { P.push({ id: 'roof', x: -1, z, y: 2, r: 3, g: 0 }); P.push({ id: 'roof', x: 1, z, y: 2, r: 1, g: 0 }); }
  for (const x of [-4, -2, 0, 2, 4]) { if (x !== 0) P.push({ id: 'fence', x, z: -6, y: 0, r: 0, g: 1 }); P.push({ id: 'fence', x, z: 6, y: 0, r: 0, g: 1 }); }
  for (const z of [-5, -3, -1, 1, 3, 5]) for (const sx of [-1, 1]) P.push({ id: 'fence', x: sx * 5, z, y: 0, r: 1, g: 1 });
  P.push({ id: 'torch', x: -1.2, z: -6.4, y: 0, r: 0, g: 1 }, { id: 'torch', x: 1.2, z: -6.4, y: 0, r: 0, g: 1 });
  return P;
}
function towerParts() {
  const P = [];
  for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) { P.push({ id: 'pillar', x, z, y: 0, r: 0, post: 1 }); P.push({ id: 'pillar', x, z, y: 2.2, r: 0 }); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) P.push({ id: 'floor', x, z, y: 2, r: 0 });
  for (const x of [-1, 1]) { if (x !== -1) P.push({ id: 'fence', x, z: -2, y: 2.2, r: 0 }); P.push({ id: 'fence', x, z: 2, y: 2.2, r: 0 }); }
  for (const z of [-1, 1]) for (const sx of [-1, 1]) P.push({ id: 'fence', x: sx * 2, z, y: 2.2, r: 1 });
  P.push({ id: 'stairs', x: -1, z: -3, y: 0, r: 2, g: 1 });
  for (const x of [-1, 1]) { P.push({ id: 'roof', x, z: -1, y: 4.2, r: 2 }); P.push({ id: 'roof', x, z: 1, y: 4.2, r: 0 }); }
  P.push({ id: 'torch', x: 1.3, z: -1.3, y: 2.2, r: 0 });
  return P;
}
function workshopParts() {
  const P = [];
  for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) P.push({ id: 'pillar', x, z, y: 0, r: 0, post: 1 });
  for (const z of [-1, 1]) { P.push({ id: 'roof', x: -1, z, y: 2, r: 3 }); P.push({ id: 'roof', x: 1, z, y: 2, r: 1 }); }
  P.push({ id: 'bench', x: 0, z: 1.2, y: 0, r: 0, g: 1 }, { id: 'fire', x: 3.6, z: -1, y: 0, r: 0, g: 1 }, { id: 'chest', x: -1.3, z: -1.2, y: 0, r: 0, g: 1 }, { id: 'torch', x: 2.6, z: 2.6, y: 0, r: 0, g: 1 });
  return P;
}
function palisadeParts() {
  const P = [];
  for (const i of [-5, -3, -1, 1, 3, 5]) {
    P.push({ id: i === -1 ? 'door' : 'wall', x: i, z: -6, y: 0, r: 0, g: 1 }); P.push({ id: 'wall', x: i, z: 6, y: 0, r: 0, g: 1 });
    P.push({ id: 'wall', x: -6, z: i, y: 0, r: 1, g: 1 }); P.push({ id: 'wall', x: 6, z: i, y: 0, r: 1, g: 1 });
  }
  P.push({ id: 'torch', x: -2.4, z: -6.6, y: 0, r: 0, g: 1 }, { id: 'torch', x: .4, z: -6.6, y: 0, r: 0, g: 1 });
  return P;
}
function campParts() {
  return [{ id: 'fire', x: 0, z: 0 }, { id: 'stool', x: -1.4, z: .6 }, { id: 'stool', x: 1.4, z: .6 }, { id: 'stool', x: 0, z: -1.5 }, { id: 'table', x: 0, z: 2.2 },
    { id: 'chest', x: 2, z: -1.6 }, { id: 'torch', x: -2.2, z: -2.2 }, { id: 'torch', x: 2.4, z: 2.4 }].map(p => ({ ...p, y: 0, r: 0, g: 1 }));
}
function furnishedHouse() {
  const P = houseParts(3, 3);
  P.push({ id: 'bed', x: 2, z: 1, y: .2, r: 0 }, { id: 'chest', x: -2, z: 1.6, y: .2, r: 0 }, { id: 'table', x: -2, z: -1, y: .2, r: 1 },
    { id: 'stool', x: -1, z: -1.4, y: .2, r: 0 }, { id: 'stool', x: -1, z: -.4, y: .2, r: 0 }, { id: 'fire', x: .6, z: 0, y: .2, r: 0 });
  return P;
}
function manorParts() {
  const P = houseParts(4, 5, { storeys: 2 });
  P.push({ id: 'bed', x: -2, z: 2, y: 2.4, r: 0 }, { id: 'chest', x: 2, z: 2, y: 2.4, r: 0 },
    { id: 'table', x: 0, z: -2, y: .2, r: 0 }, { id: 'stool', x: -1, z: -2, y: .2, r: 0 }, { id: 'stool', x: 1, z: -2, y: .2, r: 0 },
    { id: 'torch', x: -3.2, z: 0, y: 2.4, r: 0 }, { id: 'torch', x: 3.2, z: 0, y: 2.4, r: 0 });
  return P;
}
function castleParts() {
  const P = [], halfX = 6, halfZ = 7;
  // Stone curtain wall with a proper front gate.
  for (let x = -5; x <= 5; x += 2) {
    P.push({ id: x === 1 ? 'door' : 'swall', x, z: -halfZ, y: 0, r: 0, g: 1 });
    P.push({ id: 'swall', x, z: halfZ, y: 0, r: 0, g: 1 });
  }
  for (let z = -5; z <= 5; z += 2) for (const x of [-halfX, halfX]) P.push({ id: 'swall', x, z, y: 0, r: 1, g: 1 });
  // Four compact corner towers, linked visually to the curtain wall.
  for (const [cx, cz] of [[-5, -6], [5, -6], [-5, 6], [5, 6]]) {
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      P.push({ id: 'spillar', x: cx + dx, z: cz + dz, y: 0, r: 0, post: 1 });
      P.push({ id: 'spillar', x: cx + dx, z: cz + dz, y: 2.3, r: 0 });
    }
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) P.push({ id: 'sfloor', x: cx + dx, z: cz + dz, y: 2, r: 0 });
    const inward = cz < 0 ? [0, 2] : cz > 0 ? [0, -2] : cx < 0 ? [2, 0] : [-2, 0];
    for (const [dx, dz, r] of [[0, -2, 0], [0, 2, 0], [-2, 0, 1], [2, 0, 1]])
      if (dx !== inward[0] || dz !== inward[1]) P.push({ id: 'swall', x: cx + dx, z: cz + dz, y: 2.3, r });
    for (const dx of [-1, 1]) { P.push({ id: 'roof', x: cx + dx, z: cz - 1, y: 4.3, r: 3 }); P.push({ id: 'roof', x: cx + dx, z: cz + 1, y: 4.3, r: 1 }); }
    const stair = cz < 0 ? { x: cx, z: cz + 3, r: 0 } : cz > 0 ? { x: cx, z: cz - 3, r: 2 } : cx < 0 ? { x: cx + 3, z: cz, r: 1 } : { x: cx - 3, z: cz, r: 3 };
    P.push({ id: 'stairs', ...stair, y: .3 });
  }
  // A stone path links the gate to the keep, so the courtyard is walkable
  // and Shift+X sees the prefab as one connected structure.
  for (const z of [-6, -4, -2, 0, 2]) P.push({ id: 'sfloor', x: 1, z, y: 0, r: 0, g: 1 });
  // A stone keep in the courtyard gives the castle a useful interior.
  for (const p of houseParts(3, 3, { stone: true })) P.push({ ...p, x: p.x, z: p.z + 1 });
  P.push({ id: 'torch', x: -3, z: -6.5, y: 0, r: 0, g: 1 }, { id: 'torch', x: 3, z: -6.5, y: 0, r: 0, g: 1 });
  return P;
}
export const PREFABS = {
  hut: { w: 2, l: 2, parts: houseParts(2, 2) },
  house6: { w: 3, l: 3, parts: houseParts(3, 3) },
  longhouse: { w: 3, l: 5, parts: houseParts(3, 5) },
  house2: { w: 3, l: 3, parts: houseParts(3, 3, { storeys: 2 }) },
  manor: { w: 4, l: 5, parts: manorParts() },
  castle: { w: 6, l: 7, parts: castleParts() },
  stonehouse: { w: 3, l: 3, parts: houseParts(3, 3, { stone: true }) },
  barn: { w: 5, l: 6, parts: barnParts() },
  tower: { w: 2, l: 2, parts: towerParts() },
  workshop: { w: 2, l: 2, parts: workshopParts() },
  palisade: { w: 6, l: 6, parts: palisadeParts() },
  camp: { w: 1, l: 1, parts: campParts() },
  greathall: { w: 5, l: 7, parts: houseParts(5, 7) },
  house6f: { w: 3, l: 3, parts: furnishedHouse() },
};
// blueprint cost = 80 % of its pieces
for (const def of PIECES) if (def.prefab && PREFABS[def.id]) {
  const c = {};
  for (const p of PREFABS[def.id].parts) { const pd = PIECES.find(d => d.id === p.id); for (const k in pd.cost) c[k] = (c[k] || 0) + pd.cost[k]; }
  for (const k in c) c[k] = Math.ceil(c[k] * .8);
  def.cost = c;
}
export function prefabParts(id, cx, cy, cz, rotIdx, groundY) {
  const c = Math.round(Math.cos(rotIdx * Math.PI / 2)), s = Math.round(Math.sin(rotIdx * Math.PI / 2));
  const out = [], legs = new Set();
  for (const p of PREFABS[id].parts) {
    const x = cx + p.x * c + p.z * s, z = cz - p.x * s + p.z * c;
    const y = p.g && groundY ? groundY(x, z) - .1 : cy + p.y;
    out.push({ id: p.id, x, z, y, rot: (p.r + rotIdx) * Math.PI / 2 });
    // on a slope, posts and ground floors stand on extra legs reaching down to the ground, or they would hang in the air and collapse
    const base = p.post || (!p.g && p.y === 0 && (p.id === 'floor' || p.id === 'sfloor')), k = x.toFixed(1) + ',' + z.toFixed(1);
    if (!groundY || !base || legs.has(k)) continue;
    legs.add(k);
    const leg = p.id[0] === 's' ? 'spillar' : 'pillar', gy = groundY(x, z);
    for (let top = y; top > gy + .3; top -= 2) out.push({ id: leg, x, z, y: top - 2, rot: 0 });
  }
  return out;
}
export const hutParts = (cx, cy, cz, r) => prefabParts('hut', cx, cy, cz, r);

const PM = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .85, flatShading: true, ...o });
export const BMAT = {
  wood: PM(0xa5753f), wood2: PM(0x7d5530), post: PM(0x5a3c22), stone: PM(0x8d8c86), stone2: PM(0x6c6b66),
  straw: PM(0xb59a55), cloth: PM(0x9a3a2a), iron: PM(0x55585e, { metalness: .5, roughness: .5 }), coal: PM(0x2a2522),
};
const GLOW = (hex, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), transparent: true, opacity: .92 });
// tinted copies for integrity view (blue → green → yellow → orange → red)
const TINTS = [0x3a7bff, 0x3fd35a, 0xe6d33a, 0xf08a2a, 0xe8342a];
const tintCache = new Map();
function tinted(mat, lvl) {
  const k = mat.uuid + lvl;
  if (!tintCache.has(k)) { const m = mat.clone(); m.color.lerp(new THREE.Color(TINTS[lvl]), .55); m.emissive = new THREE.Color(TINTS[lvl]).multiplyScalar(.12); tintCache.set(k, m); }
  return tintCache.get(k);
}

function bx(parent, w, h, d, mat, x, y, z, rx = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = m.receiveShadow = true; parent.add(m); return m; }

// Local geometry: origin = base centre of the piece. Walls/doors/beams lie along local X.
// small 3D thumbnails of pieces for the radial menu (rendered once, cached as data URLs)
let thumbR = null, thumbS = null, thumbC = null; const thumbCache = {};
export function pieceThumb(id) {
  if (thumbCache[id]) return thumbCache[id];
  if (!thumbR) {
    thumbR = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); thumbR.setSize(96, 96);
    thumbS = new THREE.Scene(); thumbS.add(new THREE.HemisphereLight(0xfff4e0, 0x404858, 2.2));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(3, 5, 4); thumbS.add(sun);
    thumbC = new THREE.PerspectiveCamera(30, 1, .1, 100);
  }
  const m = makePieceMesh(id, null); thumbS.add(m);
  const box = new THREE.Box3().setFromObject(m), c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2 || 1;
  const dir = new THREE.Vector3(1, .8, 1.3).normalize(); thumbC.position.copy(c).addScaledVector(dir, r / Math.sin(15 * Math.PI / 180) * 1.05); thumbC.lookAt(c);
  thumbR.render(thumbS, thumbC); thumbS.remove(m);
  return thumbCache[id] = thumbR.domElement.toDataURL();
}

export function makePieceMesh(id, ghost) {
  const g = new THREE.Group();
  const m = k => ghost || BMAT[k];
  switch (id) {
    case 'floor':
      bx(g, 2, .2, 2, m('wood'), 0, .1, 0);
      if (!ghost) for (let i = -1; i <= 1; i += 2) bx(g, .03, .02, 2, BMAT.wood2, i * .5, .205, 0);
      break;
    case 'sfloor': bx(g, 2, .3, 2, m('stone'), 0, .15, 0); if (!ghost) bx(g, 2.02, .04, .04, BMAT.stone2, 0, .3, 0); break;
    case 'wall':
      bx(g, 2, 2, .18, m('wood2'), 0, 1, 0);
      if (!ghost) { for (const s of [-1, 1]) bx(g, .22, 2.04, .24, BMAT.post, s * .95, 1.02, 0); for (let i = 0; i < 3; i++) bx(g, 2, .04, .22, BMAT.post, 0, .45 + i * .6, 0); }
      break;
    case 'swall': bx(g, 2, 2, .35, m('stone'), 0, 1, 0); if (!ghost) for (let i = 0; i < 4; i++) bx(g, 2.02, .03, .37, BMAT.stone2, 0, .5 * i + .25, 0); break;
    case 'window':
      bx(g, 2, .8, .18, m('wood2'), 0, .4, 0); bx(g, 2, .5, .18, m('wood2'), 0, 1.75, 0);
      for (const s of [-1, 1]) bx(g, .5, .7, .18, m('wood2'), s * .75, 1.15, 0);
      if (!ghost) { for (const s of [-1, 1]) bx(g, .22, 2.04, .24, BMAT.post, s * .95, 1.02, 0); bx(g, 1.02, .06, .22, BMAT.post, 0, .8, 0); bx(g, 1.02, .06, .22, BMAT.post, 0, 1.5, 0); }
      break;
    case 'door': {
      for (const s of [-1, 1]) bx(g, .25, 2.05, .26, m('post'), s * .875, 1.02, 0);
      bx(g, 2, .25, .26, m('post'), 0, 1.92, 0);
      const hinge = new THREE.Group(); hinge.position.set(-.75, 0, 0); g.add(hinge);
      bx(hinge, 1.5, 1.78, .1, m('wood'), .75, .9, 0);
      if (!ghost) { bx(hinge, 1.5, .08, .14, BMAT.iron, .75, .4, 0); bx(hinge, 1.5, .08, .14, BMAT.iron, .75, 1.4, 0); bx(hinge, .08, .14, .2, BMAT.iron, 1.3, .95, .05); }
      g.userData.hinge = hinge;
      break;
    }
    case 'pillar': bx(g, .26, 2, .26, m('post'), 0, 1, 0); break;
    case 'spillar': bx(g, .42, 2, .42, m('stone'), 0, 1, 0); break;
    case 'beam': bx(g, 2, .24, .24, m('post'), 0, .12, 0); break;
    case 'roof': {
      const r = bx(g, 2.1, .14, 2.9, m('straw'), 0, 1, 0, Math.PI / 4);
      if (!ghost) for (let i = 0; i < 4; i++) bx(g, 2.12, .04, .2, BMAT.post, 0, .2 + i * .5 + .07, .8 - i * .5, Math.PI / 4);
      break;
    }
    case 'stairs':
      for (let i = 0; i < 8; i++) bx(g, 1.8, .14, .28, m('wood'), 0, .125 + i * .25, .875 - i * .25);
      if (!ghost) for (const s of [-1, 1]) bx(g, .12, .2, 2.85, BMAT.post, s * .95, 1, 0, Math.PI / 4);
      break;
    case 'fire': {
      if (ghost) { bx(g, 1.4, .3, 1.4, ghost, 0, .15, 0); break; }
      for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; const s = new THREE.Mesh(new THREE.DodecahedronGeometry(.2), BMAT.stone); s.position.set(Math.cos(a) * .6, .1, Math.sin(a) * .6); s.castShadow = true; g.add(s); }
      for (let i = 0; i < 3; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 1, 6), BMAT.post); l.rotation.z = Math.PI / 2 - .35; l.rotation.y = i * 2.1; l.position.y = .25; g.add(l); }
      const f1 = new THREE.Mesh(new THREE.ConeGeometry(.34, 1, 7), GLOW(0xff6a14, 5)); f1.position.y = .6;
      const f2 = new THREE.Mesh(new THREE.ConeGeometry(.18, .6, 6), GLOW(0xffd060, 7)); f2.position.y = .5;
      g.add(f1, f2); g.userData.flames = [f1, f2];
      break;
    }
    case 'torch': {
      if (ghost) { bx(g, .2, 1.6, .2, ghost, 0, .8, 0); break; }
      const p = new THREE.Mesh(new THREE.CylinderGeometry(.05, .07, 1.5, 6), BMAT.post); p.position.y = .75; g.add(p);
      bx(g, .18, .2, .18, BMAT.iron, 0, 1.5, 0);
      const f = new THREE.Mesh(new THREE.ConeGeometry(.12, .4, 6), GLOW(0xff8a2a, 6)); f.position.y = 1.75; g.add(f); g.userData.flames = [f];
      break;
    }
    case 'bench':
      bx(g, 1.8, .14, .8, m('wood'), 0, .85, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(g, .12, .8, .12, m('post'), sx * .8, .4, sz * .32);
      if (!ghost) { bx(g, .5, .08, .3, BMAT.iron, -.4, .96, 0); bx(g, .1, .25, .1, BMAT.post, .5, 1.03, .1); bx(g, 1.6, .06, .5, BMAT.wood2, 0, .3, 0); }
      break;
    case 'bed':
      bx(g, 1.2, .35, 2.2, m('wood2'), 0, .18, 0);
      if (!ghost) { bx(g, 1.1, .15, 2, BMAT.cloth, 0, .42, .05); bx(g, .8, .14, .4, BMAT.straw, 0, .5, -.75); bx(g, 1.25, .8, .12, BMAT.post, 0, .4, -1.1); }
      break;
    case 'rug': {
      bx(g, 1.8, .03, 1.3, ghost || PM(0x8a2a22, { roughness: 1 }), 0, .02, 0);
      if (!ghost) { bx(g, 1.5, .032, 1, PM(0xd8a640, { roughness: 1 }), 0, .022, 0); bx(g, 1.2, .034, .7, PM(0x2a3a6a, { roughness: 1 }), 0, .024, 0); }
      break;
    }
    case 'banner': {
      bx(g, .08, 2.4, .08, m('post'), 0, 1.2, 0); bx(g, .9, .06, .06, m('post'), 0, 2.35, .05);
      bx(g, .8, 1.3, .03, ghost || PM(0x8a2a22, { roughness: 1 }), 0, 1.65, .08);
      if (!ghost) bx(g, .3, .3, .035, PM(0xd8a640), 0, 1.75, .1);
      break;
    }
    case 'barrel': { const c = new THREE.Mesh(new THREE.CylinderGeometry(.38, .38, .9, 12), ghost || BMAT.wood2); c.position.y = .45; c.castShadow = true; g.add(c); if (!ghost) for (const y of [.15, .75]) { const r = new THREE.Mesh(new THREE.TorusGeometry(.39, .025, 6, 16).rotateX(Math.PI / 2), BMAT.iron); r.position.y = y; g.add(r); } break; }
    case 'shelf': bx(g, 1.6, .06, .4, m('wood'), 0, .6, 0); bx(g, 1.6, .06, .4, m('wood'), 0, 1.2, 0); for (const sx of [-.77, .77]) bx(g, .06, 1.3, .4, m('post'), sx, .65, 0); if (!ghost) { bx(g, .25, .3, .2, PM(0x7a4a2a), -.4, .78, 0); bx(g, .2, .2, .2, PM(0x5a6a8a), .3, 1.33, 0); } break;
    case 'lantern': {
      bx(g, .08, 1.6, .08, m('post'), 0, .8, 0);
      if (!ghost) { bx(g, .24, .32, .24, BMAT.iron, 0, 1.78, 0); const f = new THREE.Mesh(new THREE.BoxGeometry(.16, .22, .16), GLOW(0xffc060, 5)); f.position.y = 1.78; g.add(f); g.userData.flames = [f]; }
      break;
    }
    case 'brazier': {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(.45, .25, .45, 10), ghost || BMAT.iron); b.position.y = .9; g.add(b); bx(g, .1, .7, .1, m('iron'), 0, .35, 0);
      if (!ghost) { const f1 = new THREE.Mesh(new THREE.ConeGeometry(.3, .7, 7), GLOW(0xff6a14, 5)); f1.position.y = 1.4; g.add(f1); g.userData.flames = [f1]; }
      break;
    }
    case 'trophy': {
      bx(g, .7, .7, .06, m('wood2'), 0, 1.6, 0);
      if (!ghost) { const h = new THREE.Mesh(new THREE.SphereGeometry(.24, 12, 10), PM(0x5a4030)); h.scale.set(1, .9, 1.2); h.position.set(0, 1.6, .2); g.add(h); for (const sx of [-1, 1]) { const t = new THREE.Mesh(new THREE.ConeGeometry(.04, .25, 6), PM(0xf0ead8)); t.position.set(sx * .12, 1.5, .4); t.rotation.x = -1.1; g.add(t); } bx(g, .1, .5, .06, BMAT.post, 0, .9, 0); }
      break;
    }
    case 'portal': {
      for (const sx of [-1.1, 1.1]) bx(g, .45, 3, .45, m('stone'), sx, 1.5, 0);
      bx(g, 2.8, .45, .55, m('stone'), 0, 3.1, 0); bx(g, 2.2, .2, 1.4, m('stone2'), 0, .1, 0);
      if (!ghost) {
        const disc = new THREE.Mesh(new THREE.CircleGeometry(.95, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x8a6aff).multiplyScalar(2.2), transparent: true, opacity: .75, side: THREE.DoubleSide, depthWrite: false }));
        disc.position.y = 1.55; disc.scale.y = 1.35; g.add(disc); g.userData.swirl = disc;
        for (const sx of [-1.1, 1.1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(.2, .2, .05), GLOW(0xb08aff, 4)); r.position.set(sx, 2.2, .24); g.add(r); }
      }
      break;
    }
    case 'garden': {
      bx(g, 2, .12, 2, ghost || BMAT.coal, 0, .06, 0);
      if (!ghost) { for (const [x, z, w, d] of [[0, -.95, 2, .1], [0, .95, 2, .1], [-.95, 0, .1, 2], [.95, 0, .1, 2]]) bx(g, w, .22, d, BMAT.post, x, .11, z); bx(g, 1.8, .03, 1.8, new THREE.MeshStandardMaterial({ color: 0x4a3222, roughness: 1 }), 0, .13, 0); }
      g.userData.crops = new THREE.Group(); g.add(g.userData.crops);
      break;
    }
    case 'tent': {
      const cloth = ghost || BMAT.cloth;
      for (const s of [-1, 1]) { const pnl = new THREE.Mesh(new THREE.BoxGeometry(2.2, .06, 1.55), cloth); pnl.position.set(0, .78, s * .55); pnl.rotation.x = s * .95; pnl.castShadow = pnl.receiveShadow = true; g.add(pnl); }
      for (const x of [-1.05, 1.05]) bx(g, .08, 1.6, .08, m('post'), x, .8, 0);
      bx(g, 2.3, .08, .08, m('post'), 0, 1.58, 0);
      if (!ghost) { bx(g, .8, .12, 1.7, BMAT.straw, .35, .06, 0); bx(g, .5, .14, .35, BMAT.cloth, .35, .14, -.6); }
      break;
    }
    case 'halfwall':
      bx(g, 2, 1, .18, m('wood2'), 0, .5, 0);
      if (!ghost) { for (const s of [-1, 1]) bx(g, .22, 1.04, .24, BMAT.post, s * .95, .52, 0); bx(g, 2, .06, .26, BMAT.post, 0, 1.02, 0); }
      break;
    case 'spikes':
      bx(g, 2, .12, .3, m('post'), 0, .25, 0);
      for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(.07, 1.1, 6), ghost || BMAT.wood); c.position.set(-.85 + i * .34, .55, (i % 2 ? .12 : -.12)); c.rotation.x = i % 2 ? .45 : -.45; c.castShadow = true; g.add(c); }
      break;
    case 'bell': {
      for (const s of [-1, 1]) bx(g, .16, 2.2, .16, m('post'), s * .55, 1.1, 0);
      bx(g, 1.4, .16, .2, m('post'), 0, 2.2, 0);
      const b = new THREE.Mesh(new THREE.CylinderGeometry(.12, .3, .45, 14, 1, true), ghost || BMAT.iron); b.position.set(0, 1.85, 0); b.material.side = THREE.DoubleSide; b.castShadow = true; g.add(b); g.userData.bell = b;
      break;
    }
    case 'ballista': {
      bx(g, .9, .5, .9, m('stone'), 0, .25, 0);
      const head = new THREE.Group(); head.position.y = .85; g.add(head); g.userData.head = head;
      bx(head, .2, .7, .2, m('post'), 0, -.1, 0); bx(head, .26, .18, 1.6, m('wood2'), 0, .3, .1);
      const bow = new THREE.Mesh(new THREE.TorusGeometry(.75, .05, 6, 16, Math.PI), ghost || BMAT.post); bow.position.set(0, .3, .75); bow.rotation.set(Math.PI / 2, 0, 0); head.add(bow);
      bx(head, .06, .06, 1.3, ghost || BMAT.iron, 0, .42, .2);
      break;
    }
    case 'fence':
      for (const x of [-.95, 0, .95]) bx(g, .14, 1.2, .14, m('post'), x, .6, 0);
      for (const y of [.45, .95]) bx(g, 2, .1, .08, m('wood'), 0, y, 0);
      break;
    case 'table':
      bx(g, 1.6, .1, .9, m('wood'), 0, .85, 0);
      for (const sx of [-.7, .7]) for (const sz of [-.35, .35]) bx(g, .1, .8, .1, m('post'), sx, .4, sz);
      break;
    case 'stool':
      bx(g, .5, .08, .5, m('wood'), 0, .5, 0);
      for (const sx of [-.2, .2]) for (const sz of [-.2, .2]) bx(g, .07, .48, .07, m('post'), sx, .24, sz);
      break;
    case 'chest': {
      if (ghost) { bx(g, 1.1, .8, .7, ghost, 0, .4, 0); break; }
      const c = makeChest(false); g.add(c); g.userData.chest = c;
      break;
    }
    default: // a whole blueprint: every prefab, so a new one always gets its ghost
      if (PREFABS[id]) for (const p of prefabParts(id, 0, 0, 0, 0)) { const m = makePieceMesh(p.id, ghost); m.position.set(p.x, p.y, p.z); m.rotation.y = p.rot; g.add(m); }
      break;
    case 'forge': {
      bx(g, 1.5, .9, 1.2, m('stone'), 0, .45, 0);
      if (ghost) break;
      bx(g, 1.1, .1, .8, BMAT.coal, 0, .95, 0);
      const c = new THREE.Mesh(new THREE.BoxGeometry(.9, .06, .6), GLOW(0xff5a10, 4)); c.position.y = .98; g.add(c);
      bx(g, .5, 1.4, .5, BMAT.stone2, -.5, 1.6, -.35);
      bx(g, .7, .25, .35, BMAT.iron, .9, .7, 0); bx(g, .25, .6, .25, BMAT.iron, .9, .3, 0);
      g.userData.flames = [c];
      break;
    }
  }
  if (ghost) g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return g;
}

const SNAP = { tent: 'cell', halfwall: 'edge', spikes: 'edge', bell: 'cell', ballista: 'cell', rug: 'cell', banner: 'free', barrel: 'free', shelf: 'free', lantern: 'free', brazier: 'free', trophy: 'free', portal: 'cell', garden: 'cell', fence: 'edge', table: 'cell', stool: 'free', chest: 'free', floor: 'cell', sfloor: 'cell', roof: 'cell', stairs: 'cell', bench: 'cell', bed: 'cell', forge: 'cell', wall: 'edge', swall: 'edge', window: 'edge', door: 'edge', beam: 'edge', pillar: 'vertex', spillar: 'vertex', fire: 'free', torch: 'free' };
const TOP = { tent: 1.6, halfwall: 1.04, spikes: .9, bell: 2.3, ballista: 1.3, rug: .04, banner: 2.4, barrel: .9, shelf: 1.25, lantern: 1.9, brazier: 1.1, trophy: 2, portal: 3.3, garden: .15, fence: 1.2, table: .9, stool: .54, chest: .8, floor: .2, sfloor: .3, wall: 2, swall: 2, window: 2, door: 2.05, pillar: 2, spillar: 2, beam: .24, roof: 2, stairs: 2, fire: .3, torch: 1.8, bench: .92, bed: .5, forge: .95 };

export function createBuilder(ctx) {
  const { scene, world } = ctx;
  const group = new THREE.Group(); scene.add(group);
  const pieces = [];
  const ray = new THREE.Raycaster();
  const ghostOk = new THREE.MeshBasicMaterial({ color: 0x6dff8a, transparent: true, opacity: .4, depthWrite: false });
  const ghostBad = new THREE.MeshBasicMaterial({ color: 0xff5050, transparent: true, opacity: .4, depthWrite: false });
  const ghosts = {};
  const getGhost = (id, ok) => { const k = id + ok; if (!ghosts[k]) { ghosts[k] = makePieceMesh(id, ok ? ghostOk : ghostBad); ghosts[k].visible = false; scene.add(ghosts[k]); } return ghosts[k]; };
  let lastGhost = null;
  let showIntegrity = false;
  let stabilityDirty = true;

  function colliders(p) {
    const c = Math.cos(p.rot), s = Math.sin(p.rot), sol = [], walk = [];
    const add = (arr, o) => arr.push(Object.assign({ cx: p.x + o.lx * c + o.lz * s, cz: p.z - o.lx * s + o.lz * c, rot: p.rot }, o));
    const y = p.y;
    switch (p.id) {
      case 'floor': case 'sfloor': add(walk, { lx: 0, lz: 0, hx: 1.02, hz: 1.02, y: y + TOP[p.id] }); break;
      case 'wall': case 'window': add(sol, { lx: 0, lz: 0, hx: 1.02, hz: .12, y0: y, y1: y + 2 }); break;
      case 'swall': add(sol, { lx: 0, lz: 0, hx: 1.02, hz: .19, y0: y, y1: y + 2 }); break;
      case 'door': for (const sx of [-1, 1]) add(sol, { lx: sx * .875, lz: 0, hx: .13, hz: .14, y0: y, y1: y + 2.05 }); if (!p.open) add(sol, { lx: 0, lz: 0, hx: .75, hz: .08, y0: y, y1: y + 1.8, door: true }); break;
      case 'pillar': add(sol, { lx: 0, lz: 0, hx: .14, hz: .14, y0: y, y1: y + 2 }); break;
      case 'spillar': add(sol, { lx: 0, lz: 0, hx: .22, hz: .22, y0: y, y1: y + 2 }); break;
      case 'beam': add(sol, { lx: 0, lz: 0, hx: 1.02, hz: .13, y0: y, y1: y + .24 }); break;
      case 'roof': add(walk, { lx: 0, lz: 0, hx: 1.05, hz: 1.05, ramp: true, ya: y + .1, yb: y + 2.1 }); break;
      case 'stairs': add(walk, { lx: 0, lz: 0, hx: .95, hz: 1.02, ramp: true, ya: y + .02, yb: y + 2.02 }); break;
      case 'bench': add(sol, { lx: 0, lz: 0, hx: .92, hz: .42, y0: y, y1: y + .92 }); break;
      case 'bed': add(sol, { lx: 0, lz: 0, hx: .62, hz: 1.12, y0: y, y1: y + .5 }); break;
      case 'forge': add(sol, { lx: 0, lz: 0, hx: .78, hz: .62, y0: y, y1: y + .95 }); break;
      case 'halfwall': add(sol, { lx: 0, lz: 0, hx: 1.02, hz: .12, y0: y, y1: y + 1.04 }); break;
      case 'spikes': add(sol, { lx: 0, lz: 0, hx: 1.02, hz: .3, y0: y, y1: y + .9 }); break;
      case 'bell': for (const sx of [-.55, .55]) add(sol, { lx: sx, lz: 0, hx: .1, hz: .1, y0: y, y1: y + 2.2 }); break;
      case 'ballista': add(sol, { lx: 0, lz: 0, hx: .48, hz: .48, y0: y, y1: y + 1.1 }); break;
      case 'fence': add(sol, { lx: 0, lz: 0, hx: 1.02, hz: .1, y0: y, y1: y + 1.2 }); break;
      case 'table': add(sol, { lx: 0, lz: 0, hx: .82, hz: .47, y0: y, y1: y + .9 }); break;
      case 'stool': add(sol, { lx: 0, lz: 0, hx: .27, hz: .27, y0: y, y1: y + .54, low: true }); break;
      case 'barrel': add(sol, { lx: 0, lz: 0, hx: .38, hz: .38, y0: y, y1: y + .9 }); break;
      case 'shelf': add(sol, { lx: 0, lz: 0, hx: .8, hz: .2, y0: y, y1: y + 1.25 }); break;
      case 'brazier': add(sol, { lx: 0, lz: 0, hx: .4, hz: .4, y0: y, y1: y + 1.1, low: true }); break;
      case 'portal': for (const sx of [-1.1, 1.1]) add(sol, { lx: sx, lz: 0, hx: .24, hz: .24, y0: y, y1: y + 3 }); break;
      case 'chest': add(sol, { lx: 0, lz: 0, hx: .58, hz: .38, y0: y, y1: y + .8 }); break;
      case 'fire': add(sol, { lx: 0, lz: 0, hx: .55, hz: .55, y0: y, y1: y + .3, low: true }); break;
    }
    p.solids = sol; p.walks = walk;
  }
  const local = (o, x, z) => { const dx = x - o.cx, dz = z - o.cz, c = Math.cos(o.rot), s = Math.sin(o.rot); return [dx * c - dz * s, dx * s + dz * c]; };

  // highest walkable surface at (x,z) not more than `step` above py
  function supportY(x, z, py, step = .6) {
    let best = -1e9;
    for (const p of pieces) {
      if (Math.abs(p.x - x) > 3 || Math.abs(p.z - z) > 3) continue;
      for (const w of p.walks) {
        const [lx, lz] = local(w, x, z);
        if (Math.abs(lx) > w.hx || Math.abs(lz) > w.hz) continue;
        const y = w.ramp ? w.ya + (w.yb - w.ya) * (w.hz - lz) / (2 * w.hz) : w.y;
        if (y <= py + step && y > best) best = y;
      }
      for (const o of p.solids) {
        if (o.low) continue;
        const [lx, lz] = local(o, x, z);
        if (Math.abs(lx) > o.hx || Math.abs(lz) > o.hz) continue;
        if (o.y1 <= py + step && o.y1 > best) best = o.y1;
      }
    }
    return best;
  }
  function collide(pos, rad, h = 1.8) {
    for (const p of pieces) {
      if (Math.abs(p.x - pos.x) > 3.5 || Math.abs(p.z - pos.z) > 3.5) continue;
      for (const o of p.solids) {
        if (pos.y >= o.y1 - .05 || pos.y + h <= o.y0) continue;
        const [lx, lz] = local(o, pos.x, pos.z);
        const hx = o.hx + rad, hz = o.hz + rad;
        if (Math.abs(lx) >= hx || Math.abs(lz) >= hz) continue;
        let nx = lx, nz = lz;
        if (hx - Math.abs(lx) < hz - Math.abs(lz)) nx = Math.sign(lx || 1) * hx; else nz = Math.sign(lz || 1) * hz;
        const c = Math.cos(o.rot), s = Math.sin(o.rot);
        pos.x = o.cx + nx * c + nz * s; pos.z = o.cz - nx * s + nz * c;
      }
    }
  }
  // is there a roof/floor above this point? (shelter)
  function sheltered(x, y, z) {
    for (const p of pieces) {
      if (p.id === 'tent' && Math.hypot(p.x - x, p.z - z) < 1.6 && Math.abs(p.y - y) < 1.6) return true;
      if (Math.abs(p.x - x) > 2.2 || Math.abs(p.z - z) > 2.2) continue;
      if (!['roof', 'floor', 'sfloor'].includes(p.id) || p.y < y + 1) continue;
      const w = p.walks[0]; const [lx, lz] = local(w, x, z);
      if (Math.abs(lx) <= w.hx && Math.abs(lz) <= w.hz) return true;
    }
    return false;
  }

  // ---------- structural integrity ----------
  function computeBox(p) { p.box = new THREE.Box3().setFromObject(p.g); }
  function grounded(p) {
    const b = p.box; let gmax = -1e9;
    for (const [x, z] of [[b.min.x, b.min.z], [b.max.x, b.min.z], [b.min.x, b.max.z], [b.max.x, b.max.z], [(b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2]]) gmax = Math.max(gmax, world.groundY(x, z));
    return b.min.y <= gmax + .35;
  }
  function touching(a, b) { const e = .06; return a.box.min.x <= b.box.max.x + e && a.box.max.x >= b.box.min.x - e && a.box.min.y <= b.box.max.y + e && a.box.max.y >= b.box.min.y - e && a.box.min.z <= b.box.max.z + e && a.box.max.z >= b.box.min.z - e; }
  function loss(p, q) { // support lost when p is held by q
    const st = STABILITY[PIECES.find(d => d.id === p.id).mat];
    return q.box.max.y <= p.box.min.y + .15 ? st.v : st.h;
  }
  function solveStability(list) {
    for (const p of list) { p.ground = grounded(p); p.support = p.ground ? 1 : 0; p.nb = []; }
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      if (Math.abs(a.x - b.x) > 4.5 || Math.abs(a.z - b.z) > 4.5 || Math.abs(a.y - b.y) > 4.5) continue;
      if (touching(a, b)) { a.nb.push(b); b.nb.push(a); }
    }
    for (let it = 0; it < 40; it++) {
      let changed = false;
      for (const p of list) {
        if (p.ground) continue;
        let s = 0;
        for (const q of p.nb) { if (PIECES.find(d => d.id === q.id).mat === 'prop') continue; s = Math.max(s, q.support - loss(p, q)); }
        if (Math.abs(s - p.support) > 1e-4) { p.support = s; changed = true; }
      }
      if (!changed) break;
    }
    if (list === pieces) stabilityDirty = false;
  }
  const level = s => s >= .99 ? 0 : s > .6 ? 1 : s > .35 ? 2 : s > .15 ? 3 : 4;
  const wornCache = new Map();
  const worn = mat => { if (!wornCache.has(mat.uuid)) { const m = mat.clone(); m.color.multiplyScalar(.62).lerp(new THREE.Color(0x4a4a40), .25); m.roughness = 1; wornCache.set(mat.uuid, m); } return wornCache.get(mat.uuid); };
  function applyTint() {
    for (const p of pieces) p.g.traverse(o => {
      if (!o.isMesh || !o.userData.base) return;
      const base = p.hp < p.maxHp * .6 ? worn(o.userData.base) : o.userData.base;
      o.material = showIntegrity && PIECES.find(d => d.id === p.id).mat !== 'prop' ? tinted(base, level(p.support)) : base;
    });
  }
  function setIntegrityView(on) { showIntegrity = on; applyTint(); }

  // ---------- add / remove ----------
  function add(id, x, y, z, rot, extra = {}) {
    const g = makePieceMesh(id);
    g.position.set(x, y, z); g.rotation.y = rot;
    g.traverse(o => { if (o.isMesh) o.userData.base = o.material; });
    group.add(g); g.updateMatrixWorld(true);
    const p = { id, g, x, y, z, rot, open: false, ...extra };
    p.uid ||= Math.random().toString(36).slice(2, 10); // stable id for co-op sync
    p.top = y + TOP[id];
    p.maxHp = PIECE_HP[PIECES.find(d => d.id === id)?.mat] || 60; if (p.hp == null) p.hp = p.maxHp;
    g.userData.piece = p;
    colliders(p); computeBox(p);
    if (p.open) setDoor(p, true);
    pieces.push(p);
    stabilityDirty = true;
    if (['floor', 'sfloor', 'bench', 'bed', 'forge', 'fire', 'stairs'].includes(id)) world.clearGrass(x, z, id === 'fire' ? 1.2 : 1.3);
    return p;
  }
  function remove(p) {
    const i = pieces.indexOf(p); if (i < 0) return;
    pieces.splice(i, 1); group.remove(p.g); stabilityDirty = true;
  }
  function setDoor(p, open) {
    p.open = open; p.g.userData.hinge.rotation.y = open ? -Math.PI / 2 : 0; colliders(p);
  }
  // remove pieces that lost support; returns list of collapsed
  function collapse() {
    solveStability(pieces);
    const dead = pieces.filter(p => !p.ground && p.support < .05 && PIECES.find(d => d.id === p.id).mat !== 'prop');
    dead.forEach(remove);
    // props standing on nothing
    if (dead.length) { solveStability(pieces); return dead.concat(collapse()); }
    applyTint();
    return dead;
  }

  // ---------- aiming & placement ----------
  const tv = new THREE.Vector3();
  function aim(camera, player, maxDist = 9) {
    ray.setFromCamera({ x: 0, y: 0 }, camera); ray.far = 26;
    const hits = ray.intersectObjects(group.children, true);
    let best = null;
    for (const h of hits) { if (h.point.distanceTo(player.pos) < maxDist) { best = h; break; } }
    // terrain march
    const o = ray.ray.origin, d = ray.ray.direction;
    let tHit = null;
    for (let t = 1; t < 26; t += .25) {
      tv.copy(o).addScaledVector(d, t);
      if (tv.y < world.groundY(tv.x, tv.z)) { tHit = t; break; }
    }
    if (tHit !== null && (!best || tHit < best.distance)) {
      const pt = o.clone().addScaledVector(d, tHit);
      if (pt.distanceTo(player.pos) < maxDist) return { point: pt, piece: null, normal: new THREE.Vector3(0, 1, 0) };
    }
    if (best) {
      let obj = best.object; while (obj && !obj.userData.piece) obj = obj.parent;
      const n = best.face ? best.face.normal.clone().transformDirection(best.object.matrixWorld) : new THREE.Vector3(0, 1, 0);
      return { point: best.point, piece: obj?.userData.piece || null, normal: n };
    }
    return null;
  }
  const gc = v => (Math.floor(v / 2) + .5) * 2, gl = v => Math.round(v / 2) * 2;
  function plan(id, rotIdx, camera, player) {
    const a = aim(camera, player); if (!a) return null;
    const rot = rotIdx * Math.PI / 2, mode = PREFABS[id] ? 'prefab' : SNAP[id];
    let px = a.point.x, pz = a.point.z;
    if (id === 'trophy' && a.piece && Math.abs(a.normal.y) < .5) { // hangs flat on the wall face, looking away from it
      const q = Math.round(Math.atan2(a.normal.x, a.normal.z) / (Math.PI / 2)) & 3, sd = [[0, 1], [1, 0], [0, -1], [-1, 0]][q];
      return { id, x: sd[0] ? px + sd[0] * .04 : Math.round(px * 4) / 4, y: a.piece.y, z: sd[1] ? pz + sd[1] * .04 : Math.round(pz * 4) / 4, rot: q * Math.PI / 2 };
    }
    if (a.piece && a.normal.y < .5) { px += a.normal.x * .5; pz += a.normal.z * .5; }
    let x, z;
    if (mode === 'edge') { // auto-orient: pick the grid line closest to the aim point
      const dxl = Math.abs(px - gl(px)), dzl = Math.abs(pz - gl(pz));
      const along = dzl < dxl ? 0 : 1; rotIdx = along + (rotIdx >= 2 ? 2 : 0);
    }
    const rot2 = rotIdx * Math.PI / 2;
    if (mode === 'cell') { x = gc(px); z = gc(pz); }
    else if (mode === 'edge') { if (rotIdx % 2 === 0) { x = gc(px); z = gl(pz); } else { x = gl(px); z = gc(pz); } }
    else if (mode === 'vertex') { x = gl(px); z = gl(pz); }
    else if (mode === 'prefab') { const pf = PREFABS[id], ww = rotIdx % 2 ? pf.l : pf.w, ll = rotIdx % 2 ? pf.w : pf.l; x = ww % 2 ? gc(px) : gl(px); z = ll % 2 ? gc(pz) : gl(pz); }
    else { x = Math.round(px * 4) / 4; z = Math.round(pz * 4) / 4; }
    let y;
    if (a.piece && a.normal.y >= .5) y = a.point.y;
    else if (a.piece) y = a.piece.y;
    else {
      if (mode === 'cell' && !['bench', 'bed', 'forge', 'table'].includes(id)) y = Math.max(...[[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]].map(([u, v]) => world.groundY(x + u, z + v))) - .05;
      else y = world.groundY(x, z) - (mode === 'edge' || mode === 'vertex' ? .1 : 0);
    }
    // Edge pieces belong on the floor surface. Prefer that surface over the
    // top of a wall below it (wall top=2, floor top=2.2), or upper-storey
    // walls snap down and get rejected as duplicates of the lower storey.
    let bestD = .55, by = null;
    if (mode === 'edge') for (const p of pieces) {
      if (!['floor', 'sfloor'].includes(p.id) || Math.abs(p.x - x) > 2.1 || Math.abs(p.z - z) > 2.1) continue;
      const dx = x - p.x, dz = z - p.z, c = Math.cos(p.rot), s = Math.sin(p.rot);
      const lx = dx * c - dz * s, lz = dx * s + dz * c;
      if (Math.abs(lx) > 1.08 || Math.abs(lz) > 1.08) continue;
      const lv = p.y + TOP[p.id], d = Math.abs(lv - y);
      if (d < bestD) { bestD = d; by = lv; }
    }
    if (by === null) for (const p of pieces) {
      if (Math.abs(p.x - x) > 4.2 || Math.abs(p.z - z) > 4.2) continue;
      for (const lv of [p.y, p.top]) { const d = Math.abs(lv - y); if (d < bestD) { bestD = d; by = lv; } }
    }
    if (by !== null) y = by;
    if (mode === 'free' && !a.piece) y = world.groundY(x, z);
    if (mode === 'prefab') { const fp = footprint(id, rotIdx); y = Math.max(...fp.map(([u, v]) => world.groundY(x + u, z + v))) - .05; }
    return { id, x, y, z, rot: mode === 'edge' ? rot2 : rot };
  }
  function validate(pl, canPay, hasBench) {
    if (!pl) return { ok: false, why: 'Наведи на землю або будову' };
    const def = PIECES.find(d => d.id === pl.id);
    if (!canPay(def.cost)) return { ok: false, why: 'Бракує ресурсів' };
    if (!def.noBench && !hasBench(pl.x, pl.z)) return { ok: false, why: 'Потрібен верстак поруч (40 м)' };
    if (def.prefab) {
      const ri = Math.round(pl.rot / (Math.PI / 2)) & 3, pf = PREFABS[pl.id], hw = (ri % 2 ? pf.l : pf.w) + .9, hl = (ri % 2 ? pf.w : pf.l) + .9;
      const hs = footprint(pl.id, ri).map(([u, v]) => world.groundY(pl.x + u, pl.z + v));
      const flexible = PREFABS[pl.id].parts.every(p => p.g);
      if (Math.max(...hs) - Math.min(...hs) > (flexible ? 7 : 2.4)) return { ok: false, why: 'Надто крутий схил: знайди рівніше місце' };
      if (Math.min(...hs) < .2) return { ok: false, why: 'Не можна будувати у воді' };
      if (pl.id === 'palisade') { if (pieces.some(p => Math.abs(Math.abs(p.x - pl.x) - (hw - .9)) < 1.2 && Math.abs(p.z - pl.z) < hl || Math.abs(Math.abs(p.z - pl.z) - (hl - .9)) < 1.2 && Math.abs(p.x - pl.x) < hw)) return { ok: false, why: 'Частокіл перетинає будову — відступи трохи' }; }
      else if (pieces.some(p => Math.abs(p.x - pl.x) < hw && Math.abs(p.z - pl.z) < hl && Math.abs(p.y - pl.y) < 3)) return { ok: false, why: 'Тут уже є будова' };
      return { ok: true };
    }
    if (pieces.some(p => p.id === pl.id && Math.abs(p.x - pl.x) < .05 && Math.abs(p.y - pl.y) < .05 && Math.abs(p.z - pl.z) < .05 && Math.abs(Math.cos(p.rot - pl.rot)) > .9)) return { ok: false, why: 'Тут вже є така деталь' };
    if (world.groundY(pl.x, pl.z) < -.6 && pl.y < .3) return { ok: false, why: 'Не можна будувати у воді' };
    // integrity test with a temporary piece
    const tmp = { id: pl.id, g: makePieceMesh(pl.id, ghostOk), x: pl.x, y: pl.y, z: pl.z, rot: pl.rot };
    tmp.g.position.set(pl.x, pl.y, pl.z); tmp.g.rotation.y = pl.rot; tmp.g.updateMatrixWorld(true);
    computeBox(tmp);
    if (stabilityDirty) solveStability(pieces);
    tmp.ground = grounded(tmp); tmp.support = tmp.ground ? 1 : 0; tmp.nb = [];
    for (const q of pieces) {
      if (Math.abs(q.x - tmp.x) > 4.5 || Math.abs(q.z - tmp.z) > 4.5 || Math.abs(q.y - tmp.y) > 4.5 || !touching(tmp, q)) continue;
      tmp.nb.push(q);
      if (PIECES.find(d => d.id === q.id).mat !== 'prop') tmp.support = Math.max(tmp.support, q.support - loss(tmp, q));
    }
    const sup = tmp.support;
    if (def.mat !== 'prop' && sup < .05) return { ok: false, why: 'Немає опори — конструкція впаде', sup };
    if (def.mat === 'prop' && !tmp.ground && !tmp.nb.length) return { ok: false, why: pl.id === 'trophy' ? 'Наведи на стіну' : 'Потрібна опора' };
    return { ok: true, sup };
  }
  function showGhost(pl, ok) {
    if (lastGhost) lastGhost.visible = false;
    if (!pl) { lastGhost = null; return; }
    const g = getGhost(pl.id, ok); g.position.set(pl.x, pl.y, pl.z); g.rotation.y = pl.rot; g.visible = true; lastGhost = g;
  }
  // every piece connected to p (touching boxes) — a whole building
  function structureOf(p) { solveStability(pieces); const seen = new Set([p]), q = [p]; while (q.length) for (const n of q.pop().nb) if (!seen.has(n)) { seen.add(n); q.push(n); } return [...seen]; }
  function footprint(id, ri) { const pf = PREFABS[id], hw = ri % 2 ? pf.l : pf.w, hl = ri % 2 ? pf.w : pf.l, out = []; for (let u = -hw; u <= hw + .01; u += Math.max(1, hw / 2)) for (let v = -hl; v <= hl + .01; v += Math.max(1, hl / 2)) out.push([u, v]); return out; }
  function pieceAt(camera, player) { const a = aim(camera, player, 9); return a?.piece || null; }

  function serialize() { return pieces.map(p => ({ id: p.id, x: +p.x.toFixed(3), y: +p.y.toFixed(3), z: +p.z.toFixed(3), r: Math.round(p.rot / (Math.PI / 2)) & 3, o: p.open ? 1 : 0, ...(p.items ? { c: p.items } : {}), ...(p.hp < p.maxHp ? { h: Math.round(p.hp) } : {}), ...(p.crop ? { cr: p.crop } : {}), ...(p.label ? { lb: p.label } : {}), u: p.uid })); }
  function load(list) { for (const b of list) add(b.id, b.x, b.y, b.z, b.r * Math.PI / 2, { open: !!b.o, ...(b.c ? { items: b.c } : {}), ...(b.h != null ? { hp: b.h } : {}), ...(b.cr ? { crop: b.cr } : {}), ...(b.lb ? { label: b.lb } : {}), ...(b.u ? { uid: b.u } : {}) }); solveStability(pieces); applyTint(); }

  return { group, pieces, structureOf, add, remove, collapse, plan, validate, showGhost, pieceAt, supportY, collide, sheltered, setDoor, setIntegrityView, solve: () => { stabilityDirty = true; solveStability(pieces); applyTint(); }, retint: () => applyTint(), serialize, load, get integrity() { return showIntegrity; } };
}
