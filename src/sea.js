// The sea between the islands: swell, things adrift, skerries with a dark beacon, a wreck or a nest, and the serpent that hunts there.
// What drifts and where the skerries stand follows from the seed (and the day), so friends see the same; only what is taken or lit is sent.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry, S } from './noise.js';
import { HALF } from './world.js';
import { U, propMaterial, treeMaterial } from './gfx.js';
import { hewn, cutRock, weather, place, STONE, n3 } from './stone.js';
import { limb, paint, joinLeafy, leafCrown, leafDepth } from './foliage.js';
import { makeBoat } from './ships.js';
import { loft, tube, SM } from './actors.js';
import { makeChest, openChestAnim } from './dungeon.js';

const V3 = THREE.Vector3, TAU = Math.PI * 2, hash = (a, b, c) => { let h = Math.imul(a ^ 0x9E3779B1, 0x85EBCA6B) ^ Math.imul(b + 0x7F4A7C15 | 0, 0xC2B2AE35) ^ Math.imul(c + 1, 0x27D4EB2F); h ^= h >>> 15; return Math.imul(h, 0x2C1B3C6D) >>> 0; };
// ---------- skerries: called once, right after the islands, because the ground there has to be known to everybody ----------
export function addSkerries(world, seed) {
  const q = mulberry(seed ^ 0x5CE22), list = [], base = world.groundY, put = (a, d, kind, isl) => {
    for (let k = 0; k < 14; k++) { const b = a + (k ? (q() - .5) * .16 * Math.ceil(k / 3) : 0), e = d + (k ? (q() - .5) * 60 : 0), x = Math.cos(b) * e, z = Math.sin(b) * e, r = kind === 'beacon' ? 15 : 12 + q() * 5; let deep = true; for (let i = 0; i < 10 && deep; i++) if (base(x + Math.cos(i) * (r + 34), z + Math.sin(i) * (r + 34)) > -7) deep = false; if (!deep || base(x, z) > -9 || list.some(s => Math.hypot(s.x - x, s.z - z) < 110)) continue; list.push({ k: list.length, kind, x, z, r, top: kind === 'beacon' ? 3 : 2 + q() * .8, p: q() * 6, isl: isl?.k ?? null }); return; }
  };
  for (const i of world.islands) { const a = Math.atan2(i.cz, i.cx), d = Math.hypot(i.cx, i.cz); put(a + .11, d - i.r - 130, 'beacon', i); put(a - .13, d - i.r - 215, i.k % 2 ? 'nest' : 'wreck', i); put(a + .36, d - 190, i.k % 2 ? 'wreck' : 'nest', null); }
  const top = (s, x, z) => { const dx = x - s.x, dz = z - s.z, a = Math.atan2(dz, dx), d = Math.hypot(dx, dz) / (s.r * (1 + .13 * Math.sin(a * 3 + s.p) + .07 * Math.sin(a * 5 + s.p * 2))); return d > 1.7 ? -40 : s.top * (1 - S(.42, 1, d)) + .25 * Math.sin(dx * .5 + s.p) * Math.sin(dz * .6) * (1 - S(.5, .9, d)) - S(.86, 1.7, d) * 13; };
  world.skerryAt = (x, z) => list.find(s => Math.abs(s.x - x) < s.r * 1.9 && Math.abs(s.z - z) < s.r * 1.9) || null;
  world.groundY = (x, z) => { const h = base(x, z), s = world.skerryAt(x, z); return s ? Math.max(h, top(s, x, z)) : h; }; world.skerries = list; return list;
}
// years under water: the same ship, grey and dull
const grey = new Map(), old = b => { b.traverse(o => { if (!o.isMesh) return; const m = o.material; if (!grey.has(m)) { const c = m.isMeshBasicMaterial ? new THREE.MeshStandardMaterial({ color: 0x2a2c2a, roughness: 1 }) : m.clone(); if (!m.isMeshBasicMaterial) { const l = (c.color.r + c.color.g + c.color.b) / 3; c.color.lerp(new THREE.Color(l * .9, l, l * .86), .72).multiplyScalar(.62); c.metalness = Math.min(c.metalness, .2); } grey.set(m, c); } o.material = grey.get(m); }); return b; };
const flameM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff9a38).multiplyScalar(3) });
const merged = l => mergeGeometries(l.map(g => { if (g.index) g = g.toNonIndexed(); for (const k in g.attributes) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); return g; }));

export function createSea(c) {
  const { scene, world, seed, st, P, NW, UI, AU, builder, give, giveLoot, heroXp, burst, snd, telegraph, hurtT, targets, spawnEnemy, enemies, drop, openChest, tier, islands, view } = c;
  const F = st.flags.sea ||= {}; F.lit ||= {}; F.nest ||= {}; F.got ||= {}; let clock = 0, storm = 0, tick = 0, prey = 80, hinted = false;
  const rockM = propMaterial(), plantM = treeMaterial();
  // ---------- swell: the same sum as in the water shader ----------
  const wave = (x, z) => { const k = U.uSwell.value * S(3, 14, -world.groundY(x, z)), t = clock; return Math.sin(x * .05 + t * .8) * .07 + Math.sin(z * .07 + t * 1.1) * .05 + k * (Math.sin(x * .062 + z * .035 + t * 1.05) * .55 + Math.sin(z * .083 - x * .021 + t * 1.32) * .45); };
  const offshore = (x, z, r = 85, deep = -4) => { for (let a = 0; a < 8; a++) if (world.groundY(x + Math.cos(a * .785) * r, z + Math.sin(a * .785) * r) > deep) return false; return world.groundY(x, z) < deep; };

  // ---------- skerries: rock, turf and what stands on them ----------
  const spots = world.skerries.map(s => {
    const g = new THREE.Group(), q = mulberry(seed ^ s.k * 7919 + 77), gy = (x, z) => world.groundY(s.x + x, s.z + z), R = s.r * 1.6, nr = 26, na = 72, P3 = [], ix = []; g.position.set(s.x, 0, s.z); scene.add(g);
    for (let i = 0; i <= nr; i++) for (let j = 0; j <= na; j++) { const r = R * (i / nr) ** .85, a = j / na * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r; P3.push(x, gy(x, z), z); } for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, b = a + na + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
    const land = new THREE.BufferGeometry(); land.setAttribute('position', new THREE.Float32BufferAttribute(P3, 3)); land.setIndex(ix); land.computeVertexNormals(); { const n = land.attributes.normal, C = new Float32Array(P3.length), c = new THREE.Color(), t1 = new THREE.Color(0x56703a), t2 = new THREE.Color(0x7d8648), rk = new THREE.Color(0x77736a), wet = new THREE.Color(0x3d3c39); for (let i = 0; i < n.count; i++) { const x = P3[i * 3] + s.x, y = P3[i * 3 + 1], z = P3[i * 3 + 2] + s.z, a = n3(x * .35, 3, z * .35), b = n3(x * 1.7, 9, z * 1.7), turf = S(.86, .97, n.getY(i) + (a - .5) * .22) * S(.5, 1.3, y + (b - .5) * .8); c.copy(rk).multiplyScalar(.75 + b * .5).lerp(wet, 1 - S(-.2, .7, y)); c.lerp(t1.clone().lerp(t2, a).multiplyScalar(.82 + b * .36), turf); C.set([c.r, c.g, c.b], i * 3); } land.setAttribute('color', new THREE.BufferAttribute(C, 3)); } const stones = [land], plants = [], n0 = s.k * 40, put = (geo, x, z, up = 0, ry = 0, rx = 0, rz = 0, moss = .5, col = STONE.grey) => stones.push(weather(place(geo, x, gy(x, z) + up, z, rx, ry, rz), col, { moss, seed: n0 + stones.length }));
    for (let i = 0; i < 16; i++) { const a = q() * TAU, r = s.r * (.72 + q() * .42), k = .5 + q() * q() * 1.9; put(cutRock(k, n0 + i, { sq: .9 }), Math.cos(a) * r, Math.sin(a) * r, k * .1, q() * 6, 0, 0, .35, q() < .5 ? STONE.dark : STONE.grey); }
    for (let i = 0; i < 6; i++) { const a = q() * TAU, r = s.r * (.2 + q() * .45), k = .28 + q() * .3; plants.push(leafCrown([[Math.cos(a) * r, gy(Math.cos(a) * r, Math.sin(a) * r) + k * .5, Math.sin(a) * r, k]], i % 2 ? [0x5c7a3c, 0x74873f] : [0x8a5a74, 0x6f8446], { per: 8, size: .95, seed: n0 + i })); }
    const o = { ...s, g, solid: (x, z, hx, hz, y0, y1) => builder.addStatic({ x: s.x + x, z: s.z + z, owner: null, walks: [], solids: [{ cx: s.x + x, cz: s.z + z, rot: 0, hx, hz, y0, y1 }] }) };
    if (s.kind === 'beacon') {
      const y = gy(0, 0); for (let i = 0; i < 10; i++) { const r = 1.65 - i * .062, n = 9 - (i > 6 ? 1 : 0); for (let k = 0; k < n; k++) { const a = (k + (i % 2) * .5) / n * TAU; if (i < 4 && Math.abs(Math.atan2(Math.sin(a - 1.57), Math.cos(a - 1.57))) < .42) continue; stones.push(weather(place(hewn(TAU * r / n * 1.04, .6, .55, n0 + i * 9 + k, { cell: .6 }), Math.cos(a) * r, y + .15 + i * .58, Math.sin(a) * r, 0, Math.PI / 2 - a, 0), i % 3 ? STONE.grey : STONE.dark, { moss: .3, seed: n0 + i + k, y0: y })); } }
      stones.push(weather(place(hewn(2.9, .3, 2.9, n0 + 7), 0, y + 6.05, 0), STONE.dark, { moss: .2, seed: n0 }), weather(place(loft([[-.3, .5], [.05, .78], [.3, .95], [.36, .8]], { seg: 9, sub: 1, cap: true }), 0, y + 6.5, 0), 0x3c3a38, { moss: 0, seed: 3 })); o.solid(0, 0, 1.55, 1.55, y - 2, y + 6);
      for (let i = 0; i < 5; i++) plants.push(limb([[Math.cos(i * 1.3) * .5, y + 6.75, Math.sin(i * 1.3) * .5, .08], [Math.cos(i * 1.3 + 3) * .35, y + 7.2, Math.sin(i * 1.3 + 3) * .35, .05]], 0x4a3322, 5));
      const fire = new THREE.Group(); for (const [r, h, x] of [[.55, 1.9, 0], [.36, 1.3, .35], [.32, 1.1, -.34]]) { const f = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), flameM); f.position.set(x, h / 2, x * .4); fire.add(f); } fire.position.set(0, y + 6.75, 0);
      const ray = new THREE.Mesh(new THREE.CylinderGeometry(2.6, .7, 120, 12, 1, true).translate(0, 60, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .6, .22).multiplyScalar(1.5), transparent: true, opacity: .2, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); ray.position.y = y + 7; g.add(fire, ray); o.set = on => { fire.visible = ray.visible = on; }; o.fire = fire; o.y = y + 7.5; o.set(!!F.lit[s.k]);
    } else if (s.kind === 'wreck') {
      const b = old(makeBoat('drakkar')); b.userData.sail.visible = false; for (const e of b.userData.oars) e.visible = e.userData.s > 0 && q() < .4; const a = q() * TAU, r = s.r * .5; b.position.set(Math.cos(a) * r, gy(Math.cos(a) * r, Math.sin(a) * r) + .15, Math.sin(a) * r); b.rotation.set(-.2, a + 1.2, .74, 'YXZ'); b.position.y -= .35; g.add(b); o.solid(b.position.x, b.position.z, 1.6, 1.6, -2, 3);
      o.cx = Math.cos(a + 2.4) * s.r * .3; o.cz = Math.sin(a + 2.4) * s.r * .3; const ch = makeChest(true); ch.position.set(o.cx, gy(o.cx, o.cz), o.cz); ch.rotation.y = a; g.add(ch); o.chest = ch; const it = st.chests['w' + s.k]; if (it && !Object.keys(it).length) openChestAnim(ch);
    } else {
      const y = gy(0, 0); put(hewn(2.6, 2.6, 2.4, n0 + 5, { taper: .25, round: .2 }), 0, 0, .7, q() * 3, 0, 0, .7); o.solid(0, 0, 1.15, 1.1, y - 2, y + 1.9); for (let i = 0; i < 44; i++) { const a = q() * TAU, r = .78 + q() * .35, e = a + 1.2 + q() * .7; plants.push(limb([[Math.cos(a) * r, y + 1.68 + q() * .4, Math.sin(a) * r, .035], [Math.cos(e) * (r + q() * .3), y + 1.73 + q() * .5, Math.sin(e) * (r + q() * .3), .012]], i % 3 ? 0x6b5238 : 0x8a7350, 3)); }
      const eggs = new THREE.Group(), m = SM(0xd9e2d6, { t: 'bone', roughness: .6 }), gold = SM(0xd9a63a, { metalness: .9, roughness: .3 }); for (let i = 0; i < 3; i++) { const e = new THREE.Mesh(new THREE.SphereGeometry(.2, 12, 9), m); e.scale.y = 1.3; e.position.set(Math.cos(i * 2.1) * .28, y + 1.98, Math.sin(i * 2.1) * .28); eggs.add(e); } for (let i = 0; i < 7; i++) { const e = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, .02, 10), gold); e.position.set(Math.cos(i) * .5, y + 1.88, Math.sin(i) * .5); e.rotation.set(i, i * 2, 0); eggs.add(e); } g.add(eggs); o.eggs = eggs;
    }
    for (const [m, geo] of [[rockM, merged(stones)], [plantM, joinLeafy(plants)]]) { const x = new THREE.Mesh(geo, m); x.castShadow = x.receiveShadow = true; if (m === plantM) x.customDepthMaterial = leafDepth(); g.add(x); }
    return o;
  });
  const nestFull = s => (F.nest[s.k] ?? -9) + 4 <= st.day;
  function light(k, net) { const s = spots[k]; if (!s?.set || F.lit[k]) return; F.lit[k] = 1; s.set(true); const isl = islands.find(i => i.k === s.isl); if (isl) st.islSeen.add(isl.k); if (net) { UI.toast(`🤝 Друг запалив маяк${isl ? `: ${isl.name}` : ''}`, 'gold'); return; } AU.sfx('fireup'); burst(new V3(s.x, s.y, s.z), 0xffa03a, 40, 6, 1.2, true); heroXp(50); UI.banner('Маяк горить', isl ? `Він показує шлях: ${isl.name}` : 'Його видно крізь туман', '#ffb45a'); if (NW.role) NW.send({ t: 'sea', lit: k }); }

  // ---------- things adrift ----------
  // One cell of the open sea holds one thing at most, and what it is changes every third day.
  const CELL = 105, adrift = new Map(), mats = { wood: SM(0x8a6644, { t: 'wood' }), dark: SM(0x4a3423, { t: 'wood' }), iron: SM(0x5a5e64, { metalness: .7, roughness: .5 }), rope: SM(0xa38a5e, { t: 'cloth' }), cloth: SM(0xb9a27c, { t: 'cloth', side: THREE.DoubleSide }) };
  const add = (g, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; g.add(o); return o; };
  const LOOKS = {
    barrel: g => { add(g, loft([[-.45, .28], [-.17, .37], [.17, .37], [.45, .28]], { seg: 14, cap: true }), mats.wood, 0, .1, 0, 0, 0, 1.35); for (const x of [-.2, .2]) add(g, new THREE.TorusGeometry(.365, .025, 5, 20).rotateY(Math.PI / 2), mats.iron, x, .1 + x * .2, 0, 0, 0, -.2); },
    crate: g => { add(g, new THREE.BoxGeometry(.95, .7, .75), mats.wood, 0, .12, 0, .1, .3, .14); for (const x of [-.4, .4]) add(g, new THREE.BoxGeometry(.1, .76, .8), mats.dark, x, .12 + x * .12, x * -.1, .1, .3, .14); add(g, new THREE.TorusGeometry(.2, .04, 5, 14).rotateX(Math.PI / 2), mats.rope, 0, .52, 0); },
    net: g => { for (let i = 0; i < 5; i++) { add(g, new THREE.SphereGeometry(.17, 9, 7), mats.wood, Math.cos(i * 1.3) * .8, .05, Math.sin(i * 1.3) * .8); } for (let i = 0; i < 4; i++) add(g, tube([[Math.cos(i * 1.3) * .8, .06, Math.sin(i * 1.3) * .8], [Math.cos(i * 1.3 + 2) * .2, -.05, Math.sin(i * 1.3 + 2) * .2], [Math.cos(i * 1.3 + 3) * .8, .06, Math.sin(i * 1.3 + 3) * .8]], .025, { n: 8, seg: 4 }), mats.rope); },
    hulk: g => { const b = old(makeBoat('drakkar')); b.userData.sail.visible = false; b.userData.oars.forEach((e, i) => e.visible = i % 4 === 1); b.position.set(0, -1.55, .8); b.rotation.set(-.36, 0, .85); g.add(b); add(g, new THREE.PlaneGeometry(2.4, 2, 6, 6).rotateX(-Math.PI / 2), mats.cloth, 2.4, .02, .5, 0, .5, 0); for (let i = 0; i < 5; i++) add(g, new THREE.BoxGeometry(.25, .07, 1.6 + i * .2), i % 2 ? mats.wood : mats.dark, 2.2 + Math.cos(i * 2) * 1.6, .04, Math.sin(i * 2) * 2.4, 0, i * 1.3, 0); },
  };
  const what = (i, j) => { const per = Math.floor(st.day / 3), h = hash(seed ^ i * 73856093, j * 19349663, per), q = mulberry(h), r = q(); if (r > .62) return null; const x = (i + .15 + q() * .7) * CELL, z = (j + .15 + q() * .7) * CELL, key = `${i},${j},${per}`; if (F.got[key] || !offshore(x, z, 26, -3.2)) return null; return { key, x, z, h, rot: q() * 6, kind: r < .27 ? 'barrel' : r < .42 ? 'crate' : r < .55 ? 'net' : 'hulk' }; };
  function drift(near) { // near: the sea lies around the hero
    const seen = new Set(), i0 = Math.floor(P.pos.x / CELL), j0 = Math.floor(P.pos.z / CELL);
    if (near) for (let i = i0 - 2; i <= i0 + 2; i++) for (let j = j0 - 2; j <= j0 + 2; j++) { const w = what(i, j); if (!w) continue; seen.add(w.key); if (!adrift.has(w.key)) { const g = new THREE.Group(); LOOKS[w.kind](g); g.position.set(w.x, 0, w.z); g.rotation.y = w.rot; scene.add(g); adrift.set(w.key, { ...w, g }); } }
    for (const [k, o] of adrift) if (!seen.has(k)) { scene.remove(o.g); adrift.delete(k); }
    const per = Math.floor(st.day / 3); for (const k in F.got) if (+k.split(',')[2] < per) delete F.got[k]; for (const k in st.chests) if (k[0] === 'w' && k.includes(',') && +k.split(',')[2] < per - 1) delete st.chests[k];
  }
  function taken(key) { F.got[key] = 1; const o = adrift.get(key); if (o) { scene.remove(o.g); adrift.delete(key); } }
  function haul(o) {
    taken(o.key); if (NW.role) NW.send({ t: 'sea', got: o.key }); const q = mulberry(o.h ^ 0xBEEF), T = tier(), n = (a, b) => a + Math.floor(q() * (b - a + 1)), pick = l => l[Math.floor(q() * l.length)]; burst(new V3(o.x, .4, o.z), 0xdff4ff, 14, 3, .7); AU.sfx('splash');
    const got = o.kind === 'net' ? { fish: n(2, 4), ...(q() < .3 ? { leather: n(1, 3) } : {}) } : o.kind === 'barrel' ? pick([{ mead: n(1, 3) }, { potion_heal: n(1, 2) }, { stew: n(1, 2) }, { arrow: n(10, 18) }, { potion_warm: n(1, 2) }]) : { coin: n(5, 11) * T, ...pick([{ dust: n(1, 2) }, { [['bone', 'copper', 'iron', 'silver', 'obsidian'][T - 1]]: n(2, 4) }, { bomb: 1 }, { leather: n(3, 6) }]) }; giveLoot(got); heroXp(4);
  }

  // ---------- the serpent ----------
  // It circles under water, a dark back and a wake. Then its head comes up, a ring shows where it will strike, it leaps, and lies on the surface for a moment: that is when it can be hurt.
  // Under sail a ship is faster: whoever runs straight for a while is left alone.
  function call(x, z) { if (enemies.some(e => e.sea)) return; const a = Math.random() * TAU, e = spawnEnemy('seaserpent', x + Math.sin(a) * 34, z + Math.cos(a) * 34, { stars: 0, size: 1.1, hpK: 1 + st.bosses.size * .5 }); e.sea = true; e.aggro = true; e.hunt = { s: 'circle', t: 7 + Math.random() * 4, a, r: 26, w: Math.random() < .5 ? 1 : -1, far: 0, dry: 0 }; e.g.position.y = -2.6; snd('growl', e.g.position, { range: 120, pitch: .5, vol: 1 }); return e; }
  function hunt(e, dt, T) {
    const p = e.g.position, m = e.hunt ||= { s: 'circle', t: 5, a: 0, r: 22, w: 1, far: 0, dry: 0 }, ox = p.x, oz = p.z, tp = T.pos, d = Math.hypot(tp.x - p.x, tp.z - p.z), aim = (x, z, sp) => { const dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz) || 1, k = Math.min(1, sp * dt / l), nx = p.x + dx * k, nz = p.z + dz * k; if (world.groundY(nx, nz) < -2.4) { p.x = nx; p.z = nz; return true; } m.w = -m.w; return false; }, level = (y, k = 3) => { p.y += (y + wave(p.x, p.z) - p.y) * Math.min(1, dt * k); };
    m.vx = m.lx == null ? 0 : (m.vx || 0) * .9 + (tp.x - m.lx) / Math.max(dt, 1e-3) * .1; m.vz = m.lz == null ? 0 : (m.vz || 0) * .9 + (tp.z - m.lz) / Math.max(dt, 1e-3) * .1; m.lx = tp.x; m.lz = tp.z; let clip = 0, k = 0;
    m.far = d > 48 ? m.far + dt : 0; m.dry = world.groundY(tp.x, tp.z) > -.5 ? m.dry + dt : 0; if (m.far > 4 || m.dry > 9 || T.dead) { e.gone = true; return; }
    if (e.stun > 0) { e.stun -= dt; level(-.95); }
    else if (m.s === 'circle') { m.a += dt * .55 * m.w; m.r += (13 - m.r) * dt * .12; aim(tp.x + Math.sin(m.a) * m.r, tp.z + Math.cos(m.a) * m.r, e.def.speed * 1.4); level(-2.15, 1.6); if ((m.wk = (m.wk || 0) - dt) <= 0) { m.wk = .16; burst(new V3(p.x, .1, p.z), 0xcfeeff, 1, 1.2, .8); } if ((m.t -= dt) <= 0 && d < 24) { m.s = 'aim'; m.t = 1.25; m.x = tp.x + m.vx * 1; m.z = tp.z + m.vz * 1; telegraph(m.x, m.z, 3.2, 1.25, 0x6af0ff); snd('roar', p, { range: 90, vol: .8, pitch: 1.2 }); burst(p.clone().setY(.2), 0xdff4ff, 18, 5, .9); } }
    else if (m.s === 'aim') { level(-.55, 5); clip = 1; k = 1 - m.t / 1.25; if ((m.t -= dt) <= 0) { m.s = 'leap'; m.t = 0; m.fx = p.x; m.fz = p.z; m.hit = false; } }
    else if (m.s === 'leap') { m.t += dt / .62; const u = Math.min(1, m.t), L = Math.hypot(m.x - m.fx, m.z - m.fz) || 1, q = u * (1 + 6 / L), nx = m.fx + (m.x - m.fx) * q, nz = m.fz + (m.z - m.fz) * q; if (world.groundY(nx, nz) < -1.6) { p.x = nx; p.z = nz; } p.y = -.2 + Math.sin(u * Math.PI) * 1.5 - .5; clip = 1; k = 1 + u * .6; if (!m.hit && u > .5) { m.hit = true; for (const q of targets()) if (!q.dead && Math.hypot(q.pos.x - m.x, q.pos.z - m.z) < 3.4) hurtT(q, e.dmg * 1.25, p); } if (u >= 1) { m.s = 'rest'; m.t = 3.8; burst(p.clone().setY(.2), 0xdff4ff, 34, 8, 1.1); snd('splash', p, { range: 90, pitch: .6 }); } }
    else { const dx = p.x - tp.x, dz = p.z - tp.z, l = Math.hypot(dx, dz) || 1; aim(tp.x + dx / l * 4.4, tp.z + dz / l * 4.4, 13); level(-1); if ((m.t -= dt) <= 0) { m.s = 'circle'; m.t = 4 + Math.random() * 3; m.a = Math.atan2(dx, dz); m.r = 18; } }
    if (e.kb.lengthSq() > .01) e.kb.set(0, 0, 0); const mx = p.x - ox, mz = p.z - oz, want = m.s === 'aim' ? Math.atan2(m.x - p.x, m.z - p.z) : m.s === 'rest' ? Math.atan2(tp.x - p.x, tp.z - p.z) : mx * mx + mz * mz > 1e-5 ? Math.atan2(mx, mz) : e.g.rotation.y, da = Math.atan2(Math.sin(want - e.g.rotation.y), Math.cos(want - e.g.rotation.y)); e.g.rotation.y += da * Math.min(1, dt * 5);
    e.netSp = Math.hypot(mx, mz) / Math.max(dt, 1e-3); e.netAtk = clip ? k : 0; return clip ? k : 0;
  }
  // he who has killed one carries its head on the bow, and the ship runs faster
  function slain() { if (F.figure) return; F.figure = 1; UI.banner('Голова змія', 'Тепер вона прикрашає ніс твого драккара. З нею він пливе швидше', '#6af0ff'); AU.sfx('victory'); }

  // ---------- every frame ----------
  function update(dt, boat) {
    clock = U.uTime.value; const w = st.wx?.type, want = w === 'storm' || w === 'blizzard' ? .62 : w === 'rain' || w === 'snow' ? .3 : w === 'fog' ? .06 : .14; storm += (want - storm) * Math.min(1, dt * .4); U.uSwell.value = storm;
    const sea = !c.inDungeon() && (!!boat || world.groundY(P.pos.x, P.pos.z) < 3 && offshore(P.pos.x + 0, P.pos.z, 260, 3) === false && Math.hypot(P.pos.x, P.pos.z) > 480);
    if ((tick -= dt) <= 0) { tick = .5; drift(sea); for (const s of spots) { const d = Math.hypot(s.x - P.pos.x, s.z - P.pos.z); s.g.visible = d < (F.lit[s.k] ? 1100 : view() + 60) && !c.inDungeon(); if (s.eggs) s.eggs.visible = nestFull(s); } }
    for (const o of adrift.values()) { o.g.position.y = wave(o.x, o.z) + (o.kind === 'hulk' ? 0 : -.06); o.g.rotation.x = Math.sin(clock * 1.1 + o.x) * .08; o.g.rotation.z = Math.sin(clock * .9 + o.z) * .09; if (o.kind !== 'hulk' && boat && Math.hypot(o.x - boat.x, o.z - boat.z) < 4.6) { haul(o); break; } }
    for (const s of spots) if (s.fire?.visible) s.fire.scale.set(1, .9 + Math.sin(clock * 9 + s.k) * .12, 1);
    if (!boat || c.inDungeon()) return; prey -= dt * (w === 'storm' || c.isNight() ? 1.5 : 1);
    if (prey <= 0) { prey = 75 + Math.random() * 60; if (offshore(boat.x, boat.z, 62, -5) && Math.random() < .6 && !enemies.some(e => e.type === 'seaserpent')) { if (NW.role === 'guest') NW.host({ t: 'serp', x: boat.x, z: boat.z }); else call(boat.x, boat.z); if (!hinted) { hinted = true; UI.toast('Під водою щось велике', 'gold'); } } }
  }
  function interact(res) { // on foot and from the ship
    for (const o of adrift.values()) if (o.kind === 'hulk') { const d = Math.hypot(o.x - P.pos.x, o.z - P.pos.z); if (d < 9.5) { const it = st.chests['w' + o.key]; res.push({ d: d * .3, text: it && !Object.keys(it).length ? 'уламки порожні' : 'обшукати уламки корабля', act: () => openChest('w' + o.key, tier(), 1, 'Уламки корабля', null, 'wreck') }); } }
    for (const s of spots) { const x = s.x + (s.cx || 0), z = s.z + (s.cz || 0), d = Math.hypot(x - P.pos.x, z - P.pos.z);
      if (s.kind === 'beacon' && d < 3.6 && !F.lit[s.k]) res.push({ d: d * .5, text: 'запалити маяк', act: () => light(s.k) });
      if (s.kind === 'wreck' && d < 2.6) { const it = st.chests['w' + s.k]; res.push({ d, text: it && !Object.keys(it).length ? 'скриня порожня' : 'відкрити скриню мореплавців', act: () => openChest('w' + s.k, tier(), 2, 'Скриня мореплавців', s.chest, 'wreck') }); }
      if (s.kind === 'nest' && d < 3 && nestFull(s)) res.push({ d: d * .5, text: 'забрати блискітки з гнізда', act: () => { F.nest[s.k] = st.day; s.eggs.visible = false; const T = tier(); giveLoot({ coin: 12 * T + Math.floor(Math.random() * 8), ...(Math.random() < .5 ? { dust: 2 } : T > 3 ? { crystal: 2 } : { treasure_map: 1 }) }); heroXp(12); AU.sfx('pickup'); if (NW.role) NW.send({ t: 'sea', nest: s.k, day: st.day }); } }); }
  }
  function onNet(m) { if (m.lit != null) light(m.lit | 0, true); if (typeof m.got === 'string' && m.got.length < 40) taken(m.got); if (m.nest != null && spots[m.nest | 0]?.eggs) { F.nest[m.nest | 0] = st.day; spots[m.nest | 0].eggs.visible = false; } }
  return { wave, offshore, update, interact, onNet, call, hunt, slain, spots, adrift, light, lights: () => spots.filter(s => F.lit[s.k]).map(s => ({ x: s.x, y: s.y, z: s.z, c: 0xff9a40, i: 60, r: 46, flick: true })), marks: m => { for (const s of spots) if (F.lit[s.k]) m.push({ x: s.x, z: s.z, icon: '🔥', label: 'Маяк' }); }, snapshot: () => ({ lit: { ...F.lit }, nest: { ...F.nest }, got: { ...F.got } }), merge: s => { for (const k in s?.lit || {}) if (!F.lit[k]) { F.lit[k] = 1; spots[k]?.set?.(true); } Object.assign(F.nest, s?.nest || {}); Object.assign(F.got, s?.got || {}); } };
}
