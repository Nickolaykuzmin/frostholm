// How the foes of each land fight, on top of the common moves in updateEnemies (game.js). Only the host runs this; guests see it through
// what is sent anyway: place, height, clip, circles and patches on the ground.
//  hills: a boar or a ram that runs into a tree or a stone is stunned. woods: spiders hang on a thread and web the ground, shields cover archers.
//  wolves of every land circle, bite from two sides in turn and lose heart without their leader. swamp: the drowned lie in the mud.
//  peaks: a yeti pounces. burnt lands: a fire beetle bursts after death.
export function createTactics(c) {
  const { THREE, enemies, world, UI, rand, angDiff } = c, V3 = THREE.Vector3, q = [], bombs = [], STILL = { dir: null, sp: 0 }, HANG = 3.3, MUD = -1.3;
  const tag = (e, t, k = '#9fd8ff') => UI.floatText(e.g.position.clone().add(new V3(0, e.size * 2 + .7, 0)), t, k), wolf = e => e.def.shape === 'wolf' && !e.bossDef, free = e => !e.remote && !e.tame && !e.trader && !e.bossDef;
  const strike = (e, a) => { e.atk = a; e.atkT = 0; return STILL; };
  let clock = 0;

  // ---- hidden foes ----
  const threadGeo = new THREE.CylinderGeometry(.012, .012, 1, 4).translate(0, .5, 0), threadMat = new THREE.MeshBasicMaterial({ color: 0xdfe4ea, transparent: true, opacity: .7 }); threadGeo.userData.shared = true;
  function thread(e, on) { if (!on) { if (e.line) e.line.visible = false; return; } if (!e.line) { e.line = new THREE.Mesh(threadGeo, threadMat); e.line.position.set(0, .8, -1.2); e.line.scale.set(1 / e.size, 7 / e.size, 1 / e.size); e.g.add(e.line); } e.line.visible = true; }
  function settle(e, always = false) { // called for foes that the land itself brings
    if (c.D() || e.lead || e.aggro && !e.def.beh) return; const p = e.g.position;
    if (e.type === 'spider' && (always || Math.random() < .6)) {
      let best = null, bd = 1e9; for (const r of world.query(p.x, p.z, 16, q)) if (r.alive && !r.young && ['pine', 'pine_dark', 'oak'].includes(r.kind)) { const d = Math.hypot(r.x - p.x, r.z - p.z); if (d < bd) { bd = d; best = r; } } if (!best) return;
      const a = rand(0, 6.28), l = best.r + 1.15 * e.size; p.x = best.x + Math.sin(a) * l; p.z = best.z + Math.cos(a) * l; e.home.set(p.x, 0, p.z); e.lurk = 'web'; e.hop = HANG; e.aggro = false; thread(e, true);
    } else if (e.type === 'drowned' && (always || Math.random() < .65)) { e.lurk = 'mud'; e.hop = MUD * e.size; e.aggro = false; }
  }
  function lurk(e, dt, d, toP, T) { // waits until somebody comes near or it is hurt
    const web = e.lurk === 'web'; if (web) e.g.rotation.y += Math.sin(clock * .7 + e.nid) * dt * .3;
    const wake = e.aggro || e.hitT > 0 || d < 8.5 && !T.dead && !c.passive(); if (!wake) return;
    e.lurk = null; e.aggro = true; e.returning = false; tag(e, '❗', '#ffd27a');
    if (web) { thread(e, false); if (d > 12) return; strike(e, { k: 'leap', wind: .6, dir: toP.clone(), dist: Math.max(.1, d - .7), from: HANG, dmgK: 1 }); c.telegraph(T.pos.x, T.pos.z, 1.9 + e.size * .6, 1.05); c.snd('growl', e.g.position, { pitch: 1.7, vol: .6 }); }
    else { strike(e, { k: 'rise', wind: .85, clip: 'roar' }); c.burst(e.g.position.clone().add(new V3(0, 1.4, 0)), 0x3a3a24, 14, 4, .8); c.snd('splash', e.g.position, { pitch: .7 }); c.snd('growl', e.g.position, { pitch: .7 }); }
  }
  // the height above the ground, when no common move sets it
  function lift(e, dt) { if (e.atk?.k === 'rise') { const k = Math.min(1, e.atkT / e.atk.wind); e.hop = MUD * e.size * (1 - k * k * (3 - 2 * k)); } else if (e.hop && !e.atk && !e.lurk) e.hop = Math.abs(e.hop) < .08 ? 0 : e.hop * Math.max(0, 1 - dt * 9); }

  // ---- free to act: what to do instead of the common move, or null ----
  const pack = (e, T) => enemies.filter(o => wolf(o) && free(o) && !o.raid && o.aggro && !(o.fleeT > 0) && o.stun <= 0 && Math.hypot(o.g.position.x - T.pos.x, o.g.position.z - T.pos.z) < 18).sort((a, b) => a.nid - b.nid);
  function circle(e, dt, d, toP, T) {
    const L = pack(e, T), n = L.length; if (n < 2 || d > 13) { e.dash = 0; return null; }
    if (!e.howled && e === (L.find(o => o.lead) || L[0])) { for (const o of L) o.howled = true; if (d > 5) { c.snd('howl', e.g.position, { vol: .6, pitch: 1 }); return strike(e, { k: 'howl', wind: .7, clip: 'roar' }); } }
    const R = 4.3 + e.size * .5; e.cd -= dt;
    if (e.dash > 0) { e.dash -= dt; if (e.cd <= 0) { e.cd += dt; return null; } e.dash = 0; } // runs in and bites by the common rules, then goes back to the circle
    const busy = L.filter(o => o !== e && (o.dash > 0 || o.atk && o.atk.k !== 'howl')).length, me = Math.atan2(-toP.x, -toP.z);
    if (e.cd <= 0 && busy < (n > 2 ? 2 : 1) && d < R + 2.5) { const other = L.find(o => o !== e && o.dash > 0); if (!other || Math.abs(angDiff(Math.atan2(other.g.position.x - T.pos.x, other.g.position.z - T.pos.z), me)) > 1.1) { e.dash = 2.2; return null; } } // the second one comes from another side
    const first = L[0].g.position, a0 = Math.atan2(first.x - T.pos.x, first.z - T.pos.z), i = L.indexOf(e), side = L[0].nid % 2 ? 1 : -1, want = i ? angDiff(me, a0 + i * 6.283 / n) : side * .6, out = Math.max(-1, Math.min(1, (R - d) / 1.2));
    const along = Math.abs(want) < .12 ? 0 : Math.sign(want), dir = new V3(-toP.x * out - toP.z * along, 0, -toP.z * out + toP.x * along); if (dir.lengthSq() < .02) return { dir: null, sp: 0 }; return { dir: dir.normalize(), sp: e.def.speed * (Math.abs(out) > .6 ? .85 : .5), turn: true };
  }
  function cover(e, dt, d, toP) { // a shield bearer stands between the hero and the nearest archer
    if (d > 22) return null; let best = null, bd = 15; for (const o of enemies) if (o !== e && free(o) && o.aggro && o.def.atk === 'ranged' && o.def.shape === 'biped' && !!o.def.bony === !!e.def.bony) { const l = o.g.position.distanceTo(e.g.position); if (l < bd) { bd = l; best = o; } } if (!best) return null; best.shy = .5; if (d < 4.4) return null; // he fights himself when the hero is close
    const b = best.g.position, T = { x: e.g.position.x + toP.x * d, z: e.g.position.z + toP.z * d }, l = Math.hypot(T.x - b.x, T.z - b.z) || 1; if (l < 4.5) return null;
    const x = b.x + (T.x - b.x) / l * 2.3 - e.g.position.x, z = b.z + (T.z - b.z) / l * 2.3 - e.g.position.z, m = Math.hypot(x, z); e.cd = Math.max(0, e.cd - dt); return m < .45 ? STILL : { dir: new V3(x / m, 0, z / m), sp: Math.min(e.def.speed * 1.15, m * 3) };
  }
  function plan(e, dt, d, toP, T) {
    if (!free(e) || e.raid || !c.level(e, T)) return null;
    if (e.type === 'spider') { e.webT = (e.webT ?? rand(1, 4)) - dt; if (e.webT <= 0 && d > 4.5 && d < 12 && !c.wall(e, T)) { e.webT = rand(9, 13); const x = T.pos.x + T.vel.x * .3, z = T.pos.z + T.vel.z * .3; c.telegraph(x, z, 2.2, .8, 0xdfe8f0); c.snd('swing', e.g.position, { pitch: .6 }); return strike(e, { k: 'web', wind: .8, clip: 'shot', x, z }); } return null; }
    if (e.type === 'yeti') { if (!c.D() && e.cd <= dt && d > 6 && d < 11) { c.telegraph(T.pos.x, T.pos.z, 1.9 + e.size * .6, 1.25); c.snd('roar', e.g.position, { vol: .35 }); return strike(e, { k: 'leap', wind: .8, dir: toP.clone(), dist: d - .8, dmgK: 1 }); } return null; }
    if (wolf(e) && !c.D() && !e.champion) return circle(e, dt, d, toP, T);
    if (e.def.guard) return cover(e, dt, d, toP); if (e.shy > 0) { e.shy -= dt; e.cd += dt * .75; } // behind a shield an archer takes his time
    return null;
  }
  // the moment a move of this file lands
  function land(e) { const a = e.atk; if (a.k !== 'web') return; c.addZone(a.x, a.z, 2.2, 5, 0xdfe6ee, { k: 'slow', dmg: 1 }); c.burst(new V3(a.x, c.gY(a.x, a.z) + .3, a.z), 0xe8edf2, 10, 3, .6); c.snd('place', { x: a.x, z: a.z }, { pitch: 1.4 }); }

  // ---- the charge of a boar or a ram ----
  function run(e, dt, toP, k) { // it aims while it paws the ground, then it cannot turn
    if (k < .5) e.atk.dir.copy(toP); if (k < 1 && (e.pawT = (e.pawT || 0) - dt) <= 0) { e.pawT = .2; const r = e.g.rotation.y, p = e.g.position; c.burst(new V3(p.x + Math.sin(r) * .5 * e.size, p.y + .1, p.z + Math.cos(r) * .5 * e.size), 0x6b5a40, 3, 1.8, .45); }
  }
  function crash(e, x, z, want, dt) { // moved much less than it wanted: something stands in the way
    const a = e.atk; if (a?.k !== 'charge' || e.atkT <= a.wind || !(want > 0) || !free(e)) return; const p = e.g.position, done = (p.x - x) * a.dir.x + (p.z - z) * a.dir.z; a.block = done < want * .55 ? (a.block || 0) + dt : 0; if (a.block < .05) return;
    e.atk = null; e.stun = 2; e.cd = 1; e.kb.set(-a.dir.x * 3, 0, -a.dir.z * 3); e.crashed = (e.crashed || 0) + 1; tag(e, '💥 Врізався!', '#ffd27a'); c.snd('boom', p, { vol: .5 }); c.snd('chop', p, { pitch: .6 }); c.burst(new V3(p.x + a.dir.x * .8, p.y + .7, p.z + a.dir.z * .8), 0x7a6a4c, 12, 4, .7);
    if (c.near(p) < 14) c.shake(.16);
  }
  // ---- after a death ----
  function fell(e) {
    if (e.line) e.line.visible = false;
    if (e.lead) { let any = false; for (const o of enemies) if (o !== e && o.type === e.type && free(o) && !o.raid && !o.dungeon && o.g.position.distanceTo(e.g.position) < 26) { any = true; o.fled = o.lost = true; o.fleeT = 6 + Math.random(); o.atk = null; o.hop = 0; o.dash = 0; o.lurk = null; } if (any) tag(e, '😨 Ватажка немає: тікають!'); }
    if (e.type === 'beetle' && !e.minion && !e.small) { const p = e.g.position; c.telegraph(p.x, p.z, 2.7, 1.4, 0xff6a1a); bombs.push({ x: p.x, z: p.z, y: p.y, t: 1.4, dmg: e.dmg * .25 }); }
  }
  function tick(dt) {
    clock += dt; for (let i = bombs.length - 1; i >= 0; i--) { const b = bombs[i]; if ((b.t -= dt) > 0) continue; bombs.splice(i, 1); c.burst(new V3(b.x, b.y + .5, b.z), 0xff7a1a, 26, 7, .8, true); c.snd('boom', b, { vol: .6, pitch: 1.3 }); c.inArea(b.x, b.z, 2.7, T => Math.abs(T.pos.y - b.y) < 2 && c.hurtT(T, b.dmg, b)); }
  }
  // the head of a circling wolf stays on its prey
  function look(e, toP, on, dt) { const h = e.g.userData.head; if (!h) return; const a = on ? Math.max(-1.1, Math.min(1.1, angDiff(e.g.rotation.y, Math.atan2(toP.x, toP.z)))) : 0; h.rotation.y += (a - h.rotation.y) * Math.min(1, dt * 6); }
  return { settle, lurk, lift, plan, land, run, crash, fell, tick, look, thread, clear: () => { bombs.length = 0; } };
}
