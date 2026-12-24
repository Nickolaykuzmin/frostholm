// Tamed animals that know where they are going: a grid laid over the ground, the way around walls (A*), pens closed by fences, a trough with hay.
// A pet opens a gate on its way and shuts it behind itself; over a fence with no gate it jumps, but only to get home.
import * as THREE from 'three';
const V3 = THREE.Vector3, C = .5, OFF = 8192, WALL = 1, GATE = 2, FENCE = 3, FLOOR = 4, DOOR = 5, FULL = 300; // cell, metres; seconds a portion of hay lasts
export const TROUGH_MAX = 60;
const key = (i, j) => (i + OFF) * 16384 + j + OFF, ci = v => Math.floor(v / C), cc = i => (i + .5) * C;

export function createHerd(c) {
  const { world, builder, enemies, RES, NW } = c;
  let built = new Map(), base = new Map(), pens = new Map(), sig = NaN, sigT = 0, baseT = 0, clock = 0, budget = 0;
  const local = (o, x, z) => { const dx = x - o.cx, dz = z - o.cz, k = Math.cos(o.rot), s = Math.sin(o.rot); return [dx * k - dz * s, dx * s + dz * k]; };
  const isGate = p => p.id === 'gate' || p.id === 'door', troughs = () => builder.pieces.filter(p => p.id === 'trough');
  function cover(o, grow, fn) { const R = Math.hypot(o.hx, o.hz) + grow; for (let i = ci(o.cx - R); i <= ci(o.cx + R); i++) for (let j = ci(o.cz - R); j <= ci(o.cz + R); j++) { const [x, z] = local(o, cc(i), cc(j)); if (Math.abs(x) < o.hx + grow && Math.abs(z) < o.hz + grow) fn(key(i, j)); } }
  function refresh() { // buildings, whenever something was built, broken, opened or shut
    let h = builder.pieces.length; for (const p of builder.pieces) h = (Math.imul(h, 31) + (p.x * 8 | 0) * 7 + (p.z * 8 | 0) * 13 + (p.y * 4 | 0) + p.id.length + (p.open ? 1 : 0)) | 0; if (h === sig) return; sig = h; built = new Map(); pens = new Map();
    // a floor means people live or work there: never a part of a pen, crossed only when there is no other way
    for (const p of builder.pieces) if ((p.id === 'floor' || p.id === 'sfloor') && p.y < world.groundY(p.x, p.z) + 1.3) cover({ cx: p.x, cz: p.z, rot: p.rot, hx: 1, hz: 1 }, 0, k => built.set(k, FLOOR));
    for (const p of builder.pieces) {
      const g = world.groundY(p.x, p.z), kind = p.id === 'fence' ? FENCE : WALL; if (p.y > g + 1.3) continue;
      for (const o of p.solids) if (!o.door && o.y0 < g + 1.1 && o.y1 > g + .3) cover(o, .32, k => { if (built.get(k) !== WALL) built.set(k, kind); });
      if (p.id === 'stairs') cover({ cx: p.x, cz: p.z, rot: p.rot, hx: 1, hz: 1 }, .2, k => built.set(k, WALL));
    }
    for (const p of builder.pieces) if (isGate(p) && p.y < world.groundY(p.x, p.z) + 1.3) cover({ cx: p.x, cz: p.z, rot: p.rot, hx: .36, hz: .55 }, 0, k => built.set(k, p.id === 'gate' ? GATE : DOOR));
  }
  function open(i, j) { // is the bare ground walkable: no water, no trees, no stones
    const k = key(i, j); let v = base.get(k); if (v !== undefined) return v; const x = cc(i), z = cc(j), y = world.groundY(x, z);
    v = y > .3 && world.slopeAt(x, z) < 1.3 && !world.query(x, z, 2.5, []).some(r => r.r && r.alive && !RES[r.kind].pickup && !RES[r.kind].bush && Math.hypot(r.x - x, r.z - z) < r.r + .35)
      && !builder.statics.some(s => Math.abs(s.x - x) < 7 && Math.abs(s.z - z) < 7 && (!s.owner || s.owner.parent) && (s.dome ? Math.hypot(s.x - x, s.z - z) < s.dome.r + .3 : s.solids.some(o => { if (o.y0 > y + 1.1 || o.y1 < y + .3) return false; const [a, b] = local(o, x, z); return Math.abs(a) < o.hx + .32 && Math.abs(b) < o.hz + .32; })));
    base.set(k, v); return v;
  }
  const kindAt = (x, z) => built.get(key(ci(x), ci(z)));
  let jump = false; // may the way lead over a fence
  const price = (i, j) => { const k = built.get(key(i, j)); if (k === WALL || !open(i, j)) return Infinity; return k === GATE ? 6 : k === DOOR ? 8 : k === FLOOR ? 2.5 : k === FENCE ? jump ? 4 : Infinity : 1; };
  function clear(ax, az, bx, bz) { const d = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(d / .2)); for (let s = 0; s <= n; s++) { const i = ci(ax + (bx - ax) * s / n), j = ci(az + (bz - az) * s / n); if (built.get(key(i, j)) || !open(i, j)) return false; } return true; }

  // ---------- the way from a to b: a list of points, or null ----------
  // Searched from the far end: a goal inside a closed pen is found shut after a few steps, not after searching the whole meadow.
  function path(ax, az, bx, bz) {
    let l = search(bx, bz, ax, az); if (!l) { jump = true; try { l = search(bx, bz, ax, az); } finally { jump = false; } }
    return l && smooth(l.reverse(), ax, az, bx, bz);
  }
  function search(ax, az, bx, bz, max = 10000) {
    const si = ci(ax), sj = ci(az), ti = ci(bx), tj = ci(bz), t = key(ti, tj), G = new Map(), from = new Map(), done = new Set(), heap = [];
    const est = (i, j) => { const a = Math.abs(i - ti), b = Math.abs(j - tj); return Math.max(a, b) + .414 * Math.min(a, b); };
    const push = n => { let q = heap.length; heap.push(n); while (q) { const u = q - 1 >> 1; if (heap[u][0] <= n[0]) break; heap[q] = heap[u]; q = u; } heap[q] = n; };
    const pop = () => { const top = heap[0], n = heap.pop(); if (heap.length) { let q = 0; for (;;) { let k = q * 2 + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++; if (heap[k][0] >= n[0]) break; heap[q] = heap[k]; q = k; } heap[q] = n; } return top; };
    G.set(key(si, sj), 0); push([est(si, sj), si, sj]);
    for (let n = 0; heap.length && n < max; n++) {
      const [, i, j] = pop(), k = key(i, j); if (done.has(k)) { n--; continue; } done.add(k);
      if (k === t) { const cells = []; for (let q = k; q !== undefined; q = from.get(q)) cells.push([Math.floor(q / 16384) - OFF, q % 16384 - OFF]); return cells.reverse(); }
      const g = G.get(k); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const end = i + a === ti && j + b === tj, w = end ? 1 : price(i + a, j + b); if (w === Infinity) continue; // the animal itself may be leaning on a fence
        if (a && b && !end && (price(i + a, j) !== 1 || price(i, j + b) !== 1 || w !== 1)) continue; const nk = key(i + a, j + b), ng = g + (a && b ? 1.414 : 1) * w; if (ng < (G.get(nk) ?? Infinity)) { G.set(nk, ng); from.set(nk, k); push([ng + est(i + a, j + b), i + a, j + b]); } }
    }
    return null;
  }
  function smooth(cells, ax, az, bx, bz) { // straight lines where nothing is in the way, every step kept where a gate or a fence is
    const pts = cells.map(([i, j]) => [cc(i), cc(j)]); if (!pts.length) return null; pts[0] = [ax, az]; pts[pts.length - 1] = [bx, bz]; const out = []; let at = 0;
    while (at < pts.length - 1) { let k = at + 1; for (let q = Math.min(pts.length - 1, at + 40); q > at + 1; q--) if (clear(...pts[at], ...pts[q])) { k = q; break; } out.push(pts[k]); at = k; } return out.length ? out : [[bx, bz]];
  }

  // ---------- pens ----------
  function region(x, z, max) { // everything reachable without passing a gate or a fence; `closed` when it ends before max cells
    const i0 = ci(x), j0 = ci(z), seen = new Set(), l = [], q = [[i0, j0]]; const ok = (i, j) => !built.get(key(i, j)) && open(i, j); if (!ok(i0, j0)) return null; seen.add(key(i0, j0));
    for (let h = 0; h < q.length; h++) { const [i, j] = q[h]; l.push([cc(i), cc(j)]); if (l.length >= max) return { cells: l, seen, closed: false }; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = key(i + a, j + b); if (!seen.has(k) && ok(i + a, j + b)) { seen.add(k); q.push([i + a, j + b]); } } }
    return { cells: l, seen, closed: true };
  }
  const beside = (p, d) => [[0, d], [0, -d], [d + .5, 0], [-d - .5, 0]].map(([a, b]) => { const k = Math.cos(p.rot), s = Math.sin(p.rot); return [p.x + a * k + b * s, p.z - a * s + b * k]; });
  function penOf(home) {
    const id = Math.round(home.x) + ':' + Math.round(home.z), old = pens.get(id); if (old && clock - old.at < 20) return old; const near = (p, r) => Math.hypot(p.x - home.x, p.z - home.z) < r; let best = null;
    const T = troughs().filter(p => near(p, 45)).sort((a, b) => Math.hypot(a.x - home.x, a.z - home.z) - Math.hypot(b.x - home.x, b.z - home.z));
    for (const p of T) for (const [x, z] of beside(p, 1)) { const r = region(x, z, 3200); if (r?.closed && r.cells.length > 20) { if (!best) best = r; break; } }
    if (!best && !T.length) { const been = []; for (const p of builder.pieces) if (p.id === 'fence' && near(p, 35)) for (const [x, z] of beside(p, .95).slice(0, 2)) { if (been.some(r => r.seen.has(key(ci(x), ci(z))))) continue; const r = region(x, z, 3200); if (!r) continue; been.push(r); const m = r.cells[r.cells.length >> 1]; if (r.closed && r.cells.length > 24 && r.cells.length > (best?.cells.length || 0) && !builder.sheltered(m[0], world.groundY(...m) + 1, m[1])) best = r; if (been.length > 12) break; } }
    const at = T[0] ? beside(T[0], 1).find(q => region(...q, 2)) : [home.x, home.z]; best ||= at && region(...at, 900); // no pen: they keep to a circle of eight metres or so
    if (!best) for (let k = 0; k < 24 && !best; k++) best = region(home.x + Math.cos(k * 2.4) * (1 + k * .4), home.z + Math.sin(k * 2.4) * (1 + k * .4), 900);
    const pen = { at: clock, cells: best?.cells || [], seen: best?.seen || new Set(), closed: !!best?.closed, troughs: T.filter(p => beside(p, 1).some(([x, z]) => best?.seen.has(key(ci(x), ci(z))))) }; pens.set(id, pen); return pen;
  }

  // ---------- walking ----------
  const others = e => enemies.filter(o => o !== e && o.tame && !o.remote && Math.abs(o.g.position.x - e.g.position.x) < 3 && Math.abs(o.g.position.z - e.g.position.z) < 3);
  function apart(e) { const p = e.g.position, v = new V3(); for (const o of others(e)) { const dx = p.x - o.g.position.x, dz = p.z - o.g.position.z, d = Math.hypot(dx, dz), R = .75 * (e.size + o.size); if (d < R) { const a = d < .05 ? e.nid * 2.4 : Math.atan2(dz, dx); v.x += Math.cos(a) * (R - d); v.z += Math.sin(a) * (R - d); } } return v; }
  // one step towards a point. Returns { dir, sp }, or null when it has arrived, or false when there is no way
  function go(e, x, z, sp, dt, near = .4) {
    const p = e.g.position, w = e.way ||= {};
    if (e.leapT > 0) { e.leapT -= dt; e.hop = Math.sin(Math.max(0, e.leapT) / .75 * Math.PI) * 1.25; if (e.leapT <= 0) { e.hop = 0; w.l = null; } return { dir: w.jump, sp: 2.9 }; }
    if (Math.hypot(x - p.x, z - p.z) < near) { w.l = null; return null; }
    if (e.wanted > 1e-4 && e.moved < e.wanted * .3) w.stuck = (w.stuck || 0) + dt; else w.stuck = Math.max(0, (w.stuck || 0) - dt);
    if (!w.l || Math.hypot(w.x - x, w.z - z) > 1 || w.sig !== sig || w.stuck > .9) {
      if (w.no > clock) return false; if (budget <= 0) return { dir: null, sp: 0 };
      if (Math.hypot(x - p.x, z - p.z) > 48) { w.l = [[x, z]]; } else { budget--; w.l = path(p.x, p.z, x, z); } w.x = x; w.z = z; w.sig = sig; w.stuck = 0; if (!w.l) { w.no = clock + 3 + Math.random() * 2; return false; }
    }
    while (w.l.length > 1 && Math.hypot(w.l[0][0] - p.x, w.l[0][1] - p.z) < .35) w.l.shift();
    const [tx, tz] = w.l[0], d = Math.hypot(tx - p.x, tz - p.z) || 1, dir = new V3((tx - p.x) / d, 0, (tz - p.z) / d);
    for (const g of builder.pieces) if (isGate(g) && !g.open && Math.hypot(g.x - p.x, g.z - p.z) < 1.5 && w.l.slice(0, 4).some(q => Math.hypot(q[0] - g.x, q[1] - g.z) < .8)) { builder.setDoor(g, true); g.byPet = 1.2; c.snd('door', g, { vol: .4, range: 30 }); refresh(); w.sig = sig; }
    if (kindAt(p.x + dir.x * .55, p.z + dir.z * .55) === FENCE && w.l.some(q => kindAt(q[0], q[1]) === FENCE)) { e.leapT = .75; w.jump = dir; }
    const tight = k => k === GATE || k === DOOR, narrow = tight(kindAt(p.x, p.z)) || tight(kindAt(p.x + dir.x * .8, p.z + dir.z * .8)); if (!narrow) { const v = apart(e); dir.addScaledVector(v, .9).normalize(); }
    return { dir, sp };
  }

  // ---------- a day of a boar: eat, graze, rest ----------
  const slots = p => { const k = Math.cos(p.rot), s = Math.sin(p.rot); return [[-.62, 1.02], [.62, 1.02], [-.62, -1.02], [.62, -1.02]].map(([a, b]) => ({ x: p.x + a * k + b * s, z: p.z - a * s + b * k })); };
  const hay = p => p.items?.hay || 0;
  function ai(e, dt) {
    const p = e.g.position, h = e.herd ||= { k: 'rest', t: Math.random() * 2 }, pen = penOf(e.home); e.fed = Math.max(0, (e.fed || 0) - dt); e.grazing = false; h.t -= dt; const inside = pen.seen.has(key(ci(p.x), ci(p.z)));
    if (e.leapT > 0) return go(e, h.x, h.z, e.def.speed * .5, dt);
    if (h.k === 'eat') { const q = h.trough; if (!builder.pieces.includes(q) || !hay(q)) { h.k = 'rest'; h.t = .5; } else { e.grazing = true; face(e, q.x - p.x, q.z - p.z, dt); if (h.t <= 0) { if (!(q.items.hay -= 1)) delete q.items.hay; e.fed = FULL * (.9 + Math.random() * .2); h.k = 'rest'; h.t = 1; c.heart(e); } return { dir: null, sp: 0 }; } }
    if (h.k !== 'toeat' && e.fed <= 0 && !(h.wait > clock)) { // hungry: a free place at a trough that still has hay
      let best = null, bd = 1e9; for (const q of pen.troughs) if (hay(q)) for (const s of slots(q)) { if (price(ci(s.x), ci(s.z)) > 1 || enemies.some(o => o !== e && o.tame && (o.herd?.k === 'toeat' || o.herd?.k === 'eat') && Math.hypot(o.herd.x - s.x, o.herd.z - s.z) < .7)) continue; const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < bd) { bd = d; best = { ...s, q }; } }
      if (best) { h.k = 'toeat'; h.x = best.x; h.z = best.z; h.trough = best.q; h.t = 40; } else h.wait = clock + 2;
    }
    if (h.k === 'toeat') { if (!hay(h.trough) || h.t <= 0 || !builder.pieces.includes(h.trough)) { h.k = 'rest'; h.t = .5; return { dir: null, sp: 0 }; } const r = go(e, h.x, h.z, e.def.speed * (inside ? .45 : .8), dt, .45); if (r) return r; if (r === false) { h.k = 'rest'; h.t = 2; h.wait = clock + 6; return { dir: null, sp: 0 }; } h.k = 'eat'; h.t = 4; return { dir: null, sp: 0 }; }
    if (h.k === 'graze' && h.t > 0 && inside) { e.grazing = true; const v = apart(e); return v.length() > .25 ? { dir: v.normalize(), sp: .8 } : { dir: null, sp: 0 }; }
    if (h.k === 'walk') { const r = go(e, h.x, h.z, e.def.speed * (inside ? .24 : .7), dt); if (r) return r; h.k = r === null ? 'graze' : 'rest'; h.t = r === null ? 4 + Math.random() * 7 : 2 + Math.random() * 2; return { dir: null, sp: 0 }; }
    if (h.t > 0 && inside) { const v = apart(e); return v.length() > .25 ? { dir: v.normalize(), sp: .8 } : { dir: null, sp: 0 }; }
    if (!pen.cells.length) { h.k = 'rest'; h.t = 3; return { dir: null, sp: 0 }; }
    // the next patch of grass: the one farthest from the others out of a few
    let best = null, bs = -1e9; for (let n = 0; n < 14; n++) { const [x, z] = pen.cells[Math.floor(Math.random() * pen.cells.length)]; const far = Math.hypot(x - p.x, z - p.z); let s = -.06 * far - 1.5 * Math.random() - (far < 2.4 ? 3 : 0); let nd = 6; for (const o of enemies) if (o !== e && o.tame && !o.remote) { const q = o.herd?.k === 'walk' ? o.herd : o.g.position; nd = Math.min(nd, Math.hypot(q.x - x, q.z - z)); } s += nd; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!pen.seen.has(key(ci(x) + a, ci(z) + b))) s -= 1; if (s > bs) { bs = s; best = [x, z]; } }
    h.k = 'walk'; h.x = best[0]; h.z = best[1]; return { dir: null, sp: 0 };
  }
  function face(e, x, z, dt) { const a = Math.atan2(x, z), d = Math.atan2(Math.sin(a - e.g.rotation.y), Math.cos(a - e.g.rotation.y)); e.g.rotation.y += d * Math.min(1, dt * 5); }
  function pose(e, dt, t) { // the snout goes down to the grass or into the trough
    e.graze = (e.graze || 0) + ((e.grazing ? 1 : 0) - (e.graze || 0)) * Math.min(1, dt * 4); const u = e.g.userData; if (e.graze < .02 || !u.head) return; u.head.rotation.x += e.graze * (.62 + Math.sin(t * 5 + e.nid) * .1); u.inner.rotation.x += e.graze * .1;
  }
  // any pet on its way to the hero or a foe: straight if it can, around if it cannot
  function reach(e, x, z, sp, dt, near) { const p = e.g.position; if (e.leapT > 0) return go(e, x, z, sp, dt, near); const w = e.way ||= {}; if (!w.l && clear(p.x, p.z, x, z)) return { dir: new V3(x - p.x, 0, z - p.z).normalize(), sp }; if (w.l && clear(p.x, p.z, x, z)) w.l = null; const r = go(e, x, z, sp, dt, near); return r === false ? { dir: new V3(x - p.x, 0, z - p.z).normalize(), sp } : r || { dir: null, sp: 0 }; }
  function tick(dt) {
    clock += dt; budget = 2; if ((baseT -= dt) <= 0) { baseT = 25; base = new Map(); } if ((sigT -= dt) <= 0) { sigT = .7; refresh(); }
    for (const g of builder.pieces) if (g.byPet != null) { if (!g.open) { g.byPet = null; continue; } if (enemies.some(o => o.tame && Math.hypot(o.g.position.x - g.x, o.g.position.z - g.z) < 1.7)) g.byPet = 1.2; else if ((g.byPet -= dt) <= 0) { g.byPet = null; builder.setDoor(g, false); refresh(); } }
  }
  // where a boar told to stay at home belongs: the pen it stands in, else a trough, else null
  function homeFor(p) { refresh(); const r = region(p.x, p.z, 3200); if (r?.closed && r.cells.length > 20) return new V3(p.x, 0, p.z); const t = troughs().filter(q => Math.hypot(q.x - p.x, q.z - p.z) < 60).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; return t ? new V3(t.x, 0, t.z) : null; }
  return { ai, tick, pose, reach, path, penOf, homeFor, refresh, get size() { return base.size; } };
}
