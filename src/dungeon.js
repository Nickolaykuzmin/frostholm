// Points of interest: ruins with treasure chests, barrow entrances, and procedural underground dungeons + loot.
import * as THREE from 'three';
import { refine } from './timber.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry } from './noise.js';
import { detail } from './detail.js';
import { RUNES } from './config.js';
import { propMaterial, treeMaterial } from './gfx.js';
import { limb, joinLeafy, leafCrown, leafDepth } from './foliage.js';
import { hewn, cutRock, weather, place, dressStones, carving, STONE } from './stone.js';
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

export function makeChest(fancy) {
  const g = new THREE.Group();
  bx(g, 1.1, .55, .7, MAT.wood, 0, .28, 0);
  const lid = new THREE.Group(); lid.position.set(0, .56, -.35); g.add(lid);
  bx(lid, 1.12, .22, .72, MAT.wood2, 0, .11, .35);
  for (const x of [-.4, .4]) { bx(g, .08, .58, .74, fancy ? MAT.gold : MAT.iron, x, .29, 0); bx(lid, .08, .24, .74, fancy ? MAT.gold : MAT.iron, x, .12, .35); }
  bx(g, .16, .18, .05, fancy ? MAT.gold : MAT.iron, 0, .45, .37);
  g.userData.lid = lid; refine(g, new Map([[MAT.wood, 'wood'], [MAT.wood2, 'wood']]));
  return g;
}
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
function makeEntrance(tier, ground = () => 0, kind = null) {
  const g = new THREE.Group(), q = mulberry(447 + tier * 31), at = (x, z) => ground(x, z) + .05, stones = [], plants = [], hot = tier >= 4, runeC = kind === 'oath' ? 0xff5a3a : kind === 'forge' ? 0xffb03a : hot ? 0xff7a3a : 0x7fd8ff, rune = glow(runeC, 2.2); rockM ||= propMaterial(); plantM ||= treeMaterial();
  const base = hot ? STONE.ash : tier === 3 ? STONE.dark : STONE.grey, wet = hot ? .15 : tier === 3 ? .8 : .55; let n = tier * 100;
  const put = (geo, x, y, z, rx = 0, ry = 0, rz = 0, moss = wet, c = base) => stones.push(weather(place(geo, x, y, z, rx, ry, rz), c, { moss, seed: ++n, y0: at(x, z) }));
  // what stops the hero: plain unseen boxes, the same ones as always
  const solid = (...a) => { const o = bx(g, ...a); o.visible = false; o.castShadow = false; }; for (const x of [-1.5, 1.5]) solid(.8, 3.4, .8, MAT.stone, x, 1.6, 2.2); solid(4, .8, 1, MAT.stone, 0, 3.5, 2.2); for (const x of [-3, 3]) solid(.7, 2.2, .5, MAT.stone2, x, 1.1, 3.5, x * .1);
  // the mound: turf over earth, a little uneven
  { const m = new THREE.SphereGeometry(6, 44, 20, 0, Math.PI * 2, 0, Math.PI / 2), p = m.attributes.position, c = new Float32Array(p.count * 3), A = new THREE.Color(hot ? 0x4a4440 : tier === 3 ? 0x4b4d2c : tier === 2 ? 0x445a34 : 0x55703a), B = new THREE.Color(hot ? 0x35302e : tier === 3 ? 0x3a3a26 : 0x7a8444), t = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), w = Math.sin(x * 1.3 + tier) * Math.cos(z * 1.1) + Math.sin(x * 2.9 + z * 2.3) * .5; p.setXYZ(i, x * (1 + w * .012), y * .55 * (1 + w * .035) - .3 - (y < .1 ? 1.2 : 0), z * (1 + w * .012) - 3); t.copy(A).lerp(B, .5 + w * .33).multiplyScalar(.8 + .25 * y / 6); c.set([t.r, t.g, t.b], i * 3); if (Math.abs(x) < 2.1 && p.getZ(i) > 1.4) p.setZ(i, 1.4); }
    m.setAttribute('color', new THREE.BufferAttribute(c, 3)); m.computeVertexNormals(); plants.push(m); }
  const moundY = (x, z) => { const k = (x * x + (z + 3) ** 2) / 36; return k < 1 ? 3.3 * Math.sqrt(1 - k) - .3 : at(x, z); };
  // the doorway: two leaning uprights, a lintel, a mossy capstone, a dark passage with a threshold
  for (const s of [-1, 1]) { put(hewn(.98, 3.75, 1.02, n, { taper: .1 }), s * 1.56, 1.45, 2.2, 0, 0, s * .045, wet * .55); put(hewn(.7, 3.1, 1.5, n + 3), s * 1.32, 1.3, 1.35, 0, 0, 0, .2, STONE.dark); }
  put(hewn(4.6, .86, 1.28, n, { rough: .9 }), 0, 3.62, 2.2, 0, 0, .012, wet * .8); put(hewn(3.7, .46, 1.6, n + 1), .15, 4.2, 1.95, .05, .03, -.02, 1); put(hewn(2.5, .3, .9, n + 2), 0, .02, 2.75, 0, 0, 0, .1, STONE.warm);
  bx(g, 2.3, 3.3, .2, MAT.dark, 0, 1.6, 1.95).castShadow = false;
  for (const s of [-1, 1]) { const c = carving('spiral', .64, 2.35, runeC); c.position.set(s * 1.54, 1.62, 2.775); c.rotation.set(-.02, 0, s * .045); g.add(c); }
  { const c = carving('spiral', .62, 3.5, runeC); c.position.set(0, 3.62, 2.9); c.rotation.z = Math.PI / 2; g.add(c); const d = new THREE.Mesh(new THREE.OctahedronGeometry(.11), rune); d.position.set(0, 4.42, 2.72); d.scale.set(1, 1.5, .5); g.add(d); }
  // the kerb: tall slabs beside the door, lower and lower around the mound
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const a = .44 + i * .275 + (q() - .5) * .05, h = Math.max(.75, 2.75 - i * .42) * (.9 + q() * .2), w = 1.15 + q() * .45, R = 5.95, x = s * Math.sin(a) * R, z = Math.cos(a) * R - 3; put(hewn(w, h + .9, .6 + q() * .3, n, { taper: .14, round: .25 }), x, at(x, z) + h / 2 - .45, z, -.09, s * a, (q() - .5) * .14); }
  // standing stones on both sides of the path; the first pair glows
  for (const [i, x, z, h] of [[0, -3, 3.5, 2.3], [0, 3, 3.5, 2.3], [1, 3.5, 7.3, 1.9], [1, 6.6, 1.6, 2.5], [1, -7, .6, 2.1], [1, -5.4, -7.2, 2.4], [1, 5.2, -7.6, 1.8]]) { const y = at(x, z), rz = (q() - .5) * .13, ry = i ? q() * 3 : x * -.06; put(hewn(.82, h + .8, .5, n, { taper: .2, round: .4 }), x, y + h / 2 - .4, z, 0, ry, rz, wet * .9); if (!i) { const c = carving('coil', .56, 1.35, runeC); c.position.set(x + Math.sin(ry) * .29, y + 1.12, z + Math.cos(ry) * .29); c.rotation.set(0, ry, rz); g.add(c); const d = new THREE.Mesh(new THREE.OctahedronGeometry(.075), rune); d.position.set(x + Math.sin(ry) * .28, y + 1.98, z + Math.cos(ry) * .28); g.add(d); } }
  for (let i = 0; i < 15; i++) { const s = i % 2 ? 1 : -1, x = s * (2.5 + q() * 3.6), z = 3.3 + q() * 4.2, r = .22 + q() * q() * .75; if (Math.hypot(x + 4.3, z - 4.7) < 1.5 || Math.hypot(Math.abs(x) - 3, z - 3.5) < .7) continue; put(cutRock(r, n), x, at(x, z) + r * .22, z, 0, q() * 6, 0, .75); }
  if (!kind) { const x = 2.55, z = 6.1, y = at(x, z); let h = y; for (const r of [.46, .36, .27, .18]) { put(cutRock(r, n + 2, { sq: .5 }), x + (q() - .5) * .08, h + r * .42, z + (q() - .5) * .08, 0, q() * 6, 0, r > .4 ? .7 : .15); h += r * .82; } } // a cairn
  // flat stones sunk in the path, on whatever slope the land has
  for (let z = 3.3; z < 11.5; z += .62) for (let k = 0; k < 2; k++) { if (q() < .13 + z * .02) continue; const x = Math.sin(z * .55) * .32 + (k - .5) * (.86 + q() * .3), zz = z + (q() - .5) * .3, e = .3, y = at(x, zz); put(cutRock(.34 + q() * .17, n, { sq: .22, detail: 1, cuts: 9 }), x, y + .005, zz, Math.atan2(at(x, zz + e) - at(x, zz - e), 2 * e) * -1, q() * 6, 0, -.6, STONE.warm); }
  // The landmark: a pine that split in two, with a lantern on its branch and a carved stone at its foot
  const T = new THREE.Vector3(-4.3, at(-4.3, 4.7), 4.7); g.userData.landmark = { position: T };
  if (tier <= 3) {
    const tr = p => p.map(([x, y, z, r]) => [x + T.x, y + T.y, z + T.z, r]), bark = tier === 3 ? 0x4e4538 : 0x5c4a3a, L = (p, s = 8) => plants.push(limb(tr(p), bark, s)), pads = [];
    L([[0, -.6, 0, 1.05], [0, .1, 0, .8], [.04, .8, 0, .62], [0, 1.5, 0, .6], [0, 2.05, 0, .5]], 11);
    L([[.05, 1.2, 0, .45], [-.42, 2.1, .03, .42], [-1.05, 3.1, .1, .34], [-1.35, 4.3, .06, .27], [-1.1, 5.5, 0, .18], [-1.3, 6.6, .1, .06]], 9); L([[-.05, 1.25, 0, .42], [.55, 2.2, -.04, .38], [1.25, 3.1, -.2, .3], [1.6, 4.2, -.38, .22], [1.35, 5.3, -.5, .13], [1.6, 6.1, -.5, .04]], 9);
    for (let i = 0; i < 7; i++) { const a = i * .9 + .2, R = 1.5 + q() * .6; L([[Math.cos(a) * .35, .75, Math.sin(a) * .35, .34], [Math.cos(a) * R * .6, .16, Math.sin(a) * R * .6, .22], [Math.cos(a) * R, at(T.x + Math.cos(a) * R, T.z + Math.sin(a) * R) - T.y - .12, Math.sin(a) * R, .06]], 6); }
    for (const [x, y, z, X, Y, Z] of [[-1.3, 4.1, .06, -3.1, 4.9, .7], [-1.2, 4.9, 0, -2.1, 5.7, -1.4], [-1.1, 5.4, 0, .2, 6.2, .8], [1.55, 4, -.35, 3.2, 4.6, .3], [1.5, 4.6, -.4, 2.2, 5.5, -1.7], [1.4, 5.1, -.5, .5, 5.9, -1], [-1.05, 3.2, .1, -2.4, 3.7, -.9]]) { L([[x, y, z, .15], [(x + X) / 2, (y + Y) / 2 - .12, (z + Z) / 2, .09], [X, Y, Z, .03]], 5); pads.push([X, Y + .15, Z, .95 + q() * .25], [(x + X) / 2, (y + Y) / 2 + .35, (z + Z) / 2, .7]); }
    L([[.95, 2.75, -.15, .1], [1.35, 3.1, .02, .07], [1.62, 3.12, .06, .03]], 5); pads.push([-1.3, 6.7, .1, 1.05], [1.6, 6.2, -.5, .95]);
    if (tier < 3) plants.push(leafCrown(pads.map(([x, y, z, r]) => [x + T.x, y + T.y, z + T.z, r]), tier === 2 ? [0x35553c, 0x2b4a36] : [0x4c6b3a, 0x3d5c36, 0x5d7a42], { per: 13, size: .85, seed: 77 + tier, flat: .45 }));
    for (let i = 0; i < 8; i++) { const a = q() * 6.28, r = .5 + q() * .5, y = .3 + q() * 1; stones.push(weather(place(cutRock(.2 + q() * .16, n++, { detail: 1, sq: .5 }), T.x + Math.cos(a) * r * (1.05 - y * .4), T.y + y * .7, T.z + Math.sin(a) * r * (1.05 - y * .4)), 0x5f7434, { moss: 3, seed: n })); }
  } else { put(hewn(1.1, 4.4, .8, n, { taper: .45 }), T.x, T.y + 1.8, T.z, 0, .3, -.12, .05); put(hewn(.7, 2.8, .6, n, { taper: .5 }), T.x + .8, T.y + 1.1, T.z - .3, 0, .9, .3, .05); }
  { const x = T.x + 1.15, z = T.z + 1.05, y = at(x, z); put(hewn(1.15, 2.5, .42, n, { taper: .1, round: .55, rough: .8 }), x, y + .75, z, -.05, .22, .02, wet * .75); const c = carving('coil', .86, 1.62, runeC); c.position.set(x + Math.sin(.22) * .262, y + 1.0, z + Math.cos(.22) * .262); c.rotation.set(-.05, .22, .02, 'YXZ'); g.add(c); }
  // the lantern
  const lamp = glow(0xff922c, 3), lx = T.x + 1.62, ly = T.y + 2.59, lz = T.z + .06, iron = new THREE.Group(); g.add(iron); const b = (w, h, d, m, x, y, z) => bx(iron, w, h, d, m, lx + x, ly + y, lz + z);
  b(.03, .5, .03, MAT.iron, 0, .47, 0); b(.23, .33, .23, lamp, 0, 0, 0); b(.36, .05, .36, MAT.iron, 0, -.19, 0); b(.36, .05, .36, MAT.iron, 0, .19, 0); b(.22, .08, .22, MAT.iron, 0, .25, 0); for (const x of [-.14, .14]) for (const z of [-.14, .14]) b(.03, .36, .03, MAT.iron, x, 0, z);
  // What waits below shows from afar. A hall of the oath: shields along the kerb and over the door, spears on the mound, two war poles by the path. A cold forge: a broken chimney, slag, an anvil.
  if (kind === 'oath') {
    const Q = [], sh = (i, r, x, y, z, rx, ry, rz = 0) => Q.push(place(shieldGeo(i, r), x, y, z, rx, ry, rz)), pole = (x0, y0, z0, x, y, z, r = .06) => plants.push(limb([[x0, y0, z0, r], [(x0 + x) / 2, (y0 + y) / 2, (z0 + z) / 2, r * .9], [x, y, z, r * .8]], 0x5c4430, 6)), tip = (x, y, z, rz = 0) => Q.push(tint(place(new THREE.ConeGeometry(.1, .5, 4).scale(1, 1, .45), x, y, z, 0, 0, rz), 0x5a5f66, 0xb4bac2));
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const a = .5 + i * .27, x = s * Math.sin(a) * 6.42, z = Math.cos(a) * 6.42 - 3; sh(i + (s > 0 ? 2 : 0), .66 - i * .03, x, at(x, z) + 1.75 - i * .24, z, -.12, s * a); }
    for (const s of [-1, 1]) { pole(-s * 1.15, 3.85, 2.75, s * 1.35, 6.5, 2.62, .05); tip(s * 1.52, 6.72, 2.61, s * -.76); } sh(0, .82, 0, 5.05, 2.82, -.04, 0);
    for (let i = 0; i < 7; i++) { const x = -3.4 + i * 1.13, z = -1.9 - Math.abs(i - 3) * .28, y = moundY(x, z), k = (i - 3) * .07; pole(x, y - .3, z, x + k * 2.6, y + 2.5 + (i % 2) * .35, z, .045); tip(x + k * 2.85, y + 2.72 + (i % 2) * .35, z, -k); }
    for (const s of [-1, 1]) { const x = s * 2.35, z = 6.1, y = at(x, z); pole(x, y - .4, z, x + s * .1, y + 5, z, .1); pole(x - .75, y + 4.35, z + .02, x + .95, y + 4.4, z + .02, .06); tip(x + s * .1, y + 5.2, z); sh(s > 0 ? 1 : 3, .6, x + s * .07, y + 3.45, z + .16, 0, 0); sh(s > 0 ? 2 : 0, .5, x + s * .05, y + 2.35, z + .16, 0, 0); solid(.3, 4, .3, MAT.stone, x, y + 2, z); const c = new THREE.PlaneGeometry(.52, 1.3, 3, 5), v = c.attributes.position; for (let i = 0; i < v.count; i++) { const k = .5 - v.getY(i) / 1.3; v.setZ(i, Math.sin(k * 5 + v.getX(i) * 6) * .08 * k); if (k > .95) v.setY(i, v.getY(i) + q() * .3); } for (const e of [-.5, .72]) Q.push(tint(place(c.clone(), x + e, y + 3.72, z + .03), 0x4a1a14, 0x9c3324)); }
    const o = mesh(mergeGeometries(Q.map(e => { e = e.index ? e.toNonIndexed() : e; for (const k in e.attributes) if (!['position', 'normal', 'color'].includes(k)) e.deleteAttribute(k); return e; })), WAR); o.castShadow = o.receiveShadow = true; g.add(o);
  }
  if (kind === 'forge') {
    const cx = 1.5, cz = -2.6, y0 = moundY(cx, cz) - .5, dark = hot ? 0x3d3735 : 0x5b554d, soot = 0x2b2725; for (let i = 0; i < 9; i++) { const w = 2.25 - i * .13; if (i < 6) put(hewn(w, .86, w, ++n, { cell: .45, rough: .8 }), cx, y0 + .4 + i * .82, cz, 0, (q() - .5) * .1, 0, i < 2 ? .6 : -.4, i > 4 ? soot : dark); else for (const e of [-1, 1]) if (i < 8 || e < 0) put(hewn(w * .5, .84, w, ++n, { cell: .5 }), cx + e * w * .25, y0 + .4 + i * .82, cz, 0, (q() - .5) * .08, (q() - .5) * .05, -.4, soot); } solid(1.9, 6.4, 1.9, MAT.stone, cx, y0 + 3, cz);
    { const e = new THREE.Mesh(new THREE.CircleGeometry(.42, 10).rotateX(-Math.PI / 2), glow(0xff5a1a, 1.1)); e.position.set(cx + .3, y0 + 6.6, cz); g.add(e); }
    const it = mason(1, 12), ax = 2.55, az = 5.3, ay = at(ax, az); it.cyl(.36, .44, .74, ax, ay + .3, az, 0x5a3d26, 10).bar(.95, .24, .32, ax, ay + .84, az, 0x4a4e55, 0, .3).bar(.45, .16, .26, ax, ay + .68, az, 0x3a3d43, 0, .3).bar(.05, .05, .9, ax + .1, ay + 1, az + .02, 0x6a4a2e, 0, 1.1).bar(.15, .17, .34, ax - .3, ay + 1.03, az - .18, 0x5a5e66, 0, 1.1); { const c = place(new THREE.ConeGeometry(.16, .5, 8).rotateZ(-Math.PI / 2), 0, 0, 0); it.add(tint(place(c, ax + .68, ay + .87, az - .2, 0, .3), 0x5a5e66)); }
    for (const s of [-1, 1]) it.bar(.12, 2.5, .1, s * 1.02, 1.55, 2.76, 0x3a3d43, 0, 0, s * .045); for (const [x, y] of [[-1.6, 3.62], [0, 3.62], [1.6, 3.62]]) it.bar(.16, .95, .14, x, y, 2.86, 0x3a3d43); solid(.8, .9, .6, MAT.stone, ax, ay + .45, az);
    for (let i = 0; i < 34; i++) { const a = q() * 6.28, r = q() * 1.05, x = -2.35 + Math.cos(a) * r * .8, z = 6.7 + Math.sin(a) * r; it.rock(.13 + q() * .17, x, at(x, z) + .1 + (1 - r) * .42, z, { c: i % 5 ? 0x211d1b : 0x4a2a1c, moss: -9, detail: 0 }); } for (const s of [-1, 1]) { const x = s * 2.35, z = 3.15, y = at(x, z); it.cyl(.07, .16, 1, x, y + .45, z, 0x3a3d43, 6).cyl(.42, .2, .3, x, y + 1.05, z, 0x44484f, 9); for (let i = 0; i < 6; i++) it.rock(.12, x + Math.cos(i) * .2, y + 1.2, z + Math.sin(i) * .2, { c: 0x1b1715, moss: -9, detail: 0 }); }
    stones.push(it.done());
  }
  // heather and low bushes on the mound and by the stones
  if (tier < 4) for (let i = 0; i < 13; i++) { const a = q() * 6.28, r = 2.5 + q() * 4.6, x = Math.sin(a) * r, z = Math.cos(a) * r - 3; if (z > 1 && Math.abs(x) < 2.8) continue; const s = .22 + q() * .25, y = moundY(x, z); plants.push(leafCrown([[x, y + s * .5, z, s], [x + s, y + s * .3, z + s * .4, s * .8]], i % 3 === 0 && tier < 3 ? [0x8a5a74, 0x6f8446] : [0x5c7a3c, 0x74873f], { per: 7, size: .95, seed: i + 200 })); }
  const batch = (part) => { const by = new Map(); for (const o of part.children) { o.updateMatrix(); const e = o.geometry.toNonIndexed().applyMatrix4(o.matrix); if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(e); } part.clear(); for (const [m, l] of by) { const o = new THREE.Mesh(mergeGeometries(l), m); o.castShadow = !m.isMeshBasicMaterial; part.add(o); } }; batch(iron);
  for (const [m, geo] of [[rockM, mergeGeometries(stones)], [plantM, joinLeafy(plants)]]) { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; if (m === plantM) o.customDepthMaterial = leafDepth(); g.add(o); }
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
  if (site.kind === 'ruin') { const g = makeRuin(rng, ground); rockM ||= propMaterial(); dressStones(g, SKIN, rockM, site.x * 3 + site.z | 0); if (ground && site.place) sign(g, site.place, ground, mulberry(site.x * 7 + site.z * 3 | 0)); const c = makeChest(site.rank > 0); if (site.rank > 1) c.scale.setScalar(1.25); c.position.set(0, .18, 0); g.add(c); g.userData.chest = c; return g; }
  return makeEntrance(site.tier, ground || undefined, site.barrow);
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
