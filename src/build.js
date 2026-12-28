// Building: piece meshes, grid snapping, structural integrity, colliders & walkable surfaces.
import * as THREE from 'three';
import { refine } from './timber.js';
import { VILLAGE } from './village.js';
import { PIECES, STABILITY, PIECE_HP } from './config.js';
import { makeChest } from './dungeon.js';
import { detail } from './detail.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ---------- ready-made blueprints (offsets in metres from the centre, r = quarter turns) ----------
function houseParts(W, L, o = {}) { // W×L cells of 2 m; door in the middle of the front (−z) wall; gable roof along z
  const F = o.stone ? 'sfloor' : 'floor', P = [];
  const xs = [...Array(W)].map((_, i) => (i - (W - 1) / 2) * 2), zs = [...Array(L)].map((_, j) => (j - (L - 1) / 2) * 2);
  const ft = o.stone ? .3 : .2, storeys = o.storeys || 1, mid = (W - 1) >> 1;
  for (const x of xs) for (const z of zs) P.push({ id: F, x, z, y: 0, r: 0 });
  let base = ft;
  for (let lv = 0; lv < storeys; lv++) {
    const top = lv === storeys - 1, WL = o.stone && !(o.woodTop && lv > 0) ? 'swall' : 'wall', WN = o.stone && !(o.woodTop && lv > 0) ? 'swindow' : 'window';
    xs.forEach((x, i) => {
      P.push({ id: (lv === 0 || o.balcony) && (i === mid || (o.gate && i === W - 1 - mid)) ? 'door' : (lv > 0 && i % 2 === 0) ? WN : WL, x, z: -L, y: base, r: 0 });
      P.push({ id: i % 2 === 1 || W === 1 ? WN : WL, x, z: L, y: base, r: 0 });
    });
    zs.forEach((z, j) => { for (const sx of [-1, 1]) P.push({ id: j % 2 === 1 ? WN : WL, x: sx * W, z, y: base, r: 1 }); });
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
  // close both ends under the roof: walls in the middle, triangles under the slopes
  const V = o.stone && !o.woodTop ? 'swall' : 'wall';
  for (const z of [-L, L]) {
    for (let k = 0; k < half; k++) for (const [x, rr] of [[xs[k], 0], [xs[W - 1 - k], 2]]) { for (let j = 0; j < k; j++) P.push({ id: V, x, z, y: base + j * 2, r: 0 }); P.push({ id: 'gable', x, z, y: base + k * 2, r: rr }); }
    if (W % 2) for (let j = 0; j < half; j++) P.push({ id: j === half - 1 ? 'window' : V, x: xs[half], z, y: base + j * 2, r: 0 });
  }
  return P;
}
const shift = (P, dx, dz, dy = 0) => P.map(p => ({ ...p, x: p.x + dx, z: p.z + dz, y: p.y + dy }));
const half = P => P.map(p => ({ ...p, x: -p.x, z: -p.z, r: (p.r + 2) & 3 })); // turn around
const gables = (P, y, zs) => { for (const z of zs) P.push({ id: 'gable', x: -1, z, y, r: 0 }, { id: 'gable', x: 1, z, y, r: 2 }); };
const at = (id, list, y = 0, o = {}) => list.map(([x, z, r = 0]) => ({ id, x, z, y, r, ...o }));
// 4×4 m tower, two storeys and a pointed roof. (ix, iz) points to the side with the door; the stairs start right behind the door
function turret(ix, iz, o = {}) {
  const P = [], S = o.wood ? 'wall' : 'swall', SW = o.wood ? 'window' : 'swindow', y2 = 2.3, w2 = o.wood ? 2.5 : 2.6;
  P.push(...at('sfloor', [[-1, -1], [1, -1], [-1, 1], [1, 1]]));
  for (const [y, lv] of [[.3, 0], [w2, 1]]) for (const s of [-1, 1]) for (const a of [-1, 1]) {
    P.push({ id: !lv && s === iz && a === ix ? 'door' : lv && a === ix ? SW : lv ? S : 'swall', x: a, z: 2 * s, y, r: 0 });
    P.push({ id: lv && a === iz ? SW : lv ? S : 'swall', x: 2 * s, z: a, y, r: 1 });
  }
  P.push({ id: 'stairs', x: ix, z: iz, y: .3, r: iz > 0 ? 0 : 2 });
  P.push(...at(o.wood ? 'floor' : 'sfloor', [[-ix, iz], [ix, -iz], [-ix, -iz]], y2));
  P.push({ id: 'spire', x: 0, z: 0, y: w2 + 2, r: 0 });
  return P;
}
// 6×6 m stone keep: storeys with stairs, a terrace with battlements and a belfry on top
function donjon(levels) {
  const P = [], c = [-2, 0, 2]; let y = 0;
  for (let lv = 0; lv <= levels; lv++) {
    const up = lv < levels, hole = lv ? [lv % 2 ? 2 : -2, 0] : null; // the opening above the previous stairs
    for (const x of c) for (const z of c) if (!hole || x !== hole[0] || z !== hole[1]) P.push({ id: 'sfloor', x, z, y, r: 0 });
    y += .3;
    for (const i of c) { P.push({ id: !up ? 'merlon' : !lv && !i ? 'door' : i ? 'swall' : 'swindow', x: i, z: -3, y, r: 0 }, { id: !up ? 'merlon' : i ? 'swall' : 'swindow', x: i, z: 3, y, r: 0 }); for (const s of [-3, 3]) P.push({ id: !up ? 'merlon' : i ? 'swall' : 'swindow', x: s, z: i, y, r: 1 }); }
    if (!up) break;
    P.push({ id: 'stairs', x: lv % 2 ? -2 : 2, z: 0, y, r: lv % 2 ? 0 : 2 });
    y += 2;
  }
  P.push(...at('spillar', [[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]], y), { id: 'spire', x: 0, z: 0, y: y + 2, r: 0 });
  return P;
}
function barnParts() { // open shed 4×6 on pillars + a fenced yard 10×12 with a gate
  const P = [];
  for (const x of [-2, 2]) for (const z of [-3, -1, 1, 3]) P.push({ id: 'pillar', x, z, y: 0, r: 0, post: 1 });
  for (const z of [-2, 0, 2]) { P.push({ id: 'roof', x: -1, z, y: 2, r: 3, g: 0 }); P.push({ id: 'roof', x: 1, z, y: 2, r: 1, g: 0 }); }
  gables(P, 2, [-3, 3]);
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
  for (const x of [-2, 2]) P.push({ id: 'gable', x, z: -1, y: 4.2, r: 3 }, { id: 'gable', x, z: 1, y: 4.2, r: 1 });
  P.push({ id: 'torch', x: 1.3, z: -1.3, y: 2.2, r: 0 });
  return P;
}
function workshopParts() {
  const P = [];
  for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) P.push({ id: 'pillar', x, z, y: 0, r: 0, post: 1 });
  for (const z of [-1, 1]) { P.push({ id: 'roof', x: -1, z, y: 2, r: 3 }); P.push({ id: 'roof', x: 1, z, y: 2, r: 1 }); }
  gables(P, 2, [-2, 2]);
  P.push({ id: 'bench', x: 0, z: 1.2, y: 0, r: 0, g: 1 }, { id: 'fire', x: 3.6, z: -1, y: 0, r: 0, g: 1 }, { id: 'chest', x: -1.3, z: -1.2, y: 0, r: 0, g: 1 }, { id: 'torch', x: 2.6, z: 2.6, y: 0, r: 0, g: 1 });
  return P;
}
function palisadeParts() {
  const P = [];
  for (const i of [-5, -3, -1, 1, 3, 5]) {
    P.push({ id: i === -1 ? 'gate' : 'stakewall', x: i, z: -6, y: 0, r: 0, g: 1 }); P.push({ id: 'stakewall', x: i, z: 6, y: 0, r: 0, g: 1 });
    P.push({ id: 'stakewall', x: -6, z: i, y: 0, r: 1, g: 1 }); P.push({ id: 'stakewall', x: 6, z: i, y: 0, r: 1, g: 1 });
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
function castleParts() { // 16×16 m: curtain wall with a double gate, four towers and a keep in the courtyard
  const P = [], w = [-3, -1, 1, 3];
  for (const i of w) {
    const gate = Math.abs(i) === 1;
    P.push({ id: gate ? 'door' : 'swall', x: i, z: -6, y: .3, r: 0 }, { id: 'swall', x: i, z: 6, y: .3, r: 0 });
    for (const s of [-6, 6]) P.push({ id: 'swall', x: s, z: i, y: .3, r: 1 }, { id: 'merlon', x: s, z: i, y: 2.3, r: 1 }, { id: 'merlon', x: i, z: s, y: 2.3, r: 0 });
  }
  // the wall stands on a stone path, so it stays level with the towers on any slope
  for (const i of w) P.push(...at('sfloor', [[i, -7], [i, -5], [i, -3], [i, 7]]));
  for (const i of w) P.push(...at('sfloor', [[-5, i], [5, i]]));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.push(...shift(turret(-sx, -sz), sx * 6, sz * 6));
  P.push(...shift(donjon(1), 0, 1));
  P.push(...at('torch', [[-2.6, -6.6], [2.6, -6.6], [-1.4, -2.5], [1.4, -2.5]], .3), ...at('banner', [[-3.6, -6.5, 2], [3.6, -6.5, 2]], .3));
  return P;
}
function jarlHall() { // mead hall 8×14 with a porch, dragon heads, long tables and hearths
  const P = shift(houseParts(4, 7, { gate: true }), 0, 1);
  P.push(...at('floor', [[-1, -7], [1, -7]]), ...at('pillar', [[-1.8, -7.8], [1.8, -7.8]], .2), { id: 'roof', x: -1, z: -7, y: 2.2, r: 3 }, { id: 'roof', x: 1, z: -7, y: 2.2, r: 1 });
  gables(P, 2.2, [-8]);
  P.push({ id: 'dragon', x: 0, z: -8, y: 4.1, r: 2 }, { id: 'dragon', x: 0, z: -6, y: 6.1, r: 2 }, { id: 'dragon', x: 0, z: 8, y: 6.1, r: 0 });
  P.push(...at('fire', [[0, -2], [0, 3]], .2), ...at('table', [[-2.8, -2, 1], [2.8, -2, 1], [-2.8, 3, 1], [2.8, 3, 1]], .2));
  P.push(...at('stool', [[-2, -2.5], [-2, -1.5], [2, -2.5], [2, -1.5], [-2, 2.5], [-2, 3.5], [2, 2.5], [2, 3.5]], .2));
  P.push(...at('chest', [[0, 7]], .2), ...at('barrel', [[-3.3, 7.2], [3.3, 7.2], [3.3, 6.2]], .2), ...at('banner', [[-1.6, 7.4, 2], [1.6, 7.4, 2]], .2), ...at('torch', [[-2.6, -6.5], [2.6, -6.5]], 0, { g: 1 }));
  return P;
}
function tavernParts() { // stone ground floor, wooden upper floor, balcony over the entrance
  const P = shift(houseParts(4, 4, { stone: true, woodTop: true, storeys: 2, balcony: true }), 0, 1);
  P.push(...at('sfloor', [[-1, -4], [1, -4]]), ...at('pillar', [[-1.8, -4.8], [1.8, -4.8]], .3), ...at('floor', [[-1, -4], [1, -4]], 2.3), ...at('fence', [[-1, -5], [1, -5], [-2, -4, 1], [2, -4, 1]], 2.5));
  P.push(...at('fire', [[-1, 3.6]], .3), ...at('table', [[-2, .4], [.4, 1.4]], .3), ...at('stool', [[-2, -.4], [-2, 1.2], [.4, .6], [.4, 2.2]], .3), ...at('barrel', [[-3.4, 4.4], [-3.4, 3.5], [-2.6, 4.4]], .3), ...at('shelf', [[1.4, 4.5, 2]], .3), ...at('chest', [[3.2, 4.3]], .3));
  P.push(...at('bed', [[-3, 3.4], [-1, 3.4], [1, 3.4]], 2.5), ...at('torch', [[-2.5, -3.6], [2.5, -3.6]], 0, { g: 1 }), ...at('torch', [[-3.4, 0]], 2.5));
  return P;
}
function churchParts() { // stave church: a ring of low roofs, a tall nave above it and a spire
  const P = [], c = [-3, -1, 1, 3];
  for (const x of c) for (const z of c) P.push({ id: 'floor', x, z, y: 0, r: 0 });
  for (const i of c) {
    P.push({ id: Math.abs(i) === 1 ? 'door' : 'wall', x: i, z: -4, y: .2, r: 0 }, { id: Math.abs(i) === 1 ? 'window' : 'wall', x: i, z: 4, y: .2, r: 0 });
    for (const s of [-1, 1]) P.push({ id: Math.abs(i) === 1 ? 'window' : 'wall', x: s * 4, z: i, y: .2, r: 1 }, { id: 'roof', x: s * 3, z: i, y: 2.2, r: s > 0 ? 1 : 3 });
  }
  for (const i of [-1, 1]) P.push({ id: 'roof', x: i, z: -3, y: 2.2, r: 2 }, { id: 'roof', x: i, z: 3, y: 2.2, r: 0 });
  for (const z of [-4, 4]) P.push({ id: 'gable', x: -3, z, y: 2.2, r: 0 }, { id: 'gable', x: 3, z, y: 2.2, r: 2 });
  for (const s of [-2, 2]) P.push({ id: 'gable', x: s, z: -3, y: 2.2, r: 3 }, { id: 'gable', x: s, z: 3, y: 2.2, r: 1 });
  for (const y of [.2, 2.2]) P.push(...at('pillar', [[-2, -2], [2, -2], [-2, 2], [2, 2]], y));
  for (const i of [-1, 1]) for (const s of [-2, 2]) P.push({ id: 'beam', x: i, z: s, y: 3.96, r: 0 }, { id: 'beam', x: s, z: i, y: 3.96, r: 1 }, { id: 'window', x: i, z: s, y: 4.2, r: 0 }, { id: 'window', x: s, z: i, y: 4.2, r: 1 });
  P.push({ id: 'spire', x: 0, z: 0, y: 6.2, r: 0 });
  P.push(...at('dragon', [[0, -2.1, 2], [0, 2.1, 0], [2.1, 0, 1], [-2.1, 0, 3]], 6.1));
  P.push(...at('stool', [[-2.7, -1], [2.7, -1], [-2.7, .4], [2.7, .4]], .2), ...at('table', [[0, 2.6]], .2), ...at('banner', [[-1.6, 3.5, 2], [1.6, 3.5, 2]], .2), ...at('torch', [[-3.3, 3.3], [3.3, 3.3]], .2), ...at('torch', [[-2.6, -4.7], [2.6, -4.7]], 0, { g: 1 }));
  return P;
}
function millParts() {
  return [...turret(1, -1, { wood: true }), { id: 'sails', x: 0, z: -2.35, y: 2.1, r: 2 }, ...at('barrel', [[-1.3, 1.3], [-1.3, .4]], .3), ...at('chest', [[-1.2, 1.4]], 2.5)];
}
function smithyParts() { // stone smithy, open to the front
  const P = houseParts(3, 2, { stone: true }).filter(p => !(p.z === -2 && p.y === .3));
  P.push(...at('spillar', [[-3, -2], [-1, -2], [1, -2], [3, -2]], .3));
  P.push(...at('forge', [[-1.6, .9]], .3), ...at('bench', [[1.2, 1.2]], .3), ...at('chest', [[2.3, 0, 3]], .3), ...at('barrel', [[-2.5, -.6]], .3), ...at('torch', [[-3.6, -2.4], [3.6, -2.4]], 0, { g: 1 }));
  return P;
}
function fortParts() { // palisade with a double gate, two watchtowers inside and spikes in front
  const P = palisadeParts().filter(p => p.id !== 'torch').map(p => p.x === 1 && p.z === -6 ? { ...p, id: 'gate' } : p);
  for (const s of [-1, 1]) P.push(...shift(half(towerParts()), s * 4, -4), { id: 'archer', x: s * 4, z: -5, y: 2.2, r: 2 });
  P.push(...at('spikes', [[-5, -8], [-3, -8], [3, -8], [5, -8]], 0, { g: 1 }), ...at('torch', [[-2.4, -6.6], [2.4, -6.6]], 0, { g: 1 }));
  P.push(...at('fire', [[0, 2]], 0, { g: 1 }), ...at('stool', [[-1.4, 2], [1.4, 2], [0, 3.4]], 0, { g: 1 }), ...at('chest', [[4.6, 4.8]], 0, { g: 1 }), ...at('bell', [[-3, 5]], 0, { g: 1 }), ...at('ward', [[-4.6, 3]], 0, { g: 1 }), ...at('firepit', [[-1, -9], [1, -9]], 0, { g: 1 }), ...at('bench', [[3.8, 2, 1]], 0, { g: 1 }));
  return P;
}
export const PREFABS = {
  hut: { w: 2, l: 2, parts: houseParts(2, 2) },
  house6: { w: 3, l: 3, parts: houseParts(3, 3) },
  longhouse: { w: 3, l: 5, parts: houseParts(3, 5) },
  house2: { w: 3, l: 3, parts: houseParts(3, 3, { storeys: 2 }) },
  manor: { w: 4, l: 5, parts: manorParts() },
  castle: { w: 8, l: 8, parts: castleParts() },
  stonehouse: { w: 3, l: 3, parts: houseParts(3, 3, { stone: true }) },
  barn: { w: 5, l: 6, parts: barnParts() },
  tower: { w: 2, l: 2, parts: towerParts() },
  workshop: { w: 2, l: 2, parts: workshopParts() },
  palisade: { w: 6, l: 6, parts: palisadeParts() },
  camp: { w: 1, l: 1, parts: campParts() },
  greathall: { w: 5, l: 7, parts: houseParts(5, 7) },
  house6f: { w: 3, l: 3, parts: furnishedHouse() },
  mill: { w: 2, l: 2, parts: millParts() },
  smithy: { w: 3, l: 2, parts: smithyParts() },
  keep: { w: 3, l: 3, parts: donjon(2) },
  tavern: { w: 4, l: 5, parts: tavernParts() },
  church: { w: 4, l: 4, parts: churchParts() },
  jarl: { w: 4, l: 8, parts: jarlHall() },
  fort: { w: 6, l: 6, parts: fortParts() },
};
// cells in front of the entrance: [x, z, height of the doorstep]. On a slope they get steps, see prefabParts
const ENTRY = { hut: [[-1, -3, .2]], house6: [[0, -4, .2]], house6f: [[0, -4, .2]], house2: [[0, -4, .2]], longhouse: [[0, -6, .2]], greathall: [[0, -8, .2]], manor: [[-1, -6, .2]], stonehouse: [[0, -4, .3]], keep: [[0, -4, .3]], mill: [[1, -3, .3]],
  castle: [[-1, -9, .3], [1, -9, .3]], jarl: [[-1, -9, .2], [1, -9, .2]], tavern: [[-1, -6, .3], [1, -6, .3]], church: [[-1, -5, .2], [1, -5, .2]], smithy: [[-2, -3, .3], [0, -3, .3], [2, -3, .3]] };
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
    // on a slope, posts and ground floors stand on extra legs / stone foundation blocks reaching down to the ground, or they would hang in the air and collapse
    const base = p.post || (!p.g && p.y === 0 && (p.id === 'floor' || p.id === 'sfloor')), k = x.toFixed(1) + ',' + z.toFixed(1);
    if (!groundY || !base || legs.has(k)) continue;
    legs.add(k);
    const leg = p.post ? p.id : 'sbase', gy = p.post ? groundY(x, z) : Math.min(...[[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]].map(([u, v]) => groundY(x + u, z + v)));
    for (let top = y; top > gy + .3; top -= 2) out.push({ id: leg, x, z, y: top - 2, rot: 0 });
  }
  // the doorstep is too high to walk onto: half-buried stairs lead up to it
  if (groundY) for (const [ex, ez, h] of ENTRY[id] || []) {
    const x = cx + ex * c + ez * s, z = cz - ex * s + ez * c;
    if (cy + h - groundY(x, z) > .45) out.push({ id: 'stairs', x, z, y: cy + h - 2, rot: (2 + rotIdx) * Math.PI / 2 });
  }
  return out;
}
export const hutParts = (cx, cy, cz, r) => prefabParts('hut', cx, cy, cz, r);

const PM = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .85, flatShading: true, ...o });
const OVEN = {}, PLAIN = new Set(['rug', 'garden', 'level', 'painting', 'tapestry', 'banner', 'spikes']);
export const BMAT = {
  wood: PM(0x9a7650), wood2: PM(0x7e5f42), post: PM(0x5c4430), stone: PM(0x918d86), stone2: PM(0x737069),
  straw: PM(0xa58d58), cloth: PM(0x9a3a2a), iron: PM(0x55585e, { metalness: .5, roughness: .5 }), coal: PM(0x2a2522), slate: PM(0x3f5f86), gold: PM(0xd8a640, { metalness: .4, roughness: .45 }),
};
OVEN.clay = detail(PM(0xc9bda6, { roughness: .95 }), 'stone', { box: true, bump: .012, s: 1.4 });
const KIND = new Map([[BMAT.wood, 'wood'], [BMAT.wood2, 'wood'], [BMAT.post, 'wood'], [BMAT.stone, 'stone'], [BMAT.stone2, 'stone'], [BMAT.straw, 'straw'], [BMAT.cloth, 'cloth']]);
const LEAF = PM(0x4f7a34);
const RUG = [0x8a2a22, 0xd8a640, 0x2a3a6a].map(c => PM(c, { roughness: 1 }));
const PM_SAIL = detail(PM(0xe8dcc0, { roughness: 1 }), 'cloth', { box: true, s: 1, bump: .004 });
for (const [k, t, o] of [['wood', 'wood', { bump: .03 }], ['wood2', 'wood', { bump: .03 }], ['post', 'wood', { bump: .03, swap: true }], ['stone', 'stone', { bump: .05 }], ['stone2', 'stone', { bump: .05 }], ['slate', 'stone', { bump: .04, s: .8, season: 1 }],
  ['straw', 'straw', { bump: .03, s: .55, season: 1 }], ['cloth', 'cloth', { bump: .004, s: 1.2 }], ['iron', 'leather', { bump: .003, s: .8, amt: .6 }], ['gold', 'skin', { bump: .001, s: 1 }], ['coal', 'rock', { bump: .05, s: 1.5 }]]) detail(BMAT[k], t, { box: true, ...o });
const DECO = Object.fromEntries(Object.entries({ wax: 0xeee2c0, clay: 0x8a4a34, leaf: 0x4f8a3a, red: 0xc04a3a, yellow: 0xe0b040, blue: 0x5a7ab8, fur: 0x7a5a40, fur2: 0x9a7a5a, sky: 0xa8c8dc, snow: 0xe8eef2, dusk: 0xd88a5a, sea: 0x3f6f8a, hill: 0x5a7a4a, dark: 0x2f4438 }).map(([k, c]) => [k, PM(c, { roughness: 1 })]));
const cyl = (g, r0, r1, h, mat, x, y, z, n = 10) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, n), mat); c.position.set(x, y, z); c.castShadow = c.receiveShadow = true; g.add(c); return c; };
// the flames of candles are plain bright shapes: they are drawn together with everything else and cost nothing
const candle = (g, x, y, z, h, mat) => { cyl(g, .035, .04, h, mat || DECO.wax, x, y + h / 2, z, 7); if (!mat) { const f = new THREE.Mesh(new THREE.ConeGeometry(.026, .1, 6), CANDLE); f.position.set(x, y + h + .06, z); g.add(f); } };
const GLOW = (hex, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), transparent: true, opacity: .92 });
const CANDLE = GLOW(0xffc060, 5);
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
    thumbR = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); thumbR.setSize(192, 192);
    thumbS = new THREE.Scene(); thumbS.add(new THREE.HemisphereLight(0xfff4e0, 0x404858, 2.2));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(3, 5, 4); thumbS.add(sun);
    thumbC = new THREE.PerspectiveCamera(30, 1, .1, 100);
  }
  const m = makePieceMesh(id, null); thumbS.add(m);
  const box = new THREE.Box3().setFromObject(m), c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2 || 1;
  const dir = new THREE.Vector3(1, .8, 1.3).normalize(); thumbC.position.copy(c).addScaledVector(dir, r / Math.sin(15 * Math.PI / 180) * 1.05); thumbC.lookAt(c);
  thumbR.render(thumbS, thumbC); thumbS.remove(m);
  const raw = atob(thumbR.domElement.toDataURL().split(',')[1]); // a short blob: link; the menus compare their HTML every frame
  return thumbCache[id] = URL.createObjectURL(new Blob([Uint8Array.from(raw, c => c.charCodeAt(0))], { type: 'image/png' }));
}

// a wall of five boxes becomes two meshes with shared geometry: big buildings stay cheap to draw
const MERGE = new Set(['bench', 'bed', 'table', 'stakewall', 'sbase', 'floor', 'sfloor', 'wall', 'halfwall', 'swall', 'window', 'swindow', 'merlon', 'gable', 'spire', 'dragon', 'roof', 'stairs', 'fence', 'pillar', 'spillar', 'lavka', 'armchair', 'wardrobe', 'bookshelf', 'wstand', 'astand', 'candles', 'candlestick', 'vase', 'hide', 'chandelier', 'painting', 'tapestry']);
const mergedGeo = new Map();
function mergeStatic(g, key) {
  let parts = mergedGeo.get(key);
  if (!parts) {
    const by = new Map();
    for (const o of g.children) { o.updateMatrix(); const q = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrix); q.clearGroups(); if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(q); }
    for (const l of by.values()) if (l.some(q => !q.attributes.uv)) l.forEach(q => q.deleteAttribute('uv')); // carved shapes have no picture coordinates
    parts = [...by].map(([mat, list]) => ({ mat, geo: mergeGeometries(list) })); mergedGeo.set(key, parts);
  }
  const mats = [...new Set(g.children.map(o => o.material))]; // the ghost material differs between calls
  g.children.forEach(o => o.geometry.dispose()); g.clear();
  parts.forEach((q, i) => { const o = new THREE.Mesh(q.geo, mats[i]); o.castShadow = o.receiveShadow = true; g.add(o); });
}
const WHOLE = new Set(['roof', 'bench', 'bed', 'table', 'forge', 'portal']); // drawn in village.js
export function makePieceMesh(id, ghost, look = 0) { // look: which picture is painted
  const g = new THREE.Group(), key = id + (id === 'painting' ? look : '') + (ghost ? '*' : ''), made = !ghost && mergedGeo.get(key);
  if (made) { for (const q of made) { const o = new THREE.Mesh(q.geo, q.mat); o.castShadow = o.receiveShadow = true; g.add(o); } return g; } // built before: no need to put it together again
  const m = k => ghost || BMAT[k];
  if (!ghost && WHOLE.has(id)) VILLAGE[id](g, { bx, BMAT, GLOW }); // the whole look is there; the ghost keeps its plain boxes
  else switch (id) {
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
    case 'stakewall': { // a row of sharpened logs
      for (let i = 0; i < 6; i++) for (const [r0, h, y] of [[.17, 2.1, 1.05], [0, .4, 2.3]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(r0, .17, h, 7), m(i % 2 ? 'wood2' : 'post')); c.position.set(-.84 + i * .336, y + (i % 2 ? .08 : 0) * (r0 ? .5 : 1), 0); c.castShadow = c.receiveShadow = true; g.add(c); }
      for (const y of [.55, 1.55]) bx(g, 2.02, .12, .08, m('wood'), 0, y, .19);
      break;
    }
    case 'gate': {
      for (const s of [-1, 1]) bx(g, .27, 2.3, .4, m('stone2'), s * .87, 1.15, 0);
      bx(g, 2, .25, .34, m('post'), 0, 1.94, 0);
      const hinge = new THREE.Group(); hinge.position.set(-.74, 0, 0); g.add(hinge); g.userData.hinge = hinge;
      bx(hinge, 1.48, 1.78, .16, m('wood2'), .74, .9, 0);
      if (!ghost) for (const y of [.3, .9, 1.5]) bx(hinge, 1.5, .12, .22, BMAT.iron, .74, y, 0);
      break;
    }
    case 'archer': { // straw sentry with a bow: turns to the target
      bx(g, .7, .1, .7, m('wood2'), 0, .05, 0); bx(g, .12, .9, .12, m('post'), 0, .5, 0);
      const head = new THREE.Group(); head.position.y = 1.2; g.add(head); g.userData.head = head;
      bx(head, .5, .65, .3, m('straw'), 0, 0, 0); bx(head, .3, .3, .3, m('straw'), 0, .5, 0); bx(head, .36, .14, .36, m('iron'), 0, .68, 0); bx(head, .12, .12, .6, m('straw'), -.28, .12, .3); bx(head, .12, .12, .4, m('straw'), .28, .12, .2);
      const bow = new THREE.Mesh(new THREE.TorusGeometry(.45, .035, 6, 14, Math.PI), ghost || BMAT.post); bow.position.set(-.28, .12, .5); bow.rotation.set(0, Math.PI / 2, -Math.PI / 2, 'YXZ'); head.add(bow);
      if (!ghost) bx(head, .52, .12, .32, BMAT.cloth, 0, -.12, 0);
      break;
    }
    case 'firepit': {
      bx(g, 1.8, .08, 1.8, m('coal'), 0, .04, 0);
      for (let i = 0; i < 4; i++) bx(g, i % 2 ? .22 : 1.9, .16, i % 2 ? 1.9 : .22, m('stone2'), i % 2 ? (i - 2) * .9 : 0, .08, i % 2 ? 0 : (i - 1) * .9);
      if (!ghost) { g.userData.flames = []; for (const [x, z] of [[0, 0], [-.5, .4], [.5, -.4], [.45, .5], [-.5, -.5]]) { const f = new THREE.Mesh(new THREE.ConeGeometry(.16, .5, 6), GLOW(0xff6a14, 4)); f.position.set(x, .3, z); g.add(f); g.userData.flames.push(f); } }
      break;
    }
    case 'ward': {
      bx(g, .8, .2, .6, m('stone2'), 0, .1, 0); bx(g, .55, 1.8, .32, m('stone'), 0, 1.1, 0); bx(g, .36, .22, .3, m('stone'), 0, 2.05, 0);
      if (!ghost) for (const s of [-1, 1]) for (const [x, y, w, h] of [[0, 1.2, .06, .8], [.1, 1.45, .2, .06], [.1, 1.2, .2, .06], [0, .55, .22, .06]]) { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, .03), GLOW(0x6ad8ff, 3)); q.position.set(x * s, y, .17 * s); g.add(q); }
      break;
    }
    case 'sbase': // foundation block under blueprints
      bx(g, 2, 2, 2, m('stone2'), 0, 1, 0);
      if (!ghost) for (let i = 0; i < 4; i++) bx(g, 2.02, .03, 2.02, BMAT.stone, 0, .25 + i * .5, 0);
      break;
    case 'swindow': // arrow slit
      for (const s of [-1, 1]) bx(g, .85, 2, .35, m('stone'), s * .575, 1, 0);
      bx(g, .3, .6, .35, m('stone'), 0, .3, 0); bx(g, .3, .4, .35, m('stone'), 0, 1.8, 0);
      if (!ghost) { bx(g, 2.02, .03, .37, BMAT.stone2, 0, .25, 0); bx(g, 2.02, .03, .37, BMAT.stone2, 0, 1.75, 0); for (const s of [-1, 1]) bx(g, .08, 1.1, .42, BMAT.stone2, s * .19, 1.1, 0); }
      break;
    case 'merlon':
      bx(g, 2, .4, .35, m('stone'), 0, .2, 0);
      for (const s of [-1, 1]) bx(g, .56, .5, .35, m('stone'), s * .5, .65, 0);
      if (!ghost) { bx(g, 2.02, .06, .43, BMAT.stone2, 0, .03, 0); for (const s of [-1, 1]) bx(g, .62, .06, .41, BMAT.stone2, s * .5, .91, 0); }
      break;
    case 'gable': { // triangle under a roof slope, high at +x
      const sh = new THREE.Shape([new THREE.Vector2(-1, 0), new THREE.Vector2(1, 0), new THREE.Vector2(1, 2)]);
      const t = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .18, bevelEnabled: false }).translate(0, 0, -.09), m('wood2')); t.castShadow = t.receiveShadow = true; g.add(t);
      if (!ghost) { bx(g, 2, .1, .24, BMAT.post, 0, .05, 0); bx(g, 1, .05, .22, BMAT.post, .5, 1, 0); }
      break;
    }
    case 'beacon': {
      const cyl = (a, b, h, y, mat) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, 10), mat); c.position.y = y + h / 2; c.castShadow = c.receiveShadow = true; g.add(c); };
      cyl(1, 1.3, 1, 0, m('stone2')); cyl(.72, 1, 4.6, 1, m('stone')); cyl(1.15, 1.15, .2, 5.6, m('post'));
      for (let i = 0; i < 4; i++) bx(g, .12, 1.3, .12, m('post'), Math.cos(i * Math.PI / 2) * .85, 6.4, Math.sin(i * Math.PI / 2) * .85);
      const top = new THREE.Mesh(new THREE.ConeGeometry(1.3, .9, 10), m('slate')); top.position.y = 7.5; top.castShadow = true; g.add(top);
      if (!ghost) {
        const f = new THREE.Mesh(new THREE.ConeGeometry(.4, 1, 8), GLOW(0xffa040, 5)); f.position.y = 6.3; g.add(f); g.userData.flames = [f];
        const sw = new THREE.Group(); sw.position.y = 6.4; const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .75, .4).multiplyScalar(1.6), transparent: true, opacity: .035, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
        for (const d of [-1, 1]) { const c = new THREE.Mesh(new THREE.ConeGeometry(1.5, 24, 16, 1, true).rotateZ(d * Math.PI / 2), mat); c.position.x = d * 12; c.raycast = () => {}; sw.add(c); }
        g.add(sw); g.userData.sweep = sw;
      }
      break;
    }
    case 'autoroof': { // picture for the menu
      const mat = m('straw'); bx(g, 1.7, .12, 3, mat, -.55, 1.1, 0).rotation.z = Math.PI / 4; bx(g, 1.7, .12, 3, mat, .55, 1.1, 0).rotation.z = -Math.PI / 4;
      bx(g, 2, 1, 2.6, m('wood2'), 0, 0, 0); break;
    }
    case 'raise': { bx(g, 2, 1.3, .18, m('wood2'), 0, .65, 0); bx(g, 2, .1, .3, m('straw'), 0, 1.75, 0); for (const x of [-.5, .5]) { bx(g, .12, .5, .12, m('straw'), x, 1.5, 0); } break; } // a picture for the menu
    case 'stonify': { bx(g, 1, 2, .3, m('wood2'), -.5, 1, 0); bx(g, 1, 2, .35, m('stone'), .5, 1, 0); if (!ghost) { bx(g, .2, 2.04, .36, BMAT.post, -.9, 1.02, 0); for (let i = 0; i < 4; i++) bx(g, 1.02, .03, .37, BMAT.stone2, .5, .5 * i + .25, 0); } break; } // a picture for the menu
    case 'level': { // only a picture and a ghost: the tool itself leaves no piece
      const mat = ghost || new THREE.MeshStandardMaterial({ color: 0x6a8a3a, roughness: 1 }); bx(g, 4, .06, 4, mat, 0, .05, 0);
      if (!ghost) { bx(g, 4, .5, 4, new THREE.MeshStandardMaterial({ color: 0x6a4e30, roughness: 1 }), 0, -.24, 0); bx(g, 2.6, .1, .3, BMAT.straw, 0, .14, 0); }
      for (const [x, z] of [[-1.9, -1.9], [1.9, -1.9], [-1.9, 1.9], [1.9, 1.9]]) bx(g, .1, .7, .1, m('post'), x, .35, z);
      break;
    }
    case 'spire': { // pointed roof over 4×4 m with a pennant
      const cone = (r0, h, y, mat) => { const c = new THREE.Mesh(new THREE.ConeGeometry(r0 * Math.SQRT2, h, 4, 1).rotateY(Math.PI / 4), mat); c.position.y = y + h / 2; c.castShadow = c.receiveShadow = true; g.add(c); };
      bx(g, 4.5, .14, 4.5, m('post'), 0, .07, 0); cone(2.4, 3, .14, m('slate'));
      if (!ghost) { bx(g, .07, 1.3, .07, BMAT.post, 0, 3.6, 0); bx(g, .8, .42, .04, BMAT.cloth, .42, 3.98, 0); }
      break;
    }
    case 'dragon': { // carved ridge head looking along +z
      const seg = [[0, .15, .1, .3, .5], [0, .5, .3, .28, .45], [0, .85, .55, .26, .4], [0, 1.1, .85, .3, .5]];
      for (const [x, y, z, w, h] of seg) bx(g, w, h, .36, m('post'), x, y, z, .5);
      bx(g, .22, .16, .5, m('post'), 0, 1.16, 1.2); bx(g, .2, .08, .42, m('post'), 0, .96, 1.14, .25);
      if (!ghost) { for (const s of [-1, 1]) { bx(g, .06, .08, .08, BMAT.gold, s * .15, 1.24, .98); bx(g, .05, .34, .07, BMAT.gold, s * .12, 1.42, .72, -.6); } }
      break;
    }
    case 'sails': { // windmill sails turning in the xy plane
      const hub = new THREE.Group(); hub.position.set(0, 2.5, 0); g.add(hub); g.userData.sails = hub;
      bx(g, .24, .24, .7, m('post'), 0, 2.5, -.2); bx(hub, .4, .4, .2, m('post'), 0, 0, .2);
      for (let i = 0; i < 4; i++) { const a = new THREE.Group(); a.rotation.z = i * Math.PI / 2; hub.add(a); bx(a, .1, 2.4, .08, m('post'), 0, 1.2, .2); bx(a, .62, 1.7, .03, ghost || PM_SAIL, .36, 1.45, .2); if (!ghost) for (const y of [.7, 1.4, 2.1]) bx(a, .66, .05, .06, BMAT.post, .36, y, .22); }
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
    case 'sapling': // only the preview: the real tree is planted by the game
      bx(g, .05, .5, .05, m('post'), 0, .25, 0); for (const [y, r] of [[.42, .22], [.62, .15]]) { const c = new THREE.Mesh(new THREE.ConeGeometry(r, .34, 6), ghost || LEAF); c.position.y = y; g.add(c); }
      break;
    case 'rug': {
      bx(g, 1.8, .03, 1.3, ghost || RUG[0], 0, .02, 0);
      if (!ghost) { bx(g, 1.5, .032, 1, RUG[1], 0, .022, 0); bx(g, 1.2, .034, .7, RUG[2], 0, .024, 0); }
      break;
    }
    case 'banner': {
      bx(g, .08, 2.4, .08, m('post'), 0, 1.2, 0); bx(g, .9, .06, .06, m('post'), 0, 2.35, .05);
      bx(g, .8, 1.3, .03, ghost || PM(0x8a2a22, { roughness: 1 }), 0, 1.65, .08);
      if (!ghost) bx(g, .3, .3, .035, PM(0xd8a640), 0, 1.75, .1);
      break;
    }
    case 'barrel': { const c = new THREE.Mesh(new THREE.CylinderGeometry(.38, .38, .9, 12), ghost || BMAT.wood2); c.position.y = .45; c.castShadow = true; g.add(c); if (!ghost) for (const y of [.15, .75]) { const r = new THREE.Mesh(new THREE.TorusGeometry(.39, .025, 6, 16).rotateX(Math.PI / 2), BMAT.iron); r.position.y = y; g.add(r); } break; }
    case 'stall': {
      bx(g, 2.2, .85, .8, m('wood'), 0, .42, .25); bx(g, 2.4, .08, 1, m('wood2'), 0, .89, .25);
      for (const x of [-1.1, 1.1]) for (const z of [-.7, .7]) bx(g, .12, z > 0 ? 2.2 : 2.6, .12, m('post'), x, z > 0 ? 1.1 : 1.3, z);
      for (let i = 0; i < 6; i++) bx(g, .42, .05, 1.9, ghost || (i % 2 ? PM_SAIL : BMAT.cloth), -1.05 + i * .42, 2.42, 0, .27);
      if (!ghost) { for (const [x, c] of [[-.8, 0xc0392b], [-.45, 0xd9a441], [-.1, 0x6a9a3a]]) { bx(g, .3, .14, .34, BMAT.wood2, x, 1, .3); for (let k = 0; k < 4; k++) bx(g, .1, .1, .1, PM(c), x - .07 + (k % 2) * .14, 1.11, .22 + (k >> 1) * .15); } bx(g, .34, .26, .26, BMAT.wood2, .65, 1.06, .3); for (let k = 0; k < 5; k++) bx(g, .09, .03, .09, BMAT.gold, .3 + (k % 3) * .1, .945 + (k > 2 ? .03 : 0), .5); }
      break;
    }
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
      for (const x of [-2 / 3, 0, 2 / 3]) bx(g, .7, .12, .3, m('post'), x, .25, 0); // three short bars and separate stakes, so the row can follow the ground (drape)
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
    case 'trough': { // a dug-out log on two legs, with hay in it
      const m = ghost || BMAT.wood2, B = (a, b, d, x, y, z, rx = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(a, b, d), m); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = o.receiveShadow = true; g.add(o); return o; };
      B(1.9, .08, .42, 0, .3, 0); for (const s of [-1, 1]) { B(1.9, .42, .08, 0, .5, s * .27, s * .28); B(.08, .44, .62, s * .93, .48, 0); B(.14, .34, .5, s * .68, .15, 0); }
      const h = new THREE.Mesh(new THREE.SphereGeometry(.5, 12, 6, 0, 6.3, 0, 1.5), ghost || new THREE.MeshStandardMaterial({ color: 0xcfa84a, roughness: 1, flatShading: true })); h.scale.set(1.7, .5, .5); h.position.y = .5; h.castShadow = true; g.add(h); g.userData.hay = h; break;
    }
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
    case 'oven': { // a whitewashed clay stove; the mouth looks at +z, the flue comes out in the middle of the top
      const clay = ghost || OVEN.clay;
      bx(g, 1.8, .22, 1.5, m('stone2'), 0, .11, 0); for (const s of [-1, 1]) bx(g, .48, .74, 1.34, clay, s * .59, .59, 0); bx(g, .72, .74, .5, clay, 0, .59, -.42);
      bx(g, 1.66, .5, 1.34, clay, 0, 1.21, 0); bx(g, 1.78, .09, 1.46, m('stone2'), 0, 1.5, 0); bx(g, .74, .12, .74, clay, 0, 1.6, 0); bx(g, .56, .4, .56, clay, 0, 1.8, 0);
      if (ghost) break;
      const arch = new THREE.Mesh(new THREE.TorusGeometry(.36, .07, 6, 14, Math.PI), BMAT.stone2); arch.position.set(0, .82, .68); arch.castShadow = true; g.add(arch);
      bx(g, .7, .04, .86, BMAT.coal, 0, .25, .2); bx(g, .7, .72, .03, BMAT.coal, 0, .6, -.16); bx(g, .84, .06, .3, BMAT.stone2, 0, .24, .8);
      for (let i = 0; i < 3; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.055, .055, .5, 6), BMAT.post); l.rotation.set(0, i * .9 - .9, Math.PI / 2 - .15); l.position.set(0, .33 + i * .03, .22); g.add(l); }
      const f1 = new THREE.Mesh(new THREE.ConeGeometry(.2, .5, 7), GLOW(0xff6a14, 5)), f2 = new THREE.Mesh(new THREE.ConeGeometry(.11, .34, 6), GLOW(0xffd060, 7)); f1.position.set(0, .56, .2); f2.position.set(.05, .5, .3); g.add(f1, f2); g.userData.flames = [f1, f2];
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(.17, .13, .22, 12), BMAT.iron); pot.position.set(-.55, 1.66, .3); pot.castShadow = true; g.add(pot);
      break;
    }
    case 'chimney': {
      bx(g, .56, 2, .56, m('stone'), 0, 1, 0); if (ghost) break;
      for (const y of [.35, .9, 1.45]) bx(g, .58, .025, .58, BMAT.stone2, 0, y, 0); bx(g, .7, .12, .7, BMAT.stone2, 0, 1.92, 0); bx(g, .34, .02, .34, BMAT.coal, 0, 1.99, 0);
      break;
    }
    case 'lavka': bx(g, 1.8, .08, .42, m('wood'), 0, .46, 0); for (const s of [-1, 1]) { bx(g, .1, .42, .36, m('post'), s * .7, .21, 0); } bx(g, 1.3, .07, .07, m('post'), 0, .2, 0); break;
    case 'armchair': {
      const c = ghost || BMAT.cloth; for (const x of [-.36, .36]) for (const z of [-.3, .3]) bx(g, .08, .4, .08, m('post'), x, .2, z);
      bx(g, .8, .1, .72, m('wood2'), 0, .4, 0); bx(g, .62, .12, .6, c, 0, .5, .04); bx(g, .8, .85, .1, m('wood2'), 0, .86, -.33, -.12); bx(g, .6, .6, .08, c, 0, .88, -.26, -.12);
      for (const s of [-1, 1]) { bx(g, .1, .08, .66, m('wood'), s * .38, .72, .02); bx(g, .08, .3, .08, m('post'), s * .38, .56, .28); } break;
    }
    case 'wardrobe':
      bx(g, 1.3, 1.9, .56, m('wood2'), 0, .98, 0); bx(g, 1.42, .1, .66, m('post'), 0, 1.95, 0); bx(g, 1.36, .1, .6, m('post'), 0, .05, 0);
      if (!ghost) { for (const s of [-1, 1]) { bx(g, .58, 1.66, .04, BMAT.wood, s * .31, 1, .29); bx(g, .4, .62, .03, BMAT.wood2, s * .31, 1.42, .31); bx(g, .4, .62, .03, BMAT.wood2, s * .31, .62, .31); bx(g, .05, .14, .05, BMAT.gold, s * .07, 1, .33); } } break;
    case 'bookshelf': {
      for (const s of [-1, 1]) bx(g, .07, 1.9, .36, m('post'), s * .62, .95, 0); for (let i = 0; i < 5; i++) bx(g, 1.2, .05, .36, m('wood'), 0, .08 + i * .45, 0); bx(g, 1.2, 1.86, .04, m('wood2'), 0, .95, -.16);
      if (!ghost) { const cs = [BMAT.cloth, DECO.blue, DECO.hill, BMAT.gold, DECO.clay, DECO.dark]; for (let r = 0; r < 4; r++) { let x = -.54; for (let i = 0; x < .46; i++) { const q = (r * 7 + i * 5) % 6, w = .07 + (q % 3) * .02, h = .24 + ((i * 3 + r) % 4) * .03; if ((i + r * 2) % 7 !== 6) bx(g, w, h, .22, cs[q], x + w / 2, .105 + r * .45 + h / 2, .02); x += w + .012; } } } break;
    }
    case 'wstand':
      bx(g, .8, .1, .5, m('wood2'), 0, .05, 0); for (const s of [-1, 1]) bx(g, .09, 1.35, .09, m('post'), s * .32, .72, -.14); for (const y of [.55, 1.25]) bx(g, .8, .08, .08, m('wood'), 0, y, -.12);
      if (!ghost) for (const s of [-1, 1]) for (const y of [.55, 1.25]) bx(g, .05, .06, .16, BMAT.iron, s * .1, y, -.02); break;
    case 'astand': bx(g, .7, .08, .5, m('wood2'), 0, .04, 0); bx(g, .1, 1.5, .1, m('post'), 0, .78, 0); bx(g, .6, .08, .09, m('wood'), 0, 1.3, 0); if (!ghost) { const h = new THREE.Mesh(new THREE.SphereGeometry(.12, 12, 10), BMAT.wood); h.position.y = 1.62; h.castShadow = true; g.add(h); } break;
    case 'candles': cyl(g, .17, .13, .03, m('iron'), 0, .015, 0, 12); for (const [x, z, h] of [[-.06, .03, .2], [.07, .04, .13], [.01, -.07, .27]]) candle(g, x, .03, z, h, ghost); break;
    case 'candlestick': cyl(g, .1, .2, .06, m('iron'), 0, .03, 0, 12); cyl(g, .025, .035, 1.2, m('iron'), 0, .63, 0, 8); bx(g, .56, .04, .04, m('iron'), 0, 1.12, 0); for (const x of [-.27, 0, .27]) { cyl(g, .06, .04, .04, m('iron'), x, x ? 1.16 : 1.24, 0, 8); candle(g, x, x ? 1.18 : 1.26, 0, .17, ghost); } break;
    case 'chandelier': { // hangs: the rope ends at .95
      const r = new THREE.Mesh(new THREE.TorusGeometry(.6, .045, 6, 18).rotateX(Math.PI / 2), m('iron')); r.position.y = .12; r.castShadow = true; g.add(r); bx(g, 1.2, .05, .06, m('post'), 0, .12, 0); bx(g, .06, .05, 1.2, m('post'), 0, .12, 0); cyl(g, .018, .018, .83, m('iron'), 0, .53, 0, 6);
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + .5, x = Math.cos(a) * .6, z = Math.sin(a) * .6; cyl(g, .06, .04, .04, m('iron'), x, .18, z, 8); candle(g, x, .2, z, .14, ghost); } break;
    }
    case 'vase': {
      cyl(g, .13, .08, .16, ghost || DECO.clay, 0, .08, 0); cyl(g, .07, .13, .1, ghost || DECO.clay, 0, .21, 0); cyl(g, .09, .07, .04, ghost || DECO.clay, 0, .28, 0);
      const cs = [DECO.red, DECO.yellow, DECO.blue]; for (let i = 0; i < 6; i++) { const a = i * 2.4, r = .03 + (i % 3) * .05, h = .5 + (i % 3) * -.05, x = Math.cos(a) * r, z = Math.sin(a) * r; cyl(g, .008, .008, h - .28, ghost || DECO.leaf, x * .7, (h + .28) / 2, z * .7, 4); const f = new THREE.Mesh(new THREE.IcosahedronGeometry(.05, 0), ghost || cs[i % 3]); f.position.set(x, h, z); f.castShadow = true; g.add(f); } break;
    }
    case 'hide': {
      const f = ghost || DECO.fur; bx(g, .95, .03, 1.3, f, 0, .02, 0); bx(g, .5, .032, .3, f, 0, .02, .75); bx(g, .14, .03, .4, f, 0, .02, -.8); for (const [x, z, r] of [[-.55, .5, .6], [.55, .5, -.6], [-.55, -.5, -.6], [.55, -.5, .6]]) bx(g, .5, .03, .24, f, x, .02, z).rotation.y = r;
      if (!ghost) { bx(g, .5, .034, .9, DECO.fur2, 0, .022, 0); bx(g, .3, .12, .3, DECO.fur, 0, .07, .95); bx(g, .14, .08, .14, DECO.fur2, 0, .06, 1.13); } break;
    }
    case 'painting': {
      bx(g, 1.2, .9, .05, m('post'), 0, 1.5, .03); if (ghost) break; const P = DECO, b = (w, h, c, x, y, k) => bx(g, w, h, .02, c, x, 1.5 + y, .055 + k * .004);
      if (look === 0) { b(1.04, .74, P.sky, 0, 0, 0); b(1.04, .3, P.hill, 0, -.22, 1); for (const [x, s] of [[-.25, .34], [.2, .44]]) { const t = new THREE.Mesh(new THREE.ConeGeometry(s, s * 1.1, 4, 1).scale(1, 1, .04), P.snow); t.position.set(x, 1.5 - .07 + s * .3, .068); g.add(t); } }
      else if (look === 1) { b(1.04, .74, P.dusk, 0, 0, 0); b(.2, .2, P.yellow, .2, .1, 1); b(1.04, .28, P.sea, 0, -.23, 2); b(.36, .05, P.dark, -.2, -.1, 3); b(.03, .34, P.dark, -.2, .08, 3); b(.24, .2, P.red, -.2, .1, 4); }
      else if (look === 2) { b(1.04, .74, P.sky, 0, 0, 0); b(1.04, .2, P.hill, 0, -.27, 1); for (const [x, h] of [[-.4, .4], [-.18, .5], [.1, .42], [.36, .52]]) { b(.05, .2, P.clay, x, -.16, 2); b(.18, h * .7, P.dark, x, h * .3 - .06, 3); } }
      else { b(1.04, .74, P.dark, 0, 0, 0); b(.4, .3, P.clay, 0, -.22, 1); b(.26, .32, P.fur2, 0, .06, 2); b(.3, .14, P.yellow, 0, -.04, 3); b(.32, .1, P.yellow, 0, .24, 3); for (const s of [-1, 1]) b(.05, .16, P.snow, s * .17, .3, 4); } break;
    }
    case 'tapestry':
      bx(g, 1.4, .06, .06, m('post'), 0, 2.05, .05); bx(g, 1.2, 1.5, .03, m('cloth'), 0, 1.28, .04); if (ghost) break;
      for (const y of [.62, 1.94]) bx(g, 1.2, .08, .035, BMAT.gold, 0, y, .042); for (const s of [-1, 1]) bx(g, .06, 1.24, .034, BMAT.gold, s * .5, 1.28, .042); for (const [s, c, z] of [[.5, DECO.blue, .045], [.32, BMAT.gold, .05], [.17, BMAT.cloth, .055]]) bx(g, s, s, .03, c, 0, 1.28, z).rotation.z = Math.PI / 4; for (let i = 0; i < 6; i++) bx(g, .1, .1, .03, BMAT.gold, -.5 + i * .2, .48, .04); break;
    case 'smelter': { // a clay shaft furnace; the mouth looks at +z, the fire shows only while it works
      const clay = ghost || OVEN.clay, cyl = (r0, r1, h, y, mat, n = 10) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, n), mat); c.position.y = y; c.castShadow = c.receiveShadow = true; g.add(c); };
      bx(g, 1.9, .24, 1.7, m('stone2'), 0, .12, 0); cyl(.62, .8, 1.1, .79, clay); cyl(.42, .62, .8, 1.74, clay); cyl(.48, .48, .12, 2.18, m('stone2'));
      if (ghost) break;
      cyl(.34, .34, .03, 2.25, BMAT.coal); bx(g, .56, .5, .1, BMAT.coal, 0, .52, .76); bx(g, .74, .12, .2, BMAT.stone2, 0, .83, .74); for (const s of [-1, 1]) bx(g, .12, .56, .2, BMAT.stone2, s * .34, .52, .76);
      bx(g, .5, .16, .3, BMAT.iron, .7, .33, .55); bx(g, .3, .1, .2, BMAT.wood2, -.72, .3, .5);
      const glow = new THREE.Mesh(new THREE.BoxGeometry(.5, .34, .04), GLOW(0xff6a14, 4)), top = new THREE.Mesh(new THREE.ConeGeometry(.2, .5, 7), GLOW(0xff9a30, 5)); glow.position.set(0, .46, .82); top.position.y = 2.45; g.add(glow, top); g.userData.flames = [glow, top]; glow.visible = top.visible = false;
      break;
    }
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
  if (!ghost && VILLAGE[id] && !WHOLE.has(id)) VILLAGE[id](g, { bx, BMAT, GLOW });
  if (!ghost && !PLAIN.has(id)) refine(g, KIND);
  if (MERGE.has(id)) mergeStatic(g, key);
  if (ghost) g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return g;
}

const SNAP = { trough: 'free', lavka: 'free', armchair: 'free', wardrobe: 'free', bookshelf: 'free', wstand: 'free', astand: 'free', candles: 'free', candlestick: 'free', vase: 'free', hide: 'free', chandelier: 'free', painting: 'free', tapestry: 'free', smelter: 'cell', sapling: 'free', oven: 'cell', chimney: 'cell', raise: 'cell', stonify: 'cell', autoroof: 'cell', level: 'vertex', beacon: 'cell', stakewall: 'edge', gate: 'edge', archer: 'free', firepit: 'cell', ward: 'free', sbase: 'cell', gable: 'edge', swindow: 'edge', merlon: 'edge', spire: 'vertex', dragon: 'free', sails: 'free', tent: 'cell', halfwall: 'edge', spikes: 'edge', bell: 'cell', ballista: 'cell', rug: 'cell', banner: 'free', barrel: 'free', shelf: 'free', lantern: 'free', brazier: 'free', trophy: 'free', portal: 'cell', garden: 'cell', fence: 'edge', table: 'cell', stool: 'free', chest: 'free', floor: 'cell', sfloor: 'cell', roof: 'cell', stairs: 'cell', bench: 'cell', bed: 'cell', forge: 'cell', wall: 'edge', swall: 'edge', window: 'edge', door: 'edge', beam: 'edge', pillar: 'vertex', spillar: 'vertex', fire: 'free', torch: 'free' };
const TOP = { trough: .72, lavka: .5, armchair: 1.25, wardrobe: 2, bookshelf: 1.9, wstand: 1.4, astand: 1.75, candles: .4, candlestick: 1.5, vase: .55, hide: .04, chandelier: .95, painting: 1.95, tapestry: 2.1, smelter: 2.25, sapling: .8, oven: 2, chimney: 2, raise: 2, stonify: 2, autoroof: 2, level: .1, beacon: 5.8, stakewall: 2.4, gate: 2.05, archer: 1.9, firepit: .15, ward: 2.1, sbase: 2, gable: 2, swindow: 2, merlon: .92, spire: 3.1, dragon: 1.6, sails: 5, tent: 1.6, halfwall: 1.04, spikes: .9, bell: 2.3, ballista: 1.3, rug: .04, banner: 2.4, barrel: .9, shelf: 1.25, lantern: 1.9, brazier: 1.1, trophy: 2, portal: 3.3, garden: .15, fence: 1.2, table: .9, stool: .54, chest: .8, floor: .2, sfloor: .3, wall: 2, swall: 2, window: 2, door: 2.05, pillar: 2, spillar: 2, beam: .24, roof: 2, stairs: 2, fire: .3, torch: 1.8, bench: .92, bed: .5, forge: .95 };

// Walls and everything as tall as a wall can be stretched: k = height factor. New houses get TALL rooms; pieces of older saves have k = 1.
export const STRETCH = new Set(['wall', 'window', 'door', 'swall', 'swindow', 'pillar', 'spillar', 'stairs']), TALL = 1.35;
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

  // Rows of stakes lie on the ground: every stake stands at its own height and the bars tilt with the slope. Only on bare ground, not on floors.
  function drape(id, g, x, y, z, rot) {
    if (id !== 'spikes') return null;
    const c = Math.cos(rot), s = Math.sin(rot), gy = lx => world.groundY(x + lx * c, z - lx * s) - .1 - y;
    const bare = Math.abs(gy(0)) < 1.6 && !pieces.some(p => FLOORS.has(p.id) && Math.abs(p.x - x) < 1.3 && Math.abs(p.z - z) < 1.3 && Math.abs(p.top - y) < .3); let lo = 0, hi = 0;
    for (const o of g.children) {
      const u = o.userData; u.y0 ??= o.position.y; const lx = o.position.x, d = bare ? gy(lx) : 0; o.position.y = u.y0 + d; lo = Math.min(lo, d); hi = Math.max(hi, d);
      if (o.geometry.type === 'BoxGeometry') o.rotation.z = bare ? Math.atan2(gy(lx + 1 / 3) - gy(lx - 1 / 3), 2 / 3) : 0;
    }
    g.updateMatrixWorld(true); return [lo, hi];
  }
  function drapePiece(p) { const r = drape(p.id, p.g, p.x, p.y, p.z, p.rot); if (!r) return; for (const o of p.solids) { o.y0 = p.y + r[0]; o.y1 = p.y + .9 + r[1]; } computeBox(p); batchDirty = true; }
  function colliders(p) {
    const c = Math.cos(p.rot), s = Math.sin(p.rot), sol = [], walk = [];
    const add = (arr, o) => arr.push(Object.assign({ cx: p.x + o.lx * c + o.lz * s, cz: p.z - o.lx * s + o.lz * c, rot: p.rot }, o));
    const y = p.y;
    switch (p.id) {
      case 'floor': case 'sfloor': add(walk, { lx: 0, lz: 0, hx: 1.02, hz: 1.02, y: y + TOP[p.id] }); break;
      case 'wall': case 'window': add(sol, { lx: 0, lz: 0, hx: 1.02, hz: .12, y0: y, y1: y + 2 }); break;
      case 'gable': add(sol, { lx: -.5, lz: 0, hx: .5, hz: .12, y0: y, y1: y + .9 }); add(sol, { lx: .5, lz: 0, hx: .52, hz: .12, y0: y, y1: y + 1.9 }); break;
      case 'sbase': add(sol, { lx: 0, lz: 0, hx: 1, hz: 1, y0: y, y1: y + 1.7 }); break; // lower than the block, so the doorstep stairs stay walkable
      case 'stakewall': add(sol, { lx: 0, lz: 0, hx: 1.02, hz: .17, y0: y, y1: y + 2.4 }); break;
      case 'beacon': add(sol, { lx: 0, lz: 0, hx: .95, hz: .95, y0: y, y1: y + 5.8 }); break;
      case 'archer': add(sol, { lx: 0, lz: 0, hx: .3, hz: .3, y0: y, y1: y + 1.8 }); break;
      case 'ward': add(sol, { lx: 0, lz: 0, hx: .4, hz: .3, y0: y, y1: y + 2 }); break;
      case 'merlon': add(sol, { lx: 0, lz: 0, hx: 1.02, hz: .19, y0: y, y1: y + .92 }); break;
      case 'spire': add(walk, { lx: 0, lz: 0, hx: 2.2, hz: 2.2, y: y + .14 }); break;
      case 'swindow': case 'swall': add(sol, { lx: 0, lz: 0, hx: 1.02, hz: .19, y0: y, y1: y + 2 }); break;
      case 'gate': case 'door': for (const sx of [-1, 1]) add(sol, { lx: sx * .875, lz: 0, hx: .13, hz: .14, y0: y, y1: y + 2.05 }); if (!p.open) add(sol, { lx: 0, lz: 0, hx: .75, hz: .08, y0: y, y1: y + 1.8, door: true }); break;
      case 'pillar': add(sol, { lx: 0, lz: 0, hx: .14, hz: .14, y0: y, y1: y + 2 }); break;
      case 'spillar': add(sol, { lx: 0, lz: 0, hx: .22, hz: .22, y0: y, y1: y + 2 }); break;
      case 'beam': add(sol, { lx: 0, lz: 0, hx: 1.02, hz: .13, y0: y, y1: y + .24 }); break;
      case 'roof': add(walk, { lx: 0, lz: 0, hx: 1.05, hz: 1.05, ramp: true, ya: y + .1, yb: y + 2.1 }); break;
      case 'stairs': add(walk, { lx: 0, lz: 0, hx: .95, hz: 1.02, ramp: true, ya: y + .02, yb: y + 2.02 }); break;
      case 'bench': add(sol, { lx: 0, lz: 0, hx: .92, hz: .42, y0: y, y1: y + .92 }); break;
      case 'bed': add(sol, { lx: 0, lz: 0, hx: .62, hz: 1.12, y0: y, y1: y + .5 }); break;
      case 'oven': add(sol, { lx: 0, lz: 0, hx: .88, hz: .74, y0: y, y1: y + 1.54 }); add(sol, { lx: 0, lz: 0, hx: .28, hz: .28, y0: y + 1.54, y1: y + 2 }); break;
      case 'chimney': add(sol, { lx: 0, lz: 0, hx: .29, hz: .29, y0: y, y1: y + 2 }); break;
      case 'lavka': add(sol, { lx: 0, lz: 0, hx: .9, hz: .22, y0: y, y1: y + .5, low: true }); break;
      case 'armchair': add(sol, { lx: 0, lz: 0, hx: .42, hz: .38, y0: y, y1: y + .56, low: true }); break;
      case 'wardrobe': add(sol, { lx: 0, lz: 0, hx: .68, hz: .3, y0: y, y1: y + 2 }); break;
      case 'bookshelf': add(sol, { lx: 0, lz: 0, hx: .65, hz: .19, y0: y, y1: y + 1.9 }); break;
      case 'wstand': add(sol, { lx: 0, lz: 0, hx: .4, hz: .24, y0: y, y1: y + 1.3, low: true }); break;
      case 'astand': add(sol, { lx: 0, lz: 0, hx: .32, hz: .24, y0: y, y1: y + 1.7, low: true }); break;
      case 'candlestick': add(sol, { lx: 0, lz: 0, hx: .14, hz: .14, y0: y, y1: y + 1.2, low: true }); break;
      case 'smelter': add(sol, { lx: 0, lz: 0, hx: .8, hz: .76, y0: y, y1: y + 2.2 }); break;
      case 'forge': add(sol, { lx: 0, lz: 0, hx: .78, hz: .62, y0: y, y1: y + .95 }); break;
      case 'halfwall': add(sol, { lx: 0, lz: 0, hx: 1.02, hz: .12, y0: y, y1: y + 1.04 }); break;
      case 'spikes': add(sol, { lx: 0, lz: 0, hx: 1.02, hz: .3, y0: y, y1: y + .9 }); break;
      case 'bell': for (const sx of [-.55, .55]) add(sol, { lx: sx, lz: 0, hx: .1, hz: .1, y0: y, y1: y + 2.2 }); break;
      case 'ballista': add(sol, { lx: 0, lz: 0, hx: .48, hz: .48, y0: y, y1: y + 1.1 }); break;
      case 'fence': add(sol, { lx: 0, lz: 0, hx: 1.02, hz: .1, y0: y, y1: y + 1.2 }); break;
      case 'trough': add(sol, { lx: 0, lz: 0, hx: .97, hz: .32, y0: y, y1: y + .72 }); break;
      case 'table': add(sol, { lx: 0, lz: 0, hx: .82, hz: .47, y0: y, y1: y + .9 }); break;
      case 'stool': add(sol, { lx: 0, lz: 0, hx: .27, hz: .27, y0: y, y1: y + .54, low: true }); break;
      case 'barrel': add(sol, { lx: 0, lz: 0, hx: .38, hz: .38, y0: y, y1: y + .9 }); break;
      case 'stall': add(sol, { lx: 0, lz: .25, hx: 1.2, hz: .5, y0: y, y1: y + .95 }); for (const x of [-1.1, 1.1]) add(sol, { lx: x, lz: -.7, hx: .08, hz: .08, y0: y, y1: y + 2.5 }); break;
      case 'shelf': add(sol, { lx: 0, lz: 0, hx: .8, hz: .2, y0: y, y1: y + 1.25 }); break;
      case 'brazier': add(sol, { lx: 0, lz: 0, hx: .4, hz: .4, y0: y, y1: y + 1.1, low: true }); break;
      case 'portal': for (const sx of [-1.1, 1.1]) add(sol, { lx: sx, lz: 0, hx: .24, hz: .24, y0: y, y1: y + 3 }); break;
      case 'chest': add(sol, { lx: 0, lz: 0, hx: .58, hz: .38, y0: y, y1: y + .8 }); break;
      case 'fire': add(sol, { lx: 0, lz: 0, hx: .55, hz: .55, y0: y, y1: y + .3, low: true }); break;
    }
    if (p.k && p.k !== 1) { const up = v => y + (v - y) * p.k; for (const o of sol) { o.y0 = up(o.y0); o.y1 = up(o.y1); } for (const w of walk) if (w.ramp) { w.ya = up(w.ya); w.yb = up(w.yb); } else w.y = up(w.y); }
    p.solids = sol; p.walks = walk;
  }
  const local = (o, x, z) => { const dx = x - o.cx, dz = z - o.cz, c = Math.cos(o.rot), s = Math.sin(o.rot); return [dx * c - dz * s, dx * s + dz * c]; };

  // Stones that belong to the world, not to the player: ruins, altars, barrows, tents. Same shape as pieces, so walking and standing on them just works.
  const statics = [], standing = s => !s.owner || s.owner.parent;
  const cells = new Map(), NONE = [], cellKey = (x, z) => Math.floor(x / 8) * 4096 + Math.floor(z / 8); // 8 m squares: only the stones nearby are looked at
  function addStatic(s, reach = 3.5) {
    statics.push(s); const ks = new Set(); for (const dx of [-reach, 0, reach]) for (const dz of [-reach, 0, reach]) ks.add(cellKey(s.x + dx, s.z + dz));
    for (const k of ks) { if (!cells.has(k)) cells.set(k, []); cells.get(k).push(s); }
  }
  const eachSolid = function* (x, z) { yield* pieces; for (const s of cells.get(cellKey(x, z)) || NONE) if (standing(s)) yield s; };
  function addStatics(g, { owner = null, extra = [] } = {}) {
    const put = (x, z, rot, hx, hz, y0, y1) => addStatic({ x: g.position.x + x, z: g.position.z + z, owner, walks: [], solids: [{ cx: g.position.x + x, cz: g.position.z + z, rot, hx, hz, y0: g.position.y + y0, y1: g.position.y + y1 }] });
    for (const o of g.children) {
      const q = o.geometry?.parameters, p = o.position; if (!q || o.material?.isMeshBasicMaterial) continue;
      if (o.geometry.type === 'BoxGeometry' && q.height > .1) put(p.x, p.z, o.rotation.y, q.width / 2, q.depth / 2, p.y - q.height / 2, p.y + q.height / 2);
      else if (o.geometry.type === 'CylinderGeometry' && o.rotation.z) put(p.x, p.z, o.rotation.y, q.height / 2, q.radiusTop, p.y - q.radiusTop, p.y + q.radiusTop); // a fallen column
    }
    for (const e of extra) put(...e);
  }
  // a round mound: a steep foot all around, walkable once you are on it
  function addMound(x, y, z, r, h) { addStatic({ x, z, dome: { r, h, y }, walks: [], solids: [] }, r + 1.5); }
  const domeY = (d, x, z) => { const k = Math.hypot(x - d.x, z - d.z) / d.dome.r; return k < 1 ? d.dome.y + d.dome.h * Math.sqrt(1 - k * k) : -1e9; };

  // highest walkable surface at (x,z) not more than `step` above py
  function supportY(x, z, py, step = .6) {
    let best = -1e9;
    for (const p of eachSolid(x, z)) {
      if (p.dome) { const y = domeY(p, x, z); if (y <= py + step && y > best) best = y; continue; }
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
  function collide(pos, rad, h = 1.5) { // a bit less than the hero: heads must not catch on the wall above a door while coming down the stairs
    for (const p of eachSolid(pos.x, pos.z)) {
      if (p.dome) { const dx = pos.x - p.x, dz = pos.z - p.z, d = Math.hypot(dx, dz), mn = p.dome.r * .93 + rad; if (d < mn && d > 1e-3 && pos.y < p.dome.y + p.dome.h * .3) { pos.x = p.x + dx / d * mn; pos.z = p.z + dz / d * mn; } continue; }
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
  // Where something flying from a to b meets a wall, a floor, a roof or a stone (null = the way is clear).
  // Low things let it pass, and so does the opening of a window. What it starts inside of does not count.
  const inSolid = (p, o, x, y, z) => { if (o.low || y < o.y0 || y > o.y1 + (o.door ? .25 : 0)) return false; const [lx, lz] = local(o, x, z); if (Math.abs(lx) > o.hx || Math.abs(lz) > o.hz) return false; const h = (y - o.y0) / (o.y1 - o.y0); return !(WINDOWS.has(p.id) && Math.abs(lx) < .42 && h > .38 && h < .78); };
  const inSlab = (w, x, y, z) => { const [lx, lz] = local(w, x, z); if (Math.abs(lx) > w.hx || Math.abs(lz) > w.hz) return false; const top = w.ramp ? w.ya + (w.yb - w.ya) * (w.hz - lz) / (2 * w.hz) : w.y; return y < top && y > top - .24; };
  const WINDOWS = new Set(['window', 'swindow']);
  function wallHit(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dy, dz), n = Math.max(1, Math.ceil(L / .1)), mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, R = L / 2 + 3, near = pieces.filter(p => (p.solids.length || p.walks.length) && Math.abs(p.x - mx) < R && Math.abs(p.z - mz) < R), stones = new Set();
    for (let k = 0; k <= Math.ceil(L / 4); k++) { const t = Math.min(1, k * 4 / (L || 1)); for (const s of cells.get(cellKey(a.x + dx * t, a.z + dz * t)) || NONE) if (standing(s)) stones.add(s); }
    const parts = []; for (const p of [...near, ...stones]) { if (p.dome) parts.push((x, y, z) => y < domeY(p, x, z)); for (const o of p.solids) parts.push((x, y, z) => inSolid(p, o, x, y, z)); for (const w of p.walks) parts.push((x, y, z) => inSlab(w, x, y, z)); }
    if (!parts.length) return null; const solid = parts.filter(f => !f(a.x, a.y, a.z));
    for (let i = 1; i <= n; i++) { const t = i / n, x = a.x + dx * t, y = a.y + dy * t, z = a.z + dz * t; if (solid.some(f => f(x, y, z))) { const q = (i - 1) / n; return new THREE.Vector3(a.x + dx * q, a.y + dy * q, a.z + dz * q); } }
    return null;
  }
  // is there a roof/floor above this point? (shelter)
  function sheltered(x, y, z) {
    for (const p of pieces) {
      if (p.id === 'tent' && Math.hypot(p.x - x, p.z - z) < 1.6 && Math.abs(p.y - y) < 1.6) return true;
      if (Math.abs(p.x - x) > 2.4 || Math.abs(p.z - z) > 2.4) continue;
      if (!['roof', 'floor', 'sfloor', 'spire'].includes(p.id) || p.y < y + 1) continue;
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
    if (p.id === 'roof' || p.id === 'gable') return q.id === 'roof' || q.id === 'gable' ? .04 : .06; // rafters carry each other: a wide roof must not cave in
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
  // Same-looking parts of the whole base are drawn together (one draw call per part and 48 m square), so big bases stay fast.
  // The single meshes stay in the scene, hidden: aiming and the camera still use them.
  const batches = new THREE.Group(); scene.add(batches); let batchDirty = true;
  // Neighbouring rugs that make a rectangle become one big rug: every piece shows its part of the common pattern.
  let rugDirty = false;
  function weaveRugs() {
    rugDirty = false; const rugs = pieces.filter(p => p.id === 'rug'), at = (x, y, z) => rugs.find(p => Math.abs(p.x - x) < .1 && Math.abs(p.z - z) < .1 && Math.abs(p.y - y) < .08);
    const wall = (a, b) => pieces.some(q => (WALLS.has(q.id) || q.id === 'halfwall') && Math.abs(q.x - (a.x + b.x) / 2) < .2 && Math.abs(q.z - (a.z + b.z) / 2) < .2 && q.y < a.y + .5 && q.top > a.y + .3);
    const left = new Set(rugs), rect = (p, n, m) => { // n x m rugs from the corner p, or null
      const out = []; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const q = at(p.x + i * 2, p.y, p.z + j * 2); if (!q || !left.has(q) || i && wall(q, out[out.length - 1]) || j && wall(q, out[out.length - n])) return null; out.push(q); } return out; };
    while (left.size) { // the largest rectangle first
      let best = null, bn = 1, bm = 1;
      for (const p of left) for (let n = 1; n <= 8 && rect(p, n, 1); n++) for (let m = 1; m <= 8; m++) { const c = rect(p, n, m); if (!c) break; if (!best || c.length > best.length) { best = c; bn = n; bm = m; } }
      best.forEach((p, k) => { left.delete(p); const key = best.length < 2 ? '' : [bn, bm, k].join(); if ((p.rug || '') !== key) { p.rug = key; rugMesh(p, bn, bm, k % bn, Math.floor(k / bn)); } });
    }
  }
  function rugMesh(p, n, m, i, j) {
    const g = p.g; g.clear();
    if (n * m < 2) for (const o of [...makePieceMesh('rug').children]) g.add(o);
    else {
      const own = new THREE.Group(); own.rotation.y = -p.rot; g.add(own); const part = (inset, k, len) => { const a = Math.max(-1, inset - 1 - k * 2), b = Math.min(1, len * 2 - inset - 1 - k * 2); return b - a > .01 ? [a, b] : null; };
      const lines = [[.1, 0], [.26, 1], [.4, 2], ...(Math.min(n, m) > 1 ? [[.95, 1], [1.05, 0], [1.6, 2]] : [])]; // distance from the edge, colour
      lines.forEach(([d, c], l) => { const x = part(d, i, n), z = part(d, j, m); if (x && z) bx(own, x[1] - x[0], .03 + l * .003, z[1] - z[0], RUG[c], (x[0] + x[1]) / 2, .02 + l * .002, (z[0] + z[1]) / 2); });
    }
    g.traverse(o => { if (o.isMesh) o.userData.base = o.material; }); g.updateMatrixWorld(true); computeBox(p); stabilityDirty = true; if (showIntegrity) applyTint();
  }
  function batch() {
    if (rugDirty) weaveRugs();
    if (!batchDirty) return; batchDirty = false;
    for (const b of batches.children) b.dispose(); batches.clear();
    const by = new Map();
    for (const p of pieces) if (MERGE.has(p.id)) for (const o of p.g.children) {
      if (!o.isMesh) continue; const k = o.geometry.uuid + o.material.uuid + Math.floor(p.x / 48) + ',' + Math.floor(p.z / 48);
      if (!by.has(k)) by.set(k, []); by.get(k).push(o);
    }
    for (const l of by.values()) {
      const one = l.length < 2; for (const o of l) o.visible = one; if (one) continue;
      const im = new THREE.InstancedMesh(l[0].geometry, l[0].material, l.length); im.castShadow = im.receiveShadow = true;
      l.forEach((o, i) => { o.updateWorldMatrix(true, false); im.setMatrixAt(i, o.matrixWorld); }); im.computeBoundingSphere(); batches.add(im);
    }
  }
  function applyTint() {
    batchDirty = true;
    for (const p of pieces) p.g.traverse(o => {
      if (!o.isMesh || !o.userData.base) return;
      const base = p.hp < p.maxHp * .6 ? worn(o.userData.base) : o.userData.base;
      o.material = showIntegrity && PIECES.find(d => d.id === p.id).mat !== 'prop' ? tinted(base, level(p.support)) : base;
    });
  }
  function setIntegrityView(on) { showIntegrity = on; applyTint(); }

  // ---------- add / remove ----------
  const CUTS = new Set(['floor', 'sfloor', 'sbase', 'bench', 'bed', 'forge', 'smelter', 'oven', 'fire', 'firepit', 'ward', 'stairs']);
  function add(id, x, y, z, rot, extra = {}) {
    const g = makePieceMesh(id, null, id === 'painting' ? Math.imul(Math.round(x * 4) * 73856093 ^ Math.round(z * 4) * 19349663 ^ Math.round(y * 2) * 83492791, 0x9E3779B1) >>> 30 : 0);
    g.position.set(x, y, z); g.rotation.y = rot;
    g.traverse(o => { if (o.isMesh) o.userData.base = o.material; });
    const k = STRETCH.has(id) || id === 'chimney' ? extra.k || 1 : 1; g.scale.y = k;
    group.add(g); g.updateMatrixWorld(true);
    const p = { id, g, x, y, z, rot, open: false, ...extra, k, rug: '' };
    p.uid ||= Math.random().toString(36).slice(2, 10); // stable id for co-op sync
    p.top = y + TOP[id] * k;
    p.maxHp = PIECES.find(d => d.id === id)?.hp || PIECE_HP[PIECES.find(d => d.id === id)?.mat] || 60; if (p.hp == null) p.hp = p.maxHp;
    g.userData.piece = p;
    colliders(p); computeBox(p); drapePiece(p);
    if (p.open) setDoor(p, true);
    pieces.push(p); batchDirty = true; if (id === 'rug' || WALLS.has(id)) rugDirty = true;
    stabilityDirty = true;
    if (CUTS.has(id) && y - world.groundY(x, z) < 1.2) { p.cut = true; world.clearGrass(x, z, 1.15); }
    return p;
  }
  function remove(p) {
    const i = pieces.indexOf(p); if (i < 0) return;
    pieces.splice(i, 1); group.remove(p.g); stabilityDirty = batchDirty = true; if (p.id === 'rug' || WALLS.has(p.id)) rugDirty = true;
    if (p.cut) world.clearGrass(p.x, p.z, 1.15, -1);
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

  // what else would come down if p was destroyed (nothing is changed)
  function wouldFall(p) {
    let list = pieces.filter(q => q !== p); const fallen = [];
    for (;;) {
      solveStability(list);
      const dead = list.filter(q => !q.ground && q.support < .05 && PIECES.find(d => d.id === q.id).mat !== 'prop');
      if (!dead.length) break;
      fallen.push(...dead); list = list.filter(q => !dead.includes(q));
    }
    solveStability(pieces);
    return fallen;
  }

  // ---------- aiming & placement ----------
  const tv = new THREE.Vector3();
  function aim(camera, player, maxDist = 14, fallback = false) {
    ray.setFromCamera({ x: 0, y: 0 }, camera); ray.far = 32;
    const hits = ray.intersectObjects(group.children, true);
    let best = null;
    for (const h of hits) { if (h.point.distanceTo(player.pos) < maxDist) { best = h; break; } }
    // terrain march
    const o = ray.ray.origin, d = ray.ray.direction;
    let tHit = null;
    for (let t = 1; t < ray.far; t += .25) {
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
    if (fallback) { // looking at the sky or too far away: put it on the ground in front of the hero
      const l = Math.hypot(d.x, d.z) || 1, x = player.pos.x + d.x / l * 6, z = player.pos.z + d.z / l * 6;
      return { point: new THREE.Vector3(x, world.groundY(x, z), z), piece: null, normal: new THREE.Vector3(0, 1, 0) };
    }
    return null;
  }
  const up1 = new THREE.Raycaster(), UP = new THREE.Vector3(0, 1, 0);
  const gc = v => (Math.floor(v / 2) + .5) * 2, gl = v => Math.round(v / 2) * 2;
  // A roof slope turns by itself: its low edge goes over the wall below, in line with the slopes next to it.
  function roofRot(x, y, z, px, pz) {
    let best = null, bd = 1e9;
    for (let r = 0; r < 4; r++) {
      const dx = [0, 1, 0, -1][r], dz = [1, 0, -1, 0][r];
      let sc = Math.hypot(x + dx - px, z + dz - pz); // the side you point at
      for (const p of pieces) {
        if (Math.abs(p.x - x) > 2.1 || Math.abs(p.z - z) > 2.1) continue;
        if (SNAP[p.id] === 'edge' && Math.abs(p.top - y) < .4 && Math.abs(p.x - x - dx) < .1 && Math.abs(p.z - z - dz) < .1) sc -= 3;
        if (p.id === 'roof' && Math.abs(p.y - y) < .1 && (Math.round(p.rot / (Math.PI / 2)) & 3) === r && Math.abs((p.x - x) * dx + (p.z - z) * dz) < .1) sc -= 4;
      }
      if (sc < bd) { bd = sc; best = r; }
    }
    return best * Math.PI / 2;
  }
  // ---------- one level for the whole house ----------
  const FLOORS = new Set(['floor', 'sfloor']), WALLS = new Set(['wall', 'window', 'door', 'swall', 'swindow']), POSTS = new Set(['pillar', 'spillar']);
  const low = p => p.y - world.groundY(p.x, p.z) < 1.1; // stands on the ground, not on an upper storey
  const held = () => pieces.filter(p => low(p) && !['fence', 'spikes', 'torch', 'stakewall'].includes(p.id)).map(p => ({ x: p.x, z: p.z, y: p.y + (FLOORS.has(p.id) ? .05 : 0) }));
  const buried = () => world.floorCuts(pieces.filter(p => FLOORS.has(p.id) && low(p)).map(p => ({ x: p.x, z: p.z, y: p.y + .05 }))); // where the ground covers a floor
  // the level of the house next to this spot: its ground floor, or the foot of its walls when it has no floor
  function baseNear(x, z, y) {
    let best = null, bd = 6.1;
    for (const p of pieces) {
      const fl = FLOORS.has(p.id); if (!fl && !WALLS.has(p.id) && !POSTS.has(p.id) || !low(p)) continue;
      const d = Math.max(Math.abs(p.x - x), Math.abs(p.z - z)) + (fl ? 0 : 2); if (d >= bd || Math.abs(p.y - y) > 2.6) continue;
      if (!fl && pieces.some(q => FLOORS.has(q.id) && low(q) && Math.abs(q.x - p.x) < 1.1 && Math.abs(q.z - p.z) < 1.1)) continue; // that wall stands on a floor: ask the floor
      bd = d; best = { floor: fl, y: p.y, top: p.top };
    }
    return best;
  }
  // A gable roof over all the walls of one storey: slopes from both long sides, closed ends, a flat ridge when the width is odd.
  let roofMemo = null;
  function roofPlan(a) {
    const no = why => ({ id: 'autoroof', x: a.point.x, y: a.point.y, z: a.point.z, rot: 0, parts: [], cost: {}, why });
    const isWall = p => WALLS.has(p.id), dist = p => Math.hypot(p.x - a.point.x, p.z - a.point.z) + Math.abs(p.top - a.point.y) * .5;
    let w0 = a.piece && isWall(a.piece) ? a.piece : null, bd = 7;
    if (!w0) for (const p of pieces) if (isWall(p)) { const d = dist(p); if (d < bd) { bd = d; w0 = p; } }
    if (!w0) return no('Наведи на стіну хати');
    for (let up = true; up;) { up = false; for (const p of pieces) if (isWall(p) && Math.abs(p.y - w0.top) < .6 && Math.abs(p.x - w0.x) < 2.1 && Math.abs(p.z - w0.z) < 2.1) { w0 = p; up = true; break; } } // the top storey
    if (roofMemo && roofMemo.w0 === w0 && roofMemo.n === pieces.length && performance.now() - roofMemo.t < 400) return roofMemo.pl; // the same house as a moment ago
    const set = new Set([w0]), q = [w0];
    while (q.length) { const c = q.pop(); for (const p of pieces) if (isWall(p) && !set.has(p) && Math.abs(p.top - w0.top) < .7 && Math.abs(p.x - c.x) < 2.1 && Math.abs(p.z - c.z) < 2.1) { set.add(p); q.push(p); } }
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, y = 1e9;
    for (const p of set) { const along = Math.round(p.rot / (Math.PI / 2)) & 1; x0 = Math.min(x0, p.x - (along ? 0 : 1)); x1 = Math.max(x1, p.x + (along ? 0 : 1)); z0 = Math.min(z0, p.z - (along ? 1 : 0)); z1 = Math.max(z1, p.z + (along ? 1 : 0)); y = Math.min(y, p.top); }
    let W = Math.round((x1 - x0) / 2), L = Math.round((z1 - z0) / 2); if (!W || !L) return no('Спершу обведи хату стінами з усіх боків');
    const turned = W > L; if (turned) [W, L] = [L, W];
    if (W > 10 || L > 20) return no(`Завелика хата (${W * 2}×${L * 2} м): дах кладеться до 20×40 м`);
    const P = [], h = Math.min(4, W >> 1), flat = W - h * 2, // very wide halls get a flat ridge instead of a mountain
      X = i => (i - (W - 1) / 2) * 2;
    for (let j = 0; j < L; j++) { const z = (j - (L - 1) / 2) * 2; for (let k = 0; k < h; k++) P.push(['roof', X(k), z, k * 2, 3], ['roof', X(W - 1 - k), z, k * 2, 1]); for (let i = 0; i < flat; i++) P.push(['floor', X(h + i), z, h * 2, 0]); }
    for (const z of [-L, L]) { for (let k = 0; k < h; k++) for (const [x, r] of [[X(k), 0], [X(W - 1 - k), 2]]) { for (let j = 0; j < k; j++) P.push(['wall', x, z, j * 2, 0]); P.push(['gable', x, z, k * 2, r]); } for (let i = 0; i < flat; i++) for (let j = 0; j < h; j++) P.push([j === h - 1 ? 'window' : 'wall', X(h + i), z, j * 2, 0]); }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, near = (u, v) => Math.abs(u - v) < .1;
    const all = P.map(([id, x, z, up, r]) => ({ id, x: turned ? cx + z : cx + x, z: turned ? cz - x : cz + z, y: y + up, rot: ((r + (turned ? 1 : 0)) & 3) * Math.PI / 2 }));
    const drop = pieces.filter(p => (p.id === 'roof' || p.id === 'gable') && p.x > x0 - .1 && p.x < x1 + .1 && p.z > z0 - .1 && p.z < z1 + .1 && p.y > y - .7 && p.y < y + h * 2 + .7);
    const parts = all.filter(q => !pieces.some(p => !drop.includes(p) && p.id === q.id && near(p.x, q.x) && near(p.y, q.y) && near(p.z, q.z)));
    const cost = {}, count = (id, s) => { const c = PIECES.find(d => d.id === id).cost; for (const k in c) cost[k] = (cost[k] || 0) + c[k] * s; };
    for (const q of parts) count(q.id, 1); for (const p of drop) count(p.id, -1); for (const k in cost) if (cost[k] <= 0) delete cost[k]; // the old slopes pay for a part of the new roof
    const same = drop.length && drop.length === parts.length && parts.every(q => drop.some(p => p.id === q.id && near(p.x, q.x) && near(p.y, q.y) && near(p.z, q.z)));
    const pl = { id: 'autoroof', x: cx, y, z: cz, rot: 0, parts: same ? [] : parts, drop, cost, why: same ? 'Дах уже стоїть' : null };
    roofMemo = { w0, n: pieces.length, t: performance.now(), pl }; return pl;
  }
  // the height of the walls next to a new piece on the same storey, or tall rooms when it starts a new house
  function heightFor(pl) {
    let k = TALL, bd = 7;
    for (const p of pieces) if (STRETCH.has(p.id) && Math.abs(p.y - pl.y) < 1) { const d = Math.hypot(p.x - pl.x, p.z - pl.z); if (d < bd) { bd = d; k = p.k; } }
    return k;
  }
  // Make a finished storey taller (or low again): its walls, windows, doors and stairs stretch, everything above moves.
  function raisePlan(a) {
    const no = why => ({ id: 'raise', x: a.point.x, y: a.point.y, z: a.point.z, rot: 0, moves: [], cost: {}, why });
    let w = a.piece && WALLS.has(a.piece.id) ? a.piece : null, bd = 5; if (!w) for (const p of pieces) if (WALLS.has(p.id)) { const d = Math.hypot(p.x - a.point.x, p.y + 1 - a.point.y, p.z - a.point.z); if (d < bd) { bd = d; w = p; } }
    if (!w) return no('Наведи на стіну поверху');
    if (raiseMemo && raiseMemo.w === w && raiseMemo.n === pieces.length && performance.now() - raiseMemo.t < 500) return raiseMemo.pl;
    const all = structureOf(w).filter(p => p.box), k = w.k > 1.1 ? 1 : TALL, up = 2 * (k - w.k); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    const st = all.filter(p => STRETCH.has(p.id) && Math.abs(p.y - w.y) < .8); for (const p of st) { x0 = Math.min(x0, p.box.min.x); x1 = Math.max(x1, p.box.max.x); z0 = Math.min(z0, p.box.min.z); z1 = Math.max(z1, p.box.max.z); }
    const inside = p => p.x > x0 - 2.2 && p.x < x1 + 2.2 && p.z > z0 - 2.2 && p.z < z1 + 2.2, tops = st.filter(p => WALLS.has(p.id)).map(p => p.top), low = Math.min(...tops), known = new Set(all), moves = [];
    for (const p of pieces) if (st.includes(p)) moves.push([p, p.y, k]); else if ((known.has(p) || inside(p) && PIECES.find(d => d.id === p.id).mat === 'prop') && inside(p) && p.y > low - .35) moves.push([p, p.y + up, p.k]);
    const pl = { id: 'raise', x: (x0 + x1) / 2, y: w.y, z: (z0 + z1) / 2, rot: 0, moves, cost: k > 1 ? { wood: Math.ceil(st.length / 2) } : {}, up: k > 1, box: [x0, x1, z0, z1, w.y, low + up] };
    raiseMemo = { w, n: pieces.length, t: performance.now(), pl }; return pl;
  }
  let raiseMemo = null;
  function applyMoves(moves) { // the pieces are placed anew with everything they hold; returns the way back
    const back = moves.map(([p]) => [p.uid, p.y, p.k]), next = moves.map(([p, y, k]) => { const { id, x, y: oldY, z, rot, g, box, solids, walks, nb, top, ground, support, cut, _nk, _ci, _stg, ...rest } = p; return [p, id, x, y, z, rot, { ...rest, k }]; });
    for (const [p] of next) api.remove(p); for (const [, id, x, y, z, rot, ex] of next) api.add(id, x, y, z, rot, ex);
    return back;
  }
  // Wood becomes stone in its place: one piece, or the whole house. A stone floor is thicker, so it goes down a little and everything on it keeps its height.
  const TO_STONE = { floor: 'sfloor', wall: 'swall', window: 'swindow', pillar: 'spillar' };
  let stoneMemo = null;
  function stonePlan(a, whole) {
    const no = why => ({ id: 'stonify', x: a.point.x, y: a.point.y, z: a.point.z, rot: 0, parts: [], swap: [], cost: {}, why }), w = a.piece;
    if (!w) return no('Наведи на дерев\'яну підлогу, стіну, вікно чи стовп');
    if (stoneMemo && stoneMemo.w === w && stoneMemo.whole === whole && stoneMemo.n === pieces.length && performance.now() - stoneMemo.t < 1500) return stoneMemo.pl;
    const done = pl => { stoneMemo = { w, whole, n: pieces.length, t: performance.now(), pl }; return pl; };
    if (!whole && !TO_STONE[w.id]) return done(no(w.id.startsWith('s') && Object.values(TO_STONE).includes(w.id) ? 'Це вже камінь' : 'Каменем стають підлога, стіни, вікна й стовпи'));
    const ridge = p => p.id === 'floor' && pieces.some(q => q.id === 'roof' && Math.abs(q.top - p.y) < .3 && Math.abs(q.x - p.x) + Math.abs(q.z - p.z) < 4.1); // the flat top of a roof stays light
    let set = (whole ? structureOf(w) : [w]).filter(p => TO_STONE[p.id] && !(whole && ridge(p))); if (!set.length) return done(no('Тут уже все кам\'яне'));
    const made = new Map(set.map(p => { const id = TO_STONE[p.id], q = { id, x: p.x, y: p.id === 'floor' ? p.top - TOP.sfloor : p.y, z: p.z, rot: p.rot, k: p.k, old: p, g: makePieceMesh(id, ghostOk) }; q.g.position.set(q.x, q.y, q.z); q.g.rotation.y = q.rot; q.g.scale.y = q.k; q.g.updateMatrixWorld(true); computeBox(q); return [p, q]; }));
    // stone is heavy: a floor far from the walls would fall, so such pieces stay wooden
    solveStability(pieces); const loose = new Set(pieces.filter(p => !p.ground && p.support < .05)); let ok = false; // what hung in the air before is not our business
    for (let i = 0; i < 12 && set.length; i++) {
      const list = pieces.map(p => set.includes(p) ? made.get(p) : p); solveStability(list);
      const fall = list.filter(q => !q.ground && q.support < .05 && PIECES.find(d => d.id === q.id).mat !== 'prop' && !loose.has(q.old || q)); if (!fall.length) { ok = true; break; }
      const bad = new Set(); for (const q of fall) { if (q.old) bad.add(q.old); for (const n of q.nb) if (n.old && n.id === 'sfloor') bad.add(n.old); }
      if (!bad.size) break; set = set.filter(p => !bad.has(p));
    }
    solveStability(pieces);
    if (!ok || !set.length) return done(no('Камінь тут не втримається: потрібна опора знизу'));
    const swap = set.map(p => made.get(p)), cost = {}, back = {}; let wood = 0;
    for (const q of swap) { const c = PIECES.find(d => d.id === q.id).cost; for (const k in c) cost[k] = (cost[k] || 0) + c[k]; wood += PIECES.find(d => d.id === q.old.id).cost.wood || 0; }
    if (wood > 1) back.wood = Math.floor(wood / 2);
    return done({ id: 'stonify', x: w.x, y: w.y, z: w.z, rot: 0, swap, parts: swap.map(({ id, x, y, z, rot, k }) => ({ id, x, y, z, rot, k })), cost, refund: back });
  }
  function applySwap(list) { // [piece, what it becomes]; returns [new piece, what it was]
    const next = list.filter(([p]) => pieces.includes(p)).map(([p, q]) => [p, q, p.hp / p.maxHp]);
    for (const [p] of next) api.remove(p);
    return next.map(([p, q, hp]) => { const was = { id: p.id, x: p.x, y: p.y, z: p.z, rot: p.rot, k: p.k }; const n = api.add(q.id, q.x, q.y, q.z, q.rot, { k: q.k }); n.hp = Math.max(1, n.maxHp * hp); return [n, was]; });
  }
  const movesBack = back => back.map(([u, y, k]) => [pieces.find(p => p.uid === u), y, k]).filter(m => m[0]);
  function plan(id, rotIdx, camera, player, auto = true, whole = false) {
    if (id === 'stonify') return stonePlan(aim(camera, player, 18, true), whole);
    if (id === 'raise') return raisePlan(aim(camera, player, 18, true));
    const pl = plan0(id, rotIdx, camera, player, auto); if (pl && STRETCH.has(id)) pl.k = heightFor(pl); return pl;
  }
  function plan0(id, rotIdx, camera, player, auto = true) {
    if (id === 'autoroof') return roofPlan(aim(camera, player, 18, true));
    if (id === 'level') { // flat ground at the height of your feet
      const a = aim(camera, player, 14, true), x = gl(a.point.x), z = gl(a.point.z), y = +world.groundY(player.pos.x, player.pos.z).toFixed(2);
      return { id, x, y, z, rot: 0, tool: true, edits: world.levelPlan(x, z, 2, 2, y, held(), 4) };
    }
    const pl = place(id, rotIdx, camera, player, auto); if (!pl) return null;
    const fl = FLOORS.has(id), pf = PREFABS[id]; pl.edits = null;
    if (pf) { // the ground under a ready house becomes flat at its average height, so it needs no stilts and no steep doorstep
      if (pf.parts.every(p => p.g)) return pl;
      const ri = rotIdx & 3, hw = (ri % 2 ? pf.l : pf.w) + .6, hl = (ri % 2 ? pf.w : pf.l) + .6, hs = footprint(id, ri).map(([u, v]) => world.groundY(pl.x + u, pl.z + v)), y = Math.max(.6, hs.reduce((a, b) => a + b, 0) / hs.length);
      const e = world.levelPlan(pl.x, pl.z, hw, hl, y, held()); if (e) { pl.edits = e; pl.y = y - .05; }
      return pl;
    }
    if (!fl && !WALLS.has(id) && !POSTS.has(id) || pl.y - world.groundY(pl.x, pl.z) > 1.4) { // upper storeys: the same height as the floor beside it
      if (fl || id === 'roof') { let bd = 1.0; for (const p of pieces) if ((fl ? FLOORS.has(p.id) : p.id === 'roof') && Math.abs(p.x - pl.x) + Math.abs(p.z - pl.z) < 2.1 && Math.abs(p.y - pl.y) < bd) { bd = Math.abs(p.y - pl.y); pl.y = fl ? p.top - TOP[id] : p.y; } }
      return pl;
    }
    const b = pl.onTop ? null : baseNear(pl.x, pl.z, pl.y);
    if (b) pl.y = fl ? b.floor ? b.top - TOP[id] : b.y : b.floor ? b.top : b.y;
    if (fl || b && !b.floor || !b && WALLS.has(id)) { const g = pl.y + (fl ? .05 : .1), e = world.levelPlan(pl.x, pl.z, 1, 1, g, held()); if (e) pl.edits = e; }
    else if (b?.floor) { const e = world.levelPlan(pl.x, pl.z, 1, 1, b.y + .05, held()); if (e) pl.edits = e; }
    return pl;
  }
  // the top of the stack that stands on this stove or flue
  function flueTop(p) { for (let i = 0; i < 40; i++) { const up = pieces.find(q => q.id === 'chimney' && Math.abs(q.x - p.x) < .1 && Math.abs(q.z - p.z) < .1 && Math.abs(q.y - p.top) < .15); if (!up) break; p = up; } return p; }
  function place(id, rotIdx, camera, player, auto) {
    const a = aim(camera, player, 14, true); if (!a) return null;
    const rot = rotIdx * Math.PI / 2, mode = PREFABS[id] ? 'prefab' : SNAP[id];
    let px = a.point.x, pz = a.point.z;
    if (id === 'chimney') { // always goes on the stove or on the flue below it, wherever along the stack you look
      let c = null, bd = 1.3; for (const p of pieces) if (p.id === 'oven' || p.id === 'chimney') { const d = a.piece === p ? 0 : Math.hypot(p.x - px, p.z - pz); if (d < bd) { bd = d; c = p; } }
      if (c) { // a gap between two parts of the flue is closed first (a shorter section if need be), through any floor; then it grows up
        const col = pieces.filter(p => (p.id === 'oven' || p.id === 'chimney') && Math.abs(p.x - c.x) < .1 && Math.abs(p.z - c.z) < .1).sort((p, q) => p.y - q.y); let y = col[0].top, k = 1;
        for (const q of col.slice(1)) { const gap = q.y - y; if (gap > .1) { if (gap < 2.3) k = gap / 2; break; } y = Math.max(y, q.top); }
        return { id, x: c.x, y, z: c.z, k, onTop: true, rot: 0 };
      }
    }
    if (id === 'chandelier') { // under the ceiling: over the spot you look at, or right where you look at the ceiling itself
      const x = Math.round(px * 4) / 4, z = Math.round(pz * 4) / 4, roofs = pieces.filter(p => (FLOORS.has(p.id) || p.id === 'roof' || p.id === 'beam') && Math.abs(p.x - x) < 2.2 && Math.abs(p.z - z) < 2.2).map(p => p.g);
      const y0 = a.normal.y < -.3 && a.piece ? a.point.y - .5 : Math.max(a.point.y, a.piece && a.normal.y < .5 ? a.piece.y : -1e9) + .6; up1.set(tv.set(x, y0, z), UP); up1.far = 9; const h = up1.intersectObjects(roofs, true)[0];
      return { id, x, y: h ? h.point.y - TOP.chandelier + .02 : a.point.y, z, rot, hang: !!h };
    }
    if ((id === 'painting' || id === 'tapestry' || id === 'trophy') && a.piece && Math.abs(a.normal.y) < .5) { // hangs flat on the wall face, looking away from it
      const q = Math.round(Math.atan2(a.normal.x, a.normal.z) / (Math.PI / 2)) & 3, sd = [[0, 1], [1, 0], [0, -1], [-1, 0]][q];
      return { id, x: sd[0] ? px + sd[0] * .04 : Math.round(px * 4) / 4, y: id === 'painting' ? Math.max(a.piece.y - .4, Math.min(a.piece.top - 1.95, Math.round((a.point.y - 1.5) * 4) / 4)) : a.piece.y, z: sd[1] ? pz + sd[1] * .04 : Math.round(pz * 4) / 4, rot: q * Math.PI / 2, wall: true };
    }
    // The piece takes the height of what you look at: a wall goes on top of a wall, a floor or a roof on the storey above.
    const cellId = mode === 'cell' && (FLOORS.has(id) || id === 'roof'), tall = a.piece && a.piece.top - a.piece.y > 1.8 && !cellId === (mode === 'edge' || mode === 'vertex'); let up = null;
    if (tall && a.normal.y < .5 && (WALLS.has(a.piece.id) || POSTS.has(a.piece.id)) && (mode === 'edge' && WALLS.has(a.piece.id) || mode === 'vertex' && POSTS.has(a.piece.id) || cellId && a.point.y > (a.piece.y + a.piece.top) / 2)) {
      up = a.piece.top;
      if (cellId) { // which side of the wall: over the room first, then outwards
        const at = k => [gc(px + a.normal.x * k), gc(pz + a.normal.z * k)], has = (c, y0, y1) => pieces.some(p => (FLOORS.has(p.id) || p.id === 'roof') && Math.abs(p.x - c[0]) < .1 && Math.abs(p.z - c[1]) < .1 && p.y > y0 && p.y < y1);
        const far = at(-.5), near = at(.5), free = c => !has(c, up - .4, up + .4), room = c => has(c, a.piece.y - .6, up - .5), c = free(far) && (room(far) || !room(near) || !free(near)) ? far : near; px = c[0]; pz = c[1];
      }
    } else if (cellId && a.piece && a.normal.y >= .5 && FLOORS.has(a.piece.id)) { // looking at a floor over the walls: the ceiling of that room
      const o = camera.position, dy = a.point.y - o.y; let bt = 1;
      for (const p of pieces) if ((WALLS.has(p.id) || FLOORS.has(p.id)) && p.top > a.point.y + 1.5 && p.top < o.y - .1) {
        const t = (p.top - o.y) / dy, x = o.x + (a.point.x - o.x) * t, z = o.z + (a.point.z - o.z) * t; if (t < bt && Math.abs(p.x - gc(x)) < 2.1 && Math.abs(p.z - gc(z)) < 2.1 && Math.hypot(x - player.pos.x, z - player.pos.z) < 14) { bt = t; up = FLOORS.has(p.id) ? p.y : p.top; px = x; pz = z; }
      }
    }
    if (up === null && a.piece && a.normal.y < .5) { px += a.normal.x * .5; pz += a.normal.z * .5; }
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
    if (up !== null) y = up; else if (a.piece && a.normal.y >= .5) y = a.point.y;
    else if (a.piece) y = a.piece.y;
    else {
      if (mode === 'cell' && !['bench', 'bed', 'forge', 'smelter', 'oven', 'table'].includes(id)) y = Math.max(...[[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]].map(([u, v]) => world.groundY(x + u, z + v))) - .05;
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
    return { id, x, y, z, onTop: up !== null || !!a.piece && a.normal.y >= .5 && !FLOORS.has(a.piece.id), rot: mode === 'edge' ? rot2 : id === 'roof' && auto ? roofRot(x, y, z, a.point.x, a.point.z) : rot };
  }
  function validate(pl, canPay, hasBench) {
    if (!pl) return { ok: false, why: 'Наведи на землю або будову' };
    const def = PIECES.find(d => d.id === pl.id);
    if (pl.tool) return !pl.edits ? { ok: false, why: 'Тут не вирівняти: надто високо, вода або руїни' } : pl.edits.length ? { ok: true } : { ok: false, why: 'Тут уже рівно' };
    if (pl.moves && !pl.moves.length) return { ok: false, why: pl.why };
    if (pl.parts && !pl.parts.length) return { ok: false, why: pl.why };
    if (!canPay(pl.swap ? pl.cost : def.cost)) return { ok: false, why: 'Бракує ресурсів' };
    if (pl.id === 'sapling') {
      if (Math.abs(pl.y - world.groundY(pl.x, pl.z)) > .3 || pieces.some(p => Math.abs(p.x - pl.x) < 1.9 && Math.abs(p.z - pl.z) < 1.9)) return { ok: false, why: 'Саджай у землю, подалі від будови' };
      if (world.groundY(pl.x, pl.z) < .9) return { ok: false, why: 'Тут надто мокро для дерева' };
      return world.query(pl.x, pl.z, 3, []).some(r => (r.young || r.r > .2) && Math.hypot(r.x - pl.x, r.z - pl.z) < 1.8) ? { ok: false, why: 'Надто близько до іншого дерева чи каменя' } : { ok: true };
    }
    if (pl.id === 'chandelier' && !pl.hang) return { ok: false, why: 'Потрібна стеля або дах над цим місцем' };
    if ((pl.id === 'painting' || pl.id === 'tapestry') && !pl.wall) return { ok: false, why: 'Наведи на стіну' };
    if (!def.noBench && !hasBench(pl.x, pl.z)) return { ok: false, why: 'Спершу постав верстак поруч' };
    if (pl.parts || pl.moves) return { ok: true };
    if (def.prefab) {
      const ri = Math.round(pl.rot / (Math.PI / 2)) & 3, pf = PREFABS[pl.id], hw = (ri % 2 ? pf.l : pf.w) + .9, hl = (ri % 2 ? pf.w : pf.l) + .9;
      const hs = footprint(pl.id, ri).map(([u, v]) => world.groundY(pl.x + u, pl.z + v));
      const flexible = PREFABS[pl.id].parts.every(p => p.g);
      if (!pl.edits && Math.max(...hs) - Math.min(...hs) > (flexible ? 7 : 2.4)) return { ok: false, why: 'Надто крутий схил: знайди рівніше місце' };
      if (Math.min(...hs) < .2) return { ok: false, why: 'Не можна будувати у воді' };
      if (pl.id === 'palisade') { if (pieces.some(p => Math.abs(Math.abs(p.x - pl.x) - (hw - .9)) < 1.2 && Math.abs(p.z - pl.z) < hl || Math.abs(Math.abs(p.z - pl.z) - (hl - .9)) < 1.2 && Math.abs(p.x - pl.x) < hw)) return { ok: false, why: 'Частокіл перетинає будову — відступи трохи' }; }
      else if (pieces.some(p => Math.abs(p.x - pl.x) < hw && Math.abs(p.z - pl.z) < hl && Math.abs(p.y - pl.y) < 3)) return { ok: false, why: 'Тут уже є будова' };
      return { ok: true };
    }
    if (pieces.some(p => p.id === pl.id && Math.abs(p.x - pl.x) < .05 && Math.abs(p.y - pl.y) < .05 && Math.abs(p.z - pl.z) < .05 && Math.abs(Math.cos(p.rot - pl.rot)) > .9)) return { ok: false, why: 'Тут вже є така деталь' };
    if (world.groundY(pl.x, pl.z) < -.6 && pl.y < .3) return { ok: false, why: 'Не можна будувати у воді' };
    // integrity test with a temporary piece
    const tmp = { id: pl.id, g: makePieceMesh(pl.id, ghostOk), x: pl.x, y: pl.y, z: pl.z, rot: pl.rot };
    tmp.g.position.set(pl.x, pl.y, pl.z); tmp.g.rotation.y = pl.rot; tmp.g.scale.y = pl.k || 1; tmp.g.updateMatrixWorld(true); drape(pl.id, tmp.g, pl.x, pl.y, pl.z, pl.rot);
    computeBox(tmp);
    if (stabilityDirty) solveStability(pieces);
    tmp.ground = grounded(tmp) || !!pl.edits; tmp.support = tmp.ground ? 1 : 0; tmp.nb = [];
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
  const thinOk = ghostOk.clone(), thinBad = ghostBad.clone(); thinOk.opacity = thinBad.opacity = .16; // you often stand under it: the room must stay visible
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), thinOk); frame.visible = false; scene.add(frame); // how tall the storey will be
  const many = new THREE.Group(); scene.add(many); let manyKey = '';
  function showGhost(pl, ok) {
    if (lastGhost) lastGhost.visible = false;
    many.visible = !!pl?.parts?.length;
    if (many.visible) { // a whole roof: all of its parts as one ghost, made again only when something changes
      const key = ok + pl.parts.map(q => q.id + [q.x, q.y, q.z, q.rot].map(v => v.toFixed(1))).join(';');
      if (key !== manyKey) { manyKey = key; many.clear(); for (const q of pl.parts) { const g = makePieceMesh(q.id, ok ? thinOk : thinBad); g.position.set(q.x, q.y, q.z); g.rotation.y = q.rot; g.scale.y = q.k || 1; many.add(g); } }
      lastGhost = null; return;
    }
    frame.visible = !!pl?.moves?.length;
    if (frame.visible) { const [a, b, c, d, lo, hi] = pl.box; frame.position.set((a + b) / 2, (lo + hi) / 2, (c + d) / 2); frame.scale.set(b - a + .3, hi - lo, d - c + .3); frame.material = ok ? thinOk : thinBad; }
    if (!pl || pl.parts || pl.moves) { lastGhost = null; return; }
    const g = getGhost(pl.id, ok); g.position.set(pl.x, pl.y, pl.z); g.rotation.y = pl.rot; g.scale.y = pl.k || 1; g.visible = true; lastGhost = g; drape(pl.id, g, pl.x, pl.y, pl.z, pl.rot);
  }
  // every piece connected to p (touching boxes) — a whole building
  function structureOf(p) { solveStability(pieces); const seen = new Set([p]), q = [p]; while (q.length) for (const n of q.pop().nb) if (!seen.has(n)) { seen.add(n); q.push(n); } return [...seen]; }
  function footprint(id, ri) { const pf = PREFABS[id], hw = ri % 2 ? pf.l : pf.w, hl = ri % 2 ? pf.w : pf.l, out = []; for (let u = -hw; u <= hw + .01; u += Math.max(1, hw / 2)) for (let v = -hl; v <= hl + .01; v += Math.max(1, hl / 2)) out.push([u, v]); return out; }
  function pieceAt(camera, player) { const a = aim(camera, player); return a?.piece || null; }

  function serialize() { return pieces.map(p => ({ id: p.id, x: +p.x.toFixed(3), y: +p.y.toFixed(3), z: +p.z.toFixed(3), r: Math.round(p.rot / (Math.PI / 2)) & 3, o: p.open ? 1 : 0, ...(p.k !== 1 ? { k: p.k } : {}), ...(p.items ? { c: p.items } : {}), ...(p.hp < p.maxHp ? { h: Math.round(p.hp) } : {}), ...(p.crop ? { cr: p.crop } : {}), ...(p.label ? { lb: p.label } : {}), u: p.uid })); }
  // castles built before the towers were redone had two of the four roof slopes on every tower turned the wrong way
  function fixOldRoofs(list) {
    const near = (a, b) => Math.abs(a - b) < .05, roofs = list.filter(b => b.id === 'roof');
    for (const a of roofs) for (let R = 0; R < 4; R++) {
      const c = [1, 0, -1, 0][R], s = [0, 1, 0, -1][R], find = (dx, dz, r) => roofs.find(b => b.r === ((r + R) & 3) && near(b.y, a.y) && near(b.x, a.x + dx * c + dz * s) && near(b.z, a.z - dx * s + dz * c));
      if (a.r !== ((3 + R) & 3)) continue;
      const q2 = find(2, 0, 3), q3 = find(0, 2, 1), q4 = find(2, 2, 1);
      if (q2 && q3 && q4) { q2.r = (1 + R) & 3; q3.r = (3 + R) & 3; break; }
    }
  }
  function load(list) { fixOldRoofs(list); for (const b of list) add(b.id, b.x, b.y, b.z, b.r * Math.PI / 2, { open: !!b.o, k: b.k || 1, ...(b.c ? { items: b.c } : {}), ...(b.h != null ? { hp: b.h } : {}), ...(b.cr ? { crop: b.cr } : {}), ...(b.lb ? { label: b.lb } : {}), ...(b.u ? { uid: b.u } : {}) }); solveStability(pieces); applyTint(); }

  const api = { applySwap, applyMoves, movesBack, group, held, drapeAll: () => pieces.forEach(drapePiece), flueTop, buried, batch, pieces, structureOf, add, addStatics, addStatic, addMound, statics, remove, collapse, wouldFall, plan, validate, showGhost, pieceAt, supportY, collide, wallHit, sheltered, setDoor, setIntegrityView, solve: () => { stabilityDirty = true; solveStability(pieces); applyTint(); }, retint: () => applyTint(), serialize, load, get integrity() { return showIntegrity; } };
  return api; // the game wraps add and remove, so moved pieces reach friends too
}
