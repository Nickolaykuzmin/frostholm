// The ways between places: cairns along every path, a signpost with a lantern at every place where paths meet.
// They follow from the seed alone, so they are the same for everybody and nothing about them is saved.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cutRock, hewn, weather, place, STONE } from './stone.js';
import { propMaterial, treeMaterial } from './gfx.js';
import { limb, paint } from './foliage.js';

const box = (w, h, d, hex, x, y, z, ry = 0, rz = 0) => paint(place(new THREE.BoxGeometry(w, h, d), x, y, z, 0, ry, rz), hex);
export function createWays({ world, scene, builder, places, legs, free }) {
  const stoneM = propMaterial(), woodM = treeMaterial(), lampM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff9a38).multiplyScalar(3) }), flagM = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide });
  const group = new THREE.Group(); scene.add(group);
  const many = (geo, mat, list, cols) => { if (!list.length) return null; const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((m, i) => { im.setMatrixAt(i, m); if (cols) im.setColorAt(i, cols[i]); }); im.castShadow = mat !== lampM; im.receiveShadow = true; im.computeBoundingSphere(); im.frustumCulled = false; group.add(im); return im; };
  const M = (x, y, z, ry = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(s, s, s));
  // cairns: a stack of flat stones with a white band painted on, knee-high, a little off the path
  const cairns = [], ground = (x, z) => world.groundY(x, z), ok = (x, z) => ground(x, z) > .8 && world.slopeAt(x, z) < .6 && free(x, z);
  for (const l of legs) for (let i = 1, side = 1; i * 32 < l.d - 14; i++, side = -side) {
    const k = Math.min(l.pts.length - 2, Math.round(i * 32 / l.d * l.pts.length)), [x, z] = l.pts[k], [u, v] = l.pts[k + 1], n = Math.hypot(u - x, v - z) || 1, X = x - (v - z) / n * 1.75 * side, Z = z + (u - x) / n * 1.75 * side;
    if (ok(X, Z)) cairns.push(M(X, ground(X, Z), Z, i * 2.4, .9 + (i * 37 % 10) * .03));
  }
  { const parts = []; let y = 0; [.5, .4, .31, .23, .15].forEach((r, i) => { parts.push(weather(place(cutRock(r, 11 + i, { sq: .5, detail: 1 }), Math.sin(i * 3) * .05, y + r * .4, Math.cos(i * 2) * .05, 0, i, 0), i === 3 ? 0xd9d3c2 : i % 2 ? STONE.dark : STONE.grey, { moss: i < 2 ? .7 : 0, seed: i + 3 })); y += r * .8; }); many(mergeGeometries(parts), stoneM, cairns); }
  // signposts: one board for each way that starts here, turned along it and painted in the colour of the place it leads to
  const posts = [], spots = [], boards = [], cols = [];
  for (const p of places) {
    const ways = legs.filter(l => l.a === p || l.b === p).map(l => ({ to: l.a === p ? l.b : l.a, d: l.d, pts: l.a === p ? l.pts : l.pts.slice().reverse() })); if (!ways.length) continue;
    const w = ways[0], at = Math.min(w.pts.length - 1, Math.round((p.start ? 7 : 15) / w.d * w.pts.length)), [x0, z0] = w.pts[at], [x1, z1] = w.pts[Math.min(w.pts.length - 1, at + 1)], n = Math.hypot(x1 - x0, z1 - z0) || 1; let X = 0, Z = 0, fit = false;
    for (const s of [2.1, -2.1, 3.2, -3.2]) { X = x0 - (z1 - z0) / n * s; Z = z0 + (x1 - x0) / n * s; if (ok(X, Z)) { fit = true; break; } } if (!fit) continue;
    const y = ground(X, Z); posts.push(M(X, y, Z, p.x)); spots.push({ x: X, y, z: Z, of: p, ways });
    ways.slice(0, 4).forEach((q, i) => { const [tx, tz] = q.pts[Math.min(q.pts.length - 1, Math.round(26 / q.d * q.pts.length))]; boards.push(M(X, y + 2.12 - i * .3, Z, Math.atan2(tx - X, tz - Z) - Math.PI / 2)); cols.push(new THREE.Color(q.to.c || 0xe8dcc0)); });
    builder.addStatic({ x: X, z: Z, owner: null, walks: [], solids: [{ cx: X, cz: Z, rot: 0, hx: .16, hz: .16, y0: y - .5, y1: y + 2.6 }] });
  }
  many(mergeGeometries([limb([[0, -.5, 0, .13], [.02, .8, .01, .1], [-.01, 1.8, 0, .09], [.02, 2.75, 0, .07]], 0x6a4e36, 8), limb([[0, 2.45, 0, .05], [.3, 2.72, 0, .045], [.62, 2.78, 0, .03]], 0x5a4230, 6), box(.02, .2, .02, 0x3a3c40, .55, 2.66, 0), box(.28, .035, .28, 0x3a3c40, .55, 2.55, 0), box(.28, .035, .28, 0x3a3c40, .55, 2.2, 0), ...[-.11, .11].flatMap(a => [-.11, .11].map(b => box(.022, .33, .022, 0x3a3c40, .55 + a, 2.37, b))), ...[0, 1, 2, 3].map(i => paint(place(cutRock(.24 - i * .02, 30 + i, { detail: 1, sq: .6 }), Math.cos(i * 1.7) * .26, .05, Math.sin(i * 1.7) * .26), 0x7b7a72))]), woodM, posts);
  many(new THREE.BoxGeometry(.17, .28, .17).translate(.55, 2.37, 0), lampM, posts);
  { const s = new THREE.Shape(); s.moveTo(.08, -.1); s.lineTo(.92, -.115); s.lineTo(1.14, .01); s.lineTo(.9, .12); s.lineTo(.08, .1); s.lineTo(.02, 0); const e = new THREE.ExtrudeGeometry(s, { depth: .035, bevelEnabled: false }); e.translate(-.1, 0, .06); many(e, flagM, boards, cols); }
  const near = (x, z, r) => { let b = null, bd = r; for (const s of spots) { const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; b = s; } } return b && { s: b, d: bd }; };
  return { group, spots, legs, near, lights: () => spots.map((s, i) => { const v = new THREE.Vector3(.55, 2.3, 0).applyMatrix4(posts[i]); return { x: v.x, y: v.y, z: v.z, c: 0xffa24a, i: 9, r: 13, flick: true }; }) };
}
