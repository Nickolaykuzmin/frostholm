// A trial of the new look (?demo=look): the hero before a barrow at dusk, after the painted concept. The rest of the game does not load this file.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry } from './noise.js';
import { hewn, cutRock, place, n3 } from './stone.js';
import { S, mix, C, fbm, PI, stoneM, softM, paintStone, snowCap, carve, swirl, paving, lantern, fireM, limbs, heather, tuft } from './painted.js';
import { firBranch, firCards, joinLeafy } from './foliage.js';
import { treeMaterial, U } from './gfx.js';
import { detail, DET } from './detail.js';

// ---------- the place ----------
export function createLook({ game, world, scene, renderer, sky, post, water }) {
  const site = game.sites.find(s => s.id === 'd13') || game.sites.find(s => s.kind === 'dungeon'), q = mulberry(2027), root = new THREE.Group(), Y0 = site.y; root.position.set(site.x, Y0, site.z); scene.add(root);
  game.st.wx = { type: 'clear', t: 1e6, get b() { return game.P.biome; } }; // always a clear dusk
  const H = (x, z) => world.groundY(site.x + x, site.z + z) - Y0, stones = [], snows = [], woods = [], needles = [], anim = [];
  site.g.children.forEach(o => { o.visible = false; o.userData.lodOff = false; o.castShadow = false; }); site.g.userData.landmark = site.g.userData.fire = null; scene.remove(site.g);
  for (const r of world.query(site.x, site.z + 4, 30, [])) if (Math.hypot(r.x - site.x, r.z - site.z - 4) < 27) world.hideRes(r);
  for (let x = -26; x <= 26; x += 3) for (let z = -8; z <= 30; z += 3) if (Math.hypot(x, z - 10) < 25) world.clearGrass(site.x + x, site.z + z, 2.4);
  const SM1 = stoneM(), SN = softM({ roughness: .6 }); let sd = 1;
  const stone = (geo, x, y, z, { rx = 0, ry = 0, rz = 0, hex = 0x78756f, moss = .5, snow = .08, lo = .6 } = {}) => { place(geo, x, y, z, rx, ry, rz); sd++; stones.push(paintStone(geo, hex, { moss, seed: sd, y0: H(x, z) })); if (snow) { const s = snowCap(geo, snow, lo, sd); if (s) snows.push(s); } };
  const path = z => 1.15 * Math.sin((z - 5) * .24) * S(4, 9, z), wide = z => 1.5 + .75 * S(9, 17, z), DY = .78;

  // the mound: turf over rock, streaks of old snow; the doorway is left open
  const moundTop = 6.5, MZ = -9.4, MR = 12, moundY = (x, z) => { const k = (x * x + (z - MZ) ** 2) / (MR * MR); return k < 1 ? moundTop * Math.sqrt(1 - k) ** 1.15 : -1; };
  {
    let g = new THREE.SphereGeometry(1, 150, 60, 0, PI * 2, 0, PI / 2); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) * MR, z = p.getZ(i) * MR, h = p.getY(i) ** 1.15 * moundTop, w = fbm(x * .5, h * .5, z * .5) - .5; p.setXYZ(i, x * (1 + w * .1), h + w * .55 - .25 - (h < .3 ? 1 : 0), z * (1 + w * .1) + MZ); }
    const ix = [], I = g.index; for (let i = 0; i < I.count; i += 3) { const a = I.getX(i), b = I.getX(i + 1), c = I.getX(i + 2), x = (p.getX(a) + p.getX(b) + p.getX(c)) / 3, y = (p.getY(a) + p.getY(b) + p.getY(c)) / 3, z = (p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3; if (!(Math.abs(x) < 1.35 && y < 4.1 && z > -2.5)) ix.push(a, b, c); } g.setIndex(ix); g.computeVertexNormals();
    const n = g.attributes.normal, col = new Float32Array(p.count * 3), c = C(0), g1 = C(0x4a5226), g2 = C(0x8b8440), r1 = C(0x4d4c56), r2 = C(0x7f7c86), s1 = C(0x8297c4), s2 = C(0xc9d5ee);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), up = n.getY(i), w = fbm(x * .9, y * .9, z * .9), v = fbm(x * .42 + 20, y * 1.5, z * .42); c.copy(g1).lerp(g2, S(.3, .68, w)); c.lerp(r1.clone().lerp(r2, S(.3, .7, n3(x * 2, y * 2, z * 2))), S(.62, .4, up + (w - .5) * .7)); const k = S(.5, .535, v + (up - .7) * .25); c.lerp(s1.clone().lerp(s2, S(.5, .62, v)), k); if (k > .3) p.setY(i, y + .07 * k); c.multiplyScalar(.75 + .25 * S(0, 1.4, y)); col.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, softM()); m.castShadow = m.receiveShadow = true; root.add(m);
  }
  stone(hewn(4.6, 2, 3, 5, { round: .5, taper: .14, cell: .35 }), .1, moundTop + .35, MZ + 2, { ry: .1, snow: .2, lo: .42 }); stone(hewn(1.5, .8, 1.2, 9, { round: .4 }), 3.1, moundTop - .15, MZ + 2.7, { ry: .5, snow: .12 }); stone(hewn(1.1, .7, 1, 12, { round: .4 }), -3.1, moundTop - .2, MZ + 2.8, { ry: .2, snow: .12 });
  // standing stones: on the shoulders of the mound and around it
  for (const [x, z, h, w] of [[-4.4, -4.6, 2.1, 1], [4.6, -4.8, 2, .95], [8, -1.8, 2.7, 1.1], [-7.7, -.6, 2.6, 1.1], [-4.7, 3.5, 2.3, 1.05], [5.3, 4.1, 2.75, 1.25], [11.4, .4, 2.3, 1], [8.4, -8, 1.8, .8], [-8.4, -7.6, 1.9, .85], [3.35, 5.8, .85, .7], [-3.4, 5.9, .75, .65]]) { const y = Math.max(H(x, z), moundY(x, z) - .3); stone(hewn(w, h + .7, w * .72, sd * 3 + 1, { taper: .3, round: .38, cell: .28 }), x, y + h / 2 - .35, z, { ry: q() * .8 - .4, rz: (q() - .5) * .12, moss: .55, snow: .12, lo: .35 }); }
  // the doorway: two leaning slabs with a carved knot of spirals, a lintel, a passage, steps
  const slab = (g, s) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * (1 - .1 * y) - s * y * .27); } return g; };
  for (const s of [-1, 1]) {
    stone(slab(hewn(1.72, 3.5, 1.05, 31 + s, { rough: .55, cell: .32 }), s), s * 2.2, DY + 1.6, 2.35, { hex: 0x8a857a, moss: .12, snow: 0 });
    stone(hewn(2.1, 1.7, 1.35, 61 + s, { rough: .9 }), s * 2.75, -.55, 2.4, { moss: .5, snow: 0 });
    const [g, m] = carve(c => { c.lineWidth = 27; for (const [y, d, r] of [[275, 1, 138], [735, -1, 158]]) { c.beginPath(); swirl(c, 256, y, r, d * s, s > 0 ? PI * (d > 0 ? .5 : -.5) : PI * (d > 0 ? .5 : -.5)); c.stroke(); } c.beginPath(); c.moveTo(256, 275 + 138); c.bezierCurveTo(256 + 130 * s, 470, 256 - 130 * s, 540, 256, 735 - 158); c.stroke(); c.lineWidth = 13; c.strokeRect(34, 30, 444, 964); }, 1.42, 3.12);
    slab(g, s); const o = new THREE.Mesh(g, m); o.position.set(s * 2.2, DY + 1.6, 2.915); o.receiveShadow = true; root.add(o);
    stone(hewn(.55, 3.5, 3.4, 41 + s), s * 1.42, DY + 1.5, .55, { rz: s * .13, hex: 0x4d5468, moss: 0, snow: 0 });
    for (const [x, y, z, w, h, d] of [[3.6, .75, 1.75, 1.5, 1.7, 1.3], [3.35, 2.2, 1.35, 1.2, 1.35, 1.2], [4.9, .55, 1.1, 1.5, 1.5, 1.3], [4.4, 1.75, .55, 1.3, 1.1, 1.2], [6.1, .4, .2, 1.4, 1.2, 1.2]]) stone(hewn(w, h, d, sd * 5, { rough: 1.2 }), s * x, y, z, { ry: s * .35 + (q() - .5) * .2, rz: (q() - .5) * .1, moss: .6, snow: y > 1.6 ? .1 : .06, lo: .62 });
  }
  stone(hewn(4.75, .92, 1.3, 51, { rough: .6, cell: .34 }), 0, DY + 3.72, 2.35, { rz: .012, hex: 0x8a857a, moss: .2, snow: .07, lo: .7 });
  { const [g, m] = carve(c => { c.lineWidth = 15; c.beginPath(); c.arc(512, 100, 62, 0, 7); c.stroke(); c.beginPath(); c.arc(512, 100, 26, 0, 7); c.stroke(); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(512 + s * 76, 100); c.quadraticCurveTo(512 + s * 200, 40, 512 + s * 420, 100); c.quadraticCurveTo(512 + s * 200, 160, 512 + s * 76, 100); c.stroke(); } }, 4.1, .8, 1024, 200); const o = new THREE.Mesh(g, m); o.position.set(0, DY + 3.72, 3.035); o.rotation.z = .012; root.add(o); }
  stone(hewn(3.4, .5, 3.4, 53), 0, DY + 3.5, .6, { hex: 0x4d5468, moss: 0, snow: 0 }); stone(hewn(5.4, .5, 1.5, 54, { round: .3 }), .1, DY + 4.35, 1.95, { hex: 0x6d6b52, moss: 1.1, snow: .13, lo: .55 });
  const steps = [[2.7, DY - .02, 2.7], [3.3, DY - .17, 3.5], [3.75, DY - .33, 4.15], [4.15, DY - .49, 4.8], [4.6, DY - .64, 5.45]];
  for (const [w, y, z] of steps) stone(hewn(w, .34, z === 2.7 ? 5 : 1.05, sd * 2, { rough: .8, cell: .5 }), 0, y - .17, z === 2.7 ? .8 : z, { ry: (q() - .5) * .03, hex: 0x857f74, moss: .1, snow: w > 3.9 ? .035 : 0, lo: .93 });
  const at = (x, z, o) => game.builder.addStatic({ x: site.x + x, z: site.z + z, walks: [], solids: [], ...o }), solid = (x, z, hx, hz, h, rot = 0) => at(x, z, { solids: [{ cx: site.x + x, cz: site.z + z, rot, hx, hz, y0: Y0 - 1, y1: Y0 + H(x, z) + h }] });
  for (const [w, y, z] of steps) at(0, z, { walks: [{ cx: site.x, cz: site.z + z, rot: 0, hx: w / 2, hz: .5, y: Y0 + y }] });
  game.builder.addMound(site.x, Y0 - .35, site.z - 9.8, 11.3, 6);
  solid(0, 1.9, 1.7, .25, 5); for (const s of [-1, 1]) { solid(s * 1.55, .7, .3, 1.5, 5); solid(s * 2.3, 2.3, .75, .5, 4); solid(s * 3.9, 1.6, 1.1, .7, 2.4); } solid(5.3, 4.1, .6, .45, 2.7); solid(-4.7, 3.5, .5, .4, 2.3);

  // blue fire of the dead inside
  { const o = new THREE.Mesh(new THREE.PlaneGeometry(3, 3.6), fireM()); o.position.set(0, DY + 1.65, -.75); root.add(o); }
  const blue = new THREE.PointLight(0x2cc4ff, 26, 11, 1.7); blue.position.set(site.x, Y0 + DY + 1.1, site.z + 1.9); scene.add(blue);

  // the ground: worn earth by the path, olive grass, snow lying in patches
  const snowAt = (x, z) => { const d = Math.abs(x - path(z)) - wide(z), f = fbm(x * .4 + 40, 0, z * .5 + 9); return S(.6, .63, f - .3 * S(1.6, -.2, d) + .03 * S(6, 14, Math.abs(x))); };
  {
    const W = 56, L = 52, nx = 224, nz = 208, P = [], K = [], ix = [], c = C(0), e1 = C(0x4b3d2f), e2 = C(0x6b5a40), g1 = C(0x3f4a20), g2 = C(0x7d7a36), s1 = C(0x8297c4), s2 = C(0xc4d1ec);
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = (i / nx - .5) * W, z = (j / nz) * L - 20, d = Math.abs(x - path(z)) - wide(z), w = fbm(x * .8, 3, z * .8), k = z > 5.4 || Math.abs(x) > 4 ? snowAt(x, z) : 0, h = H(x, z), a = S(27, 21, Math.hypot(x, z - 6)) * S(-.1, .25, h + Y0 - .15); c.copy(g1).lerp(g2, S(.3, .7, w)); c.lerp(e1.clone().lerp(e2, w), S(.75, -.05, d + (w - .5) * 1.3)); c.lerp(s1.clone().lerp(s2, S(.3, .7, n3(x, 1, z))), k); c.multiplyScalar(.85 + .3 * n3(x * 3, 0, z * 3)); P.push(x, h + .05 + .035 * S(.3, -.2, d) + k * .1 - (a < .02 ? .3 : 0), z); K.push(c.r, c.g, c.b, a); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 4)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, softM({ transparent: true })); m.receiveShadow = true; m.renderOrder = -5; root.add(m);
  }
  // paving: a net of cells around scattered points, corners rounded, every stone a little tilted
  {
    paving({ q, path, wide, from: 5.95, rows: 25, to: 26 }, (g, x, z) => {
      const e = .35, sx = (H(x + e, z) - H(x - e, z)) / (2 * e), sz = (H(x, z + e) - H(x, z - e)) / (2 * e); place(g, x, H(x, z), z, -Math.atan(sz) + (q() - .5) * .04, 0, Math.atan(sx) + (q() - .5) * .04);
      stones.push(paintStone(g, [0x858076, 0x8f8677, 0x7a766e, 0x988c7a][q() * 4 | 0], { moss: -.5, seed: ++sd }));
    });
  }
  // boulders under caps of snow
  const rocks = [[-7.2, 11.6, .95], [-5, 12.9, .5], [-8.4, 9.6, 1.5], [4.6, 13.4, 1.3], [6.2, 12.2, 1.7], [3.7, 14.5, .55], [6.6, 14.6, 1.1], [4.8, 7.4, .8], [6, 6.6, 1.1], [7.4, 7.8, .7], [-4.4, 6.9, .7], [-6, 5.6, .95], [8.6, 3.6, 1.3], [10.4, 4.8, .9], [-9.6, 5.2, 1.2], [9.2, 10.4, .9], [11.6, 8.4, 1.2], [-3.3, 9.3, .4], [3.3, 9.9, .38], [12.5, 2, 1.4], [-7.4, 14.6, .9], [-11, 12.4, 1.6]];
  for (const [x, z, r] of rocks) { stone(cutRock(r, sd * 3 + 7, { detail: 3, cuts: 14, sq: .72 }), x, H(x, z) + r * .2, z, { ry: q() * 6, hex: 0x72706c, moss: .55, snow: .05 + r * .04, lo: .66 }); if (r > .6) solid(x, z, r * .72, r * .72, r * .75); }
  for (let i = 0; i < 46; i++) { const a = -1 + q() * 2.4, d = 17 + q() * 17, x = Math.sin(a) * d, z = 7 - Math.cos(a) * d * .95, h = H(x, z) + Y0; if (h > .9 || h < -.9) continue; const r = .4 + q() * 1.1; stone(cutRock(r, sd * 3 + 7, { detail: 2 }), x, h - Y0 + r * .22, z, { ry: q() * 6, hex: 0x5f606e, moss: .2, snow: .1, lo: .45 }); } // on the shore

  // ---------- the old pine with the lantern ----------
  const T = [-5.7, H(-5.7, 8.6), 8.6];
  const wood = (p, o) => woods.push(limbs(p.map(([x, y, z, r]) => [x + T[0], y + T[1], z + T[2], r]), o).toNonIndexed());
  const pad = (x, y, z, r, k = 1) => { for (let i = 0; i < 4; i++) { const a = i * 1.57 + r * 7, d = i ? r * .5 : .1; pad1(x + Math.cos(a) * d, y + (q() - .3) * .35 * r, z + Math.sin(a) * d, r * .62, k); } };
  const pad1 = (x, y, z, r, k = 1) => { const Q = [], n = 9 + (r * 4 | 0); for (let l = 0; l < 2; l++) for (let i = 0; i < n; i++) firBranch(Q, l * .22 * r, i / n * 6.283 + l * .4 + q() * .3, r * (1 - l * .32) * (.8 + q() * .4), .36, .16 + q() * .12, i % 2 ? 0x35553a : 0x456b41, .85 + q() * .45, sd * 13 + i + l * 50, q() < .42 * k); sd++; const g = firCards(Q); g.translate(x + T[0], y + T[1], z + T[2]); needles.push(g); };
  wood([[.35, -.6, 0, 1.75], [.3, .15, 0, 1.25], [.1, 1.05, 0, .92], [-.35, 2.05, .02, .84], [-.55, 3.1, .05, .8], [-.2, 4, .1, .66], [.35, 4.7, .1, .5]], { n: 60, seg: 40, ridge: .26 });
  wood([[-.3, 3.3, .1, .62], [.55, 3.95, .15, .55], [1.45, 4.15, .3, .46], [2.35, 4.2, .35, .38], [3.2, 4.65, .2, .3], [4.2, 4.85, .1, .2], [5.6, 4.95, .1, .08]], { n: 60, seg: 26, snow: 1 });
  wood([[-.35, 3.5, 0, .6], [-1.1, 4.5, -.1, .46], [-1.55, 5.6, 0, .36], [-1.3, 6.8, .1, .24], [-1.7, 7.8, .1, .1]], { n: 44, snow: .8 }); wood([[.2, 4.4, .1, .48], [.7, 5.5, 0, .34], [.5, 6.6, -.2, .24], [1.1, 7.6, -.3, .1]], { n: 40, snow: .6 });
  wood([[-.5, 3, .1, .4], [-1.6, 3.5, .5, .28], [-2.7, 3.7, .8, .18], [-3.6, 4.2, .9, .06]], { n: 30, seg: 16, snow: 1 }); wood([[2.4, 4.2, .35, .22], [3.1, 4.05, .9, .15], [3.8, 4.35, 1.4, .06]], { n: 24, seg: 12, snow: 1 });
  for (let i = 0; i < 10; i++) { const a = i * .628 + .25, R = 2.1 + q() * 1.1, X = Math.cos(a), Z = Math.sin(a), ex = T[0] + X * R, ez = T[2] + Z * R; wood([[X * .55, .95, Z * .55, .5], [X * 1.05, .42, Z * 1.05, .38], [X * R * .72, H(T[0] + X * R * .72, T[2] + Z * R * .72) - T[1] + .12, Z * R * .72, .25], [X * R, H(ex, ez) - T[1] - .12, Z * R, .08]], { n: 22, seg: 14, tw: .8, snow: i % 3 ? 0 : .9 }); }
  for (const [x, y, z, r, k] of [[3.4, 4.85, .1, 1.35], [4.5, 5.05, 0, 1.5], [5.7, 4.95, 0, 1.3], [6.7, 4.75, .3, 1], [4, 4.5, 1.5, 1], [2.6, 5.1, -.7, 1.15], [1.7, 5.2, .7, 1.05], [5.1, 4.75, .9, 1.1], [-1.7, 7.7, .1, 1.7], [-2.4, 6.6, .6, 1.4], [-.9, 6.6, -.9, 1.3], [1.1, 7.6, -.3, 1.7], [1.6, 6.6, .5, 1.4], [-3.5, 4.3, .9, 1.4], [-2.6, 4.2, 1.2, 1.1], [-3, 5.6, -.4, 1.4], [0, 8.6, 0, 1.6], [2.6, 6.7, -.6, 1.3]]) pad(x, y, z, r, k);
  solid(T[0], T[2], 1.05, .95, 4);
  // the lantern: brass cage on a chain
  const lamp = lantern(); lamp.position.set(T[0] + 2.35, T[1] + 3.82, T[2] + .38); root.add(lamp);
  const warm = new THREE.PointLight(0xff9a48, 26, 13, 1.6); warm.position.set(site.x + T[0] + 2.5, Y0 + T[1] + 2.75, site.z + T[2] + 1.1); scene.add(warm);
  anim.push((t, dt) => { lamp.rotation.z = Math.sin(t * 1.1) * .035; lamp.rotation.x = Math.sin(t * .83 + 1) * .025; warm.intensity = 26 * (.94 + .05 * Math.sin(t * 9) + .04 * Math.sin(t * 23.7)); blue.intensity = 26 * (.92 + .08 * Math.sin(t * 2.3)); });

  // ---------- heather, tall grass, firs ----------
  const dummy = new THREE.Object3D(), inst = (geo, mat, list, shadow) => { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach(([x, y, z, s, r, c], i) => { dummy.position.set(x, y, z); dummy.scale.set(s, s * (.85 + q() * .35), s); dummy.rotation.set((q() - .5) * .16, r, (q() - .5) * .16); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); m.setColorAt(i, c); }); m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); root.add(m); return m; };
  const HM = softM({ flatShading: true, emissive: 0x3a1c3c, emissiveIntensity: .12 }), groups = [[-7.6, 12.6], [-6.2, 13.6], [-8.6, 13.8], [3.5, 12.2], [4.4, 11.4], [5.4, 10.6], [3.2, 13], [4.9, 15.2], [5.9, 15.8], [-2.9, 7.6], [-3.6, 8.2], [4.3, 6.4], [6.9, 5.5], [-5.4, 11.2], [7.6, 11.4], [-9.4, 8.2], [-10, 11.2], [8.8, 6.6]], hb = [[], [], []];
  groups.forEach(([gx, gz], i) => { for (let j = 0; j < 5; j++) { const a = q() * 6.28, d = q() * .8, x = gx + Math.cos(a) * d, z = gz + Math.sin(a) * d; hb[(i + j) % 3].push([x, H(x, z) + .02, z, .85 + q() * .6, q() * 6, C(0xffffff).multiplyScalar(.8 + q() * .35)]); } }); hb.forEach((l, i) => inst(heather(11 + i), HM, l, true));
  const GM = softM({ side: THREE.DoubleSide, roughness: .85 }); GM.onBeforeCompile = sh => { sh.uniforms.uTime = U.uTime; sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n { vec4 gw = instanceMatrix * vec4(0., 0., 0., 1.); transformed.x += sin(uTime * 1.7 + gw.x * .6 + gw.z * .4) * .12 * position.y * position.y * 2.; }'); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); };
  const gl = [[], [], []]; let n = 0; for (let i = 0; i < 16000 && n < 4200; i++) { const a = q() * 6.283, d = Math.sqrt(q()) * 23, x = Math.cos(a) * d, z = 7 + Math.sin(a) * d, e = Math.abs(x - path(z)) - wide(z); if (H(x, z) + Y0 < .5 || z > 5 && e < .12 || z <= 5.4 && Math.abs(x) < 3.2 && z > 0 || snowAt(x, z) > .3 || fbm(x * .3 + 5, 0, z * .3) < .36 && e > .6) continue; const m = moundY(x, z); if (m > .1 && (m > 5.8 || q() < .4 || Math.abs(x) < 3 && z > -4)) continue; n++; gl[n % 3].push([x, Math.max(H(x, z), m - .22), z, .7 + q() * .75 * (m > .1 ? .6 : 1), q() * 6, C(0xffffff).lerp(C(0xc8d090), q()).multiplyScalar(.75 + q() * .45)]); }
  for (let i = 0; i < 80; i++) { const x = (q() - .5) * 5, y = DY + 4.4 + q() * .22; gl[i % 3].push([x, y, 1.5 + q() * 1.05, .55 + q() * .3, q() * 6, C(0x9aa060)]); } gl.forEach((l, i) => inst(tuft(71 + i), GM, l, false));
  { const TM = treeMaterial(), names = Object.keys(world.KG).filter(k => /^(pine|fir|spruce)(#\d)?$/.test(k)), pick = names.length ? names : [Object.keys(world.KG)[0]]; for (const [x, z, s] of [[-9.5, -5, 1.05], [-12, -8, 1.25], [-14.5, -4.5, 1], [-11, -12, 1.35], [-16.5, -10, 1.2], [-8, -15, 1.3], [-19, -6, 1.1], [-13.6, .4, .8], [-17.5, 2, 1], [-20.6, -1.6, 1.15], [11.6, -7, .75], [13.6, -3.4, .62], [9.8, -12, .95], [-22, 5, 1.1], [-3, -20, 1.2], [3, -21, 1.1]]) { const y = H(x, z); if (y + Y0 < .6) continue; const m = new THREE.Mesh(world.KG[pick[q() * pick.length | 0]], TM); m.position.set(x, y - .1, z); m.scale.setScalar(s); m.rotation.y = q() * 6; m.castShadow = true; root.add(m); } }

  const add = (list, mat, cast = true) => { const m = new THREE.Mesh(mergeGeometries(list), mat); m.castShadow = cast; m.receiveShadow = true; root.add(m); return m; };
  add(stones, SM1); add(snows, SN); add(woods.map(g => { for (const k in g.attributes) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); return g; }), detail(softM({ roughness: .9 }), 'bark', { s: .55, bump: .02, amt: .3 })); add([joinLeafy(needles)], treeMaterial());

  // ---------- far mountains, painted in layers that sink into the haze ----------
  const HAZE = C(0x6f7fb4), ROSE = C(0xd8909c);
  { const layer = (R, h, base, dark, light, snow, seed) => { const P = [], K = [], ix = [], n = 620, rows = 18, c = C(0), D = C(dark), Lc = C(light), W = C(snow);
      const top = a => { let v = 0, amp = 1, f = 3.1; for (let o = 0; o < 5; o++) { v += (1 - Math.abs(n3(a * f + seed, o * 3.3, seed) * 2 - 1)) * amp; amp *= .5; f *= 2.05; } return base + h * Math.max(.12, v / 1.94 - .28) * 1.45; };
      for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) { const a = i / n * PI * 2, t = j / rows, H0 = top(a), y = -8 + (H0 + 8) * t, rr = R + (1 - t) * -h * .55 + (Math.abs(n3(a * 34 * 480 / R, t * 1.6, seed) - .5) * 1.5 - .3 + (n3(a * 110, t * 5, seed) - .5) * .35) * h * .5 * (1.1 - t * .6); P.push(Math.sin(a) * rr, y, -Math.cos(a) * rr); }
      for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals(); const N = g.attributes.normal; for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) { const o = j * (n + 1) + i, a = i / n * PI * 2, t = j / rows, f = Math.sign(N.getX(o) * -Math.sin(a) + N.getZ(o) * Math.cos(a)) || 1, lit = S(-.1, .75, f * (N.getX(o) * .75 * Math.cos(a) + N.getZ(o) * .75 * Math.sin(a)) + .3), sn = S(.4, .56, t * .85 + (n3(a * 95, t * 15, 5) - .5) * .5); c.copy(D).lerp(Lc, lit); c.lerp(W.clone().lerp(D, .62 * (1 - lit)), sn); c.lerp(HAZE, .1 + S(.6, .05, t) * .86); K.push(c.r, c.g, c.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide })); m.frustumCulled = false; root.add(m); };
    layer(700, 150, 22, 0x35457c, 0x7181b6, 0xdfe6fb, 3); layer(520, 74, 12, 0x2c3b6b, 0x4a5c90, 0xa9b7e0, 17); layer(400, 30, 5, 0x1e2b50, 0x33446f, 0x33446f, 29); }

  // ---------- dusk ----------
  const key = new THREE.Vector3(-.42, .62, .66).normalize(), dusk = new THREE.Vector3(.86, .015, -.52).normalize();
  function light() {
    if (game.inDungeon()) return; const u = sky.uniforms, sun = game.sun; u.uZenith.value.setRGB(.052, .078, .205); u.uHorizon.value.copy(HAZE).lerp(ROSE, .12); u.uDay.value = .36; u.uDusk.value = .55; u.uNight.value = 0; u.uCloud.value = .5; U.uSun.value.copy(dusk); U.uSkyZ.value.copy(u.uZenith.value); U.uSkyH.value.setRGB(.085, .115, .26); U.uDayL.value = .5; U.uSunCol.value.setRGB(1.1, .5, .3);
    scene.fog.color.copy(HAZE); scene.fog.near = 40; scene.fog.far = 560; sun.intensity = 1.35; sun.color.setHex(0xc6cde8); sun.position.copy(sun.target.position).addScaledVector(key, 160);
    const hemi = hemiOf(); if (hemi) { hemi.intensity = 1.5; hemi.color.setHex(0x9caacb); hemi.groundColor.setHex(0x5c5347); } DET.uEnv.value = .55; renderer.toneMappingExposure = 1.12; const g = post.grade.uniforms; g.uTint.value.set(1.03, 1, .98); g.uSat.value = 1.16; g.uVig.value = .3;
  }
  let hemi0; const hemiOf = () => hemi0 ||= scene.children.find(o => o.isHemisphereLight);
  let t = 0; return { site, root, light, spot: { x: site.x - .75, z: site.z + 15.1 }, tick(dt) { t += dt;  for (const f of anim) f(t, dt); light(); } };
}
