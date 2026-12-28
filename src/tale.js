// The beginning told by the land itself: a broken ship on the shore, a cold hearth, a line of blue lanterns left by Solveig, her camp in the hills
// and the dark lighthouse, where a fire comes back for every boss that falls. All places follow from the seed; what one has done is one's own.
import * as THREE from 'three';
import { makeBoat } from './ships.js';
import { bag, horn } from './relics.js';
import { lantern, tuft } from './painted.js';
import { tube } from './actors.js';
import { CAMPS, kit } from './camps.js';

const TAU = Math.PI * 2, V3 = THREE.Vector3, S = Math.sin, K = Math.cos, h1 = (a, b = 0) => { const v = S(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const glow = (c, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });
const FIRE = glow(0xff8a2c, 1.4), HOT = glow(0xffc050, 1.6), BLUE = glow(0x7fc8ff, 2.2), AMBER = glow(0xffa84a, 2), BONE = 0xcfc09a, OAK = 0x7d5c3e, DARK = 0x4c3828, BURNT = 0x1c1715, IRON = 0x777d86, WOOL = 0x3f6ea0;
const flames = (h, r = 1) => { const g = new THREE.Group(); for (const [x, z, k, w, m] of [[0, 0, 1, 1, HOT], [.2, .08, .66, .75, FIRE], [-.19, .05, .72, .75, FIRE], [.03, -.2, .6, .75, FIRE]]) g.add(new THREE.Mesh(tube([[x * r, 0, z * r], [x * r * 1.3, h * k * .35, z * r], [(x * .7 + .06) * r, h * k * .7, z * r], [x * .4 * r, h * k, z * r]], [.1 * w * r, .25 * w * r, .14 * w * r, .01], { n: 9, seg: 7 }), m)); return g; };

// a half of a ship: only the triangles on one side of a ragged break stay; the colours are those of wet, weathered wood
const dull = new Map(), faded = m => { if (!dull.has(m)) { const q = m.clone(); if (q.color) q.color.multiplyScalar(.62).lerp(new THREE.Color(0x5b564c), .3); if (q.metalness) { q.metalness *= .4; q.roughness = .8; } dull.set(m, q); } return dull.get(m); };
function halfShip(front) {
  const b = makeBoat('drakkar'), u = b.userData, v = new V3(), M = new THREE.Matrix4(); u.sail.visible = false; u.oars.forEach((o, i) => { o.visible = i % 5 === 1; }); b.updateMatrixWorld(true);
  b.traverse(o => { if (!o.isMesh || !o.visible) return; o.material = faded(o.material); const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), p = g.attributes.position, keep = []; M.copy(o.matrixWorld); for (let i = 0; i < p.count; i += 3) { let x = 0, y = 0, z = 0; for (let j = 0; j < 3; j++) { v.fromBufferAttribute(p, i + j).applyMatrix4(M); x += v.x / 3; y += v.y / 3; z += v.z / 3; } const cut = .35 + (h1(Math.round(x * 5), Math.round(y * 5)) - .5) * 1.1; if (front ? z > cut : z < cut) keep.push(i, i + 1, i + 2); } g.setIndex(keep); o.geometry = g; });
  return b;
}

export function createTale(c) { // c: { st, slot, P, scene, world, builder, sites, altars, spots, legs, start, UI, AU, NW, give, giveLoot, heroXp, burst, snd, openPanelBusy, inDungeon, lightBeacon, bosses, tip, RES }
  const { st, P, scene, world, builder, UI, AU } = c, F = st.flags.tale ||= {}, gy = world.groundY, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  if (c.slot.fresh) F.began = 1;
  const built = (x, z, r) => (c.slot.builds || []).some(b => Math.hypot(b.x - x, b.z - z) < r); // somebody lives here already: nothing is put into his house
  const free = (x, z, r) => !c.sites.some(s => Math.hypot(s.x - x, s.z - z) < r + 12) && !c.altars.some(a => Math.hypot(a.x - x, a.z - z) < r + 16) && !c.spots.some(s => !s.gift && Math.hypot(s.x - x, s.z - z) < r + 5);
  const clear = (x, z, r, cut = r * .6) => { c.scenery.clear(x, z, cut); for (const q of world.query(x, z, r, [])) if (!c.RES[q.kind].pickup) world.hideRes(q); world.clearGrass(x, z, cut); };
  const put = (g, x, z, dy = -.04) => { g.position.set(x, gy(x, z) + dy, z); scene.add(g); return g; }, solid = (x, z, hx, hz, h, rot = 0) => builder.addStatic({ x, z, owner: null, walks: [], solids: [{ cx: x, cz: z, rot, hx, hz, y0: gy(x, z) - 1, y1: gy(x, z) + h }] });

  // ---------- the shore ----------
  // the nearest water that is deep enough for a ship, seen from the middle of the first land
  const shore = (() => { let far = null; for (let r = 12; r < 420; r += 3) for (let k = 0; k < 64; k++) { const a = k / 64 * TAU, x = K(a) * r, z = S(a) * r; if (gy(x, z) > .35) continue; let ok = true; for (let q = 6; q < 26 && ok; q += 5) ok = gy(x + K(a) * q, z + S(a) * q) < -.4; if (!ok) continue; const p = d => ({ x: K(a) * (r - d), z: S(a) * (r - d) }), h = p(19), w = p(9); far ||= { a, r, p }; if (gy(h.x, h.z) > 1 && gy(w.x, w.z) > .55 && world.slopeAt(h.x, h.z) < .32 && world.slopeAt(w.x, w.z) < .5 && free(h.x, h.z, 5) && free(w.x, w.z, 4)) return { a, r, p }; } return far; })();
  const at = d => shore.p(d), side = (p, s) => ({ x: p.x - S(shore.a) * s, z: p.z + K(shore.a) * s });
  const wreckAt = side(at(2.5), 9), wakeAt = side(at(8), 1), hearthAt = side(at(19), -1.5), places = [];
  function makeWreck() {
    const g = new THREE.Group(), out = -shore.a + Math.PI / 2, fore = halfShip(true), aft = halfShip(false), o = side({ x: 0, z: 0 }, 1); // the bow lies on the sand, the stern in the water behind it
    fore.rotation.set(-.16, out + Math.PI + .9, .5, 'YXZ'); fore.position.set(0, .2, 0); aft.rotation.set(.2, out + Math.PI + 2.1, -.72, 'YXZ'); { const x = K(shore.a) * 5.4 + o.x * 5.2, z = S(shore.a) * 5.4 + o.z * 5.2; aft.position.set(x, Math.max(-1.1, gy(wreckAt.x + x, wreckAt.z + z)) - gy(wreckAt.x, wreckAt.z) + .55, z); } g.add(fore, aft);
    const q = bag(41), G = (x, z) => gy(wreckAt.x + x, wreckAt.z + z) - gy(wreckAt.x, wreckAt.z); for (let i = 0; i < 11; i++) { const a = i * 2.4, r = 3.5 + h1(i) * 4.5, x = K(a) * r, z = S(a) * r; if (G(x, z) + gy(wreckAt.x, wreckAt.z) < -.15) continue; q.wood(1.1 + h1(i, 2) * 1.6, .07, .24, x, G(x, z) + .07, z, h1(i, 3) * .2 - .1, a * 3, h1(i, 4) * .16 - .08, i % 3 ? OAK : DARK); }
    { const e = side({ x: 0, z: 0 }, -4.6), x = e.x - K(shore.a) * 3.2, z = e.z - S(shore.a) * 3.2; q.put('soft', new THREE.CylinderGeometry(.36, .36, .9, 14), OAK, x, G(x, z) + .34, z, 1.4, .6); for (const s of [-.28, .28]) q.put('metal', new THREE.CylinderGeometry(.385, .385, .07, 14), IRON, x + S(.6) * s, G(x, z) + .34, z + K(.6) * s, 1.4, .6); q.put('soft', new THREE.BoxGeometry(.7, .5, .5), DARK, x + 1.1, G(x + 1.1, z + .5) + .2, z + .5, .2, .8, .1); }
    q.done(g); put(g, wreckAt.x, wreckAt.z, 0); solid(wreckAt.x, wreckAt.z, 1.7, 1.7, 2.4, .6); return g;
  }
  let hearthFire = null;
  function makeHearth() {
    const g = new THREE.Group(), q = bag(17); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; q.rock(.36, .32, .3, K(a) * .78, .08, S(a) * .78, { ry: a, moss: .45, cell: .14 }); } q.put('soft', new THREE.CylinderGeometry(.62, .7, .1, 14), 0x2b2724, 0, .03, 0); for (let i = 0; i < 5; i++) q.wood(.95, .13, .13, K(i * 1.3) * .1, .16 + i * .03, S(i * 1.3) * .1, 0, i * 1.26, .12, BURNT);
    for (const [a, r, l] of [[.6, 2, 1.7], [2.7, 2.1, 1.5]]) q.put('soft', new THREE.CylinderGeometry(.2, .23, l, 9), 0x5a4430, K(a) * r, .16, S(a) * r, Math.PI / 2, -a); for (let i = 0; i < 4; i++) q.put('soft', tuft(i + 60, 12), null, K(i * 1.7 + .4) * 1.5, 0, S(i * 1.7 + .4) * 1.5); // nobody has sat here for a long time
    q.put('soft', new THREE.SphereGeometry(.09, 9, 7).scale(1, .8, 1), 0x6a4c33, K(4.4) * 1.5, .07, S(4.4) * 1.5); q.done(g); hearthFire = flames(1.05, 1); hearthFire.position.y = .12; g.add(hearthFire); hearthFire.visible = !!F.hearth; clear(hearthAt.x, hearthAt.z, 5, 3.6); return put(g, hearthAt.x, hearthAt.z);
  }

  // ---------- the trail: five lines of lanterns, each to the next camp of Solveig's party ----------
  // The first is lit by the hearth on the shore, every next one by the fall of the boss before it. Nobody has to follow them.
  const key = (n, i) => i ? n + i : n, nodes = new Map(); for (const l of c.legs) for (const q of [l.a, l.b]) nodes.set(q.start ? 'start' : q.id, q);
  const inland = (kind, t) => c.sites.filter(q => q.kind === kind && q.tier === t && Math.hypot(q.x, q.z) < 690 && !world.islandAt?.(q.x, q.z)), barrows = t => inland('dungeon', t), goals = [barrows(1).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0]];
  for (let i = 1; i < 5; i++) { // a barrow of the next land, else its ruins, else any dry place there
    const from = goals.findLast(q => q) || { x: 0, z: 0 }, close = l => l.sort((a, b) => dist(a, from) - dist(b, from))[0]; let q = close(barrows(i + 1)) || close(inland('ruin', i + 1));
    for (let k = 0; k < 6000 && !q; k++) { const a = k * 2.39996, d = 20 + k * .16, x = from.x + K(a) * d, z = from.z + S(a) * d; if (Math.abs(x) < 640 && Math.abs(z) < 640 && world.biomeAt(x, z) === i && gy(x, z) > 2 && world.slopeAt(x, z) < .35) q = { id: null, x, z }; } goals.push(q);
  }
  const straight = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), l = []; for (let t = 5; t < d; t += .8) { const o = S(t / d * 9 + a[0]) * Math.min(12, d * .06) * S(t / d * Math.PI); l.push([a[0] + (b[0] - a[0]) * t / d - (b[1] - a[1]) / d * o, a[1] + (b[1] - a[1]) * t / d + (b[0] - a[0]) / d * o]); } return l; };
  function route(from, to) { // the ways between two places, or null if no path joins them
    const a = nodes.get(from), b = nodes.get(to); if (!a || !b) return null; const back = new Map([[a, null]]), line = [a]; while (line.length && !back.has(b)) { const q = line.shift(); for (const l of c.legs) { const o = l.a === q ? l.b : l.b === q ? l.a : null; if (o && !back.has(o)) { back.set(o, { from: q, pts: l.a === q ? l.pts : l.pts.slice().reverse() }); line.push(o); } } }
    if (!back.has(b)) return null; const legs = []; for (let q = b; back.get(q); q = back.get(q).from) legs.unshift(back.get(q).pts); return legs.flat();
  }
  const lines = goals.map((goal, i) => {
    if (!goal) return { i, lamps: [], road: [], camp: null }; let road; const door = [goal.x, goal.z + 6];
    if (!i) { const pts = route('start', goal.id) || [], first = pts[0] || door; road = [...straight([hearthAt.x, hearthAt.z], first), ...pts]; } else { const from = goals.slice(0, i).findLast(q => q) || c.start; road = route(from.id, goal.id) || straight([from.x, from.z + 6], door); }
    let best = null; const fit = (X, Z, at) => { const h = gy(X, Z), sl = world.slopeAt(X, Z); if (h < 1.2 || sl > .45 || world.biomeAt(X, Z) !== i || !free(X, Z, 6)) return; let rough = 0; for (let k = 0; k < 8; k++) { const y = gy(X + K(k * .785) * 4, Z + S(k * .785) * 4); rough += Math.abs(y - h); if (y < .6) rough += 9; } if (!best || rough < best.sl) best = { x: X, z: Z, sl: rough, i: at }; };
    for (let k = Math.max(0, road.length - 62); k < road.length - 26; k += 2) for (const s of [-8, 8, -11, 11]) { const [x, z] = road[k], [u, v] = road[k + 1], n = Math.hypot(u - x, v - z) || 1; fit(x - (v - z) / n * s, z + (u - x) / n * s, k); }
    if (!best || best.sl > 14) for (let r = 24; r < 70; r += 4) { for (let k = 0; k < 20; k++) { const x = goal.x + K(k * .314) * r, z = goal.z + S(k * .314) * r; let at = 0, d = 1e9; road.forEach((p, n) => { const e = Math.hypot(p[0] - x, p[1] - z); if (e < d) { d = e; at = n; } }); fit(x, z, at); } if (best && best.sl < 8) break; }
    return { i, goal, road, camp: best, lamps: [], signs: () => CAMPS[i].signs.concat(CAMPS[i].warm ? [[-.5, -2.7]] : []), sat: () => CAMPS[i].sat };
  });
  const lampForms = {}; // a few shapes, shared by all lanterns
  function makeLamp(L, x, z, n) {
    const warm = CAMPS[L.i].warm, v = n % 4, l = h1(v) * .14 - .07, form = lampForms[v + (warm ? 'w' : '')] ||= (() => { const q = bag(70 + v); q.bar('soft', [[0, -.3, 0], [l * .5, .9, .02], [l, 1.75, 0], [l + .16, 1.98, 0], [l + .36, 1.94, 0]], [.05, .045, .04, .032, .024], 0x5e4733, { n: 12, seg: 6 }); for (let k = 0; k < 2; k++) { const r = new THREE.PlaneGeometry(.09, .5 + k * .16, 1, 5), p = r.attributes.position; for (let j = 0; j < p.count; j++) p.setZ(j, S((.3 - p.getY(j)) * 7 + v + k * 2) * .05); r.computeVertexNormals(); q.put('cloth', r, warm ? 0x8f2f24 : WOOL, l - .02 + k * .07, 1.3 - k * .06, .04, 0, k * .7); } return q.done(new THREE.Group()); })(); // a strip of a cloak: hers is blue
    const g = form.clone(), lamp = lantern(), halo = lamp.children[2], light = lamp.children[1]; lamp.scale.setScalar(.46); lamp.position.set(l + .36, 1.96, 0); light.material = warm ? AMBER : BLUE; halo.material = warm ? HALO.warm ||= tinted(halo.material, 0xffb060) : HALO.cold ||= tinted(halo.material, 0x6fb8ff); halo.scale.setScalar(3.4); g.add(lamp); g.rotation.y = h1(n, 4) * TAU; put(g, x, z); g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    const s = { x, z, y: g.position.y + 1.5, g, warm, lit: false, set(on) { s.lit = on; light.visible = halo.visible = on; } }; s.set(false); L.lamps.push(s); return s;
  }
  const HALO = {}, tinted = (m, hex) => { const q = m.clone(); q.color.setHex(hex); return q; };
  function makeCamp(L) {
    const { x: X, z: Z } = L.camp, D = CAMPS[L.i], g = new THREE.Group(), q = bag(23 + L.i * 11), G = (x, z) => gy(X + x, Z + z) - gy(X, Z), F0 = c.fort?.() || L.goal, look = L.look = { way: Math.atan2(F0.z - Z, F0.x - X) }; clear(X, Z, 8.5, 4.2);
    D.build(kit(q, G, (x, z, hx, hz, h) => solid(X + x, Z + z, hx, hz, h)), g, look); q.done(g); L.fire = flames(.95, .9); L.fire.position.y = .12; L.fire.visible = !!F[key('fire', L.i)]; g.add(L.fire); if (look.name) look.name.visible = !!F.named; return put(g, X, Z);
  }

  // ---------- the lighthouse ----------
  // a high dry place that is seen from the wreck, best of all over the water
  const towerAt = (() => { let best = null; for (let i = 0; i < 1400; i++) { const a = i * 2.39996, r = 38 + (i % 200) * .72, x = wakeAt.x + K(a) * r, z = wakeAt.z + S(a) * r, h = gy(x, z); if (h < 3.5 || h > 60 || Math.hypot(x, z) > 330 || world.slopeAt(x, z) > .42 || !free(x, z, 9)) continue; let sea = 0; for (let k = 0; k < 8; k++) if (gy(x + K(k * .785) * 34, z + S(k * .785) * 34) < 0) sea++; let hid = 0, wet = 0; const eye = gy(wakeAt.x, wakeAt.z) + 2; for (let t = .1; t < 1; t += .1) { const y = gy(wakeAt.x + (x - wakeAt.x) * t, wakeAt.z + (z - wakeAt.z) * t); if (y > eye + (h + 11 - eye) * t) hid = 1; if (y < 0) wet++; } const v = Math.min(h, 34) * .9 + sea * 3 + wet * 1.5 - Math.abs(r - 85) * .1 - world.slopeAt(x, z) * 14 - hid * 30 - (world.biomeAt(x, z) > 1 ? 40 : 0); if (!best || v > best.v) best = { x, z, v }; } return best; })();
  let tower = null; const TOP = 13.4;
  function makeTower() {
    const { x: X, z: Z } = towerAt, g = new THREE.Group(), q = bag(7); clear(X, Z, 13, 3.6); let low = 0; for (let k = 0; k < 12; k++) low = Math.min(low, gy(X + K(k * .524) * 2.8, Z + S(k * .524) * 2.8) - gy(X, Z));
    for (let j = -Math.ceil(-low / .82); j < 16; j++) { const y = j * .82, r = 2.55 - Math.max(0, y) * .062, n = r > 2.1 ? 12 : 10; for (let k = 0; k < n; k++) { const a = (k + (j % 2 ? .5 : 0)) / n * TAU; if (j >= 0 && j < 3 && Math.abs(Math.atan2(S(a - 1.57), K(a - 1.57))) < .3) continue; if (j > 13 && h1(k, j) < .45) continue; q.rock(TAU * r / n * 1.03, .84, .62, K(a) * r, y + .4, S(a) * r, { ry: Math.PI / 2 - a, cell: .42, rough: .8, moss: j < 4 ? .5 : .22, c: j % 3 ? 0x85827b : 0x6c6a66 }); } }
    q.put('soft', new THREE.PlaneGeometry(1.15, 2.4), 0x0b0a0a, 0, 1.2, 2.18); q.rock(1.9, .42, .75, 0, 2.62, 2.42, { moss: .4, c: 0x6c6a66 }); for (const s of [-1, 1]) q.rock(.42, 2.5, .6, s * .8, 1.2, 2.45, { moss: .4, c: 0x6c6a66 });
    q.rock(4.4, .4, 4.4, 0, TOP - .5, 0, { moss: .2, c: 0x5d5b58, cell: .7 }); q.put('metal', new THREE.CylinderGeometry(1.05, .6, .7, 14), 0x4a4743, 0, TOP + .2, 0); q.put('metal', new THREE.TorusGeometry(1.05, .08, 6, 22), 0x9a6f35, 0, TOP + .55, 0, Math.PI / 2);
    const bowls = c.bosses.map((b, i) => { const a = Math.PI / 2 + (i - 2) * .62, r = 1.98, x = K(a) * r, z = S(a) * r; q.put('metal', new THREE.CylinderGeometry(.34, .16, .3, 10), 0x4a4743, x, TOP - .02, z); q.put('metal', new THREE.TorusGeometry(.34, .035, 5, 14), 0x9a6f35, x, TOP + .13, z, Math.PI / 2); const f = flames(1.15, .95); f.position.set(x, TOP + .1, z); f.visible = false; g.add(f); return { id: b.id, f }; });
    q.done(g); const main = flames(3.4, 2.6); main.position.y = TOP + .5; main.visible = false; const ray = new THREE.Mesh(new THREE.CylinderGeometry(3.2, .8, 150, 14, 1, true).translate(0, 75, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .5, .17).multiplyScalar(1.1), transparent: true, opacity: 0, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); ray.position.y = TOP + .8; ray.visible = false; g.add(main, ray);
    put(g, X, Z, 0); solid(X, Z, 2.3, 2.3, TOP); g.rotation.y = 0; tower = { g, bowls, main, ray, x: X, z: Z, y: g.position.y + TOP + 1, n: -1 }; kindleTower();
  }
  function kindleTower(show) { // how many sparks are home
    if (!tower) return; const n = tower.bowls.filter(b => st.bosses.has(b.id)).length, full = !!st.flags.beacon; if (n === tower.n && tower.main.visible === full) return; if (show && n > tower.n && tower.n >= 0) tower.pulse = 9; tower.n = n; for (const b of tower.bowls) b.f.visible = st.bosses.has(b.id); tower.main.visible = full; tower.ray.visible = n > 0 || full; tower.base = full ? .3 : .045 * n;
  }

  // ---------- everything is put in its place ----------
  if (!built(wreckAt.x, wreckAt.z, 9)) { places.push({ g: makeWreck(), ...wreckAt, far: 260 }); }
  const hearth = !built(hearthAt.x, hearthAt.z, 6); if (hearth) places.push({ g: makeHearth(), ...hearthAt, far: 200 });
  for (const L of lines) { L.on = !!L.camp && !built(L.camp.x, L.camp.z, 11); if (L.on) places.push({ g: makeCamp(L), x: L.camp.x, z: L.camp.z, far: 230 }); }
  if (towerAt && !built(towerAt.x, towerAt.z, 9)) makeTower();
  // the first line stands close together, the others follow long ways: a lantern every 25 metres
  for (const L of lines) { if (!L.i && !hearth) continue; const stop = CAMPS[L.i].stop && L.camp ? L.camp.i - 6 : L.road.length - 8; for (let i = L.i ? 16 : 9, n = 0; i < stop; i += L.i ? 31 : 21, n++) { const [x, z] = L.road[i], [u, v] = L.road[i + 1], l = Math.hypot(u - x, v - z) || 1, s = n % 2 ? 1.5 : -1.5; for (const e of [s, -s, s * 1.7]) { const X = x - (v - z) / l * e, Z = z + (u - x) / l * e; if (gy(X, Z) < .7 || world.slopeAt(X, Z) > .9 || built(X, Z, 5)) continue; makeLamp(L, X, Z, n + L.i * 7).road = i; break; } } }
  const { lamps, road, camp: campAt } = lines[0], open = L => L.i ? st.bosses.has(c.bosses[L.i - 1].id) : !!F.hearth, last = L => Math.min(L.lamps.length - 1, F[key('lamp', L.i)] ?? -1), found = L => !!F[key('camp', L.i)];
  for (const L of lines) for (let i = 0; i <= last(L); i++) L.lamps[i].set(true);
  const now = () => { let q = null; for (const L of lines) if (open(L) && L.lamps.length && L.on && !found(L)) q = L; return q; }; // the line that leads on

  let tick = 0;
  function update(dt) {
    const D = c.inDungeon(), t = performance.now() / 1000; if (hearthFire?.visible) hearthFire.scale.y = .92 + S(t * 9) * .1; for (const L of lines) if (L.fire?.visible) L.fire.scale.y = .92 + S(t * 9 + L.i) * .1;
    if (tower) { for (const b of tower.bowls) if (b.f.visible) b.f.scale.y = .9 + S(t * 8 + tower.x) * .12; if (tower.main.visible) tower.main.scale.y = .94 + S(t * 6) * .07; if (tower.ray.visible) { tower.pulse = Math.max(0, (tower.pulse || 0) - dt); tower.ray.material.opacity = tower.base + Math.min(1, tower.pulse / 2) * .3; } }
    if ((tick -= dt) > 0) return; tick = .3; for (const p of places) p.g.visible = !D && dist(p, P.pos) < p.far; for (const L of lines) for (const l of L.lamps) l.g.visible = !D && dist(l, P.pos) < 130; if (tower) { tower.g.visible = !D && dist(tower, P.pos) < (tower.n || st.flags.beacon ? 1100 : 420); kindleTower(true); } if (D || st.dead) return;
    for (const L of lines) {
      if (open(L)) { const n = last(L) + 1, q = L.lamps[n], w = L.lamps[n - 1]; if (q && (found(L) || !L.on || q.road < L.camp.i + 4) && (!w || dist(w, P.pos) < (L.i ? 30 : 24))) { F[key('lamp', L.i)] = n; q.set(true); if (dist(q, P.pos) < 90) { c.burst(new V3(q.x, q.y, q.z), q.warm ? 0xffc080 : 0x9fd8ff, 10, 2.5, .8, true); c.snd('fireup', q, { range: 45, pitch: 1.6, vol: .5 }); } } }
      if (L.on && !found(L) && dist(L.camp, P.pos) < 14) { F[key('camp', L.i)] = 1; UI.toast(L.i === 4 ? '★ Останній табір' : '★ Табір Сольвейг', 'gold'); c.heroXp(25 + 20 * L.i); AU.sfx('power', { vol: .4 }); }
    }
    if (tower && !F.tower && dist(tower, P.pos) < 90) F.tower = 1;
  }
  const near = (p, x, z, r) => Math.hypot(p.x + x - P.pos.x, p.z + z - P.pos.z) < r;
  function interact(res) {
    if (c.inDungeon()) return; const d = p => dist(p, P.pos);
    if (places.length && !F.wreck && !built(wreckAt.x, wreckAt.z, 9) && d(wreckAt) < 4.6) res.push({ d: 1.6, text: 'обшукати уламки', act: () => { F.wreck = 1; c.giveLoot({ wood: 6, leather: 2, cooked: 1 }); AU.sfx('pickup'); } });
    if (hearth && !F.hearth && d(hearthAt) < 2.6) res.push({ d: .5, text: 'розпалити холодне вогнище 🔥', act: light });
    for (const L of lines) {
      if (!L.on || d(L.camp) > 9) continue; const C = CAMPS[L.i], A = L.camp, bagKey = key('bag', L.i), fireKey = key('fire', L.i);
      for (const [x, z, r, text, say] of C.signs) if (near(A, x, z, r)) res.push({ d: 1 + Math.hypot(A.x + x - P.pos.x, A.z + z - P.pos.z) * .2, text, act: () => UI.guide(say) });
      if (!F[bagKey] && near(A, ...C.sat, 2)) res.push({ d: .6, text: 'взяти торбу ' + C.who, act: () => { F[bagKey] = 1; c.giveLoot({ ...C.bag }); AU.sfx('pickup'); } });
      if (!F[fireKey] && near(A, 0, 0, 1.9)) res.push({ d: 1.1, text: 'розпалити вогнище 🔥', act: () => { F[fireKey] = 1; L.fire.visible = true; AU.sfx('fireup'); c.burst(new V3(A.x, gy(A.x, A.z) + .6, A.z), 0xffb060, 20, 4, .9, true); } });
      if (L.look.name && near(A, -.5, -3.7, 2.6)) { const free = st.flags.fortDay != null; res.push({ d: .9, text: F.named || !free ? 'оглянути камінь з іменами' : 'вирізати ім’я Ейнара', act: () => { if (F.named) return UI.guide('Шість імен. Загін знову разом.'); if (!free) return UI.guide('П’ять імен. Під ними лишили місце ще для одного.'); F.named = 1; L.look.name.visible = true; AU.sfx('clink', { pitch: .8, vol: 1 }); c.giveLoot({ dust: 6, coin: 100 }); c.heroXp(150); UI.guide('Воєвода Попелу мав людське ім’я. Тепер воно серед своїх.'); } }); }
    }
    if (tower && d(tower) < 5.4) { const all = tower.n >= tower.bowls.length; res.push({ d: 2, text: st.flags.beacon ? 'маяк Ейра горить' : all ? 'запалити маяк Ейра 🔥' : 'оглянути маяк', act: () => { if (st.flags.beacon) return; if (all) { c.lightBeacon(); kindleTower(); tower.pulse = 12; c.burst(new V3(tower.x, tower.y, tower.z), 0xffb060, 60, 12, 1.4, true); } else UI.guide(tower.n ? `П’ять чаш. Горить ${tower.n}.` : 'П’ять холодних чаш. Кожній бракує своєї іскри.'); } }); }
  }
  function light() { F.hearth = 1; if (hearthFire) hearthFire.visible = true; AU.sfx('fireup'); c.burst(new V3(hearthAt.x, gy(hearthAt.x, hearthAt.z) + .6, hearthAt.z), 0xffb060, 24, 4, .9, true); c.heroXp(15); c.tip('start'); }
  return {
    update, interact, F, wreckAt, wakeAt, hearthAt, campAt, towerAt, lamps, road, lines, get tower() { return tower; },
    facing: Math.atan2(wreckAt.x - wakeAt.x, wreckAt.z - wakeAt.z), // the first thing he sees is his ship
    warmAt: p => !!F.hearth && hearth && dist(hearthAt, p) < 6 || lines.some(L => L.on && F[key('fire', L.i)] && dist(L.camp, p) < 6),
    goal: () => F.began && !F.hearth && hearth ? ['Берег', 'Угорі над човном хтось колись палив вогонь.'] : null,
    full: () => !!tower && tower.n >= tower.bowls.length && !st.flags.beacon,
    marks(m) { if (F.began && !F.hearth && hearth) m.push({ x: hearthAt.x, z: hearthAt.z, icon: '🔥', label: 'Холодне вогнище', compass: true, target: true }); for (const L of lines) if (L.on && found(L)) m.push({ x: L.camp.x, z: L.camp.z, icon: '🔥', label: L.i === 4 ? 'Останній табір' : 'Табір Сольвейг', small: true, dim: true }); { const L = now(), q = L && L.lamps[Math.max(0, last(L))]; if (q) m.push({ x: q.x, z: q.z, icon: '🏮', label: 'Ліхтар', compass: true, small: true, color: '#9fd8ff' }); } if (tower && F.tower) m.push({ x: tower.x, z: tower.z, icon: '🏮', label: 'Маяк Ейра', small: !tower.n, target: tower.n >= tower.bowls.length && !st.flags.beacon, compass: tower.n >= tower.bowls.length && !st.flags.beacon }); },
    lights() { const l = []; if (F.hearth && hearth) l.push({ x: hearthAt.x, y: gy(hearthAt.x, hearthAt.z) + 1.1, z: hearthAt.z, c: 0xff9a48, i: 18, r: 14, flick: true }); for (const L of lines) { for (const q of L.lamps) if (q.lit && dist(q, P.pos) < 34) l.push({ x: q.x, y: q.y + .1, z: q.z, c: q.warm ? 0xffb060 : 0x6fb8ff, i: 7, r: 9, flick: true }); if (L.on && F[key('fire', L.i)] && dist(L.camp, P.pos) < 40) l.push({ x: L.camp.x, y: gy(L.camp.x, L.camp.z) + 1.1, z: L.camp.z, c: 0xff9a48, i: 18, r: 14, flick: true }); } if (tower && (tower.n || st.flags.beacon) && dist(tower, P.pos) < 60) l.push({ x: tower.x, y: tower.y + .6, z: tower.z, c: 0xffa040, i: st.flags.beacon ? 70 : 14 + 9 * tower.n, r: 44, flick: true }); return l; },
  };
}
