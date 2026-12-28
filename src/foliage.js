// Leaves and needles: sprays drawn on one small texture and cut out of flat cards, so a crown has a ragged, airy edge.
// A tree stays one mesh: solid wood has no `aLeaf` coordinates (0, 0), cards point into the texture.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry } from './noise.js';
import { DET } from './detail.js';

const T = 512; // two pictures side by side: broad leaves, a fir branch
let atlas = null;
function leafAtlas() {
  if (atlas) return atlas;
  const cv = document.createElement('canvas'); cv.width = T * 2; cv.height = T; const c = cv.getContext('2d', { willReadFrequently: true }), q = mulberry(97);
  const leaf = (x, y, a, L, w, l) => {
    c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = `rgb(${l},${l},${l})`; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(L * .45, -w, L, 0); c.quadraticCurveTo(L * .45, w, 0, 0); c.fill();
    c.fillStyle = `rgba(0,0,0,.2)`; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(L * .45, w, L, 0); c.lineTo(0, 0); c.fill(); c.restore();
  };
  // broad leaves: twigs grow out of the middle, leaves sit along them; the last ones are the brightest
  const twigs = []; for (let i = 0; i < 17; i++) twigs.push([i / 17 * 6.283 + q() * .3, 120 + q() * 95]);
  for (let pass = 0; pass < 3; pass++) for (const [a, L] of twigs) for (let k = 0; k < 7; k++) {
    const d = L * (.12 + .88 * k / 6) * (1 - pass * .1), b = a + (q() - .5) * .34, s = k % 2 ? 1 : -1;
    leaf(T / 2 + Math.cos(b) * d, T / 2 + Math.sin(b) * d, a + s * (.35 + q() * .7), 34 + q() * 14, 11 + q() * 5, 92 + pass * 44 + q() * 46 | 0);
  }
  // a fir branch from the left edge to the right one: a stem, side shoots, needles on both sides
  const needle = (x, y, a, L, l) => { c.strokeStyle = `rgb(${l},${l},${l})`; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); c.stroke(); };
  const shoot = (x, y, a, L, l) => { for (let d = 0; d < L; d += 3.4) for (const s of [-1, 1]) needle(x + Math.cos(a) * d, y + Math.sin(a) * d, a + s * (.62 + q() * .3), 25 * (1 - .45 * d / L) * (.8 + q() * .4), l + q() * 46 | 0); };
  c.lineCap = 'round';
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 13; i++) { const k = i / 13, x = T + 14 + k * 430; for (const s of [-1, 1]) shoot(x, T / 2, s * (.95 - k * .35), (205 * (1 - k) ** .8 + 26) * (.8 + q() * .28) * (1 - pass * .25), 92 + pass * 50); }
  shoot(T + 8, T / 2, 0, 470, 150);
  // brightness in red, cut-out in green: gaps keep a mid tone, so far away the edges do not turn black
  const im = c.getImageData(0, 0, T * 2, T).data, d = new Uint8Array(T * T * 8);
  for (let i = 0; i < d.length; i += 4) { d[i] = im[i + 3] > 40 ? im[i] : 120; d[i + 1] = im[i + 3]; d[i + 3] = 255; }
  atlas = new THREE.DataTexture(d, T * 2, T); atlas.magFilter = THREE.LinearFilter; atlas.minFilter = THREE.LinearMipmapLinearFilter; atlas.generateMipmaps = true; atlas.anisotropy = 4; atlas.needsUpdate = true;
  return atlas;
}
const CUT = `vec4 lt = texture2D(tLeaf, vLeaf); vec2 lx = dFdx(vLeaf) * vec2(${T * 2}., ${T}.), ly = dFdy(vLeaf) * vec2(${T * 2}., ${T}.);
  float la = lt.g * (1. + max(0., .5 * log2(max(dot(lx, lx), dot(ly, ly)))) * .28);`; // small on the screen = averaged away: the cut is relaxed to keep crowns full
// adds cut-out cards to a material that already draws the wood
export function leafy(m) {
  const prev = m.onBeforeCompile; m.side = THREE.DoubleSide;
  m.onBeforeCompile = (sh, r) => {
    prev.call(m, sh, r); sh.uniforms.tLeaf = { value: leafAtlas() }; sh.uniforms.uLeafDay = DET.uEnv;
    sh.vertexShader = 'attribute vec2 aLeaf; varying vec2 vLeaf;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLeaf = aLeaf;');
    sh.fragmentShader = 'uniform sampler2D tLeaf; uniform float uLeafDay; varying vec2 vLeaf;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>\n bool isLeaf = vLeaf.x > .0005; if (isLeaf) { ${CUT} if (la < .46) discard;
        float ld = length(vViewPosition); if (ld < 6. && fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) > smoothstep(1.8, 6., ld)) discard; /* leaves right before the camera melt away */ diffuseColor.rgb *= .3 + 1.35 * lt.r; }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n if (isLeaf) totalEmissiveRadiance += diffuseColor.rgb * vec3(1.05, 1.1, .8) * (.03 + .24 * uLeafDay);') // light that comes through the leaves
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); // both sides of a leaf are lit like the crown they belong to
  };
  return m;
}
let depth = null;
export function leafDepth() { // shadows with the same holes
  if (depth) return depth; depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  depth.onBeforeCompile = sh => {
    sh.uniforms.tLeaf = { value: leafAtlas() };
    sh.vertexShader = 'attribute vec2 aLeaf; varying vec2 vLeaf;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLeaf = aLeaf;');
    sh.fragmentShader = 'uniform sampler2D tLeaf; varying vec2 vLeaf;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n if (vLeaf.x > .0005 && texture2D(tLeaf, vLeaf).g < .4) discard;');
  };
  return depth;
}
// joins wood and leaves: parts without cards get empty coordinates
export function joinLeafy(parts) {
  return mergeGeometries(parts.map(p => { const g = p.index ? p.toNonIndexed() : p; if (!g.attributes.aLeaf) g.setAttribute('aLeaf', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); g.deleteAttribute('uv'); return g; }));
}
function cards(quads) { // quad: [4 corners, 4 normals, 4 colours], u0 = which half of the texture
  const P = [], Nn = [], C = [], L = [], uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (const [p, n, c, u0] of quads) for (const i of [0, 1, 2, 0, 2, 3]) { P.push(...p[i]); Nn.push(...n[i]); C.push(...c[i]); L.push(u0 + .004 + uv[i][0] * .492, .004 + uv[i][1] * .992); }
  const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['normal', Nn, 3], ['color', C, 3], ['aLeaf', L, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); return g;
}
export function paint(g, hex) { if (g.index) g = g.toNonIndexed(); const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; }
// A limb: a tapering, slightly crooked tube through the given points [x, y, z, radius]
export function limb(pts, hex, seg = 7) {
  const P = [], ix = [], k = pts.length, up = new THREE.Vector3(.31, .1, .95), d = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3();
  pts.forEach(([x, y, z, r], i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(k - 1, i + 1)]; d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); u.copy(up).cross(d).normalize(); v.copy(d).cross(u);
    for (let j = 0; j < seg; j++) { const an = j / seg * 6.2832, c = Math.cos(an) * r, e = Math.sin(an) * r; P.push(x + u.x * c + v.x * e, y + u.y * c + v.y * e, z + u.z * c + v.z * e); } });
  for (let i = 0; i < k - 1; i++) for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + (j + 1) % seg; ix.push(a, b, a + seg, b, b + seg, a + seg); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals(); return paint(g, hex);
}
// The same tree for far away: every other card, a little larger. The wood stays.
export function farTree(g) {
  const L = g.attributes.aLeaf; if (!L) return g; const keep = [], big = new Set(), n = L.count; let odd = 0;
  for (let i = 0; i < n;) { if (L.getX(i) <= .0005) { keep.push(i++); continue; } const k = L.getX(i) > .5 ? 24 : 6; if (odd++ % 2 === 0) { big.add(keep.length); for (let j = 0; j < k; j++) keep.push(i + j); } i += k; }
  const out = new THREE.BufferGeometry(); for (const k in g.attributes) { const a = g.attributes[k], s = a.itemSize, d = new Float32Array(keep.length * s); keep.forEach((v, i) => { for (let j = 0; j < s; j++) d[i * s + j] = a.array[v * s + j]; }); out.setAttribute(k, new THREE.BufferAttribute(d, s)); }
  const p = out.attributes.position; for (const b of big) { const k = out.attributes.aLeaf.getX(b) > .5 ? 24 : 6; let x = 0, y = 0, z = 0; for (let j = 0; j < k; j++) { x += p.getX(b + j) / k; y += p.getY(b + j) / k; z += p.getZ(b + j) / k; } for (let j = 0; j < k; j++) p.setXYZ(b + j, x + (p.getX(b + j) - x) * 1.3, y + (p.getY(b + j) - y) * 1.3, z + (p.getZ(b + j) - z) * 1.3); }
  return out;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// blobs: [x, y, z, radius]. Cards stand on each blob, facing outwards at odd angles; light treats the crown as one soft shape.
export function leafCrown(blobs, cols, { per = 12, size = .85, seed = 1, flat = .8 } = {}) {
  const q = mulberry(seed * 131 + 7), out = [], cs = cols.map(c => new THREE.Color(c)), mid = V(0, 0, 0); let lo = 1e9, hi = -1e9;
  for (const [x, y, z, r] of blobs) { mid.add(V(x, y, z)); lo = Math.min(lo, y - r * flat); hi = Math.max(hi, y + r * flat); } mid.multiplyScalar(1 / blobs.length); mid.y -= (hi - lo) * .2;
  blobs.forEach(([bx, by, bz, r], bi) => {
    const col = cs[bi % cs.length];
    for (let i = 0; i < per; i++) {
      const v = 1 - 2 * (i + .5) / per, a = i * 2.4 + q() * .8 + bi, w = Math.sqrt(1 - v * v), n = V(Math.cos(a) * w, v, Math.sin(a) * w), R = r * (.62 + q() * .26), o = V(bx + n.x * R, by + n.y * R * flat, bz + n.z * R), s = r * size * (.85 + q() * .4);
      const face = n.clone().add(V(q() - .5, q() - .2, q() - .5).multiplyScalar(1.1)).normalize(), t = V(0, 1, 0).cross(face).normalize(); if (t.lengthSq() < .5) t.set(1, 0, 0); const b = face.clone().cross(t), k = q() * 6.28, T1 = t.clone().multiplyScalar(Math.cos(k)).addScaledVector(b, Math.sin(k)), B1 = face.clone().cross(T1);
      const p = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([e, f]) => o.clone().addScaledVector(T1, e * s).addScaledVector(B1, f * s).addScaledVector(face, -.16 * s)), tint = .86 + q() * .3;
      out.push([p.map(e => e.toArray()), p.map(e => e.clone().sub(mid).normalize().multiplyScalar(.75).addScaledVector(n, .5).add(V(0, .18, 0)).normalize().toArray()), p.map(e => { const l = tint * (.5 + .62 * Math.max(0, Math.min(1, (e.y - lo) / (hi - lo)))); return [col.r * l, col.g * l, col.b * l * .94]; }), 0]);
    }
  });
  return cards(out);
}
// A fir branch: a card folded along its stem and hanging at the tip. dir = angle around the trunk.
export function firBranch(quads, y, dir, len, wide, droop, col, light, seed, snow) {
  const x = Math.cos(dir), z = Math.sin(dir), at = (u, v, h) => [x * u * len - z * v, y + h, z * u * len + x * v], q = mulberry(seed);
  const roll = (q() - .5) * .5, w = wide * len, c = new THREE.Color(col), rows = [0, .5, 1].map(u => [u, -droop * u * u * len + (.1 - u * .02) * len]);
  for (let i = 0; i < 2; i++) for (const s of [0, 1]) {
    const [u0, h0] = rows[i], [u1, h1] = rows[i + 1], v0 = s ? 0 : -w, v1 = s ? w : 0, hh = v => -Math.abs(v) * .45 + v * roll; // both halves of the branch hang from the stem
    const p = [at(u0, v0, h0 + hh(v0)), at(u1, v0, h1 + hh(v0)), at(u1, v1, h1 + hh(v1)), at(u0, v1, h0 + hh(v1))];
    const nn = (u, v) => V(x * (.45 + .4 * u) - z * v / w * .3, .62, z * (.45 + .4 * u) + x * v / w * .3).normalize().toArray(), cc = u => { const l = light * (.7 + .5 * u), e = snow ? .75 - .35 * u : 0; return [c.r * l * (1 - e) + .82 * e, c.g * l * (1 - e) + .87 * e, c.b * l * (1 - e) + .93 * e]; };
    quads.push({ p, n: [nn(u0, v0), nn(u1, v0), nn(u1, v1), nn(u0, v1)], c: [cc(u0), cc(u1), cc(u1), cc(u0)], uv: [[u0, s ? .5 : 0], [u1, s ? .5 : 0], [u1, s ? 1 : .5], [u0, s ? 1 : .5]] });
  }
}
export function firCards(quads) {
  const P = [], Nn = [], C = [], L = []; for (const { p, n, c, uv } of quads) for (const i of [0, 1, 2, 0, 2, 3]) { P.push(...p[i]); Nn.push(...n[i]); C.push(...c[i]); L.push(.502 + uv[i][0] * .496, .004 + uv[i][1] * .992); }
  const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['normal', Nn, 3], ['color', C, 3], ['aLeaf', L, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); return g;
}
