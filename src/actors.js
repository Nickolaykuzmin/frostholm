// Procedural low-poly models for the player, enemies and bosses + their animation.
import * as THREE from 'three';
import { detail, addFur } from './detail.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const M = (color, o = {}) => detail(new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: .85, ...o }), 'rock', { s: .6, bump: .04 });
const glowC = {}, glowMat = (hex, k = 6) => glowC[hex + '_' + k] ||= new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) });
function box(w, h, d, mat, x = 0, y = 0, z = 0, parent) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = true; parent?.add(m); return m; }
function sph(r, mat, x = 0, y = 0, z = 0, parent, ws = 10, hs = 8) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), mat); m.position.set(x, y, z); m.castShadow = true; parent?.add(m); return m; }
function cyl(a, b, h, mat, x = 0, y = 0, z = 0, parent, s = 8) { const m = new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, s), mat); m.position.set(x, y, z); m.castShadow = true; parent?.add(m); return m; }
function cone(r, h, mat, x = 0, y = 0, z = 0, parent, s = 6) { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, s), mat); m.position.set(x, y, z); m.castShadow = true; parent?.add(m); return m; }
function pivot(parent, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }

// smooth-shaded materials for the detailed models
// t = surface pattern; metals get reflections instead
const LOOKS = {
  cloth: { s: 1.6, bump: .0028, amt: .8, rim: .5 }, leather: { s: 1.6, bump: .0028, amt: .8, rim: .45 }, skin: { s: 1.4, bump: .0004, amt: .45, rim: .3 }, wood: { s: 1.6, bump: .004, rim: .2 },
  hide: { s: 1.1, bump: .003, rim: .5 }, scale: { s: .8, bump: .014, rim: .4 }, bone: { s: 1.2, bump: .002, amt: .55, rim: .3 }, wet: { s: .9, bump: .006, amt: .7, rim: .35, env: .5 }, metal: { s: 2, bump: .0003, amt: .5, rim: .1, env: 1.1 },
};
const PATN = { hide: 'cloth', bone: 'rock', wet: 'leather', metal: 'skin' };
let smCache = null; // while one creature is being built, equal materials are shared so its parts can be merged
const SM = (color, o = {}) => { if (!smCache) return newSM(color, o); const key = color + JSON.stringify(o); return smCache[key] ||= newSM(color, o); };
const newSM = (color, { t = 'leather', ...o }) => { const k = o.metalness > .3 ? 'metal' : t; return detail(new THREE.MeshStandardMaterial({ color, roughness: .75, ...o }), PATN[k] || k, LOOKS[k]); };
// Joins the parts of each joint that share a material into one mesh: many small details, few draw calls. `keep` = meshes the game touches later.
function bake(root, keep) {
  const groups = []; root.traverse(o => { if (!o.isMesh) groups.push(o); });
  for (const g of groups) {
    if (g.isLOD) continue; const by = new Map();
    for (const o of g.children) if (o.isMesh && !o.isInstancedMesh && !o.children.length && o.visible && !Array.isArray(o.material) && !keep.has(o)) { const k = o.material.uuid + o.castShadow; if (!by.has(k)) by.set(k, []); by.get(k).push(o); }
    for (const list of by.values()) {
      if (list.length < 2) continue;
      const geos = list.map(o => {
        o.updateMatrix(); const q = o.geometry.clone(); q.morphAttributes = {}; q.clearGroups(); for (const a in q.attributes) if (!['position', 'normal', 'uv'].includes(a)) q.deleteAttribute(a);
        if (!q.index) q.setIndex([...Array(q.attributes.position.count).keys()]); return q.applyMatrix4(o.matrix);
      });
      const geo = mergeGeometries(geos); if (!geo) continue;
      const m = new THREE.Mesh(geo, list[0].material); m.castShadow = list[0].castShadow; for (const o of list) g.remove(o); g.add(m);
    }
  }
}
// a rough boulder with the given overall size
function rock(w, h, d, mat, x, y, z, parent) { const m = mk(new THREE.IcosahedronGeometry(.56, 1), mat, x, y, z, parent), p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + .09 * Math.sin(p.getX(i) * 23 + p.getY(i) * 31 + p.getZ(i) * 17 + w * 9); const q = v => Math.sign(v) * Math.min(.46, Math.abs(v) * k); p.setXYZ(i, q(p.getX(i)), q(p.getY(i)), q(p.getZ(i))); } m.geometry.computeVertexNormals(); m.scale.set(w * 1.12, h * 1.12, d * 1.12); return m; }
function mk(geo, mat, x = 0, y = 0, z = 0, parent) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent?.add(m); return m; }
const capsule = (r, l, seg = 12) => new THREE.CapsuleGeometry(r, l, 4, seg);

// ---------- weapons ----------
function weaponModels(parent) {
  const metal = SM(0xc3cad2, { metalness: .85, roughness: .3 }), wood = SM(0x6b4a2f, { roughness: .85, t: 'wood' }), leather = SM(0x3a2a1a, { roughness: .9 }), gold = SM(0xd9a441, { metalness: .9, roughness: .3 });
  const W = {};
  const g = (k) => { W[k] = pivot(parent, 0, 0, 0); W[k].rotation.x = -1.15; return W[k]; }; // `parent` is the hand: turning it is the wrist
  { const w = g('club'); mk(new THREE.CylinderGeometry(.035, .045, .6, 8).rotateX(Math.PI / 2), wood, 0, 0, .2, w); const h = mk(new THREE.CylinderGeometry(.09, .14, .5, 10).rotateX(Math.PI / 2), wood.clone(), 0, 0, .7, w); w.userData.head = h; for (let k = 0; k < 5; k++) mk(new THREE.ConeGeometry(.03, .09, 5), metal, Math.cos(k * 1.26) * .12, Math.sin(k * 1.26) * .12, .75, w).rotation.z = k * 1.26 - Math.PI / 2; }
  { const w = g('axe'); mk(new THREE.CylinderGeometry(.03, .035, 1.05, 8).rotateX(Math.PI / 2), wood, 0, 0, .42, w); const hd = new THREE.Shape(); hd.moveTo(0, -.05); hd.quadraticCurveTo(.12, -.2, .1, -.32); hd.quadraticCurveTo(.22, -.12, .22, .14); hd.quadraticCurveTo(.12, .1, 0, .07); hd.lineTo(0, -.05); const geo = new THREE.ExtrudeGeometry(hd, { depth: .03, bevelEnabled: false }); geo.rotateY(Math.PI / 2); w.userData.head = mk(geo, SM(0x8a8a86, { metalness: .7, roughness: .4 }), -.015, .05, .82, w); w.userData.head.rotation.x = Math.PI / 2; mk(new THREE.TorusGeometry(.035, .012, 6, 10), leather, 0, 0, .1, w); }
  { const w = g('pick'); mk(new THREE.CylinderGeometry(.03, .035, 1.05, 8).rotateX(Math.PI / 2), wood, 0, 0, .42, w); const h = mk(new THREE.CylinderGeometry(.02, .05, .75, 8), metal.clone(), 0, 0, .9, w); h.rotation.x = 0; w.userData.head = h; }
  { const w = g('sword'); mk(new THREE.CylinderGeometry(.03, .03, .22, 8).rotateX(Math.PI / 2), leather, 0, 0, .04, w); mk(new THREE.SphereGeometry(.05, 10, 8), gold, 0, 0, -.09, w); mk(new THREE.BoxGeometry(.32, .045, .06), gold, 0, 0, .17, w);
    const bg = new THREE.BoxGeometry(.075, .018, .95, 1, 1, 4); bg.translate(0, 0, .67); const bp = bg.attributes.position; for (let i = 0; i < bp.count; i++) if (bp.getZ(i) > 1.1) bp.setX(i, 0); bg.computeVertexNormals();
    w.userData.blade = mk(bg, metal.clone(), 0, 0, 0, w); mk(new THREE.BoxGeometry(.015, .022, .75), SM(0x8a9098, { metalness: .8 }), 0, 0, .6, w); }
  { const w = g('spear'); mk(new THREE.CylinderGeometry(.024, .03, 2, 8).rotateX(Math.PI / 2), wood, 0, 0, .55, w); w.userData.head = mk(new THREE.ConeGeometry(.075, .36, 4).rotateX(Math.PI / 2), metal.clone(), 0, 0, 1.7, w); mk(new THREE.CylinderGeometry(.04, .04, .14, 8).rotateX(Math.PI / 2), leather, 0, 0, 1.48, w); }
  { const w = g('bow'); w.rotation.set(-.2, 0, 0); const arc = mk(new THREE.TorusGeometry(.62, .028, 6, 20, Math.PI * .8), wood.clone(), 0, 0, .12, w); arc.rotation.set(0, Math.PI / 2, Math.PI / 2 + Math.PI * .1); w.userData.head = arc;
    mk(new THREE.CylinderGeometry(.006, .006, 1.18, 4), SM(0xeeeeee), 0, 0, -.06, w); mk(new THREE.CylinderGeometry(.035, .035, .16, 8), leather, 0, 0, .1, w); }
  { const w = g('rod'); mk(new THREE.CylinderGeometry(.012, .03, 1.9, 6).rotateX(Math.PI / 2), wood, 0, 0, .8, w); mk(new THREE.TorusGeometry(.05, .012, 6, 10), metal, 0, -.04, .15, w); w.userData.tip = pivot(w, 0, 0, 1.75); }
  for (const k in W) W[k].visible = false;
  return W;
}

// ---------- player viking (smooth, detailed) ----------
function shieldTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d');
  c.fillStyle = '#e6d6b0'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#8a2a22';
  for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(128, 128); c.arc(128, 128, 130, k * Math.PI / 2, k * Math.PI / 2 + Math.PI / 4); c.fill(); }
  c.strokeStyle = 'rgba(60,40,20,.35)'; c.lineWidth = 3; for (let x = 0; x < 256; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 256); c.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function makePlayerModel() {
  const g = new THREE.Group();
  const skin = SM(0xf0c4a6, { roughness: .6, t: 'skin' }), hair = SM(0x9a5a26, { roughness: .95, t: 'cloth' }), tunic = SM(0x7a2a22, { roughness: .9, t: 'cloth' }), wool = SM(0x5b4a3a, { roughness: 1, t: 'cloth' });
  const leather = SM(0x5a3a22, { roughness: .85 }), metal = SM(0xc3cad2, { metalness: .85, roughness: .3 }), dmetal = SM(0x6a6f76, { metalness: .8, roughness: .45 });
  const gold = SM(0xd9a441, { metalness: .9, roughness: .3 }), fur = SM(0x8a6a4a, { roughness: 1 }), horn = SM(0xeee2c4, { roughness: .5, t: 'bone' }), eyeM = SM(0x1a1a1a, { roughness: .2 });
  const body = pivot(g, 0, 0, 0);
  const hip = pivot(body, 0, .9, 0), upper = pivot(hip, 0, -.9, 0); // the upper body turns and leans at the waist
  const bootM = SM(0x5a3a22, { roughness: .85 }), amuM = SM(0xddcfae, { metalness: .5, roughness: .4 });
  // legs: hip and knee joints, trouser + wrapped shin + boot
  const knees = [], elbows = [];
  const legs = [-1, 1].map(s => {
    const p = pivot(body, s * .16, .84, 0);
    mk(capsule(.12, .32), wool, 0, -.24, 0, p);
    const q = pivot(p, 0, -.4, 0); knees.push(q);
    mk(capsule(.105, .24), wool, 0, -.15, 0, q);
    for (let k = 0; k < 3; k++) mk(new THREE.TorusGeometry(.11, .016, 6, 14).rotateX(Math.PI / 2), leather, 0, -.05 - k * .1, 0, q);
    mk(capsule(.12, .12), bootM, 0, -.36, .05, q).scale.set(1, 1, 1.35);
    return p;
  });
  // torso
  const prof = [[0, .8], [.35, .82], [.41, .98], [.39, 1.25], [.41, 1.48], [.34, 1.6], [0, 1.64]].map(([x, y]) => new THREE.Vector2(x, y));
  mk(new THREE.LatheGeometry(prof, 22), tunic, 0, 0, 0, upper).scale.set(1, 1, .78);
  mk(new THREE.CylinderGeometry(.42, .46, .36, 22, 1, true), dmetal, 0, 1.0, 0, upper).scale.set(1, 1, .8);
  mk(new THREE.TorusGeometry(.41, .045, 8, 28).rotateX(Math.PI / 2), leather, 0, .97, 0, upper).scale.set(1, 1, .8);
  mk(new THREE.BoxGeometry(.15, .12, .05), gold, 0, .97, .34, upper);
  mk(new THREE.TorusGeometry(.32, .12, 10, 22).rotateX(Math.PI / 2), fur, 0, 1.58, 0, upper).scale.set(1, 1, .8); addFur(upper.children[upper.children.length - 1], { len: .06 });
  // cloak (shown with the fur cloak item)
  const clg = new THREE.PlaneGeometry(.9, 1.15, 6, 8), cp = clg.attributes.position;
  for (let i = 0; i < cp.count; i++) { const x = cp.getX(i), y = cp.getY(i); cp.setZ(i, -Math.cos(x * 2.2) * .12 - (y < 0 ? y * y * .25 : 0)); }
  clg.computeVertexNormals();
  const cloak = mk(clg, SM(0x5a4a3a, { roughness: 1, side: THREE.DoubleSide, t: 'cloth' }), 0, 1.05, -.36, upper); cloak.rotation.x = .08; cloak.visible = false;
  // head
  const head = pivot(upper, 0, 1.93, 0);
  mk(new THREE.SphereGeometry(.25, 22, 16), skin, 0, 0, 0, head).scale.set(1, 1.08, 1);
  mk(new THREE.ConeGeometry(.045, .12, 8).rotateX(Math.PI / 2), skin, 0, -.01, .26, head);
  for (const s of [-1, 1]) { mk(new THREE.SphereGeometry(.028, 10, 8), eyeM, s * .085, .05, .22, head); mk(new THREE.BoxGeometry(.1, .025, .03), hair, s * .085, .1, .23, head).rotation.z = -s * .15; }
  const beard = mk(new THREE.SphereGeometry(.235, 18, 12, -Math.PI * .1, Math.PI * 1.2, Math.PI * .55, Math.PI * .45), hair, 0, -.06, .06, head); beard.scale.set(1.02, 1.3, 1.1);
  mk(new THREE.TorusGeometry(.11, .04, 8, 14, Math.PI), hair, 0, -.05, .21, head).rotation.z = Math.PI;
  for (const s of [-1, 1]) { for (let k = 0; k < 4; k++) mk(new THREE.SphereGeometry(.042 - k * .005, 10, 8), hair, s * .08, -.3 - k * .072, .16, head); mk(new THREE.TorusGeometry(.028, .01, 6, 12).rotateX(Math.PI / 2), gold, s * .08, -.57, .16, head); }
  // helmet with nasal guard and outward-curving horns
  const helm = pivot(head, 0, 0, 0);
  mk(new THREE.SphereGeometry(.275, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2), metal, 0, .05, 0, helm);
  mk(new THREE.TorusGeometry(.272, .028, 8, 30).rotateX(Math.PI / 2), gold, 0, .06, 0, helm);
  mk(new THREE.BoxGeometry(.05, .2, .04), metal, 0, -.02, .27, helm);
  // hair shown when the helmet is off
  const hairCap = mk(new THREE.SphereGeometry(.265, 20, 12, 0, Math.PI * 2, 0, Math.PI * .55), hair, 0, .03, -.01, head); hairCap.visible = false;
  for (const s of [-1, 1]) {
    const hp = pivot(helm, s * .25, .15, 0); hp.rotation.z = -s * 1.05;
    mk(new THREE.ConeGeometry(.06, .22, 10), horn, 0, .1, 0, hp);
    const tip = pivot(hp, 0, .2, 0); tip.rotation.z = s * .9; mk(new THREE.ConeGeometry(.04, .2, 10), horn, 0, .09, 0, tip);
  }
  // arms: pivot at the shoulder
  const arm = s => {
    const a = pivot(upper, s * .48, 1.52, 0);
    mk(capsule(.1, .26), tunic, 0, -.18, 0, a);
    const q = pivot(a, 0, -.34, 0); elbows.push(q);
    mk(capsule(.09, .22), skin, 0, -.14, .02, q);
    mk(new THREE.CylinderGeometry(.105, .095, .16, 14), leather, 0, -.14, .02, q);
    mk(new THREE.SphereGeometry(.085, 12, 10), skin, 0, -.34, .03, q);
    return a;
  };
  const armR = arm(1), hand = pivot(elbows[0], 0, -.32, .04), weapons = weaponModels(hand);
  const armL = arm(-1);
  const shield = new THREE.Group(); shield.position.set(-.1, -.08, .14); shield.rotation.y = -Math.PI / 2 + .25; elbows[1].add(shield);
  const shMat = SM(0x6a4a2a, { t: 'wood' });
  const disc = mk(new THREE.CylinderGeometry(.48, .48, .05, 36), [shMat, new THREE.MeshStandardMaterial({ map: shieldTexture(), roughness: .8 }), shMat], 0, 0, 0, shield); disc.rotation.x = Math.PI / 2;
  const rim = mk(new THREE.TorusGeometry(.48, .028, 8, 36), dmetal, 0, 0, 0, shield);
  mk(new THREE.SphereGeometry(.11, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), dmetal, 0, 0, .03, shield).rotation.x = Math.PI / 2;
  // shoulder plates, shown with armour
  const pads = [-1, 1].map(s => { const p = pivot(upper, s * .44, 1.47, 0); p.rotation.z = -s * .5; for (let k = 0; k < 3; k++) mk(new THREE.SphereGeometry(.17 - k * .012, 16, 8, 0, Math.PI * 2, 0, 1.3), k === 1 ? leather : metal, s * k * .035, -k * .06, 0, p).scale.set(1, .75, 1.1); p.visible = false; return p; });
  // the bow that waits on the back, and the amulet on the chest
  const backBow = pivot(upper, 0, 1.2, -.42); backBow.rotation.set(0, Math.PI, .7); const bw = weaponModels(backBow); for (const k in bw) if (k !== 'bow') backBow.remove(bw[k]); bw.bow.visible = true; bw.bow.rotation.set(0, Math.PI / 2, 0); backBow.visible = false;
  const amulet = pivot(upper, 0, 1.36, .36); mk(new THREE.CylinderGeometry(.06, .06, .025, 14).rotateX(Math.PI / 2), amuM, 0, 0, 0, amulet); amulet.visible = false;
  // hand lantern: hangs from the left hand
  const lantern = pivot(elbows[1], 0, -.36, .05); lantern.rotation.x = 1.05; lantern.visible = false;
  mk(new THREE.TorusGeometry(.07, .012, 6, 16), dmetal, 0, -.05, 0, lantern);
  mk(new THREE.ConeGeometry(.12, .09, 8), dmetal, 0, -.15, 0, lantern);
  mk(new THREE.CylinderGeometry(.075, .075, .17, 10), glowMat(0xffb84a, 3), 0, -.28, 0, lantern).castShadow = false;
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; mk(new THREE.CylinderGeometry(.01, .01, .19, 5), dmetal, Math.cos(a) * .095, -.28, Math.sin(a) * .095, lantern); }
  mk(new THREE.CylinderGeometry(.11, .12, .035, 10), dmetal, 0, -.385, 0, lantern);
  const keep = new Set([hairCap, beard, cloak, disc, rim, bw.bow.userData.head]); for (const k in weapons) for (const q in weapons[k].userData) keep.add(weapons[k].userData[q]);
  g.userData = { backBow, backHead: bw.bow.userData.head, amulet, amuM, bootM, pads, body, hip, head, knees, elbows, hand, legs, armR, armL, weapons, shield, lantern, cloak, tunic, rim, shMat, skin, hair, helm, hairCap, beard };
  bake(g, keep); g.scale.setScalar(.77); // 1.8 m with the helmet: rooms are 2 m high and doors 1.8 m
  return g;
}
// a piece of gear by itself, for the stands in a house: weapons point up, armour is a torso
export function gearModel(id, EQUIP) {
  const g = new THREE.Group(), e = EQUIP[id]; if (!e) return g;
  if (e.slot === 'armor') {
    const cloth = SM(e.color || 0x7a5a3a, { t: 'cloth', metalness: id === 'armor_lea' ? 0 : .45 }), trim = SM(0x3a2a1a, { roughness: .9 });
    const b = mk(capsule(.24, .34), cloth, 0, 1.12, 0, g); b.scale.set(1.1, 1, .72); const belt = mk(new THREE.CylinderGeometry(.262, .262, .08, 16), trim, 0, .92, 0, g); belt.scale.set(1.04, 1, .74);
    for (const s of [-1, 1]) mk(new THREE.SphereGeometry(.14, 12, 8), cloth, s * .27, 1.33, 0, g).scale.set(1, .75, 1);
  } else if (e.model) {
    const W = weaponModels(g), w = W[e.model]; for (const k in W) if (W[k] !== w) g.remove(W[k]);
    w.visible = true; w.rotation.set(-Math.PI / 2, 0, 0); const h = w.userData.blade || w.userData.head; if (h && e.color) h.material.color.setHex(e.color);
  }
  bake(g, new Set()); return g;
}
export function dressPlayer(model, eq, EQUIP) {
  const u = model.userData;
  for (const k in u.weapons) u.weapons[k].visible = false;
  const w = EQUIP[eq.weapon];
  if (w?.model) {
    const m = u.weapons[w.model]; m.visible = true;
    if (w.model === 'sword') m.userData.blade.material.color.setHex(w.color || 0xb9c2cc);
    if (w.model === 'pick') m.userData.head.material.color.setHex(w.color || 0xb9c2cc);
    if (w.model === 'axe') m.userData.head.material.color.setHex(w.color || 0x8a8a86);
    if (w.model === 'club') m.userData.head.material.color.setHex(w.color || 0x6b4a2f);
    if (w.model === 'spear') m.userData.head.material.color.setHex(w.color || 0x8a8a86);
    if (w.model === 'bow') m.userData.head.material.color.setHex(w.color || 0x6b4a2f);
  }
  u.lantern.visible = !!eq.light; u.shield.visible = !!eq.shield && !eq.light; // one hand: lantern or shield
  if (eq.shield) u.shMat.color.setHex(eq.shield === 'shield_fe' ? 0x6a6f76 : eq.shield === 'shield_cu' ? 0xb8683a : eq.shield === 'shield_ag' ? 0xd8e0ea : eq.shield === 'shield_fort' ? 0x5a4470 : 0x7d5530);
  u.backBow.visible = !!eq.back && eq.weapon !== eq.back; if (eq.back) u.backHead.material.color.setHex(EQUIP[eq.back]?.color || 0x6b4a2f);
  u.bootM.color.setHex(EQUIP[eq.boots]?.color || 0x5a3a22); u.bootM.metalness = ['boots_fe', 'boots_ag'].includes(eq.boots) ? .45 : 0;
  const am = eq.amulet || eq.amulet2; u.amulet.visible = !!am; if (am) u.amuM.color.setHex(EQUIP[am]?.color || 0xddcfae);
  u.cloak.visible = !!eq.cloak; for (const p of u.pads) p.visible = !!eq.armor;
  u.tunic.color.setHex(eq.armor ? EQUIP[eq.armor].color : (u.tunicBase ?? 0x7c2f24));
  if (eq.armor) u.tunic.metalness = eq.armor === 'armor_lea' ? 0 : .45; else u.tunic.metalness = 0;
}
// hero look: skin, hair & beard colour, tunic colour, helmet on/off, beard on/off
export const LOOK = {
  skin: [0xf0c4a6, 0xdcaa84, 0xb07a52, 0x7a5236], hair: [0x9a5a26, 0x2a1d14, 0xd8c07a, 0xbdbdbd, 0x6a2e14],
  tunic: [0x7c2f24, 0x2f4f7c, 0x3f6a2f, 0x5a3f7c, 0x8a6a2a, 0x3a3a3a],
  skinN: ['Світла', 'Смаглява', 'Засмагла', 'Темна'], hairN: ['Руде', 'Чорне', 'Русяве', 'Сиве', 'Каштанове'], tunicN: ['Червона', 'Синя', 'Зелена', 'Фіолетова', 'Вохра', 'Чорна'],
};
export const randomLook = () => ({ skin: Math.floor(Math.random() * 4), hair: Math.floor(Math.random() * 5), tunic: Math.floor(Math.random() * 6), helm: Math.random() < .6, beard: Math.random() < .8 });
export function applyLook(model, L) {
  const u = model.userData; if (!L || !u.skin) return;
  u.skin.color.setHex(LOOK.skin[L.skin] ?? LOOK.skin[0]); u.hair.color.setHex(LOOK.hair[L.hair] ?? LOOK.hair[0]);
  u.helm.visible = L.helm !== false; u.hairCap.visible = L.helm === false; u.beard.visible = L.beard !== false;
  u.tunicBase = LOOK.tunic[L.tunic] ?? LOOK.tunic[0];
}
// ---------- movement ----------
const ease = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x), mix = (a, b, k) => a + (b - a) * k;
// One blow on a 0..2 clock: 0..1 = wind-up, the blow lands at 1, 1..2 = recovery.
// `a` is the weight of the wind-up pose, `b` of the strike pose. The wind-up is held for a moment and the strike is quick, so it can be read.
const W = { a: 0, b: 0 };
function blow(k) {
  if (k < 1) { const s = k < .78 ? 0 : ((k - .78) / .22) ** 2; W.a = ease(k / .5) * (1 - s); W.b = s; }
  else { W.a = 0; W.b = k < 1.25 ? 1 : 1 - ease((k - 1.25) / .75); }
  return W;
}
// Hero poses, a pair for each blow (wind-up, strike).
// r: weapon arm [x, y, z], re: its elbow, w: wrist, l: other arm, le: its elbow, tw: turn of the waist, ln: lean, st: step
const HERO = {
  slash: [{ r: [-.5, .6, 1.8], re: -.9, w: 1.1, l: [-.5, 0, -.35], le: -.8, tw: .6, ln: .02, st: -.25 }, { r: [.25, -1.75, 1.05], re: -.15, w: 2.2, l: [.45, 0, -.45], le: -.5, tw: -.65, ln: .2, st: .4 }],
  back: [{ r: [-.15, -1.8, 1.05], re: -1, w: 1.2, l: [.3, 0, -.3], le: -.6, tw: -.55, ln: .1, st: -.1 }, { r: [-.2, .35, 1.4], re: -.1, w: 2.1, l: [-.5, 0, -.4], le: -.7, tw: .55, ln: .12, st: .35 }],
  over: [{ r: [-2.7, 0, .15], re: -.8, w: .5, l: [-1, 0, -.3], le: -1, tw: .35, ln: -.18, st: -.3 }, { r: [-.55, -.3, -.05], re: -.1, w: 1.9, l: [.4, 0, -.3], le: -.4, tw: -.4, ln: .42, st: .5 }],
  wide: [{ r: [-.15, .75, 1.5], re: -.5, w: 1.9, l: [-.6, 0, -.3], le: -1, tw: .8, ln: .08, st: -.3 }, { r: [.2, -1.9, 1.2], re: -.1, w: 2.4, l: [.3, 0, -.6], le: -.4, tw: -.8, ln: .22, st: .4 }],
  stab: [{ r: [.75, 0, .2], re: -1.7, w: 2.1, l: [-.9, 0, .2], le: -.5, tw: .5, ln: .02, st: -.25 }, { r: [-1.35, -.1, 0], re: -.1, w: 2.25, l: [.4, 0, -.25], le: -.8, tw: -.5, ln: .28, st: .55 }],
  punch: [{ r: [.5, 0, .25], re: -1.9, w: 0, l: [-1, 0, .25], le: -1.5, tw: .4, ln: .05, st: -.15 }, { r: [-1.5, -.15, 0], re: -.1, w: 0, l: [-.5, 0, .15], le: -1.9, tw: -.55, ln: .15, st: .35 }],
  jab: [{ r: [-1, 0, -.25], re: -1.5, w: 0, l: [.5, 0, -.25], le: -1.9, tw: -.4, ln: .05, st: .15 }, { r: [-.5, 0, -.15], re: -1.9, w: 0, l: [-1.5, .15, 0], le: -.1, tw: .55, ln: .15, st: -.3 }],
  shot: [{ r: [-1.5, 0, 0], re: 0, w: 1.45, l: [-1.45, -.35, 0], le: -1.7, tw: -.3, ln: 0, st: 0 }, { r: [-1.6, 0, .05], re: -.1, w: 1.45, l: [-1.1, -.5, -.5], le: -1.6, tw: -.4, ln: -.06, st: 0 }],
};
const HIT_AT = [.4, .4, .45, .55]; // the part of a swing at which it lands: light, light back, finisher, heavy
function heroBlow(u, p) {
  const w = u.weapons || {}, s = p.style ?? p.combo % 2;
  if (w.bow?.visible) return HERO.shot;
  if (w.spear?.visible) return s === 3 ? HERO.over : HERO.stab;
  if (w.pick?.visible || s >= 2) return HERO.over;
  if (w.axe?.visible) return s ? HERO.back : HERO.wide;
  if (w.sword?.visible || w.club?.visible) return s ? HERO.back : HERO.slash;
  return w.rod?.visible ? HERO.over : s ? HERO.jab : HERO.punch;
}
const J = { r: [0, 0, 0], l: [0, 0, 0] };
export function animatePlayer(model, p, dt) {
  const u = model.userData, hs = Math.hypot(p.vel.x, p.vel.z), run = Math.min(1, hs / 5), fast = Math.min(1, Math.max(0, (hs - 5) / 4));
  p.phase += dt * hs * 1.5; u.t = (u.t || 0) + dt;
  const sw = run * (.62 + fast * .2), sn = Math.sin(p.phase), cs = Math.cos(p.phase), idle = Math.sin(u.t * 1.9) * (1 - run);
  // steps: the knee bends while the leg swings forward
  let h0 = sn * sw, h1 = -sn * sw, k0 = .06 + Math.max(0, -cs) * run * (.95 + fast * .5), k1 = .06 + Math.max(0, cs) * run * (.95 + fast * .5);
  let y = -Math.abs(sn) * run * .055 - .004 * idle, z = 0, rx = 0, tw = sn * run * .16, ln = run * .06 + fast * .16 + idle * .012, w = 0;
  J.r[0] = sn * sw * .75 + .06; J.r[1] = 0; J.r[2] = .1 + idle * .02; J.l[0] = -sn * sw * .75 - .05; J.l[1] = 0; J.l[2] = -.1 - idle * .02;
  let re = -.3 - run * .35 - fast * .5, le = -.35 - run * .35 - fast * .5;
  if (u.lantern?.visible) { J.l[0] = -.75 + sn * sw * .08; le = -.35; J.l[2] = .1; }
  // guard: shield up; it starts with a short push forward
  u.gT = p.blocking ? (u.gT || 0) + dt : 0; u.g = mix(u.g || 0, p.blocking ? 1 : 0, Math.min(1, dt * 22));
  if (u.g > .01) {
    const push = u.gT > 0 && u.gT < .28 ? Math.sin(u.gT / .28 * Math.PI) : 0, g = u.g;
    J.l[0] = mix(J.l[0], -.75 - push * .5, g); J.l[1] = mix(J.l[1], 0, g); J.l[2] = mix(J.l[2], .35, g); le = mix(le, -.75 + push * .5, g);
    tw -= (.3 + push * .3) * g; ln += (.12 + push * .12) * g; y -= .05 * g; h0 -= .3 * g; k0 += .35 * g; h1 += .12 * g; k1 += .3 * g;
  }
  if (p.swingT > 0) {
    const k = 1 - p.swingT / p.swingDur, at = HIT_AT[p.style ?? 0] ?? .4; blow(k < at ? k / at : 1 + (k - at) / (1 - at));
    const [A, B] = heroBlow(u, p), a = W.a, b = W.b, q = 1 - a - b, keepL = u.g > .5 || u.lantern?.visible;
    for (let i = 0; i < 3; i++) { J.r[i] = J.r[i] * q + A.r[i] * a + B.r[i] * b; if (!keepL) J.l[i] = J.l[i] * q + A.l[i] * a + B.l[i] * b; }
    re = re * q + A.re * a + B.re * b; if (!keepL) le = le * q + A.le * a + B.le * b;
    w = w * q + A.w * a + B.w * b; tw = tw * q + A.tw * a + B.tw * b; ln += A.ln * a + B.ln * b;
    const st = (A.st * a + B.st * b) * (1 - run); h0 -= st; h1 += st * .8; k0 += Math.abs(st) * .5; k1 += Math.abs(st) * .4; y -= Math.abs(st) * .09;
  }
  if (!p.onGround && p.rollT <= 0) { h0 = -.75; k0 = 1; h1 = .3; k1 = .5; J.l[2] -= .35; J.r[2] += .35; }
  if (p.rollT > 0) { // tucked in, turning around the middle of the body
    const k = 1 - p.rollT / .55, c = Math.min(1, Math.sin(k * Math.PI) * 2.2), q = 1 - c; rx = ease(k) * Math.PI * 2;
    y = 1.2 - 1.2 * Math.cos(rx) - .42 * c; z = -1.2 * Math.sin(rx);
    h0 = h1 = -1.9 * c; k0 = k1 = 2.1 * c; ln = .75 * c; tw = 0; w = 0;
    J.r[0] = mix(J.r[0], -1.1, c); J.l[0] = mix(J.l[0], -1.1, c); J.r[2] *= q; J.l[2] *= q; re = le = -1.6 * c;
  }
  u.body.rotation.x = rx; u.body.position.set(0, y, z);
  u.legs[0].rotation.x = h0; u.legs[1].rotation.x = h1; u.knees[0].rotation.x = k0; u.knees[1].rotation.x = k1;
  u.hip.rotation.set(ln, tw, 0); u.head.rotation.set(-ln * .6, -tw * .7, 0);
  u.armR.rotation.set(J.r[0], J.r[1], J.r[2]); u.armL.rotation.set(J.l[0], J.l[1], J.l[2]);
  u.elbows[0].rotation.x = re; u.elbows[1].rotation.x = le; u.hand.rotation.x = w;
}

// ---------- creatures ----------
export function makeCreature(def, scale = 1, opts = {}) {
  smCache = {}; const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner);
  const skinT = { spider: 'hide', beetle: 'wet', frog: 'wet', blob: 'wet', hydra: 'scale', serpent: 'scale' }[def.shape] || 'hide', gloss = { beetle: .35, frog: .4, hydra: .55, serpent: .5 }[def.shape] ?? .85;
  const m1 = SM(def.c1, { t: skinT, roughness: gloss }), m2 = SM(def.c2 ?? def.c1, { t: skinT, roughness: gloss }), eye = glowMat(def.eyes ?? 0xff3a22, opts.boss ? 10 : 7);
  const u = { inner, legs: [], mats: [m1, m2], shape: def.shape, phase: Math.random() * 6 };
  const eyes = (x, y, z, w = .08, p = inner) => { for (const s of [-1, 1]) mk(new THREE.SphereGeometry(w * .55, 10, 8), eye, s * x, y, z, p).scale.set(1, .75, .6); };
  const fur = (m, o) => addFur(m, { mats: u.mats, ...o });
  switch (def.shape) {
    case 'deer': case 'boar': case 'wolf': {
      const sh = def.shape, S1 = SM(def.c1, { roughness: .95, t: 'hide' }), S2 = SM(def.c2 ?? def.c1, { roughness: .95, t: 'hide' }); u.mats = [S1, S2];
      const L = sh === 'deer' ? .95 : sh === 'boar' ? .5 : .62, by = L + .22;
      const eyeG = new THREE.SphereGeometry(sh === 'boar' ? .035 : .04, 10, 8);
      // body
      if (sh === 'boar') { { const b = mk(new THREE.SphereGeometry(.55, 20, 14), S1, 0, by, 0, inner); b.scale.set(.85, .82, 1.45); fur(b); } for (let k = 0; k < 9; k++) mk(new THREE.ConeGeometry(.05, .26, 5), S2, 0, by + .42 - Math.abs(k - 3) * .03, .55 - k * .13, inner).rotation.x = -.4; }
      else if (sh === 'wolf') { const b = mk(capsule(.3, .75, 14), S1, 0, by, -.05, inner); b.rotation.x = Math.PI / 2; fur(b, { droop: .4 }); const mane = mk(new THREE.SphereGeometry(.36, 16, 12), S2, 0, by + .08, .42, inner); mane.scale.set(1, 1.05, 1.1); fur(mane, { len: .1 }); for (let k = 0; k < 7; k++) mk(new THREE.ConeGeometry(.06, .28, 6), S2, 0, by + .36 - k * .02, .42 - k * .14, inner).rotation.x = -.6; }
      else { const b = mk(capsule(.27, .75, 14), S1, 0, by, 0, inner); b.rotation.x = Math.PI / 2; fur(b, { len: .028, droop: .3 }); mk(new THREE.SphereGeometry(.2, 12, 10), S2, 0, by - .05, -.45, inner).scale.set(1, .9, .7); mk(new THREE.SphereGeometry(.24, 12, 10), S2, 0, by - .12, .1, inner).scale.set(.9, .5, 1.6); }
      // neck + head
      const head = pivot(inner, 0, by + (sh === 'deer' ? .6 : sh === 'wolf' ? .2 : .02), sh === 'boar' ? .78 : .72);
      if (sh === 'deer') { const n = mk(capsule(.12, .5), S1, 0, -.32, -.1, head); n.rotation.x = -.45; }
      if (sh === 'boar') { { const hd = mk(new THREE.SphereGeometry(.32, 16, 12), S1, 0, 0, 0, head); hd.scale.set(.95, .9, 1.1); fur(hd, { len: .05, face: true }); } mk(new THREE.CylinderGeometry(.14, .18, .2, 14).rotateX(Math.PI / 2), SM(0xb07a6a, { t: 'skin' }), 0, -.07, .33, head); for (const q of [-1, 1]) mk(new THREE.SphereGeometry(.028, 8, 6), SM(0x2a1512), q * .05, -.07, .43, head).scale.z = .4; }
      else { const hd = mk(new THREE.SphereGeometry(sh === 'wolf' ? .21 : .17, 16, 12), S1, 0, 0, 0, head); hd.scale.set(1, .95, 1.1); if (sh === 'wolf') fur(hd, { len: .045, face: true }); mk(new THREE.CylinderGeometry(sh === 'wolf' ? .07 : .06, sh === 'wolf' ? .12 : .1, sh === 'wolf' ? .32 : .28, 12).rotateX(Math.PI / 2), sh === 'deer' ? S2 : S1, 0, -.05, .24, head); mk(new THREE.SphereGeometry(.035, 8, 6), SM(0x151515, { roughness: .3 }), 0, -.04, .39, head); }
      for (const s of [-1, 1]) {
        mk(eyeG, eye, s * (sh === 'boar' ? .13 : .085), sh === 'boar' ? .09 : .05, sh === 'boar' ? .25 : .16, head);
        if (sh === 'boar') { const t = mk(new THREE.TorusGeometry(.12, .025, 6, 10, Math.PI * .7), SM(0xf0ead8, { roughness: .5, t: 'bone' }), s * .15, -.05, .3, head); t.rotation.set(0, s * .3, s > 0 ? -.4 : Math.PI + .4); mk(new THREE.ConeGeometry(.08, .16, 8), S2, s * .18, .27, -.05, head).rotation.z = -s * .5; }
        else if (sh === 'wolf') { mk(new THREE.ConeGeometry(.07, .2, 8), S2, s * .11, .2, -.03, head).rotation.z = -s * .25; mk(new THREE.ConeGeometry(.014, .06, 5).rotateX(Math.PI), SM(0xeee2c4), s * .04, -.13, .34, head); }
        else { mk(new THREE.ConeGeometry(.05, .18, 8), S1, s * .14, .14, -.04, head).rotation.z = -s * 1.1; // ears + antlers
          if (/баран/i.test(def.n)) { const hm = SM(0xb8a888, { roughness: .6, t: 'bone' }); for (let k = 0; k < 9; k++) { const a = -.5 + k * .5, q = .17 - k * .006; const c = mk(new THREE.SphereGeometry(.058 - k * .0045, 10, 8), hm, s * (.1 + k * .013), .1 + Math.cos(a) * q - .06, -.1 - Math.sin(a) * q, head); c.scale.set(1, 1.1, 1.1); } continue; }
          const ant = pivot(head, s * .07, .14, -.02); ant.rotation.z = -s * .35; const am = SM(0xd8ccb0, { roughness: .6, t: 'bone' });
          mk(new THREE.CylinderGeometry(.018, .028, .55, 6), am, 0, .27, 0, ant); for (const [y, r] of [[.2, .9], [.38, -.7], [.5, .8]]) { const b2 = pivot(ant, 0, y, 0); b2.rotation.set(-.5, 0, r * s * .6); mk(new THREE.CylinderGeometry(.012, .018, .22, 5), am, 0, .1, 0, b2); } }
      }
      const tail = sh === 'wolf' ? mk(capsule(.07, .45), S2, 0, by + .02, -.72, inner) : mk(capsule(.04, sh === 'boar' ? .2 : .1), S2, 0, by + .05, sh === 'boar' ? -.82 : -.6, inner);
      tail.rotation.x = sh === 'wolf' ? -1.0 : -.8; if (sh === 'wolf') fur(tail, { len: .06, droop: .3 });
      const bw = sh === 'boar' ? .5 : sh === 'deer' ? .36 : .38, lr = sh === 'deer' ? .055 : sh === 'boar' ? .085 : .07;
      u.legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => {
        const p = pivot(inner, sx * bw * .55, L, sz * (sh === 'boar' ? .5 : .42));
        mk(capsule(lr * 1.25, L * .4), sz > 0 || sh !== 'deer' ? S1 : S1, 0, -L * .28, 0, p);
        mk(capsule(lr, L * .42), S2, 0, -L * .68, sz > 0 ? .02 : -.02, p);
        mk(new THREE.SphereGeometry(lr * 1.3, 8, 6), SM(sh === 'deer' ? 0x2a2018 : def.c2 ?? def.c1), 0, -L + .03, .03, p).scale.set(1, .6, 1.3);
        return p;
      });
      u.head = head; u.tail = tail;
      if (opts.boss) { // storm boar: glowing horns + mane
        for (const s of [-1, 1]) { const hcone = cone(.12, .9, glowMat(def.glow, 3), s * .25, .5, -.05, head, 8); hcone.rotation.z = -s * .6; hcone.rotation.x = -.4; }
        for (let i = 0; i < 6; i++) cone(.1, .5, glowMat(def.glow, 2.5), 0, by + .5, .5 - i * .2, inner, 6);
      }
      break;
    }
    case 'spider': case 'beetle': {
      const beetle = def.shape === 'beetle';
      const ab = sph(beetle ? .7 : .62, m1, 0, .75, -.55, inner, 22, 16); if (!beetle) fur(ab, { len: .07 }); ab.scale.set(1, beetle ? .55 : .8, 1.2);
      if (beetle) { const st = sph(.71, glowMat(def.c2, 2.2), 0, .78, -.55, inner); st.scale.set(.25, .56, 1.21); }
      else box(.3, .1, .5, m2, 0, 1.1, -.6, inner);
      { const th = sph(.38, m1, 0, .7, .3, inner, 18, 12); th.scale.set(1, .7, 1); if (!beetle) fur(th, { len: .05 }); }
      const head = pivot(inner, 0, .65, .62); sph(.24, m2, 0, 0, 0, head, 16, 12);
      eyes(.09, .06, .2, .06, head); if (!beetle) eyes(.05, .13, .18, .04, head);
      if (beetle) for (const s of [-1, 1]) { const mand = cone(.05, .35, m2, s * .12, -.05, .3, head, 4); mand.rotation.x = -1.4; mand.rotation.z = s * .3; }
      const nl = beetle ? 3 : 4;
      for (let i = 0; i < nl; i++) for (const s of [-1, 1]) {
        const p = pivot(inner, s * .3, .75, .35 - i * .26);
        p.rotation.y = -s * (beetle ? .6 - i * .6 : .85 - i * .55);
        const up = mk(new THREE.CapsuleGeometry(.045, .62, 4, 8).rotateX(Math.PI / 2), m1, 0, .15, 0, p); up.position.x = s * .32; up.rotation.z = s * .5; up.rotation.y = Math.PI / 2;
        const lo = mk(new THREE.CylinderGeometry(.04, .012, .84, 8), m2, s * .62, -.28, 0, p); mk(new THREE.SphereGeometry(.05, 8, 6), m1, s * .62, .12, 0, p); lo.rotation.z = -s * .25;
        p.userData.side = s; p.userData.i = i; u.legs.push(p);
      }
      u.head = head;
      if (opts.boss) { const crown = cone(.3, .5, glowMat(def.glow, 3), 0, .3, 0, head, 5); }
      break;
    }
    case 'biped': case 'golem': {
      const golem = def.shape === 'golem', bony = def.bony;
      const nm = def.n.toLowerCase(), is = re => re.test(nm), hairy = is(/шатун/), mossy = def.moss || is(/мохобор/), ghost = is(/привид/), wetB = is(/утоплен/);
      const lava = def.c2 === 0xff5a1a, RM = (c, o) => detail(new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: .85 }), lava ? 'crack' : 'rock', { s: .5, bump: .06, rim: .3, ...o });
      const T1 = hairy || mossy ? 'hide' : wetB ? 'wet' : is(/лісовик/) ? 'leather' : 'cloth';
      const S1 = golem ? RM(def.c1, lava ? { crack: [2.6, .55, .06] } : {}) : SM(def.c1, { roughness: .85, t: T1 }), S2 = golem ? RM(lava ? 0x2a1a18 : def.c2, lava ? { crack: [3.2, .8, .1] } : {}) : SM(def.c2 ?? def.c1, { roughness: .85, t: hairy || mossy ? 'hide' : 'leather' }); u.mats = [S1, S2];
      const bone = SM(def.char || 0xe4dac4, { roughness: .7, t: 'bone' });
      const tw = golem ? 1.1 : .6, th = golem ? 1.1 : .8;
      const torso = pivot(inner, 0, golem ? 1.4 : 1.25, 0);
      if (bony) { // skeleton: spine, ribcage, pelvis
        mk(new THREE.CylinderGeometry(.045, .05, .8, 8), bone, 0, 0, -.06, torso);
        for (let k = 0; k < 5; k++) { const rr = .22 - Math.abs(k - 1.5) * .025; mk(new THREE.TorusGeometry(rr, .025, 6, 16, Math.PI * 1.6).rotateX(Math.PI / 2), bone, 0, .3 - k * .12, 0, torso).rotation.y = Math.PI * .7; }
        mk(new THREE.TorusGeometry(.16, .05, 8, 16).rotateX(Math.PI / 2), bone, 0, -.42, 0, torso).scale.set(1, 1, .7);
        mk(new THREE.CylinderGeometry(.04, .04, .3, 8), bone, 0, .48, -.04, torso); mk(new THREE.CapsuleGeometry(.032, .68, 4, 8).rotateZ(Math.PI / 2), bone, 0, .33, -.02, torso); // neck and collar bones
        for (const s of [-1, 1]) mk(new THREE.SphereGeometry(.06, 10, 8), bone, s * .37, .32, 0, torso);
        if (def.weapon === 'sword' && !def.guard) mk(new THREE.SphereGeometry(.13, 14, 8, 0, Math.PI * 2, 0, 1.4), SM(0x7a6a58, { metalness: .7, roughness: .55 }), -.38, .34, 0, torso);
        mk(new THREE.CylinderGeometry(.17, .24, .34, 14, 1, true), SM(0x4a3a30, { side: THREE.DoubleSide, t: 'cloth' }), 0, -.55, 0, torso).scale.set(1, 1, .7); // torn loincloth
        u.mats = [bone, bone];
      } else if (golem) { rock(tw * 1.1, th * 1.1, .9, S1, 0, 0, 0, torso); for (const s of [-1, 1]) rock(.55, .5, .6, S2, s * tw * .55, th * .4, 0, torso); for (let k = 0; k < 6; k++) rock(.3 + Math.random() * .2, .25, .3, S2, (Math.random() - .5) * tw, (Math.random() - .5) * th, .4, torso); }
      else {
        const chest = mk(capsule(.27, .35, 18), S1, 0, 0, 0, torso); chest.scale.set(1.05, 1, .72); if (hairy || mossy) fur(chest, { len: .09 });
        mk(new THREE.TorusGeometry(.29, .045, 8, 22).rotateX(Math.PI / 2), S2, 0, -.3, 0, torso).scale.set(1, 1, .72);
        mk(new THREE.SphereGeometry(.3, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), S2, 0, .2, 0, torso).scale.set(1.15, .5, .8); // shoulder cape / pauldrons
        mk(new THREE.CylinderGeometry(.085, .11, .2, 12), S1, 0, .46, 0, torso);
        const metalP = SM(def.glow ? 0xa8c4dc : 0x8a8f96, { metalness: .8, roughness: .4 });
        for (const s of [-1, 1]) { const sh = mk(new THREE.SphereGeometry(.13, 14, 10), hairy || mossy ? S1 : S2, s * .34, .28, 0, torso); if (hairy || mossy) fur(sh, { len: .07 }); }
        if (!hairy && !mossy) { mk(new THREE.CylinderGeometry(.27, ghost || is(/відьм|шаман|торгов/) ? .42 : .33, ghost || is(/відьм|шаман|торгов/) ? .8 : .28, 18, 1, true), SM(def.c1, { side: THREE.DoubleSide, roughness: .95, t: 'cloth' }), 0, ghost || is(/відьм|шаман|торгов/) ? -.7 : -.45, 0, torso).scale.set(1, 1, .75); mk(new THREE.BoxGeometry(.11, .1, .04), metalP, 0, -.3, .22, torso); }
        if (is(/розбійник|ватаж/)) { mk(new THREE.BoxGeometry(.07, .68, .03), S2, 0, .02, .2, torso).rotation.z = .7; if (def.weapon === 'axe') { const p = mk(new THREE.SphereGeometry(.16, 14, 8, 0, Math.PI * 2, 0, 1.4), metalP, .36, .31, 0, torso); p.rotation.z = -.4; } }
        if (is(/ярл|король/)) for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const p = mk(new THREE.SphereGeometry(.18 - k * .015, 16, 8, 0, Math.PI * 2, 0, 1.3), metalP, s * (.36 + k * .035), .34 - k * .06, 0, torso); p.rotation.z = -s * .5; }
        if (is(/ярл|черепогол|торгов|лучник/)) fur(mk(new THREE.TorusGeometry(.2, .075, 10, 20).rotateX(Math.PI / 2), SM(is(/ярл/) ? 0xdfe8f0 : 0x6a5038, { t: 'hide' }), 0, .37, 0, torso), { len: .055 });
        if (is(/король|утоплен/)) for (let k = 0; k < 6; k++) { const a = k * 1.05 + .4; mk(new THREE.CylinderGeometry(.03, .008, .4 + (k % 3) * .12, 6), SM(0x2f5a34, { roughness: .4, t: 'wet' }), Math.cos(a) * .27, .06, Math.sin(a) * .2, torso).rotation.z = Math.cos(a) * .2; }
      }
      const head = pivot(torso, 0, th / 2 + (golem ? .3 : .3), golem ? .15 : 0);
      if (def.skull || bony) {
        mk(new THREE.SphereGeometry(.2, 16, 12), bone, 0, .02, 0, head).scale.set(1, 1.1, 1.05);
        mk(new THREE.BoxGeometry(.24, .1, .18), bone, 0, -.15, .06, head);
        for (const s of [-1, 1]) mk(new THREE.SphereGeometry(.055, 8, 6), def.char ? eye : SM(0x0a0a0a), s * .075, .02, .17, head);
        if (def.skull && !is(/відьм|привид/)) for (const s of [-1, 1]) { const hc = mk(new THREE.ConeGeometry(.05, .32, 8), bone, s * .2, .2, 0, head); hc.rotation.z = -s * .7; }
      } else if (golem) { rock(.6, .5, .55, S2, 0, 0, 0, head); rock(.5, .16, .2, S1, 0, .17, .2, head); }
      else { const human = is(/розбійник|торгов/); mk(new THREE.SphereGeometry(.19, 20, 14), human ? SM(0xb98a68, { t: 'skin' }) : S1, 0, 0, 0, head).scale.set(1, 1.1, 1);
        if (hairy || mossy) { fur(head.children[head.children.length - 1], { len: .07, face: true }); mk(new THREE.SphereGeometry(.1, 12, 8), S2, 0, -.07, .13, head).scale.set(1.1, .8, .8); if (mossy) fur(mk(new THREE.ConeGeometry(.15, .42, 14).rotateX(Math.PI), S1, 0, -.27, .12, head), { len: .06 }); }
        else mk(new THREE.ConeGeometry(.035, .1, 8).rotateX(Math.PI / 2), human ? SM(0xb98a68, { t: 'skin' }) : S1, 0, -.02, .2, head); }
      if (!golem && !bony) { // headgear
        const clothM = SM(is(/розбійник/) ? 0x5a2a24 : def.c2 ?? def.c1, { side: THREE.DoubleSide, roughness: 1, t: 'cloth' });
        if (is(/розбійник|привид|торгов/)) { // hood and scarf
          mk(new THREE.SphereGeometry(.225, 22, 14, Math.PI / 2 + .8, Math.PI * 2 - 1.6, 0, 2.2), clothM, 0, .02, -.015, head).scale.set(1, 1.12, 1.08);
          mk(new THREE.ConeGeometry(.12, .24, 12), clothM, 0, .14, -.16, head).rotation.x = -1.1; mk(new THREE.TorusGeometry(.17, .055, 10, 20).rotateX(Math.PI / 2), clothM, 0, -.2, 0, head);
          if (is(/розбійник/)) mk(new THREE.SphereGeometry(.2, 16, 8, 0, Math.PI, 1.62, .9), clothM, 0, 0, .012, head).scale.set(1, 1.1, 1.04); // mask
        } else if (is(/відьм/)) { mk(new THREE.CylinderGeometry(.42, .44, .025, 24), clothM, 0, .13, 0, head).rotation.x = -.08; const h1 = mk(new THREE.ConeGeometry(.21, .5, 16), clothM, 0, .37, -.02, head); h1.rotation.x = -.18; mk(new THREE.ConeGeometry(.07, .22, 10), clothM, 0, .62, -.14, head).rotation.x = -1.1; mk(new THREE.TorusGeometry(.2, .025, 8, 20).rotateX(Math.PI / 2), SM(0xb08a3a, { metalness: .8, roughness: .4 }), 0, .16, 0, head); mk(new THREE.ConeGeometry(.035, .2, 8).rotateX(Math.PI / 2 + .3), S1, 0, -.04, .25, head); }
        else if (is(/лісовик/)) { for (let k = 0; k < 9; k++) { const a = k * .7, l = mk(new THREE.ConeGeometry(.06, .3, 5), SM(k % 2 ? 0x4f7a2c : 0x6a8a34, { t: 'cloth' }), Math.cos(a) * .13, .17, Math.sin(a) * .13 - .03, head); l.rotation.set(Math.sin(a) * .9, 0, -Math.cos(a) * .9); } }
        else if (is(/ярл/)) { mk(new THREE.SphereGeometry(.215, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), SM(0xa8c4dc, { metalness: .85, roughness: .3 }), 0, .03, 0, head); mk(new THREE.BoxGeometry(.04, .18, .03), SM(0xa8c4dc, { metalness: .85, roughness: .3 }), 0, -.02, .215, head); fur(mk(new THREE.ConeGeometry(.13, .36, 14).rotateX(Math.PI), SM(0xe8f0f6, { t: 'hide' }), 0, -.25, .1, head), { len: .05 }); }
        else if (!hairy && !def.skull) mk(new THREE.SphereGeometry(.2, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), S2, 0, .03, 0, head);
      }
      eyes(golem ? .13 : .075, .04, golem ? .26 : .18, golem ? .1 : .055, head);
      if (opts.crown || def.crown) for (let i = 0; i < 5; i++) cone(.06, .35, glowMat(def.glow ?? 0x9ff0ff, 2.5), Math.cos(i * 1.256) * .2, .32, Math.sin(i * 1.256) * .2, head, 6);
      if (def.n === 'Мохобород' || def.moss) for (let i = 0; i < 7; i++) mk(new THREE.ConeGeometry(.1, .4 + Math.random() * .3, 6), SM(0x2f4a22, { t: 'cloth' }), (Math.random() - .5) * tw, th / 2 + .1, (Math.random() - .5) * .35, torso);
      const limb = (r, l, mat) => bony ? new THREE.Mesh(new THREE.CylinderGeometry(r * .45, r * .45, l, 6), bone) : golem ? null : new THREE.Mesh(capsule(r, l - r * 2), mat);
      const elbows = [], knees = [];
      const arms = [-1, 1].map(s => {
        const p = pivot(torso, s * (tw / 2 + (golem ? .25 : .08)), th / 2 - .1, 0);
        const q = pivot(p, 0, golem ? -.55 : -.34, 0); elbows.push(q);
        if (golem) { rock(.45, .7, .45, S2, 0, -.3, 0, p); rock(.42, .65, .42, S1, 0, -.23, 0, q); rock(.58, .5, .58, S2, 0, -.63, 0, q); }
        else { const up = limb(.085, .36, S1); up.position.y = -.18; up.castShadow = true; p.add(up); const lo = limb(.075, .36, bony ? bone : S2); lo.position.y = -.16; lo.castShadow = true; q.add(lo); if (hairy || mossy) { fur(up, { len: .06, droop: .3 }); fur(lo, { len: .06, droop: .3 }); } mk(new THREE.SphereGeometry(bony ? .04 : .07, 8, 6), bony ? bone : hairy || mossy ? S2 : wetB ? S1 : ghost ? S1 : SM(0xa07858, { t: 'skin' }), 0, -.36, 0, q); }
        return p;
      });
      const legL = golem ? .9 : .8;
      u.legs = [-1, 1].map(s => {
        const p = pivot(inner, s * (golem ? .3 : .15), legL, 0);
        if (golem) { rock(.5, legL * .8, .5, S1, 0, -legL * .35, 0, p); rock(.55, legL * .4, .62, S2, 0, -legL * .8, .04, p); }
        else { const a = limb(.1, .42, S2); a.position.y = -.2; a.castShadow = true; p.add(a); if (hairy || mossy) fur(a, { len: .06, droop: .3 }); const q = pivot(p, 0, -.39, 0); knees.push(q); const b2 = limb(.085, .42, S2); b2.position.y = -.17; b2.castShadow = true; q.add(b2); mk(capsule(.08, .1), bony ? bone : SM(0x3a2a1a), 0, -legL + .45, .05, q).rotation.x = Math.PI / 2; }
        return p;
      });
      if (def.weapon) {
        const wp = u.wp = pivot(elbows[1], 0, golem ? -.45 : -.38, 0), steel = SM(0x9aa3ad, { metalness: .7, roughness: .35 }), wd = SM(0x5a3c22, { t: 'wood' });
        if (def.weapon === 'sword') { mk(new THREE.BoxGeometry(.06, .02, .9), steel, 0, 0, .5, wp); mk(new THREE.BoxGeometry(.22, .04, .04), SM(0x6a5a3a), 0, 0, .06, wp); }
        if (def.weapon === 'axe') { mk(new THREE.CylinderGeometry(.03, .035, 1.1, 8).rotateX(Math.PI / 2), wd, 0, 0, .45, wp); { const am = SM(def.glow ? 0xcfefff : 0x8f959c, { metalness: .75, roughness: .4 }), sh = new THREE.Shape(); sh.moveTo(-.07, -.02); sh.quadraticCurveTo(-.12, .2, -.24, .34); sh.quadraticCurveTo(0, .44, .24, .34); sh.quadraticCurveTo(.12, .2, .07, -.02); const ax = mk(new THREE.ExtrudeGeometry(sh, { depth: .03, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 1 }).rotateY(Math.PI / 2), am, -.015, .02, .95, wp); ax.scale.setScalar(1.05); mk(new THREE.CylinderGeometry(.05, .05, .1, 10).rotateX(Math.PI / 2), am, 0, 0, .95, wp); } }
        if (def.weapon === 'club') { mk(new THREE.CylinderGeometry(.08, .16, 1, 10).rotateX(Math.PI / 2), wd, 0, 0, .5, wp); }
        if (def.weapon === 'staff' && is(/лучник/)) { const bow = pivot(wp, 0, 0, .06); mk(new THREE.TorusGeometry(.6, .026, 8, 24, Math.PI * .8).rotateZ(Math.PI * .1).rotateY(-Math.PI / 2).translate(0, -.0, -.2), wd, 0, 0, 0, bow).rotation.x = Math.PI / 2; mk(new THREE.CylinderGeometry(.005, .005, 1.14, 4), SM(0xeeeeee), 0, 0, -.015, bow);
          mk(new THREE.CylinderGeometry(.07, .06, .5, 12), SM(0x4a3020), .08, .12, -.26, torso).rotation.z = -.35; for (let k = 0; k < 4; k++) mk(new THREE.ConeGeometry(.025, .12, 4), SM(0xd8d0c0, { t: 'cloth' }), .16 + (k % 2) * .05, .42, -.24 - (k >> 1) * .04, torso).rotation.z = -.35; }
        else if (def.weapon === 'staff') { mk(new THREE.CylinderGeometry(.035, .04, 1.6, 8), wd, 0, .3, .1, wp); sph(.14, glowMat(def.proj?.color ?? 0xff33ff, 4), 0, 1.1, .1, wp, 14, 10); }
      }
      if (def.guard) { // tower shield on the left arm
        const sp = pivot(elbows[0], -.1, -.21, .25), wd = SM(0x5a3c22, { t: 'wood' }), rim = SM(0x6a6f76, { metalness: .7, roughness: .4 });
        box(.08, .9, .62, wd, 0, 0, 0, sp); box(.1, .94, .06, rim, 0, 0, .31, sp); box(.1, .94, .06, rim, 0, 0, -.31, sp); mk(new THREE.SphereGeometry(.09, 10, 8), rim, -.06, 0, 0, sp);
      }
      Object.assign(u, { arms, elbows, knees, head, torso, golem });
      break;
    }
    case 'fort': { // parts of a stronghold: a gate, an engine that throws bolts, a furnace of bones. The front looks along +z
      const B = (a, b, c, m, x, y, z, p = inner) => mk(new THREE.BoxGeometry(a, b, c), m, x, y, z, p), iron = SM(0x55585e, { roughness: .5, t: 'hide' }); u.mats.push(iron);
      if (def.part === 'gate') {
        for (let k = 0; k < 8; k++) B(.27, 2.1 + (k % 3) * .06, .16, k % 2 ? m1 : m2, -.98 + k * .28, 1.02, -.3); for (const y of [.4, 1.1, 1.75]) B(2.3, .14, .22, iron, 0, y, -.28);
        for (const x of [-.75, 0, .75]) for (const y of [.4, 1.1, 1.75]) mk(new THREE.ConeGeometry(.08, .3, 6).rotateX(Math.PI / 2), iron, x, y, -.05, inner); B(.08, .62, .06, eye, 0, 1.4, -.17); for (const [y, s] of [[1.58, -1], [1.42, -1]]) B(.26, .07, .06, eye, .11, y, -.17).rotation.z = s * .7;
      } else if (def.part === 'bow') {
        for (let k = 0; k < 3; k++) { const a = k * 2.09, l = mk(new THREE.CylinderGeometry(.05, .07, .95, 6), m1, Math.sin(a) * .28, .42, Math.cos(a) * .28, inner); l.rotation.set(Math.cos(a) * -.5, 0, Math.sin(a) * .5); }
        B(.2, .18, 1.7, m1, 0, .95, .15); for (const s of [-1, 1]) { const w = B(.95, .12, .14, m1, s * .5, .98, .72); w.rotation.y = s * .42; const r = mk(new THREE.CylinderGeometry(.012, .012, 1.02, 4), m2, s * .46, .98, .18, inner); r.rotation.set(0, s * .62, Math.PI / 2); } mk(new THREE.CylinderGeometry(.035, .035, 1.4, 6).rotateX(Math.PI / 2), iron, 0, 1.08, .35, inner); mk(new THREE.ConeGeometry(.09, .28, 5).rotateX(Math.PI / 2), eye, 0, 1.08, 1.15, inner); B(.5, .5, .06, iron, 0, 1.1, -.35);
      } else {
        mk(new THREE.CylinderGeometry(.62, .85, 1.1, 8), m1, 0, .5, 0, inner); mk(new THREE.CylinderGeometry(.4, .62, .6, 8), m1, 0, 1.3, 0, inner); const f = mk(new THREE.SphereGeometry(.36, 12, 8), eye, 0, .55, .6, inner); f.scale.set(1, 1.1, .35); mk(new THREE.ConeGeometry(.26, .75, 7), eye, 0, 1.85, 0, inner);
        for (let k = 0; k < 7; k++) { const a = -1.1 + k * .37 + Math.PI / 2, r = mk(new THREE.TorusGeometry(.42, .045, 5, 9, 2.2), m2, Math.cos(k * .9) * .62, .7 + (k % 2) * .4, Math.sin(k * .9) * .62, inner); r.rotation.set(0, a, .4); } for (const s of [-1, 1]) mk(new THREE.SphereGeometry(.17, 10, 8), m2, s * .42, 1.05, .52, inner);
      }
      break;
    }
    case 'blob': {
      const b = sph(.7, detail(new THREE.MeshStandardMaterial({ color: def.c1, roughness: .15, transparent: true, opacity: .82 }), 'skin', { s: .6, bump: .01, env: .9, rim: .8 }), 0, .6, 0, inner, 28, 20); for (let k = 0; k < 5; k++) sph(.05 + (k % 3) * .025, m2, Math.cos(k * 2.4) * .33, .4 + k * .11, Math.sin(k * 2.4) * .33, inner); b.scale.set(1, .85, 1);
      u.mats[0] = b.material; u.blob = b;
      sph(.3, m2, 0, .5, 0, inner);
      eyes(.18, .8, .6, .1);
      break;
    }
    case 'frog': {
      const b = sph(.6, m1, 0, .55, 0, inner, 24, 16); for (let k = 0; k < 12; k++) { const a = k * 2.4, q = .2 + (k % 4) * .1; sph(.04 + (k % 3) * .015, m2, Math.cos(a) * q * 1.1, .55 + .42 * Math.sqrt(1 - q * q * 2.6), Math.sin(a) * q * 1.2 - .05, inner, 8, 6); } b.scale.set(1.1, .7, 1.2);
      sph(.3, m2, 0, .45, .45, inner, 18, 12).scale.set(1.3, .6, 1);
      for (const s of [-1, 1]) { sph(.16, m1, s * .28, .95, .35, inner, 14, 10); mk(new THREE.SphereGeometry(.08, 10, 8), eye, s * .28, .97, .45, inner); }
      u.legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => { const p = pivot(inner, sx * .5, .4, sz * .4); mk(new THREE.SphereGeometry(.2, 12, 8), m1, 0, -.08, 0, p).scale.set(.7, 1, 1.2); mk(new THREE.SphereGeometry(.15, 10, 6), m2, 0, -.36, .1, p).scale.set(1, .3, 1.5); return p; });
      u.head = b;
      break;
    }
    case 'hydra': {
      const b = sph(1.3, m1, 0, 1.1, 0, inner, 28, 20); b.scale.set(1.2, .8, 1.4);
      for (let i = 0; i < 5; i++) cone(.15, .5, m2, 0, 1.9, -.9 + i * .45, inner, 4);
      u.necks = [-1, 0, 1].map((s, i) => {
        const base = pivot(inner, s * .7, 1.5, .9); base.rotation.z = -s * .35;
        const segs = []; let parent = base;
        for (let k = 0; k < 4; k++) { const sg = pivot(parent, 0, k ? .55 : 0, 0); cyl(.25 - k * .03, .3 - k * .03, .62, k % 2 ? m2 : m1, 0, .3, 0, sg, 16); sph(.27 - k * .03, m1, 0, .58, 0, sg, 14, 10); segs.push(sg); parent = sg; }
        const head = pivot(parent, 0, .7, .15); sph(.32, m1, 0, .02, .1, head, 18, 12).scale.set(.95, .8, 1.1); sph(.24, m1, 0, -.02, .42, head, 16, 10).scale.set(.85, .55, 1.3); sph(.22, m2, 0, -.17, .34, head, 14, 8).scale.set(.85, .35, 1.4); eyes(.17, .13, .34, .12, head); for (const q of [-1, 1]) { const h = cone(.05, .35, m2, q * .16, .3, -.08, head, 8); h.rotation.set(-.7, 0, -q * .3); for (let t = 0; t < 2; t++) cone(.02, .1, SM(0xeee2c4, { t: 'bone' }), q * .12, -.13, .5 + t * .1, head, 6).rotation.x = Math.PI; }
        return { base, segs, head };
      });
      u.legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => { const p = pivot(inner, sx * 1.1, .7, sz * .9); mk(capsule(.2, .42), m1, 0, -.28, 0, p); mk(new THREE.SphereGeometry(.24, 12, 8), m2, 0, -.62, .1, p).scale.set(1, .45, 1.35); return p; });
      break;
    }
    case 'serpent': {
      const head = pivot(inner, 0, 1.2, 0);
      sph(.62, m1, 0, .02, 0, head, 24, 16).scale.set(.95, .72, 1.1); sph(.45, m1, 0, -.02, .62, head, 20, 14).scale.set(.95, .6, 1.25); sph(.44, m2, 0, -.26, .45, head, 18, 10).scale.set(.95, .35, 1.5); for (const q of [-1, 1]) for (let t = 0; t < 4; t++) cone(.045, .2, SM(0xeee2c4, { t: 'bone' }), q * (.36 - t * .05), -.2, .55 + t * .17, head, 8).rotation.x = Math.PI;
      for (const s of [-1, 1]) { cone(.12, .9, glowMat(def.glow, 3), s * .4, .55, -.3, head, 4).rotation.x = -.8; }
      eyes(.34, .24, .48, .2, head);
      u.head = head;
      u.segs = [];
      for (let i = 0; i < 14; i++) {
        const sg = new THREE.Group(); const r = .62 - i * .03;
        const m = sph(r, i % 2 ? m2 : m1, 0, 0, 0, sg, 20, 14); m.scale.set(1, .85, 1.2);
        cone(.12, .5, glowMat(def.glow, 2), 0, r * .9, 0, sg, 4);
        g.add(sg); u.segs.push(sg);
      }
      break;
    }
  }
  smCache = null; bake(g, new Set([u.blob, u.head, u.tail]));
  g.scale.setScalar(scale);
  g.userData = u;
  return g;
}

// How foes strike. Each clip is a wind-up pose and a strike pose, blended by the 0..2 clock of blow().
// The order is part of the co-op messages: add new ones at the end.
export const CLIPS = ['over', 'sweep', 'slam', 'shot', 'cast', 'charge', 'leap', 'roar', 'breath'];
// on two legs. r/l: arms, re/le: elbows, w: wrist, tw: turn, ln: lean, c: crouch, z: step forward, hd: head
const TWO = {
  over: [{ r: [-2.75, 0, .2], re: -.9, w: .2, l: [-.8, 0, -.3], le: -.9, tw: .5, ln: -.2, c: .12, z: -.1, hd: .1 }, { r: [-.55, -.25, -.1], re: -.1, w: .9, l: [.5, 0, -.35], le: -.3, tw: -.5, ln: .36, c: .28, z: .28, hd: -.2 }],
  sweep: [{ r: [-.25, .75, 1.5], re: -.6, w: .7, l: [-.6, 0, -.3], le: -.9, tw: .85, ln: .06, c: .22, z: -.08, hd: 0 }, { r: [.15, -1.9, 1.15], re: -.1, w: 1.2, l: [.4, 0, -.6], le: -.3, tw: -.85, ln: .2, c: .2, z: .24, hd: 0 }],
  slam: [{ r: [-2.9, 0, -.15], re: -.5, w: .3, l: [-2.9, 0, .15], le: -.5, tw: 0, ln: -.32, c: 0, z: -.05, hd: -.15 }, { r: [-.75, 0, -.1], re: -.1, w: .8, l: [-.75, 0, .1], le: -.1, tw: 0, ln: .55, c: .5, z: .2, hd: -.3 }],
  shot: [{ r: [-1.5, 0, 0], re: 0, w: 1.5, l: [-1.45, -.35, 0], le: -1.8, tw: -.35, ln: 0, c: .06, z: 0, hd: 0 }, { r: [-1.65, 0, .05], re: -.1, w: 1.5, l: [-1, -.6, -.5], le: -1.6, tw: -.45, ln: -.08, c: .06, z: 0, hd: 0 }],
  cast: [{ r: [-2.5, 0, .3], re: -.3, w: 1.6, l: [-1.3, 0, -.6], le: -.9, tw: .25, ln: -.18, c: 0, z: 0, hd: -.2 }, { r: [-1.45, 0, 0], re: -.05, w: 1, l: [-1.4, 0, 0], le: -.05, tw: 0, ln: .24, c: .15, z: .1, hd: 0 }],
  charge: [{ r: [.6, 0, .3], re: -1.3, w: 0, l: [.6, 0, -.3], le: -1.3, tw: 0, ln: .25, c: .4, z: -.15, hd: -.2 }, { r: [.8, 0, .4], re: -.6, w: .4, l: [-1, 0, .4], le: -1.2, tw: .35, ln: .45, c: .1, z: .1, hd: -.35 }],
  leap: [{ r: [.9, 0, .3], re: -.4, w: 0, l: [.9, 0, -.3], le: -.4, tw: 0, ln: .4, c: .75, z: -.1, hd: -.3 }, { r: [-2.3, 0, .1], re: -.3, w: .5, l: [-2.3, 0, -.1], le: -.3, tw: 0, ln: .2, c: .3, z: .1, hd: -.2 }],
  roar: [{ r: [-.9, 0, -.6], re: -1.6, w: 0, l: [-.9, 0, .6], le: -1.6, tw: 0, ln: .35, c: .4, z: 0, hd: .4 }, { r: [-.4, 0, 1.5], re: -.4, w: .4, l: [-.4, 0, -1.5], le: -.4, tw: 0, ln: -.25, c: .1, z: 0, hd: -.5 }],
};
// everything else. ln: nose down, y/z: body, hd: head, fl/hl: front and hind legs, ry: turn, sq: squash (slimes and frogs)
const BEAST = {
  over: [{ ln: .1, y: -.06, z: -.25, hd: -.35, fl: .3, hl: -.25, ry: 0, sq: -.25 }, { ln: -.08, y: .06, z: .45, hd: .4, fl: -.7, hl: .5, ry: 0, sq: .3 }],
  sweep: [{ ln: 0, y: 0, z: -.1, hd: 0, fl: .1, hl: 0, ry: -.8, sq: -.15 }, { ln: .05, y: 0, z: .1, hd: .1, fl: -.2, hl: .2, ry: .95, sq: .15 }],
  slam: [{ ln: -.6, y: .22, z: -.1, hd: -.2, fl: -.9, hl: .55, ry: 0, sq: .35 }, { ln: .14, y: -.05, z: .3, hd: .3, fl: -.15, hl: .2, ry: 0, sq: -.35 }],
  shot: [{ ln: -.2, y: .02, z: -.15, hd: -.35, fl: 0, hl: 0, ry: 0, sq: .2 }, { ln: .12, y: 0, z: .15, hd: .25, fl: 0, hl: 0, ry: 0, sq: -.2 }],
  charge: [{ ln: .14, y: -.05, z: -.22, hd: .45, fl: 0, hl: -.2, ry: 0, sq: -.2 }, { ln: .1, y: 0, z: .1, hd: .4, fl: 0, hl: 0, ry: 0, sq: .1 }],
  leap: [{ ln: .16, y: -.14, z: -.25, hd: -.3, fl: .45, hl: -.45, ry: 0, sq: -.35 }, { ln: -.2, y: .05, z: .15, hd: .1, fl: -1.1, hl: 1, ry: 0, sq: .35 }],
  roar: [{ ln: .1, y: -.05, z: -.1, hd: .5, fl: 0, hl: 0, ry: 0, sq: -.2 }, { ln: -.14, y: .05, z: .05, hd: -.75, fl: -.2, hl: .1, ry: 0, sq: .25 }],
};
BEAST.cast = BEAST.breath = BEAST.roar; TWO.breath = TWO.roar;

// k: the blow on the 0..2 clock (0 = none), clip: which one. u.stun is set by the game while the foe is stunned.
export function animateCreature(g, dt, speed, k, t, clip) {
  const u = g.userData, n = u.inner;
  u.phase += dt * (speed * 2.2 + .5);
  const ph = u.phase, mv = Math.min(1, speed / 3);
  if (k > 0) { blow(k); if (!(u.k > 0) && u.necks) u.neck = Math.floor(t * 7) % 3; u.a = W.a; u.b = W.b; u.clip = clip; }
  else { const f = Math.exp(-dt * 11); u.a = u.a > .004 ? u.a * f : 0; u.b = u.b > .004 ? u.b * f : 0; } // cut short or done: ease back
  u.k = k;
  if (u.stun && !(u.s > 0)) u.reel = 1; // knocked back first, then it sways
  u.reel = Math.max(0, (u.reel || 0) - dt * 2.6); u.s = u.stun ? Math.min(1, (u.s || 0) + dt * 9) : Math.max(0, (u.s || 0) - dt * 5);
  const a = u.a, b = u.b, s = u.s, reel = u.reel * u.reel;
  if (u.arms) {
    const [A, B] = TWO[u.clip] || TWO.over, q = 1 - a - b, sn = Math.sin(ph), cs = Math.cos(ph), br = Math.sin(t * 1.8 + u.legs[0].id), big = u.golem ? .7 : 1;
    const c = (A.c * a + B.c * b) * (1 - mv * .6) * big + s * .3, step = (b * .4 - a * .2) * (1 - mv);
    for (let i = 0; i < 2; i++) {
      const o = i ? 1 : -1, P = i ? 'r' : 'l', E = i ? 're' : 'le', R = u.arms[i].rotation, gait = -o * sn * .55 * mv * big;
      R.x = -gait * q + A[P][0] * a + B[P][0] * b + s * .25 - reel * .9; R.y = A[P][1] * a + B[P][1] * b;
      R.z = o * (.07 + br * .02) * q + A[P][2] * a + B[P][2] * b + o * s * .3 + o * reel * .7;
      u.elbows[i].rotation.x = (-.22 - mv * .5) * q * big + A[E] * a + B[E] * b - s * .15;
      const f = i ? -1 : 1; // the legs mirror each other
      u.legs[i].rotation.x = f * sn * .62 * mv * big - c - f * step;
      if (u.knees[i]) u.knees[i].rotation.x = .07 + Math.max(0, -f * cs) * .9 * mv + c * 2 + Math.abs(step) * .4;
    }
    if (u.wp) u.wp.rotation.x = A.w * a + B.w * b + s * .5;
    const y = (u.golem ? 0 : -.8 * (1 - Math.cos(c))) - Math.abs(sn) * mv * .04, z = (A.z * a + B.z * b) * (1 - mv) - reel * .25;
    u.torso.rotation.set((A.ln * a + B.ln * b) * .55 + mv * .1 + br * .018 + s * .22, A.tw * a + B.tw * b + sn * .13 * mv, 0);
    u.head.rotation.x = A.hd * a + B.hd * b + s * .4 - br * .02; u.head.rotation.y = -(A.tw * a + B.tw * b) * .7;
    n.position.set(0, y, z); n.rotation.set((A.ln * a + B.ln * b) * .45 - reel * .5, 0, 0);
    if (u.light) u.light.intensity = 25 + Math.sin(t * 7) * 8;
    return;
  }
  const [A, B] = BEAST[u.clip] || BEAST.over, v = f => A[f] * a + B[f] * b, sq = v('sq'), hd = v('hd'), paw = u.clip === 'charge' ? a * Math.sin(t * 15) * .5 : 0;
  n.position.set(0, v('y'), v('z') - reel * .3); n.rotation.set(v('ln') - reel * .35 + s * .08, v('ry'), 0);
  switch (u.shape) {
    case 'deer': case 'boar': case 'wolf': case 'frog': {
      const gait = (1 - a * .8) * mv * (.55 + .2 * Math.min(1, speed / 7)), fast = speed > 5 ? .6 : 0; // a run turns the trot into a bound
      u.legs.forEach((l, i) => { const hind = i > 1; l.rotation.x = Math.sin(ph + (i === 0 || i === 3 ? 0 : Math.PI) * (1 - fast) + (hind ? fast * 2.2 : 0)) * gait + v(hind ? 'hl' : 'fl') + (i === 0 ? paw : 0); });
      if (u.shape === 'frog') { n.position.y += Math.abs(Math.sin(ph * .8)) * .25 * mv; n.scale.set(1 - sq * .4, 1 + sq, 1 - sq * .4); break; } // its "head" is the whole body
      if (fast) n.rotation.x += Math.sin(ph) * .07;
      if (u.head) u.head.rotation.x = hd + Math.sin(ph * .5) * .05 + s * .45;
      if (u.tail) u.tail.rotation.y = Math.sin(t * 6) * .3;
      break;
    }
    case 'spider': case 'beetle': {
      const up = u.clip === 'charge' ? 0 : a * 1.1 - b * .35;
      u.legs.forEach(l => { const q = l.userData; l.rotation.x = Math.sin(ph * 1.4 + q.i * 1.7 + (q.side > 0 ? Math.PI : 0)) * .45 * mv; l.rotation.z = q.side * (q.i === 0 ? up : q.i === 1 ? up * .35 : 0) + q.side * s * -.2; }); // front legs up: a threat
      n.rotation.x -= a * .22; if (u.head) u.head.rotation.x = hd * .7 + s * .3;
      break;
    }
    case 'blob': {
      const w = 1 + Math.sin(ph * 1.5) * .12 - sq * .7, h = .85 / (1 + Math.sin(ph * 1.5) * .12) * (1 + sq) * (1 - s * .25);
      u.blob.scale.set(w, h, w); n.position.y = Math.abs(Math.sin(ph * 1.5)) * .2 * mv;
      break;
    }
    case 'hydra': { // one neck bites, all of them spit or roar
      const one = u.clip === 'over' || u.clip === 'slam';
      n.rotation.x *= .3; n.position.z *= .5;
      u.necks.forEach((e, i) => {
        const on = !one || i === u.neck ? 1 : .15, bend = (-.34 * a + .4 * b) * on;
        e.segs.forEach((q, j) => { q.rotation.x = Math.sin(t * 1.3 + i * 2 + j * .6) * .16 * (1 - a - b) + bend * (j ? 1 : .6) + s * .22; q.rotation.z = Math.sin(t * .9 + i + j) * .12; });
        e.head.rotation.x = .6 + Math.sin(t * 2 + i) * .1 + (a * .5 - b * .5) * on;
      });
      u.legs.forEach((l, i) => l.rotation.x = Math.sin(ph + (i % 2 ? Math.PI : 0)) * .4 * mv);
      break;
    }
    case 'serpent':
      n.rotation.set(0, v('ry') * .5, 0); n.position.set(0, a * .4, 0);
      u.head.rotation.x = Math.sin(t * 2) * .1 * (1 - a - b) - a * .5 + b * .15 + s * .35; u.head.rotation.z = u.clip === 'breath' ? b * Math.sin(t * 13) * .06 : 0;
      break;
  }
  if (u.light) u.light.intensity = 25 + Math.sin(t * 7) * 8;
}
// Death: people drop to their knees and fall on their back, animals roll over. k 0..1
export function animateDeath(g, k, side) {
  const u = g.userData, n = u.inner, f = k * k;
  if (!u.arms) { n.rotation.z = side * f * Math.PI / 2; n.position.y = Math.sin(k * Math.PI) * .3; return; }
  const kneel = Math.sin(Math.min(1, k * 1.25) * Math.PI) * .9;
  n.position.y = f * .15 - kneel * .3; if (u.wp) u.wp.rotation.x = f * 1.5;
  n.rotation.set(-f * Math.PI / 2, 0, side * f * .12); u.torso.rotation.set(kneel * .3, side * f * .2, 0); u.head.rotation.set(kneel * .5 - f * .2, side * f * .5, 0);
  for (let i = 0; i < 2; i++) { const o = i ? 1 : -1; u.legs[i].rotation.x = -kneel - f * (i ? .12 : .4); if (u.knees[i]) u.knees[i].rotation.x = kneel * 1.9 + f * (i ? .1 : .7); u.arms[i].rotation.set(-f * .3, 0, o * (.2 + f * 1.1)); u.elbows[i].rotation.x = -.3; }
}

export function updateSerpentTrail(g, trail) {
  const u = g.userData; if (!u.segs) return;
  const s = g.scale.x;
  u.segs.forEach((sg, i) => {
    const k = Math.min(trail.length - 1, (i + 1) * 4);
    const p = trail[k]; if (!p) return;
    sg.position.set((p.x - g.position.x) / s, (p.y - g.position.y) / s + 1.0 + Math.sin(i * .8 + performance.now() / 300) * .12, (p.z - g.position.z) / s);
    sg.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), -g.rotation.y);
  });
}

export function makeAltar(def) {
  const g = new THREE.Group();
  const stone = M(0x6f716e), dark = M(0x4a4b49);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const p = box(.6, 1.2 + (i % 2) * .6, .6, i % 2 ? stone : dark, Math.cos(a) * 3.6, .6, Math.sin(a) * 3.6, g); p.rotation.y = -a; }
  cyl(2.4, 2.6, .35, dark, 0, .17, 0, g, 12);
  const rune = box(.9, 2.4, .5, stone, 0, 1.5, 0, g);
  const glyph = box(.5, .5, .05, glowMat(def.glow, 4), 0, 1.9, .27, g);
  const glyph2 = box(.5, .5, .05, glowMat(def.glow, 4), 0, 1.9, -.27, g);
  // no lamps of their own here: every lamp in the world costs each pixel, near or far, so the few nearest come from updateLights
  g.userData = { glyph };
  return g;
}

export function makeGrave() {
  const g = new THREE.Group();
  box(.5, .8, .12, M(0x6f716e), 0, .4, 0, g);
  box(.9, .12, 1.6, M(0x4a3a2a), 0, .06, .9, g);
  const glow = sph(.12, glowMat(0x9fd8ff, 5), 0, .95, 0, g);
  return g;
}
