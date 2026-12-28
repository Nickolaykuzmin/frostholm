// The beginning told by the land itself: a broken ship on the shore, a cold hearth, a line of blue lanterns left by Solveig, her camp in the hills
// and the dark lighthouse, where a fire comes back for every boss that falls. All places follow from the seed; what one has done is one's own.
import * as THREE from 'three';
import { makeBoat } from './ships.js';
import { bag, horn } from './relics.js';
import { lantern, tuft } from './painted.js';
import { tube } from './actors.js';

const TAU = Math.PI * 2, V3 = THREE.Vector3, S = Math.sin, K = Math.cos, h1 = (a, b = 0) => { const v = S(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const glow = (c, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });
const FIRE = glow(0xff8a2c, 1.4), HOT = glow(0xffc050, 1.6), BLUE = glow(0x7fc8ff, 2.2), BONE = 0xcfc09a, OAK = 0x7d5c3e, DARK = 0x4c3828, BURNT = 0x1c1715, IRON = 0x777d86, WOOL = 0x3f6ea0;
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

  // ---------- the lanterns: from the hearth along the ways to the first barrow ----------
  const goalSite = c.sites.filter(s => s.kind === 'dungeon' && s.tier === 1).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];
  const road = (() => { // the paths of the first land, one after another
    const back = new Map([[c.start, null]]), line = [c.start]; let end = null; while (line.length && !end) { const q = line.shift(); for (const l of c.legs) { const o = l.a === q ? l.b : l.b === q ? l.a : null; if (!o || back.has(o)) continue; back.set(o, { from: q, pts: l.a === q ? l.pts : l.pts.slice().reverse() }); if (goalSite && o.id === goalSite.id) end = o; line.push(o); } }
    const legs = []; for (let q = end; q && back.get(q); q = back.get(q).from) legs.unshift(back.get(q).pts); const pts = legs.flat(), first = pts[0] || [goalSite?.x ?? 0, goalSite?.z ?? 0], d = Math.hypot(first[0] - hearthAt.x, first[1] - hearthAt.z), lead = []; for (let t = 5; t < d; t += .8) lead.push([hearthAt.x + (first[0] - hearthAt.x) * t / d, hearthAt.z + (first[1] - hearthAt.z) * t / d]); return [...lead, ...pts]; })();
  const campAt = (() => { let best = null; for (let i = Math.max(0, road.length - 62); i < road.length - 26; i += 2) for (const s of [-8, 8, -11, 11]) { const [x, z] = road[i], [u, v] = road[i + 1], n = Math.hypot(u - x, v - z) || 1, X = x - (v - z) / n * s, Z = z + (u - x) / n * s, h = gy(X, Z), sl = world.slopeAt(X, Z); if (h < 1.2 || sl > .4 || !free(X, Z, 6)) continue; if (!best || sl < best.sl) best = { x: X, z: Z, sl, i }; } return best; })();
  const lamps = [];
  function makeLamp(x, z, i) {
    const g = new THREE.Group(), q = bag(70 + i), l = h1(i) * .14 - .07; q.bar('soft', [[0, -.3, 0], [l * .5, .9, .02], [l, 1.75, 0], [l + .16, 1.98, 0], [l + .36, 1.94, 0]], [.05, .045, .04, .032, .024], 0x5e4733, { n: 12, seg: 6 }); for (let k = 0; k < 2; k++) { const r = new THREE.PlaneGeometry(.09, .5 + k * .16, 1, 5), p = r.attributes.position; for (let j = 0; j < p.count; j++) p.setZ(j, S((.3 - p.getY(j)) * 7 + i + k * 2) * .05); r.computeVertexNormals(); q.put('cloth', r, WOOL, l - .02 + k * .07, 1.3 - k * .06, .04, 0, k * .7); } q.done(g); // a strip of her blue cloak
    const L = lantern(); L.scale.setScalar(.46); L.position.set(l + .36, 1.96, 0); const [, light, halo] = L.children; light.material = BLUE; halo.material = halo.material.clone(); halo.material.color.setHex(0x6fb8ff); halo.scale.setScalar(3.4); g.add(L); g.rotation.y = h1(i, 4) * TAU; put(g, x, z); g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    const s = { x, z, y: g.position.y + 1.5, g, i, lit: false, set(on) { s.lit = on; light.visible = halo.visible = on; } }; s.set(false); lamps.push(s);
  }

  // ---------- Solveig's camp ----------
  const campHearth = campAt && { x: campAt.x, z: campAt.z };
  function makeCamp() {
    const { x: X, z: Z } = campAt; clear(X, Z, 8.5, 4.2); const g = new THREE.Group(), q = bag(23), G = (x, z) => gy(X + x, Z + z) - gy(X, Z);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; q.rock(.34, .3, .28, K(a) * .7, G(K(a) * .7, S(a) * .7) + .07, S(a) * .7, { ry: a, moss: .4, cell: .14 }); } q.put('soft', new THREE.CylinderGeometry(.55, .62, .1, 14), 0x2b2724, 0, .03, 0); for (let i = 0; i < 4; i++) q.wood(.8, .12, .12, 0, .14 + i * .03, 0, 0, i * 1.3, .1, BURNT);
    // one tent stands, torn; the other was trampled
    const tent = (x, z, r, up) => { const y = G(x, z), w = (a, b, h) => [x + a * K(r) + b * S(r), y + h, z - a * S(r) + b * K(r)]; for (const e of [-1.1, 1.1]) for (const s of [-1, 1]) q.bar('soft', up || s > 0 ? [w(e, s * .95, 0), w(e * .98, s * .4, 1.05 * (up || .35)), w(e * .96, -s * .12, 1.85 * (up || .3))] : [w(e, s * .9, .05), w(e * .6, s * 1.2, .09), w(e * .1, s * 1.5, .12)], [.05, .045, .035], 0x5e4733, { n: 6, seg: 6 }); if (up) q.bar('soft', [w(-1.25, 0, 1.68), w(0, 0, 1.62), w(1.25, 0, 1.68)], .045, 0x5e4733, { n: 6, seg: 6 });
      for (const s of [-1, 1]) { const c0 = new THREE.PlaneGeometry(2.3, 1.95, 12, 9), p = c0.attributes.position, ix = [...c0.index.array], keep = []; for (let i = 0; i < p.count; i++) { const a = p.getX(i), v = .5 - p.getY(i) / 1.95, sag = S(a * 3 + i) * .03 - .1 * S(v * Math.PI) * (1 - Math.abs(a) / 1.3), t = up ? w(a, s * (.04 + v * .98), 1.66 * (1 - v) + sag) : w(a * 1.05, s * v * 1.7, .16 + .2 * h1(Math.round(a * 4), Math.round(v * 5) + s) * (1 - v * .6)); p.setXYZ(i, ...t); } for (let i = 0; i < ix.length; i += 3) { const j = ix[i], a = j % 13, v = Math.floor(j / 13); if (h1(a + s * 7, v) < .1 || s > 0 && Math.abs(a - 6 - v * .3) < 1.1 && v > 1) continue; keep.push(ix[i], ix[i + 1], ix[i + 2]); } c0.setIndex(keep); c0.computeVertexNormals(); q.put('cloth', c0, s > 0 ? 0x8d8468 : 0x7c7459); } };
    tent(-3.3, -1.2, .5, 1); tent(2.6, -3, -.7, 0); { const [x, z] = [-3.3, -1.2]; q.put('soft', new THREE.BoxGeometry(1.7, .12, .75), 0x6d5a41, x, G(x, z) + .08, z, 0, .5); q.put('cloth', new THREE.PlaneGeometry(1.2, .8, 3, 3).rotateX(-Math.PI / 2), WOOL, x + .2, G(x, z) + .16, z - .1, 0, .5); }
    // an oak split by lightning, black to the root
    { const x = 3.6, z = 2.4, y = G(x, z); q.bar('soft', [[x, y - .4, z], [x + .05, y + .8, z], [x - .35, y + 1.9, z + .1], [x - .95, y + 3.1, z + .2]], [.42, .34, .24, .03], 0x2f2723, { n: 12, seg: 8 }); q.bar('soft', [[x + .1, y + .5, z], [x + .4, y + 1.5, z - .1], [x + 1, y + 2.4, z - .3]], [.3, .22, .02], 0x43352c, { n: 9, seg: 8 }); for (let i = 0; i < 7; i++) { const a = i * .9 + .3, r = 1 + h1(i) * 2.2; q.bar('soft', [[x, y + .02, z], [x + K(a) * r * .5 + h1(i, 2) * .3, G(x + K(a) * r * .5, z + S(a) * r * .5) + .03, z + S(a) * r * .5], [x + K(a) * r, G(x + K(a) * r, z + S(a) * r) + .02, z + S(a) * r]], [.07, .045, .008], 0x2f2723, { n: 6, seg: 4 }); } solid(X + x, Z + z, .4, .4, 3); }
    // the boar's broken tusk in a log, and what it was fought with: a snapped club and a split shield
    { const y = G(1.6, 1.9); q.put('soft', new THREE.CylinderGeometry(.27, .3, 1.9, 10), 0x5a4430, 1.6, y + .2, 1.9, Math.PI / 2, .9); q.bar('soft', [[1.5, y + .3, 1.85], [1.35, y + .95, 1.6], [1.0, y + 1.45, 1.5], [.55, y + 1.6, 1.55]], [.17, .15, .1, .01], BONE, { n: 12, seg: 9 }); }
    { const y = G(-.9, 2.3); q.bar('soft', [[-1.4, y + .06, 2.2], [-1, y + .08, 2.3], [-.72, y + .1, 2.36]], [.035, .05, .06], 0x7a5a38, { n: 5, seg: 6 }); q.bar('soft', [[-.45, y + .1, 2.7], [-.2, y + .12, 2.95], [.05, y + .12, 3.2]], [.05, .1, .12], 0x7a5a38, { n: 6, seg: 7 }); for (const s of [0, 1]) q.put('soft', new THREE.CylinderGeometry(.5, .5, .05, 16, 1, false, s * Math.PI + .2, Math.PI - .25), s ? 0x31588a : 0xcfc4a8, -2 + s * .28, G(-2, 3) + .06 + s * .05, 3 + s * .3, .08, s * .4); }
    // Tord's grave: a mound of stones, his sword-less helmet on a stake
    { const x = -.4, z = -4.2, y = G(x, z); for (let i = 0; i < 17; i++) { const a = i * 2.4, r = Math.sqrt(i / 17) * .95; q.rock(.42, .34, .36, x + K(a) * r * .75, y + .28 - r * .22, z + S(a) * r * 1.15, { ry: a, moss: .45, cell: .16 }); } q.bar('soft', [[x, y, z - 1.2], [x + .02, y + 1.05, z - 1.2]], .045, 0x5e4733, { n: 3, seg: 6 }); q.put('metal', new THREE.SphereGeometry(.17, 14, 8, 0, 7, 0, Math.PI / 2).scale(1, 1.15, 1.15), IRON, x + .02, y + 1.02, z - 1.2, -.12, .3); q.put('metal', new THREE.TorusGeometry(.175, .02, 5, 18).scale(1, 1.15, 1), 0xa87c3c, x + .02, y + 1.03, z - 1.2, Math.PI / 2 - .12, 0); q.wood(.62, .3, .05, x, y + .62, z - 1.14, -.05, 0, .04, OAK); }
    q.put('soft', new THREE.SphereGeometry(.26, 12, 9).scale(1, .85, .7), 0x7a5232, -1.9, G(-1.9, -.1) + .2, -.1); q.put('soft', new THREE.TorusGeometry(.2, .025, 5, 14, Math.PI), 0x3b281b, -1.9, G(-1.9, -.1) + .36, -.1); q.done(g); return put(g, X, Z);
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
  const camp = !!campAt && !built(campAt.x, campAt.z, 11); if (camp) places.push({ g: makeCamp(), ...campAt, far: 230 });
  if (towerAt && !built(towerAt.x, towerAt.z, 9)) makeTower();
  if (hearth) for (let i = 9, n = 0; i < road.length - 8; i += 21, n++) { const [x, z] = road[i], [u, v] = road[i + 1], l = Math.hypot(u - x, v - z) || 1, s = n % 2 ? 1.5 : -1.5; for (const e of [s, -s, s * 1.7]) { const X = x - (v - z) / l * e, Z = z + (u - x) / l * e; if (gy(X, Z) < .7 || world.slopeAt(X, Z) > .8 || built(X, Z, 5)) continue; makeLamp(X, Z, n); lamps.at(-1).road = i; break; } }
  const campRoad = camp ? campAt.i : 1e9; // beyond the camp the lanterns wait until it has been found
  const last = () => Math.min(lamps.length - 1, F.lamp ?? -1); for (let i = 0; i <= last(); i++) lamps[i].set(true);

  let tick = 0;
  function update(dt) {
    const D = c.inDungeon(), t = performance.now() / 1000; if (hearthFire?.visible) hearthFire.scale.y = .92 + S(t * 9) * .1;
    if (tower) { for (const b of tower.bowls) if (b.f.visible) b.f.scale.y = .9 + S(t * 8 + tower.x) * .12; if (tower.main.visible) tower.main.scale.y = .94 + S(t * 6) * .07; if (tower.ray.visible) { tower.pulse = Math.max(0, (tower.pulse || 0) - dt); tower.ray.material.opacity = tower.base + Math.min(1, tower.pulse / 2) * .3; } }
    if ((tick -= dt) > 0) return; tick = .3; for (const p of places) p.g.visible = !D && dist(p, P.pos) < p.far; for (const l of lamps) l.g.visible = !D && dist(l, P.pos) < 130; if (tower) { tower.g.visible = !D && dist(tower, P.pos) < (tower.n || st.flags.beacon ? 1100 : 420); kindleTower(true); } if (D || st.dead) return;
    if (F.hearth) { const n = last() + 1, q = lamps[n], w = lamps[n - 1]; if (q && (F.camp || q.road < campRoad + 4) && (!w || dist(w, P.pos) < 24)) { F.lamp = n; q.set(true); c.burst(new V3(q.x, q.y, q.z), 0x9fd8ff, 10, 2.5, .8, true); c.snd('fireup', q, { range: 45, pitch: 1.6, vol: .5 }); } }
    if (camp && !F.camp && dist(campAt, P.pos) < 14) { F.camp = 1; UI.toast('★ Табір Сольвейг', 'gold'); c.heroXp(25); AU.sfx('power', { vol: .4 }); }
    if (tower && !F.tower && dist(tower, P.pos) < 90) F.tower = 1;
  }
  const near = (p, x, z, r) => Math.hypot(p.x + x - P.pos.x, p.z + z - P.pos.z) < r;
  function interact(res) {
    if (c.inDungeon()) return; const d = p => dist(p, P.pos);
    if (places.length && !F.wreck && !built(wreckAt.x, wreckAt.z, 9) && d(wreckAt) < 4.6) res.push({ d: 1.6, text: 'обшукати уламки', act: () => { F.wreck = 1; c.giveLoot({ wood: 6, leather: 2, cooked: 1 }); AU.sfx('pickup'); } });
    if (hearth && !F.hearth && d(hearthAt) < 2.6) res.push({ d: .5, text: 'розпалити холодне вогнище 🔥', act: light });
    if (camp) {
      if (near(campAt, -.4, -4.2, 2.4)) res.push({ d: 1, text: 'прочитати дошку на могилі', act: () => UI.guide('«Торд. Палицею його шкуру не взяти».') });
      if (!F.bag && near(campAt, -1.9, -.1, 2)) res.push({ d: .6, text: 'взяти торбу Торда', act: () => { F.bag = 1; c.giveLoot({ leather: 6, stone: 6, potion_heal: 1 }); AU.sfx('pickup'); } });
      if (near(campAt, 1.4, 1.8, 2)) res.push({ d: 1.2, text: 'оглянути ікло', act: () => UI.guide('Зламане ікло, завбільшки з руку. Від нього ще тягне грозою.') });
    }
    if (tower && d(tower) < 5.4) { const all = tower.n >= tower.bowls.length; res.push({ d: 2, text: st.flags.beacon ? 'маяк Ейра горить' : all ? 'запалити маяк Ейра 🔥' : 'оглянути маяк', act: () => { if (st.flags.beacon) return; if (all) { c.lightBeacon(); kindleTower(); tower.pulse = 12; c.burst(new V3(tower.x, tower.y, tower.z), 0xffb060, 60, 12, 1.4, true); } else UI.guide(tower.n ? `П’ять чаш. Горить ${tower.n}.` : 'П’ять холодних чаш. Кожній бракує своєї іскри.'); } }); }
  }
  function light() { F.hearth = 1; if (hearthFire) hearthFire.visible = true; AU.sfx('fireup'); c.burst(new V3(hearthAt.x, gy(hearthAt.x, hearthAt.z) + .6, hearthAt.z), 0xffb060, 24, 4, .9, true); c.heroXp(15); c.tip('start'); }
  return {
    update, interact, F, wreckAt, wakeAt, hearthAt, campAt, towerAt, lamps, road, get tower() { return tower; },
    facing: Math.atan2(wreckAt.x - wakeAt.x, wreckAt.z - wakeAt.z), // the first thing he sees is his ship
    warmAt: p => !!F.hearth && hearth && dist(hearthAt, p) < 6,
    goal: () => F.began && !F.hearth && hearth ? ['Берег', 'Угорі над човном хтось колись палив вогонь.'] : null,
    full: () => !!tower && tower.n >= tower.bowls.length && !st.flags.beacon,
    marks(m) { if (F.began && !F.hearth && hearth) m.push({ x: hearthAt.x, z: hearthAt.z, icon: '🔥', label: 'Холодне вогнище', compass: true, target: true }); if (camp && F.camp) m.push({ x: campAt.x, z: campAt.z, icon: '🏕️', label: 'Табір Сольвейг', small: true, dim: true }); if (tower && F.tower) m.push({ x: tower.x, z: tower.z, icon: '🗼', label: 'Маяк Ейра', small: !tower.n, target: tower.n >= tower.bowls.length && !st.flags.beacon, compass: tower.n >= tower.bowls.length && !st.flags.beacon }); },
    lights() { const l = []; if (F.hearth && hearth) l.push({ x: hearthAt.x, y: gy(hearthAt.x, hearthAt.z) + 1.1, z: hearthAt.z, c: 0xff9a48, i: 18, r: 14, flick: true }); for (const q of lamps) if (q.lit && dist(q, P.pos) < 34) l.push({ x: q.x, y: q.y + .1, z: q.z, c: 0x6fb8ff, i: 7, r: 9, flick: true }); if (tower && (tower.n || st.flags.beacon) && dist(tower, P.pos) < 60) l.push({ x: tower.x, y: tower.y + .6, z: tower.z, c: 0xffa040, i: st.flags.beacon ? 70 : 14 + 9 * tower.n, r: 44, flick: true }); return l; },
  };
}
