// Surface detail without UVs: small procedural tiling textures projected in object space, bump, rim light, metal reflections, fur shells.
import * as THREE from 'three';

// shared switches: uOn = surface detail (off on low quality), uEnv = how bright reflections are, fur = max shells per part
export const DET = { uSeason: { value: new THREE.Vector3() }, uOn: { value: 1 }, uEnv: { value: 1 }, fur: 7, furDist: 26 };
export function detailQuality(key) { DET.uOn.value = key === 'low' ? 0 : 1; DET.fur = { low: 0, medium: 4, high: 6, ultra: 7 }[key] ?? 6; DET.furDist = { low: 0, medium: 16, high: 26, ultra: 40 }[key] ?? 26; }

const N = 256, rnd = (x, y, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
const sm = (a, c, x) => { x = Math.max(0, Math.min(1, (x - a) / (c - a))); return x * x * (3 - 2 * x); };
function vn(u, v, px, py, s) {
  const x = u * px, y = v * py, xi = Math.floor(x), yi = Math.floor(y), f = x - xi, t = y - yi, a = f * f * (3 - 2 * f), c = t * t * (3 - 2 * t);
  const r = (i, j) => rnd(((xi + i) % px + px) % px, ((yi + j) % py + py) % py, s);
  return (r(0, 0) * (1 - a) + r(1, 0) * a) * (1 - c) + (r(0, 1) * (1 - a) + r(1, 1) * a) * c;
}
const fbm = (u, v, px, py, s) => vn(u, v, px, py, s) * .5 + vn(u, v, px * 2, py * 2, s + 1) * .27 + vn(u, v, px * 4, py * 4, s + 2) * .15 + vn(u, v, px * 8, py * 8, s + 3) * .08;
function cell(u, v, n, s) { // distance to the nearest and second nearest cell centre + cell id
  let d1 = 9, d2 = 9, id = 0; const x = u * n, y = v * n, xi = Math.floor(x), yi = Math.floor(y);
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = ((xi + i) % n + n) % n, cy = ((yi + j) % n + n) % n, d = Math.hypot(xi + i + .15 + .7 * rnd(cx, cy, s) - x, yi + j + .15 + .7 * rnd(cx, cy, s + 9) - y);
    if (d < d1) { d2 = d1; d1 = d; id = rnd(cx, cy, s + 5); } else if (d < d2) d2 = d;
  }
  return [d1, d2, id];
}
// every pattern returns [brightness ~1, height 0..1]
const PAT = {
  wood: (u, v) => { const row = Math.floor(v * 4), e = Math.abs((v * 4) % 1 - .5) * 2, gr = fbm(u, v + vn(u, v, 3, 8, 3) * .05, 3, 48, 4 + row), k = cell(u, v, 3, 21), knot = sm(.13, .03, k[0]) * (k[2] > .6 ? 1 : 0), gap = sm(1, .93, e); return [(.72 + .5 * gr + (rnd(row, 1, 2) - .5) * .22) * (.45 + .55 * gap) * (1 - knot * .5), gap * (.6 + .4 * gr) - knot * .2]; },
  stone: (u, v) => { const c = cell(u, v, 5, 7), edge = sm(.03, .16, c[1] - c[0]), f = fbm(u, v, 8, 8, 3); return [(.62 + .45 * edge) * (.72 + .38 * c[2]) * (.75 + .5 * f), edge * .75 + f * .25]; },
  rock: (u, v) => { const f = fbm(u, v, 5, 5, 12), c = cell(u, v, 4, 17), cr = sm(0, .05, c[1] - c[0]); return [(.6 + .8 * f) * (.75 + .25 * cr), f * .8 + cr * .2]; },
  crack: (u, v) => { const f = fbm(u, v, 5, 5, 12), c = cell(u, v, 4, 17), cr = sm(.02, .16, c[1] - c[0]); return [.6 + .8 * f, cr]; },
  straw: (u, v) => { const a = fbm(u + vn(u, v, 4, 4, 1) * .02, v, 60, 5, 5), lay = (v * 5) % 1; return [(.55 + .85 * a) * (.62 + .45 * sm(0, .45, lay)), a * .6 + lay * .4]; },
  cloth: (u, v) => { const x = Math.sin(u * Math.PI * 64), y = Math.sin(v * Math.PI * 64), wv = x * y > 0 ? Math.abs(x) : Math.abs(y), f = fbm(u, v, 5, 5, 8); return [(.72 + .22 * wv) * (.78 + .44 * f), wv * .6 + f * .4]; },
  leather: (u, v) => { const c = cell(u, v, 18, 4), f = fbm(u, v, 5, 5, 6), e = sm(0, .22, c[1] - c[0]); return [(.75 + .25 * e) * (.65 + .7 * f), e * .6 + f * .4]; },
  skin: (u, v) => { const f = fbm(u, v, 9, 9, 6); return [.9 + .2 * f, f]; },
  scale: (u, v) => { let h = 0; for (let j = 0; j < 2; j++) { const y = v * 12 + j, row = Math.floor(y), x = u * 12 + (row % 2) * .5, d = Math.hypot(x - Math.floor(x) - .5, (y - row) * .8 - j * .8 + .35); if (d < .62) h = Math.max(h, (1 - d / .62) * .7 + .3 * (1 - j)); } const f = fbm(u, v, 6, 6, 4); return [(.55 + .65 * h) * (.75 + .5 * f), h]; },
  leaf: (u, v) => { let best = 0, h = 0; for (const [n, s] of [[9, 3], [13, 8]]) { const c = cell(u, v, n, s), r = sm(.62, .1, c[0]) * (.6 + .4 * c[2]); if (r > h) { h = r; best = c[2]; } } return [(.38 + .85 * h) * (.8 + .4 * best), h]; },
  bark: (u, v) => { const r = sm(.3, .62, fbm(u + vn(u, v, 4, 4, 2) * .06, v, 22, 4, 9)); return [.5 + .75 * r, r]; },
  strand: (u, v) => { const c = cell(u, v, 40, 3); return [sm(.55, .05, c[0]) * (.45 + .55 * c[2]) * 1.59, 0]; },
};
const cache = {};
function tex(k) { // built on first use
  if (cache[k]) return cache[k];
  const d = new Uint8Array(N * N * 4), q = v => Math.max(0, Math.min(255, v));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const [c, h] = PAT[k](x / N, y / N), i = (y * N + x) * 4; d[i] = q(c * 160); d[i + 1] = q(h * 255); d[i + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return cache[k] = t;
}

let ENV = null;
// pictures of items are drawn by a second renderer, which needs its own reflections: materials made inside fn use them
const envs = new WeakMap();
export function withEnv(renderer, fn) { const main = ENV; try { if (!envs.has(renderer)) { initDetail(renderer); envs.set(renderer, ENV); } ENV = envs.get(renderer); return fn(); } finally { ENV = main; } }
export function initDetail(renderer) { // a tiny sky to reflect in metal, ice and slime
  const es = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer);
  es.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p; void main() { p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 p; void main() { vec3 n = normalize(p); vec3 c = mix(vec3(.75, .85, .95), vec3(.2, .4, .8), smoothstep(0., .7, n.y)); c = mix(c, vec3(.13, .2, .07), smoothstep(.04, -.12, n.y));
      c += vec3(6., 5., 3.5) * smoothstep(.93, 1., dot(n, normalize(vec3(.39, .84, .38)))); gl_FragColor = vec4(c, 1.); }` })));
  ENV = pm.fromScene(es, .02).texture; pm.dispose();
}

const F = n => Number(n).toFixed(4);
// Autumn turns broad leaves gold and red (firs stay green), spring freshens them, winter lays snow on everything that faces up.
const SEASON = `{ float g = diffuseColor.g, gr = smoothstep(.0, .05, g - max(diffuseColor.b * 1.6, diffuseColor.r)), br = gr * smoothstep(.3, .36, diffuseColor.r / max(g, .001));
  float va = fract(sin(dot(floor(vOP.xz * .9), vec2(12.9, 78.2))) * 43758.5) * .5 + diffuseColor.r * 1.2; vec3 au = mix(vec3(1.9, .62, .25), vec3(2.3, 1., .3), clamp(va, 0., 1.)) * g;
  diffuseColor.rgb = mix(diffuseColor.rgb, au, br * uSeason.x); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.05, 1.2, .85), gr * uSeason.z * .6);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.34, .27, .2) * (.5 + g), br * uSeason.y * .75); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8, .85, .92), uSeason.y * smoothstep(.25, .75, normalize(vON).y) * .9); }`;
// Adds a pattern to a MeshStandardMaterial (and to every later clone of it).
//  s: repeats per metre, bump: depth, box: flat projection for box-shaped parts, swap: turn the grain, rim: edge light, amt: strength,
//  leafy: second pattern used where the vertex colour is green, crack: colour glowing in the cracks, env: reflections
export function detail(m, kind, o = {}) {
  const { s = .5, bump = .02, box = false, swap = false, rim = 0, amt = 1, leafy = null, crack = null, env = 0, season = 0 } = o, prev = m.onBeforeCompile, key = 'det' + kind + JSON.stringify(o);
  if (env && ENV) { m.envMap = ENV; m.envMapIntensity = env; }
  m.onBeforeCompile = (sh, r) => {
    prev.call(m, sh, r); sh.uniforms.tDet = { value: tex(kind) }; sh.uniforms.uDetOn = DET.uOn; sh.uniforms.uEnvK = DET.uEnv; if (season) sh.uniforms.uSeason = DET.uSeason; if (leafy) sh.uniforms.tDet2 = { value: tex(leafy) };
    sh.vertexShader = 'varying vec3 vOP, vON;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vOP = position; vON = normal;\n#include <begin_vertex>');
    const tri = (t, k = 1) => `(texture2D(${t}, vOP.zy * ${F(s * k)}).rg * bw.x + texture2D(${t}, vOP.xz * ${F(s * k)}).rg * bw.y + texture2D(${t}, vOP.xy * ${F(s * k)}).rg * bw.z)`;
    const sample = box ? `vec2 q = bw.y >= max(bw.x, bw.z) ? vOP.xz : bw.x > bw.z ? vOP.zy : vOP.xy; vec2 dt = texture2D(tDet, ${swap ? 'q.yx' : 'q'} * ${F(s)}).rg;`
      : `bw = pow(bw, vec3(4.)); bw /= bw.x + bw.y + bw.z; vec2 dt = ${tri('tDet')};` + (leafy ? ` float lf = smoothstep(0., .06, diffuseColor.g - max(diffuseColor.r, diffuseColor.b)); vec2 dl = ${tri('tDet2', 2.3)}; dt = mix(dt, vec2(mix(.627, dl.r, .6), dl.g * .34), lf); diffuseColor.rgb *= 1. + .18 * lf;` : '');
    sh.fragmentShader = `${season ? 'uniform vec3 uSeason; ' : ''}uniform sampler2D tDet${leafy ? ', tDet2' : ''}; uniform float uDetOn, uEnvK; varying vec3 vOP, vON; float dH = 0.;\n` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (uDetOn > .5) { vec3 bw = abs(normalize(vON)) + 1e-4; ${sample} diffuseColor.rgb *= mix(1., dt.r * 1.594, ${F(amt)}); dH = dt.g; }
        ${season ? SEASON : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (uDetOn > .5) { vec2 dh = vec2(dFdx(dH), dFdy(dH)) * ${F(bump)} * (1. - smoothstep(.004, .024, length(fwidth(vOP)) * ${F(s)})); /* far away the pattern is finer than the pixels */ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), R1 = cross(sy, normal), R2 = cross(normal, sx); float dt = dot(sx, R1);
          normal = normalize(abs(dt) * normal - sign(dt) * (dh.x * R1 + dh.y * R2) + normal * 1e-9); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${rim ? `totalEmissiveRadiance += diffuseColor.rgb * vec3(.75, .88, 1.) * pow(1. - max(dot(normal, normalize(vViewPosition)), 0.), 2.5) * ${F(rim)} * uEnvK;` : ''}
        ${crack ? `totalEmissiveRadiance += vec3(${crack.map(F).join()}) * (1. - smoothstep(.0, .75, dH)) * uDetOn;` : ''}`)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        #if defined(USE_ENVMAP) && defined(RE_IndirectSpecular)
          radiance *= uEnvK; iblIrradiance *= uEnvK;
        #endif`);
  };
  m.customProgramCacheKey = () => key + (prev === THREE.Material.prototype.onBeforeCompile ? '' : prev.toString().length);
  m.clone = () => { const c = new THREE.MeshStandardMaterial().copy(m); c.onBeforeCompile = prev; return detail(c, kind, o); }; // three does not copy shader patches
  return m;
}

// ---------- fur: thin shells cut into strands, one draw call per part, fewer shells with distance ----------
const SH = 7, ID = new THREE.Matrix4(), wp = new THREE.Vector3(), cp = new THREE.Vector3();
class FurLOD extends THREE.Object3D { // the renderer calls update() for objects marked isLOD
  constructor(mesh) { super(); this.isLOD = true; this.autoUpdate = true; this.fur = mesh; this.add(mesh); }
  update(camera) {
    const d = wp.setFromMatrixPosition(this.matrixWorld).distanceTo(cp.setFromMatrixPosition(camera.matrixWorld)), k = d / DET.furDist;
    const n = k > 1 ? 0 : k > .6 ? Math.ceil(DET.fur * .4) : k > .3 ? Math.ceil(DET.fur * .7) : DET.fur;
    this.fur.visible = n > 0; this.fur.count = n; this.fur.material.userData.uN.value = Math.max(1, n);
  }
}
// face: keep the front (+z) bare so eyes and muzzle stay visible
export function addFur(mesh, { len = 0, face = false, droop = 1, mats = null, color = null } = {}) {
  const g = mesh.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
  const R = g.boundingSphere.radius, L = len || Math.min(.085, R * .2), rx = Math.max(1, Math.round(R / .18)), ry = Math.max(.5, R / .3), base = mesh.material;
  const make = () => {
    const m = new THREE.MeshStandardMaterial({ color: color ?? base.color, roughness: 1, vertexColors: base.vertexColors }), uN = { value: SH };
    m.userData.uN = uN;
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { tS: { value: tex('strand') }, uN, uL: { value: new THREE.Vector4(L, rx, ry, face ? 1 : 0) }, uDroop: { value: droop } });
      sh.vertexShader = 'varying vec3 vF; uniform float uN, uDroop; uniform vec4 uL;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float fk = (float(gl_InstanceID) + 1.) / uN, fl = uL.w > .5 ? 1. - smoothstep(.1, .65, normal.z) : 1.; vF = vec3(uv * uL.yz, fl > .12 ? fk : 2.);
        transformed += (normal * fk + vec3(0., -.6, -.5) * fk * fk * uDroop) * uL.x * fl;`);
      sh.fragmentShader = 'uniform sampler2D tS; varying vec3 vF;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        if (vF.z > 1.01 || texture2D(tS, vF.xy).r < vF.z * .92 + .04) discard; diffuseColor.rgb *= .5 + .75 * vF.z;`);
    };
    m.customProgramCacheKey = () => 'fur'; return m;
  };
  const m = make(), im = new THREE.InstancedMesh(g, m, SH); for (let i = 0; i < SH; i++) im.setMatrixAt(i, ID);
  m.clone = () => { const c = make(); c.color.copy(m.color); c.emissive.copy(m.emissive); return c; };
  im.receiveShadow = true; im.raycast = () => {}; mesh.add(new FurLOD(im)); mats?.push(m);
  return im;
}
// a copy of the fur for another creature of the same kind; mat finds its material
export function copyFur(lod, mat) { const f = lod.fur, im = new THREE.InstancedMesh(f.geometry, mat(f.material), 1); im.instanceMatrix = f.instanceMatrix; im.count = f.count; im.receiveShadow = true; im.raycast = () => {}; return new FurLOD(im); }
