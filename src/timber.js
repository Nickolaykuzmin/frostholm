// Turns the plain boxes of buildings, furniture and altars into carpentry and masonry of the same size:
// planks with gaps, beams with cut edges, courses of stone, layered thatch, soft cloth. What stops the hero does not change.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hewn, place } from './stone.js';

const h1 = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
// a bar along x with its four long edges cut off: 28 triangles
function bar(L, h, d, c, seed, wob = 0) {
  const P = [], a = h / 2, b = d / 2, ring = [[-a + c, b], [a - c, b], [a, b - c], [a, -b + c], [a - c, -b], [-a + c, -b], [-a, -b + c], [-a, b - c]], end = s => ring.map(([y, z], i) => [s * L / 2, y + (h1(seed, i + s) - .5) * wob, z + (h1(seed + 9, i + s) - .5) * wob]), A = end(-1), B = end(1);
  const t = (p, q, r) => P.push(...p, ...r, ...q); for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; t(A[i], A[j], B[i]); t(A[j], B[j], B[i]); } for (let i = 1; i < 7; i++) { t(A[0], A[i + 1], A[i]); t(B[0], B[i], B[i + 1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
}
const X = new THREE.Matrix4(), turn = { x: null, y: new THREE.Matrix4().makeRotationZ(Math.PI / 2), z: new THREE.Matrix4().makeRotationY(-Math.PI / 2) };
const along = (g, ax) => turn[ax] ? g.applyMatrix4(turn[ax]) : g;
const flat = g => { if (g.index) g = g.toNonIndexed(); for (const k in g.attributes) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); g.computeVertexNormals(); return g; };
function wood(w, h, d) {
  const s = [w, h, d], ax = ['x', 'y', 'z'], o = [0, 1, 2].sort((i, j) => s[j] - s[i]), [L, M, T] = o.map(i => s[i]), seed = w * 7 + h * 13 + d * 29;
  if (M < .42 || T > .5) { // a beam, a leg, a rail: along its longest side
    const g = bar(L, ...(o[0] === 0 ? [h, d] : o[0] === 1 ? [w, d] : [h, w]), Math.min(.035, Math.min(M, T) * .22), seed, Math.min(.012, T * .06)); return along(g, ax[o[0]]);
  }
  // a board: planks side by side. Walls lie, floors and doors run along the longer side
  const lie = o[2] === 1 ? (w >= d ? 'x' : 'z') : h > Math.max(w, d) * 1.05 ? 'y' : w >= d ? 'x' : 'z', iL = ax.indexOf(lie), iT = o[2], iM = 3 - iL - iT, n = Math.max(2, Math.min(9, Math.round(s[iM] / .24))), step = s[iM] / n, out = [];
  for (let i = 0; i < n; i++) { const t = s[iT] - Math.min(.012, s[iT] * .16) * h1(seed, i), dims = [0, 0, 0]; dims[iM] = step * .985; dims[iT] = t; const hh = lie === 'y' ? dims[0] : dims[1], dd = lie === 'z' ? dims[0] : dims[2], g = along(bar(s[iL], hh, dd, Math.min(.022, t * .22), seed + i, .008), lie), q = [0, 0, 0]; q[iM] = -s[iM] / 2 + step * (i + .5); out.push(g.applyMatrix4(X.makeTranslation(...q))); }
  return mergeGeometries(out);
}
function stone(w, h, d, u = 1) { // u: how large the blocks are
  const seed = w * 5 + h * 11 + d * 17, one = Math.max(w, h, d) < .62, out = []; if (one || Math.max(w, h, d) < .62 * u) return flat(hewn(w, h, d, seed, { rough: .5, cell: 1 }));
  const rows = Math.max(1, Math.round(h / (.42 * u))), rh = h / rows, deep = Math.max(1, Math.round(d / (.8 * u))); for (let i = 0; i < rows; i++) for (let k = 0; k < deep; k++) { const n = Math.max(1, Math.round(w / (.62 * u))), off = n > 1 && (i + k) % 2 ? .5 : 0; let x = -w / 2; for (let j = 0; j < n + (off ? 1 : 0); j++) { let L = w / n * (off && (j === 0 || j === n) ? .5 : 1); if (L > .3 * u && j < n - 1 && !off) L *= .86 + h1(seed + i, j) * .28; if (j === n + (off ? 1 : 0) - 1) L = w / 2 - x; out.push(place(hewn(L, rh, d / deep * (.95 + h1(seed + i * 3, j) * .05), seed + i * 7 + j + k * 3, { rough: .55, cell: 1 }), x + L / 2, -h / 2 + rh * (i + .5), -d / 2 + d / deep * (k + .5))); x += L; } }
  out.push(hewn(w - .07, h - .07, d * .72, seed, { rough: .1, cell: 9 })); // a core, so that no light comes through the joints
  return flat(mergeGeometries(out));
}
function straw(w, h, d) { // layers of thatch, each over the next one down (z), with a ragged edge
  if (Math.max(w, d) < 1.4) return soft(w, h, d); const n = 6, out = [], L = d / n; for (let i = 0; i < n; i++) { const g = new THREE.BoxGeometry(w, h * .8, L * 1.35, 12, 1, 1), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const z = p.getZ(k), e = z > 0; if (e) { p.setZ(k, z + (h1(Math.round(p.getX(k) * 40), i) - .5) * .12); p.setY(k, p.getY(k) + (p.getY(k) > 0 ? .035 : .02)); } else p.setY(k, p.getY(k) - .03); } g.translate(0, 0, -d / 2 + L * (i + .5)); out.push(g); } return flat(mergeGeometries(out));
}
function soft(w, h, d) { // a mattress, a pillow, a folded blanket
  const g = new THREE.BoxGeometry(w, h, d, 6, 2, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = Math.abs(p.getX(i)) / w * 2, v = Math.abs(p.getZ(i)) / d * 2, e = Math.max(u, v) ** 5; p.setY(i, p.getY(i) * (1.08 - .5 * e) + Math.sin(p.getX(i) * 9) * Math.sin(p.getZ(i) * 7) * h * .06 * (1 - e)); } return flat(g);
}
// One shape of a given size for the makers of large places. block: a single hewn stone, wall: masonry of large blocks
export const carve = (kind, w, h, d) => kind === 'block' ? flat(hewn(w, h, d, w * 3 + h * 7 + d, { rough: .75, cell: Math.max(w, h, d) / 4 })) : kind === 'wall' ? (d > w ? flat(stone(d, h, w, 2.4).applyMatrix4(turn.z)) : stone(w, h, d, 2.4)) : MAKE[kind](w, h, d);
// boxes remember where they were put, so they can be replaced by carved shapes when their material is known
export function recarve(geo, kind) { const q = geo.type === 'BoxGeometry' && geo.parameters, m = geo.userData.m; if (!q || !m || Math.min(q.width, q.height, q.depth) < .2) return geo; return carve(kind, q.width, q.height, q.depth).applyMatrix4(m); }
export const remember = (g, m) => { if (g.type === 'BoxGeometry') g.userData.m = m.clone().multiply(g.userData.m || new THREE.Matrix4()); return g; };
const MAKE = { wood, stone, straw, cloth: soft }, made = new Map();
// kinds: Map(material -> 'wood' | 'stone' | 'straw' | 'cloth'); other: what to do with boxes of unknown materials
export function refine(root, kinds, other = null) {
  root.traverse(o => {
    const q = o.isMesh && o.geometry.type === 'BoxGeometry' && o.geometry.parameters, k = q && (kinds?.get(o.material) || other); if (!k || o.material.isMeshBasicMaterial) return; const { width: w, height: h, depth: d } = q; if (Math.min(w, h, d) < .025 || Math.max(w, h, d) < .12) return;
    const key = `${k}|${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}`; if (!made.has(key)) made.set(key, MAKE[k](w, h, d)); o.geometry = made.get(key);
  });
  return root;
}
