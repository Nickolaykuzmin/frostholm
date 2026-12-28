// The stone of the barrows: walls, floors, ceilings and props of the underground. Each land has its own masonry, light and litter.
// A few hewn panels are carved once and repeated as instances, so a whole floor costs about twenty draw calls. Torch light is
// baked into a small map of the floor (`GLOW`): all of them shine on the stone, not only the four real lamps nearest to the hero.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry } from './noise.js';
import { detail } from './detail.js';
import { hewn, cutRock, weather, place, carving } from './stone.js';
import { limb } from './foliage.js';
import { U } from './gfx.js';

const V3 = THREE.Vector3, WHITE = new THREE.Color(1, 1, 1), C = 6; // a cell is 6 m wide
// stone: colours of the blocks, moss: how green, wall: the way they are laid, lamp: what burns, fog/sky/gnd/amb: the air, floor: flags and what shows between them
export const LOOK = {
  1: { stone: [0x8a8a82, 0x767a72, 0x969080], dark: 0x5a564c, moss: .7, wall: 'field', lamp: 'torch', c: 0xff8a2c, fog: 0x0b0d08, sky: 0x8fa8b8, gnd: 0x3a4238, amb: .8, floor: 0x6c6a60, gap: 0x3c4030, rough: .92 },
  2: { stone: [0x6f5f50, 0x5f5246, 0x7d6b58], dark: 0x3b322b, moss: .05, wall: 'slab', lamp: 'candle', c: 0xd8e05a, fog: 0x0c0a0e, sky: 0x9a8a9c, gnd: 0x3c3230, amb: 1.3, floor: 0x5b4f45, gap: 0x211b18, rough: .95 },
  3: { stone: [0x66716a, 0x55625c, 0x757b70], dark: 0x2f3d35, moss: 1, wall: 'ashlar', lamp: 'bowl', c: 0x5ceec4, fog: 0x071714, sky: 0x7fb8a6, gnd: 0x24403a, amb: 1, floor: 0x525c58, gap: 0x16251f, rough: .5, env: .55 },
  4: { stone: [0xa9bccd, 0x93a9bd, 0xc0d0dd], dark: 0x5f7a92, moss: -9, wall: 'ice', lamp: 'crystal', c: 0x6fd0ff, fog: 0x081420, sky: 0x9cc4ea, gnd: 0x2c4052, amb: .62, floor: 0x9fb3c4, gap: 0xdce9f2, rough: .42, env: .8 },
  5: { stone: [0x4c494a, 0x3d3b3e, 0x5a5452], dark: 0x241d1c, moss: -9, wall: 'basalt', lamp: 'basket', c: 0xff7a2c, fog: 0x160805, sky: 0x8a90a0, gnd: 0x4a2010, amb: 1.05, floor: 0x40383a, gap: 0x1a1210, rough: .82 },
};
const IRON = 0x3c3f45, WOOD = 0x5a3d26, WOOD2 = 0x46301f, BONE = 0xcabd9c, SNOW = 0xe4edf4, bare = { moss: -9 };

// ---------- light ----------
export const GLOW = { tex: { value: null }, at: { value: new V3(0, 0, 1) } };
GLOW.tex.value = new THREE.DataTexture(new Uint8Array(4), 1, 1); GLOW.tex.value.needsUpdate = true;
// D: a floor (N, open, ox, oz), lights: [{ x, z, c, i }]. Four points to a cell; walls stop the light.
export function bakeGlow(D, lights) {
  const K = 4, S = D.N * K, a = new Float32Array(S * S * 3), open = (i, j) => i >= 0 && j >= 0 && i < D.N && j < D.N && D.shape[j * D.N + i], c = new THREE.Color(), step = C / K;
  for (const l of lights) {
    c.setHex(l.c).lerp(WHITE, [0, .2, .28, .5, .3, .34][D.site.tier] ?? .2); const R = (l.r || 15) * 1.05, k = (l.i || 16) / 16, lx = (l.x - D.ox) / C, lz = (l.z - D.oz) / C, r = Math.ceil(R / step), ci = Math.floor(lx * K), cj = Math.floor(lz * K);
    for (let j = Math.max(0, cj - r); j <= Math.min(S - 1, cj + r); j++) for (let i = Math.max(0, ci - r); i <= Math.min(S - 1, ci + r); i++) {
      const x = (i + .5) / K, z = (j + .5) / K; if (!open(x | 0, z | 0)) continue; const dx = lx - x, dz = lz - z, d = Math.hypot(dx, dz) * C; if (d > R) continue;
      let seen = 1; const n = Math.ceil(d / 1.6); for (let q = 1; q < n; q++) if (!open(Math.floor(x + dx * q / n), Math.floor(z + dz * q / n))) { seen = .06; break; }
      const f = (1 - d / R) ** 2 * k * seen * 1.25 / (1 + d * .2), o = (j * S + i) * 3; a[o] += c.r * f; a[o + 1] += c.g * f; a[o + 2] += c.b * f;
    }
  }
  const out = new Uint8Array(S * S * 4), solid = (i, j) => !open(i / K | 0, j / K | 0); // the light reaches a little into the walls: their faces stand on the border
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { let n = 0, r = 0, g = 0, b = 0; const own = !solid(i, j); for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const p = i + x, q = j + y; if (own && (x || y) || p < 0 || q < 0 || p >= S || q >= S || solid(p, q)) continue; const o = (q * S + p) * 3; r += a[o]; g += a[o + 1]; b += a[o + 2]; n++; } if (n) { const o = (j * S + i) * 4, e = v => Math.min(255, Math.sqrt(v / n / 3) * 255); out[o] = e(r); out[o + 1] = e(g); out[o + 2] = e(b); } }
  const t = new THREE.DataTexture(out, S, S); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; GLOW.tex.value.dispose(); GLOW.tex.value = t; GLOW.at.value.set(D.ox, D.oz, D.N * C);
  D.lightAt = (x, z, out) => { const i = Math.floor((x - D.ox) / step), j = Math.floor((z - D.oz) / step), o = (j * S + i) * 3; return i < 0 || j < 0 || i >= S || j >= S ? out.setRGB(0, 0, 0) : out.setRGB(a[o], a[o + 1], a[o + 2]); }; // so that the hero and his foes stand in the same light
}
export function lit(m) { // lets a material see the baked light
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (sh, r) => {
    prev.call(m, sh, r); sh.uniforms.uGlow = GLOW.tex; sh.uniforms.uGlowAt = GLOW.at; sh.uniforms.uTime = U.uTime;
    sh.vertexShader = 'varying vec3 vGW;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec4 q = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        q = instanceMatrix * q;
      #endif
      vGW = (modelMatrix * q).xyz; }`);
    sh.fragmentShader = 'uniform sampler2D uGlow; uniform vec3 uGlowAt; uniform float uTime; varying vec3 vGW;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 wn = inverseTransformDirection(normal, viewMatrix); vec2 q = (vGW.xz - uGlowAt.xy) / uGlowAt.z; vec3 a = texture2D(uGlow, q).rgb, b = texture2D(uGlow, q + wn.xz * 1.1 / uGlowAt.z).rgb; a *= a; b *= b;
        totalEmissiveRadiance += diffuseColor.rgb * mix(a, b, .6) * 4.6 * (.74 + .3 * wn.y * sign(2.8 - vGW.y)) * clamp(1.25 - .17 * abs(vGW.y - 2.3), .25, 1.) * (.95 + .05 * sin(uTime * 7. + vGW.x)); }`);
  };
  m.customProgramCacheKey = () => key + 'glow'; return m;
}
const mats = {};
export const litMat = (o = {}) => lit(new THREE.MeshStandardMaterial({ vertexColors: true, ...o })); // for things that hang on these walls
export function cryptMat(tier) { const L = LOOK[tier]; return mats[tier] ||= lit(detail(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: L.rough }), 'rock', { s: .8, bump: .035, amt: .75, leafy: 'leaf', ...(L.env ? { env: L.env } : {}) })); }
// what shines by itself: flames sway, everything else keeps still
export const shine = (k = 4, sway = 0) => mats['g' + k + sway] ||= (() => {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true }); m.color.setScalar(k); if (!sway) return m;
  m.onBeforeCompile = sh => { sh.uniforms.uTime = U.uTime; sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    { float s = 0.;
    #ifdef USE_INSTANCING
      s = instanceMatrix[3].x * 3.1 + instanceMatrix[3].z * 1.7;
    #else
      s = modelMatrix[3].x * 3.1 + modelMatrix[3].z * 1.7;
    #endif
    float h = max(position.y, 0.); transformed.x += (sin(uTime * 9. + s + h * 6.) * .5 + sin(uTime * 14.3 + s * 2.)) * .11 * h; transformed.z += cos(uTime * 11. + s + h * 5.) * .1 * h; transformed.y *= 1. + .16 * sin(uTime * 12. + s); }`); };
  m.customProgramCacheKey = () => 'sway'; return m;
})();

// ---------- pieces ----------
const flat = g => g.index ? g.toNonIndexed() : g;
function front(g, z0 = -.02) { // the half of a block that shows: the rest is inside the wall
  g = flat(g); const p = g.attributes.position.array, out = []; for (let i = 0; i < p.length; i += 9) if (Math.max(p[i + 2], p[i + 5], p[i + 8]) > z0) for (let k = 0; k < 9; k++) out.push(p[i + k]);
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); return o;
}
export function tint(g, hex, top = hex) { // plain colour, or a run from `hex` below to `top` above
  g = flat(g); g.deleteAttribute('uv'); g.computeVertexNormals(); const p = g.attributes.position, a = new Float32Array(p.count * 3), A = new THREE.Color(hex), B = new THREE.Color(top), c = new THREE.Color(); let lo = 1e9, hi = -1e9; for (let i = 0; i < p.count; i++) { lo = Math.min(lo, p.getY(i)); hi = Math.max(hi, p.getY(i)); }
  for (let i = 0; i < p.count; i++) { c.copy(A).lerp(B, (p.getY(i) - lo) / (hi - lo || 1)); a.set([c.r, c.g, c.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
// collects painted stones; `st` lays one block with its middle at x, y, z
export function mason(tier, seed = 1) {
  const L = LOOK[tier], q = mulberry(seed * 7919 + tier * 131), out = [], M = { q, L, out, n: seed * 100,
    pick: () => L.stone[q() * L.stone.length | 0], add: g => { out.push(g); return M; },
    st(w, h, d, x, y, z, o = {}) { const n = M.n++; let g = hewn(w * .985, h * .975, d, n, { cell: o.cell || .55, rough: o.rough ?? 1, taper: o.taper || 0, round: o.round || 0 }); if (o.half) g = front(g); out.push(weather(place(g, x, y, z, o.rx || 0, o.ry || 0, o.rz || 0), o.c ?? M.pick(), { moss: o.moss ?? L.moss, seed: n, y0: o.y0 ?? null })); return M; },
    rock(r, x, y, z, o = {}) { const n = M.n++; out.push(weather(place(cutRock(r, n, { detail: o.detail ?? 1, sq: o.sq ?? .8, cuts: 9 }), x, y, z, 0, q() * 6, 0), o.c ?? M.pick(), { moss: o.moss ?? L.moss, seed: n })); return M; },
    bar(w, h, d, x, y, z, c = IRON, rx = 0, ry = 0, rz = 0) { out.push(weather(place(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz), c, bare)); return M; },
    cyl(a, b, h, x, y, z, c = WOOD, n = 7, rx = 0, ry = 0, rz = 0) { out.push(weather(place(new THREE.CylinderGeometry(a, b, h, n), x, y, z, rx, ry, rz), c, bare)); return M; },
    log(pts, c = WOOD, seg = 6) { const g = flat(limb(pts, c, seg)); g.computeVertexNormals(); out.push(g); return M; },
    skull(x, y, z, s = 1, ry = 0, c = BONE) { const g = [place(new THREE.IcosahedronGeometry(.15, 1).scale(.85, .95, 1.1), 0, .15, 0), place(new THREE.BoxGeometry(.15, .1, .14), 0, .05, .1)].map(e => flat(e)); out.push(weather(place(mergeGeometries(g.map(e => (e.deleteAttribute('uv'), e))).scale(s, s, s), x, y, z, 0, ry), c, bare)); for (const e of [-1, 1]) out.push(tint(place(new THREE.IcosahedronGeometry(.04 * s, 0), x + (Math.cos(ry) * e * .055 + Math.sin(ry) * .145) * s, y + .16 * s, z + (-Math.sin(ry) * e * .055 + Math.cos(ry) * .145) * s), 0x0a0806)); return M; },
    back(w, h, c = L.dark, z = -.02) { out.push(tint(new THREE.PlaneGeometry(w, h).translate(0, h / 2, z), new THREE.Color(c).multiplyScalar(.25).getHex())); return M; },
    done() { const g = mergeGeometries(out.map(e => { const o = flat(e); for (const k in o.attributes) if (!['position', 'normal', 'color'].includes(k)) o.deleteAttribute(k); return o; })); return g; } };
  return M;
}

// ---------- walls: 6 m wide, looking along +z; z = 0 is the border of the cell ----------
const H = 4.75;
function rows(M, y, y1, hs, ls, o = {}) { // courses of blocks from y up to y1
  const { q } = M; let odd = 0; while (y < y1 - .1) { let h = hs[0] + q() * (hs[1] - hs[0]); if (y1 - y - h < hs[0] * .6) h = y1 - y; let x = -3, k = 0; while (x < 2.95) { let l = ls[0] + q() * (ls[1] - ls[0]); if (!k++ && odd % 2) l *= .55; if (3 - x - l < ls[0] * .5) l = 3 - x; M.st(l, h, .62, x + l / 2, y + h / 2, -.08 + (q() - .5) * (o.deep ?? .16), { half: 1, y0: 0, rz: (q() - .5) * (o.rz ?? .03), ...o }); x += l; } y += h; odd++; }
}
const WALLS = {
  field(M, v, y0, y1) { // round field stones; every other panel leans on tall slabs
    if (v % 2 && !y0) { const x0 = v === 1 ? -1.6 : .9; for (const x of [x0 - .75, x0 + .75]) M.st(1.35, 3.1, .85, x, 1.5, -.05, { half: 1, y0: 0, taper: .08, round: .15, rz: (M.q() - .5) * .05 }); rows(M, 0, 3, [.42, .7], [.6, 1.25], {}); rows(M, 3, y1, [.4, .55], [.9, 1.8]); } else rows(M, y0, y1, [.42, .72], [.6, 1.5]);
  },
  slab(M, v, y0, y1) { // tall narrow slabs, a carved frieze above, sometimes a niche with bones
    const top = Math.min(3.2, y1); if (y0) return rows(M, y0, y1, [.5, .8], [1, 2]);
    rows(M, 0, .4, [.4, .4], [1.2, 2], { deep: .02, c: M.L.stone[1] }); const niche = v === 2;
    for (let i = 0; i < 6; i++) if (!niche || i < 1 || i > 4) M.st(.98, top - .4, .6, -2.5 + i, .4 + (top - .4) / 2, -.1 + M.q() * .14, { half: 1, y0: 0, rough: .8, rz: (M.q() - .5) * .02 });
    if (niche) { for (const y of [.5, 1.45, 2.4, 3.1]) M.st(4, .16, .7, 0, y, .02, { half: 1 }); for (const x of [-.7, .7]) M.st(.24, 2.6, .6, x * 1, 1.8, -.02, { half: 1 }); for (const y of [.6, 1.54, 2.48]) for (let k = 0; k < 6; k++) if (M.q() < .75) M.skull(-1.75 + k * .7 + (M.q() - .5) * .2, y - .02, .1, 1 + M.q() * .25, (M.q() - .5) * .9); }
    M.st(6, .42, .8, 0, top + .2, -.02, { half: 1, rough: .5, cell: .8, c: M.L.stone[2] }); for (let i = 0; i < 9; i++) M.st(.2, .2, .1, -2.66 + i * .665, top + .2, .42, { half: 1, rz: .785, rough: .4, c: M.L.stone[1] }); rows(M, top + .4, y1, [.45, .55], [1.2, 2.2]);
  },
  ashlar(M, v, y0, y1) { // big square blocks, green up to the old water line, some washed out
    if (v === 2 && !y0) { for (const s of [-1, 1]) for (let i = 0; i < 3; i++) M.st(.8, .95, .95, s * 2.45, .48 + i * .95, 0, { half: 1, y0: 0 }); M.st(5.9, .6, 1, 0, 3.1, 0, { half: 1 }); rows(M, 0, 2.85, [.9, .95], [1.4, 2.1], { deep: .02, c: M.L.stone[1] }); rows(M, 3.4, y1, [.6, .7], [1.4, 2.4]); }
    else rows(M, y0, y1, [.86, 1], [1.3, 2.2], { deep: .1, rough: .7, rz: .008 });
  },
  ice(M, v, y0, y1) { // pale blocks under curtains of ice, snow on the ledges
    rows(M, y0, y1, [.7, 1.05], [1, 2.1], { deep: .2, rough: 1.2 }); if (y0) return; const { q } = M;
    for (let i = 0; i < 2 + v % 2 * 3; i++) { const x = -2.4 + q() * 4.8, w = .3 + q() * .45, h = 1.6 + q() * 2.6, g = new THREE.CylinderGeometry(w, w * .25, h, 7, 3); const p = g.attributes.position; for (let k = 0; k < p.count; k++) p.setX(k, p.getX(k) + Math.sin(p.getY(k) * 4 + i) * .08); M.add(tint(front(place(g, x, y1 - h / 2, .02).scale(1, 1, .8), .05), 0x8fd2f0, 0xc4ecfb)); }
    for (let i = 0; i < 4; i++) M.add(tint(place(cutRock(.45 + q() * .4, i + v * 9, { detail: 1, sq: .35 }), -2.6 + i * 1.7 + q() * .5, .02, .12), 0xb9cbdc, SNOW));
  },
  basalt(M, v, y0, y1) { // six-sided columns of cooled lava
    const { q } = M; for (let i = 0, x = -3; x < 3.05; i++) { const r = .3 + q() * .16, h = y0 ? y1 - y0 : i % 3 === 1 && v % 2 ? 1.3 + q() * 1.8 : H + .1, g = new THREE.CylinderGeometry(r, r * 1.04, h, 6, Math.max(1, Math.round(h / 1.3))), p = g.attributes.position; for (let k = 0; k < p.count; k++) p.setY(k, p.getY(k) + Math.sin(p.getX(k) * 9 + i) * .06); place(g, x, y0 + h / 2, -.06 + q() * .16 - (h < H ? -.1 : 0), 0, q() * .5, (q() - .5) * .03); M.add(weather(front(g, -.1), M.pick(), { moss: -9, seed: M.n++, y0: 0 })); x += r * 1.72; }
    if (v % 2 && !y0) rows(M, 0, y1, [.7, 1.2], [.8, 1.7], { deep: 0, c: M.L.dark });
  },
};
const n2 = (x, y) => { const h = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); }, X = Math.floor(x), Y = Math.floor(y), f = x - X, g = y - Y, s = t => t * t * (3 - 2 * t), a = h(X, Y) + (h(X + 1, Y) - h(X, Y)) * s(f), b = h(X, Y + 1) + (h(X + 1, Y + 1) - h(X, Y + 1)) * s(f); return a + (b - a) * s(g); };
// living rock for the caves; its edges always meet the next panel
const deepen = (g, axis, lo, hi) => { const p = g.attributes.position.array, c = g.attributes.color.array; for (let i = 0; i < p.length; i += 9) { const k = .5 + .65 * Math.max(0, Math.min(1, ((p[i + axis] + p[i + 3 + axis] + p[i + 6 + axis]) / 3 - lo) / (hi - lo))); for (let j = 0; j < 9; j++) c[i + j] *= k; } return g; }; // hollows are darker
function crag(M, w, h, nx, ny, amp, seed) {
  const g = new THREE.PlaneGeometry(w, h, nx, ny), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), e = Math.min(1, (w / 2 - Math.abs(x)) / 1.1), f = Math.min(1, (h / 2 - Math.abs(y)) / .9), k = n2(x * .7 + seed * 9, y * .6) * .7 + n2(x * 1.7 + seed, y * 1.7 + 5) * .45, z = amp * (.35 + (k - .35) * Math.min(e, f)); p.setXYZ(i, x + (e > .3 ? (n2(x * 3, y * 3 + seed) - .5) * .35 : 0), y + (f > .3 ? (n2(x * 3 + 7, y * 3) - .5) * .35 : 0), z); }
  return g;
}
function wall(tier, v, rough, tall) {
  const M = mason(tier, v * 17 + (rough ? 400 : 0) + (tall ? 900 : 0)), L = M.L;
  if (rough) { M.add(deepen(weather(crag(M, 6.05, 5.6, 11, 10, .9, v + 1).translate(0, 2.7, -.12), L.stone[v % 3], { moss: L.moss, seed: v + 5, y0: 0 }), 2, 0, .6)); for (let i = 0; i < 4; i++) M.rock(.28 + M.q() * .38, -2.5 + i * 1.6 + M.q() * .6, .08, .18 + M.q() * .15); if (tier === 4) for (let i = 0; i < 3; i++) M.add(tint(place(cutRock(.5, i + v * 9, { detail: 1, sq: .3 }), -2 + i * 2, .02, .2), 0xb9cbdc, SNOW)); }
  else { WALLS[L.wall](M, v, tall ? H - .15 : 0, tall ? 7.6 : H); if (tall) M.add(tint(new THREE.PlaneGeometry(6.1, 3).translate(0, H + 1.4, -.02), 0x0a0908)); else M.back(6.1, 5.2); }
  return M.done();
}
function pier(tier, rough, tall) { // where two walls turn a corner into the room
  const M = mason(tier, 71 + (rough ? 5 : 0)), L = M.L, top = tall ? 7.6 : rough ? 5.4 : H;
  if (rough) M.st(.95, top, .95, 0, top / 2, 0, { rough: 2.4, cell: .6, y0: 0 }); else if (L.wall === 'basalt') M.cyl(.52, .56, top, 0, top / 2, 0, L.stone[0], 6);
  else { let y = 0, i = 0; while (y < top - .1) { const h = Math.min(top - y, .62 + M.q() * .3); M.st(i % 2 ? .86 : .74, h, i % 2 ? .74 : .86, 0, y + h / 2, 0, { y0: 0, rough: .6 }); y += h; i++; } } return M.done();
}
function ceiling(tier, v, rough) { // looks down from y = 0
  const M = mason(tier, 33 + v * 7 + (rough ? 3 : 0)), L = M.L, d = new THREE.Color(L.stone[1]).multiplyScalar(.72).getHex();
  if (rough) M.add(deepen(weather(crag(M, 6.05, 6.05, 8, 8, 1.3, v + 20).rotateX(Math.PI / 2).translate(0, .35, 0), d, { moss: -9, seed: v }), 1, .3, -.6));
  else { let z = -3; while (z < 2.95) { let w = .95 + M.q() * .75; if (3 - z - w < .6) w = 3 - z; const g = hewn(6.04, .5, w * .985, M.n++, { cell: .8 }), y = .2 + M.q() * .1; M.add(weather(front(g.rotateX(Math.PI / 2), -.1).rotateX(-Math.PI / 2).rotateX(Math.PI).translate(0, y, z + w / 2), d, { moss: -9, seed: M.n })); z += w; } M.add(tint(new THREE.PlaneGeometry(6, 6).rotateX(Math.PI / 2).translate(0, .3, 0), 0x050505)); }
  return M.done();
}
function floor(tier, v, rough) { // flags with worn edges; what grows or flows shows between them
  const M = mason(tier, 51 + v * 5), L = M.L, q = M.q, n = rough ? 6 : 5, G = [], s = C / n;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) G.push([-3 + i * s + (i % n ? (q() - .5) * s * .5 : 0), -3 + j * s + (j % n ? (q() - .5) * s * .5 : 0)]);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    if (q() < (rough ? .4 : .03)) continue; const k = [G[j * (n + 1) + i], G[j * (n + 1) + i + 1], G[(j + 1) * (n + 1) + i + 1], G[(j + 1) * (n + 1) + i]], cx = k.reduce((a, p) => a + p[0], 0) / 4, cz = k.reduce((a, p) => a + p[1], 0) / 4, y = -.035 + q() * .055, P = [], t = k.map(([x, z]) => { const w = Math.hypot(x - cx, z - cz), f = 1 - (.035 + q() * .05) / w; return [cx + (x - cx) * f, cz + (z - cz) * f]; }), c = [cx + (q() - .5) * .3, y + .015, cz + (q() - .5) * .3];
    for (let a = 0; a < 4; a++) { const [x, z] = t[a], [X, Z] = t[(a + 1) % 4], o = (u, w) => [cx + (u - cx) * 1.06, -.12, cz + (w - cz) * 1.06]; P.push(...c, X, y, Z, x, y, z, x, y, z, X, y, Z, ...o(X, Z), x, y, z, ...o(X, Z), ...o(x, z)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); M.add(weather(g, new THREE.Color(L.floor).multiplyScalar(.8 + q() * .34).getHex(), { moss: -9, seed: M.n++ }));
  }
  const b = new THREE.PlaneGeometry(6, 6, 6, 6).rotateX(-Math.PI / 2), p = b.attributes.position; for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) < 2.9 && Math.abs(p.getZ(i)) < 2.9) p.setY(i, (q() - .5) * (rough ? .05 : .03)); b.translate(0, -.06, 0); M.add(weather(b, rough ? new THREE.Color(L.gap).lerp(new THREE.Color(L.floor), .4).getHex() : L.gap, { moss: L.moss > .5 ? .25 : -9, seed: v + 3 }));
  if (rough || tier === 5) for (let i = 0; i < 5; i++) M.rock(.07 + q() * .1, (q() - .5) * 5.4, 0, (q() - .5) * 5.4, { detail: 0 }); return M.done();
}

// ---------- props ----------
const tongue = (r, h, a, b, seed = 0) => { const P = [[0, 0], [.75, .1], [1, .28], [.72, .55], [.34, .8], [0, 1]].map(([x, y]) => new THREE.Vector2(x * r + 1e-4, y * h)), g = flat(new THREE.LatheGeometry(P, 7)); g.rotateY(seed); g.deleteAttribute('uv'); return tint(g, a, b); };
// a fire of several tongues: white and yellow within, the land's colour outside
export function flame(s = 1, hex = 0xff8a2c) { const c = new THREE.Color(hex), hot = c.clone().lerp(new THREE.Color(0xffe08a), .4).getHex(), end = c.clone().multiplyScalar(.4).getHex(); return mergeGeometries([tongue(.15 * s, .62 * s, hot, end), ...[0, 2.1, 4.2].map((a, i) => place(tongue(.1 * s, (.34 + i * .06) * s, hex, end, i), Math.cos(a) * .1 * s, -.02, Math.sin(a) * .1 * s))]); }
const LAMPS = { // [the holder, what shines], looking along +z from the wall; y = 0 is the fire
  torch(M, c) { M.bar(.3, .5, .08, 0, -.55, -.32).bar(.1, .1, .4, 0, -.42, -.16).cyl(.05, .035, .85, 0, -.42, .02, WOOD, 6, .2).cyl(.085, .06, .2, 0, -.05, .06, IRON, 7); return place(flame(1, c), 0, .04, .07); },
  candle(M, c) { M.st(.9, .16, .45, 0, -.42, -.2, { moss: -9 }).skull(.18, -.34, -.12, 1.15, .3); const f = []; for (const [x, z, h] of [[-.28, -.12, .34], [-.1, -.2, .22], [-.36, -.28, .18], [.36, -.26, .26]]) { M.cyl(.045, .06, h, x, -.34 + h / 2, z, 0xd8cda4, 7); f.push(place(tongue(.035, .17, 0xfff0b0, c), x, -.34 + h, z)); } return mergeGeometries(f); },
  bowl(M, c) { M.bar(.08, .08, .5, 0, .55, -.15).bar(.3, .5, .08, 0, .5, -.4); for (const a of [0, 2.1, 4.2]) M.cyl(.012, .012, .62, Math.cos(a) * .13, .25, .06 + Math.sin(a) * .13, IRON, 4, Math.sin(a) * .4, 0, -Math.cos(a) * .4); M.cyl(.27, .12, .18, 0, -.08, .06, 0x5a6a4c, 9); return place(flame(.8, c), 0, 0, .06); },
  crystal(M, c) { M.rock(.3, 0, -.55, -.25, { moss: -9 }); const g = []; for (const [x, y, h, r, rz, rx] of [[0, -.1, .95, .13, .05, .25], [-.18, -.25, .62, .1, .5, .3], [.2, -.22, .7, .1, -.45, .35], [.05, -.35, .45, .08, -.1, .9]]) { const e = new THREE.CylinderGeometry(.02, r, h, 5); g.push(tint(place(e.translate(0, h / 2, 0), x, y - .25, -.2, rx, 0, rz), 0x2a7ab8, 0xbfeeff)); } return mergeGeometries(g); },
  basket(M, c) { M.bar(.26, .5, .08, 0, -.4, -.36).bar(.08, .08, .5, 0, -.3, -.12); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; M.bar(.03, .42, .03, Math.cos(a) * .2, -.06, .1 + Math.sin(a) * .2, IRON, Math.sin(a) * .2, 0, -Math.cos(a) * .2); } M.cyl(.17, .12, .06, 0, -.24, .1, IRON, 8).cyl(.25, .25, .04, 0, .12, .1, IRON, 9); for (let i = 0; i < 5; i++) M.rock(.09, Math.cos(i * 1.3) * .09, -.1, .1 + Math.sin(i * 1.3) * .09, { c: 0x1a1412, detail: 0 }); return place(flame(1.15, c), 0, -.05, .1); },
};
const PROPS = {
  bones(M) { M.skull(0, 0, 0, 1.1, .6); for (let i = 0; i < 6; i++) { const a = i * 1.3, r = .25 + M.q() * .35; M.cyl(.022, .03, .42, Math.cos(a) * r, .05, Math.sin(a) * r, BONE, 5, Math.PI / 2, 0, a * 1.7); } M.skull(.42, 0, .12, .95, -1); },
  urns(M) { for (const [x, z, s, c] of [[0, 0, 1, 0x8a5a3a], [.52, .2, .75, 0x6e4a34], [-.2, .5, .6, 0x9a7048]]) M.add(weather(place(new THREE.LatheGeometry([[.13, 0], [.26, .16], [.3, .36], [.2, .56], [.11, .64], [.16, .72]].map(p => new THREE.Vector2(p[0] * s, p[1] * s)), 9), x, 0, z), c, bare)); M.bar(.2, .03, .24, -.62, .02, .1, 0x6e4a34, .2, .5, .1); },
  rubble(M) { for (let i = 0; i < 6; i++) { const r = .12 + M.q() * .26, a = i * 1.2; M.rock(r, Math.cos(a) * i * .13, r * .4, Math.sin(a) * i * .12); } M.st(.7, .34, .42, .5, .16, -.3, { ry: .6, rz: .1 }); },
  coffin(M) { M.st(2.1, .72, .95, 0, .36, 0, { rough: .6 }).st(2.25, .2, 1.1, .12, .84, .06, { ry: .1, rz: .02, rough: .7, c: M.L.stone[2] }); for (const x of [-.7, 0, .7]) M.st(.12, .5, .06, x, .38, .49, { rough: .3, c: M.L.stone[1] }); },
  roots(M) { const { q } = M; for (let i = 0; i < 5; i++) { const x = -1.1 + i * .55, l = 1 + q() * 2.2, z = .32 + q() * .2; M.log([[x, .4, z - .3, .11], [x + .1, -.2, z, .085], [x + (q() - .5) * .5, -l * .55, z + .04, .06], [x + (q() - .5) * .8, -l, z + .02, .02]], 0x54412c); } for (let i = 0; i < 4; i++) { const l = .7 + q() * 1.1, g = new THREE.PlaneGeometry(.36, l, 2, 4), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const t = .5 - p.getY(k) / l; p.setX(k, p.getX(k) * (1 - t * t) + Math.sin(t * 5 + i) * .07); p.setZ(k, Math.sin(t * 4 + i * 2) * .06); } M.add(place(tint(g, 0x33481f, 0x526b30), -1.1 + i * .72, .05 - l / 2, .42, .05, (q() - .5) * .8)); } },
  shrooms(M) { for (let i = 0; i < 7; i++) { const a = i * 2.4, r = i * .07, h = .1 + M.q() * .16; M.cyl(.02, .03, h, Math.cos(a) * r, h / 2, Math.sin(a) * r, 0xd8cfae, 5); M.add(weather(place(new THREE.SphereGeometry(.07 + M.q() * .06, 7, 4, 0, 6.3, 0, 1.6).scale(1, .7, 1), Math.cos(a) * r, h - .02, Math.sin(a) * r), 0xb0572c, bare)); } },
  cocoon(M) { M.cyl(.008, .008, .7, 0, -.2, 0, 0xcfcabd, 4); const g = new THREE.IcosahedronGeometry(.34, 2).scale(1, 2.3, .95), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1 + Math.sin(y * 26) * .06; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } M.add(weather(place(g.scale(.85, .85, .85), 0, -1.15, 0, .06), 0xc9c4b4, bare)); },
  icicles(M) { for (let i = 0; i < 9; i++) { const l = .5 + M.q() * 1.4; M.add(tint(place(new THREE.ConeGeometry(.07 + M.q() * .08, l, 5).rotateX(Math.PI), (M.q() - .5) * 2.6, .25 - l / 2, (M.q() - .5) * 2.2), 0xd6f3ff, 0x8cc6e6)); } },
  drift(M) { for (let i = 0; i < 4; i++) M.add(tint(place(cutRock(.8 + M.q() * .5, i + 3, { detail: 1, sq: .22 }), (i - 1.5) * .8, .0, M.q() * .5), 0xb2c6d9, SNOW)); },
  shards(M) { for (let i = 0; i < 6; i++) { const a = i * 1.05, h = .4 + M.q() * 1; M.add(weather(place(new THREE.CylinderGeometry(.02, .2, h, 5), Math.cos(a) * .4, h * .4, Math.sin(a) * .35, Math.sin(a) * .5, 0, -Math.cos(a) * .5), M.pick(), bare)); } },
  reeds(M) { for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .06 * i; M.add(place(tint(new THREE.PlaneGeometry(.06, .7 + M.q() * .7, 1, 2).translate(0, .4, 0), 0x24402c, 0x6f8a45), Math.cos(a) * r, 0, Math.sin(a) * r, (M.q() - .5) * .5, a)); } },
};
const LITTER = { 1: ['rubble', 'urns', 'bones', 'shrooms'], 2: ['bones', 'urns', 'coffin', 'bones'], 3: ['urns', 'reeds', 'rubble', 'reeds'], 4: ['drift', 'rubble', 'drift', 'bones'], 5: ['shards', 'rubble', 'bones', 'shards'] }, HANG = { 1: 'roots', 2: 'cocoon', 4: 'icicles' };
// a frame at the mouth of a passage; the old mine is propped with timber
function frame(tier, timber) {
  const M = mason(tier, 91);
  if (timber) { for (const s of [-1, 1]) M.log([[s * 2.62, -.1, 0, .2], [s * 2.55, 2, 0, .18], [s * 2.5, 4, 0, .17]], WOOD, 7).log([[s * 2.5, 3, 0, .1], [s * 1.7, 3.85, 0, .1]], WOOD2, 6); M.log([[-3, 3.98, 0, .2], [0, 3.9, 0, .19], [3, 3.98, 0, .2]], WOOD2, 7); }
  else if (LOOK[tier].wall === 'basalt') { for (const s of [-1, 1]) M.cyl(.42, .5, 4.7, s * 2.6, 2.35, 0, LOOK[tier].stone[0], 6); M.st(6, .75, 1, 0, 4.25, 0, { rough: 1.4 }); }
  else { for (const s of [-1, 1]) M.st(.75, 3.7, .85, s * 2.62, 1.85, 0, { taper: .06, y0: 0, rz: s * -.02 }); M.st(6.1, .72, 1.02, 0, 3.98, 0, { cell: .7 }); }
  return M.done();
}
function column(tier, top) { const M = mason(tier, 61), L = M.L; if (L.wall === 'basalt') { M.cyl(.46, .5, top, 0, top / 2, 0, L.stone[0], 6); for (const a of [.5, 2.6, 4.4]) M.cyl(.24, .28, top * (.3 + a * .08), Math.cos(a) * .42, top * (.15 + a * .04), Math.sin(a) * .42, L.stone[2], 6); }
  else { M.st(1.08, .34, 1.08, 0, .17, 0, { y0: 0 }); const n = Math.round((top - .7) / 1.1), h = (top - .7) / n; for (let i = 0; i < n; i++) M.st(.84 - i * .02, h, .84 - i * .02, 0, .34 + h * (i + .5), 0, { round: 0, ry: (M.q() - .5) * .12, y0: 0, rough: .55 }); M.st(1.15, .38, 1.15, 0, top - .18, 0, {}); } return M.done(); }
// the way up: a doorway in the wall, steps and daylight behind it. Looks along +z, z = 0 is the wall.
export function portal(tier, seed = 5) {
  const M = mason(tier, seed); for (const s of [-1, 1]) { M.st(.85, 3.3, .95, s * 1.5, 1.6, .12, { taper: .08, rz: s * .03, y0: 0 }); for (let i = 0; i < 3; i++) M.st(.6, 1.2, 1.15, s * 1.42, 2 + i * .1, -.75 - i * 1.05, {}); } M.st(4.2, .75, 1.15, 0, 3.6, .1, {}).st(3.2, .5, 3.4, 0, 3.9, -1.9, {});
  for (const s of [-1, 1]) for (let i = 0, y = 0; i < 7; i++) { const h = i < 6 ? .62 + (i % 2) * .1 : 4.75 - y; M.st(1.25, h, .7, s * 2.42, y + h / 2, -.12, { half: 1, y0: 0 }); y += h; } M.st(3.4, .85, .6, 0, 4.35, -.15, { half: 1 }); // the wall around it
  for (let i = 0; i < 6; i++) M.st(2.3, .34, .62, 0, .1 + i * .3, -.05 - i * .52, { rough: .7, c: LOOK[tier].floor, moss: .2 }); M.st(2.5, .16, .8, 0, .03, .55, { rough: .6, c: LOOK[tier].floor });
  const day = tint(new THREE.PlaneGeometry(2.3, 2.4).translate(0, 3, -3.1), 0xdfeeff, 0x9cc4ee); return [M.done(), day];
}
let webTex = null, webMat = null;
function web() { if (!webTex) { const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'), q = mulberry(8); c.strokeStyle = 'rgba(232,230,218,.85)'; c.lineWidth = 1.6; const A = [0, .22, .46, .7, .95, 1.2, 1.4, 1.57]; for (const a of A) { c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * 250, Math.sin(a) * 250); c.stroke(); } for (let r = 26; r < 235; r += 17 + q() * 9) { c.beginPath(); A.forEach((a, i) => { const k = r * (1 + (q() - .5) * .08), x = Math.cos(a) * k, y = Math.sin(a) * k; if (!i) return c.moveTo(x, y); const m = (A[i - 1] + a) / 2; c.quadraticCurveTo(Math.cos(m) * k * .88, Math.sin(m) * k * .88, x, y); }); c.stroke(); } webTex = new THREE.CanvasTexture(cv); webTex.colorSpace = THREE.SRGBColorSpace; webTex.anisotropy = 4; webMat = new THREE.MeshStandardMaterial({ map: webTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 1, emissive: 0x8a8678, emissiveMap: webTex, emissiveIntensity: .22 }); } return webMat; }
let poolMat = null; const pool = () => poolMat ||= detail(new THREE.MeshStandardMaterial({ color: 0x1c5a4c, roughness: .06, metalness: .1, transparent: true, opacity: .78, depthWrite: false }), 'skin', { s: .3, bump: .01, env: 1.6 });

const cache = {}; // panels are carved on first use and kept
export function stock(key, make) { const g = cache[key] ||= make(); g.userData.shared = true; return g; }
export class Heap { // instances waiting for their mesh
  constructor(group) { this.group = group; this.by = new Map(); }
  put(key, make, mat, x, y, z, ry = 0, s = 1, shade = 1, sy = s) { let l = this.by.get(key); if (!l) this.by.set(key, l = { make, mat, m: [], c: [] }); l.m.push(new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), ry), new V3(s, sy, s))); l.c.push(shade); }
  // returns cull(camera): only the pieces in view and in reach of the fog are drawn
  build() {
    const c = new THREE.Color(), all = []; for (const [k, l] of this.by) { const n = l.m.length, o = new THREE.InstancedMesh(stock(k, l.make), l.mat, n), C3 = new Float32Array(n * 3), M4 = new Float32Array(n * 16); l.m.forEach((m, i) => { m.toArray(M4, i * 16); c.setRGB(l.c[i], l.c[i], l.c[i] * (.97 + (i * 7 % 5) * .015)).toArray(C3, i * 3); o.setMatrixAt(i, m); o.setColorAt(i, c); }); o.frustumCulled = false; this.group.add(o); all.push({ o, n, M4, C3, was: null }); } this.by.clear();
    const f = new THREE.Frustum(), pm = new THREE.Matrix4(), s = new THREE.Sphere(new V3(), 6.2);
    return cam => {
      cam.updateMatrixWorld(); f.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const p = cam.position;
      for (const a of all) { let k = 0, key = 0; const A = a.o.instanceMatrix.array, B = a.o.instanceColor.array; for (let i = 0; i < a.n; i++) { const x = a.M4[i * 16 + 12], z = a.M4[i * 16 + 14]; s.center.set(x, 2.6, z); if ((x - p.x) ** 2 + (z - p.z) ** 2 > 4300 || !f.intersectsSphere(s)) continue; key = (key * 31 + i + 1) | 0; for (let q = 0; q < 16; q++) A[k * 16 + q] = a.M4[i * 16 + q]; B[k * 3] = a.C3[i * 3]; B[k * 3 + 1] = a.C3[i * 3 + 1]; B[k * 3 + 2] = a.C3[i * 3 + 2]; k++; }
        if (key !== a.was) { a.was = key; a.o.instanceMatrix.needsUpdate = a.o.instanceColor.needsUpdate = true; } a.o.count = k; a.o.visible = k > 0; }
    };
  }
}
export const mesh = (geo, mat, x = 0, y = 0, z = 0, ry = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.y = ry; return o; };

// The whole floor. F: { group, tier, style, N, at, ox, oz, rooms, posts, tall: Set of cells, timber, dark, doors: walls left out [i, j, di, dj] }, q: own random numbers.
// Returns the lamps on the walls.
export function layStone(F, q) {
  const { group, tier, N, at, ox, oz, tall } = F, L = LOOK[tier], mat = cryptMat(tier), heap = new Heap(group), rough = F.style === 'cave', R = rough ? 'r' : 'm', K = k => tier + R + k, top = rough ? 4.95 : 4.6, lamps = [], cx = i => ox + (i + .5) * C, cz = j => oz + (j + .5) * C, dim = () => .84 + q() * .3, isTall = (i, j) => tall?.has(j * N + i), skip = new Set((F.doors || []).map(d => d.join())), bulky = []; // bulky: [x, z, half width, half depth] of what the camera must not enter
  const lamp = (x, z, ry, y = 2.6) => { const fx = Math.sin(ry), fz = Math.cos(ry); heap.put(tier + 'lamp', () => { const M = mason(tier, 5); LAMPS[L.lamp](M, L.c); return M.done(); }, mat, x + fx * .52, y, z + fz * .52, ry); if (F.dark) return; heap.put(tier + 'fire', () => LAMPS[L.lamp](mason(tier, 5), L.c), shine(L.lamp === 'crystal' ? 1.7 : 2.6, L.lamp === 'crystal' ? 0 : 1), x + fx * .52, y, z + fz * .52, ry); lamps.push({ x: x + fx * .95, y: y + .25, z: z + fz * .95, c: L.c }); };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (!at(i, j)) continue; const x = cx(i), z = cz(j), T = isTall(i, j), v = q() * 3 | 0;
    heap.put(K('floor' + v), () => floor(tier, v, rough), mat, x, 0, z, (q() * 4 | 0) * Math.PI / 2, 1, dim());
    heap.put(K('ceil' + v % 2), () => ceiling(tier, v % 2, rough), mat, x, T ? 7.35 : top, z, F.style === 'crypt' || rough ? 0 : (q() * 2 | 0) * Math.PI / 2, 1, dim());
    for (const [di, dj, ry] of [[1, 0, -Math.PI / 2], [-1, 0, Math.PI / 2], [0, 1, Math.PI], [0, -1, 0]]) {
      const wx = x + di * 3, wz = z + dj * 3, fx = Math.sin(ry), fz = Math.cos(ry), inside = at(i + di, j + dj);
      if (T && !isTall(i + di, j + dj)) heap.put(K('high'), () => wall(tier, 0, false, true), mat, wx, 0, wz, ry, 1, dim());
      if (inside || skip.has([i, j, di, dj].join())) continue;
      const w = q() * 4 | 0; heap.put(K('wall' + w), () => wall(tier, w, rough), mat, wx, 0, wz, ry, 1, dim());
      const along = (q() - .5) * 3.4, px = wx + fz * along, pz = wz - fx * along, deep = L.wall === 'slab' && w === 2 && !rough; // nothing stands before a niche
      if (!deep && q() < (F.style === 'crypt' ? .36 : .28)) lamp(wx, wz, ry);
      else if (q() < .42 && !deep) { const k = LITTER[tier][q() * 4 | 0], off = k === 'coffin' ? .95 : .75; heap.put(tier + k, () => { const M = mason(tier, 15); PROPS[k](M); return M.done(); }, mat, px + fx * off, 0, pz + fz * off, ry + (k === 'coffin' ? 0 : q() * 6), .85 + q() * .3, dim()); }
      if (tier === 1 && q() < .34) heap.put('1roots', () => { const M = mason(1, 15); PROPS.roots(M); return M.done(); }, mat, px, top - .15, pz, ry, .8 + q() * .5, 1);
    }
    if (tier === 3 && q() < .5) heap.put('3pool', () => { const g = new THREE.CircleGeometry(1.5, 22), p = g.attributes.position; for (let k = 1; k < p.count; k++) { const a = Math.atan2(p.getY(k), p.getX(k)), r = 1 + Math.sin(a * 3 + 1) * .16 + Math.sin(a * 5) * .1; p.setXY(k, p.getX(k) * r, p.getY(k) * r); } return g.rotateX(-Math.PI / 2); }, pool(), x + (q() - .5) * 2, .028, z + (q() - .5) * 2, q() * 6, .8 + q() * .9);
    if (HANG[tier] && tier !== 1 && q() < (tier === 4 ? .4 : .16)) heap.put(tier + 'hang', () => { const M = mason(tier, 15); PROPS[HANG[tier]](M); return M.done(); }, mat, x + (q() < .5 ? -1 : 1) * (1.4 + q() * .7), (T ? 7.35 : top), z + (q() - .5) * 4, q() * 6, .8 + q() * .4);
    if (tier === 5 && F.style !== 'forge' && q() < .32) { const a = q() * 3, s = .8 + q() * .5; heap.put('5crack', () => { const w = mulberry(4), P = []; let y = -2.2, X = 0, W = .02; while (y < 2.2) { const Y = y + .3 + w() * .3, x2 = X + (w() - .5) * .55, W2 = Y > 2 ? .01 : .02 + w() * .06; P.push(X - W, 0, y, x2 + W2, 0, Y, X + W, 0, y, X - W, 0, y, x2 - W2, 0, Y, x2 + W2, 0, Y); y = Y; X = x2; W = W2; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); return tint(g, 0xff5a14); }, shine(1.5), x + (q() - .5), .035, z + (q() - .5), a, s); lamps.push({ x, y: .4, z, c: 0xff4a10, i: 6, r: 9, low: true }); }
  }
  // no room is left without light: at least one lamp for every five cells, well apart
  for (const r of F.rooms) { if (r.start) continue; const x0 = ox + r.i * C, z0 = oz + r.j * C, X = x0 + r.w * C, Z = z0 + r.h * C, here = () => lamps.filter(l => !l.low && l.x > x0 && l.x < X && l.z > z0 && l.z < Z), spots = [];
    for (let b = 0; b < r.h; b++) for (let a = 0; a < r.w; a++) for (const [di, dj, ry] of [[0, -1, 0], [-1, 0, Math.PI / 2], [1, 0, -Math.PI / 2], [0, 1, Math.PI]]) { const i = r.i + a, j = r.j + b; if (at(i, j) && !at(i + di, j + dj) && !skip.has([i, j, di, dj].join())) spots.push([cx(i) + di * 3, cz(j) + dj * 3, ry, q()]); }
    for (const [x, z, ry] of spots.sort((a, b) => a[3] - b[3])) { const l = here(); if (l.length >= Math.ceil(r.w * r.h / 5)) break; if (!F.dark && l.some(o => Math.hypot(o.x - x, o.z - z) < 6)) continue; if (F.dark) break; lamp(x, z, ry); } }
  // corners: a pier where a wall turns, cobwebs where two walls meet
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const o = [at(i - 1, j - 1), at(i, j - 1), at(i - 1, j), at(i, j)].map(Boolean), n = o.filter(Boolean).length, x = ox + i * C, z = oz + j * C, hi = [isTall(i - 1, j - 1), isTall(i, j - 1), isTall(i - 1, j), isTall(i, j)].some(Boolean);
    if (n === 3 || n === 2 && o[0] === o[3]) bulky.push([x, z, .5, .5]), heap.put(K(hi ? 'pierT' : 'pier'), () => pier(tier, rough, hi), mat, x, 0, z, (q() * 4 | 0) * Math.PI / 2, 1, dim());
    if (n === 1 && tier === 2 && q() < .6) { const k = o.indexOf(true), a = [Math.PI, Math.PI / 2, -Math.PI / 2, 0][k]; heap.put('2web', () => new THREE.PlaneGeometry(2.6, 2.6).translate(1.3, -1.3, 0).rotateY(-Math.PI / 4), web(), x + (k % 2 ? .3 : -.3), top - .02, z + (k > 1 ? .3 : -.3), a, .8 + q() * .5); }
  }
  for (const [x, z, h] of F.posts) heap.put(tier + 'col' + (h || ''), () => column(tier, h || 4.6), mat, x, 0, z, 0, 1, dim());
  // frames where a passage meets a room
  if (!rough) for (const r of F.rooms) if (r.w * r.h >= 4) for (const [a, b, di, dj] of [...Array(r.w).keys()].flatMap(a => [[r.i + a, r.j, 0, -1], [r.i + a, r.j + r.h - 1, 0, 1]]).concat([...Array(r.h).keys()].flatMap(b => [[r.i, r.j + b, -1, 0], [r.i + r.w - 1, r.j + b, 1, 0]]))) {
    const X = a + di, Z = b + dj; if (!at(a, b) || !at(X, Z) || at(X + dj, Z + di) || at(X - dj, Z - di)) continue; for (const s of [-2.62, 2.62]) bulky.push([cx(a) + di * 3 + (di ? 0 : s), cz(b) + dj * 3 + (di ? s : 0), .45, .45]); heap.put(tier + 'frame' + (F.timber ? 'w' : ''), () => frame(tier, F.timber), mat, cx(a) + di * 3, 0, cz(b) + dj * 3, di ? Math.PI / 2 : 0, 1, dim());
  }
  return { lamps, bulky, cull: heap.build() };
}

// ---------- things the hero uses: the parts that move or light up are returned beside the group ----------
export const make = {
  brazier(tier, big = 1) { const g = new THREE.Group(), M = mason(tier, 23), c = LOOK[tier].lamp === 'crystal' ? 0xff9a3c : LOOK[tier].c; M.st(1.05 * big, .24, 1.05 * big, 0, .1, 0, {}).st(.55, .62, .55, 0, .5, 0, { taper: .2 }).cyl(.56 * big, .3, .34, 0, .98, 0, IRON, 10).cyl(.6 * big, .6 * big, .06, 0, 1.15, 0, 0x55585e, 10); for (let i = 0; i < 8; i++) M.rock(.13, Math.cos(i * .8) * .3 * big, 1.17, Math.sin(i * .8) * .3 * big, { c: 0x1c1614, detail: 0, moss: -9 }); g.add(mesh(M.done(), cryptMat(tier))); const f = mesh(flame(2, c), shine(2.6, 1), 0, 1.16, 0); f.visible = false; g.add(f); return { g, flame: f }; },
  lever(tier) { const g = new THREE.Group(), M = mason(tier, 29); M.st(.95, .66, .62, 0, .3, 0, {}).bar(.34, .1, .4, 0, .66, 0); g.add(mesh(M.done(), cryptMat(tier))); const h = new THREE.Group(), W = mason(tier, 3); W.cyl(.045, .06, 1, 0, .5, 0, WOOD, 7).cyl(.09, .07, .16, 0, .95, 0, IRON, 7); h.add(mesh(W.done(), cryptMat(tier)), mesh(tint(new THREE.OctahedronGeometry(.13), 0xc9a4ff), shine(2.6), 0, 1.12, 0)); h.position.y = .66; h.rotation.x = -.6; g.add(h); return { g, handle: h }; },
  shrine(tier) { const g = new THREE.Group(), M = mason(tier, 37); M.st(2, .26, 1.5, 0, .1, .1, {}).st(1.25, 2.5, .55, 0, 1.4, 0, { taper: .12, round: .5 }); for (const s of [-1, 1]) M.st(.34, .5, .34, s * .78, .42, .35, {}); g.add(mesh(M.done(), cryptMat(tier))); const c = carving('coil', .92, 1.75, 0x7fe08a); c.position.set(0, 1.36, .3); g.add(c); const r = new THREE.Mesh(new THREE.OctahedronGeometry(.13), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x7fe08a).multiplyScalar(3) })); r.position.set(0, 2.38, .27); g.add(r); return { g, rune: r }; },
  pact(tier) { const g = new THREE.Group(), M = mason(tier, 41); M.st(1.9, .2, 1.4, 0, .08, 0, {}).st(1.35, .66, .8, 0, .5, 0, { taper: -.12 }).skull(-.45, .84, .1, 1, .4).cyl(.36, .26, .16, .16, .9, 0, IRON, 10); g.add(mesh(M.done(), cryptMat(tier))); const r = new THREE.Mesh(new THREE.CylinderGeometry(.31, .31, .03, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2a2a).multiplyScalar(2) })); r.position.set(.16, .985, 0); g.add(r); return { g, rune: r }; },
  vein(tier, ore) { const g = new THREE.Group(), M = mason(tier, 43); M.rock(.75, 0, .3, 0, { detail: 2 }).rock(.5, .6, .18, .25).rock(.42, -.6, .15, .1); for (let i = 0; i < 9; i++) { const a = i * 2.4, u = .25 + (i % 4) * .16; M.add(weather(place(cutRock(.13 + (i % 3) * .05, i, { detail: 0 }), Math.cos(a) * .56, u, Math.sin(a) * .54), ore, bare)); } g.add(mesh(M.done(), cryptMat(tier))); return g; },
  cage(tier, r = .95, h = 2.1, n = 11) { const M = mason(tier, 47); for (let b = 0; b < n; b++) { const a = b / n * 6.283; M.bar(.07, h, .07, Math.cos(a) * r, h / 2, Math.sin(a) * r, IRON, 0, a); } for (const y of [.08, h * .5, h]) M.add(weather(place(new THREE.TorusGeometry(r, .045, 5, 18).rotateX(Math.PI / 2), 0, y, 0), IRON, bare)); M.cyl(.12, r + .05, .42, 0, h + .22, 0, IRON, 9); return mesh(M.done(), cryptMat(tier)); },
  stairs(tier) { const g = new THREE.Group(), M = mason(tier, 53); for (const [w, d, x, z] of [[.55, 3.3, -1.55, 0], [.55, 3.3, 1.55, 0], [3.4, .55, 0, -1.55]]) M.st(w, .5, d, x, .18, z, {}); for (let i = 0; i < 4; i++) M.add(tint(new THREE.PlaneGeometry(2.6, .62).rotateX(-Math.PI / 2).translate(0, .05, 1.1 - i * .64), [0x4a453e, 0x2c2925, 0x171513, 0x080706][i])); g.add(mesh(M.done(), cryptMat(tier))); const r = mesh(tint(new THREE.TorusGeometry(1.42, .022, 5, 30).rotateX(Math.PI / 2), 0xa070ff), shine(1.5), 0, .46, 0); g.add(r); return g; },
};
