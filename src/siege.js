// The burnt lands have two places to fight for: a stronghold under a pillar of light, and a lake of lava with pillars of ore that sink while you dig.
// Both are put in after everything else in the world, so ruins, giants and ids of resources stay where they were in older worlds.
// The owner of the world runs the garrison; everybody sees it as ordinary mirrored foes. The day the stronghold fell is shared (st.flags.fortDay),
// the treasure is personal (F.fortGot = the day it was taken).
import * as THREE from 'three';
import { recarve, remember } from './timber.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry } from './noise.js';
import { detail } from './detail.js';
import { makeChest, openChestAnim } from './dungeon.js';
import { SIZE, HALF, SEG, STEP } from './world.js';
import { U } from './gfx.js';
import { tube } from './actors.js';
import { RUNES } from './config.js';

const V3 = THREE.Vector3, W = SEG + 1, S = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const HW = 14, WALL = 4.4, TOWER = 6.2, BACK_DAYS = 12; // half the side of the stronghold, heights, days until it is manned again
const LAKE = 14, DIG = 12, REGROW = 480; // radius of the lava, blows in a pillar, seconds until it rises again
const VIOLET = 0xa050ff;

// one mesh for each material
function build(parts) {
  const g = new THREE.Group(), by = new Map();
  for (const [m, geo0] of parts) { const geo = m.userData.carve ? recarve(geo0, m.userData.carve) : geo0, q = geo.index ? geo.toNonIndexed() : geo; q.computeVertexNormals(); for (const k in q.attributes) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); if (!by.has(m)) by.set(m, []); by.get(m).push(q); }
  for (const [m, l] of by) { if (l.some(q => !q.attributes.uv)) l.forEach(q => q.deleteAttribute('uv')); const o = new THREE.Mesh(mergeGeometries(l), m); o.castShadow = !m.isMeshBasicMaterial; o.receiveShadow = true; g.add(o); }
  return g;
}
const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const M = new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(1, 1, 1)); return remember(g, M).applyMatrix4(M); };
const box = (a, b, c) => new THREE.BoxGeometry(a, b, c), cyl = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n), cone = (r, h, n = 5) => new THREE.ConeGeometry(r, h, n);
const curve = (...a) => tube(...a), blaze = h => mergeGeometries([[0, 0, 1, 1], [.2, .08, .66, .7], [-.19, .05, .72, .7], [.03, -.2, .6, .7]].map(([x, z, k, w]) => tube([[x, 0, z], [x * 1.3, h * k * .35, z], [x * .7 + .06, h * k * .7, z], [x * .4, h * k, z]], [.1 * w, .25 * w, .14 * w, .01], { n: 9, seg: 7 }))); // tongues of fire
const flag = (w, h) => { const g = new THREE.PlaneGeometry(w, h, 8, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = .5 - p.getY(i) / h, k = Math.round((p.getX(i) / w + .5) * 8); p.setZ(i, Math.sin(p.getX(i) * 4 + v * 5) * .09 * v); if (v > .95) p.setY(i, p.getY(i) + (k % 2 ? .75 : k === 4 ? 0 : .22) * h * .22); } return g; }; // a torn banner
const std = (c, k, o = {}) => detail(new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: .92, ...o }), k, { box: true, s: .35, bump: .09 });
const glow = (c, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });

export function createSiege(c) {
  const { st, P, scene, world, enemies, slot, NW, UI, AU, builder, RES, F } = c, taken = [];
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), heroes = () => c.targets().filter(T => !T.dead);
  const say = k => { news(k); c.tell('siege', k); };

  // ---------- where they stand: the flattest free place of the burnt lands ----------
  function find(salt, r) {
    const q = mulberry(slot.seed ^ salt); let best = null, bs = 1e9;
    for (const strict of [1, .55]) { // a narrow land leaves less room around
      for (let t = 0; t < 9000; t++) {
        const a = q() * 6.28, d = 300 + q() * 330, x = Math.cos(a) * d, z = Math.sin(a) * d; if (world.biomeAt(x, z) !== 4) continue;
        const h = world.groundY(x, z); if (h < 4 || h > 30) continue;
        if (c.altars.some(o => Math.hypot(o.x - x, o.z - z) < 20 + r) || c.sites.some(o => Math.hypot(o.x - x, o.z - z) < 16 + r) || c.spots.some(o => Math.hypot(o.x - x, o.z - z) < 7 + r) || c.scenery.giants.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 6 + r) || taken.some(o => Math.hypot(o.x - x, o.z - z) < 90 * strict + r)) continue;
        let s = 0; for (let k = 0; k < 12; k++) { const w = k * .5236, m = r * (k % 2 ? 1 : .6), px = x + Math.cos(w) * m, pz = z + Math.sin(w) * m, y = world.groundY(px, pz); s += Math.abs(y - h) + (world.biomeAt(px, pz) === 4 ? 0 : 3) + (y < 1.5 ? 6 : 0); }
        if (s < bs) { bs = s; best = { x, z, r }; } if (s < 7) break;
      }
      if (best && bs < 60) break;
    }
    if (!best || bs > 90) return null; let sum = 0; for (let k = 0; k < 24; k++) sum += world.groundY(best.x + Math.cos(k * .52) * r * (.3 + k % 3 * .3), best.z + Math.sin(k * .52) * r * (.3 + k % 3 * .3));
    best.y = Math.max(4, sum / 24); taken.push(best); return best;
  }
  const free = o => o && ![...(slot.builds || []), ...(slot.planted || [])].some(b => Math.hypot(b.x - o.x, b.z - o.z) < o.r + 12); // somebody lives there already
  function shape(o, h) { // h(distance, old height, x, z) for every corner of the ground around
    const R = o.r + 14, e = [], i0 = Math.floor((o.x - R + HALF) / STEP), i1 = Math.ceil((o.x + R + HALF) / STEP), j0 = Math.floor((o.z - R + HALF) / STEP), j1 = Math.ceil((o.z + R + HALF) / STEP);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { if (i < 0 || j < 0 || i > SEG || j > SEG) continue; const x = -HALF + i * STEP, z = -HALF + j * STEP, d = Math.hypot(x - o.x, z - o.z); if (d < R) { const k = j * W + i; e.push([k, h(d, world.H[k], x, z)]); } }
    world.setGround(e); world.scorch(o.x, o.z, o.r + 9); for (const r of world.query(o.x, o.z, o.r + 1, [])) if (!RES[r.kind].pickup || dist(r, o) < o.r - 2) world.hideRes(r); c.scenery.clear(o.x, o.z, o.r); world.keepOff.push({ x: o.x, z: o.z, r: o.r + 8 });
  }

  // ---------- the stronghold ----------
  let fort = find(0xF0127, 21); if (!free(fort)) fort = null;
  if (fort) makeFort();
  function makeFort() {
    const o = fort, y0 = o.y; shape(o, (d, h) => { const k = S(o.r + .5, o.r + 13, d); return y0 * (1 - k) + h * k; }); world.clearGrass(o.x, o.z, HW + 2);
    const stone = std(0x68636b, 'rock'), dark = std(0x4c4850, 'rock'), wood = std(0x3a2a20, 'wood'), iron = std(0x4a4c52, 'leather', { metalness: .6, roughness: .5 }), cloth = std(0x5a1f2a, 'cloth', { side: THREE.DoubleSide }), rune = glow(VIOLET, 1.8), ember = glow(0xff6a1a, 2), bone = std(0xc4b896, 'rock');
    const flame = glow(0xff8a2c, 1.35), brass = std(0xa87c3c, 'leather', { metalness: .65, roughness: .42 }), pit = std(0x120d0e, 'rock');
    stone.userData.carve = dark.userData.carve = 'wall'; wood.userData.carve = 'wood';
    const p = [], q = mulberry(slot.seed ^ 0xF0), solid = (x, z, hx, hz, a, b, own) => { const s = { cx: o.x + x, cz: o.z + z, rot: 0, hx, hz, y0: y0 + a, y1: y0 + b }; builder.addStatic({ x: s.cx, z: s.cz, owner: own || null, walks: [], solids: [s] }); return s; };
    // walls between the towers, in pieces small enough for the collisions; the front one leaves a gap for the gate
    const run = (x0, x1, z, side) => { const n = Math.ceil((x1 - x0) / 4), L = (x1 - x0) / n; for (let i = 0; i < n; i++) { const m = x0 + (i + .5) * L, [x, zz, a, b] = side ? [z, m, .75, L / 2] : [m, z, L / 2, .75]; solid(x, zz, a, b, -2, WALL);
      p.push([i % 2 ? stone : dark, at(box(a * 2, WALL + 2 + q() * .12, b * 2), x, WALL / 2 - 1, zz)], [dark, at(box(a * 2 + .35, .5, b * 2 + .35), x, WALL - .5, zz)], [dark, at(box(a * 2 + .5, 1, b * 2 + .5), x, .1, zz)]);
      for (const s of [-1, 1]) p.push([stone, at(box(side ? .6 : 1.1, .9, side ? 1.1 : .6), side ? x + Math.sign(z) * .45 : x + s * L / 4, WALL + .4, side ? zz + s * L / 4 : zz + Math.sign(z) * .45, 0, (q() - .5) * .08, 0)]); } };
    const E = HW - 2.1; run(-E, -2.3, HW, false); run(2.3, E, HW, false); run(-E, E, -HW, false); run(-E, E, HW, true); run(-E, E, -HW, true);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = sx * HW, z = sz * HW; solid(x, z, 2.1, 2.1, -2, TOWER);
      p.push([dark, at(cyl(2.35, 2.9, TOWER + 2, 8), x, TOWER / 2 - 1, z, 0, .39)], [stone, at(cyl(2.75, 2.45, .8, 8), x, TOWER - .4, z, 0, .39)], [rune, at(box(.14, 1.7, .1), x, 3.2, z + 2.42)], [rune, at(box(.6, .13, .1), x + .24, 3.75, z + 2.42, 0, 0, -.7)], [rune, at(box(.6, .13, .1), x + .24, 3.35, z + 2.42, 0, 0, -.7)]);
      for (let k = 0; k < 8; k++) { const a = k * .785; p.push([stone, at(box(.95, .8, .5), x + Math.cos(a) * 2.3, TOWER + .4, z + Math.sin(a) * 2.3, 0, Math.PI / 2 - a, 0)]); }
      for (let k = 0; k < 3; k++) { const a = k * 2.1 + sx; p.push([iron, at(cone(.16, 2.4), x + Math.cos(a) * 2.5, TOWER + 1.3, z + Math.sin(a) * 2.5, Math.sin(a) * .35, 0, -Math.cos(a) * .35)]); } }
    // the arch over the gate
    for (const s of [-1, 1]) { p.push([dark, at(box(1.1, 6.6, 2.2), s * 2.75, 2.3, HW)], [iron, at(cyl(.55, .28, .5, 9), s * 2.75, 5.85, HW)], [flame, at(blaze(1.2), s * 2.75, 6, HW)], [cloth, at(flag(1.5, 3.4), s * 5.8, 2.6, HW + 1.05)], [brass, at(cyl(.07, .07, 1.9, 8), s * 5.8, 4.3, HW + 1.05, 0, 0, Math.PI / 2)], ...[-1, 1].map(e => [brass, at(new THREE.SphereGeometry(.12, 9, 7), s * 5.8 + e * .95, 4.3, HW + 1.05)])); solid(s * 2.75, HW, .55, 1.1, -2, 5.6); }
    p.push([dark, at(box(6.8, 1.1, 2.2), 0, 5.1, HW)], [bone, at(new THREE.SphereGeometry(.72, 14, 10).scale(1, .9, 1.05), 0, 5.85, HW + .95)], [bone, at(new THREE.SphereGeometry(.42, 12, 8).scale(1, .8, .9), 0, 5.38, HW + 1.4)], ...[-1, 1].flatMap(e => [[pit, at(new THREE.SphereGeometry(.2, 10, 7).scale(1, .85, .6), e * .27, 5.84, HW + 1.6)], [ember, at(new THREE.SphereGeometry(.075, 8, 6), e * .27, 5.84, HW + 1.7)], [bone, at(curve([[e * .55, 6.15, 0], [e * 1.05, 6.4, .1], [e * 1.25, 6.95, .25], [e * 1, 7.4, .4]], [.17, .15, .1, .01], { n: 12, seg: 8 }), 0, 0, HW + .95)]]), ...[-.24, -.08, .08, .24].map(x => [bone, at(box(.12, .2, .1), x, 5.12, HW + 1.72)]), [pit, at(box(.1, .14, .08), 0, 5.52, HW + 1.76)]);
    // the keep at the back and its bowl of light
    for (const s of [-1, 1]) solid(s * 2, -9.8, 2, 2, -2, 5.4);
    p.push([stone, at(box(8, 7.4, 4), 0, 1.7, -9.8)], [dark, at(box(8.6, .7, 4.6), 0, 5.1, -9.8)], [dark, at(box(8.8, 1.2, 4.8), 0, .2, -9.8)], [dark, at(cyl(1.9, 1.1, 1.5, 9), 0, 6.1, -9.8)], [cloth, at(flag(2.2, 3.6), 0, 2.9, -7.62)], [brass, at(cyl(.08, .08, 2.7, 8), 0, 4.7, -7.62, 0, 0, Math.PI / 2)]);
    for (const s of [-1, 1]) { p.push([dark, at(cyl(.55, .7, 6.8, 7), s * 3.7, 2.2, -7.6)], [iron, at(cone(.5, 1.6, 7), s * 3.7, 6.3, -7.6)]); solid(s * 3.7, -7.6, .55, .55, -2, 5.6); }
    // litter of the siege: burnt stakes outside, crates and bones inside
    for (let k = 0; k < 34; k++) { const a = q() * 6.28, d = HW * 1.42 + 1 + q() * 3.4, x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.abs(x) < 4 && z > 0) continue; p.push([wood, at(cone(.2, 2.3 + q(), 5), x, .9, z, Math.sin(a) * .7, 0, -Math.cos(a) * .7)]); }
    for (const [x, z] of [[9.6, -4], [10.6, -5.6], [-10.4, 5.4], [-9.3, 6.6], [10.4, 8]]) { const s = 1 + q() * .5; p.push([wood, at(box(s, s, s), x, s / 2, z, 0, q(), 0)]); solid(x, z, s / 2, s / 2, 0, s); }
    for (let k = 0; k < 9; k++) p.push([bone, at(cyl(.05, .07, .8, 5), (q() - .5) * 20, .07, (q() - .5) * 14, 1.57, q() * 6, 0)]);
    o.g = build(p); o.g.position.set(o.x, y0, o.z); scene.add(o.g);
    o.fires = [[-3.4, 9.5], [3.4, 9.5], [-4.6, -5.6], [4.6, -5.6]].map(([x, z]) => ({ x: o.x + x, y: y0 + 2, z: o.z + z }));
    o.braziers = build(o.fires.flatMap(f => { const x = f.x - o.x, z = f.z - o.z; return [[iron, at(cyl(.08, .3, 1.2, 6), x, .6, z)], [iron, at(cyl(.55, .3, .4, 9), x, 1.3, z)], [glow(0xff7a2a, 2.2), at(blaze(1), x, 1.45, z)]]; })); o.g.add(o.braziers);
    o.chest = makeChest(true); o.chest.position.set(o.x, y0, o.z - 6.2); scene.add(o.chest); world.clearGrass(o.x, o.z - 6.2, 2); if (F.fortGot && F.fortGot === st.flags.fortDay) openChestAnim(o.chest);
    // the pillar of light: seen over the hills, that is how the place is found
    o.beam = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 1, 170, 20, 1, true).translate(0, 85, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, uK: { value: 1 } },
      vertexShader: 'varying vec2 vU; varying vec3 vN, vV; void main(){ vU = uv; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform float uTime, uK; varying vec2 vU; varying vec3 vN, vV; void main(){ float e = pow(abs(dot(vN, vV)), 1.6), w = .75 + .25 * sin(vU.y * 60. - uTime * 3. + sin(vU.x * 18.) * 1.5); gl_FragColor = vec4(vec3(.62, .3, 1.) * 1.5, e * w * uK * .55 * pow(1. - vU.y, 1.3)); }' }));
    o.beam.position.set(o.x, y0 + 6.6, o.z - 9.8); o.beam.renderOrder = 8; scene.add(o.beam);
    o.gate = { get parent() { return alive('fort_gate').length ? scene : null; } }; for (const s of [-1, 1]) solid(s * 1.15, HW - .1, 1.15, .35, -2, 4.4, o.gate);
  }
  const mine = e => e.def.still || e.camp === 'fort' || e.type === 'fort_lord';
  const alive = type => enemies.filter(e => e.type === type && e.hp > 0), fallen = () => st.flags.fortDay != null && st.day - st.flags.fortDay < BACK_DAYS;
  let garrison = false, broken = {}, brokenDay = -1, lord = null, bolts = [], tick = 0, emptyT = 0;
  function put(type, x, z, o = {}) { const e = c.spawnEnemy(type, fort.x + x, fort.z + z, { stars: 0, ...o }); e.camp = 'fort'; e.aggro = false; e.home.set(fort.x + x, 0, fort.z + z); e.part = o.part; if (o.y) { e.baseY = fort.y + o.y; e.g.position.y = e.baseY; } e.turn = o.turn || 0; return e; }
  function man() { // the garrison takes its places; what was broken today stays broken
    garrison = true; if (brokenDay !== st.day) broken = {}; brokenDay = st.day;
    if (!broken.gate) put('fort_gate', 0, HW + .75, { part: 'gate' });
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([a, b], i) => { if (!broken['bow' + i]) put('fort_bow', a * HW, b * HW, { part: 'bow' + i, y: TOWER, turn: b > 0 ? 0 : Math.PI }).cdT = 1.5 + i * 1.1; });
    [-1, 1].forEach((s, i) => { if (!broken['forge' + i]) put('fort_forge', s * 8, -1, { part: 'forge' + i, turn: -s * .8 }).hatchT = 5 + i * 4; });
    for (const [t, x, z] of [['ashbone', -3, 4], ['ashbone', 3, 4], ['ashbone', 0, 0], ['ashbone_archer', -4, -4], ['ashbone_archer', 4, -4]]) put(t, x, z);
  }
  function leave() { garrison = false; lord = null; bolts = []; for (const e of enemies.slice()) if (!e.remote && mine(e)) { enemies.splice(enemies.indexOf(e), 1); c.drop(e.g); } }
  const TEXT = { gate: ['Браму проламано', 'Розбий два кістяні горна: з них виходять мерці', '#d8b0ff'], lord: ['Воєвода Попелу', 'Горна згасли, і він вийшов сам', '#d8b0ff'], won: ['Твердиня впала', 'Скарбниця біля вежі відчинена', '#ffd27a'] };
  function news(k) { const t = TEXT[k]; if (!t) return; UI.banner(...t); AU.sfx(k === 'won' ? 'victory' : k === 'gate' ? 'boom' : 'roar', { vol: .8 }); if (k === 'won' && fort && dist(P.pos, fort) < 90) c.heroXp(160); }
  function siegeTick(dt) {
    const host = !NW.remoteMode() && !c.D() && !slot.menu, T = heroes(), near = T.length ? Math.min(...T.map(t => dist(t.pos, fort))) : 1e9;
    if (!host) { if (garrison) { garrison = false; lord = null; bolts = []; } return; }
    if (fallen()) { if (garrison) leave(); return; }
    if (!garrison) { if (near < 105) man(); return; }
    emptyT = near > 190 ? emptyT + dt : 0; if (emptyT > 6) { emptyT = 0; return leave(); }
    // what has been broken since the last step
    for (const e of [...parts]) if (!enemies.includes(e)) { parts.delete(e); if (e.hp <= 0) { broken[e.part] = 1; brokenDay = st.day; if (e.part === 'gate') { say('gate'); for (const q of enemies) if (q.camp === 'fort' && !q.def.still) { q.aggro = true; q.notice = 0; } } } }
    for (const e of enemies) if (e.part && !e.remote) parts.add(e);
    const forges = alive('fort_forge');
    for (const e of alive('fort_bow')) shootBow(e, dt, T);
    for (let i = bolts.length - 1; i >= 0; i--) { const b = bolts[i]; if ((b.t -= dt) > 0) continue; bolts.splice(i, 1); if (!enemies.includes(b.e)) continue; const from = b.e.g.position.clone().add(new V3(Math.sin(b.e.turn) * 1.4, 1.15, Math.cos(b.e.turn) * 1.4)); c.shoot(from, b.at, { color: 0xc080ff, speed: 46, size: .3, aoe: 2.1, dmg: b.e.dmg }); }
    for (const e of forges) { if (near > 48) break; if ((e.hatchT -= dt) > 0) continue; e.hatchT = 13; if (enemies.filter(q => q.camp === 'fort' && !q.def.still).length >= 7) continue; const p = e.g.position, x = p.x - fort.x + Math.sin(e.turn) * 2.4, z = p.z - fort.z + Math.cos(e.turn) * 2.4, m = put(Math.random() < .3 ? 'ashbone_archer' : 'ashbone', x, z); m.aggro = !broken.gate ? false : true; c.burst(m.g.position.clone().add(new V3(0, .6, 0)), VIOLET, 14, 4, .7, true); c.snd('fireup', p, { range: 50 }); }
    if (!forges.length && !lord) { lord = put('fort_lord', 0, -5.4); lord.captain = true; lord.aggro = true; lord.boundT = 0; c.burst(lord.g.position.clone().add(new V3(0, 1, 0)), VIOLET, 30, 7, 1, true); say('lord'); }
    if (lord && !enemies.includes(lord)) { if (lord.hp <= 0) won(); else lord = null; }
  }
  const parts = new Set();
  function shootBow(e, dt, T) { // turns to the nearest hero it can see, marks the ground, then lets go
    e.draw = Math.max(0, (e.draw || 0) - dt); const p = e.g.position, eye = new V3(p.x, p.y + 1.15, p.z); let best = null, bd = 42;
    for (const t of T) { const d = Math.hypot(t.pos.x - p.x, t.pos.z - p.z); if (d < bd && d > 4.5 && !c.wallHit(eye, new V3(t.pos.x, t.pos.y + 1, t.pos.z))) { bd = d; best = t; } }
    if (!best) { e.cdT = Math.max(e.cdT, 1); return; }
    if (!(e.draw > 0)) e.turn += Math.atan2(Math.sin(Math.atan2(best.pos.x - p.x, best.pos.z - p.z) - e.turn), Math.cos(Math.atan2(best.pos.x - p.x, best.pos.z - p.z) - e.turn)) * Math.min(1, dt * 4);
    if ((e.cdT -= dt) > 0) return; e.cdT = 4.4 + Math.random() * 1.4; e.draw = 1;
    const x = best.pos.x + best.vel.x * .55, z = best.pos.z + best.vel.z * .55; e.turn = Math.atan2(x - p.x, z - p.z); c.telegraph(x, z, 2.1, 1.05, VIOLET); bolts.push({ e, t: 1, at: new V3(x, world.groundY(x, z) + .2, z) });
  }
  function won() {
    st.flags.fortDay = st.day; broken = {}; lord = null; for (const e of enemies.slice()) if (!e.remote && mine(e)) c.burst(e.g.position.clone().add(new V3(0, 1, 0)), 0x4a4348, 12, 4); leave(); parts.clear(); say('won');
    if (NW.role) NW.send({ t: 'siege', fall: st.day }); c.saveGame(true);
  }
  function loot() {
    if (!fallen() || F.fortGot === st.flags.fortDay) return; const first = !F.fortWins; F.fortWins = (F.fortWins || 0) + 1; F.fortGot = st.flags.fortDay; openChestAnim(fort.chest); AU.sfx('pickup'); c.heroXp(first ? 200 : 90);
    const fx = c.pick(Object.keys(RUNES)); c.giveLoot(first ? { plan5: 2, coin: 200, dust: 6, gold: 6, ['rune_' + fx]: 1 } : { coin: 140, dust: 4, gold: 4, obsidian: 6, ['rune_' + fx]: 1 });
    if (first) { c.gain('shield_fort'); UI.banner('Щит Твердині', 'Гасить 92% удару, і вогонь тебе не підпалює', '#ffd27a'); } else UI.banner('Скарбницю відчинено', `Золото, обсидіан і ${RUNES[fx].n.toLowerCase()}`, '#ffd27a');
  }

  // ---------- the lake of lava ----------
  let lake = find(0x1A7A, 19); if (!free(lake)) lake = null;
  if (lake) makeLake();
  function makeLake() {
    const o = lake, q = mulberry(slot.seed ^ 0x1A), k1 = q() * 6, k2 = q() * 6, wave = (x, z) => { const a = Math.atan2(z - o.z, x - o.x); return 1.3 * Math.sin(a * 3 + k1) + .8 * Math.sin(a * 5 + k2); };
    o.L = o.y - .55; // the level of the lava
    shape(o, (d, h, x, z) => { const e = d + wave(x, z); return e < LAKE - 2.5 ? o.L - 2.4 : e < LAKE + 1.5 ? o.L - 2.4 + S(LAKE - 2.5, LAKE + 1.5, e) * 3.3 : (o.y + .35) * (1 - S(o.r, o.r + 13, d)) + h * S(o.r, o.r + 13, d); }); world.clearGrass(o.x, o.z, o.r);
    o.surface = new THREE.Mesh(new THREE.CircleGeometry(o.r, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uT: { value: 0 } }]),
      vertexShader: '#include <fog_pars_vertex>\nvarying vec2 vP; void main(){ vP = (modelMatrix * vec4(position, 1.)).xz; vec4 mvPosition = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
      fragmentShader: `#include <common>\n#include <fog_pars_fragment>\nuniform float uT; varying vec2 vP;
        float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }
        float fb(vec2 p){ return vn(p) * .5 + vn(p * 2.1 + 3.) * .27 + vn(p * 4.3 + 7.) * .15 + vn(p * 9. + 1.) * .08; }
        void main(){ vec2 p = vP * .32 + vec2(uT * .035, uT * .02), w = vec2(fb(p + uT * .03), fb(p + 9. - uT * .025)); float n = fb(p + w * 1.9), r = 1. - abs(fb(p * 1.7 + w * 1.3 + 4.) * 2. - 1.);
          float hot = smoothstep(.42, .72, n) * .7 + smoothstep(.86, .99, r) * .8; vec3 c = mix(vec3(.07, .018, .012), vec3(1.25, .2, .02), smoothstep(.05, .5, hot)); c = mix(c, vec3(2.3, .95, .16), smoothstep(.5, 1.1, hot));
          gl_FragColor = vec4(c, 1.);\n#include <fog_fragment>\n}` }));
    o.surface.position.set(o.x, o.L, o.z); scene.add(o.surface);
    const rock = std(0x2c262a, 'rock'), crack = glow(0xff5a14, 1.4), stones = [], col = (x, z, r, top, sd) => { const g = cyl(r * 1.02, r * 1.2, 4, 7), v = g.attributes.position, w = mulberry(sd); const j = Array.from({ length: 8 }, () => .93 + w() * .14); for (let i = 0; i < v.count; i++) { const m = j[i % 8 === 7 ? 0 : i % 8]; if (v.getY(i) < 0) { v.setX(i, v.getX(i) * m); v.setZ(i, v.getZ(i) * m); } } return at(g, x, top - 2, z, 0, w() * 6, 0); };
    // the side of a stone ends below its top: otherwise a landing hero would be pushed off before his feet touch it
    const solid = (x, z, h, top) => { const q0 = { cx: o.x + x, cz: o.z + z, rot: 0, hx: h, hz: h }, s = { ...q0, y0: top - 6, y1: top - .6 }, w = { ...q0, y: top }; builder.addStatic({ x: s.cx, z: s.cz, owner: null, walks: [w], solids: [s] }); return { set(y) { w.y = y; s.y1 = y - .6; s.y0 = y - 6; }, get top() { return w.y; } }; };
    // stepping stones from two shores to the middle: these never sink
    const turn = q() * 6.28, C = Math.cos(turn), N = Math.sin(turn), R = (x, z) => [x * C - z * N, x * N + z * C];
    for (const [d, r] of [[0, 1.9], [4.5, 1.05], [7.7, 1.15], [10.9, 1.1], [-4.5, 1.05], [-7.7, 1.1], [-10.9, 1.15]]) { const [x, z] = R(d, Math.sin(d) * .5); stones.push([rock, col(x, z, r, .5, 7 + d * 10 | 0)], [crack, at(cyl(r * 1.13, r * 1.13, .05, 7), x, .06, z)]); solid(x, z, r * .92, o.L + .5); }
    o.g = build(stones); o.g.position.set(o.x, o.L, o.z); scene.add(o.g);
    const gem = { gold_ore: new THREE.MeshStandardMaterial({ color: 0xf0b63a, metalness: .75, roughness: .3, flatShading: true, emissive: 0x5a3000 }), obsidian: new THREE.MeshStandardMaterial({ color: 0x5a2a9a, roughness: .12, flatShading: true, emissive: 0x2a0a5a }) };
    o.pillars = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([a, b], i) => {
      const [x, z] = R(a * 3.1, b * 4.3), kind = i % 3 ? 'obsidian' : 'gold_ore', w = mulberry(50 + i), l = [[rock, col(0, 0, 1.55, .95, 90 + i)]];
      for (let k = 0; k < 11; k++) { const t = k * .571, y = .1 + w() * .8; l.push([gem[kind], at(new THREE.OctahedronGeometry(.2 + w() * .2, 0), Math.cos(t) * 1.5, y, Math.sin(t) * 1.5, w() * 3, w() * 3, 0)]); }
      for (let k = 0; k < 4; k++) l.push([gem[kind], at(new THREE.OctahedronGeometry(.17, 0), Math.cos(k * 1.7 + 1) * .8, .97, Math.sin(k * 1.7 + 1) * .8, w(), w() * 3, 0)]);
      const g = build(l); g.position.set(o.x + x, o.L, o.z + z); scene.add(g); return { i, x: o.x + x, z: o.z + z, kind, g, s: solid(x, z, 1.4, o.L + .95), hits: 0, t: 0, down: 0, back: 0 };
    });
  }
  const inLava = p => !!lake && dist(p, lake) < lake.r && p.y < lake.L + .12 && world.groundY(p.x, p.z) < lake.L; // over the lava and not on a stone
  function strikePillar(q, hits) { if (q.back > 0) return; q.hits = Math.min(DIG, q.hits + hits); if (!q.t) q.t = .01; }
  const pillar = () => !!lake && dist(P.pos, lake) <= lake.r && lake.pillars.some(k => !k.back && dist(k, P.pos) < 3.2) && P.pos.y > lake.L;
  function dig(w) { // called by a blow of the hero that met no foe
    if (!lake || !w || dist(P.pos, lake) > lake.r) return false;
    const q = lake.pillars.filter(k => !k.back && dist(k, P.pos) < 3.2 && P.pos.y > lake.L).sort((a, b) => dist(a, P.pos) - dist(b, P.pos))[0]; if (!q) return false;
    if (!(w.mine >= 4)) { UI.toast(w.mine ? 'Потрібне Кайло IV ⛏️' : 'Стовпи б’є лише кайло ⛏️'); AU.sfx('clink'); return true; }
    if (q.hits >= DIG) return true; strikePillar(q, 1); if (NW.role) NW.send({ t: 'siege', dig: q.i });
    c.burst(new V3(q.x, lake.L + 1.1, q.z), q.kind === 'obsidian' ? 0x8a4ae0 : 0xf0b63a, 7, 4); AU.sfx('mine', { pitch: .9 + Math.random() * .2 }); c.skillXp('mine', 1); if (q.hits % 2 === 0) c.give(q.kind, 2);
    if (q.hits === 1 && !F.lakeSaid) { F.lakeSaid = 1; UI.toast('Стовп просідає! Копай, але встигни відскочити', 'gold'); }
    return true;
  }
  let lavaT = 0, foeT = 0;
  function lakeTick(dt) {
    const o = lake, d = dist(P.pos, o); o.surface.material.uniforms.uT.value = U.uTime.value;
    for (const q of o.pillars) {
      if (q.back > 0) { if ((q.back -= dt) <= 0) { q.back = 0; q.hits = 0; q.t = 0; } q.down = q.back > 8 ? 2.6 : Math.min(2.6, q.back * .33); }
      else if (q.t) { q.t += dt; const want = q.t < 5 && q.hits < DIG ? Math.min(.5, q.hits * .045) : 9; q.down += Math.min(want - q.down, dt * (want > 1 ? .42 : .3)); if (want > 1 && d < 30 && Math.random() < dt * 8) c.burst(new V3(q.x + (Math.random() - .5) * 3, o.L + .1, q.z + (Math.random() - .5) * 3), 0xff7a1a, 1, 3, .6, true); if (q.down >= 2.4) { q.back = REGROW; c.snd('splash', q, { pitch: .5, range: 40 }); } }
      q.s.set(o.L + .95 - q.down); q.g.position.set(q.x + (q.t && !q.back ? Math.sin(U.uTime.value * 34) * .025 : 0), o.L - q.down, q.z); q.g.visible = q.down < 2.3;
    }
    if (d < o.r + 2 && !st.dead && !c.D() && inLava(P.pos)) { st.status.slow = Math.max(st.status.slow, .5); if ((lavaT -= dt) <= 0) { lavaT = .5; c.hurt(24, null, { fire: true }); c.burst(P.pos.clone().add(new V3(0, .3, 0)), 0xff7a1a, 8, 4, .6, true); } }
    if (d < 34 && Math.random() < dt * 5) { const a = Math.random() * 6.28, r = Math.random() * 11; c.burst(new V3(o.x + Math.cos(a) * r, o.L + .1, o.z + Math.sin(a) * r), 0xff8a2a, 2, 3.4, .8, true); }
    if ((foeT -= dt) <= 0 && !NW.remoteMode() && !c.D()) { foeT = .5; for (const e of enemies) if (!e.remote && !e.bossDef && !e.tame && !e.trader && dist(e.g.position, o) < o.r && inLava(e.g.position) && c.resOf(e, 'fire') > 0) e.dot = { t: 3, dps: e.maxHp * .09, tick: 0, c: 0xff7a1a }; } // lure them in
  }

  // ---------- every step ----------
  let slow = 0;
  function update(dt) {
    if (fort) siegeTick(dt); if (lake) lakeTick(dt);
    if ((slow -= dt) > 0) return; slow = .4; const here = !c.D();
    if (fort) {
      const d = dist(P.pos, fort), up = !fallen(); fort.g.visible = here && d < 640; fort.chest.visible = here && d < 200; fort.beam.visible = here && up && d < 1300; fort.braziers.visible = up; if (F.fortGot && !up && F.fortGot === st.flags.fortDay) openChestAnim(fort.chest);
      if (here && up && !F.seen.beam && d < 430 && P.biome === 4) { F.seen.beam = 1; UI.toast('Над Згарищами стоїть стовп фіолетового світла', 'gold'); }
      if (here && !F.seen.fort && d < 130) { F.seen.fort = 1; UI.banner('Твердиня Попелу', 'Ворожа фортеця. Вежі стріляють: рухайся', '#d8b0ff'); }
    }
    if (lake) { const d = dist(P.pos, lake); lake.g.visible = lake.surface.visible = here && d < 420; if (d > 420 || !here) for (const q of lake.pillars) q.g.visible = false; if (here && !F.seen.lake && d < 48) { F.seen.lake = 1; UI.banner('Жаринне озеро', 'Руда росте на стовпах посеред лави', '#ffb070'); } }
  }
  return {
    update, news, mine: dig, pillar, inLava, get fort() { return fort; }, get lake() { return lake; }, fallen, snap: () => ({ day: st.flags.fortDay ?? null }),
    onNet(m) { if (Number.isInteger(m.dig) && lake?.pillars[m.dig]) strikePillar(lake.pillars[m.dig], 1); for (const v of [m.fall, m.day]) if (Number.isFinite(v)) { st.flags.fortDay = v; if (garrison && fallen()) leave(); } },
    noBuild: (x, z) => taken.some(o => (o === fort || o === lake) && Math.hypot(o.x - x, o.z - z) < o.r + 9),
    lights: () => [...(fort && !fallen() ? fort.fires.map(f => ({ ...f, c: 0xff8a3a, i: 16, r: 15, flick: true })) : []), ...(lake ? [{ x: lake.x, y: lake.L + 3.5, z: lake.z, c: 0xff6a1a, i: 55, r: 32, flick: true }] : [])],
    interact(res) { if (!fort || c.D()) return; const d = Math.hypot(P.pos.x - fort.x, P.pos.z - (fort.z - 6.2)); if (d > 2.8 || F.fortGot === st.flags.fortDay && fallen()) return; res.push({ d, text: fallen() ? 'відкрити скарбницю Твердині 📦' : 'скарбницю замкнено: ключ у Воєводи', act: () => fallen() ? loot() : UI.toast('Спершу розбий горна й здолай Воєводу') }); },
    marks(m) {
      if (fort && (F.seen.fort || F.seen.beam)) { const done = fallen(); m.push({ x: fort.x, z: fort.z, icon: done ? '✔' : '⚔️', label: 'Твердиня Попелу' + (done ? F.fortGot === st.flags.fortDay ? ' · взято' : ' · скарбниця чекає' : ''), small: done, dim: done && F.fortGot === st.flags.fortDay, compass: !done || F.fortGot !== st.flags.fortDay, target: !done, color: '#d8b0ff' }); }
      if (lake && F.seen.lake) m.push({ x: lake.x, z: lake.z, icon: '⛏️', label: 'Жаринне озеро', small: true, compass: false, color: '#ffb070' });
    },
    goal() {
      if (!fort || c.D() || fallen() || dist(P.pos, fort) > 75) return []; const n = alive('fort_bow').length, f = alive('fort_forge').length, L = alive('fort_lord')[0];
      if (L) return [['Воєвода Попелу', `Здоров’я ${Math.ceil(L.hp / L.maxHp * 100)}%. Боїться молота`]]; if (alive('fort_gate').length) return [['Твердиня Попелу', `Проламай браму: бомби, вогонь, молот.${n ? ` Стріломети на вежах (${n}) збивай луком` : ''}`]];
      return f ? [['Твердиня Попелу', `Розбий кістяні горна: лишилось ${f}`]] : [];
    },
    _man: () => { if (!garrison) man(); }, get _state() { return { garrison, broken, lord }; }, _reset() { leave(); parts.clear(); broken = {}; delete st.flags.fortDay; delete F.fortGot; delete F.fortWins; if (lake) for (const q of lake.pillars) Object.assign(q, { hits: 0, t: 0, down: 0, back: 0 }); },
  };
}
