// Points of interest: ruins with treasure chests, barrow entrances, and procedural underground dungeons + loot.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry } from './noise.js';
import { detail } from './detail.js';
import { RUNES } from './config.js';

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
const RUNE_CH = [.02, .08, .2, 1], PLAN_CH = [.05, .2, .5, 1]; // chance of a rune, of a decor blueprint
// `cap`: the highest tier the heroes have earned (main bosses beaten + 1). A rich land gives nothing above it.
// Finished weapons and armour are never found: they are forged. A chest gives what they are made of.
export function rollLoot(tier, rng, quality = 0, cap = 5) {
  const T = Math.max(1, Math.min(5, tier, cap)), Q = quality === true ? 2 : +quality || 0, out = {}, int = (a, b) => a + Math.floor(rng() * (b - a + 1)), of = a => a[Math.floor(rng() * a.length)];
  out.coin = Math.round(int(5, 9) * (1 + .6 * (T - 1)) * [1, 1.5, 2.4, 5][Q]);
  if (rng() < RUNE_CH[Q]) out['rune_' + of(Object.keys(RUNES).filter(k => RUNES[k].need < T))] = 1;
  const pool = PRIZES[T].slice(); for (let n = [1, 1, 2, 3][Q]; n > 0; n--) {
    let r = rng() * pool.reduce((a, p) => a + p[3], 0), k = 0; while (k < pool.length - 1 && (r -= pool[k][3]) > 0) k++;
    const [id, a, b] = pool.splice(k, 1)[0]; out[id] = int(a, b);
  }
  if (rng() < PLAN_CH[Q]) out.blueprint = 1;
  { const n = [rng() < .3 ? 1 : 0, 1, T < 3 ? 1 : 2, 2][Q]; if (n) out['plan' + T] = n + (T === 4 && Q ? 1 : 0); } // recipes: the only way to learn finer gear
  if (rng() < [.15, .35, .7, 1][Q]) out.dust = int(1, 1 + Q); // for boots and amulets
  return out;
}

// ---------- shared meshes ----------
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: .85, ...o });
const MAT = { wood: M(0x8a5a32), wood2: M(0x6b4424), iron: M(0x4a4d52, { metalness: .5, roughness: .5 }), gold: M(0xd8a640, { metalness: .6, roughness: .35 }), stone: M(0x7d7c76), stone2: M(0x5e5d58), moss: M(0x4a6a34), dirt: M(0x5a4a34), dark: new THREE.MeshBasicMaterial({ color: 0x020202 }) };
for (const [k, t, o] of [['wood', 'wood', { bump: .03 }], ['wood2', 'wood', { bump: .03 }], ['iron', 'leather', { bump: .003, s: .8, amt: .6 }], ['stone', 'stone', { bump: .05 }], ['stone2', 'stone', { bump: .05 }], ['moss', 'leaf', { bump: .06, s: .5 }], ['dirt', 'rock', { bump: .06, s: .45 }]]) detail(MAT[k], t, { box: true, ...o });
const glow = (hex, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) });
function bx(p, w, h, d, m, x, y, z, ry = 0) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; p.add(o); return o; }

export function makeChest(fancy) {
  const g = new THREE.Group();
  bx(g, 1.1, .55, .7, MAT.wood, 0, .28, 0);
  const lid = new THREE.Group(); lid.position.set(0, .56, -.35); g.add(lid);
  bx(lid, 1.12, .22, .72, MAT.wood2, 0, .11, .35);
  for (const x of [-.4, .4]) { bx(g, .08, .58, .74, fancy ? MAT.gold : MAT.iron, x, .29, 0); bx(lid, .08, .24, .74, fancy ? MAT.gold : MAT.iron, x, .12, .35); }
  bx(g, .16, .18, .05, fancy ? MAT.gold : MAT.iron, 0, .45, .37);
  g.userData.lid = lid;
  return g;
}
export function openChestAnim(g) { if (g?.userData.lid) g.userData.lid.rotation.x = -1.1; }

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
function makeEntrance(tier) {
  const g = new THREE.Group();
  const mound = new THREE.Mesh(new THREE.SphereGeometry(6, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M(tier >= 4 ? 0x6a6560 : tier === 3 ? 0x4a4a32 : 0x3f5f2c));
  mound.scale.set(1, .55, 1); mound.position.set(0, -.3, -3); mound.castShadow = mound.receiveShadow = true; g.add(mound);
  for (const x of [-1.5, 1.5]) bx(g, .8, 3.4, .8, MAT.stone, x, 1.6, 2.2);
  bx(g, 4, .8, 1, MAT.stone, 0, 3.5, 2.2);
  bx(g, 2.2, 3, .2, MAT.dark, 0, 1.5, 2.15);
  const rune = glow(tier >= 4 ? 0xff7a3a : 0x7fd8ff, 3);
  for (const x of [-3, 3]) { bx(g, .7, 2.2, .5, MAT.stone2, x, 1.1, 3.5, x * .1); bx(g, .3, .3, .05, rune, x, 1.6, 3.77); }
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
  if (site.kind === 'ruin') { const g = makeRuin(rng, ground); const c = makeChest(site.rank > 0); if (site.rank > 1) c.scale.setScalar(1.25); c.position.set(0, .18, 0); g.add(c); g.userData.chest = c; return g; }
  return makeEntrance(site.tier);
}

// ---------- underground dungeon ----------
// Each barrow has several floors. Every floor picks a layout style (halls / cave / crypt), a biome theme,
// and assigns room roles: guardian + stairs, rune-lock vault, spike-trap hall, brazier puzzle, shrine, ambush.
export const DUNGEON_X = 6000, CELL = 6, WALL_H = 4.6;
export const THEMES = {
  1: { n: 'Моховий курган', floor: [0x4a4744, 0x52504c], wall: 0x5d5a55, wall2: 0x46523a, ceil: 0x3a3836, pillar: 0x6a6762, torch: 0xff8a2a, deco: 'roots' },
  2: { n: 'Павутинні склепи', floor: [0x3c3834, 0x433e38], wall: 0x524c45, wall2: 0x6a6660, ceil: 0x2a2724, pillar: 0x5e5850, torch: 0xc8ff6a, deco: 'webs' },
  3: { n: 'Затоплені гробниці', floor: [0x38443a, 0x323e33], wall: 0x4a5642, wall2: 0x3a5a46, ceil: 0x2a3229, pillar: 0x56604c, torch: 0x6affc8, deco: 'water' },
  4: { n: 'Крижані печери', floor: [0x7d8b9a, 0x8794a3], wall: 0x93a8bc, wall2: 0xbcd2e4, ceil: 0x6a7a8a, pillar: 0xa8bed2, torch: 0x7fd8ff, deco: 'ice' },
  5: { n: 'Попелясті глибини', floor: [0x2e2624, 0x362c28], wall: 0x3c302a, wall2: 0x5a2a1a, ceil: 0x221a17, pillar: 0x4a3a32, torch: 0xff5a1a, deco: 'lava' },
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
export function twistOf(site) { const first = site.id === 'd1'; return first ? 'plain' : ['plain', 'dark', 'hoard', 'restless', 'trapped', 'mine'][hash(site.id + 't') % 6]; }
export function dungeonFloors(site) { return site.tier === 1 ? 2 : 2 + hash(site.id) % 3; } // 2 to 4 floors

export function buildDungeon(site, seedNum, floor = 0, heat = 0) {
  const rng = mulberry(seedNum ^ (site.id.charCodeAt(1) * 7919 + site.id.length * 104729 + Number(site.id.slice(1)) * 65537) ^ (floor * 0x9E3779B1) ^ (heat * 0x85EBCA6B));
  const T = THEMES[Math.max(1, Math.min(5, site.tier))];
  const floors = dungeonFloors(site), last = floor === floors - 1;
  const style = site.tier === 1 && floor === 0 ? 'halls' : ['halls', 'cave', 'crypt', 'maze', 'ring'][Math.floor(rng() * 5)], twist = twistOf(site);
  const N = 13 + 2 * Math.min(floor, 2), open = new Uint8Array(N * N), at = (i, j) => (i < 0 || j < 0 || i >= N || j >= N) ? 0 : open[j * N + i];
  const carve = (i, j) => { if (i > 0 && j > 0 && i < N - 1 && j < N - 1) open[j * N + i] = 1; };
  const mid = Math.floor(N / 2), start = { i: mid, j: N - 2 };
  carve(start.i, start.j); carve(start.i, start.j - 1); carve(start.i, start.j - 2);
  const rooms = [{ i: start.i, j: start.j - 2, w: 1, h: 3, start: true }];
  const nRooms = 5 + floor + Math.floor(rng() * 3);
  const fits = (i, j, w, h) => i >= 1 && j >= 1 && i + w <= N - 1 && j + h <= N - 3 && !rooms.some(o => i < o.i + o.w + 1 && i + w + 1 > o.i && j < o.j + o.h + 1 && j + h + 1 > o.j);
  if (style === 'maze') {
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
  for (const rm of rooms) for (let a = 0; a < rm.w; a++) for (let b = 0; b < rm.h; b++) {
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
  const far = others.find(r => r.hub) || others.reduce((a, b) => (Math.hypot(b.i - start.i, b.j - start.j) > Math.hypot(a.i - start.i, a.j - start.j) ? b : a), others[0]);
  far.role = 'boss';
  const pool = ['vault', 'traps', 'braziers', 'shrine', 'ambush', 'vein', 'pact', 'captive', 'mimic'].sort(() => rng() - .5);
  const lead = { hoard: ['mimic', 'vault'], restless: ['ambush'], trapped: ['traps', 'traps'], mine: ['vein', 'vein'] }[twist]; if (lead) pool.unshift(...lead);
  const free = others.filter(r => r !== far).sort(() => rng() - .5);
  const nSpecial = Math.min(free.length - 1, 3 + floor);
  for (let k = 0; k < nSpecial; k++) free[k].role = pool[k % pool.length] === 'vault' && free.slice(0, k).some(r => r.role === 'vault') || pool[k % pool.length] === 'braziers' && free.slice(0, k).some(r => r.role === 'braziers') ? 'normal' : pool[k % pool.length]; // one lock and one riddle per floor
  for (const r of free) r.role ||= 'normal';
  // ---------- geometry ----------
  const posts = []; // pillars
  const ox = DUNGEON_X - N * CELL / 2, oz = -N * CELL / 2;
  const cx = i => ox + (i + .5) * CELL, cz = j => oz + (j + .5) * CELL;
  const parts = [], glowParts = [];
  const c = new THREE.Color();
  const put = (geo, x, y, z, col, list = parts, ry = 0) => {
    geo = geo.toNonIndexed(); if (ry) geo.rotateY(ry); geo.translate(x, y, z);
    const n = geo.attributes.position.count, a = new Float32Array(n * 3);
    c.setHex(col).multiplyScalar(list === parts ? .85 + rng() * .3 : 1);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); geo.deleteAttribute('uv'); geo.deleteAttribute('normal'); geo.computeVertexNormals(); list.push(geo);
  };
  const torches = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (!at(i, j)) continue;
    const x = cx(i), z = cz(j);
    put(new THREE.BoxGeometry(CELL, .4, CELL), x, -.2, z, T.floor[(i + j) % 2]);
    const ch = style === 'cave' ? WALL_H + rng() * 1.2 : WALL_H;
    put(new THREE.BoxGeometry(CELL, .5, CELL), x, ch + .25, z, T.ceil);
    for (const [di, dj, wx, wz, rot] of [[1, 0, CELL / 2, 0, 1], [-1, 0, -CELL / 2, 0, 1], [0, 1, 0, CELL / 2, 0], [0, -1, 0, -CELL / 2, 0]]) {
      if (at(i + di, j + dj)) continue;
      const jag = style === 'cave' ? (rng() - .5) * .9 : 0;
      const g = rot ? new THREE.BoxGeometry(.6 + Math.abs(jag), ch + .6, CELL + .6) : new THREE.BoxGeometry(CELL + .6, ch + .6, .6 + Math.abs(jag));
      put(g, x + wx + (rot ? jag * .4 : 0), ch / 2, z + wz + (rot ? 0 : jag * .4), rng() < .22 ? T.wall2 : T.wall);
      if (rng() < (style === 'crypt' ? .34 : .26)) torches.push({ x: x + wx * .88, y: 2.6, z: z + wz * .88, c: T.torch });
      if (rng() < .3) put(new THREE.BoxGeometry(.5, .35, .5), x + wx * .7 + (rng() - .5) * 2, .17, z + wz * .7 + (rng() - .5) * 2, 0xd8d0bc);
      // theme decoration on walls
      if (T.deco === 'roots' && rng() < .35) put(new THREE.BoxGeometry(rot ? .15 : .25, 1.5 + rng() * 2, rot ? .25 : .15), x + wx * .9, ch - 1.2, z + wz * .9 + (rng() - .5) * 3, 0x3e5a2a);
      if (T.deco === 'webs' && rng() < .3) put(new THREE.BoxGeometry(rot ? .03 : 2.2, 1.6, rot ? 2.2 : .03), x + wx * .85, ch - .9, z + wz * .85, 0xd8d8d0, parts, .4);
      if (T.deco === 'lava' && rng() < .3) put(new THREE.BoxGeometry(rot ? .05 : .2, 1.6 + rng() * 1.5, rot ? .2 : .05), x + wx * .9, 1.2, z + wz * .9 + (rng() - .5) * 2.5, 0xff5a1a, glowParts);
    }
    if (T.deco === 'ice' && rng() < .45) for (let k = 0; k < 3; k++) put(new THREE.ConeGeometry(.12 + rng() * .1, .8 + rng() * 1.2, 5).rotateX(Math.PI), x + (rng() - .5) * 4, ch - .6, z + (rng() - .5) * 4, 0xcfe8ff);
    if (T.deco === 'water' && rng() < .3) put(new THREE.BoxGeometry(2 + rng() * 2, .02, 2 + rng() * 2), x + (rng() - .5) * 2, .02, z + (rng() - .5) * 2, 0x2a5a52);
    if (T.deco === 'lava' && rng() < .25) put(new THREE.BoxGeometry(1.8 + rng() * 2, .03, .15), x + (rng() - .5) * 2, .02, z + (rng() - .5) * 2, 0xff4a10, glowParts, rng() * 3);
    if (style === 'cave' && rng() < .2) put(new THREE.ConeGeometry(.35, 1 + rng(), 6), x + (rng() - .5) * 3.5, .5, z + (rng() - .5) * 3.5, T.pillar);
  }
  if (style !== 'cave') for (const rm of rooms) if (rm.w * rm.h >= 4) for (const [a, b] of [[0, 0], [rm.w, 0], [0, rm.h], [rm.w, rm.h]]) {
    const x = ox + (rm.i + a) * CELL + (a ? -1.2 : 1.2), z = oz + (rm.j + b) * CELL + (b ? -1.2 : 1.2);
    put(new THREE.BoxGeometry(.8, WALL_H, .8), x, WALL_H / 2, z, T.pillar); posts.push([x, z]);
  }
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(mergeGeometries(parts), detail(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .95 }), 'stone', { box: true, bump: .05, s: .42 }));
  mesh.receiveShadow = true; group.add(mesh);
  if (glowParts.length) { const gm = new THREE.Mesh(mergeGeometries(glowParts), new THREE.MeshBasicMaterial({ vertexColors: true })); gm.material.color.setScalar(3); group.add(gm); }
  const fl = glow(T.torch, 6);
  for (const t of torches) { const f = new THREE.Mesh(new THREE.ConeGeometry(.12, .4, 6), fl); f.position.set(t.x, t.y, t.z); group.add(f); const s = new THREE.Mesh(new THREE.BoxGeometry(.15, .35, .15), MAT.iron); s.position.set(t.x, t.y - .3, t.z); group.add(s); }
  // exit stairs (up)
  const sx = cx(start.i), sz = cz(start.j) + CELL / 2 - 1.2;
  for (let k = 0; k < 5; k++) { const s = new THREE.Mesh(new THREE.BoxGeometry(2.4, .3, .6), MAT.stone); s.position.set(sx, .15 + k * .3, sz - k * .5 + 1); group.add(s); }
  const exitGlow = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.6), glow(0xbfe8ff, 2.2)); exitGlow.position.set(sx, 2.6, sz + .78); exitGlow.rotation.y = Math.PI; group.add(exitGlow);
  // ---------- contents ----------
  const roomBox = rm => ({ x0: ox + rm.i * CELL, z0: oz + rm.j * CELL, x1: ox + (rm.i + rm.w) * CELL, z1: oz + (rm.j + rm.h) * CELL });
  const roomPt = (rm, m = 1.2) => { const b = roomBox(rm); return { x: b.x0 + m + rng() * (b.x1 - b.x0 - 2 * m), z: b.z0 + m + rng() * (b.z1 - b.z0 - 2 * m) }; };
  const isOpenAt = (x, z) => at(Math.floor((x - ox) / CELL), Math.floor((z - oz) / CELL));
  const okPt = (rm, m) => { for (let t = 0; t < 20; t++) { const p = roomPt(rm, m); if ([-.6, .6].every(a => [-.6, .6].every(b => isOpenAt(p.x + a, p.z + b))) && !posts.some(([x, z]) => Math.abs(p.x - x) < 1.1 && Math.abs(p.z - z) < 1.1)) return p; } const b = roomBox(rm); return { x: cx(rm.i), z: cz(rm.j) }; };
  const tag = 'f' + floor + (heat ? 'h' + heat : '');
  const chests = [], spawns = [], traps = [], braziers = [], levers = [], shrines = [], ambushes = [], veins = [], pacts = [], captives = [], mimics = [];
  let vault = null, down = null;
  const addChest = (rm, k, big, extra = {}) => { const p = extra.p || { x: ox + (rm.i + rm.w / 2) * CELL, z: oz + (rm.j + .5) * CELL - CELL / 2 + 1 }; if (!isOpenAt(p.x, p.z)) Object.assign(p, okPt(rm, 1.5)); const ch = { id: site.id + tag + 'c' + k, x: p.x, z: p.z, big, ...extra }; delete ch.p; chests.push(ch); return ch; };
  others.forEach((rm, k) => {
    const role = rm.role, box = roomBox(rm);
    if (role === 'boss') {
      for (let e = 0; e < 2 + Math.min(floor, 1); e++) { const p = okPt(rm, 1.5); spawns.push({ ...p, elite: e === 0, guardian: e === 0 && last, stairs: !last }); }
      addChest(rm, k, last);
      if (!last) { const p = { x: ox + (rm.i + rm.w / 2) * CELL, z: oz + (rm.j + rm.h) * CELL - 1.6 }; if (!isOpenAt(p.x, p.z)) Object.assign(p, okPt(rm, 1.6)); down = p;
        const g = new THREE.Group(); g.position.set(p.x, 0, p.z); group.add(g);
        bx(g, 2.6, .12, 2.6, MAT.dark, 0, .03, 0); for (let s = 0; s < 4; s++) bx(g, 2.2, .1, .45, MAT.stone2, 0, -.1 - s * .25, -.8 + s * .45);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, .07, 6, 24), glow(0xc9a4ff, 3)); ring.rotation.x = Math.PI / 2; ring.position.y = .1; g.add(ring); }
      return;
    }
    if (role === 'vault') {
      const ch = addChest(rm, k, true, { locked: true }); vault = { chest: ch, x: ch.x, z: ch.z };
      const cage = new THREE.Group(); cage.position.set(ch.x, 0, ch.z); group.add(cage);
      for (let b = 0; b < 12; b++) { const a = b / 12 * Math.PI * 2; bx(cage, .08, 2, .08, MAT.iron, Math.cos(a) * 1.1, 1, Math.sin(a) * 1.1); }
      bx(cage, 2.3, .12, 2.3, MAT.iron, 0, 2, 0); vault.cage = cage;
      return;
    }
    if (role === 'traps') {
      for (let a = 0; a < rm.w; a++) for (let b = 0; b < rm.h; b++) for (const [u, v] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) {
        if (rng() < .55) traps.push({ x: cx(rm.i + a) + u, z: cz(rm.j + b) + v, r: 1.25, ph: (a + b) % 2 * 1.6 + (u > 0 ? .8 : 0), kind: T.deco === 'lava' ? 'fire' : 'spike' });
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
    if (rng() < .06 + floor * .03 + (twist === 'trapped' ? .16 : 0)) traps.push({ x: cx(i), z: cz(j), r: 1.6, ph: rng() * 3, kind: T.deco === 'lava' ? 'fire' : 'spike' });
  }
  // levers that unlock the vault: placed in other rooms
  if (vault) {
    const cand = others.filter(r => r.role !== 'vault' && r.role !== 'boss').sort(() => rng() - .5).slice(0, 2);
    if (!cand.length) cand.push(far);
    for (const rm of cand) { const p = okPt(rm, 1.2); levers.push({ ...p, on: false }); }
  }
  // meshes for traps / braziers / levers / shrines
  const spikeGeo = (() => { const gs = []; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { const g = new THREE.ConeGeometry(.09, .7, 5); g.translate((a - 1) * .5, .35, (b - 1) * .5); gs.push(g); } return mergeGeometries(gs); })();
  for (const t of traps) {
    const g = new THREE.Group(); g.position.set(t.x, 0, t.z); group.add(g);
    bx(g, 1.7, .06, 1.7, t.kind === 'fire' ? M(0x3a1e14) : MAT.stone2, 0, .02, 0);
    if (t.kind === 'fire') { const f = new THREE.Mesh(new THREE.ConeGeometry(.6, 2.2, 7), glow(0xff6a1a, 4)); f.position.y = 1.1; f.visible = false; g.add(f); t.mesh = f; }
    else { const sp = new THREE.Mesh(spikeGeo, MAT.iron); sp.position.y = -.75; g.add(sp); t.mesh = sp; }
    t.warn = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshBasicMaterial({ color: 0xff3a1a, transparent: true, opacity: 0, depthWrite: false })); t.warn.rotation.x = -Math.PI / 2; t.warn.position.y = .07; g.add(t.warn);
  }
  for (const b of braziers) {
    const g = new THREE.Group(); g.position.set(b.x, 0, b.z); group.add(g);
    bx(g, .25, 1, .25, MAT.iron, 0, .5, 0); const bowl = new THREE.Mesh(new THREE.CylinderGeometry(.5, .3, .3, 8), MAT.iron); bowl.position.y = 1.1; g.add(bowl);
    const f = new THREE.Mesh(new THREE.ConeGeometry(.35, .9, 7), glow(0xffa040, 5)); f.position.y = 1.65; f.visible = false; g.add(f); b.flame = f;
  }
  for (const l of levers) {
    const g = new THREE.Group(); g.position.set(l.x, 0, l.z); group.add(g);
    bx(g, .7, .5, .5, MAT.stone, 0, .25, 0); const h = new THREE.Group(); h.position.y = .5; h.rotation.x = -.6; g.add(h); bx(h, .1, 1, .1, MAT.wood2, 0, .5, 0); bx(h, .2, .2, .2, glow(0xc9a4ff, 2.5), 0, 1, 0); l.handle = h;
  }
  for (const s of shrines) {
    const g = new THREE.Group(); g.position.set(s.x, 0, s.z); group.add(g);
    bx(g, 1.2, 1.8, .6, MAT.stone, 0, .9, 0); const r = new THREE.Mesh(new THREE.BoxGeometry(.5, .5, .05), glow(0x7fe08a, 3)); r.position.set(0, 1.2, .32); g.add(r); s.rune = r;
  }
  const oreCol = [0xd2783a, 0xd2783a, 0xa9b2bc, 0xe8eef5, 0x7a3ab0][Math.min(4, site.tier - 1)];
  for (const v of veins) {
    const g = new THREE.Group(); g.position.set(v.x, 0, v.z); group.add(g); v.g = g;
    for (let k = 0; k < 4; k++) { const r = new THREE.Mesh(new THREE.DodecahedronGeometry(.45 + (k % 2) * .2, 0), k % 2 ? M(oreCol, { metalness: .5, roughness: .4 }) : MAT.stone2); r.position.set(Math.cos(k * 1.6) * .45, .3 + (k % 2) * .25, Math.sin(k * 1.6) * .45); r.rotation.set(k, k * 2, 0); r.castShadow = true; g.add(r); }
  }
  for (const p of pacts) {
    const g = new THREE.Group(); g.position.set(p.x, 0, p.z); group.add(g);
    bx(g, 1.4, .8, .9, MAT.stone2, 0, .4, 0); const r = new THREE.Mesh(new THREE.CylinderGeometry(.35, .3, .12, 10), glow(0xff2a2a, 2.5)); r.position.y = .86; g.add(r); p.rune = r;
  }
  for (const p of captives) {
    const g = new THREE.Group(); g.position.set(p.x, 0, p.z); group.add(g); p.g = g;
    const cage = new THREE.Group(); g.add(cage); p.cage = cage; for (let b = 0; b < 10; b++) { const a = b / 10 * Math.PI * 2; bx(cage, .07, 2.1, .07, MAT.iron, Math.cos(a) * .85, 1.05, Math.sin(a) * .85); } bx(cage, 1.8, .1, 1.8, MAT.iron, 0, 2.1, 0);
    bx(g, .5, .8, .32, M(0x4a6a8a), 0, .7, 0); const h = new THREE.Mesh(new THREE.SphereGeometry(.2, 10, 8), M(0xdcaa84)); h.position.y = 1.3; g.add(h); bx(g, .24, .24, .1, M(0x9a5a26), 0, 1.18, .16);
  }
  for (const q of mimics) { const g = makeChest(true); g.position.set(q.x, 0, q.z); g.rotation.y = Math.PI; group.add(g); q.g = g; }
  if (twist === 'dark') { torches.length = 0; group.traverse(o => { if (o.isMesh && o.material === fl) o.visible = false; }); }
  for (const ch of chests) if (ch.hidden) ch.visible = false;
  const blocked = (x, z, r = .4) => {
    for (const [dx, dz] of [[-r, -r], [r, -r], [-r, r], [r, r]]) {
      const i = Math.floor((x + dx - ox) / CELL), j = Math.floor((z + dz - oz) / CELL);
      if (!at(i, j)) return true;
    }
    for (const [px, pz] of posts) if (Math.abs(x - px) < .4 + r * .75 && Math.abs(z - pz) < .4 + r * .75) return true;
    return false;
  };
  return { site, floor, floors, last, heat, style, theme: T, group, N, open, ox, oz, CELL, start: { x: sx, z: sz - 3 }, exit: { x: sx, z: sz }, down, torches, chests, spawns, blocked, traps, braziers, levers, shrines, ambushes, vault, rooms, twist, veins, pacts, captives, mimics };
}
