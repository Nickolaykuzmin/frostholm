// Points of interest: ruins with treasure chests, barrow entrances, and procedural underground dungeons + loot.
import * as THREE from 'three';
import { refine } from './timber.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry } from './noise.js';
import { detail } from './detail.js';
import { RUNES } from './config.js';
import { propMaterial, treeMaterial } from './gfx.js';
import { limb, joinLeafy, leafDepth, firBranch, firCards } from './foliage.js';
import { hewn, cutRock, weather, place, dressStones, carving, STONE, n3 } from './stone.js';
import { S, fbm, paintStone, snowCap, carve, swirl, paving, lantern, fireM, limbs, tuft, heatherCards } from './painted.js';
import { chestMesh } from './village.js';
import { lit, layStone, bakeGlow, cryptMat, shine, portal, make, mason, mesh, tint, flame } from './crypt.js';
import { kindOf, PLANS, FURNISH, shieldGeo } from './barrows.js';

// ---------- loot ----------
// Few things, but each worth the walk: coins and one to three prizes, never plain wood, stone or berries.
// q: 0 = a small chest, 1 = ruins, 2 = a big or rich chest, 3 = a legendary one.
const PRIZES = { // [item, from, to, weight]
  1: [['potion_heal', 1, 1, 2], ['bomb', 1, 1, .6], ['arrow', 15, 20, 2], ['tusk', 1, 2, 3], ['treasure_map', 1, 1, .5], ['leather', 3, 5, 2], ['mead', 2, 2, 1]],
  2: [['potion_heal', 2, 2, 3], ['arrow_poison', 12, 18, 3], ['bomb', 1, 2, .6], ['arrow_fire', 10, 14, 2], ['gland', 1, 2, 3], ['web_ragout', 1, 2, 2], ['treasure_map', 1, 1, .5], ['copper', 4, 6, 2]],
  3: [['potion_anti', 1, 2, 3], ['potion_heal', 2, 3, 3], ['bomb', 1, 2, .8], ['arrow_poison', 12, 16, 2], ['slime', 1, 2, 3], ['bog_soup', 1, 2, 2], ['treasure_map', 1, 1, .5], ['iron', 3, 5, 2]],
  4: [['arrow_frost', 15, 22, 3], ['potion_warm', 1, 2, 2], ['potion_heal', 2, 3, 3], ['crystal', 2, 3, 3], ['iceheart', 1, 1, 3], ['peak_roast', 1, 2, 2], ['silver', 3, 4, 2]],
  5: [['totem', 1, 1, 3], ['obsidian', 2, 4, 3], ['ash_feast', 1, 2, 3], ['potion_heal', 3, 4, 3], ['arrow_frost', 20, 30, 2], ['iceheart', 1, 2, 2]],
};
// What a place was before it fell says what lies there. The hero sees it from afar (see `sign`), inside there is still a surprise.
//  n: name, tip: what to look for, plan / rune: how much likelier a recipe scroll, a blueprint or a rune is here
export const PLACES = {
  wagon: { n: 'Розбитий обоз', tip: 'припаси в дорогу', c: '#e8c98a' },
  hunter: { n: 'Двір мисливця', tip: 'стріли й мисливська здобич', c: '#a8d88a' },
  smith: { n: 'Покинута кузня', tip: 'злитки, рецепти й креслення', c: '#f0a06a', plan: 2.5 },
  rune: { n: 'Рунне коло', tip: 'рунний пил і руни', c: '#9fd8ff', rune: 2.5 },
  grave: { n: 'Курган', tip: 'поховальні дари', c: '#c9a4ff' }, oath: { n: 'Скарб присяги', tip: 'дари воїнам', c: '#ff9d7a', rune: 1.5 }, forge: { n: 'Скарб майстерні', tip: 'злитки, рецепти й креслення', c: '#ffc06a', plan: 2 }, camp: { n: 'Табір', tip: 'награбоване', c: '#ffb08a' }, wreck: { n: 'Уламки', tip: 'вантаж мореплавців', c: '#9fd8e8' },
};
export const RUIN_PLACES = ['wagon', 'hunter', 'smith', 'rune'];
const HOARD = { // place: [[item, from, to, weight], ...] for each of the five lands
  wagon: [[['potion_heal', 1, 2, 3], ['mead', 2, 3, 2], ['stew', 1, 2, 2.5], ['skewer', 2, 3, 2], ['treasure_map', 1, 1, 1.2]], [['potion_heal', 2, 3, 3], ['web_ragout', 1, 2, 3], ['potion_anti', 1, 2, 3], ['mead', 2, 3, 1.5], ['treasure_map', 1, 1, 1.2]], [['potion_anti', 2, 3, 3], ['bog_soup', 1, 2, 3], ['potion_heal', 2, 3, 3], ['treasure_map', 1, 1, 1.2], ['potion_warm', 1, 2, 2]], [['potion_warm', 2, 3, 3], ['peak_roast', 1, 2, 3], ['potion_heal', 3, 4, 3], ['treasure_map', 1, 1, 1]], [['ash_feast', 1, 2, 3], ['potion_heal', 3, 4, 3], ['potion_warm', 2, 3, 1], ['peak_roast', 2, 3, 2]]],
  hunter: [[['arrow', 18, 26, 3], ['arrow_fire', 5, 8, 2], ['tusk', 1, 2, 3], ['leather', 4, 6, 2.5]], [['arrow_poison', 12, 18, 3], ['arrow_fire', 10, 14, 3], ['gland', 1, 2, 3], ['leather', 6, 9, 1.5]], [['arrow_poison', 14, 20, 3], ['slime', 1, 2, 3], ['arrow_fire', 12, 16, 2], ['bomb', 1, 2, 1]], [['arrow_frost', 15, 22, 3], ['iceheart', 1, 1, 3], ['arrow_fire', 16, 22, 3], ['leather', 8, 12, 1]], [['totem', 1, 1, 3], ['arrow_frost', 20, 30, 3], ['arrow_poison', 20, 28, 2], ['iceheart', 1, 2, 1.5]]],
  smith: [[['bone', 3, 5, 3], ['dust', 1, 2, 2], ['bomb', 1, 1, 1.2], ['tusk', 1, 2, 2]], [['copper', 5, 8, 4], ['dust', 1, 3, 2], ['bone', 4, 7, 2], ['bomb', 1, 2, 1]], [['iron', 4, 7, 4], ['copper', 8, 12, 2], ['dust', 2, 3, 2], ['bomb', 1, 2, 1]], [['silver', 3, 5, 4], ['iron', 8, 12, 2], ['dust', 2, 4, 2], ['crystal', 2, 3, 2]], [['obsidian', 3, 5, 4], ['silver', 6, 9, 2], ['dust', 3, 5, 2]]],
  rune: [[['dust', 2, 3, 3], ['potion_heal', 1, 2, 2], ['potion_warm', 1, 2, 2], ['tusk', 1, 1, 1.5]], [['dust', 3, 4, 3], ['potion_heal', 2, 2, 2], ['gland', 1, 1, 1.5], ['potion_anti', 1, 2, 2]], [['dust', 3, 5, 3], ['slime', 1, 2, 2], ['potion_anti', 1, 2, 2], ['potion_heal', 2, 3, 2]], [['dust', 4, 6, 3], ['crystal', 2, 4, 3], ['iceheart', 1, 1, 2], ['potion_warm', 1, 2, 1.5]], [['dust', 5, 8, 3], ['obsidian', 2, 4, 2], ['totem', 1, 1, 2], ['crystal', 3, 5, 2]]],
  grave: [[['bone', 3, 6, 2.5], ['mead', 1, 2, 1.5], ['potion_heal', 1, 1, 2], ['dust', 1, 2, 2], ['tusk', 1, 2, 2], ['bomb', 1, 1, .5]], [['bone', 4, 8, 2], ['gland', 1, 2, 2.5], ['dust', 2, 3, 2], ['potion_heal', 1, 2, 2], ['copper', 3, 6, 2]], [['bone', 6, 9, 1.5], ['slime', 1, 2, 2.5], ['iron', 3, 5, 2.5], ['dust', 2, 4, 2], ['potion_anti', 1, 2, 2]], [['iceheart', 1, 1, 2.5], ['crystal', 2, 3, 2.5], ['silver', 2, 4, 2.5], ['dust', 3, 4, 2], ['potion_heal', 2, 3, 2]], [['totem', 1, 1, 3], ['obsidian', 2, 4, 3], ['dust', 3, 6, 2], ['potion_heal', 3, 4, 2]]],
  oath: [[['arrow_fire', 8, 12, 2.5], ['potion_heal', 2, 2, 2.5], ['tusk', 2, 3, 2.5], ['mead', 2, 3, 2], ['leather', 5, 8, 2]], [['arrow_poison', 14, 20, 2.5], ['gland', 2, 3, 3], ['potion_heal', 2, 3, 2.5], ['mead', 3, 4, 1.5], ['web_ragout', 2, 3, 2]], [['arrow_poison', 18, 24, 2.5], ['slime', 2, 3, 3], ['potion_heal', 3, 3, 2.5], ['bog_soup', 2, 3, 2], ['potion_anti', 2, 3, 1.5]], [['arrow_frost', 18, 26, 2.5], ['iceheart', 1, 2, 3], ['potion_heal', 3, 4, 2.5], ['peak_roast', 2, 3, 2], ['potion_warm', 2, 2, 1.5]], [['totem', 1, 2, 3], ['arrow_frost', 24, 34, 2.5], ['potion_heal', 4, 5, 2.5], ['ash_feast', 2, 3, 2], ['iceheart', 2, 2, 1.5]]],
  forge: [[['bone', 5, 8, 3], ['dust', 2, 3, 2.5], ['bomb', 1, 2, 1], ['leather', 5, 8, 2], ['arrow', 20, 30, 2]], [['copper', 6, 10, 3], ['dust', 2, 4, 2.5], ['bone', 6, 9, 2], ['bomb', 1, 2, 1], ['arrow_fire', 12, 18, 2]], [['iron', 5, 8, 3], ['copper', 10, 14, 2], ['dust', 3, 4, 2.5], ['bomb', 1, 2, 1], ['arrow_fire', 16, 22, 2]], [['silver', 4, 6, 3], ['iron', 9, 13, 2], ['crystal', 2, 4, 2.5], ['dust', 3, 5, 2]], [['obsidian', 4, 6, 3], ['silver', 7, 10, 2.5], ['dust', 4, 6, 2.5], ['crystal', 4, 6, 1.5]]],
  wreck: [[['mead', 2, 4, 2.5], ['arrow', 16, 24, 2], ['potion_heal', 1, 2, 2.5], ['treasure_map', 1, 1, 1.5], ['dust', 1, 2, 2]], [['copper', 4, 7, 3], ['mead', 2, 4, 2], ['arrow_fire', 10, 16, 2.5], ['treasure_map', 1, 1, 1.5], ['dust', 2, 3, 2]], [['iron', 4, 6, 3], ['potion_anti', 2, 3, 2.5], ['arrow_poison', 12, 18, 2], ['treasure_map', 1, 1, 1.2], ['dust', 2, 4, 2]], [['silver', 3, 5, 3], ['crystal', 2, 3, 2.5], ['potion_warm', 2, 3, 2.5], ['arrow_frost', 14, 20, 2], ['dust', 3, 5, 2]], [['obsidian', 3, 5, 3], ['crystal', 3, 5, 2], ['ash_feast', 1, 2, 2], ['potion_heal', 3, 4, 2.5], ['dust', 4, 6, 2]]],
  camp: [[['mead', 2, 3, 3], ['arrow', 15, 22, 2.5], ['leather', 4, 7, 2.5], ['treasure_map', 1, 1, 1.2], ['stew', 1, 2, 2]], [['mead', 2, 4, 2.5], ['arrow_fire', 10, 14, 2.5], ['copper', 4, 7, 3], ['treasure_map', 1, 1, 1.2], ['potion_heal', 1, 2, 2]], [['iron', 3, 5, 3], ['arrow_poison', 12, 18, 2.5], ['mead', 3, 4, 2], ['potion_anti', 1, 2, 2], ['treasure_map', 1, 1, 1]], [['silver', 2, 4, 3], ['arrow_frost', 12, 18, 2.5], ['potion_warm', 1, 2, 2.5], ['peak_roast', 1, 2, 2]], [['obsidian', 2, 4, 3], ['arrow_frost', 18, 26, 2], ['ash_feast', 1, 2, 2.5], ['potion_heal', 3, 4, 2]]],
};
const RUNE_CH = [.02, .08, .2, 1], PLAN_CH = [.05, .2, .5, 1]; // chance of a rune, of a decor blueprint
// `cap`: the highest tier the heroes have earned (main bosses beaten + 1). A rich land gives nothing above it.
// Finished weapons and armour are never found: they are forged. A chest gives what they are made of.
// place: whose treasure it is, avoid: prizes of the last chests (never twice the same), picked: receives the names of the prizes, the best one first
export function rollLoot(tier, rng, quality = 0, cap = 5, { place = null, avoid = [], picked = [] } = {}) {
  const T = Math.max(1, Math.min(5, tier, cap)), Q = quality === true ? 2 : +quality || 0, out = {}, int = (a, b) => a + Math.floor(rng() * (b - a + 1)), of = a => a[Math.floor(rng() * a.length)];
  out.coin = Math.round(int(5, 9) * (1 + .6 * (T - 1)) * [1, 1.5, 2.4, 5][Q]);
  const look = PLACES[place] || {}; if (rng() < RUNE_CH[Q] * (look.rune || 1)) out['rune_' + of(Object.keys(RUNES).filter(k => RUNES[k].need < T))] = 1;
  const all = place ? HOARD[place][T - 1] : PRIZES[T], other = all.filter(p => !avoid.includes(p[0])); let pool = (other.length ? other : all).slice();
  for (let n = (place ? [1, 2, 3, 4] : [1, 1, 2, 3])[Q]; n > 0 && pool.length; n--) {
    let r = rng() * pool.reduce((a, p) => a + p[3], 0), k = 0; while (k < pool.length - 1 && (r -= pool[k][3]) > 0) k++;
    const [id, a, b] = pool.splice(k, 1)[0]; out[id] = (out[id] || 0) + int(a, b); picked.push(id); if (picked.length === 1) pool = all.filter(p => p[0] !== id); // only the first prize has to be new
  }
  if (rng() < PLAN_CH[Q] * (look.plan || 1)) out.blueprint = 1;
  { const n = [rng() < .3 ? 1 : 0, 1, T < 3 ? 1 : 2, 2][Q] + (place === 'smith' || place === 'forge' ? 1 : 0); if (n) out['plan' + T] = n + (T === 4 && Q ? 1 : 0); } // recipes: the only way to learn finer gear
  if (rng() < [.15, .35, .7, 1][Q]) out.dust = (out.dust || 0) + int(1, 1 + Q); // for boots and amulets
  return out;
}

// ---------- shared meshes ----------
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: .85, ...o });
const MAT = { wood: M(0x8a5a32), wood2: M(0x6b4424), iron: M(0x4a4d52, { metalness: .5, roughness: .5 }), gold: M(0xd8a640, { metalness: .6, roughness: .35 }), stone: M(0x7d7c76), stone2: M(0x5e5d58), moss: M(0x4a6a34), dirt: M(0x5a4a34), dark: new THREE.MeshBasicMaterial({ color: 0x020202 }) };
for (const [k, t, o] of [['wood', 'wood', { bump: .03 }], ['wood2', 'wood', { bump: .03 }], ['iron', 'leather', { bump: .003, s: .8, amt: .6 }], ['stone', 'stone', { bump: .05 }], ['stone2', 'stone', { bump: .05 }], ['moss', 'leaf', { bump: .06, s: .5 }], ['dirt', 'rock', { bump: .06, s: .45 }]]) detail(MAT[k], t, { box: true, ...o });
for (const k of ['wood', 'wood2', 'iron', 'gold']) lit(MAT[k]); // chests stand in the light of the barrows too
const glow = (hex, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) });
function bx(p, w, h, d, m, x, y, z, ry = 0) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; p.add(o); return o; }

const SKIN = new Map([[MAT.stone, { c: STONE.grey, moss: .3 }], [MAT.stone2, { c: STONE.dark, moss: .25 }], [MAT.moss, { c: STONE.grey, moss: .95 }]]);
const WAR = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .65, metalness: .1, side: THREE.DoubleSide }); // shields, spear heads and pennants
let rockM = null, plantM = null; // one material for all stones on the surface, one for trees and turf

export const makeChest = fancy => chestMesh(fancy); // village.js
export function openChestAnim(g) { if (g?.userData.lid) g.userData.lid.rotation.x = -1.1; }

// The tall sign of a place, seen over the walls: a wrecked cart, a hunter's pole, a cold chimney, rune stones.
function sign(g, place, ground, rng) {
  const x = 6.9, z = 1.6, y = ground(x, z), s = new THREE.Group(), q = mulberry(rng() * 1e6 | 0), m4 = MAT, T = (geo, m, a, b, c, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(a, b, c); o.rotation.set(rx, ry, rz); s.add(o); return o; }, B = (w, h, d, m, ...r) => T(new THREE.BoxGeometry(w, h, d), m, ...r), C = (a, b, h, m, ...r) => T(new THREE.CylinderGeometry(a, b, h, 9), m, ...r);
  const cloth = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1, side: THREE.DoubleSide }), wall = (w, h, d, a, c) => { const o = bx(g, w, h, d, m4.stone, x + a, y + h / 2, z + c); o.visible = false; o.castShadow = false; };
  const rag = (w, h, c, a, b, e, ry = 0) => { const p = new THREE.PlaneGeometry(w, h, 7, 6), v = p.attributes.position; for (let i = 0; i < v.count; i++) { const k = .5 - v.getY(i) / h; v.setZ(i, Math.sin(v.getX(i) * 5 + k * 4) * .13 * k); if (k > .95) v.setY(i, v.getY(i) + q() * .45); } p.computeVertexNormals(); T(p, cloth(c), a, b, e, 0, ry); };
  if (place === 'wagon') {
    const wheel = (a, b, c, rx, ry) => { const w = new THREE.Group(); w.position.set(a, b, c); w.rotation.set(rx, ry, 0); w.updateMatrix(); const put = (geo, m) => { geo.applyMatrix4(w.matrix); T(geo, m, 0, 0, 0); }; put(new THREE.TorusGeometry(.72, .075, 6, 22), m4.wood2); put(new THREE.TorusGeometry(.79, .025, 4, 22), m4.iron); for (let i = 0; i < 8; i++) { const e = new THREE.BoxGeometry(.06, .7, .05); e.translate(0, .36, 0); e.rotateZ(i * .785); put(e, m4.wood); } put(new THREE.CylinderGeometry(.13, .13, .22, 9).rotateX(Math.PI / 2), m4.wood2); };
    B(1.7, .12, 3.1, m4.wood, 0, .72, 0, 0, .3, .32); for (const e of [-.8, .8]) B(.09, .55, 3.1, m4.wood2, e * .92, 1 + e * .3, -e * .28, 0, .3, .32); wheel(1.02, .62, .4, 0, Math.PI / 2 + .3); wheel(-1.5, .14, 1.5, Math.PI / 2 - .12, 0);
    C(.05, .07, 5, m4.wood2, -.5, 2.4, -1.3, .05, 0, .07); B(1.9, .07, .07, m4.wood2, -.62, 4.4, -1.24, 0, .2, .1); rag(1.7, 1.9, 0xb9a27c, -.62, 3.45, -1.2, .2);
    for (const [a, c, r] of [[1.9, 1.7, 0], [2.3, .9, 1], [-1.3, -.7, 0]]) { C(.31, .31, .82, m4.wood, a, r ? .32 : .4, c, r ? Math.PI / 2 : 0, r * .7); for (const e of [-.24, .24]) C(.33, .33, .05, m4.iron, a + (r ? Math.sin(.7) * e : 0), r ? .32 : .4 + e, c + (r ? Math.cos(.7) * e : 0), r ? Math.PI / 2 : 0, r * .7); } B(.7, .5, .6, m4.wood2, 1.4, .25, -1.5, 0, .5); wall(1.8, 1.1, 2.6, 0, 0);
  } else if (place === 'hunter') {
    const bone = M(0xd9ccac); C(.09, .13, 4.8, m4.wood2, 0, 2.3, 0, 0, 0, .04); T(new THREE.SphereGeometry(.24, 12, 9), bone, -.08, 4.45, .16).scale.set(.85, 1, 1.25); B(.2, .22, .42, bone, -.08, 4.32, .5); for (const e of [-1, 1]) { let a = -.08 + e * .15, b = 4.6; for (let i = 0; i < 4; i++) { const r = e * (.95 - i * .28), l = .42 - i * .05; C(.025, .045, l, bone, a + Math.sin(r) * l / 2, b + Math.cos(r) * l / 2, .08, 0, 0, -r); a += Math.sin(r) * l * .9; b += Math.cos(r) * l * .9; C(.015, .03, .3, bone, a, b + .12, .14, .5, 0, -e * .1); } }
    rag(.7, 1.1, 0x7a3a2a, -.02, 3.35, .16); for (const e of [-1, 1]) C(.05, .06, 2.3, m4.wood2, 1.9, 1.1, e * .85); C(.045, .045, 1.9, m4.wood2, 1.9, 2.15, 0, Math.PI / 2); C(.045, .045, 1.9, m4.wood2, 1.9, .5, 0, Math.PI / 2); rag(1.3, 1.45, 0x8a6240, 1.92, 1.32, 0, Math.PI / 2);
    C(.07, .07, 1.7, m4.wood2, -1.7, .85, 1.2); C(.3, .26, .85, M(0xb99a52), -1.7, 1.25, 1.2); C(.05, .05, 1.3, m4.wood2, -1.7, 1.45, 1.2, 0, 0, Math.PI / 2); T(new THREE.SphereGeometry(.2, 10, 8), M(0xc8aa62), -1.7, 1.85, 1.2); for (let i = 0; i < 3; i++) C(.012, .012, .7, m4.wood, -1.6 + i * .06, 1.2 + i * .13, 1.65, 1.35 + i * .1); wall(.4, 2, .4, 0, 0); wall(.3, 2.2, 1.9, 1.9, 0);
  } else if (place === 'smith') {
    const st = (w, h, d, a, b, c, ry = 0, col = STONE.dark) => T(weather(hewn(w, h, d, q() * 99 | 0), col, { moss: .25, seed: q() * 99 | 0 }), rockM, a, b, c, 0, ry); st(2.3, .95, 1.7, 0, .45, 0); for (let i = 0; i < 6; i++) st(1.25 - i * .07, .78, 1.15 - i * .06, -.35 + (q() - .5) * .06, 1.25 + i * .74, -.2, (q() - .5) * .12, i % 2 ? STONE.dark : STONE.grey); st(.9, .4, .9, 1.3, .15, 1.6, .6); st(.5, .5, .6, -1.5, .2, 1.3, .3);
    B(.85, .3, .12, m4.dark, .35, .98, .75); C(.32, .36, .62, m4.wood2, 2, .3, .5); B(.75, .2, .26, m4.iron, 2, .82, .5, 0, .4); T(new THREE.ConeGeometry(.13, .42, 8), m4.iron, 2.47, .82, .3, 0, .4, -Math.PI / 2); B(.34, .2, .22, m4.iron, 2, .66, .5, 0, .4); for (let i = 0; i < 9; i++) T(new THREE.DodecahedronGeometry(.13 + q() * .1), M(0x1d1b1a), -1.5 + q() * .8, .1, -.9 + q() * .7, q() * 3); C(.03, .03, 1.2, m4.wood, 2.5, .55, .95, .5, 0, .3); wall(2.3, 1, 1.7, 0, 0); wall(1.1, 4.2, 1, -.35, -.2);
  } else {
    const rn = glow(0x7fd8ff, 2); for (let i = 0; i < 5; i++) { const a = i * 1.257 + .3, r = i ? 1.75 : 0, h = i ? 1.7 + q() * .7 : 3.9, px = Math.cos(a) * r, pz = Math.sin(a) * r, ry = i ? -a + Math.PI / 2 : 1.35; T(weather(hewn(i ? .62 : 1.05, h, i ? .38 : .55, i * 7 + 3, { taper: .2, round: .4 }), STONE.grey, { moss: .35, seed: i + 4 }), rockM, px, h / 2 - .15, pz, 0, ry, (q() - .5) * .1); T(new THREE.OctahedronGeometry(i ? .07 : .13), rn, px, h - (i ? .35 : .75), pz + (i ? 0 : 0)).scale.set(i ? 3.1 : 2.5, 1.4, i ? 3.1 : 2.5); }
    for (const e of [-1, 1]) { const c = carving('coil', .7, 2.2, 0x7fd8ff); c.position.set(x + Math.sin(1.35) * .29 * e, y + 1.75, z + Math.cos(1.35) * .29 * e); c.rotation.y = 1.35 + (e < 0 ? Math.PI : 0); g.add(c); } wall(.7, 3.6, 1, 0, 0);
  }
  const by = new Map(); s.updateMatrixWorld(true); for (const o of s.children) { const e = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry).applyMatrix4(o.matrix); if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(e); }
  for (const [m, l] of by) { const o = new THREE.Mesh(mergeGeometries(l), m); o.position.set(x, y, z); o.castShadow = !m.isMeshBasicMaterial; o.receiveShadow = true; g.add(o); }
}
function makeRuin(rng, ground) {
  const g = new THREE.Group();
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2 + rng() * .3, r = 4.2 + rng() * .8;
    const h = .6 + rng() * 2.6;
    bx(g, .9, h, .9, rng() < .3 ? MAT.moss : MAT.stone, Math.cos(a) * r, h / 2 - .1, Math.sin(a) * r, rng());
    if (rng() < .4) bx(g, .7, .5, .7, MAT.stone2, Math.cos(a) * (r + 1), .2, Math.sin(a) * (r + 1), rng());
  }
  bx(g, 3.2, .25, 2.4, MAT.stone2, 0, .05, 0);
  if (ground) { // what is left of the outer hall: broken walls, two gateways and fallen columns
    const stone = () => rng() < .35 ? MAT.moss : MAT.stone, at = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2, [x, z] = at(a, 9.5), y = ground(x, z), ry = -a + Math.PI / 2;
      if (i % 6 === 0) { // gateway
        for (const s of [-1, 1]) { const [px, pz] = [x - Math.sin(a) * s * 1.5, z + Math.cos(a) * s * 1.5]; bx(g, .8, 4.2, .8, stone(), px, ground(px, pz) + 1.7, pz, ry); }
        bx(g, 4.2, .6, .9, MAT.stone2, x, y + 4, z, ry);
      } else if (rng() < .75) { const h = .8 + rng() * 2; bx(g, 3 + rng(), h + .8, .7, stone(), x, y + h / 2 - .4, z, ry); if (rng() < .5) bx(g, 1.2, h + 2, .7, stone(), x, y + h / 2 + .2, z, ry); }
      else { const c = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, 3.2, 8), MAT.stone2); c.position.set(x, y + .3, z); c.rotation.set(0, rng() * 3, Math.PI / 2); c.castShadow = c.receiveShadow = true; g.add(c); }
    }
  }
  return g;
}
// ---------- the way into a barrow, after the painted pictures ----------
// A wide mound of turf, two leaning slabs with carved spirals, a lintel, steps, fire in the passage, standing stones, a paved way and an old pine with a lantern.
const LAND = { // stone, slabs, passage, turf (two shades), bare rock of the mound; moss, thickness of the snow, where streaks of snow lie on the turf; the pine; heather, grass
  1: { st: 0x78756f, sl: 0x8a857a, inn: 0x4d5468, turf: [0x4c5a26, 0x8b8a40], rk: [0x4d4c50, 0x7f7c80], moss: .6, snow: 0, drift: -1, tree: 'green', hb: 15, tufts: 90, blade: [0x414b22, 0x9a9a50] },
  2: { st: 0x73746e, sl: 0x85827a, inn: 0x465064, turf: [0x3c4a26, 0x757a3c], rk: [0x44464a, 0x74757a], moss: .7, snow: .07, drift: -.02, tree: 'green', hb: 11, tufts: 80, blade: [0x36441f, 0x868c48] },
  3: { st: 0x605f56, sl: 0x716c60, inn: 0x3c4448, turf: [0x363a1e, 0x62622e], rk: [0x3a3a34, 0x5c5a50], moss: .95, snow: 0, drift: -1, tree: 'bog', hb: 0, tufts: 90, blade: [0x33381a, 0x7d7a38] },
  4: { st: 0x7a808c, sl: 0x878b94, inn: 0x4a5670, turf: [0x55583e, 0x7f7f5c], rk: [0x555c6a, 0x858d9c], moss: -9, snow: .15, drift: .13, tree: 'frost', hb: 0, tufts: 26, blade: [0x6a6a48, 0xa8a478] },
  5: { st: 0x4c4643, sl: 0x5a504b, inn: 0x40302a, turf: [0x231f1d, 0x4a3d34], rk: [0x2a2524, 0x57483f], moss: -9, snow: 0, drift: -1, tree: 'burnt', hb: 0, tufts: 0, blade: [0, 0] },
};
const DY = .56, plans = new Map(), pines = {}; // DY: height of the threshold; barrows of one land share their stones, only the ground under them differs
let snowM = null, heathG = null; const tuftG = {}, carveM = {};
const snowMat = () => snowM ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 });
function carved(kind, i) { // 0, 1: the slabs, 2: the lintel. Red-hot lines for an oath, amber for a forge
  const key = kind + '|' + i, made = carveM[i] ||= i < 2 ? (s => carve(c => { c.lineWidth = 27; for (const [y, d, r] of [[275, 1, 138], [735, -1, 158]]) { c.beginPath(); swirl(c, 256, y, r, d * s, d > 0 ? Math.PI * .5 : -Math.PI * .5); c.stroke(); } c.beginPath(); c.moveTo(256, 413); c.bezierCurveTo(256 + 130 * s, 470, 256 - 130 * s, 540, 256, 577); c.stroke(); c.lineWidth = 13; c.strokeRect(34, 30, 444, 964); }, 1.42, 3.12))(i ? 1 : -1)
    : carve(c => { c.lineWidth = 15; c.beginPath(); c.arc(512, 100, 62, 0, 7); c.stroke(); c.beginPath(); c.arc(512, 100, 26, 0, 7); c.stroke(); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(512 + s * 76, 100); c.quadraticCurveTo(512 + s * 200, 40, 512 + s * 420, 100); c.quadraticCurveTo(512 + s * 200, 160, 512 + s * 76, 100); c.stroke(); } }, 4.1, .8, 1024, 200);
  if (!carveM[key]) { const m = made[1].clone(); if (kind) { m.emissiveMap = m.map; m.emissive = new THREE.Color(kind === 'oath' ? 0xff5a3a : 0xffb03a); m.emissiveIntensity = 1.4; } carveM[key] = m; }
  return new THREE.Mesh(made[0], carveM[key]);
}
const lean = (g, s) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * (1 - .1 * y) - s * y * .27); } return g; }; // a slab that leans towards the door and narrows
// the old pine: one shape for every barrow of a land, its roots go deep enough for any slope
function oldPine(look) {
  if (pines[look]) return pines[look]; const q = mulberry(2027), parts = [], burnt = look === 'burnt', snow = look === 'frost' ? 1 : 0, hex = burnt ? [0x0c0a0a, 0x40332d] : look === 'bog' ? [0x17150f, 0x62573f] : [0x1d1613, 0x8a6a50], wood = (p, o) => parts.push(limbs(p, { ...o, hex, snow: snow * (o.snow || 0) }).toNonIndexed()); let sd = 1;
  wood([[.35, -.8, 0, 1.6], [.3, .15, 0, 1.2], [.1, 1.05, 0, .9], [-.35, 2.05, .02, .82], [-.55, 3.1, .05, .78], [-.2, 4, .1, .64], [.35, 4.7, .1, .48]], { n: 34, seg: 30, ridge: .26 });
  wood([[-.3, 3.3, .1, .62], [.55, 3.95, .15, .55], [1.45, 4.15, .3, .46], [2.35, 4.2, .35, .38], [3.2, 4.65, .2, .3], [4.2, 4.85, .1, .2], [5.6, 4.95, .1, .08]], { n: 34, seg: 20, snow: 1 });
  wood([[-.35, 3.5, 0, .6], [-1.1, 4.5, -.1, .46], [-1.55, 5.6, 0, .36], [-1.3, 6.8, .1, .24], [-1.7, 7.8, .1, .1]], { n: 26, seg: 16, snow: .8 }); wood([[.2, 4.4, .1, .48], [.7, 5.5, 0, .34], [.5, 6.6, -.2, .24], [1.1, 7.6, -.3, .1]], { n: 22, seg: 16, snow: .6 });
  wood([[-.5, 3, .1, .4], [-1.6, 3.5, .5, .28], [-2.7, 3.7, .8, .18], [-3.6, 4.2, .9, .06]], { n: 18, seg: 10, snow: 1 }); wood([[2.4, 4.2, .35, .22], [3.1, 4.05, .9, .15], [3.8, 4.35, 1.4, .06]], { n: 14, seg: 8, snow: 1 });
  for (let i = 0; i < 9; i++) { const a = i * .698 + .25, R = 2 + q() * 1, X = Math.cos(a), Z = Math.sin(a); wood([[X * .55, .95, Z * .55, .5], [X * 1.05, .4, Z * 1.05, .38], [X * R * .75, .02, Z * R * .75, .25], [X * R * 1.1, -.75, Z * R * 1.1, .1]], { n: 14, seg: 10, tw: .8, snow: i % 3 ? 0 : .9 }); }
  if (!burnt) for (const [x, y, z, r] of [[3.4, 4.85, .1, 1.35], [4.5, 5.05, 0, 1.5], [5.7, 4.95, 0, 1.3], [6.6, 4.75, .3, 1], [4, 4.5, 1.5, 1], [2.6, 5.1, -.7, 1.15], [1.7, 5.2, .7, 1.05], [-1.7, 7.7, .1, 1.7], [-2.4, 6.6, .6, 1.4], [-.9, 6.6, -.9, 1.3], [1.1, 7.6, -.3, 1.7], [1.6, 6.6, .5, 1.4], [-3.5, 4.3, .9, 1.4], [-2.6, 4.2, 1.2, 1.1], [-3, 5.6, -.4, 1.4], [0, 8.6, 0, 1.6], [2.6, 6.7, -.6, 1.3]].filter((_, i) => look !== 'bog' || i % 3)) for (let e = 0; e < 3; e++) { // cushions of needles
    const Q = [], R = r * (look === 'bog' ? .56 : .72), a0 = e * 2.1 + r * 7, d = e ? r * .5 : .1, n = 8 + (R * 3 | 0), cs = look === 'bog' ? [0x4a4c2a, 0x5c5a30] : [0x35553a, 0x456b41]; for (let l = 0; l < 2; l++) for (let i = 0; i < n; i++) firBranch(Q, l * .22 * R, i / n * 6.283 + l * .4 + q() * .3, R * (1 - l * .32) * (.8 + q() * .4), .38, .16 + q() * .12, cs[i % 2], .85 + q() * .45, sd * 13 + i + l * 50, snow && q() < .6); sd++;
    parts.push(firCards(Q).translate(x + Math.cos(a0) * d, y + (q() - .3) * .35 * r, z + Math.sin(a0) * d));
  }
  return pines[look] = joinLeafy(parts);
}
// Everything about a barrow that does not depend on its place. Pieces: [painted stone, its snow, x, z, how it meets the ground: 0 with the doorway, 1 stands on the ground, 2 lies on it like cloth]
function planOf(tier, kind, snug) {
  const key = tier + '|' + kind + '|' + snug; if (plans.has(key)) return plans.get(key);
  const L = LAND[tier], q = mulberry(447 + tier * 31 + (snug ? 7 : 0)), R = snug ? 6.2 : 7.6, H = snug ? 4.6 : 5.2, MZ = 2.7 - R, pieces = [], solids = [], steps = []; let sd = tier * 100;
  const path = z => Math.sin(z * .55) * .32, wide = () => 1.45, dome = (x, z) => { const k = (x * x + (z - MZ) ** 2) / (R * R); return k < 1 ? H * Math.sqrt(1 - k) ** 1.15 : -1; };
  const put = (on, geo, x, y, z, { rx = 0, ry = 0, rz = 0, hex = L.st, moss = L.moss, snow = L.snow, lo = .6 } = {}) => { place(geo, x, y, z, rx, ry, rz); sd++; const s = snow && snowCap(geo, snow, lo, sd), o = [paintStone(geo, hex, { moss, seed: sd, y0: on ? 0 : null }), s || null, x, z, on]; pieces.push(o); return o; };
  const T = snug ? [-4.4, 4.9] : [-5.5, 7.4], bare = { moss: L.moss > 0 ? .1 : -9, snow: 0 };
  // on the crown of the mound
  put(0, hewn(3.6, 1.7, 2.4, 5, { round: .5, taper: .14, cell: .4 }), .1, H + .22, MZ + 1, { ry: .1, lo: .42 }); put(0, hewn(1.3, .75, 1, 9, { round: .4 }), 2.6, H - .25, MZ + 1.5, { ry: .5 }); put(0, hewn(1, .65, .9, 12, { round: .4 }), -2.6, H - .3, MZ + 1.6, { ry: .2 });
  for (const [x, z, h, w] of [[-3.7, MZ + 2.4, 1.9, .9], [3.9, MZ + 2.2, 1.8, .85], [4.6, MZ - 2.6, 1.6, .75], [-4.4, MZ - 2.4, 1.7, .8]]) put(0, hewn(w, h + .7, w * .72, sd * 3 + 1, { taper: .3, round: .38, cell: .3 }), x, dome(x, z) + h / 2 - .55, z, { ry: q() * .8 - .4, rz: (q() - .5) * .12, lo: .35 });
  // standing stones around it and by the way
  const k = snug ? .84 : 1; for (const [x, z, h, w] of [[-4.5, 3.9, 2.2, 1], [4.7, 4.3, 2.6, 1.15], [7.6 * k, 1.2, 2.5, 1.05], [-7.6 * k, .8, 2.4, 1], [3.1, 6.1, .8, .65], [-2.9, 6.2, .7, .6], [4.3, 9, 1.9, .9]]) { put(1, hewn(w, h + .8, w * .72, sd * 3 + 1, { taper: .3, round: .38, cell: .28 }), x, h / 2 - .4, z, { ry: q() * .8 - .4, rz: (q() - .5) * .12, lo: .35 }); if (h > 1) solids.push([w * .8, h, w * .6, x, h / 2, z, 1]); }
  // the doorway: two leaning slabs, a lintel, a passage
  for (const s of [-1, 1]) {
    put(0, lean(hewn(1.72, 3.5, 1.05, 31 + s, { rough: .55, cell: .32 }), s), s * 2.2, DY + 1.6, 2.35, { hex: L.sl, ...bare }); put(0, hewn(2.1, 1.7, 1.35, 61 + s, { rough: .9 }), s * 2.75, -.65, 2.4, { snow: 0 }); put(0, hewn(.55, 3.5, 3.4, 41 + s), s * 1.42, DY + 1.5, .55, { rz: s * .13, hex: L.inn, moss: -9, snow: 0 });
    for (const [x, y, z, w, h, d] of [[3.6, .6, 1.75, 1.5, 1.9, 1.3], [3.35, 2.1, 1.35, 1.2, 1.35, 1.2], [4.8, .4, 1.1, 1.5, 1.7, 1.3], [4.3, 1.65, .55, 1.3, 1.1, 1.2], [5.8 * k, .25, .3, 1.4, 1.4, 1.2]]) put(y < .7 && x > 4.5 ? 1 : 0, hewn(w, h, d, sd * 5, { rough: 1.2 }), s * x, y, z, { ry: s * .35 + (q() - .5) * .2, rz: (q() - .5) * .1, snow: L.snow * (y > 1.6 ? .8 : .5), lo: .62 });
  }
  put(0, hewn(4.75, .92, 1.3, 51, { rough: .6, cell: .34 }), 0, DY + 3.72, 2.35, { rz: .012, hex: L.sl, moss: L.moss > 0 ? .2 : -9, snow: L.snow * .6, lo: .7 });
  put(0, hewn(3.4, .5, 3.4, 53), 0, DY + 3.5, .6, { hex: L.inn, moss: -9, snow: 0 }); put(0, hewn(5.4, .5, 1.5, 54, { round: .3 }), .1, DY + 4.35, 1.95, { hex: tier < 4 ? 0x6d6b52 : L.st, moss: L.moss > 0 ? 1.1 : -9, lo: .55 }); put(0, hewn(2.7, .8, 3.2, 90, { rough: .6, cell: .5 }), 0, DY - .4, 1.7, { hex: L.sl, ...bare });
  // steps: the lower ones are used only where the land falls away
  for (let i = 0; i < 8; i++) { const w = 3.2 + Math.min(i, 4) * .36, z = 3.55 + i * .62, y = DY - .2 - i * .19, o = put(0, hewn(w, .8, .98, 140 + i * 2, { rough: .7, cell: .5 }), 0, y - .4, z, { ry: (q() - .5) * .03, hex: L.sl, moss: L.moss > 0 ? .1 : -9, snow: i > 1 ? L.snow * .3 : 0, lo: .93 }); pieces.pop(); steps.push([o, w, y, z]); }
  // boulders on both sides, a little to the side of the way
  for (const [x, z, r] of [[3.6, 7.2, .5], [5.3, 6.5, 1.05], [6.4, 7.8, .7], [-3.6, 4.6, .55], [6.6, 3.2, 1.1], [-7.6, 3.6, .95], [3, 9.8, .36], [-3, 9.6, .4], [5.2, 10.4, .8], [-7.9, 7, .8], [8.2 * k, -2.4, .9], [-8 * k, -2.6, 1]]) { if (snug && Math.hypot(x, z - 2) > 8.4) continue; put(1, cutRock(r, sd * 3 + 7, { detail: r > .6 ? 2 : 1, cuts: 14, sq: .72 }), x, r * .2, z, { ry: q() * 6, lo: .66 }); if (r > .9) solids.push([r * 1.4, r * 1.5, r * 1.4, x, r * .2, z, 1]); }
  if (tier === 4) for (let i = 0; i < 9; i++) { const s = i % 2 ? 1 : -1, x = s * (3 + q() * 2.2), h = .9 + q() * 1.3; put(1, hewn(.34, h, .3, sd, { taper: .8, cell: .4 }), x, h * .35, 2.9 + q() * 1.2, { rz: -s * .25 * q(), ry: q() * 3, hex: 0x8fc4e0, snow: 0 }); } // ice has grown by the door
  // the way: paving, laid on the ground later. It begins where the steps end
  const slabs = []; paving({ q, path, wide, from: 4.1, rows: 13, to: 12.8, soft: 1 }, (g, x, z) => { put(2, g, x, 0, z, { rx: (q() - .5) * .04, rz: (q() - .5) * .04, hex: tier > 3 ? L.sl : [0x858076, 0x8f8677, 0x7a766e, 0x988c7a][q() * 4 | 0], moss: tier === 3 ? .25 : -.5, snow: tier === 4 && q() < .4 ? .04 : 0, lo: .9 }); slabs.push(pieces.pop()); });
  const P = { L, R, H, MZ, T, path, dome, pieces, steps, slabs, solids, q0: 447 + tier * 31 }; plans.set(key, P); return P;
}
function makeEntrance(tier, ground = () => 0, kind = null, snug = false) {
  const g = new THREE.Group(), P = planOf(tier, kind, snug), { L, R, H, MZ } = P, q = mulberry(P.q0), at = (x, z) => ground(x, z) + .05, stones = [], snows = [], plants = [], hot = tier === 5, runeC = kind === 'oath' ? 0xff5a3a : kind === 'forge' ? 0xffb03a : hot ? 0xff7a3a : 0x7fd8ff; rockM ||= propMaterial(); plantM ||= treeMaterial(); snowMat(); let n = tier * 100;
  const B = Math.max(0, Math.min(1.1, Math.max(at(0, 3.4), at(-1.2, 4), at(1.2, 4), at(0, 4.6) - .2) - .1)), T = new THREE.Vector3(P.T[0], at(...P.T), P.T[1]); // B: where the land rises before the door, the doorway stands higher
  const lay = (geo, dy, on) => { const o = geo.clone(), p = o.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + (on === 2 ? at(p.getX(i), p.getZ(i)) : dy)); return o; };
  const use = ([a, s, x, z, on]) => { const dy = on ? at(x, z) : B; stones.push(lay(a, dy, on)); if (s) snows.push(lay(s, dy, on)); };
  const put = (geo, x, y, z, rx = 0, ry = 0, rz = 0, moss = L.moss, c = L.st) => stones.push(paintStone(place(geo, x, y, z, rx, ry, rz), c, { moss, seed: ++n, y0: at(x, z) }));
  // what stops the hero: plain unseen boxes
  const solid = (...a) => { const o = bx(g, ...a); o.visible = false; o.castShadow = false; }; for (const [w, h, d, x, y, z] of P.solids) solid(w, h, d, MAT.stone, x, y + at(x, z), z);
  solid(3.4, 6, .5, MAT.stone, 0, B + 2, 1.85); for (const s of [-1, 1]) { solid(.6, 6, 3, MAT.stone, s * 1.55, B + 2, .7); solid(1.5, 5, 1, MAT.stone, s * 2.3, B + 1.5, 2.3); solid(2.2, 3.4, 1.4, MAT.stone, s * 3.9, B + .7, 1.6); }
  P.pieces.forEach(use);
  // steps down to the ground, then the paving
  const steps = [{ z: 2.75, w: 2.7, d: 1, y: B + DY }]; let end = 3.4; for (const [o, w, y, z] of P.steps) { if (B + y < at(0, z) + .06) break; use(o); steps.push({ z, w, d: .98, y: B + y }); end = z + .55; }
  for (const o of P.slabs) if (o[3] > end + .25) use(o);
  g.userData.steps = steps; g.userData.mound = { z: MZ, r: R, h: H + .2, y: B - .5 }; g.userData.path = P.path; // the mound begins low enough not to lift the hero on the threshold
  // the mound: turf over rock, in the cold streaks of old snow; it leans on the land around it
  const moundY = (x, z) => { const h = P.dome(x, z); return h > 0 ? B + h - .2 + (at(x, z) - B) * (1 - Math.min(1, h / H * 1.6)) : at(x, z); };
  {
    const m = new THREE.SphereGeometry(1, 84, 32, 0, Math.PI * 2, 0, Math.PI / 2), p = m.attributes.position, ix = [], I = m.index; for (let i = 0; i < p.count; i++) { const x = p.getX(i) * R, z = p.getZ(i) * R, h = p.getY(i) ** 1.15 * H, w = fbm(x * .5, h * .5, z * .5) - .5, X = x * (1 + w * .1), Z = z * (1 + w * .1) + MZ, k = 1 - Math.min(1, h / H * 1.6); p.setXYZ(i, X, B + h + w * .5 - .2 - (h < .3 ? .9 : 0) + (at(X, Z) - B) * k, Z); }
    for (let i = 0; i < I.count; i += 3) { const a = I.getX(i), b = I.getX(i + 1), c = I.getX(i + 2), f = k => (p['get' + k](a) + p['get' + k](b) + p['get' + k](c)) / 3; if (!(Math.abs(f('X')) < 1.6 && f('Y') < B + DY + 3.4 && f('Z') > -2.2)) ix.push(a, b, c); } m.setIndex(ix); m.computeVertexNormals();
    const N = m.attributes.normal, K = new Float32Array(p.count * 3), C = h => new THREE.Color(h), c = C(0), c2 = C(0), [g1, g2] = L.turf.map(C), [r1, r2] = L.rk.map(C), s1 = C(0x8fa3cc), s2 = C(0xd3def2);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), up = N.getY(i), w = fbm(x * .9, y * .9, z * .9), v = fbm(x * .42 + 20, y * 1.5, z * .42); c.copy(g1).lerp(g2, S(.3, .68, w)); c.lerp(c2.copy(r1).lerp(r2, S(.3, .7, n3(x * 2, y * 2, z * 2))), S(.62, .4, up + (w - .5) * .7)); const k = S(.5, .535, v + (up - .7) * .25 + L.drift); if (k) { c.lerp(c2.copy(s1).lerp(s2, S(.5, .62, v + L.drift)), k); p.setY(i, y + .07 * k); } c.multiplyScalar(.75 + .25 * S(0, 1.4, y - B)); K.set([c.r, c.g, c.b], i * 3); }
    m.setAttribute('color', new THREE.BufferAttribute(K, 3)); m.computeVertexNormals(); m.deleteAttribute('uv'); const o = new THREE.Mesh(m, plantM); o.castShadow = o.receiveShadow = true; g.add(o);
  }
  for (const s of [-1, 1]) { const o = carved(kind, s > 0 ? 1 : 0); if (!o.geometry.userData.lean) { lean(o.geometry, s); o.geometry.userData.lean = true; } o.position.set(s * 2.2, B + DY + 1.6, 2.915); o.receiveShadow = true; g.add(o); }
  { const o = carved(kind, 2); o.position.set(0, B + DY + 3.72, 3.035); o.rotation.z = .012; g.add(o); }
  // fire in the passage; behind it only darkness. The game puts the fire out when the barrow is cleared
  { const pl = new THREE.PlaneGeometry(3, 3.6), dark = new THREE.Mesh(pl, MAT.dark), fire = new THREE.Mesh(pl, fireM(hot)); dark.position.set(0, B + DY + 1.65, -.8); fire.position.set(0, B + DY + 1.65, -.74); g.add(dark, fire); g.userData.fire = fire; fire.userData.light = { x: 0, y: B + DY + 1.1, z: 1.9, c: hot ? 0xff6a1c : 0x2cc4ff }; }
  // the old pine with the lantern: the landmark of the place
  { const o = new THREE.Mesh(oldPine(L.tree), plantM); o.position.copy(T); o.castShadow = o.receiveShadow = true; if (L.tree !== 'burnt') o.customDepthMaterial = leafDepth(); g.add(o); const l = lantern(); l.position.set(T.x + 2.35, T.y + 3.82, T.z + .38); g.add(l); g.userData.landmark = { position: T, lamp: new THREE.Vector3(T.x + 2.5, T.y + 2.75, T.z + 1.1) }; }
  { const x = T.x + 1.9, z = T.z + 1.5, y = at(x, z); put(hewn(1.1, 2.4, .42, ++n, { taper: .1, round: .55, rough: .8 }), x, y + .7, z, -.05, .3, .02); const c = carving('coil', .82, 1.55, runeC); c.position.set(x + Math.sin(.3) * .262, y + .95, z + Math.cos(.3) * .262); c.rotation.set(-.05, .3, .02, 'YXZ'); g.add(c); }
  // What waits below shows from afar. A hall of the oath: shields by the door and over it, spears on the mound, two war poles by the way. A cold forge: a broken chimney, slag, an anvil.
  if (kind === 'oath') {
    const Q = [], sh = (i, r, x, y, z, rx, ry, rz = 0) => Q.push(place(shieldGeo(i, r), x, y, z, rx, ry, rz)), pole = (x0, y0, z0, x, y, z, r = .06) => plants.push(limb([[x0, y0, z0, r], [(x0 + x) / 2, (y0 + y) / 2, (z0 + z) / 2, r * .9], [x, y, z, r * .8]], 0x5c4430, 6)), tip = (x, y, z, rz = 0) => Q.push(tint(place(new THREE.ConeGeometry(.1, .5, 4).scale(1, 1, .45), x, y, z, 0, 0, rz), 0x5a5f66, 0xb4bac2)), top = B + DY + 4.1;
    for (const s of [-1, 1]) [[3.75, 1.15, 2.62, .62, .35], [4.95, .85, 1.95, .6, .5], [3.6, 2.35, 2.12, .5, .3]].forEach(([x, y, z, r, a], i) => sh(i + (s > 0 ? 2 : 0), r, s * x, B + y, z, -.14, s * a));
    for (const s of [-1, 1]) { pole(-s * 1.15, top, 2.95, s * 1.35, top + 2.65, 2.85, .05); tip(s * 1.52, top + 2.87, 2.84, s * -.76); } sh(0, .82, 0, top + 1.1, 3.05, -.04, 0);
    for (let i = 0; i < 7; i++) { const x = -3.6 + i * 1.2, z = MZ + .2 - Math.abs(i - 3) * .28, y = moundY(x, z), k = (i - 3) * .07; pole(x, y - .4, z, x + k * 2.6, y + 2.5 + (i % 2) * .35, z, .045); tip(x + k * 2.85, y + 2.72 + (i % 2) * .35, z, -k); }
    for (const s of [-1, 1]) { const x = s * 2.6, z = 5.3, y = at(x, z); pole(x, y - .4, z, x + s * .1, y + 4.4, z, .1); pole(x - .75, y + 3.75, z + .02, x + .95, y + 3.8, z + .02, .06); tip(x + s * .1, y + 4.6, z); sh(s > 0 ? 1 : 3, .52, x + s * .07, y + 2.3, z + .16, 0, 0); solid(.3, 4, .3, MAT.stone, x, y + 2, z); const c = new THREE.PlaneGeometry(.52, 1.1, 3, 5), v = c.attributes.position; for (let i = 0; i < v.count; i++) { const k = .5 - v.getY(i) / 1.1; v.setZ(i, Math.sin(k * 5 + v.getX(i) * 6) * .08 * k); if (k > .95) v.setY(i, v.getY(i) + q() * .3); } for (const e of [-.5, .72]) Q.push(tint(place(c.clone(), x + e, y + 3.2, z + .03), 0x4a1a14, 0x9c3324)); }
    const o = mesh(mergeGeometries(Q.map(e => { e = e.index ? e.toNonIndexed() : e; for (const k in e.attributes) if (!['position', 'normal', 'color'].includes(k)) e.deleteAttribute(k); return e; })), WAR); o.castShadow = o.receiveShadow = true; g.add(o);
  }
  if (kind === 'forge') {
    const cx = 1.9, cz = MZ + 2.2, y0 = moundY(cx, cz) - .6, dark = hot ? 0x3d3735 : 0x5b554d, soot = 0x2b2725; for (let i = 0; i < 8; i++) { const w = 2.15 - i * .13; if (i < 5) put(hewn(w, .86, w, ++n, { cell: .45, rough: .8 }), cx, y0 + .4 + i * .82, cz, 0, (q() - .5) * .1, 0, i < 2 && !hot ? .5 : -9, i > 3 ? soot : dark); else for (const e of [-1, 1]) if (i < 7 || e < 0) put(hewn(w * .5, .84, w, ++n, { cell: .5 }), cx + e * w * .25, y0 + .4 + i * .82, cz, 0, (q() - .5) * .08, (q() - .5) * .05, -9, soot); } solid(1.8, 5.8, 1.8, MAT.stone, cx, y0 + 2.8, cz);
    { const e = new THREE.Mesh(new THREE.CircleGeometry(.42, 10).rotateX(-Math.PI / 2), glow(0xff5a1a, 1.1)); e.position.set(cx + .3, y0 + 5.8, cz); g.add(e); }
    const it = mason(1, 12), ax = 2.75, az = 5.1, ay = at(ax, az), iy = B + DY + 1.6; it.cyl(.36, .44, .74, ax, ay + .3, az, 0x5a3d26, 10).bar(.95, .24, .32, ax, ay + .84, az, 0x4a4e55, 0, .3).bar(.45, .16, .26, ax, ay + .68, az, 0x3a3d43, 0, .3).bar(.05, .05, .9, ax + .1, ay + 1, az + .02, 0x6a4a2e, 0, 1.1).bar(.15, .17, .34, ax - .3, ay + 1.03, az - .18, 0x5a5e66, 0, 1.1); { const c = place(new THREE.ConeGeometry(.16, .5, 8).rotateZ(-Math.PI / 2), 0, 0, 0); it.add(tint(place(c, ax + .68, ay + .87, az - .2, 0, .3), 0x5a5e66)); }
    for (const s of [-1, 1]) for (const y of [-1.35, 1.3]) it.bar(1.72 * (1 - .1 * y), .13, .1, s * (2.2 - y * .27), iy + y, 2.92, 0x3a3d43); for (const x of [-1.7, 0, 1.7]) it.bar(.16, 1, .14, x, B + DY + 3.72, 3.02, 0x3a3d43); solid(.8, .9, .6, MAT.stone, ax, ay + .45, az);
    for (let i = 0; i < 34; i++) { const a = q() * 6.28, r = q() * 1.05, x = -2.7 + Math.cos(a) * r * .7, z = 5.9 + Math.sin(a) * r; it.rock(.13 + q() * .17, x, at(x, z) + .1 + (1 - r) * .42, z, { c: i % 5 ? 0x211d1b : 0x4a2a1c, moss: -9, detail: 0 }); } for (const s of [-1, 1]) { const x = s * 2.55, z = 3.5, y = at(x, z); it.cyl(.07, .16, 1, x, y + .45, z, 0x3a3d43, 6).cyl(.42, .2, .3, x, y + 1.05, z, 0x44484f, 9); for (let i = 0; i < 6; i++) it.rock(.12, x + Math.cos(i) * .2, y + 1.2, z + Math.sin(i) * .2, { c: 0x1b1715, moss: -9, detail: 0 }); }
    stones.push(it.done());
  }
  // heather by the way and grass on the mound: instanced, so a barrow costs two more draws
  { const h = new THREE.Object3D(), c = new THREE.Color(), many = (geo, list) => { if (!list.length) return; const m = new THREE.InstancedMesh(geo, plantM, list.length); list.forEach(([x, y, z, s], i) => { h.position.set(x, y, z); h.scale.set(s, s * (.85 + q() * .35), s); h.rotation.set((q() - .5) * .16, q() * 6.28, (q() - .5) * .16); h.updateMatrix(); m.setMatrixAt(i, h.matrix); m.setColorAt(i, c.setScalar(.82 + q() * .32)); }); m.receiveShadow = true; m.computeBoundingSphere(); g.add(m); };
    const hs = [], ts = []; for (const [x, z] of [[-3.3, 7.6], [3, 8.2], [3.9, 5.7], [-3.1, 11], [3.5, 11.4], [-3.9, 5.4], [6.1, 5.2], [-6.6, 5.2], [-7.9, 9], [4.6, 8]].slice(0, Math.round(L.hb * .67))) for (let i = 0; i < 4; i++) { const a = q() * 6.28, d = q() * .85, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; hs.push([X, at(X, Z) - .03, Z, .95 + q() * .6]); }
    for (let i = 0; i < L.tufts; i++) { const a = q() * 6.283, d = Math.sqrt(q()) * R * 1.02, x = Math.cos(a) * d, z = MZ + Math.sin(a) * d; if (Math.abs(x) < 3 && z > -.6) continue; ts.push([x, moundY(x, z) - .03, z, .8 + q() * .7]); } for (let i = 0; i < L.tufts * .2; i++) ts.push([(q() - .5) * 5, B + DY + 4.52 + q() * .06, 1.5 + q() * .9, .55 + q() * .35]);
    heathG ||= heatherCards(11); many(heathG, hs); if (L.tufts) many(tuftG[tier] ||= tuft(71 + tier, 14, L.blade).toNonIndexed(), ts); }
  for (const [m, list] of [[rockM, stones], [snowM, snows], [plantM, plants]]) if (list.length) { const o = new THREE.Mesh(m === plantM ? joinLeafy(list) : mergeGeometries(list), m); o.castShadow = m !== snowM; o.receiveShadow = true; g.add(o); }
  return g;
}

// ---------- surface sites (deterministic from seed) ----------
export function generateSites(world, seed) {
  const rng = mulberry(seed ^ 0xD06E0);
  const sites = [];
  const ok = (x, z, minD) => sites.every(s => Math.hypot(s.x - x, s.z - z) > minD) && world.altars.every(a => a.lord || Math.hypot(a.x - x, a.z - z) > 30);
  const find = (biome, dMin, dMax, minD) => {
    for (let t = 0; t < 4000; t++) {
      const a = rng() * Math.PI * 2, d = dMin + rng() * (dMax - dMin), x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (biome != null && world.biomeAt(x, z) !== biome) continue;
      const h = world.groundY(x, z); if (h < 2 || h > 40) continue;
      if (world.slopeAt(x, z) > .3 || world.slopeAt(x + 4, z) > .4 || world.slopeAt(x, z + 4) > .4) continue;
      if (!ok(x, z, minD)) continue;
      return { x, z, y: h };
    }
    return null;
  };
  // guaranteed near-spawn ruin and barrow for the tutorial
  const add = (kind, biome, p) => { if (p) sites.push({ id: kind[0] + sites.length, kind, biome: biome ?? world.biomeAt(p.x, p.z), ...p }); };
  add('ruin', null, find(0, 45, 80, 20));
  add('dungeon', null, find(0, 90, 160, 40));
  const plan = [[0, 'ruin', 4], [1, 'ruin', 4], [2, 'ruin', 2], [0, 'dungeon', 2], [1, 'dungeon', 3], [2, 'dungeon', 2], [3, 'dungeon', 2], [4, 'dungeon', 2], [3, 'ruin', 1], [4, 'ruin', 2]];
  for (const [b, kind, n] of plan) for (let i = 0; i < n; i++) add(kind, b, find(b, 30, 660, 60));
  sites.forEach((s, i) => { s.id = (s.kind === 'ruin' ? 'r' : 'd') + i; s.tier = s.biome + 1; });
  return sites;
}
export function buildSiteMesh(site, rng, ground) {
  if (site.kind === 'ruin') { const g = makeRuin(rng, ground); rockM ||= propMaterial(); dressStones(g, SKIN, rockM, site.x * 3 + site.z | 0); if (site.tier === 4) { const o = g.children[g.children.length - 1], s = o.material === rockM && snowCap(o.geometry, .09, .6, 5); if (s) { const m = new THREE.Mesh(s, snowMat()); m.receiveShadow = true; g.add(m); } } /* snow lies on the ruins of the cold land */ if (ground && site.place) sign(g, site.place, ground, mulberry(site.x * 7 + site.z * 3 | 0)); const c = makeChest(site.rank > 0); if (site.rank > 1) c.scale.setScalar(1.25); c.position.set(0, .18, 0); g.add(c); g.userData.chest = c; return g; }
  return makeEntrance(site.tier, ground || undefined, site.barrow || null, site.snug);
}

// ---------- underground dungeon ----------
// Each barrow has several floors. Every floor picks a layout style (halls / cave / crypt), a biome theme,
// and assigns room roles: guardian + stairs, rune-lock vault, spike-trap hall, brazier puzzle, shrine, ambush.
export const DUNGEON_X = 6000, CELL = 6, WALL_H = 4.6;
export const THEMES = { // the look of each is in crypt.js
  1: { n: 'Моховий курган' }, 2: { n: 'Павутинні склепи' }, 3: { n: 'Затоплені гробниці' }, 4: { n: 'Крижані печери' }, 5: { n: 'Попелясті глибини', fire: true },
};
export const STYLE_NAMES = { halls: 'Зали', cave: 'Печери', crypt: 'Склеп', maze: 'Лабіринт', ring: 'Кільце' };
export const ROOM_ROLES = { vault: 'Сховище з руною-замком', traps: 'Зал пасток', braziers: 'Загадка жаровень', shrine: 'Святилище', ambush: 'Засідка', vein: 'Рудна жила', pact: 'Кривавий вівтар', captive: 'Бранець', mimic: 'Підозріла скриня' };
// Every barrow has its own character, the same for everyone in this world
export const TWISTS = {
  plain: null,
  dark: { n: 'Безпросвітний', d: 'Смолоскипи згасли. Візьми ліхтар (L)' },
  hoard: { n: 'Скарбниця', d: 'Скринь більше, але не всі вони скрині' },
  restless: { n: 'Неспокійний', d: 'Мертвих більше, та вони слабші' },
  trapped: { n: 'Підступний', d: 'Пастки на кожному кроці' },
  mine: { n: 'Стара копальня', d: 'У стінах лишилася руда' },
};
const hash = id => [...id].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
export function twistOf(site) { return site.id === 'd1' || kindOf(site) ? 'plain' : ['plain', 'dark', 'hoard', 'restless', 'trapped', 'mine'][hash(site.id + 't') % 6]; }
export function dungeonFloors(site) { return kindOf(site) ? 1 : site.tier === 1 ? 2 : 2 + hash(site.id) % 3; } // 2 to 4 floors

export function buildDungeon(site, seedNum, floor = 0, heat = 0) {
  const rng = mulberry(seedNum ^ (site.id.charCodeAt(1) * 7919 + site.id.length * 104729 + Number(site.id.slice(1)) * 65537) ^ (floor * 0x9E3779B1) ^ (heat * 0x85EBCA6B));
  const tier = Math.max(1, Math.min(5, site.tier)), T = THEMES[tier];
  const floors = dungeonFloors(site), last = floor === floors - 1;
  const style = kindOf(site) ? site.barrow : site.tier === 1 && floor === 0 ? 'halls' : ['halls', 'cave', 'crypt', 'maze', 'ring'][Math.floor(rng() * 5)], twist = twistOf(site);
  const plan = kindOf(site) ? PLANS[site.barrow](site, rng) : null; // the special barrows have a plan of their own (barrows.js)
  const N = plan ? plan.N : 13 + 2 * Math.min(floor, 2), open = plan ? plan.open : new Uint8Array(N * N), at = (i, j) => (i < 0 || j < 0 || i >= N || j >= N) ? 0 : open[j * N + i];
  const carve = (i, j) => { if (i > 0 && j > 0 && i < N - 1 && j < N - 1) open[j * N + i] = 1; };
  const mid = Math.floor(N / 2), start = { i: mid, j: N - 2 };
  carve(start.i, start.j); carve(start.i, start.j - 1); carve(start.i, start.j - 2);
  const rooms = plan ? plan.rooms : [{ i: start.i, j: start.j - 2, w: 1, h: 3, start: true }];
  const nRooms = 5 + floor + Math.floor(rng() * 3);
  const fits = (i, j, w, h) => i >= 1 && j >= 1 && i + w <= N - 1 && j + h <= N - 3 && !rooms.some(o => i < o.i + o.w + 1 && i + w + 1 > o.i && j < o.j + o.h + 1 && j + h + 1 > o.j);
  if (plan) { /* carved already */ } else if (style === 'maze') {
    // narrow passages on every second cell, opened in places so there is always a way around, plus a few chambers
    const seen = new Set(), stack = [[1 + 2 * Math.floor(mid / 2), N - 4 - (N - 4 + 1) % 2]]; carve(...stack[0]); seen.add(stack[0].join());
    while (stack.length) {
      const [x, y] = stack[stack.length - 1], nb = [[2, 0], [-2, 0], [0, 2], [0, -2]].map(([a, b]) => [x + a, y + b, x + a / 2, y + b / 2]).filter(([a, b]) => a >= 1 && b >= 1 && a <= N - 2 && b <= N - 4 && !seen.has(a + ',' + b));
      if (!nb.length) { stack.pop(); continue; }
      const [a, b, p, q] = nb[Math.floor(rng() * nb.length)]; carve(p, q); carve(a, b); seen.add(a + ',' + b); stack.push([a, b]);
    }
    for (let k = 0; k < N; k++) carve(1 + Math.floor(rng() * (N - 2)), 1 + Math.floor(rng() * (N - 5)));
    const [mx, my] = [1 + 2 * Math.floor(mid / 2), N - 4 - (N - 4 + 1) % 2]; for (let y = Math.min(my, N - 4); y <= N - 3; y++) carve(mx, y); for (let x = Math.min(mx, mid); x <= Math.max(mx, mid); x++) carve(x, N - 4);
    for (let r = 0; r < 80 && rooms.length < nRooms + 1; r++) { const i = 1 + Math.floor(rng() * (N - 4)), j = 1 + Math.floor(rng() * (N - 6)); if (fits(i, j, 2, 2)) rooms.push({ i, j, w: 2, h: 2 }); }
  } else if (style === 'ring') {
    // a gallery all around, chambers in the corners and a big hall in the middle, reached from two sides
    const a = 2, b = N - 3, t = N - 4; for (let i = a; i <= b; i++) { carve(i, a); carve(i, t); } for (let j = a; j <= t; j++) { carve(a, j); carve(b, j); }
    const cj = Math.floor((a + t) / 2); rooms.push({ i: mid - 1, j: cj - 1, w: 3, h: 3, hub: true }); const side = rng() < .5;
    for (let k = 0; k < N; k++) { if (side) { if (k >= a && k <= b) carve(k, cj); } else if (k >= a && k <= t) carve(mid, k); }
    for (const [i, j] of [[1, 1], [N - 3, 1], [1, N - 5], [N - 3, N - 5], [mid - 1, 1]]) if (!rooms.some(o => i < o.i + o.w && i + 2 > o.i && j < o.j + o.h && j + 2 > o.j)) rooms.push({ i, j, w: 2, h: 2 });
  } else if (style === 'crypt') {
    // a long central nave with chambers on both sides
    for (let j = 1; j <= N - 2; j++) carve(mid, j);
    for (let j = N - 5; j >= 1 && rooms.length < nRooms + 1; j -= 3) for (const side of [-1, 1]) {
      const w = 2 + Math.floor(rng() * 2), h = 2, i = side < 0 ? mid - 1 - w : mid + 2;
      if (fits(i, j - 1, w, h) && rooms.length < nRooms + 1) { rooms.push({ i, j: j - 1, w, h }); for (let x = Math.min(mid, i + w); x <= Math.max(mid, i - 1); x++) carve(x, j); }
    }
    rooms.push({ i: mid - 1, j: 1, w: 3, h: 2 });
  } else {
    for (let r = 0; r < 60 && rooms.length < nRooms + 1; r++) {
      const w = 2 + Math.floor(rng() * 2), h = 2 + Math.floor(rng() * 2);
      const i = 1 + Math.floor(rng() * (N - w - 2)), j = 1 + Math.floor(rng() * (N - h - 3));
      if (fits(i, j, w, h)) rooms.push({ i, j, w, h });
    }
  }
  if (!plan) for (const rm of rooms) for (let a = 0; a < rm.w; a++) for (let b = 0; b < rm.h; b++) {
    if (style === 'cave' && !rm.start && rm.w * rm.h > 4 && (a === 0 || a === rm.w - 1) && (b === 0 || b === rm.h - 1) && rng() < .5) continue; // ragged corners
    carve(rm.i + a, rm.j + b);
  }
  const link = (A, B) => {
    let x = A.i, y = A.j; const tx = B.i, ty = B.j;
    if (style === 'cave') { // wobbly tunnel biased toward the target
      for (let g = 0; g < 200 && (x !== tx || y !== ty); g++) {
        if (rng() < .7) { if (x !== tx && (y === ty || rng() < .5)) x += Math.sign(tx - x); else y += Math.sign(ty - y); }
        else { if (rng() < .5) x = Math.max(1, Math.min(N - 2, x + (rng() < .5 ? -1 : 1))); else y = Math.max(1, Math.min(N - 2, y + (rng() < .5 ? -1 : 1))); }
        carve(x, y);
      }
      return;
    }
    const stepX = () => { while (x !== tx) { x += Math.sign(tx - x); carve(x, y); } };
    const stepY = () => { while (y !== ty) { y += Math.sign(ty - y); carve(x, y); } };
    if (rng() < .5) { stepX(); stepY(); } else { stepY(); stepX(); }
  };
  if (style === 'halls' || style === 'cave') {
    for (let k = 1; k < rooms.length; k++) link(rooms[k - 1], rooms[k]);
    for (let k = 2; k < rooms.length; k++) if (rng() < .3) link(rooms[k - 2], rooms[k]); // loops
  }
  // ---------- room roles ----------
  const others = rooms.filter(r => !r.start);
  let far = null;
  if (!plan) {
    far = others.find(r => r.hub) || others.reduce((a, b) => (Math.hypot(b.i - start.i, b.j - start.j) > Math.hypot(a.i - start.i, a.j - start.j) ? b : a), others[0]);
    far.role = 'boss';
    const pool = ['vault', 'traps', 'braziers', 'shrine', 'ambush', 'vein', 'pact', 'captive', 'mimic'].sort(() => rng() - .5);
    const lead = { hoard: ['mimic', 'vault'], restless: ['ambush'], trapped: ['traps', 'traps'], mine: ['vein', 'vein'] }[twist]; if (lead) pool.unshift(...lead);
    const free = others.filter(r => r !== far).sort(() => rng() - .5);
    const nSpecial = Math.min(free.length - 1, 3 + floor);
    for (let k = 0; k < nSpecial; k++) free[k].role = pool[k % pool.length] === 'vault' && free.slice(0, k).some(r => r.role === 'vault') || pool[k % pool.length] === 'braziers' && free.slice(0, k).some(r => r.role === 'braziers') ? 'normal' : pool[k % pool.length]; // one lock and one riddle per floor
    for (const r of free) r.role ||= 'normal';
  }
  // ---------- geometry ----------
  const posts = [], solids = []; // pillars [x, z, height], heavy things [x, z, half width, half depth]
  const ox = DUNGEON_X - N * CELL / 2, oz = -N * CELL / 2;
  const cx = i => ox + (i + .5) * CELL, cz = j => oz + (j + .5) * CELL;
  if (style !== 'cave') for (const rm of rooms) if (rm.w * rm.h >= 4 && !(plan && rm.hub)) for (const [a, b] of [[0, 0], [rm.w, 0], [0, rm.h], [rm.w, rm.h]]) posts.push([ox + (rm.i + a) * CELL + (a ? -1.2 : 1.2), oz + (rm.j + b) * CELL + (b ? -1.2 : 1.2)]);
  const group = new THREE.Group(), stone = cryptMat(tier), doors = [[start.i, start.j, 0, 1]];
  const sx = cx(start.i), sz = cz(start.j) + CELL / 2 - 1.2;
  // ---------- contents ----------
  const roomBox = rm => ({ x0: ox + rm.i * CELL, z0: oz + rm.j * CELL, x1: ox + (rm.i + rm.w) * CELL, z1: oz + (rm.j + rm.h) * CELL });
  const roomPt = (rm, m = 1.2) => { const b = roomBox(rm); return { x: b.x0 + m + rng() * (b.x1 - b.x0 - 2 * m), z: b.z0 + m + rng() * (b.z1 - b.z0 - 2 * m) }; };
  const isOpenAt = (x, z) => at(Math.floor((x - ox) / CELL), Math.floor((z - oz) / CELL));
  const okPt = (rm, m) => { for (let t = 0; t < 20; t++) { const p = roomPt(rm, m); if ([-.6, .6].every(a => [-.6, .6].every(b => isOpenAt(p.x + a, p.z + b))) && !posts.some(([x, z]) => Math.abs(p.x - x) < 1.1 && Math.abs(p.z - z) < 1.1) && !solids.some(([x, z, w, d]) => Math.abs(p.x - x) < w + .7 && Math.abs(p.z - z) < d + .7)) return p; } const b = roomBox(rm); return { x: cx(rm.i), z: cz(rm.j) }; };
  const tag = 'f' + floor + (heat ? 'h' + heat : '');
  const chests = [], spawns = [], traps = [], braziers = [], levers = [], shrines = [], ambushes = [], veins = [], pacts = [], captives = [], mimics = [];
  let vault = null, down = null;
  const addChest = (rm, k, big, extra = {}) => { const p = extra.p || { x: ox + (rm.i + rm.w / 2) * CELL, z: oz + (rm.j + .5) * CELL - CELL / 2 + 1 }; if (!isOpenAt(p.x, p.z)) Object.assign(p, okPt(rm, 1.5)); const ch = { id: site.id + tag + 'c' + k, x: p.x, z: p.z, big, ...extra }; delete ch.p; chests.push(ch); return ch; };
  const lamps = [], special = plan ? FURNISH[site.barrow](plan, { group, tier, cx, cz, okPt, addChest, spawns, braziers, solids, posts, doors, lamps }) : null;
  others.forEach((rm, k) => {
    const role = rm.role, box = roomBox(rm);
    if (['throne', 'guard', 'forge', 'workshop', 'coal'].includes(role)) return; // furnished by the plan
    if (role === 'boss') {
      for (let e = 0; e < 2 + Math.min(floor, 1); e++) { const p = okPt(rm, 1.5); spawns.push({ ...p, elite: e === 0, guardian: e === 0 && last, stairs: !last }); }
      addChest(rm, k, last, last ? { guardian: true } : {});
      if (!last) { const p = { x: ox + (rm.i + rm.w / 2) * CELL, z: oz + (rm.j + rm.h) * CELL - 1.6 }; if (!isOpenAt(p.x, p.z)) Object.assign(p, okPt(rm, 1.6)); down = p;
        const g = make.stairs(tier); g.position.set(p.x, 0, p.z); group.add(g); }
      return;
    }
    if (role === 'vault') {
      const ch = addChest(rm, k, true, { locked: true }); vault = { chest: ch, x: ch.x, z: ch.z };
      const cage = make.cage(tier, 1.15); cage.position.set(ch.x, 0, ch.z); group.add(cage); vault.cage = cage;
      return;
    }
    if (role === 'traps') {
      for (let a = 0; a < rm.w; a++) for (let b = 0; b < rm.h; b++) for (const [u, v] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) {
        if (rng() < .55) traps.push({ x: cx(rm.i + a) + u, z: cz(rm.j + b) + v, r: 1.25, ph: (a + b) % 2 * 1.6 + (u > 0 ? .8 : 0), kind: T.fire ? 'fire' : 'spike' });
      }
      addChest(rm, k, rng() < .5);
      return;
    }
    if (role === 'braziers') {
      const n = 3 + (floor > 0 ? 1 : 0);
      for (let b = 0; b < n; b++) { const p = okPt(rm, 1.4); braziers.push({ ...p, lit: 0 }); }
      const ch = addChest(rm, k, true, { hidden: true }); return;
    }
    if (role === 'shrine') { const p = { x: (box.x0 + box.x1) / 2, z: (box.z0 + box.z1) / 2 }; if (!isOpenAt(p.x, p.z)) Object.assign(p, okPt(rm, 1.5)); shrines.push({ ...p, used: false }); return; }
    if (role === 'ambush') { ambushes.push({ ...box, done: false, n: 3 + floor, pts: [0, 1, 2, 3, 4].map(() => okPt(rm, 1)) }); addChest(rm, k, false); return; }
    if (role === 'vein') { for (let v = 0; v < 2; v++) veins.push({ ...okPt(rm, 1.3), left: 3 }); spawns.push({ ...okPt(rm, 1), elite: false }); return; }
    if (role === 'pact') { pacts.push({ ...okPt(rm, 1.6), used: false, pts: [0, 1, 2].map(() => okPt(rm, 1)) }); addChest(rm, k, true, { hidden: true, pact: pacts.length - 1 }); return; }
    if (role === 'captive') { captives.push({ ...okPt(rm, 1.5), free: false }); for (let e = 0; e < 2 + (floor > 0 ? 1 : 0); e++) spawns.push({ ...okPt(rm, 1), elite: false, jailer: true }); return; }
    if (role === 'mimic') { mimics.push({ ...okPt(rm, 1.5), done: false }); if (rng() < .5) addChest(rm, k, false); return; }
    const n = 1 + Math.floor(rng() * 2) + (floor > 0 ? 1 : 0) + (twist === 'restless' ? 2 : 0);
    for (let e = 0; e < n; e++) spawns.push({ ...okPt(rm, 1), elite: false });
    if (rng() < (twist === 'hoard' ? .95 : .5)) addChest(rm, k, false);
  });
  // corridor traps on deeper floors
  if (site.tier >= 2 || floor > 0) for (let j = 1; j < N - 3; j++) for (let i = 1; i < N - 1; i++) {
    if (!at(i, j) || rooms.some(r => i >= r.i && i < r.i + r.w && j >= r.j && j < r.j + r.h)) continue;
    if (rng() < .06 + floor * .03 + (twist === 'trapped' ? .16 : 0)) traps.push({ x: cx(i), z: cz(j), r: 1.6, ph: rng() * 3, kind: T.fire ? 'fire' : 'spike' });
  }
  // levers that unlock the vault: placed in other rooms
  if (vault) {
    const cand = others.filter(r => r.role !== 'vault' && r.role !== 'boss' && r.role !== 'workshop').sort(() => rng() - .5).slice(0, 2);
    if (!cand.length) cand.push(far || rooms.find(r => r.hub));
    for (const rm of cand) { const p = okPt(rm, 1.2); levers.push({ ...p, on: false }); }
  }
  // meshes for traps / braziers / levers / shrines
  const iron = 0x6a6f78, spikes = () => { const gs = [], q = mulberry(5); for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) gs.push(tint(place(new THREE.ConeGeometry(.055, .75 + q() * .2, 5), (a - 1.5) * .4, .36, (b - 1.5) * .4, (q() - .5) * .2, 0, (q() - .5) * .2), 0x4a3a34, 0x9aa0a8)); return mergeGeometries(gs); }, spikeGeo = traps.length ? spikes() : null;
  const plate = traps.length ? (() => { const m = mason(tier, 57); for (const s of [-1, 1]) m.bar(2, .1, .16, 0, .02, s * .95, iron).bar(.16, .1, 2, s * .95, .02, 0, iron); for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) m.add(tint(new THREE.CircleGeometry(.11, 7).rotateX(-Math.PI / 2).translate((a - 1.5) * .4, .055, (b - 1.5) * .4), T.fire ? 0x7a2a0c : 0x050505)); m.add(tint(new THREE.BoxGeometry(1.8, .08, 1.8), 0x2c2a28)); return m.done(); })() : null, blaze = traps.some(t => t.kind === 'fire') ? flame(4, 0xff6a1a) : null;
  for (const t of traps) {
    const g = new THREE.Group(); g.position.set(t.x, 0, t.z); group.add(g); g.add(mesh(plate, stone));
    if (t.kind === 'fire') { const f = mesh(blaze, shine(2.6, 1)); f.visible = false; g.add(f); t.mesh = f; }
    else { const sp = mesh(spikeGeo, stone); sp.position.y = -.75; g.add(sp); t.mesh = sp; }
    t.warn = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.75), new THREE.MeshBasicMaterial({ color: 0xff3a1a, transparent: true, opacity: 0, depthWrite: false })); t.warn.rotation.x = -Math.PI / 2; t.warn.position.y = .075; g.add(t.warn);
  }
  const stand = (o, m) => { m.g.position.set(o.x, 0, o.z); group.add(m.g); return m; };
  for (const b of braziers) if (!b.flame) b.flame = stand(b, make.brazier(tier)).flame;
  for (const l of levers) l.handle = stand(l, make.lever(tier)).handle;
  for (const s of shrines) s.rune = stand(s, make.shrine(tier)).rune;
  const oreCol = [0xd2783a, 0xd2783a, 0xa9b2bc, 0xe8eef5, 0x7a3ab0][tier - 1];
  for (const v of veins) v.g = stand(v, { g: make.vein(tier, oreCol) }).g;
  for (const p of pacts) p.rune = stand(p, make.pact(tier)).rune;
  for (const p of captives) {
    const g = p.g = stand(p, { g: new THREE.Group() }).g; p.cage = make.cage(tier); g.add(p.cage);
    bx(g, .5, .8, .32, M(0x4a6a8a), 0, .7, 0); const h = new THREE.Mesh(new THREE.SphereGeometry(.2, 10, 8), M(0xdcaa84)); h.position.y = 1.3; g.add(h); bx(g, .24, .24, .1, M(0x9a5a26), 0, 1.18, .16);
  }
  for (const q of mimics) { const g = makeChest(true); g.position.set(q.x, 0, q.z); g.rotation.y = Math.PI; group.add(g); q.g = g; }
  // the stone itself: with random numbers of its own, so a change of looks never moves the contents
  { const [pg, day] = portal(tier); group.add(mesh(pg, stone, sx, 0, sz + 1.2, Math.PI), mesh(day, shine(1.5), sx, 0, sz + 1.2, Math.PI)); lamps.push({ x: sx, y: 2.6, z: sz, c: 0xbfdcff, i: 11, r: 11 }); }
  const { lamps: torches, cull, bulky } = layStone({ group, tier, style, N, at, ox, oz, rooms, posts, tall: plan?.tall, doors, timber: twist === 'mine', dark: twist === 'dark' }, mulberry(seedNum ^ hash(site.id + 'look' + floor))); torches.push(...lamps);
  for (const ch of chests) if (ch.hidden) ch.visible = false;
  const blocked = (x, z, r = .4) => {
    for (const [dx, dz] of [[-r, -r], [r, -r], [-r, r], [r, r]]) {
      const i = Math.floor((x + dx - ox) / CELL), j = Math.floor((z + dz - oz) / CELL);
      if (!at(i, j)) return true;
    }
    for (const [px, pz, w, d] of solids) if (Math.abs(x - px) < w + r * .75 && Math.abs(z - pz) < d + r * .75) return true;
    for (const [px, pz] of posts) if (Math.abs(x - px) < .4 + r * .75 && Math.abs(z - pz) < .4 + r * .75) return true;
    return false;
  };
  const shape = open.slice(); if (special?.gate) open[special.gate[1] * N + special.gate[0]] = 0; // the light sees through a gate, nobody walks through it
  return { kind: plan ? site.barrow : null, [site.barrow || 'plain']: special, shape, cull, hides: (x, z) => blocked(x, z, .45) || bulky.some(([a, b, w, d]) => Math.abs(x - a) < w + .3 && Math.abs(z - b) < d + .3), bake() { bakeGlow(this, this.torches); }, site, floor, floors, last, heat, style, theme: T, group, N, open, ox, oz, CELL, start: { x: sx, z: sz - 3 }, exit: { x: sx, z: sz }, down, torches, chests, spawns, blocked, traps, braziers, levers, shrines, ambushes, vault, rooms, twist, veins, pacts, captives, mimics };
}
