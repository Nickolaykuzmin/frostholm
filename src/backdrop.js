// What is seen behind the windows: a smithy with its fire behind the crafting, a snowy wood at dusk behind the bag, the hero and the map.
// Both are small three-dimensional sets, photographed once by the renderer of the item pictures. Drawn small and shown large, they are softly out of focus.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hewn, cutRock, weather, place, n3 } from './stone.js';
import { limb, firBranch, firCards } from './foliage.js';
import { treeMaterial } from './gfx.js';
import { mulberry } from './noise.js';
import { still } from './studio.js';

const PI = Math.PI, C = h => new THREE.Color(h), S = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .85, ...o }), stoneM = () => new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .9 });
const glow = (w, h, stops, x = .5, y = .5) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), r = g.createRadialGradient(w * x, h * y, 0, w * x, h * y, Math.max(w, h) * .5); for (const [k, v] of stops) r.addColorStop(k, v); g.fillStyle = r; g.fillRect(0, 0, w, h); return new THREE.CanvasTexture(c); };
const light = (s, c, i, d, x, y, z) => { const l = new THREE.PointLight(c, i, d, 1.7); l.position.set(x, y, z); s.add(l); };

function smithy() {
  const s = new THREE.Scene(), q = mulberry(31), M = stoneM(), parts = []; let n = 1; s.background = C(0x0d0b10);
  const add = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); s.add(o); return o; };
  const st = (w, h, d, x, y, z, o = {}) => parts.push(weather(place(hewn(w, h, d, ++n, { cell: .22, rough: .9 }), x, y, z, 0, o.ry || 0, o.rz || 0), o.c ?? 0x6a6568, { moss: -9, seed: n }));
  const wood = std(0x5a3820), dark = std(0x3a2517), iron = std(0x4a4c54, { metalness: .7, roughness: .45 }), gold = std(0xb98a3c, { metalness: .8, roughness: .4 });
  // the wall of boards, beams under the roof, a small blue window
  for (let i = 0; i < 24; i++) add(new THREE.BoxGeometry(.48, 6, .14), i % 3 ? dark : std(0x432b1b), -5.8 + i * .5, 2.4, -2.6 + (q() - .5) * .05); for (const [x, z] of [[-4.6, -.6], [4.7, -.6]]) add(hewn(.42, 5.4, .42, 3), wood, x, 2.4, z);
  add(hewn(12, .4, .44, 5), wood, 0, 4.35, -.7); for (const e of [-1, 1]) { add(hewn(3.2, .3, .3, 7), wood, e * 3.7, 3.7, -.65, 0, 0, e * .72); add(hewn(.34, .34, 5, 8), wood, e * 2.3, 4.7, 0); } add(new THREE.PlaneGeometry(.8, .6), new THREE.MeshBasicMaterial({ color: C(0x4f7fc0).multiplyScalar(1.3) }), 3.1, 3.5, -2.5); add(new THREE.BoxGeometry(.05, .62, .05), wood, 3.1, 3.5, -2.48); add(new THREE.BoxGeometry(.82, .05, .05), wood, 3.1, 3.5, -2.48);
  // the hearth: a bed, an arch of wedges, a hood that narrows upwards
  for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) st(.72, .46, 1.3, -1.45 + i * .72 + (j ? .3 : 0), .1 + j * .45, -1.6); st(3.9, .2, 1.6, 0, .98, -1.55, { c: 0x7a7470 });
  for (let i = 0; i <= 8; i++) { const a = i / 8 * PI, r = 1.26; st(.5, .62, 1.1, Math.cos(a) * r, 1.12 + Math.sin(a) * 1.18, -1.7, { rz: a - PI / 2, c: 0x6d6866 }); } for (const e of [-1, 1]) for (let j = 0; j < 4; j++) st(.72, .52, 1, e * (1.9 - (j % 2) * .06), 1.3 + j * .5, -1.8); for (let j = 0; j < 6; j++) for (let i = 0; i < 4; i++) { const w = 3.7 - j * .36; st(w / 4, .44, .9, -w / 2 + (i + .5) * w / 4, 2.78 + j * .42, -1.9 - j * .05); }
  add(new THREE.PlaneGeometry(2.4, 2), new THREE.MeshBasicMaterial({ color: 0x140703 }), 0, 1.7, -2.1);
  const fire = (x, y, z, w, h, c, a) => { const g = new THREE.Shape(); g.moveTo(-w / 2, 0); g.bezierCurveTo(-w * .7, h * .4, -w * .1, h * .5, x > 0 ? w * .1 : -w * .12, h); g.bezierCurveTo(w * .15, h * .55, w * .72, h * .42, w / 2, 0); add(new THREE.ShapeGeometry(g, 16), new THREE.MeshBasicMaterial({ color: C(c).multiplyScalar(a) }), x, y, z); };
  for (let i = 0; i < 11; i++) { const x = -.85 + i * .17, h = (.55 + q() * .55) * (1 - Math.abs(x) * .45); fire(x, 1.05, -1.75 + q() * .1, .42, h * 1.5, 0xc8380c, 1.3); fire(x + .03, 1.05, -1.6 + q() * .1, .3, h * 1.05, 0xff8a1c, 1.6); fire(x, 1.05, -1.48, .18, h * .6, 0xffd878, 2); }
  for (let i = 0; i < 16; i++) add(cutRock(.1 + q() * .08, i + 1, { detail: 1 }), new THREE.MeshBasicMaterial({ color: C(i % 3 ? 0x2a100a : 0xff6a1c).multiplyScalar(i % 3 ? 1 : 1.5) }), -1 + q() * 2, 1.08, -1.3 + q() * .2);
  // tools, chain, banner, shield, table, barrel
  for (const [x, y] of [[-2.55, 2.6], [-2.2, 2.55], [2.5, 2.7]]) for (const e of [-1, 1]) { add(new THREE.CylinderGeometry(.028, .028, 1.25, 6), iron, x + e * .06, y, -1.2, 0, 0, e * .09); add(new THREE.TorusGeometry(.1, .024, 6, 14, 4), iron, x + e * .08, y + .68, -1.2, 0, 0, e * 1.2); } for (let i = 0; i < 13; i++) add(new THREE.TorusGeometry(.075, .022, 6, 12).scale(1, 1.4, 1), iron, 1.3, 4.2 - i * .15, .1, 0, i % 2 * PI / 2);
  { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 512; const c = cv.getContext('2d'); c.fillStyle = '#5a1f22'; c.beginPath(); c.moveTo(0, 0); c.lineTo(256, 0); c.lineTo(256, 400); c.lineTo(128, 512); c.lineTo(0, 400); c.fill(); c.strokeStyle = '#c08a3c'; c.lineWidth = 9; c.beginPath(); c.moveTo(12, 0); c.lineTo(12, 392); c.lineTo(128, 494); c.lineTo(244, 392); c.lineTo(244, 0); c.stroke(); c.lineWidth = 15; c.lineCap = 'round'; for (const e of [0, PI]) { c.beginPath(); for (let i = 0; i <= 60; i++) { const y = 90 + i * 5; c.lineTo(128 + Math.sin(i / 60 * 9.4 + e) * 52, y); } c.stroke(); } c.beginPath(); c.arc(128, 70, 26, 0, 7); c.stroke();
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; add(new THREE.PlaneGeometry(1.15, 2.3), new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: .5, roughness: 1 }), -1.75, 3.35, -1.25, 0, .1); add(new THREE.CylinderGeometry(.04, .04, 1.4, 8), wood, -1.75, 4.5, -1.25, 0, 0, PI / 2); }
  { const g = new THREE.Group(); g.position.set(3.15, 1.45, -1.3); g.rotation.set(-.14, -.35, 0); for (let i = 0; i < 7; i++) { const x = -.72 + i * .24, h = 2 * Math.sqrt(Math.max(0, .86 ** 2 - x * x)); const o = new THREE.Mesh(new THREE.BoxGeometry(.235, h, .07), std(i % 2 ? 0x8a2f24 : 0xbfa77c)); o.position.x = x; g.add(o); } for (const [r, w, m] of [[.86, .06, iron], [.2, .05, iron]]) g.add(new THREE.Mesh(new THREE.TorusGeometry(r, w, 8, 40), m)); g.add(new THREE.Mesh(new THREE.SphereGeometry(.18, 20, 12), gold)); s.add(g); }
  add(hewn(2.4, .16, 1.1, 11), wood, 3.6, .62, .1, 0, -.12); for (const x of [2.7, 4.5]) add(hewn(.2, .9, .2, 12), wood, x, .1, .3); add(new THREE.CylinderGeometry(.5, .44, 1.2, 18), wood, -3.5, .35, -.9); for (const y of [-.05, .75]) add(new THREE.TorusGeometry(.5, .04, 6, 24).rotateX(PI / 2), iron, -3.5, y, -.9); add(new THREE.BoxGeometry(14, .1, 8), std(0x2a1c14), 0, -.32, 0);
  // the anvil on its block: a waist, a long horn, a bright face
  const steel = std(0x565a64, { metalness: .55, roughness: .42, flatShading: true }), A = new THREE.Group(); A.position.set(-.36, -.34, 1.75); const put = (g, x, y, z, rz = 0, ry = 0) => { const o = new THREE.Mesh(g, steel); o.position.set(x, y, z); o.rotation.set(0, ry, rz); A.add(o); };
  put(hewn(1.35, .26, .6, 21, { rough: .3 }), .05, .86, 0); put(hewn(.7, .4, .42, 22, { rough: .4 }), 0, .58, 0); put(hewn(1.1, .24, .62, 23, { rough: .5 }), 0, .3, 0); put(new THREE.ConeGeometry(.17, .85, 12).scale(1, 1, 1.25), -.98, .88, 0, PI / 2); put(hewn(.42, .16, .46, 24, { rough: .3 }), .82, .9, 0); const bl = new THREE.Mesh(new THREE.CylinderGeometry(.62, .68, .7, 16), wood); bl.position.y = -.16; A.add(bl); s.add(A);
  const rock = new THREE.Mesh(mergeGeometries(parts), M); s.add(rock); s.traverse(o => { if (o.isMesh && !o.material.isMeshBasicMaterial) o.castShadow = o.receiveShadow = true; });
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(256, 256, [[0, 'rgba(255,150,50,.32)'], [.4, 'rgba(255,100,20,.2)'], [1, 'rgba(255,80,10,0)']]), blending: THREE.AdditiveBlending, depthWrite: false })); halo.scale.setScalar(4); halo.position.set(0, 1.5, -.6); s.add(halo);
  s.add(new THREE.HemisphereLight(0x5a6a94, 0x2a1a12, .9)); light(s, 0xff8a36, 10, 11, 0, 1.7, -.4); light(s, 0xff9a48, 16, 9, .2, 1.2, 3.4); light(s, 0x6f9ae0, 9, 9, 3.2, 3.6, -.8); light(s, 0xffb060, 8, 8, -3.6, 2.6, 1.4);
  const spark = new THREE.MeshBasicMaterial({ color: C(0xffa040).multiplyScalar(2) }); for (let i = 0; i < 46; i++) add(new THREE.SphereGeometry(.008 + q() * .016, 5, 4), spark, -1.4 + q() * 2.8, 1.2 + q() * 2.6, -.6 + q() * 2.2);
  const cam = new THREE.PerspectiveCamera(38, 16 / 9, .1, 40); cam.position.set(-1.17, .75, 9.2); cam.lookAt(-1.17, .42, 0); return [s, cam]; // the fire is seen between the two boards, above the card
}

function wood() {
  const s = new THREE.Scene(), q = mulberry(7), HAZE = C(0x55689c); s.background = C(0x5f73a8); s.fog = new THREE.Fog(HAZE, 7, 40); const TM = treeMaterial(), RM = stoneM();
  { const g = new THREE.PlaneGeometry(70, 50, 110, 80).rotateX(-PI / 2), p = g.attributes.position, K = new Float32Array(p.count * 3), a = C(0x8ea4d2), b = C(0xdfe8fa), c = C(0); for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i) - 14, h = (n3(x * .22, 1, z * .22) - .5) * 1.5 * S(1, 6, Math.abs(x + 3.4)) + (n3(x * .9, 4, z * .9) - .5) * .16; p.setXYZ(i, x, h, z); c.copy(a).lerp(b, S(.3, .7, n3(x * .5, 2, z * .5))); K.set([c.r, c.g, c.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(K, 3)); g.computeVertexNormals(); s.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }))); }
  const fir = (x, z, H, seed) => { const Q = [], r = mulberry(seed); for (let i = 0; i < 11; i++) { const k = i / 10, n = Math.round(7 - 3 * k); for (let j = 0; j < n; j++) firBranch(Q, H * (.16 + k * .8), i * 2.4 + (j + r() * .4) / n * 6.283, (H * .26 * (1 - k) ** .85 + .2) * (.8 + r() * .3), .36, .3, j % 2 ? 0x2b4a44 : 0x35574a, .8 + r() * .4, seed * 91 + i * 17 + j, r() < .7); } const o = new THREE.Mesh(firCards(Q), TM), t = new THREE.Mesh(limb([[0, -.3, 0, H * .035], [0, H * .5, 0, H * .02], [0, H * .97, 0, .02]], 0x3a2a22, 7), RM); for (const m of [o, t]) { m.position.set(x, -.1, z); s.add(m); } };
  for (const [x, z, H] of [[-7.6, -2, 8], [-5.9, -6, 9], [-9.6, -7, 10], [7.4, -3, 8.6], [5.6, -7.5, 9.4], [9.6, -7, 10.5], [2.4, -11, 10], [-2.6, -12, 10], [-6.6, -14, 11], [6.8, -14, 11], [0, -17, 11], [11.6, -12, 11], [-12, -13, 11], [3.8, -19, 12], [-4.4, -20, 12], [-9.4, -21, 12], [9, -21, 12]]) fir(x, z, H, 5 + Math.round(x * 13 + z * 7 + 400));
  for (const [x, z, r] of [[-6.4, 1.9, .8], [-5, 2.6, .5], [5.4, 1.6, .9], [6.9, 2.4, .7], [2.2, 3.2, .35], [-1, 3.4, .3], [8.4, .2, 1.1]]) { const o = new THREE.Mesh(weather(place(cutRock(r, Math.round(r * 30), { sq: .7 }), x, r * .2, z), 0x5a6078, { moss: -9, seed: 3 }), RM); s.add(o); const w = new THREE.Mesh(new THREE.SphereGeometry(r * .92, 20, 10, 0, PI * 2, 0, 1.15).scale(1, .72, 1), std(0xd6e2f8)); w.position.set(x, r * .24, z); s.add(w); }
  s.add(new THREE.HemisphereLight(0x9ab0ea, 0x54608a, 1.7)); const m = new THREE.DirectionalLight(0xb9c8ff, 1.3); m.position.set(-4, 7, 3); s.add(m); light(s, 0xff9a4a, 60, 10, -3.6, 1.1, 3); light(s, 0xffa860, 12, 7, 6.6, .9, 3);
  const flake = new THREE.MeshBasicMaterial({ color: 0xdfe8ff, transparent: true, opacity: .75, fog: false }); for (let i = 0; i < 90; i++) { const o = new THREE.Mesh(new THREE.SphereGeometry(.012 + q() * .02, 5, 4), flake); o.position.set(-6 + q() * 12, q() * 5, 1 + q() * 4); s.add(o); }
  const cam = new THREE.PerspectiveCamera(40, 16 / 9, .1, 80); cam.position.set(0, 1.7, 8.4); cam.lookAt(0, 2, 0); return [s, cam];
}

const made = {};
// name: 'smithy' or 'wood'. The picture becomes a CSS variable, --b-smithy or --b-wood
export function backdrop(name) {
  if (made[name]) return; made[name] = true;
  still(name === 'smithy' ? smithy : wood, 960, 540).then(url => document.documentElement.style.setProperty('--b-' + name, `url(${url})`));
}
