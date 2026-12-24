// What makes places and fights different from each other: every boss's own move, the rules of the four islands,
// the troubles of each land, rune stones and secret places. The owner of the world runs what is shared (moves, eruptions, nests);
// finds are personal, every player collects their own (st.flags.wild).
import * as THREE from 'three';
import { detail } from './detail.js';
import { mulberry } from './noise.js';
import { makeChest, openChestAnim } from './dungeon.js';
import { SIGN_MOVES, STONES, SECRETS, EQUIP, ITEMS, RUNES } from './config.js';

const V3 = THREE.Vector3;
const M = (c, k = 'stone', o = {}) => detail(new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: .88, ...o }), k, { box: true, bump: .04 });
const glowM = (c, k = 2.2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });
let MATS = null; const mats = () => MATS ||= { stone: M(0x74757a), dark: M(0x4c4d50), wood: M(0x6b4a2f, 'wood'), iron: M(0x565a60, 'leather', { metalness: .5, roughness: .5 }), bronze: M(0x9a6a34, 'leather', { metalness: .6, roughness: .45 }), ash: M(0x2c2624), paper: M(0xd8c79a, 'cloth') };
const put = (g, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
const box = (a, b, c) => new THREE.BoxGeometry(a, b, c), cyl = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
const LOOK = {
  // a standing stone; `lit` shows or hides its glowing sign
  stele: (c, h = 2.4) => { const g = new THREE.Group(), m = mats(); put(g, cyl(.32, .55, h, 5), m.stone, 0, h / 2 - .1, 0, .04, .6, .05); put(g, box(1.3, .3, 1.1), m.dark, 0, .08); const s = put(g, box(.1, h * .42, .05), glowM(c), 0, h * .55, .46); const s2 = put(g, box(.34, .09, .05), s.material, 0, h * .66, .45, 0, 0, .5); s.castShadow = s2.castShadow = false; g.userData.lit = on => { s.visible = s2.visible = on; }; return g; },
  brazier: c => { const g = new THREE.Group(), m = mats(); for (let i = 0; i < 3; i++) { const a = i * 2.09; put(g, cyl(.04, .05, 1.1, 5), m.iron, Math.cos(a) * .3, .5, Math.sin(a) * .3, Math.sin(a) * .25, 0, -Math.cos(a) * .25); } put(g, cyl(.55, .3, .4, 10), m.iron, 0, 1.1); const f = put(g, new THREE.ConeGeometry(.38, 1.1, 7), glowM(c || 0xff9a3a, 2.6), 0, 1.75); f.castShadow = false; f.visible = false; g.userData.lit = on => { f.visible = on; }; return g; },
  bell: () => { const g = new THREE.Group(), m = mats(); for (const s of [-1, 1]) put(g, box(.24, 3, .24), m.wood, s * 1, 1.5); put(g, box(2.5, .24, .3), m.wood, 0, 3); const b = new THREE.Group(); b.position.y = 2.85; g.add(b); put(b, new THREE.CylinderGeometry(.26, .55, .85, 14), m.bronze, 0, -.55); put(b, new THREE.SphereGeometry(.1, 8, 6), m.iron, 0, -1.02); g.userData.swing = b; return g; },
  hearth: () => { const g = new THREE.Group(), m = mats(); for (let i = 0; i < 8; i++) { const a = i * .785; put(g, new THREE.DodecahedronGeometry(.28, 0), m.dark, Math.cos(a) * .8, .12, Math.sin(a) * .8); } for (let i = 0; i < 3; i++) put(g, cyl(.09, .1, 1.1, 6), m.wood, 0, .28, 0, 1.2, i * 2.1); const f = put(g, new THREE.ConeGeometry(.5, 1.3, 7), glowM(0xff8a2a, 2.6), 0, .85); f.castShadow = false; f.visible = false; g.userData.lit = on => { f.visible = on; }; return g; },
  cave: () => { const g = new THREE.Group(), m = mats(), r = (s, x, y, z, a) => { const o = put(g, new THREE.DodecahedronGeometry(1, 1), m.ash, x, y, z, a, a * 2, a * .7); o.scale.set(...s); }; r([1.3, 2.4, 2.8], -2.9, 1, 0, .4); r([1.3, 2.3, 2.8], 2.9, 1, 0, 1.1); r([2.6, 2.3, 1.2], 0, 1, -2.9, .8); r([3.9, .8, 3.5], 0, 3.2, -.3, .1); return g; },
  cairn: () => { const g = new THREE.Group(), m = mats(); for (let i = 0; i < 6; i++) { const a = i * 1.05; put(g, new THREE.DodecahedronGeometry(.36, 0), m.stone, Math.cos(a) * .55, .15, Math.sin(a) * .55, a, a); } const p = put(g, cyl(.09, .09, .7, 8), m.paper, 0, .42, 0, 0, .5, Math.PI / 2); g.userData.lit = on => { p.visible = on; }; return g; },
  cross: () => { const g = new THREE.Group(), m = glowM(0xc8402a, 1); for (const s of [-1, 1]) put(g, box(2, .06, .34), m, 0, .12, 0, 0, s * .785); return g; },
  spring: c => { const g = new THREE.Group(), m = mats(); for (let i = 0; i < 5; i++) { const a = i * 1.26; put(g, new THREE.DodecahedronGeometry(.42, 0), m.dark, Math.cos(a) * .5, .15, Math.sin(a) * .5, a, a); } for (let i = 0; i < 3; i++) put(g, new THREE.OctahedronGeometry(.3, 0), glowM(c, 1.8), Math.cos(i * 2.1) * .22, .6 + i * .12, Math.sin(i * 2.1) * .22, .3, i); return g; },
};

export function createWild(c) {
  const { st, P, scene, world, gY, enemies, slot, NW, UI, AU, rand, islands, altars, sites, builder } = c;
  const F = st.flags.wild ||= {}; for (const k of ['stones', 'secrets', 'shards', 'bells', 'seen']) F[k] ||= {};
  const seed = slot.seed, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), alive = () => c.targets().filter(T => !T.dead);
  const say = (k, a) => { c.notes[k](a); c.tell(k, a); }; // here and on the friends' screens
  let clock = 0;

  // ---------- blows that fall from above: a warning on the ground first ----------
  const pend = [];
  function strike(x, z, r, t, o) { c.telegraph(x, z, r, t, o.c); pend.push({ x, z, r, t, sp: c.space(), ...o }); }
  function fall(dt) {
    for (let i = pend.length - 1; i >= 0; i--) {
      const q = pend[i]; if ((q.t -= dt) > 0) continue; pend.splice(i, 1); if (q.sp !== c.space()) continue;
      if (q.cloud) { c.addZone(q.x, q.z, q.r, q.cloud, q.c, { dmg: q.dmg, k: q.k }); continue; }
      c.beam(q.x, q.z, q.c); c.inArea(q.x, q.z, q.r, T => { if (!q.roof || !covered(T.pos)) c.hurtT(T, q.dmg, { x: q.x, z: q.z }, { fire: q.fire, slow: q.slow }); });
    }
  }

  // ---------- each boss's own move, from half of its health ----------
  let field = null; // the ground of the arena turned against the heroes: { k: 'white' | 'fire', left, x, z, dmg, tick, ... }
  const props = new Map(); // braziers of the arena, shown to friends too
  function prop(id, x, z, on, gone) {
    if (NW.role === 'host') NW.guests({ t: 'wprop', id, x, z, on, gone, sp: c.space() });
    let g = props.get(id); if (gone) { if (g) c.drop(g); props.delete(id); return; }
    if (!g) { g = LOOK.brazier(0xffa040); g.position.set(x, gY(x, z), z); scene.add(g); props.set(id, g); } g.userData.lit(!!on);
  }
  const dry = (x, z) => gY(x, z) > .5;
  function around(p, r0, r1, n, gap = 5) { const out = []; for (let t = 0; t < 200 && out.length < n; t++) { const a = Math.random() * 6.28, d = rand(r0, r1), q = { x: p.x + Math.cos(a) * d, z: p.z + Math.sin(a) * d }; if (dry(q.x, q.z) && out.every(o => dist(o, q) > gap)) out.push(q); } return out; }
  function move(e, dt) { // from bossTrick, on the owner's side
    const id = e.bossDef.id, S = SIGN_MOVES[id]; if (!S || !e.rage) return;
    if (e.storm > 0) { // a storm that follows everybody
      e.storm -= dt; e.stormT = (e.stormT || 0) - dt;
      if (e.stormT <= 0) { e.stormT = .8; for (const T of alive()) if (dist(T.pos, e.g.position) < 60) strike(T.pos.x + T.vel.x * .25, T.pos.z + T.vel.z * .25, 2.6, 1, { c: e.bossDef.glow, dmg: e.dmg * .5 }); }
    }
    if (e.eggs) { e.eggs.t -= dt; if (e.eggs.t <= 0) { for (const q of e.eggs.l) if (enemies.includes(q) && q.hp > 0) { const p = q.g.position; c.burst(p.clone().add(new V3(0, .6, 0)), 0xe8e4dc, 14, 5); enemies.splice(enemies.indexOf(q), 1); c.drop(q.g); if (enemies.filter(x => x.minion).length < 6) { const m = c.spawnEnemy(S.hatch, p.x, p.z, { stars: 0, hpK: 1 }); m.aggro = m.minion = true; } } e.eggs = null; } }
    e.moveT = (e.moveT ?? 3.5) - dt;
    if (e.moveT > 0 || e.atk || e.stun > 0 || field || e.storm > 0 || e.eggs) return;
    e.moveT = 21; say('move', id); const p = e.g.position, home = e.alt || p;
    if (S.k === 'hunt') e.storm = 8;
    if (S.k === 'eggs') { e.eggs = { t: 8, l: around(p, 6, 11, 4, 4).map(q => { const m = c.spawnEnemy('cocoon', q.x, q.z, { stars: 0 }); m.hp = m.maxHp = e.maxHp * .011; return m; }) }; }
    if (S.k === 'dive') { e.atk = { k: 'dive' }; e.atkT = 0; }
    if (S.k === 'white') { field = { k: 'white', boss: e, left: 16, x: home.x, z: home.z, dmg: e.dmg * .12, tick: 3, fires: around(home, 7, 12, 3, 8).map((q, i) => ({ ...q, id: 'b' + i, on: 0 })) }; for (const q of field.fires) prop(q.id, q.x, q.z, false); }
    if (S.k === 'fire') field = { k: 'fire', boss: e, left: 16, x: home.x, z: home.z, dmg: e.dmg * .1, tick: 3.2, safe: [], next: 0 };
  }
  function endField() { if (!field) return; for (const q of field.fires || []) prop(q.id, 0, 0, false, true); field = null; }
  function fieldTick(dt) {
    if (!field) return; const f = field; f.left -= dt; if (f.left <= 0 || !enemies.includes(f.boss)) return endField();
    f.tick -= dt;
    if (f.k === 'white') {
      for (const q of f.fires) { if (q.on > 0 && (q.on -= dt) <= 0) prop(q.id, q.x, q.z, false); if (!(q.on > 0) && alive().some(T => dist(T.pos, q) < 2.4)) { q.on = 7; prop(q.id, q.x, q.z, true); c.addZone(q.x, q.z, 4.6, 7, 0xffa040, { visual: true }); c.snd('fireup', q, { range: 60 }); } }
      if (f.tick <= 0) { f.tick = 1; for (const T of alive()) if (dist(T.pos, f) < 45 && !f.fires.some(q => q.on > 0 && dist(q, T.pos) < 4.6)) c.hurtT(T, f.dmg, null); }
      if (Math.random() < .5) c.burst(P.pos.clone().add(new V3(rand(-9, 9), rand(1, 4), rand(-9, 9))), 0xe8f6ff, 2, 3, .8, true);
    } else {
      f.next -= dt; for (const q of f.safe) q.left -= dt; f.safe = f.safe.filter(q => q.left > 0);
      if (f.next <= 0 && f.left > 3) { f.next = 4.6; const T = alive()[0]; for (const q of around(T ? T.pos : f, 3, 9, 2, 7)) { f.safe.push({ ...q, left: 7 }); c.addZone(q.x, q.z, 4, 7, 0x4ab8ff, { visual: true }); } }
      if (f.tick <= 0) { f.tick = .7; for (const T of alive()) if (dist(T.pos, f) < 32 && !f.safe.some(q => dist(q, T.pos) < 4)) c.hurtT(T, f.dmg, null, { fire: true }); }
      for (let i = 0; i < 2; i++) { const x = P.pos.x + rand(-14, 14), z = P.pos.z + rand(-14, 14); if (!f.safe.some(q => Math.hypot(q.x - x, q.z - z) < 4)) c.burst(new V3(x, gY(x, z) + .2, z), 0xff6a1a, 1, 3, .7, true); }
    }
  }
  // the hydra goes under and comes up somewhere else (an attack of bossAttack)
  function dive(e, T) {
    const a = e.atk, t = e.atkT, deep = -e.size * 2.6;
    if (t < .9) { e.hop = deep * t / .9; return; }
    if (!a.spots) { a.spots = [{ x: T.pos.x + rand(-2, 2), z: T.pos.z + rand(-2, 2) }, ...around(T.pos, 7, 12, 2, 6)].filter(q => dry(q.x, q.z)); if (!a.spots.length) a.spots = [{ x: e.g.position.x, z: e.g.position.z }]; for (const q of a.spots) c.telegraph(q.x, q.z, 4.6, 1.9, e.bossDef.glow); e.g.position.x = a.spots[0].x; e.g.position.z = a.spots[0].z; }
    if (t < 2.8) { e.hop = deep; if (Math.random() < .4) c.burst(new V3(a.spots[0].x, gY(a.spots[0].x, a.spots[0].z) + .2, a.spots[0].z), e.bossDef.glow, 2, 4, .5, true); return; }
    if (!a.done) { a.done = true; c.shake(.6); c.snd('boom', e.g.position, { range: 80 }); c.burst(e.g.position.clone().setY(gY(e.g.position.x, e.g.position.z) + .3), e.bossDef.glow, 34, 10, .9, true); c.inArea(a.spots[0].x, a.spots[0].z, 4.6, q => c.hurtT(q, e.dmg, a.spots[0], { poison: true, enemy: e })); for (const q of a.spots.slice(1)) c.addZone(q.x, q.z, 4, 6, e.bossDef.glow, { dmg: e.dmg * .14, k: 'poison' }); }
    e.hop = deep * Math.max(0, 1 - (t - 2.8) / .35); if (t > 3.3) { e.hop = 0; c.stagger(e, 1.8, '💫 Захекалась! Бий!'); }
  }

  // ---------- things standing in the world ----------
  const spots = [], find = id => spots.find(s => s.id === id);
  const taken = (x, z, gap) => altars.some(a => Math.hypot(a.x - x, a.z - z) < 32) || sites.some(s => Math.hypot(s.x - x, s.z - z) < 34) || spots.some(s => !s.node && Math.hypot(s.x - x, s.z - z) < gap);
  function spot(id, x, z, g, o) { g.position.set(x, world.groundY(x, z) - .05, z); scene.add(g); const s = { id, x, z, g, r: 2.8, ...o }; spots.push(s); return s; }
  const clearAt = (x, z, r) => { for (const q of world.query(x, z, r, [])) if (!c.RES[q.kind].pickup) world.hideRes(q); world.clearGrass?.(x, z, 1.5); };
  function place(rng, ok, gap, steep = .35, tries = 4000) { for (let t = 0; t < tries; t++) { const [x, z] = ok(rng), h = world.groundY(x, z); if (h < 1.7 || h > 45 || world.slopeAt(x, z) > steep || taken(x, z, gap)) continue; return { x, z }; } return null; }
  const inLand = b => r => { for (let i = 0; i < 60; i++) { const a = r() * 6.28, d = 60 + r() * 560, x = Math.cos(a) * d, z = Math.sin(a) * d; if (world.biomeAt(x, z) === b) return [x, z]; } return [1e5, 1e5]; }; // nowhere: tried again
  const onIsle = isl => r => { const a = r() * 6.28, d = Math.sqrt(r()) * isl.r * .72; return [isl.cx + Math.cos(a) * d, isl.cz + Math.sin(a) * d]; };
  const isleAt = p => !c.D() && world.islandAt?.(p.x, p.z) || null;
  const nStones = () => Object.keys(F.stones).length, nSecrets = () => Object.keys(F.secrets).length;

  // ---- rune stones: a line of the old tale and a little strength for good
  { const r = mulberry(seed ^ 0x57013); STONES.forEach((text, i) => { const at = place(r, inLand(i % 5), 90); if (!at) return; clearAt(at.x, at.z, 3); const id = 's' + i;
    const s = spot('stone' + i, at.x, at.z, LOOK.stele(0x7fd8ff), { mark: '📜', name: 'Рунний камінь', done: () => !!F.stones[id], text: () => F.stones[id] ? 'перечитати рунний камінь 📜' : 'прочитати рунний камінь 📜', act: () => { UI.guide('ᚱ ' + text); if (F.stones[id]) return; F.stones[id] = 1; s.g.userData.lit(true); c.heroXp(25); AU.sfx('power'); UI.banner(`📜 Рунний камінь: ${nStones()} з ${STONES.length}`, '+1 до здоров’я й витривалості назавжди', '#9fd8ff'); if (nStones() === STONES.length) { c.give('coin', 200, true); c.give('dust', 10, true); UI.toast('Усі рунні камені знайдено: +200 монет і 10 рунного пилу', 'gold'); } } });
    s.g.userData.lit(!!F.stones[id]); }); }

  // ---- secret places: a riddle and one thing that exists nowhere else
  const ORDER = { sun: n => [...n].sort((a, b) => a.turn - b.turn), low: n => [...n].sort((a, b) => a.pitch - b.pitch), small: n => [...n].sort((a, b) => a.h - b.h) };
  { const r = mulberry(seed ^ 0x5EC12E7); SECRETS.forEach((S, b) => {
    const at = place(r, inLand(b), 70); if (!at) return; clearAt(at.x, at.z, 10); const done = () => !!F.secrets[S.id], nodes = [], sizes = [1.5, 2, 2.6, 3.3], mix = [0, 1, 2, 3].sort(() => r() - .5);
    const chest = makeChest(true); chest.position.set(0, .1, -1.8); const mid = LOOK.stele(S.glow, 2.8); mid.add(chest); if (done()) openChestAnim(chest); mid.userData.lit(done());
    const state = { i: 0, left: 0 };
    const reset = why => { state.i = 0; state.left = 0; for (const n of nodes) { n.on = false; n.g.userData.lit?.(false); } if (why) { UI.toast(why); AU.sfx('door', { pitch: .7 }); } };
    const win = () => { F.secrets[S.id] = 1; mid.userData.lit(true); openChestAnim(chest); for (const n of nodes) { n.on = true; n.g.userData.lit?.(true); } c.gain(S.reward); c.heroXp(80 + 40 * b); c.give('dust', 3, true); AU.sfx('victory'); UI.banner(`★ ${S.n}: загадку розгадано`, `${EQUIP[S.reward].n} тепер твоє. Вибери в спорядженні (Tab)`, '#ffd27a'); };
    const main = spot('secret' + b, at.x, at.z, mid, { mark: '👑', name: S.n, secret: true, r: 2.6, done, reset, state, nodes, text: () => done() ? `${S.n}: тут спокійно` : `прочитати напис: ${S.n} 📜`, act: () => UI.guide(done() ? S.after : `«${S.hint}»`) });
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2, x = at.x + Math.cos(a) * 7, z = at.z + Math.sin(a) * 7, k = mix[i], g = S.look === 'bell' ? LOOK.bell() : S.look === 'fire' ? LOOK.brazier(S.glow) : LOOK.stele(S.glow, S.order === 'small' ? sizes[k] : 2);
      const n = spot(`node${b}_${i}`, x, z, g, { node: true, r: 2.2, turn: (i + 4) % 4, pitch: .5 + k * .28, h: sizes[k], text: () => done() || n.on ? null : S.look === 'fire' ? 'запалити вогонь 🔥' : S.look === 'bell' ? 'вдарити в дзвін' : 'торкнутися каменя', act: () => {
        if (S.look === 'bell') { n.swing = 1.6; AU.sfx('clink', { pitch: n.pitch, vol: 1 }); } else AU.sfx(S.look === 'fire' ? 'fireup' : 'clink');
        n.on = true; g.userData.lit?.(true);
        if (S.time) { if (!state.left) { state.left = S.time; UI.toast(`Запали всі чотири, поки не минуло ${S.time} с!`, 'gold'); if (S.guard && !NW.remoteMode()) for (let q = 0; q < 3; q++) { const s = Math.random() * 6.28, m = c.spawnEnemy(S.guard, at.x + Math.cos(s) * 11, at.z + Math.sin(s) * 11, { stars: 0 }); m.aggro = true; } } if (nodes.every(q => q.on)) win(); return; }
        if (ORDER[S.order](nodes)[state.i] !== n) return reset('Камені згасли: порядок не той. Почни спочатку'); if (++state.i === 4) win();
      } });
      g.userData.lit?.(done()); n.on = done(); nodes.push(n);
    }
    main.main = main;
  }); }

  // ---- islands
  const I = k => islands[k];
  { const r = mulberry(seed ^ 0x15135), on = (k, gap = 22, steep) => I(k) && place(r, onIsle(I(k)), gap, steep);
    // the island of treasure: three pieces of a map lead to a cache
    for (let i = 0; i < 3; i++) { const at = on(0, 45); if (!at) continue; const s = spot('shard' + i, at.x, at.z, LOOK.cairn(), { mark: '📜', name: 'Уламок мапи', isle: 0, done: () => !!F.shards[i], text: () => F.shards[i] ? null : 'взяти уламок мапи 📜', act: () => { F.shards[i] = 1; s.g.userData.lit(false); const n = Object.keys(F.shards).length; AU.sfx('pickup'); c.heroXp(20); UI.banner(`📜 Уламок мапи: ${n} з 3`, n < 3 ? 'Решта десь на цьому острові' : 'Схованку позначено на карті хрестом', '#ffd27a'); } }); s.g.userData.lit(!F.shards[i]); }
    { const at = on(0, 30), open = () => Object.keys(F.shards).length >= 3; if (at) spot('cache', at.x, at.z, LOOK.cross(), { mark: '✖', name: 'Схованка капітана', isle: 0, hidden: () => !open() || F.cache, far: () => open() && !F.cache, done: () => !!F.cache, text: () => open() && !F.cache ? 'відкопати схованку 📦' : null, act: () => { F.cache = 1; const fx = c.pick(Object.keys(RUNES)); c.giveLoot({ coin: 150, dust: 6, blueprint: 1, ['rune_' + fx]: 1 }); c.heroXp(120); AU.sfx('victory'); UI.banner('📦 Схованку знайдено', `150 монет, рунний пил, креслення й ${RUNES[fx].n.toLowerCase()}`, '#ffd27a'); } }); }
    // the island of mist: bells show the way and push the fog back
    for (let i = 0; i < 3; i++) { const at = on(1, 45); if (at) spot('bell' + i, at.x, at.z, LOOK.bell(), { mark: '📣', name: 'Дзвін', isle: 1, done: () => !!F.bells[i], text: () => 'вдарити в дзвін: туман відступить', act: () => { const s = find('bell' + i); s.swing = 2; AU.sfx('clink', { pitch: .5, vol: 1 }); clearT = 90; if (F.bells[i]) return; F.bells[i] = 1; c.heroXp(25); const n = Object.keys(F.bells).length; if (n === 3) st.discovered.add('i2'); UI.banner(`📣 Дзвін ${n} з 3`, n === 3 ? 'Луна вказала вівтар Матері Боліт: він на карті' : 'Туман відступив. Іди на голос наступного дзвона', '#cfe8c8'); } }); }
    // the island of ice: run from fire to fire
    for (let i = 0; i < 9; i++) { const at = on(2, 34); if (at) spot('hearth' + i, at.x, at.z, LOOK.hearth(), { mark: '🔥', name: 'Старе вогнище', isle: 2, hearth: true, burn: 0, text: () => find('hearth' + i).burn > 0 ? null : 'розпалити старе вогнище 🔥', act: () => { kindle('hearth' + i); if (NW.role) NW.send({ t: 'wburn', id: 'hearth' + i }); } }); }
    // the island of fire: caves to hide in
    for (let i = 0; i < 6; i++) { const at = on(3, 40) || on(3, 30, .75) || on(3, 16, .95); if (at) { clearAt(at.x, at.z, 5); spot('cave' + i, at.x, at.z, LOOK.cave(), { mark: '🏠', name: 'Печера', isle: 3, cave: true, text: () => null }); } }
  }
  let clearT = 0, bellT = 4;
  function kindle(id) { const s = find(id); if (!s?.hearth) return; s.burn = 150; s.g.userData.lit(true); c.snd('fireup', s, { range: 60 }); }
  const warmAt = p => spots.some(s => s.burn > 0 && dist(s, p) < 6.5);
  const covered = p => builder.sheltered(p.x, p.y + 1, p.z) || spots.some(s => s.cave && dist(s, p) < 2.7);
  let frost = 0, frostSaid = 0;
  function frostTick(dt) { // the savage cold of the island of ice: a cloak is not enough
    const isl = isleAt(P.pos), here = isl?.k === 2 && P.pos.y > .2;
    if (!here || st.dead) { frost = Math.max(0, frost - dt / 6); return; }
    const warm = warmAt(P.pos) || c.nearFire(P.pos.x, P.pos.z, 6);
    if (warm) { frost = Math.max(0, frost - dt / 5); frostSaid = Math.min(frostSaid, frost); return; }
    frost = Math.min(1, frost + dt / 60 * (covered(P.pos) ? .4 : 1) * (st.status.warm > 0 ? .45 : 1) * (1 - .5 * (EQUIP[st.equip.boots]?.warm || 0)) * (st.equip.cloak ? 1 : 1.8));
    if (frost > .6 && frostSaid < .6) { frostSaid = .6; UI.toast('Ти замерзаєш: шукай вогнище', 'gold'); } if (frost >= 1) { P.hp -= 5 * dt; if (frostSaid < 1) { frostSaid = 1; UI.toast('Мороз забирає сили!', 'gold'); } }
  }

  // ---------- troubles of the lands ----------
  // nest: spiders pour out until it is broken. fume: poison clouds. storm: a blizzard that kills in the open. fire: burning stones from the sky
  const LAND = [null, 'nest', 'fume', 'storm', 'fire'];
  let landT = rand(160, 260), isleT = 25, ev = null; // ev: what is going on here and now, the same shape for the owner and for friends
  const gifts = [];
  const GIFT = { fume: [{ slime: 2, potion_anti: 1, dust: 2 }, 'зібрати болотяну квітку', 0x9cff3a], storm: [{ crystal: 3, iceheart: 1, dust: 2 }, 'зібрати крижану квітку', 0x9fe8ff], fire: [{ gold_ore: 4, obsidian: 3, dust: 1 }, 'виламати свіжу жилу', 0xffb03a] };
  function startLand(k, T, isle) {
    if (ev) return false; const p = T.pos;
    if (k === 'nest') { const l = around(p, 15, 26, 3, 9); if (l.length < 2) return false; for (const q of l) { const e = c.spawnEnemy('nest', q.x, q.z, { stars: 0 }); e.nestT = 4; } }
    say('land', { k, wait: k === 'storm' || k === 'fire' ? 9 : 2, left: { nest: 150, fume: 40, storm: 55, fire: isle ? 18 : 24 }[k], isle: isle ? 1 : 0 }); return true;
  }
  function landHere(a) { ev = { k: a.k, wait: +a.wait || 0, left: +a.left || 30, isle: !!a.isle, t: 0 }; const t = LAND_TEXT[a.k]; if (t) { UI.banner(t[0], t[1], t[2]); AU.sfx(a.k === 'fire' ? 'boom' : 'howl', { vol: .7, pitch: .7 }); } }
  const LAND_TEXT = { nest: ['🕸 Павучі гнізда', 'Розбий їх, поки павуки не заполонили ліс', '#d8c8ff'], fume: ['🌫 Топи дихають отрутою', 'Не стій у зелених хмарах. Допоможе протиотрута', '#b8f07a'], storm: ['❄ Іде буревій!', 'Швидко під дах або до вогню: плащ не врятує', '#cfeeff'], fire: ['🔥 Земля дрижить: виверження!', 'Сховайся під дахом або в печері', '#ffb070'] };
  function ends() { // the owner decides that it is over
    const k = ev.k, T = c.pick(alive()) || { pos: P.pos }; let at = around(T.pos, 6, 16, 1)[0];
    if (k === 'nest') for (const e of enemies.slice()) if (e.type === 'nest' && !e.remote) { enemies.splice(enemies.indexOf(e), 1); c.drop(e.g); }
    say('landend', { k, x: at?.x, z: at?.z, won: k === 'nest' && ev.won ? 1 : 0 });
  }
  function landOver(a) {
    ev = null; if (a.k === 'nest') { if (a.won) UI.toast('Гнізда знищено: ліс знову твій', 'gold'); return; }
    const q = GIFT[a.k]; if (!q || !Number.isFinite(a.x)) return; UI.toast('Минулося! Поруч лишилося дещо цінне: позначено на карті', 'gold');
    const s = spot('gift' + Math.random(), a.x, a.z, LOOK.spring(q[2]), { mark: '✨', name: 'Знахідка', gift: 240, far: () => true, text: () => q[1], act: () => { c.giveLoot(q[0]); c.heroXp(30); AU.sfx('pickup'); gone(s); } }); gifts.push(s);
  }
  function gone(s) { c.drop(s.g); spots.splice(spots.indexOf(s), 1); const i = gifts.indexOf(s); if (i >= 0) gifts.splice(i, 1); }
  function landTick(dt) {
    for (const s of gifts.slice()) if ((s.gift -= dt) <= 0) gone(s);
    const host = NW.role !== 'guest';
    if (host && !ev && !c.boss() && !c.raid() && !slot.menu && !slot.demo) {
      landT -= dt; if (landT <= 0) { landT = rand(200, 330); const T = c.pick(alive()); if (T && st.day >= 2 && !c.homeAt(T.pos) && T.pos.y > .4) { const b = world.biomeAt(T.pos.x, T.pos.z); if (LAND[b] && !isleAt(T.pos)) startLand(LAND[b], T); } }
      const V = alive().find(T => isleAt(T.pos)?.k === 3 && T.pos.y > .4); if (V) { isleT -= dt; if (isleT <= 0) { isleT = rand(80, 130); startLand('fire', V, true); } }
    }
    if (!ev) return; ev.t += dt; if (ev.wait > 0) { ev.wait -= dt; if (ev.k === 'fire' && Math.random() < .1) c.shake(.12); return; }
    ev.left -= dt;
    // the cold is felt by each player alone
    if (ev.k === 'storm' && P.biome === 3 && !c.D() && !st.dead && !covered(P.pos) && !c.nearFire(P.pos.x, P.pos.z, 6) && !warmAt(P.pos)) P.hp -= 2.4 * dt * (st.status.warm > 0 ? .3 : 1) * (1 - .6 * (EQUIP[st.equip.boots]?.warm || 0));
    if (!host) { if (ev.left < -8) ev = null; return; }
    if (ev.k === 'storm' && !(st.wx?.type === 'blizzard' && st.wx.t > 1)) st.wx = { type: 'blizzard', t: Math.max(3, ev.left), b: P.biome };
    ev.beat = (ev.beat || 0) - dt;
    if (ev.beat <= 0) {
      if (ev.k === 'fume') { ev.beat = 3; for (const T of alive()) if (world.biomeAt(T.pos.x, T.pos.z) === 2) for (const q of [{ x: T.pos.x, z: T.pos.z }, ...around(T.pos, 4, 10, 2, 5)]) strike(q.x, q.z, 3.4, 1.6, { c: 0x9cff3a, cloud: 8, dmg: 5, k: 'poison' }); }
      if (ev.k === 'fire') { ev.beat = .45; for (const T of alive()) { const isl = isleAt(T.pos); if (ev.isle ? isl?.k !== 3 : world.biomeAt(T.pos.x, T.pos.z) !== 4) continue; const near = Math.random() < .35, x = T.pos.x + (near ? T.vel.x * .4 : rand(-10, 10)), z = T.pos.z + (near ? T.vel.z * .4 : rand(-10, 10)); if (!spots.some(s => s.cave && Math.hypot(s.x - x, s.z - z) < 4)) strike(x, z, 2.5, 1.2, { c: 0xff6a1a, dmg: ev.isle ? 55 : 42, fire: true, roof: true }); } }
      if (ev.k === 'nest') { ev.beat = 1; const l = enemies.filter(e => e.type === 'nest' && e.hp > 0); if (!l.length) { ev.won = true; return ends(); } for (const e of l) { if ((e.nestT -= 1) > 0 || !alive().some(T => dist(T.pos, e.g.position) < 38)) continue; e.nestT = 11; if (enemies.filter(q => q.brood === e.nid).length < 2) { const m = c.spawnEnemy('spider', e.g.position.x + rand(-2, 2), e.g.position.z + rand(-2, 2), { stars: 0 }); m.aggro = true; m.brood = e.nid; } } }
    }
    if (ev.left <= 0) ends();
  }

  // ---------- every step ----------
  let slow = 0;
  function update(dt) {
    clock += dt; fall(dt); fieldTick(dt);
    if (!c.boss() && !NW.remoteMode() && field) endField();
    if (clearT > 0) clearT -= dt;
    for (const s of spots) { if (s.burn > 0 && (s.burn -= dt) <= 0) s.g.userData.lit(false); if (s.swing > 0) { s.swing -= dt; s.g.userData.swing.rotation.x = Math.sin(s.swing * 9) * .3 * s.swing; } if (s.state?.left > 0 && (s.state.left -= dt) <= 0 && !s.done()) s.reset('Вогні згасли. Спробуй швидше'); }
    if (!c.D()) { landTick(dt); frostTick(dt);
      if (isleAt(P.pos)?.k === 1 && (bellT -= dt) <= 0) { bellT = 6; const q = spots.filter(s => s.isle === 1 && s.name === 'Дзвін' && !s.done()).sort((a, b) => dist(a, P.pos) - dist(b, P.pos))[0]; if (q) { q.swing = 1.5; c.snd('clink', q, { pitch: .45, vol: 1, range: 260 }); } } }
    if ((slow -= dt) > 0) return; slow = .4;
    for (const s of spots) { const d = dist(s, P.pos); s.g.visible = !c.D() && d < 260 && !s.hidden?.(); if (d < (s.wide || 60) && !c.D() && !s.node && !s.gift && !F.seen[s.id] && !s.hidden?.()) { F.seen[s.id] = 1; if (s.secret) UI.toast(`★ Незвичне місце: ${s.name}`, 'gold'); else if (s.id.startsWith('stone')) UI.toast('Поруч рунний камінь', 'gold'); } }
  }
  // the giants of the lands: a chest at their feet with recipes of that land
  F.giants ||= {};
  function treasure(q) {
    const ch = makeChest(true); ch.rotation.y = q.turn; if (F.giants[q.id]) openChestAnim(ch);
    spot('giant' + q.id, q.cx, q.cz, ch, { mark: '👑', name: q.n, secret: true, wide: 150, done: () => !!F.giants[q.id], text: () => F.giants[q.id] ? null : `відкрити скриню: ${q.n} 📦`, act: () => { F.giants[q.id] = 1; openChestAnim(ch); c.giveLoot({ ['plan' + (q.b + 1)]: 2, coin: 40 + 30 * q.b, dust: 3 }); c.heroXp(60 + 30 * q.b); AU.sfx('victory'); UI.banner(`★ ${q.n}`, 'Два сувої з рецептами цього краю, монети й рунний пил', '#ffd27a'); } });
  }
  return {
    treasure, update, move, dive, prop, kindle, startLand, landHere, landOver, covered, warmAt, spots, strike, F,
    get field() { return field; }, get ev() { return ev; }, get frost() { return frost; }, set frost(v) { frost = v; }, set isleT(v) { isleT = v; },
    under: e => (e.hop || 0) < -2,
    stones: nStones, secrets: nSecrets,
    interact(res) { if (c.D()) return; for (const s of spots) { const d = dist(s, P.pos); if (d > s.r || s.hidden?.()) continue; const t = s.text(); if (t) res.push({ d, text: t, act: s.act }); } },
    marks(m) { for (const s of spots) if (!s.node && !s.hidden?.() && (F.seen[s.id] || s.far?.())) { const done = s.done?.(); m.push({ x: s.x, z: s.z, icon: done ? '✔' : s.mark, label: s.name + (done && s.secret && !s.wide ? ' · розгадано' : ''), small: !!done || s.cave || s.hearth, dim: !!done, compass: !done && (s.secret || s.far?.() || s.isle < 2), target: !!s.far?.(), color: '#9fd8ff' }); }
      for (const e of enemies) if (e.type === 'nest') m.push({ x: e.g.position.x, z: e.g.position.z, icon: '🕸️', label: 'Гніздо', compass: true, target: true, color: '#d8c8ff' }); },
    goal() { const g = []; if (ev && LAND_TEXT[ev.k] && (ev.k === 'nest' || !covered(P.pos))) g.push([LAND_TEXT[ev.k][0] + (ev.wait > 0 ? `: ${Math.ceil(ev.wait)} с` : ''), LAND_TEXT[ev.k][1]]); if (frost > .15) g.push([`❄ Мороз: ${Math.round(frost * 100)}%`, 'Грійся біля вогнищ, перебігай від одного до іншого']); return g; },
    // how thick the air is on the island of mist: [nearest, farthest] metre of the fog, or null
    fog() { const isl = isleAt(P.pos); if (isl?.k !== 1) return null; return clearT > 0 ? [30, 150] : st.equip.light ? [12, 62] : [4, 34]; },
  };
}
