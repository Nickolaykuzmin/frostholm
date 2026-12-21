// Procedural low-poly models for the player, enemies and bosses + their animation.
import * as THREE from 'three';

const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: .85, ...o });
const glowMat = (hex, k = 6) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) });
function box(w, h, d, mat, x = 0, y = 0, z = 0, parent) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = true; parent?.add(m); return m; }
function sph(r, mat, x = 0, y = 0, z = 0, parent, ws = 10, hs = 8) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), mat); m.position.set(x, y, z); m.castShadow = true; parent?.add(m); return m; }
function cyl(a, b, h, mat, x = 0, y = 0, z = 0, parent, s = 8) { const m = new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, s), mat); m.position.set(x, y, z); m.castShadow = true; parent?.add(m); return m; }
function cone(r, h, mat, x = 0, y = 0, z = 0, parent, s = 6) { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, s), mat); m.position.set(x, y, z); m.castShadow = true; parent?.add(m); return m; }
function pivot(parent, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }

// smooth-shaded materials for the detailed models
const SM = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .75, ...o });
function mk(geo, mat, x = 0, y = 0, z = 0, parent) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent?.add(m); return m; }
const capsule = (r, l, seg = 12) => new THREE.CapsuleGeometry(r, l, 4, seg);

// ---------- weapons ----------
function weaponModels(parent) {
  const metal = SM(0xc3cad2, { metalness: .85, roughness: .3 }), wood = SM(0x6b4a2f, { roughness: .85 }), leather = SM(0x3a2a1a, { roughness: .9 }), gold = SM(0xd9a441, { metalness: .9, roughness: .3 });
  const W = {};
  const g = (k) => { W[k] = pivot(parent, 0, -.66, .04); W[k].rotation.x = -1.15; return W[k]; };
  { const w = g('club'); mk(new THREE.CylinderGeometry(.035, .045, .6, 8).rotateX(Math.PI / 2), wood, 0, 0, .2, w); const h = mk(new THREE.CylinderGeometry(.09, .14, .5, 10).rotateX(Math.PI / 2), wood.clone(), 0, 0, .7, w); w.userData.head = h; for (let k = 0; k < 5; k++) mk(new THREE.ConeGeometry(.03, .09, 5), metal, Math.cos(k * 1.26) * .12, Math.sin(k * 1.26) * .12, .75, w).rotation.z = k * 1.26 - Math.PI / 2; }
  { const w = g('axe'); mk(new THREE.CylinderGeometry(.03, .035, 1.05, 8).rotateX(Math.PI / 2), wood, 0, 0, .42, w); const hd = new THREE.Shape(); hd.moveTo(0, -.05); hd.quadraticCurveTo(.12, -.2, .1, -.32); hd.quadraticCurveTo(.22, -.12, .22, .14); hd.quadraticCurveTo(.12, .1, 0, .07); hd.lineTo(0, -.05); const geo = new THREE.ExtrudeGeometry(hd, { depth: .03, bevelEnabled: false }); geo.rotateY(Math.PI / 2); w.userData.head = mk(geo, SM(0x8a8a86, { metalness: .7, roughness: .4 }), -.015, .05, .82, w); w.userData.head.rotation.x = Math.PI / 2; mk(new THREE.TorusGeometry(.035, .012, 6, 10), leather, 0, 0, .1, w); }
  { const w = g('pick'); mk(new THREE.CylinderGeometry(.03, .035, 1.05, 8).rotateX(Math.PI / 2), wood, 0, 0, .42, w); const h = mk(new THREE.CylinderGeometry(.02, .05, .75, 8), metal.clone(), 0, 0, .9, w); h.rotation.x = 0; w.userData.head = h; }
  { const w = g('sword'); mk(new THREE.CylinderGeometry(.03, .03, .22, 8).rotateX(Math.PI / 2), leather, 0, 0, .04, w); mk(new THREE.SphereGeometry(.05, 10, 8), gold, 0, 0, -.09, w); mk(new THREE.BoxGeometry(.32, .045, .06), gold, 0, 0, .17, w);
    const bg = new THREE.BoxGeometry(.075, .018, .95, 1, 1, 4); bg.translate(0, 0, .67); const bp = bg.attributes.position; for (let i = 0; i < bp.count; i++) if (bp.getZ(i) > 1.1) bp.setX(i, 0); bg.computeVertexNormals();
    w.userData.blade = mk(bg, metal.clone(), 0, 0, 0, w); mk(new THREE.BoxGeometry(.015, .022, .75), SM(0x8a9098, { metalness: .8 }), 0, 0, .6, w); }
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
  const skin = SM(0xf0c4a6, { roughness: .6 }), hair = SM(0x9a5a26, { roughness: .95 }), tunic = SM(0x7a2a22, { roughness: .9 }), wool = SM(0x5b4a3a, { roughness: 1 });
  const leather = SM(0x5a3a22, { roughness: .85 }), metal = SM(0xc3cad2, { metalness: .85, roughness: .3 }), dmetal = SM(0x6a6f76, { metalness: .8, roughness: .45 });
  const gold = SM(0xd9a441, { metalness: .9, roughness: .3 }), fur = SM(0x8a6a4a, { roughness: 1 }), horn = SM(0xeee2c4, { roughness: .5 }), eyeM = SM(0x1a1a1a, { roughness: .2 });
  const body = pivot(g, 0, 0, 0);
  // legs: pivot at the hip, trouser + wrapped shin + boot
  const legs = [-1, 1].map(s => {
    const p = pivot(body, s * .16, .84, 0);
    mk(capsule(.12, .32), wool, 0, -.24, 0, p);
    mk(capsule(.105, .24), wool, 0, -.55, 0, p);
    for (let k = 0; k < 3; k++) mk(new THREE.TorusGeometry(.11, .016, 6, 14).rotateX(Math.PI / 2), leather, 0, -.45 - k * .1, 0, p);
    mk(capsule(.12, .12), leather, 0, -.76, .05, p).scale.set(1, 1, 1.35);
    return p;
  });
  // torso
  const prof = [[0, .8], [.35, .82], [.41, .98], [.39, 1.25], [.41, 1.48], [.34, 1.6], [0, 1.64]].map(([x, y]) => new THREE.Vector2(x, y));
  mk(new THREE.LatheGeometry(prof, 22), tunic, 0, 0, 0, body).scale.set(1, 1, .78);
  mk(new THREE.CylinderGeometry(.42, .46, .36, 22, 1, true), dmetal, 0, 1.0, 0, body).scale.set(1, 1, .8);
  mk(new THREE.TorusGeometry(.41, .045, 8, 28).rotateX(Math.PI / 2), leather, 0, .97, 0, body).scale.set(1, 1, .8);
  mk(new THREE.BoxGeometry(.15, .12, .05), gold, 0, .97, .34, body);
  mk(new THREE.TorusGeometry(.32, .12, 10, 22).rotateX(Math.PI / 2), fur, 0, 1.58, 0, body).scale.set(1, 1, .8);
  // cloak (shown with the fur cloak item)
  const clg = new THREE.PlaneGeometry(.9, 1.15, 6, 8), cp = clg.attributes.position;
  for (let i = 0; i < cp.count; i++) { const x = cp.getX(i), y = cp.getY(i); cp.setZ(i, -Math.cos(x * 2.2) * .12 - (y < 0 ? y * y * .25 : 0)); }
  clg.computeVertexNormals();
  const cloak = mk(clg, SM(0x5a4a3a, { roughness: 1, side: THREE.DoubleSide }), 0, 1.05, -.36, body); cloak.rotation.x = .08; cloak.visible = false;
  // head
  const head = pivot(body, 0, 1.93, 0);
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
    const a = pivot(body, s * .48, 1.52, 0);
    mk(capsule(.1, .26), tunic, 0, -.18, 0, a);
    mk(capsule(.09, .22), skin, 0, -.48, .02, a);
    mk(new THREE.CylinderGeometry(.105, .095, .16, 14), leather, 0, -.48, .02, a);
    mk(new THREE.SphereGeometry(.085, 12, 10), skin, 0, -.68, .03, a);
    return a;
  };
  const armR = arm(1), weapons = weaponModels(armR);
  const armL = arm(-1);
  const shield = new THREE.Group(); shield.position.set(-.1, -.42, .14); shield.rotation.y = -Math.PI / 2 + .25; armL.add(shield);
  const shMat = SM(0x6a4a2a);
  const disc = mk(new THREE.CylinderGeometry(.48, .48, .05, 36), [shMat, new THREE.MeshStandardMaterial({ map: shieldTexture(), roughness: .8 }), shMat], 0, 0, 0, shield); disc.rotation.x = Math.PI / 2;
  const rim = mk(new THREE.TorusGeometry(.48, .028, 8, 36), dmetal, 0, 0, 0, shield);
  mk(new THREE.SphereGeometry(.11, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), dmetal, 0, 0, .03, shield).rotation.x = Math.PI / 2;
  // hand lantern: hangs from the left hand
  const lantern = pivot(armL, 0, -.7, .05); lantern.rotation.x = 1.05; lantern.visible = false;
  mk(new THREE.TorusGeometry(.07, .012, 6, 16), dmetal, 0, -.05, 0, lantern);
  mk(new THREE.ConeGeometry(.12, .09, 8), dmetal, 0, -.15, 0, lantern);
  mk(new THREE.CylinderGeometry(.075, .075, .17, 10), glowMat(0xffb84a, 3), 0, -.28, 0, lantern).castShadow = false;
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; mk(new THREE.CylinderGeometry(.01, .01, .19, 5), dmetal, Math.cos(a) * .095, -.28, Math.sin(a) * .095, lantern); }
  mk(new THREE.CylinderGeometry(.11, .12, .035, 10), dmetal, 0, -.385, 0, lantern);
  g.userData = { body, legs, armR, armL, weapons, shield, lantern, cloak, tunic, rim, shMat, skin, hair, helm, hairCap, beard };
  return g;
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
    if (w.model === 'bow') m.userData.head.material.color.setHex(w.color || 0x6b4a2f);
  }
  u.lantern.visible = !!eq.light; u.shield.visible = !!eq.shield && !eq.light; // one hand: lantern or shield
  if (eq.shield) u.shMat.color.setHex(eq.shield === 'shield_fe' ? 0x6a6f76 : eq.shield === 'shield_cu' ? 0xb8683a : 0x7d5530);
  u.cloak.visible = !!eq.cloak;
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
export function animatePlayer(model, p, dt) {
  const u = model.userData;
  const hs = Math.hypot(p.vel.x, p.vel.z);
  p.phase += dt * hs * 1.5;
  const sw = Math.min(1, hs / 5) * .75;
  u.legs[0].rotation.x = Math.sin(p.phase) * sw; u.legs[1].rotation.x = -Math.sin(p.phase) * sw;
  u.body.rotation.x = 0; u.body.position.y = 0;
  if (p.rollT > 0) { const k = 1 - p.rollT / .55; u.body.rotation.x = k * Math.PI * 2; u.body.position.y = Math.sin(k * Math.PI) * .3 - .3; }
  if (p.blocking) { u.armL.rotation.set(-1.25, 0, .35); }
  else if (u.lantern?.visible) u.armL.rotation.set(-1.05 + Math.sin(p.phase) * sw * .1, 0, .12);
  else u.armL.rotation.set(-Math.sin(p.phase) * sw * .6 - .3, 0, 0);
  if (p.swingT > 0) { const k = 1 - p.swingT / p.swingDur; u.armR.rotation.set(k < .35 ? -2.5 * (k / .35) : -2.5 + (k - .35) / .65 * 3.2, 0, p.combo % 2 ? .5 : -.2); }
  else u.armR.rotation.set(Math.sin(p.phase) * sw * .6 + .15, 0, 0);
  if (!p.onGround && p.rollT <= 0) { u.legs[0].rotation.x = -.5; u.legs[1].rotation.x = .3; }
}

// ---------- creatures ----------
export function makeCreature(def, scale = 1, opts = {}) {
  const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner);
  const m1 = M(def.c1), m2 = M(def.c2 ?? def.c1), eye = glowMat(def.eyes ?? 0xff3a22, opts.boss ? 10 : 7);
  const u = { inner, legs: [], mats: [m1, m2], shape: def.shape, phase: Math.random() * 6 };
  const eyes = (x, y, z, w = .08, p = inner) => { for (const s of [-1, 1]) box(w, w * .7, .03, eye, s * x, y, z, p); };
  switch (def.shape) {
    case 'deer': case 'boar': case 'wolf': {
      const sh = def.shape, S1 = SM(def.c1, { roughness: .95 }), S2 = SM(def.c2 ?? def.c1, { roughness: .95 }); u.mats = [S1, S2];
      const L = sh === 'deer' ? .95 : sh === 'boar' ? .5 : .62, by = L + .22;
      const eyeG = new THREE.SphereGeometry(sh === 'boar' ? .035 : .04, 10, 8);
      // body
      if (sh === 'boar') { mk(new THREE.SphereGeometry(.55, 20, 14), S1, 0, by, 0, inner).scale.set(.85, .82, 1.45); for (let k = 0; k < 9; k++) mk(new THREE.ConeGeometry(.05, .26, 5), S2, 0, by + .42 - Math.abs(k - 3) * .03, .55 - k * .13, inner).rotation.x = -.4; }
      else if (sh === 'wolf') { const b = mk(capsule(.3, .75, 14), S1, 0, by, -.05, inner); b.rotation.x = Math.PI / 2; mk(new THREE.SphereGeometry(.36, 16, 12), S2, 0, by + .08, .42, inner).scale.set(1, 1.05, 1.1); for (let k = 0; k < 7; k++) mk(new THREE.ConeGeometry(.06, .28, 6), S2, 0, by + .36 - k * .02, .42 - k * .14, inner).rotation.x = -.6; }
      else { const b = mk(capsule(.27, .75, 14), S1, 0, by, 0, inner); b.rotation.x = Math.PI / 2; mk(new THREE.SphereGeometry(.2, 12, 10), S2, 0, by - .05, -.45, inner).scale.set(1, .9, .7); mk(new THREE.SphereGeometry(.24, 12, 10), S2, 0, by - .12, .1, inner).scale.set(.9, .5, 1.6); }
      // neck + head
      const head = pivot(inner, 0, by + (sh === 'deer' ? .6 : sh === 'wolf' ? .2 : .02), sh === 'boar' ? .78 : .72);
      if (sh === 'deer') { const n = mk(capsule(.12, .5), S1, 0, -.32, -.1, head); n.rotation.x = -.45; }
      if (sh === 'boar') { mk(new THREE.SphereGeometry(.32, 16, 12), S1, 0, 0, 0, head).scale.set(.95, .9, 1.1); mk(new THREE.CylinderGeometry(.14, .18, .2, 14).rotateX(Math.PI / 2), SM(0xb07a6a), 0, -.07, .33, head); }
      else { mk(new THREE.SphereGeometry(sh === 'wolf' ? .21 : .17, 16, 12), S1, 0, 0, 0, head).scale.set(1, .95, 1.1); mk(new THREE.CylinderGeometry(sh === 'wolf' ? .07 : .06, sh === 'wolf' ? .12 : .1, sh === 'wolf' ? .32 : .28, 12).rotateX(Math.PI / 2), sh === 'deer' ? S2 : S1, 0, -.05, .24, head); mk(new THREE.SphereGeometry(.035, 8, 6), SM(0x151515, { roughness: .3 }), 0, -.04, .39, head); }
      for (const s of [-1, 1]) {
        mk(eyeG, eye, s * (sh === 'boar' ? .13 : .085), sh === 'boar' ? .09 : .05, sh === 'boar' ? .25 : .16, head);
        if (sh === 'boar') { const t = mk(new THREE.TorusGeometry(.12, .025, 6, 10, Math.PI * .7), SM(0xf0ead8, { roughness: .5 }), s * .15, -.05, .3, head); t.rotation.set(0, s * .3, s > 0 ? -.4 : Math.PI + .4); mk(new THREE.ConeGeometry(.08, .16, 8), S2, s * .18, .27, -.05, head).rotation.z = -s * .5; }
        else if (sh === 'wolf') { mk(new THREE.ConeGeometry(.07, .2, 8), S2, s * .11, .2, -.03, head).rotation.z = -s * .25; mk(new THREE.ConeGeometry(.014, .06, 5).rotateX(Math.PI), SM(0xeee2c4), s * .04, -.13, .34, head); }
        else { mk(new THREE.ConeGeometry(.05, .18, 8), S1, s * .14, .14, -.04, head).rotation.z = -s * 1.1; // ears + antlers
          const ant = pivot(head, s * .07, .14, -.02); ant.rotation.z = -s * .35; const am = SM(0xd8ccb0, { roughness: .6 });
          mk(new THREE.CylinderGeometry(.018, .028, .55, 6), am, 0, .27, 0, ant); for (const [y, r] of [[.2, .9], [.38, -.7], [.5, .8]]) { const b2 = pivot(ant, 0, y, 0); b2.rotation.set(-.5, 0, r * s * .6); mk(new THREE.CylinderGeometry(.012, .018, .22, 5), am, 0, .1, 0, b2); } }
      }
      const tail = sh === 'wolf' ? mk(capsule(.07, .45), S2, 0, by + .02, -.72, inner) : mk(capsule(.04, sh === 'boar' ? .2 : .1), S2, 0, by + .05, sh === 'boar' ? -.82 : -.6, inner);
      tail.rotation.x = sh === 'wolf' ? -1.0 : -.8;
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
      const ab = sph(beetle ? .7 : .62, m1, 0, .75, -.55, inner); ab.scale.set(1, beetle ? .55 : .8, 1.2);
      if (beetle) { const st = sph(.71, glowMat(def.c2, 2.2), 0, .78, -.55, inner); st.scale.set(.25, .56, 1.21); }
      else box(.3, .1, .5, m2, 0, 1.1, -.6, inner);
      sph(.38, m1, 0, .7, .3, inner).scale.set(1, .7, 1);
      const head = pivot(inner, 0, .65, .62); sph(.24, m2, 0, 0, 0, head);
      eyes(.09, .06, .2, .06, head); if (!beetle) eyes(.05, .13, .18, .04, head);
      if (beetle) for (const s of [-1, 1]) { const mand = cone(.05, .35, m2, s * .12, -.05, .3, head, 4); mand.rotation.x = -1.4; mand.rotation.z = s * .3; }
      const nl = beetle ? 3 : 4;
      for (let i = 0; i < nl; i++) for (const s of [-1, 1]) {
        const p = pivot(inner, s * .3, .75, .35 - i * .26);
        p.rotation.y = s * (.4 - i * .25);
        const up = box(.07, .07, .7, m1, 0, .15, 0, p); up.position.x = s * .32; up.rotation.z = s * .5; up.rotation.y = Math.PI / 2;
        const lo = box(.06, .8, .06, m2, s * .62, -.28, 0, p); lo.rotation.z = -s * .25;
        p.userData.side = s; p.userData.i = i; u.legs.push(p);
      }
      u.head = head;
      if (opts.boss) { const crown = cone(.3, .5, glowMat(def.glow, 3), 0, .3, 0, head, 5); }
      break;
    }
    case 'biped': case 'golem': {
      const golem = def.shape === 'golem', bony = def.bony;
      const S1 = golem ? M(def.c1) : SM(def.c1, { roughness: .85 }), S2 = golem ? M(def.c2) : SM(def.c2 ?? def.c1, { roughness: .85 }); u.mats = [S1, S2];
      const bone = SM(0xe4dac4, { roughness: .7 });
      const tw = golem ? 1.1 : .6, th = golem ? 1.1 : .8;
      const torso = pivot(inner, 0, golem ? 1.4 : 1.25, 0);
      if (bony) { // skeleton: spine, ribcage, pelvis
        mk(new THREE.CylinderGeometry(.045, .05, .8, 8), bone, 0, 0, -.06, torso);
        for (let k = 0; k < 5; k++) { const rr = .22 - Math.abs(k - 1.5) * .025; mk(new THREE.TorusGeometry(rr, .025, 6, 16, Math.PI * 1.6).rotateX(Math.PI / 2), bone, 0, .3 - k * .12, 0, torso).rotation.y = Math.PI * .7; }
        mk(new THREE.TorusGeometry(.16, .05, 8, 16).rotateX(Math.PI / 2), bone, 0, -.42, 0, torso).scale.set(1, 1, .7);
        u.mats = [bone, bone];
      } else if (golem) { box(tw, th, .8, S1, 0, 0, 0, torso); for (let k = 0; k < 6; k++) box(.3 + Math.random() * .2, .25, .3, S2, (Math.random() - .5) * tw, (Math.random() - .5) * th, .4, torso); }
      else {
        mk(capsule(.27, .35, 14), S1, 0, 0, 0, torso).scale.set(1.05, 1, .72);
        mk(new THREE.TorusGeometry(.29, .045, 8, 22).rotateX(Math.PI / 2), S2, 0, -.3, 0, torso).scale.set(1, 1, .72);
        mk(new THREE.SphereGeometry(.3, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), S2, 0, .2, 0, torso).scale.set(1.15, .5, .8); // shoulder cape / pauldrons
      }
      const head = pivot(torso, 0, th / 2 + (golem ? .3 : .3), golem ? .15 : 0);
      if (def.skull || bony) {
        mk(new THREE.SphereGeometry(.2, 16, 12), bone, 0, .02, 0, head).scale.set(1, 1.1, 1.05);
        mk(new THREE.BoxGeometry(.24, .1, .18), bone, 0, -.15, .06, head);
        for (const s of [-1, 1]) mk(new THREE.SphereGeometry(.055, 8, 6), SM(0x0a0a0a), s * .075, .02, .17, head);
        if (def.skull) for (const s of [-1, 1]) { const hc = mk(new THREE.ConeGeometry(.05, .32, 8), bone, s * .2, .2, 0, head); hc.rotation.z = -s * .7; }
      } else if (golem) box(.55, .45, .5, S2, 0, 0, 0, head);
      else { mk(new THREE.SphereGeometry(.19, 16, 12), S1, 0, 0, 0, head).scale.set(1, 1.1, 1); mk(new THREE.SphereGeometry(.2, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), S2, 0, .03, 0, head); }
      eyes(golem ? .13 : .075, .04, golem ? .26 : .18, golem ? .1 : .055, head);
      if (opts.crown || def.crown) for (let i = 0; i < 5; i++) cone(.06, .35, glowMat(def.glow ?? 0x9ff0ff, 2.5), Math.cos(i * 1.256) * .2, .32, Math.sin(i * 1.256) * .2, head, 6);
      if (def.n === 'Мохобород' || def.moss) for (let i = 0; i < 7; i++) box(.18, .5 + Math.random() * .4, .18, M(0x2f4a22), (Math.random() - .5) * tw, th / 2 + .1, (Math.random() - .5) * .35, torso);
      const limb = (r, l, mat) => bony ? new THREE.Mesh(new THREE.CylinderGeometry(r * .45, r * .45, l, 6), bone) : golem ? null : new THREE.Mesh(capsule(r, l - r * 2), mat);
      const arms = [-1, 1].map(s => {
        const p = pivot(torso, s * (tw / 2 + (golem ? .25 : .08)), th / 2 - .1, 0);
        if (golem) { box(.4, 1.1, .4, S2, 0, -.5, 0, p); box(.5, .45, .5, S2, 0, -1.15, 0, p); }
        else { const up = limb(.085, .36, S1); up.position.y = -.18; up.castShadow = true; p.add(up); const lo = limb(.075, .36, bony ? bone : S2); lo.position.y = -.5; lo.castShadow = true; p.add(lo); mk(new THREE.SphereGeometry(bony ? .04 : .07, 8, 6), bony ? bone : SM(0x6a5040), 0, -.7, 0, p); }
        return p;
      });
      const legL = golem ? .9 : .8;
      u.legs = [-1, 1].map(s => {
        const p = pivot(inner, s * (golem ? .3 : .15), legL, 0);
        if (golem) box(.45, legL, .45, S2, 0, -legL / 2, 0, p);
        else { const a = limb(.1, .42, S2); a.position.y = -.2; a.castShadow = true; p.add(a); const b2 = limb(.085, .42, S2); b2.position.y = -.56; b2.castShadow = true; p.add(b2); mk(capsule(.08, .1), bony ? bone : SM(0x3a2a1a), 0, -legL + .06, .05, p).rotation.x = Math.PI / 2; }
        return p;
      });
      if (def.weapon) {
        const wp = pivot(arms[1], 0, golem ? -1 : -.72, 0), steel = SM(0x9aa3ad, { metalness: .7, roughness: .35 }), wd = SM(0x5a3c22);
        if (def.weapon === 'sword') { mk(new THREE.BoxGeometry(.06, .02, .9), steel, 0, 0, .5, wp); mk(new THREE.BoxGeometry(.22, .04, .04), SM(0x6a5a3a), 0, 0, .06, wp); }
        if (def.weapon === 'axe') { mk(new THREE.CylinderGeometry(.03, .035, 1.1, 8).rotateX(Math.PI / 2), wd, 0, 0, .45, wp); box(.05, .45, .35, SM(def.glow ? 0xcfefff : 0x7a7a74, { metalness: .6 }), 0, .15, .95, wp); }
        if (def.weapon === 'club') { mk(new THREE.CylinderGeometry(.08, .16, 1, 10).rotateX(Math.PI / 2), wd, 0, 0, .5, wp); }
        if (def.weapon === 'staff') { mk(new THREE.CylinderGeometry(.035, .04, 1.6, 8), wd, 0, .3, .1, wp); sph(.14, glowMat(def.proj?.color ?? 0xff33ff, 4), 0, 1.1, .1, wp, 14, 10); }
      }
      if (def.guard) { // tower shield on the left arm
        const sp = pivot(arms[0], -.1, -.55, .25), wd = SM(0x5a3c22), rim = SM(0x6a6f76, { metalness: .7, roughness: .4 });
        box(.08, .9, .62, wd, 0, 0, 0, sp); box(.1, .94, .06, rim, 0, 0, .31, sp); box(.1, .94, .06, rim, 0, 0, -.31, sp); mk(new THREE.SphereGeometry(.09, 10, 8), rim, -.06, 0, 0, sp);
      }
      u.arms = arms; u.head = head; u.torso = torso;
      break;
    }
    case 'blob': {
      const b = sph(.7, new THREE.MeshStandardMaterial({ color: def.c1, roughness: .2, transparent: true, opacity: .85 }), 0, .6, 0, inner, 14, 10); b.scale.set(1, .85, 1);
      u.mats[0] = b.material; u.blob = b;
      sph(.3, m2, 0, .5, 0, inner);
      eyes(.18, .8, .6, .1);
      break;
    }
    case 'frog': {
      const b = sph(.6, m1, 0, .55, 0, inner); b.scale.set(1.1, .7, 1.2);
      sph(.3, m2, 0, .45, .45, inner).scale.set(1.3, .6, 1);
      for (const s of [-1, 1]) { sph(.16, m1, s * .28, .95, .35, inner); box(.1, .1, .03, eye, s * .28, .97, .5, inner); }
      u.legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => { const p = pivot(inner, sx * .5, .4, sz * .4); box(.15, .4, .4, m2, 0, -.2, 0, p); return p; });
      u.head = b;
      break;
    }
    case 'hydra': {
      const b = sph(1.3, m1, 0, 1.1, 0, inner, 12, 8); b.scale.set(1.2, .8, 1.4);
      for (let i = 0; i < 5; i++) cone(.15, .5, m2, 0, 1.9, -.9 + i * .45, inner, 4);
      u.necks = [-1, 0, 1].map((s, i) => {
        const base = pivot(inner, s * .7, 1.5, .9); base.rotation.z = -s * .35;
        const segs = []; let parent = base;
        for (let k = 0; k < 4; k++) { const sg = pivot(parent, 0, k ? .55 : 0, 0); cyl(.25 - k * .03, .3 - k * .03, .6, k % 2 ? m2 : m1, 0, .3, 0, sg); segs.push(sg); parent = sg; }
        const head = pivot(parent, 0, .7, .15); box(.5, .4, .7, m1, 0, 0, .2, head); box(.4, .15, .5, m2, 0, -.18, .3, head); eyes(.15, .12, .5, .09, head);
        return { base, segs, head };
      });
      u.legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => { const p = pivot(inner, sx * 1.1, .7, sz * .9); box(.35, .7, .35, m2, 0, -.35, 0, p); return p; });
      break;
    }
    case 'serpent': {
      const head = pivot(inner, 0, 1.2, 0);
      box(1, .7, 1.4, m1, 0, 0, .2, head); box(.9, .25, 1.1, m2, 0, -.35, .3, head);
      for (const s of [-1, 1]) { cone(.12, .9, glowMat(def.glow, 3), s * .4, .55, -.3, head, 4).rotation.x = -.8; }
      eyes(.3, .15, .92, .14, head);
      u.head = head;
      u.segs = [];
      for (let i = 0; i < 14; i++) {
        const sg = new THREE.Group(); const r = .62 - i * .03;
        const m = sph(r, i % 2 ? m2 : m1, 0, 0, 0, sg, 10, 8); m.scale.set(1, .85, 1.2);
        cone(.12, .5, glowMat(def.glow, 2), 0, r * .9, 0, sg, 4);
        g.add(sg); u.segs.push(sg);
      }
      break;
    }
  }
  if (opts.boss) { const l = new THREE.PointLight(def.glow ?? 0xffffff, 30, 18, 1.5); l.position.y = 2.5; inner.add(l); u.light = l; }
  g.scale.setScalar(scale);
  g.userData = u;
  return g;
}

export function animateCreature(g, dt, speed, atkK, t) {
  const u = g.userData;
  u.phase += dt * (speed * 2.2 + .5);
  const ph = u.phase, mv = Math.min(1, speed / 3);
  switch (u.shape) {
    case 'deer': case 'boar': case 'wolf': case 'frog':
      u.legs.forEach((l, k) => l.rotation.x = Math.sin(ph + (k === 0 || k === 3 ? 0 : Math.PI)) * .7 * mv);
      if (u.head) u.head.rotation.x = atkK > 0 ? -Math.sin(atkK * Math.PI) * .6 : Math.sin(ph * .5) * .05;
      if (u.tail) u.tail.rotation.y = Math.sin(t * 6) * .3;
      if (u.shape === 'frog') u.inner.position.y = Math.abs(Math.sin(ph * .8)) * .25 * mv;
      break;
    case 'spider': case 'beetle':
      u.legs.forEach(l => l.rotation.x = Math.sin(ph * 1.4 + l.userData.i * 1.7 + (l.userData.side > 0 ? Math.PI : 0)) * .45 * mv);
      if (u.head) u.head.rotation.x = atkK > 0 ? -Math.sin(atkK * Math.PI) * .5 : 0;
      break;
    case 'biped': case 'golem':
      u.legs[0].rotation.x = Math.sin(ph) * .7 * mv; u.legs[1].rotation.x = -Math.sin(ph) * .7 * mv;
      u.arms[0].rotation.x = -Math.sin(ph) * .5 * mv;
      u.arms[1].rotation.x = atkK > 0 ? (atkK < .5 ? -2.6 * atkK * 2 : -2.6 + (atkK - .5) * 2 * 3.2) : Math.sin(ph) * .5 * mv;
      break;
    case 'blob': {
      const s = 1 + Math.sin(ph * 1.5) * .12; u.blob.scale.set(s, .85 / s, s); u.inner.position.y = Math.abs(Math.sin(ph * 1.5)) * .2 * mv;
      break;
    }
    case 'hydra':
      u.necks.forEach((n, i) => {
        n.segs.forEach((s, k) => { s.rotation.x = Math.sin(t * 1.3 + i * 2 + k * .6) * .18 + (atkK > 0 && i === (Math.floor(t) % 3) ? -atkK * .4 : 0); s.rotation.z = Math.sin(t * .9 + i + k) * .12; });
        n.head.rotation.x = .6 + Math.sin(t * 2 + i) * .1;
      });
      u.legs.forEach((l, k) => l.rotation.x = Math.sin(ph + (k % 2 ? Math.PI : 0)) * .4 * mv);
      break;
    case 'serpent':
      u.head.rotation.x = atkK > 0 ? -.4 : Math.sin(t * 2) * .1;
      break;
  }
  if (u.light) u.light.intensity = 25 + Math.sin(t * 7) * 8;
}

// serpent body follows a trail of head positions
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
  const l = new THREE.PointLight(def.glow, 12, 14, 1.6); l.position.y = 2.5; g.add(l);
  g.userData = { glyph, light: l };
  return g;
}

export function makeGrave() {
  const g = new THREE.Group();
  box(.5, .8, .12, M(0x6f716e), 0, .4, 0, g);
  box(.9, .12, 1.6, M(0x4a3a2a), 0, .06, .9, g);
  const glow = sph(.12, glowMat(0x9fd8ff, 5), 0, .95, 0, g);
  const l = new THREE.PointLight(0x9fd8ff, 6, 8, 1.5); l.position.y = 1.2; g.add(l);
  return g;
}
