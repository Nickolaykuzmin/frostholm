// Shaders & rendering: height fog, terrain, trees (wind), GPU grass, sky, water, weather, post-processing.
import * as THREE from 'three';
import { detail, DET } from './detail.js';
import { leafy } from './foliage.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { mulberry } from './noise.js';

// Shared uniforms updated every frame
export const U = {
  uSwell: { value: .14 }, uTime: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) },
  uDayL: { value: 1 }, uPlayer: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector2(1, .35) },
  uSeason: DET.uSeason, // how much autumn, winter and spring there is
  uSkyZ: { value: new THREE.Color() }, uSkyH: { value: new THREE.Color() },
};

const NOISE = /* glsl */`
float fh_h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float fh_vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(fh_h21(i),fh_h21(i+vec2(1.,0.)),f.x), mix(fh_h21(i+vec2(0.,1.)),fh_h21(i+vec2(1.,1.)),f.x), f.y); }
float fh_fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*fh_vn(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return s; }
`;

// ---------- height fog / low mist, patched into every built-in material ----------
export function patchFog() {
  THREE.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG
  varying float vFogDepth; varying float vFogY;
#endif`;
  THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG
  vFogDepth = - mvPosition.z;
  #ifdef USE_INSTANCING
    vFogY = (modelMatrix * instanceMatrix * vec4(position, 1.0)).y;
  #else
    vFogY = (modelMatrix * vec4(position, 1.0)).y;
  #endif
#endif`;
  THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
  uniform vec3 fogColor; varying float vFogDepth; varying float vFogY;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear; uniform float fogFar;
  #endif
#endif`;
  // fogNear doubles as "mist strength" control: smaller near => denser low mist
  THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
    float mistAmt = clamp((140.0 - fogNear) / 120.0, 0.0, 1.0) * 0.55;
    float mist = exp(-max(vFogY - 0.2, 0.0) * 0.12) * smoothstep(6.0, 110.0, vFogDepth) * mistAmt;
    fogFactor = clamp(max(fogFactor, mist), 0.0, 1.0);
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`;
}

// ---------- terrain: procedural detail, slope rock, snow, wet shore ----------
const NO_CUT = { value: new THREE.DataTexture(new Uint8Array(4), 1, 1) }; NO_CUT.value.needsUpdate = true;
const NO_BIO = { value: NO_CUT.value };
// uBio: how much of each land there is (red swamp, green ashes, blue mountains); bioK: one land everywhere (the small islands)
export function terrainMaterial(uCut = NO_CUT, SIZE = 1400, uBio = NO_BIO, bioK = new THREE.Vector4(-1, 0, 0, 0)) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, metalness: 0 });
  m.onBeforeCompile = sh => {
    sh.uniforms.uCut = uCut; sh.uniforms.uSeason = U.uSeason; sh.uniforms.uBio = uBio; sh.uniforms.uBioK = { value: bioK }; sh.uniforms.uTime = U.uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN; uniform sampler2D uCut, uBio; uniform vec4 uBioK; uniform vec3 uSeason; uniform float uTime; float tLava;\n' + NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 tp = vWP.xz;
        float tn1 = fh_vn(tp * .16), tn2 = fh_vn(tp * .85), tn3 = fh_vn(tp * 3.6);
        diffuseColor.rgb *= vec3(1.08, 1.01, .84) * (.8 + .24 * tn1 + .16 * (tn2 - .5) + .12 * (tn3 - .5));
        float tSlope = 1. - normalize(vWN).y;
        vec3 tb = uBioK.x < 0. ? texture2D(uBio, vWP.xz / ${SIZE.toFixed(1)} + .5).rgb : uBioK.rgb;
        float tFlat = 1. - smoothstep(.12, .34, tSlope);
        // swamp: black mud between cushions of moss
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.035, .032, .02), vec3(.075, .11, .03), smoothstep(.38, .62, tn1 * .6 + tn2 * .5)), tb.r * .72);
        // ashes: burnt crust, broken by glowing cracks
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.03, .025, .025), vec3(.1, .075, .065), tn2 * .7 + tn3 * .3), tb.g * .82);
        float tc1 = abs(fh_vn(tp * .11 + tn2 * .55 + tn3 * .22 + 31.) - .5), tc2 = abs(fh_vn(tp * .31 + tn3 * .5 + 7.) - .5);
        tLava = smoothstep(-.6, .6, vWP.y) * tb.g * tFlat * smoothstep(.42, .62, fh_vn(tp * .021 + 3.)) * (smoothstep(.024, .006, tc1) + .5 * smoothstep(.02, .004, tc2)) * (.65 + .35 * sin(uTime * .9 + tn1 * 9.));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.32, .98, .5), uSeason.x * .6 * step(vWP.y, 40.));
        float tDirt = texture2D(uCut, vWP.xz / ${SIZE.toFixed(1)} + .5).r * smoothstep(.15, .75, .55 + tn3 * .5);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .135, .075) * (.75 + .5 * tn3), tDirt * .8);
        // cliffs: the pattern is laid on the side of the hill, not from above, or it would run down in long smears
        vec2 tq = abs(vWN.x) > abs(vWN.z) ? vWP.zy : vWP.xy;
        float tr1 = fh_vn(tq * vec2(.22, .5)), tr2 = fh_vn(tq * vec2(.9, 1.7) + 5.), tSt = sin(vWP.y * 1.25 + tr1 * 5.5) * .5 + .5;
        vec3 tRock = mix(vec3(.105, .105, .108), vec3(.215, .205, .185), tr1 * .45 + tSt * .35 + tr2 * .2) * (.8 + .3 * tr2) * (.88 + .24 * tn3) * (1. - .3 * smoothstep(.035, .0, abs(tr2 - .5)) * tr1);
        tRock = mix(tRock, tRock * vec3(.62, .45, .42), tb.g); tRock = mix(tRock, vec3(.09, .13, .06), smoothstep(.55, .8, tr1) * .5 * (1. - tb.g) * (1. - tb.b));
        float tRk = smoothstep(.3, .46, tSlope + (tn2 - .5) * .14);
        diffuseColor.rgb = mix(diffuseColor.rgb, tRock, tRk);
        float tSnow = smoothstep(36., 46., vWP.y + tn1 * 8.) * (1. - smoothstep(.45, .7, tSlope));
        // snow: blue in the hollows, blown into waves, ice showing through on the open slopes
        float tDr = fh_vn(vec2(tp.x * .16 + tp.y * .05, tp.y * .5)), tIce = smoothstep(.62, .74, fh_vn(tp * .045 + 11.)) * tFlat;
        vec3 tSn = mix(vec3(.5, .62, .8), vec3(.88, .92, .97), smoothstep(.2, .75, tDr * .7 + tn3 * .25)); tSn = mix(tSn, mix(vec3(.2, .42, .56), vec3(.42, .66, .78), tn2), tIce * .85);
        tSn += vec3(1.1) * step(.9965, fh_h21(floor(tp * 9.) + floor(cameraPosition.xz * .7)));
        diffuseColor.rgb = mix(diffuseColor.rgb, tSn, max(tSnow, tb.b * tFlat * smoothstep(20., 27., vWP.y + tn1 * 6.)));
        float tWin = uSeason.y * smoothstep(1., 2.2, vWP.y + tn1) * (1. - smoothstep(.22, .42, tSlope)) * smoothstep(.1, .5, uSeason.y * 1.2 + tn2 * .5 - .25) * (1. - tDirt * .55);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.78, .83, .9) * (.9 + .1 * tn3), tWin * .93);
        float tWet = 1. - smoothstep(-.3, 1.1, vWP.y);
        diffuseColor.rgb *= 1. - tWet * .45;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, .3, tWet); roughnessFactor = mix(roughnessFactor, .7, tSnow * .6); roughnessFactor = mix(roughnessFactor, .22, max(tIce * tSnow, tb.r * .5 * (1. - tn1)));`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(3.4, .75, .12) * tLava;');
  };
  return m;
}

// ---------- trees & props ----------
export function treeMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: false, roughness: .8 });
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = U.uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec4 tw = instanceMatrix * vec4(0., 0., 0., 1.);
        float sway = sin(uTime * 1.3 + tw.x * .07 + tw.z * .05) * .6 + sin(uTime * 2.3 + tw.x * .13) * .25;
        float hk = max(position.y - 1.5, 0.);
        transformed.x += sway * hk * hk * .01; transformed.z += sway * hk * hk * .006;
      #endif`);
  };
  return leafy(detail(m, 'bark', { s: .42, bump: .1, leafy: 'leaf', season: 1 }));
}
// small plants that are not things of the world disappear where the grass is cut and sink into it far away
export function notWhereCut(m, uCut, SIZE, fade = true) {
  const was = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = (sh, r) => { was.call(m, sh, r); sh.uniforms.uCutMap = uCut; sh.vertexShader = 'uniform sampler2D uCutMap;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n vec2 cq = (instanceMatrix * vec4(0., 0., 0., 1.)).xz; transformed *= (1. - step(.3, texture2D(uCutMap, cq / ${SIZE.toFixed(1)} + .5).r)) * ${fade ? '(1. - smoothstep(44., 58., length(cq - cameraPosition.xz)))' : '1.'};`); };
  m.customProgramCacheKey = () => key + 'cut' + fade; return m;
}
export function propMaterial() { return detail(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .9 }), 'rock', { s: .7, bump: .014, amt: .42, rim: .3, leafy: 'leaf', season: 1 }); }

// ---------- GPU grass: positions wrap around the player, height/tint/density read from textures ----------
function grassLayer(world, count, R, SIZE, center, inner, wide, seed) {
  const blade = [-.045, 0, 0, .045, 0, 0, -.036, .33, .02, .036, .33, .02, -.022, .66, .07, .022, .66, .07, 0, 1, .15];
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(blade, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(21).fill(0).map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  geo.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 4, 5, 6]);
  const off = new Float32Array(count * 4), rnd = new Float32Array(count), r = mulberry(seed);
  for (let i = 0; i < count; i++) { off[i * 4] = r() * R * 2; off[i * 4 + 1] = r() * R * 2; off[i * 4 + 2] = r() * 6.283; off[i * 4 + 3] = .17 + r() * .33; rnd[i] = r(); }
  geo.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 4));
  geo.setAttribute('aRnd', new THREE.InstancedBufferAttribute(rnd, 1));
  geo.instanceCount = count;
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const uniforms = { uCenter: center, uR: { value: R }, uInner: { value: inner }, uWide: { value: wide }, uHeight: { value: world.heightTex }, uGrass: { value: world.grassTex }, uCut: { value: world.cutTex }, uSize: { value: SIZE } };
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .8 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms, { uTime: U.uTime, uPlayer: U.uPlayer, uWind: U.uWind, uDayL: U.uDayL, uSeason: U.uSeason });
    sh.vertexShader = `attribute vec4 aOff; attribute float aRnd;
      uniform float uTime, uR, uSize, uInner, uWide; uniform vec2 uCenter, uWind; uniform sampler2D uHeight, uGrass, uCut; uniform vec3 uPlayer, uSeason;
      varying vec3 vGCol; varying float vGH;\n` + NOISE + sh.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);')
      .replace('#include <begin_vertex>', `
        vec3 transformed = position;
        float L = uR * 2.;
        vec2 gbase = uCenter - uR;
        vec2 wp = gbase + mod(aOff.xy - gbase, L);
        vec2 tuv = (wp + uSize * .5) / uSize;
        float gy = texture2D(uHeight, tuv).r;
        vec4 gi = texture2D(uGrass, tuv);
        float dist = length(wp - cameraPosition.xz);
        float fade = (1. - smoothstep(uR * .62, uR * .97, dist)) * (uInner > 0. ? smoothstep(uInner * .75, uInner, dist) : 1.);
        float keep = step(aRnd, gi.a) * step(.1, gy) * step(texture2D(uCut, tuv).r, .4);
        float hgt = aOff.w * (.5 + .75 * smoothstep(.25, .85, fh_vn(wp * .23 + 3.))) * (.55 + .5 * gi.a) * fade * keep * (1. - .45 * uSeason.y) * step(aRnd * .8, 1.15 - uSeason.y * .6);
        float hk = position.y;
        float c = cos(aOff.z), s = sin(aOff.z);
        transformed.xz = mat2(c, s, -s, c) * transformed.xz;
        transformed.x *= uWide; transformed.xz *= (.8 + .7 * aOff.w) * step(.001, hgt);
        transformed.y *= hgt;
        float gust = fh_vn(wp * .03 - uWind * uTime * .35);
        float wv = (sin(uTime * 2.1 + wp.x * .25 + wp.y * .19) * .22 + (gust - .35) * 1.2) * hk * hk;
        transformed.xz += uWind * wv * .5 * hgt;
        vec2 dp = wp - uPlayer.xz; float pd = length(dp);
        float push = (1. - smoothstep(.15, 1.3, pd)) * step(abs(uPlayer.y - gy), 1.8) * hk;
        transformed.xz += (dp / (pd + 1e-3)) * push * .55 * hgt;
        transformed.y -= push * .35 * hgt;
        transformed += vec3(wp.x, gy, wp.y);
        float dry = smoothstep(.45, .8, fh_vn(wp * .045 + 17.));
        vec3 gcol = mix(gi.rgb * vec3(1.14, 1.02, .74), gi.rgb * vec3(1.62, 1.2, .55), dry * .62); // olive, golden in the dry places
        gcol = mix(gcol, gcol * vec3(1.7, 1.05, .45), uSeason.x * (.45 + .4 * dry)); gcol = mix(gcol, gcol * vec3(.95, 1.14, .8), uSeason.z * .6); gcol = mix(gcol, vec3(.72, .77, .84) * (.6 + .5 * hk), uSeason.y * .82);
        vGCol = gcol * mix(.28, 1.05, hk) * (.8 + aRnd * .3);
        vGH = hk;`);
    sh.fragmentShader = 'varying vec3 vGCol; varying float vGH; uniform float uDayL;\n' + sh.fragmentShader
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( vGCol, opacity );')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(vNormal);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vGCol * vGH * vGH * .06 * uDayL;');
  };
  const mesh = new THREE.Mesh(geo, m);
  mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.castShadow = false;
  mesh.userData.uniforms = uniforms;
  return mesh;
}

// two LOD layers: dense short-range blades + sparse, wider blades further out (same look, far fewer instances)
export function makeGrass(world, q, SIZE) {
  const g = new THREE.Group(), center = { value: new THREE.Vector2() };
  const near = grassLayer(world, q.grass, q.grassNearR, SIZE, center, 0, 1, 77);
  const far = grassLayer(world, q.grassFar, q.grassR, SIZE, center, q.grassNearR * .92, 2.2, 91);
  g.add(near, far); g.userData.uniforms = { uCenter: center };
  g.dispose = () => { near.geometry.dispose(); far.geometry.dispose(); };
  return g;
}

// ---------- procedural sky: atmosphere gradient, sun, moon, stars, animated clouds ----------
export function makeSky() {
  const uniforms = { uAurora: { value: 0 }, uSun: U.uSun, uTime: U.uTime, uDay: { value: 1 }, uDusk: { value: 0 }, uNight: { value: 0 }, uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uCloud: { value: .5 } };
  const mat = new THREE.ShaderMaterial({
    uniforms, depthWrite: false, side: THREE.BackSide, fog: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }`,
    fragmentShader: `uniform vec3 uSun, uZenith, uHorizon; uniform float uDay, uDusk, uNight, uTime, uCloud, uAurora; varying vec3 vDir;\n${NOISE}
      void main(){
        vec3 d = normalize(vDir); float y = d.y;
        float hz = pow(1. - max(y, 0.), 4.);
        vec3 col = mix(uZenith, uHorizon, hz);
        if (y < 0.) col = uHorizon * mix(1., .55, smoothstep(0., -.3, y));
        float sd = max(dot(d, uSun), 0.);
        vec3 sunCol = mix(vec3(1., .5, .22), vec3(1., .93, .82), clamp(uSun.y * 3.5, 0., 1.));
        float sunUp = smoothstep(-.12, .04, uSun.y);
        col += sunCol * (pow(sd, 6.) * .28 + pow(sd, 48.) * .55) * sunUp * (1. + uDusk * 1.5);
        col += sunCol * smoothstep(.99955, .9998, sd) * 18. * smoothstep(-.03, .02, uSun.y);
        float md = max(dot(d, -uSun), 0.);
        col += vec3(.8, .86, 1.) * smoothstep(.9992, .99945, md) * 3. * uNight;
        col += vec3(.25, .32, .5) * pow(md, 24.) * .35 * uNight;
        if (y > 0.) {
          vec2 sc = vec2(atan(d.z, d.x) * 180., asin(y) * 180.);
          float st = fh_h21(floor(sc));
          float star = smoothstep(.9962, 1., st) * (.55 + .45 * sin(uTime * 2.5 + st * 400.));
          col += vec3(.9, .95, 1.) * star * uNight * smoothstep(0., .25, y) * 2.2;
          if (uAurora * uNight > .01) { // northern lights: hanging curtains
            vec2 ap = d.xz / (y + .22); float a1 = fh_fbm(ap * .9 + vec2(uTime * .012, 0.)), band = smoothstep(.09, .0, abs(fract(ap.y * .55 + a1 * 1.5 + uTime * .004) - .5) - .02), ray = .55 + .45 * fh_vn(vec2(ap.x * 9. + a1 * 6., uTime * .25));
            col += mix(vec3(.08, .95, .5), vec3(.55, .2, .95), smoothstep(.2, .75, y + a1 * .25)) * band * ray * smoothstep(.04, .22, y) * smoothstep(1., .55, y) * .85 * uAurora * uNight;
          }
          vec2 cp = d.xz / (y + .1) * 1.4 + vec2(uTime * .006, uTime * .002);
          float cl = fh_fbm(cp * 1.3);
          float cov = smoothstep(.62 - uCloud * .25, .9 - uCloud * .15, cl);
          float th = fh_fbm(cp * 1.3 + uSun.xz * .06);
          float lit = clamp(1.15 - (th - cl) * 6. , .55, 1.25);
          vec3 cBase = mix(vec3(.05, .07, .12), vec3(1.), uDay);
          vec3 cCol = cBase * lit * mix(vec3(1.), vec3(.86, .66, .8), uDusk);
          cCol += sunCol * pow(sd, 5.) * .6 * uDay;
          col = mix(col, cCol, cov * smoothstep(0., .12, y) * .95);
        }
        gl_FragColor = vec4(col, 1.);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(800, 32, 16), mat);
  mesh.renderOrder = -1000; mesh.frustumCulled = false;
  return { mesh, uniforms };
}

// ---------- water: depth tint, shore foam, fresnel sky reflection, sun glints (no mirror render) ----------
function waveNormals(N = 256) {
  const waves = [], r = mulberry(7);
  for (let i = 0; i < 28; i++) { const kx = Math.round((r() - .5) * 26), ky = Math.round((r() - .5) * 26); if (!kx && !ky) continue; waves.push([kx, ky, r() * 6.28, 1 / Math.hypot(kx, ky)]); }
  const data = new Uint8Array(N * N * 4), v = new THREE.Vector3();
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let dx = 0, dy = 0, h = 0;
    for (const [kx, ky, ph, a] of waves) { const t = 2 * Math.PI * (kx * x + ky * y) / N + ph; const c = Math.cos(t) * a; dx += c * kx; dy += c * ky; h += Math.sin(t) * a; }
    v.set(-dx * .09, -dy * .09, 1).normalize(); const k = (y * N + x) * 4;
    data[k] = (v.x * .5 + .5) * 255; data[k + 1] = (v.y * .5 + .5) * 255; data[k + 2] = (v.z * .5 + .5) * 255; data[k + 3] = Math.max(0, Math.min(255, (h * .25 + .5) * 255));
  }
  const t = new THREE.DataTexture(data, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}
export function makeWater(world, SIZE) {
  const uniforms = Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog), {
    uSwell: U.uSwell, uTime: U.uTime, uSun: U.uSun, uSunCol: U.uSunCol, uSkyZ: U.uSkyZ, uSkyH: U.uSkyH, uDayL: U.uDayL,
    uHeight: { value: world.heightTex }, uSize: { value: SIZE }, uNormal: { value: waveNormals() },
  });
  const mat = new THREE.ShaderMaterial({
    uniforms, fog: true, transparent: true, depthWrite: false,
    vertexShader: `#include <common>
      #include <fog_pars_vertex>
      uniform float uTime, uSwell, uSize; uniform sampler2D uHeight; varying vec3 vW;
      void main(){
        vec4 wp = modelMatrix * vec4(position, 1.); vec2 huv = wp.xz / uSize + .5; float deep = huv.x < 0. || huv.y < 0. || huv.x > 1. || huv.y > 1. ? 1. : smoothstep(3., 14., -texture2D(uHeight, huv).r);
        wp.y += sin(wp.x * .05 + uTime * .8) * .07 + sin(wp.z * .07 + uTime * 1.1) * .05 + uSwell * deep * (sin(wp.x * .062 + wp.z * .035 + uTime * 1.05) * .55 + sin(wp.z * .083 - wp.x * .021 + uTime * 1.32) * .45); // the same swell as in sea.js
        vW = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `#include <common>
      #include <fog_pars_fragment>
      uniform sampler2D uHeight, uNormal; uniform float uSize, uTime, uDayL; uniform vec3 uSun, uSunCol, uSkyZ, uSkyH; varying vec3 vW;
      void main(){
        vec2 uv = (vW.xz + uSize * .5) / uSize;
        float ground = (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) ? -40. : texture2D(uHeight, uv).r;
        float depth = max(vW.y - ground, 0.);
        vec3 V = normalize(cameraPosition - vW);
        vec2 p = vW.xz;
        vec3 n1 = texture2D(uNormal, p * .03 + vec2(uTime * .011, uTime * .007)).xzy * 2. - 1.;
        vec3 n2 = texture2D(uNormal, p * .085 - vec2(uTime * .018, -uTime * .012)).xzy * 2. - 1.;
        vec3 N = normalize(vec3(0., 2.2, 0.) + n1 + n2 * .7);
        float fres = .02 + .98 * pow(1. - max(dot(N, V), 0.), 5.);
        vec3 R = reflect(-V, N);
        vec3 sky = mix(uSkyH, uSkyZ, pow(clamp(R.y, 0., 1.), .45));
        vec3 shallow = mix(vec3(.045, .13, .21), vec3(.06, .29, .32), smoothstep(.6, .97, uDayL)) /* evening water is deep blue */, deep = vec3(.008, .055, .09);
        vec3 wc = mix(shallow, deep, 1. - exp(-depth * .28)) * (.25 + .75 * uDayL);
        vec3 col = mix(wc, sky, clamp(fres, 0., 1.) * .9);
        vec3 Hh = normalize(uSun + V);
        col += uSunCol * pow(max(dot(N, Hh), 0.), 350.) * 5. * smoothstep(-.05, .1, uSun.y);
        float fn = texture2D(uNormal, p * .12 + uTime * .02).a;
        float foamBand = 1. - smoothstep(0., .3, depth);
        float foam = foamBand * smoothstep(.45, .75, fn + .35 * sin(uTime * 1.6 - depth * 7.));
        col = mix(col, vec3(.85, .9, .92) * (.3 + .7 * uDayL), foam * .45);
        float alpha = smoothstep(0., .45, depth) * .9 + .1 * fres;
        gl_FragColor = vec4(col, clamp(alpha + foam * .25, 0., 1.) * smoothstep(0., .12, depth));
        #include <fog_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(SIZE * 3, SIZE * 3, 240, 240).rotateX(-Math.PI / 2), mat);
  mesh.renderOrder = 5;
  return mesh;
}

// ---------- weather (rain streaks / snow / ash) — animated fully in the vertex shader ----------
export function makeWeather() {
  const n = 5000, box = 44, pos = new Float32Array(n * 3), r = mulberry(3);
  for (let i = 0; i < n * 3; i++) pos[i] = r() * box;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const uniforms = { uTime: U.uTime, uCam: { value: new THREE.Vector3() }, uSpeed: { value: 3 }, uSize: { value: 3 }, uColor: { value: new THREE.Color(1, 1, 1) }, uAlpha: { value: 0 }, uBox: { value: box }, uStreak: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `uniform float uTime, uSpeed, uSize, uBox; uniform vec3 uCam; varying float vA;
      void main(){
        vec3 p = position;
        p.y -= uTime * uSpeed * (0.8 + fract(position.x * 7.13) * .4);
        p.x += sin(uTime * .7 + position.z) * uSpeed * .08;
        vec3 o = uCam - uBox * .5;
        p = o + mod(p - o, uBox);
        vec4 mv = viewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * 60. / -mv.z;
        vA = smoothstep(uBox * .5, uBox * .2, length(p - uCam));
      }`,
    fragmentShader: `uniform vec3 uColor; uniform float uAlpha, uStreak; varying float vA;
      void main(){
        vec2 c = gl_PointCoord - .5;
        float m = uStreak > .5 ? smoothstep(.06, .0, abs(c.x)) * smoothstep(.5, .3, abs(c.y)) : smoothstep(.5, .2, length(c));
        gl_FragColor = vec4(uColor, m * uAlpha * vA);
      }`,
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = 10;
  return { mesh: pts, uniforms };
}

// ---------- post-processing ----------
export function makePost(renderer, scene, camera, hideForAO, samples = 4) {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples }));
  composer.addPass(new RenderPass(scene, camera));
  const gtao = new GTAOPass(scene, camera, innerWidth, innerHeight);
  gtao.updateGtaoMaterial({ radius: 1.1, distanceExponent: 1.6, thickness: 1.4, scale: 1.15, samples: 10 });
  gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 12 });
  gtao.blendIntensity = .85;
  const gtSet = gtao.setSize.bind(gtao); gtao.setSize = (w, h) => gtSet(Math.ceil(w * .5), Math.ceil(h * .5)); // AO at half resolution
  const gtRender = gtao.render.bind(gtao);
  gtao.render = (...a) => { const vis = hideForAO.map(o => o.visible); hideForAO.forEach(o => o.visible = false); gtRender(...a); hideForAO.forEach((o, i) => o.visible = vis[i]); };
  composer.addPass(gtao);
  composer.addPass(new ShaderPass({ // NaN / Inf guard so bloom can't smear bad pixels
    uniforms: { tDiffuse: { value: null } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
      void main(){ vec4 c = texture2D(tDiffuse, vUv); if (any(isnan(c)) || any(isinf(c))) c = vec4(0., 0., 0., 1.); gl_FragColor = vec4(min(c.rgb, vec3(64.)), c.a); }`,
  }));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), .55, .5, 2.0);
  const bSet = bloom.setSize.bind(bloom); bloom.setSize = (w, h) => bSet(Math.ceil(w / 2), Math.ceil(h / 2)); // bloom at half resolution
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uVig: { value: .32 }, uSat: { value: 1.14 }, uTint: { value: new THREE.Vector3(1.02, 1, .97) }, uFlash: { value: 0 }, uHurt: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uVig, uSat, uFlash, uHurt; uniform vec3 uTint; varying vec2 vUv;
      void main(){
        // Smooth edges (FXAA): costs a tenth of multisampling, which used to take half of every frame
        vec2 px = 1. / vec2(textureSize(tDiffuse, 0)); vec4 c = texture2D(tDiffuse, vUv); vec3 col = c.rgb; const vec3 lw = vec3(.299, .587, .114);
        float nw = dot(texture2D(tDiffuse, vUv + vec2(-1., -1.) * px).rgb, lw), ne = dot(texture2D(tDiffuse, vUv + vec2(1., -1.) * px).rgb, lw), sw = dot(texture2D(tDiffuse, vUv + vec2(-1., 1.) * px).rgb, lw), se = dot(texture2D(tDiffuse, vUv + px).rgb, lw), mm = dot(col, lw);
        float lo = min(mm, min(min(nw, ne), min(sw, se))), hi = max(mm, max(max(nw, ne), max(sw, se)));
        if (hi - lo > max(.045, hi * .11)) {
          vec2 dir = vec2(-((nw + ne) - (sw + se)), (nw + sw) - (ne + se)); dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + max((nw + ne + sw + se) * .03, .008)), -6., 6.) * px;
          vec3 A = .5 * (texture2D(tDiffuse, vUv - dir / 6.).rgb + texture2D(tDiffuse, vUv + dir / 6.).rgb), B = A * .5 + .25 * (texture2D(tDiffuse, vUv - dir * .5).rgb + texture2D(tDiffuse, vUv + dir * .5).rgb); float lb = dot(B, lw); col = lb < lo || lb > hi ? A : B;
        }
        float l = dot(col, vec3(.2126, .7152, .0722));
        col = mix(vec3(l), col, uSat);
        col = (col - .5) * 1.06 + .5;
        col *= uTint;
        float d = distance(vUv, vec2(.5));
        col *= 1. - uVig * smoothstep(.3, .9, d);
        col = mix(col, vec3(.6, 0., 0.), uHurt * smoothstep(.25, .8, d));
        col += uFlash;
        gl_FragColor = vec4(clamp(col, 0., 1.), c.a);
      }`,
  });
  composer.addPass(grade);
  return { composer, gtao, bloom, grade };
}
