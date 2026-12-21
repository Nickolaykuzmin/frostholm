// DOM HUD: bars, food, compass, minimap, big map, inventory/crafting, build bar, toasts, labels, menus.
import * as THREE from 'three';
import { STORY } from './story.js';
import { BLESS } from './shop.js';
import { gearOf, wcat, wscore, ITEM_INFO, ITEMS, FOODS, EQUIP, RECIPES, STATION_NAMES, BOSSES, LORDS, LINES, lineOf, POWERS, BIOMES, SKILLS, TALENTS, TALENT_MAX } from './config.js';
import { SIZE, HALF } from './world.js';
import { icon } from './icons.js';

const $ = s => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
let G = null, W = null, dirty = true;
export function init(game, world) { G = game; W = world; }
export function markDirty() { dirty = true; }

// ---------- toasts / banners / guide ----------
export function toast(msg, cls = '') {
  const box = $('#toasts'); const t = el('div', 'toast ' + cls, msg); box.prepend(t);
  while (box.children.length > 5) box.lastChild.remove();
  setTimeout(() => t.classList.add('out'), 3200); setTimeout(() => t.remove(), 3800);
}
let bannerT;
export function banner(title, sub, color = '#ffd27a') {
  const b = $('#banner'); b.innerHTML = `<div class="bt" style="color:${color}">${title}</div><div class="bs">${sub || ''}</div>`;
  b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  clearTimeout(bannerT); bannerT = setTimeout(() => b.classList.remove('show'), 4200);
}
let biomeT;
export function biomeTitle(name, tier) {
  const b = $('#biome'); b.innerHTML = `<div class="bn">${name}</div><div class="bd">${'◆'.repeat(tier)}${'◇'.repeat(5 - tier)}</div>`;
  b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  clearTimeout(biomeT); biomeT = setTimeout(() => b.classList.remove('show'), 3500);
}
let guideT;
export function guide(text) {
  if (!text) return;
  const g = $('#guide'); g.querySelector('.gtext').textContent = text; g.classList.add('show');
  clearTimeout(guideT); guideT = setTimeout(() => g.classList.remove('show'), 4500 + text.length * 25);
}
// ---------- saga: a few spoken lines at the bottom while the game goes on; N = next ----------
let SG = null;
export const sagaBusy = () => !!SG;
export function saga(scene, onDone) { SG = { scene, onDone, i: 0, t: 0 }; paintSaga(); }
function paintSaga() {
  const { scene: s, i } = SG, [who, text] = s.lines[i], box = $('#saga');
  SG.t = 2.5 + text.length * .062; box.style.setProperty('--tone', s.tone);
  box.innerHTML = `<div class="sge">${s.emblem}</div><div class="sgb"><div class="sgt">${s.chapter ? `Розділ ${s.chapter} · ` : ''}${s.title}</div><b>${who}</b><p>${text}</p></div><div class="sgn"><kbd>N</kbd> ${i < s.lines.length - 1 ? 'далі' : 'закрити'}</div>`;
  box.classList.add('show');
}
export function sagaNext() {
  if (!SG) return; if (++SG.i < SG.scene.lines.length) return paintSaga();
  const done = SG.onDone; SG = null; $('#saga').classList.remove('show'); done?.();
}
export function sagaTick(dt) { if (SG && (SG.t -= dt) <= 0) sagaNext(); }
export function prompt(text) { const p = $('#prompt'); if (p._t === text) return; p._t = text; p.textContent = text || ''; p.style.opacity = text ? 1 : 0; }
export function fade(on) { $('#fade').classList.toggle('on', on); }
export function bossBar(name, frac) {
  const b = $('#bossbar');
  if (!name) { b.style.display = 'none'; return; }
  b.style.display = 'block'; if (b._n !== name) { b._n = name; b.querySelector('.bbn').textContent = name; }
  b.querySelector('.bbf').style.width = (Math.max(0, frac) * 100).toFixed(1) + '%';
}
export function goals(list) {
  const g = $('#goals'), html = '<div class="gh">Цілі</div>' + list.map(x => `<div class="gi">${x}</div>`).join('');
  if (g._h !== html) { g._h = html; g.innerHTML = html; }
}
export function dead(msg) {
  const d = $('#dead'); d.querySelector('.dm').textContent = msg; d.style.display = 'flex';
  document.exitPointerLock?.();
}
export function victory(day) { banner('👑 ПЕРЕМОГА', `Ти здолав усіх п'ятьох босів за ${day} днів. Світ можна досліджувати далі.`, '#ffd27a'); }

// ---------- floating numbers & enemy labels ----------
const floats = [], v = new THREE.Vector3();
export function floatText(pos, text, color) {
  const e = el('div', 'float', text); e.style.color = color; $('#labels').appendChild(e);
  floats.push({ e, pos: pos.clone(), t: 0 });
}
const labelPool = [];
export function labels(list, camera) {
  const box = $('#labels'), w = innerWidth, h = innerHeight;
  while (labelPool.length < list.length) { const e = el('div', 'elab', '<div class="en"></div><div class="eb"><i></i></div>'); box.appendChild(e); labelPool.push(e); }
  labelPool.forEach((e, i) => {
    const it = list[i];
    if (!it) { e.style.display = 'none'; return; }
    v.copy(it.pos).project(camera);
    if (v.z > 1) { e.style.display = 'none'; return; }
    e.style.display = 'block';
    e.style.transform = `translate(${(v.x * .5 + .5) * w}px,${(-v.y * .5 + .5) * h}px) translate(-50%,-100%)`;
    const nm = it.name + (it.stars ? ' ' + '★'.repeat(it.stars) : '');
    if (e._n !== nm) { e._n = nm; e.firstChild.textContent = nm; e.firstChild.className = 'en' + (it.stars ? ' star' : ''); }
    e.lastChild.style.display = it.hp == null ? 'none' : ''; if (e._a !== !!it.ally) { e._a = !!it.ally; e.lastChild.firstChild.style.background = it.ally ? '#6fd87f' : ''; } if (it.hp != null) e.lastChild.firstChild.style.width = (it.hp * 100).toFixed(0) + '%';
  });
  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i]; f.t += 1 / 60; f.pos.y += .02;
    v.copy(f.pos).project(camera);
    f.e.style.transform = `translate(${(v.x * .5 + .5) * w}px,${(-v.y * .5 + .5) * h}px) translate(-50%,-50%) scale(${1 + Math.max(0, .3 - f.t)})`;
    f.e.style.opacity = Math.max(0, 1 - f.t / 1.1);
    if (v.z > 1 || f.t > 1.1) { f.e.remove(); floats.splice(i, 1); }
  }
}

// ---------- build bar ----------
const costChips = (cost, stock) => Object.entries(cost).map(([k, n]) => `<span class="chip ${stock(k) >= n ? 'got' : 'nope'}" title="${ITEMS[k].n}">${icon(k, 18)} ${stock(k) >= n ? n : `${stock(k)}/${n}`}</span>`).join('');
export function buildbar(d, aimInfo = '') {
  const b = $('#buildbar');
  if (!d) { b.style.display = 'none'; b._h = null; return; }
  b.style.display = 'block';
  const { list, idx, cur, ok } = d, g = idx < 0 ? null : d.group(cur), first = list.findIndex(p => d.group(p) === g);
  let html = `<div class="btabs">${d.groups.filter(c => list.some(p => d.group(p) === c)).map(c => `<span class="${c === g ? 'sel' : ''}">${c}</span>`).join('')}<span class="${g ? '' : 'sel'}">📐 Готові <b>V</b></span></div>`;
  if (g) html += `<div class="bcards">${list.map((p, i) => d.group(p) !== g ? '' : `<div class="bcard${i === idx ? ' sel' : ''}${Object.entries(p.cost).every(([k, n]) => d.stock(k) >= n) ? '' : ' no'}">${i - first < 10 ? `<b>${(i - first + 1) % 10}</b>` : ''}<img src="${d.thumb(p.id)}"><span>${p.n}</span></div>`).join('')}</div>`;
  html += `<div class="binfo">${g ? '' : `<img src="${d.thumb(cur.id)}">`}<div><span class="bname">${cur.n}</span>${cur.size ? ` <span class="bps">${cur.size}</span>` : ''} ${costChips(cur.cost, d.stock)}${cur.d ? `<div class="bpd">${cur.d}</div>` : ''}</div>
    <span class="bstate ${ok?.ok ? 'bok' : 'bbad'}">${ok?.ok ? '✓ ЛКМ — поставити' + (ok.sup != null && ok.sup < .99 ? ` · міцність ${Math.round(ok.sup * 100)}%` : '') : '✕ ' + (ok?.why || 'Наведи на місце для будівлі')}</span></div>
    <div class="bkeys">${aimInfo ? `<span class="bok">${aimInfo}</span>` : ''}<span><b>Z</b><b>C</b> деталь</span><span><b>↑</b><b>↓</b> розділ</span><span><b>Q</b> коло</span><span><b>R</b> поворот</span><span><b>X</b> розібрати</span><span><b>⇧X</b> знести все</span><span><b>T</b> ремонт</span><span><b>B</b> вийти</span></div>`;
  if (b._h !== html) { b._h = html; b.innerHTML = html; }
}

// ---------- radial build menu ----------
export function radial(d) {
  let b = $('#radial');
  if (!b) { b = el('div'); b.id = 'radial'; document.body.appendChild(b); }
  if (!d) { b.style.display = 'none'; b._h = null; $('#buildbar').style.visibility = ''; return; }
  b.style.display = 'block'; $('#buildbar').style.visibility = 'hidden';
  const pos = (i, n, r) => { const a = i / n * Math.PI * 2; return `left:${Math.sin(a) * r}px;top:${-Math.cos(a) * r}px`; };
  let h = '<div class="rdisc"></div>';
  d.cats.forEach((c, i) => { h += `<div class="rcat${i === d.ci ? ' sel' : ''}" style="${pos(i, d.cats.length, 100)}">${c}</div>`; });
  d.items.forEach((it, i) => { h += `<div class="ritem${i === d.ii ? ' sel' : ''}${it.ok ? '' : ' no'}" style="${pos(i, d.items.length, 225)}"><img src="${it.img}"><span>${it.n}</span></div>`; });
  const cur = d.ii >= 0 ? d.items[d.ii] : null;
  h += `<div class="rmid">${cur ? `<img src="${cur.img}"><b>${cur.n}</b><span>Відпусти Q — вибрати</span>` : `<b>${d.cats[d.ci]}</b><span>Утримуй Q · наведи · відпусти</span>`}</div>`;
  h += `<div class="rcur" style="left:${d.cursor[0]}px;top:${d.cursor[1]}px"></div>`;
  if (b._h !== h) { b._h = h; b.innerHTML = h; }
}

// ---------- HUD ----------
const icons = { poison: ['☠️', 'Отрута'], slow: ['🕸️', 'Сповільнення'], wet: ['💧', 'Мокрий'], cold: ['🥶', 'Холод'], hungry: ['🍽️', 'Голод: витривалість відновлюється повільніше'], rested: ['😌', 'Відпочилий'], ...Object.fromEntries(Object.entries(BLESS).map(([k, b]) => [k, [b.i, b.n]])) };
let mmT = 0, fogCanvas = null, fogT = 0;
export function hud(d) {
  const hpw = Math.max(0, d.hp / d.mh) * 100, stw = Math.max(0, d.st / d.ms) * 100;
  $('#hpf').style.width = hpw + '%'; $('#stf').style.width = stw + '%';
  $('#stf').classList.toggle('ex', d.exhausted);
  const hpt = `${Math.ceil(Math.max(0, d.hp))} / ${Math.round(d.mh)}`; if ($('#hpt')._t !== hpt) { $('#hpt')._t = hpt; $('#hpt').textContent = hpt; }
  // foods
  const fh = d.foods.map(f => { const k = f.left / FOODS[f.id].dur; return `<div class="food"><span>${ITEMS[f.id].i}</span><i style="height:${(k * 100).toFixed(0)}%"></i></div>`; }).join('') + '<div class="food empty"></div>'.repeat(3 - d.foods.length);
  const fb = $('#foods'); if (fb._h !== fh) { fb._h = fh; fb.innerHTML = fh; }
  // status
  const sl = [];
  if (d.status.poison > 0) sl.push(['poison', Math.ceil(d.status.poison)]);
  if (d.status.slow > 0) sl.push(['slow', '']);
  if (d.status.wet > 0) sl.push(['wet', '']);
  if (d.status.cold) sl.push(['cold', '']);
  if (d.status.hungry) sl.push(['hungry', '']);
  if (d.rested > 0) sl.push(['rested', Math.ceil(d.rested / 60) + 'х']);
  for (const k in d.bless || {}) if (BLESS[k]) sl.push([k, Math.ceil(d.bless[k] / 60) + 'х']);
  let sh = sl.map(([k, t]) => `<span class="st" title="${icons[k][1]}">${icons[k][0]}<em>${t}</em></span>`).join('');
  if (d.status.power) sh += `<span class="st pw">${POWERS[d.status.power.id].i}<em>${Math.ceil(d.status.power.left)}</em></span>`;
  const sb = $('#status'); if (sb._h !== sh) { sb._h = sh; sb.innerHTML = sh; }
  // hotbar
  let hb = d.hotbar.map((w, i) => `<div class="slot${w === d.weapon ? ' sel' : ''}"><b>${i + 1}</b><span>${EQUIP[w].i}</span><em>${EQUIP[w].ranged ? '🏹 ' + d.arrows : EQUIP[w].n}</em></div>`).join('');
  if (d.power) hb += `<div class="slot power${d.powerCd > 0 ? ' cd' : ''}"><b>Q</b><span>${POWERS[d.power].i}</span><em>${d.powerCd > 0 ? Math.ceil(d.powerCd) + 'с' : POWERS[d.power].n}</em></div>`;
  if (d.lamp) hb += `<div class="slot${d.lamp === 'on' ? ' sel' : ''}"><b>L</b><span>🏮</span><em>${d.lamp === 'on' ? 'світить' : 'ліхтар'}</em></div>`;
  const hbb = $('#hotbar'); if (hbb._h !== hb) { hbb._h = hb; hbb.innerHTML = hb; }
  // clock
  const hrs = (d.t * 24 + 0) % 24, hh = Math.floor(hrs), mm = Math.floor((hrs - hh) * 60 / 10) * 10;
  const left = d.untilNight > 0 ? ` · 🌙 через ${d.untilNight >= 60 ? Math.ceil(d.untilNight / 60) + ' хв' : Math.ceil(d.untilNight) + ' с'}` : '';
  const ck = `${d.wx || ''} ${d.night ? '🌙' : '☀️'} День ${d.day} · ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}${left}`;
  if ($('#clock')._t !== ck) { $('#clock')._t = ck; $('#clock').textContent = ck; }
  compass(d);
  const ph = (d.party || []).map(c => `<div class="pm"><b>${c.name}</b><small>${c.hungry ? '🍽️ голодний · ' : ''}${c.order}</small><div class="bar thin"><i style="width:${Math.max(0, c.hp * 100).toFixed(0)}%;background:linear-gradient(90deg,#3a8a4a,#7fe08a)"></i></div></div>`).join('');
  const pb = $('#party'); if (pb._h !== ph) { pb._h = ph; pb.innerHTML = ph; pb.style.display = ph ? '' : 'none'; }
  const hb2 = `<b>${d.hero.lvl}</b><i style="width:${(d.hero.xp / d.heroNeed * 100).toFixed(1)}%"></i>${d.hero.points ? `<em>+${d.hero.points}</em>` : ''}`;
  const lv = $('#herolvl'); if (lv._h !== hb2) { lv._h = hb2; lv.innerHTML = hb2; }
  mmT -= 1 / 60; if (mmT <= 0) { mmT = .1; minimap(d); }
}
function compass(d) {
  const c = $('#compass'); const deg = ((-d.yaw * 180 / Math.PI) % 360 + 360) % 360; // camera heading, 0 = north(-z)
  const heading = deg;
  let html = '';
  const marks = [['Пн', 0], ['Сх', 90], ['Пд', 180], ['Зх', 270]];
  for (let a = 0; a < 360; a += 15) {
    let rel = ((a - heading + 540) % 360) - 180; if (Math.abs(rel) > 70) continue;
    const m = marks.find(x => x[1] === a);
    html += `<span class="${m ? 'cm' : 'ct'}" style="left:${50 + rel / 1.4}%">${m ? m[0] : '|'}</span>`;
  }
  const poi = (x, z, cls, ch) => { const a = (Math.atan2(x - d.pos.x, -(z - d.pos.z)) * 180 / Math.PI + 360) % 360; const rel = ((a - heading + 540) % 360) - 180; if (Math.abs(rel) < 70) html += `<span class="cp ${cls}" style="left:${50 + rel / 1.4}%">${ch}</span>`; };
  for (const a of d.altars) if (d.discovered.has(a.boss)) poi(a.x, a.z, d.bosses.has(a.boss) ? 'done' : 'alt', '◆');
  if (!d.dungeon) for (const m of d.marks) if (m.compass || m.target) poi(m.x, m.z, m.target ? 'tgt' : 'mk', m.icon);
  for (const f of G.netDots?.() || []) poi(f.x, f.z, 'mk', '🧑');
  if (c._h !== html) { c._h = html; c.innerHTML = html; }
}
// one label point per biome: the explored-friendly spot on a fixed bearing inside that biome
let biomeLabelCache = null;
function biomeLabels() {
  if (biomeLabelCache) return biomeLabelCache;
  biomeLabelCache = [];
  for (const B of BIOMES) for (const ang of [.8 + B.id * .45, 3.9 + B.id * .45]) {
    let best = null;
    for (let r = 20; r < HALF * .95; r += 10) { const x = Math.cos(ang) * r, z = Math.sin(ang) * r; if (W.biomeAt(x, z) === B.id && W.groundY(x, z) > 1) { best = { x, z }; let r2 = r; while (r2 < HALF && W.biomeAt(Math.cos(ang) * r2, Math.sin(ang) * r2) === B.id) r2 += 10; best = { x: Math.cos(ang) * (r + r2) / 2, z: Math.sin(ang) * (r + r2) / 2 }; break; } }
    if (best) biomeLabelCache.push({ ...best, name: B.name, tier: B.tier });
  }
  return biomeLabelCache;
}
const nextBoss = d => BOSSES.find(b => !d.bosses.has(b.id))?.id;
function fogImage() {
  const N = 128;
  if (!fogCanvas) { fogCanvas = document.createElement('canvas'); fogCanvas.width = fogCanvas.height = N; }
  const ctx = fogCanvas.getContext('2d'), img = ctx.createImageData(N, N), ex = G.explored();
  for (let i = 0; i < N * N; i++) { img.data[i * 4] = 10; img.data[i * 4 + 1] = 14; img.data[i * 4 + 2] = 22; img.data[i * 4 + 3] = ex[i] ? 0 : 255; }
  ctx.putImageData(img, 0, 0);
  return fogCanvas;
}
function drawDungeonMap(ctx, size, d) {
  const g = d.dungeon, s = size / (g.N * 1.05), o = (size - s * g.N) / 2;
  ctx.fillStyle = '#0a0b10'; ctx.fillRect(0, 0, size, size);
  for (let j = 0; j < g.N; j++) for (let i = 0; i < g.N; i++) if (g.open[j * g.N + i]) { ctx.fillStyle = '#4a4640'; ctx.fillRect(o + i * s, o + j * s, s + .5, s + .5); }
  const P = (x, z) => [o + (x - g.ox) / g.C * s, o + (z - g.oz) / g.C * s];
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `${s * .6}px system-ui`;
  for (const c of g.chests) { const [x, y] = P(c.x, c.z); ctx.globalAlpha = c.done ? .4 : 1; ctx.fillText('📦', x, y); ctx.globalAlpha = 1; }
  { const [x, y] = P(g.exit.x, g.exit.z); ctx.fillText('☀️', x, y); }
  if (g.down) { const [x, y] = P(g.down.x, g.down.z); ctx.fillText('⬇️', x, y); }
  for (const e of G.enemies) { if (!e.dungeon) continue; const [x, y] = P(e.g.position.x, e.g.position.z); ctx.fillStyle = '#ff5544'; ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill(); }
  drawFriends(ctx, P, size, size > 400);
  const [px, py] = P(d.pos.x, d.pos.z);
  ctx.save(); ctx.translate(px, py); ctx.rotate(-d.yaw); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(5, 7); ctx.lineTo(0, 3); ctx.lineTo(-5, 7); ctx.closePath(); ctx.fill(); ctx.restore();
}
// friends: always on the map. On the round minimap a far friend sticks to the edge, pointing the way
function drawFriends(ctx, P, size, big) {
  for (const f of G.netDots?.() || []) {
    let [x, y] = P(f.x, f.z), edge = false; const c = size / 2, r = c - 9, d = Math.hypot(x - c, y - c);
    if (!big && d > r) { x = c + (x - c) / d * r; y = c + (y - c) / d * r; edge = true; }
    ctx.globalAlpha = f.dead ? .5 : 1; ctx.fillStyle = f.c; ctx.strokeStyle = '#000'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, big ? 8 : edge ? 5 : 6, 0, 7); ctx.fill(); ctx.stroke();
    if (big) { ctx.font = '700 14px Inter, system-ui'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.8)'; const t = f.name + (f.dead ? ' 💀' : f.under ? ' (у кургані)' : ''); ctx.strokeText(t, x, y - 18); ctx.fillStyle = '#fff'; ctx.fillText(t, x, y - 18); }
    ctx.globalAlpha = 1;
  }
}
function drawMap(ctx, size, cx, cz, span, d, big) {
  if (d.dungeon) return drawDungeonMap(ctx, size, d);
  const mc = W.mapCanvas;
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  const P = (x, z) => [(x - cx + span / 2) / span * size, (z - cz + span / 2) / span * size];
  // sea, then the main island (world rect), its fog of war, then the archipelago
  ctx.fillStyle = '#1e4058'; ctx.fillRect(0, 0, size, size);
  const [mx0, my0] = P(-HALF, -HALF), mw = SIZE / span * size;
  ctx.drawImage(mc, mx0, my0, mw, mw);
  fogT -= 1; if (fogT <= 0 || big) { fogT = 10; fogImage(); }
  ctx.filter = `blur(${Math.max(1.5, Math.min(14, mw / 128 * .7)).toFixed(1)}px)`;
  ctx.drawImage(fogCanvas, mx0, my0, mw, mw);
  ctx.filter = 'none';
  for (const isl of G.islands || []) {
    const [ix, iy] = P(isl.x0, isl.z0), iw = isl.size / span * size; if (ix > size || iy > size || ix + iw < 0 || iy + iw < 0) continue;
    const seen = G.islSeen().has(isl.k), visited = G.islVisited().has(isl.k);
    ctx.globalAlpha = seen ? 1 : .3; ctx.drawImage(isl.canvas, ix, iy, iw, iw); ctx.globalAlpha = 1;
    if (big) { ctx.font = '600 14px Inter, system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = seen ? '#fff' : '#9aa6b5'; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineWidth = 3; const t = seen ? `${visited ? '✔ ' : ''}${isl.name} · рів. ${isl.tier}` : '❓ Невідомий острів'; ctx.strokeText(t, ix + iw / 2, iy - 6); ctx.fillText(t, ix + iw / 2, iy - 6); }
  }
  const ex = G.explored(), known = (x, z) => ex[Math.floor((z + HALF) / SIZE * 128) * 128 + Math.floor((x + HALF) / SIZE * 128)];
  ctx.font = `${big ? 16 : 12}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const m of d.marks) if (m.rumorR) { const [x, y] = P(m.x, m.z), rr = m.rumorR / span * size; ctx.save(); ctx.setLineDash([6, 5]); ctx.strokeStyle = 'rgba(201,164,255,.85)'; ctx.lineWidth = big ? 2 : 1.5; ctx.beginPath(); ctx.arc(x, y, rr, 0, 7); ctx.stroke(); ctx.fillStyle = 'rgba(201,164,255,.08)'; ctx.fill(); ctx.restore(); }
  if (big) for (const L of biomeLabels()) { if (!known(L.x, L.z)) continue; const [x, y] = P(L.x, L.z); ctx.font = '700 13px Cinzel, serif'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.65)'; ctx.fillStyle = '#f2e6c8'; const t = `${L.name} ${'★'.repeat(L.tier)}`; ctx.strokeText(t, x, y); ctx.fillText(t, x, y); ctx.font = '16px system-ui'; }
  for (const m of d.marks) {
    const [x, y] = P(m.x, m.z); if (x < -20 || y < -20 || x > size + 20 || y > size + 20) continue;
    if (m.ore) { if (!big && size < 400) continue; ctx.fillStyle = m.color; ctx.beginPath(); ctx.arc(x, y, big ? 4 : 3, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 1; ctx.stroke(); continue; }
    if (!m.icon) continue;
    const fs = (big ? 22 : 15) * (m.small ? .7 : 1) * (size > 400 && !big ? 1.6 : 1);
    ctx.globalAlpha = m.dim ? .45 : 1;
    if (m.target) { ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, fs * .9, 0, 7); ctx.stroke(); }
    ctx.font = `${fs}px system-ui`; ctx.fillStyle = m.color || '#fff'; ctx.fillText(m.icon, x, y);
    if (big && m.label) { ctx.font = '600 13px Inter, system-ui'; ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineWidth = 3; ctx.strokeText(m.label, x, y + fs * .9); ctx.fillText(m.label, x, y + fs * .9); }
    ctx.globalAlpha = 1;
  }
  for (const a of d.altars) {
    if (!d.discovered.has(a.boss) && !(big && known(a.x, a.z))) continue;
    const [x, y] = P(a.x, a.z); ctx.fillStyle = d.bosses.has(a.boss) ? '#8fe39a' : '#' + a.def.glow.toString(16).padStart(6, '0');
    ctx.fillText('◆', x, y); if (big) { ctx.font = '13px system-ui'; ctx.fillStyle = '#fff'; ctx.fillText(a.def.n, x, y + 16); ctx.font = '16px system-ui'; }
  }
  if (big) for (const e of G.enemies) { if (!e.bossDef) continue; const [x, y] = P(e.g.position.x, e.g.position.z); ctx.fillStyle = '#ff4433'; ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill(); }
  else for (const e of G.enemies) { if (!e.aggro && !e.bossDef) continue; const [x, y] = P(e.g.position.x, e.g.position.z); ctx.fillStyle = '#ff5544'; ctx.beginPath(); ctx.arc(x, y, e.bossDef ? 5 : 2.5, 0, 7); ctx.fill(); }
  drawFriends(ctx, P, size, big);
  const [px, py] = P(d.pos.x, d.pos.z);
  ctx.translate(px, py); ctx.rotate(-d.yaw);
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5;
  const s = big ? 9 : 7; ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * .7, s); ctx.lineTo(0, s * .5); ctx.lineTo(-s * .7, s); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}
let miniSpan = 220;
export function zoomMini(k) { miniSpan = Math.max(90, Math.min(900, miniSpan * k)); toast(`🗺️ Міні-карта: ${Math.round(miniSpan)} м`, 'dim'); }
function minimap(d) { const c = $('#minimap'); drawMap(c.getContext('2d'), c.width, d.pos.x, d.pos.z, miniSpan, d, false); lastHud = d; if (BM.open && (BM.redraw = (BM.redraw || 0) + 1) % 5 === 0) drawBig(); }
let lastHud = null;
// big map with zoom (wheel / pinch / buttons) and drag-to-pan
const BM = { open: false, span: 0, cx: 0, cz: 0 };
const fullSpan = () => G.islands?.length ? 3300 : SIZE;
function drawBig() { const c = $('#bigmap canvas'); if (!lastHud) return; drawMap(c.getContext('2d'), c.width, BM.cx, BM.cz, BM.span, lastHud, true); $('#mzoom').textContent = `${Math.round(fullSpan() / BM.span * 10) / 10}×`; }
export function toggleMap(on) {
  const m = $('#bigmap'); m.style.display = on ? 'flex' : 'none';
  const wasOpen = BM.open; BM.open = !!on;
  if (on && !wasOpen && innerWidth < 1400) $('#bigmap .mleg').classList.add('hide');
  if (on) {
    const c = m.querySelector('canvas'); const s = Math.max(320, Math.min(innerWidth - 140, innerHeight) * .9); c.width = c.height = s * Math.min(2, devicePixelRatio); c.style.width = c.style.height = s + 'px';
    if (!wasOpen) { BM.span ||= fullSpan(); if (BM.span < fullSpan() && lastHud) { BM.cx = lastHud.pos.x; BM.cz = lastHud.pos.z; } }
    drawBig();
  }
}
function zoomBig(k, ax, az) { const ns = Math.max(260, Math.min(fullSpan(), BM.span * k)); if (ax != null) { BM.cx = ax + (BM.cx - ax) * ns / BM.span; BM.cz = az + (BM.cz - az) * ns / BM.span; } BM.span = ns; if (ns >= fullSpan()) { BM.cx = 0; BM.cz = 0; } drawBig(); }

// ---------- inventory / crafting ----------
export function openInv() { G.openPanel?.('inv'); }
let recFilter = null; // open recipe tab; null = not chosen yet: what can be made now, else weapons
const REC_TABS = [['can', '✔ Можна'], ['weapon', '⚔️ Зброя'], ['tool', '🛠️ Знаряддя'], ['armor', '🛡️ Захист'], ['food', '🍲 Їжа'], ['misc', '📦 Інше']];
const recCat = r => { if (r.item) return FOODS[r.id] ? 'food' : 'misc'; const e = EQUIP[r.id]; if (e.slot === 'light') return 'tool'; if (e.slot !== 'weapon') return 'armor'; return ['axe', 'pick', 'rod'].includes(wcat(e)) ? 'tool' : 'weapon'; };
const chip = (k, have, need) => `<span class="chip ${have >= need ? 'got' : 'nope'}" title="${ITEMS[k].n}">${icon(k, 18)}<i>${ITEMS[k].n}</i> ${have}/${need}</span>`;
function itemInfo(k) {
  const inf = ITEM_INFO[k], f = FOODS[k];
  return `<div class="iihead">${icon(k, 34)}<b>${ITEMS[k].n}</b></div>${f ? `<div>🍽️ +${f.hp} ❤ здоров'я, +${f.st} ⚡ витривалості, ${Math.round(f.dur / 60)} хв</div>` : ''}${inf ? `<div><span class="dim">Де взяти:</span> ${inf[0]}</div><div><span class="dim">Для чого:</span> ${inf[1]}</div>` : ''}`;
}
// item groups for the inventory grid
const ITEM_GROUP = k => FOODS[k] || /seeds$/.test(k) ? 'food' : /^t\d$/.test(k) || ['tusk', 'gland', 'slime', 'iceheart', 'totem', 'treasure_map'].includes(k) ? 'boss' : ['coin', 'arrow', 'raft', 'drakkar'].includes(k) ? 'misc' : 'res';
const GROUP_N = { res: ['Ресурси', '🪵'], food: ['Їжа й насіння', '🍖'], boss: ['Підношення й трофеї', '◆'], misc: ['Різне', '🪙'] };
const pips = (n, of) => `<span class="pips">${Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
export function renderInv(force) {
  if (!dirty && !force) return; dirty = false;
  const st = G.st, p = $('#inv');
  const items = Object.entries(st.inv).filter(([, n]) => n > 0);
  const foods = Object.keys(FOODS).sort((a, b) => FOODS[b].hp - FOODS[a].hp);
  // ---- column 1: bag ----
  let bag = '';
  for (const gk of ['res', 'food', 'boss', 'misc']) {
    const list = items.filter(([k]) => ITEM_GROUP(k) === gk); if (!list.length) continue;
    bag += `<div class="bagh">${GROUP_N[gk][1]} ${GROUP_N[gk][0]}</div><div class="grid g-${gk}">${list.map(([k, n]) => `<div class="cell${FOODS[k] ? ' click' : ''}" data-item="${k}">${icon(k, 34)}<b>${n}</b><em>${ITEMS[k].n}</em></div>`).join('')}</div>`;
  }
  let html = `<div class="col"><h3>Сумка <small>наведи — підказка, клацни їжу — з'їсти</small></h3>${bag || '<div class="emptyt">Порожньо. Збирай гілки й камінці (E)!</div>'}
    <div id="iteminfo" class="iinfo"><span class="dim">Наведи мишку на предмет: де його взяти і для чого він.</span></div>
    <details class="foodd"><summary>🍽️ Таблиця їжі <small>F — з'їсти найситнішу</small></summary><table class="foodt"><tr><th></th><th>❤</th><th>⚡</th><th>⏱</th><th>є</th></tr>${foods.map(f => `<tr class="${st.inv[f] ? '' : 'none'}" data-item="${f}"><td>${icon(f, 18)} ${ITEMS[f].n}</td><td>+${FOODS[f].hp}</td><td>+${FOODS[f].st}</td><td>${Math.round(FOODS[f].dur / 60)}хв</td><td>${st.inv[f] || 0}</td></tr>`).join('')}</table></details></div>`;
  // ---- column 2: equipment ----
  const statOf = (e, L = 0) => e.light ? '💡 світло в руці · клавіша L' : e.dmg != null ? `⚔ ${Math.round(e.dmg * (1 + .18 * L))}${e.chop > 1 ? ' · 🪓 ' + e.chop : ''}${e.mine ? ' · ⛏ ' + e.mine : ''}${e.fx ? ' · ✨' : ''}` : e.block ? `🛡 ${Math.round(Math.min(.95, e.block + .05 * L) * 100)}%` : e.armor ? `🦺 −${Math.round((e.armor + .04 * L) * 100)}%${e.cold ? ' · 🧥 тепло' : ''}` : '🧥 тепло';
  const card = id => {
    const e = EQUIP[id], on = st.equip[e.slot] === id, u = G.upgInfo(id), L = u?.L || 0, li = G.lineInfo(id);
    const upBtn = u && !u.max ? `<button class="upb" data-up="${id}" ${u.ok ? '' : 'disabled'} title="Покращити до +${L + 1}: ${Object.entries(u.cost).map(([k, n]) => ITEMS[k].n + ' ' + n).join(', ')} (${STATION_NAMES[u.station]})">⬆ +${L + 1}</button>` : u?.max ? '<em class="maxl">+3 MAX</em>' : '';
    const tier = li ? `<div class="tier">${li.name} ${pips(li.tier, li.of)} <span class="dim">рівень ${li.tier}/${li.of}</span>${li.what ? ` · <span class="dim">добуває ${li.what}</span>` : ''}</div>` : e.unique ? '<div class="tier uq">👑 Унікальне</div>' : '';
    const nx = li?.next ? `<div class="next">Далі: <b>${li.next.n}</b>${li.next.what ? ` <span class="dim">(${li.next.what})</span>` : ''} — ${li.next.cost ? Object.entries(li.next.cost).map(([k, n]) => `<span class="${G.stock(k) >= n ? 'got' : 'nope'}">${icon(k, 14)}${n}</span>`).join(' ') : ''} <span class="dim">· ${STATION_NAMES[li.next.station] || ''}</span>${li.next.ok ? ` <button class="primary upb" data-craft="${li.next.id}">⚒ Перекувати</button>` : ''}</div>` : li ? '<div class="next dim">Найвищий рівень цієї лінійки ✔</div>' : '';
    return `<div class="gitem${on ? ' on' : ''}${e.unique ? ' unique' : ''}" data-eq="${id}"><span class="gi">${e.i}</span><div class="gb"><b>${e.n}${L ? ` <span class="lvl">+${L}</span>` : ''}</b><small>${statOf(e, L)}</small>${tier}${nx}</div>${on ? '<em class="eqd">✔</em>' : ''}${upBtn}</div>`;
  };
  const owned = [...st.owned].filter(id => EQUIP[id] && id !== 'fists');
  const groups = [['melee', '⚔️ Зброя'], ['axe', '🪓 Сокири'], ['pick', '⛏️ Кайло'], ['bow', '🏹 Луки'], ['rod', '🎣 Вудка'], ['shield', '🛡️ Щити'], ['armor', '🦺 Броня'], ['cloak', '🧥 Плащі'], ['light', '🏮 Світло']];
  const catOf = id => EQUIP[id].slot === 'weapon' ? wcat(EQUIP[id]) : EQUIP[id].slot;
  const slotBox = (sl, n, emptyI) => { const id = st.equip[sl], e = EQUIP[id]; return `<div class="slotb${id && id !== 'fists' ? ' full' : ''}" ${id ? `data-eq="${id}"` : ''}><span>${e && id !== 'fists' ? e.i : emptyI}</span><small>${e && id !== 'fists' ? e.n + (st.upg[id] ? ' +' + st.upg[id] : '') : n}</small></div>`; };
  let gearH = '';
  for (const [c, title] of groups) {
    const list = owned.filter(id => catOf(id) === c).sort((x, y) => (EQUIP[y].slot === 'weapon' ? wscore(EQUIP[y]) : (EQUIP[y].armor || EQUIP[y].block || 0)) - (EQUIP[x].slot === 'weapon' ? wscore(EQUIP[x]) : (EQUIP[x].armor || EQUIP[x].block || 0)));
    if (list.length) gearH += `<div class="gcat">${title}</div>` + list.map(card).join('');
  }
  const bossTile = b => { const got = st.bosses.has(b.id), seen = st.discovered.has(b.id); return `<div class="btile${got ? ' got' : ''}${b.lord ? ' lord' : ''}" ${b.trophy ? `data-item="${b.trophy}"` : ''} title="${seen || got ? b.n : 'Ще не знайдено'}">${b.trophy ? icon(b.trophy, 26) : `<span>${got ? EQUIP[b.reward].i : '👑'}</span>`}<small>${seen || got ? b.n : '???'}</small>${got ? '<i>✔</i>' : ''}</div>`; };
  html += `<div class="col"><h3>Спорядження <small>клацни — одягнути</small></h3>
    <div class="slots">${slotBox('weapon', 'Зброя', '✊')}${slotBox('shield', 'Щит', '🛡️')}${slotBox('armor', 'Броня', '👕')}${slotBox('cloak', 'Плащ', '🧥')}${slotBox('light', 'Світло', '🏮')}</div>
    <div class="gear">${gearH || '<div class="emptyt">Ще нічого немає — створи дубину (Ремесло).</div>'}</div>
    <h3>Боси <small>${[...st.bosses].length}/${BOSSES.length + LORDS.length}</small></h3><div class="btiles">${BOSSES.map(bossTile).join('')}</div><div class="btiles">${LORDS.map(bossTile).join('')}</div><div class="hint">Верхній ряд — головні боси (відкривають нове кайло). Нижній — володарі біомів: необов'язкові, дають унікальне спорядження.</div></div>`;
  // ---- column 3: crafting (gear lines show only the next step) ----
  const near = { null: true, bench: G.hasStation('bench'), forge: G.hasStation('forge'), fire: G.hasStation('fire') };
  const lineVisible = id => { const L = lineOf(id); if (!L) return true; const top = L.line.ids.reduce((b, x, i) => st.owned.has(x) ? i : b, -1); return L.tier === top + 1; };
  const recs = RECIPES.filter(r => r.item || (!st.owned.has(r.id) && lineVisible(r.id))).map(r => ({ r, reqOk: near[r.station], payOk: G.canPay(r.cost), up: !r.item && lineOf(r.id)?.tier > 0 }));
  recs.sort((a, b) => (b.reqOk && b.payOk) - (a.reqOk && a.payOk) || b.reqOk - a.reqOk);
  const inTab = t => recs.filter(x => t === 'can' ? x.reqOk && x.payOk : recCat(x.r) === t);
  const tab = recFilter || (inTab('can').length ? 'can' : 'weapon'), shown = inTab(tab);
  html += `<div class="col wide"><h3>Ремесло <small>${['bench', 'forge', 'fire'].map(s => `<span class="${near[s] ? 'got' : 'nope'}">${near[s] ? '✔' : '✕'} ${STATION_NAMES[s]}</span>`).join(' · ')}</small></h3>
    ${G.chestStockOn() ? '<div class="hint" style="margin:-4px 0 6px">📦 Враховано ресурси зі скринь поруч (20 м)</div>' : ''}<div class="tabs rtabs">${REC_TABS.map(([k, n]) => { const l = inTab(k), c = l.filter(x => x.reqOk && x.payOk).length; return `<button class="${tab === k ? 'on' : ''}" data-filter="${k}">${n} <i class="${c ? 'got' : ''}">${l.length}</i></button>`; }).join('')}</div><div class="recipes">`;
  for (const { r, reqOk, payOk, up } of shown) {
    const def = r.item ? ITEMS[r.id] : EQUIP[r.id];
    const cost = Object.entries(r.cost).map(([k, n]) => chip(k, G.stock(k), n)).join('');
    const stat = def.dmg != null || def.block || def.armor || def.cold || def.light ? statOf(def) : FOODS[r.id] ? `+${FOODS[r.id].hp}❤ +${FOODS[r.id].st}⚡` : '';
    const why = !reqOk ? `✕ Біля: ${STATION_NAMES[r.station]}` : !payOk ? 'Бракує матеріалів' : '';
    const L = !r.item && lineOf(r.id);
    html += `<div class="rec${reqOk && payOk ? ' can' : ''}${up ? ' upg' : ''}"><span class="ri">${r.item ? icon(r.id, 30) : def.i}</span><div class="rb"><b>${up ? '⬆ ' : ''}${def.n}</b> <small class="stat">${stat}</small>${L ? ` ${pips(L.tier + 1, L.line.ids.length)}` : ''}${up ? `<div class="dim" style="font-size:11px" title="Старе зникне, покращення +N збережеться">замість: ${EQUIP[L.line.ids[L.tier - 1]].n}</div>` : ''}<div class="chips">${cost}</div>${why ? `<small class="nope">${why}</small>` : `<small class="got">✔ ${r.station ? STATION_NAMES[r.station] : 'Можна будь-де'}</small>`}</div><button data-craft="${r.id}" ${reqOk && payOk ? '' : 'disabled'}>${up ? 'Перекувати' : 'Створити'}</button></div>`;
  }
  if (!shown.length) html += '<div class="emptyt">Зараз нічого не можна створити. Відкрий іншу вкладку, щоб побачити, чого бракує.</div>';
  html += '</div></div>';
  // every column scrolls on its own and keeps its place when the window is redrawn
  const inner = p.querySelector('.inner'), pos = [...inner.querySelectorAll('.col, .recipes')].map(c => c.scrollTop), same = inner._tab === tab; inner._tab = tab;
  inner.innerHTML = html;
  inner.querySelectorAll('.col, .recipes').forEach((c, i) => { c.scrollTop = c.classList.contains('recipes') && !same ? 0 : pos[i] || 0; });
}
export function bindInv() {
  $('#inv').addEventListener('click', e => {
    const c = e.target.closest('[data-craft]'); if (c) { G.craft(c.dataset.craft); renderInv(true); return; }
    const up = e.target.closest('[data-up]'); if (up) { G.upgrade(up.dataset.up); renderInv(true); return; }
    const q = e.target.closest('[data-eq]'); if (q) { G.equip(q.dataset.eq); renderInv(true); }
    const fd = e.target.closest('.cell[data-item], .foodt [data-item]'); if (fd && (FOODS[fd.dataset.item] || ['meat', 'fish'].includes(fd.dataset.item))) { const open = $('#inv .foodd')?.open; G.eatItem(fd.dataset.item); renderInv(true); if (open) $('#inv .foodd').open = true; return; }
    const f = e.target.closest('[data-filter]'); if (f) { recFilter = f.dataset.filter; renderInv(true); }
  });
  $('#inv').addEventListener('mouseover', e => { const it = e.target.closest('[data-item]'); const box = $('#iteminfo'); if (it && box && box._k !== it.dataset.item) { box._k = it.dataset.item; box.innerHTML = itemInfo(it.dataset.item); } });
}

// ---------- FPS ----------
export function fps(v, q) { const f = $('#fps'); const t = `${v} FPS · ${q}`; if (f._t !== t) { f._t = t; f.textContent = t; f.style.color = v >= 55 ? '#8fe39a' : v >= 40 ? '#ffd27a' : '#ff7a5e'; } }

// ---------- chest panel ----------
let CH = null;
export function chest(ctx) { CH = ctx; renderChest(); }
// a friend changed a chest: redraw it if it is open right now (but not while its name is being typed)
export function chestChanged(items) { if (CH?.items === items && $('#chest').style.display === 'flex' && document.activeElement?.id !== 'chLabel') renderChest(); }
export function renderChest() {
  if (!CH) return;
  const name = k => { const q = !ITEMS[k] && gearOf(k); return ITEMS[k] || (q ? { n: q.def.n + (q.L ? ` +${q.L}` : ''), i: q.def.i } : { n: k, i: '?' }); };
  const cell = (k, n, side) => `<div class="cell click" data-${side}="${k}" title="${name(k).n}">${ITEMS[k] ? icon(k, 30) : `<span>${name(k).i}</span>`}<b>${n}</b><em>${name(k).n}</em></div>`;
  const ci = Object.entries(CH.items).filter(([, n]) => n > 0), ii = Object.entries(CH.inv).filter(([, n]) => n > 0);
  const slots = CH.capacity?.slots || 20, stack = CH.capacity?.stack || 99, used = ci.length, pct = used / slots * 100;
  $('#chest .inner').innerHTML = `<button class="close">✕</button>
    <div class="col"><h3>📦 ${CH.title}<small class="chcapnum">${used}/${slots} типів</small></h3><div class="chcap"><i style="width:${pct}%"></i></div><div class="hint chhint">${used >= slots ? 'Скриня заповнена' : `Вільно комірок: ${slots - used}`} · до ${stack} шт. одного типу</div><div class="grid">${ci.map(([k, n]) => cell(k, n, 'take')).join('') || '<div class="emptyt">Порожньо</div>'}</div>
      <button class="primary" data-all="take" ${ci.length ? '' : 'disabled'}>Забрати все</button></div>
    <div class="col"><h3>🎒 Інвентар</h3><div class="grid">${ii.map(([k, n]) => cell(k, n, 'put')).join('') || '<div class="emptyt">Порожньо</div>'}</div>
      ${CH.gear ? `<h3>⚔️ Спорядження <small>поклади, щоб передати другові</small></h3><div class="grid">${CH.gear().map(g => `<div class="cell click" data-gear="${g.id}" title="${EQUIP[g.id].n}${g.on ? ' · зараз одягнено' : ''}"><span>${EQUIP[g.id].i}</span><b>${g.on ? '✔' : ''}${g.L ? '+' + g.L : ''}</b><em>${EQUIP[g.id].n}</em></div>`).join('') || '<div class="emptyt">Немає</div>'}</div>` : ''}
      <button data-all="put" ${ii.length ? '' : 'disabled'}>Покласти все</button> ${CH.stack ? '<button data-all="stack">Скласти схоже</button>' : ''}</div>
    ${CH.piece ? `<div class="chname">Назва скрині: <input type="text" id="chLabel" maxlength="20" value="${(CH.piece.label || '').replace(/"/g, '')}" placeholder="напр. Руда"> <button data-all="sort">Сортувати</button></div>` : ''}
    <div class="hint" style="flex-basis:100%">Клацни по предмету, щоб перекласти його. E або Esc — закрити.</div>`;
}
export function bindChest(close) {
  $('#chest').addEventListener('input', e => { if (e.target.id === 'chLabel' && CH?.piece) CH.piece.label = e.target.value.slice(0, 20); });
  $('#chest').addEventListener('keydown', e => e.stopPropagation());
  $('#chest').addEventListener('click', e => {
    if (!CH) return;
    if (e.target.closest('.close')) return close();
    const t = e.target.closest('[data-take]'), p = e.target.closest('[data-put]'), a = e.target.closest('[data-all]');
    if (t) CH.take(t.dataset.take);
    if (p) CH.put(p.dataset.put);
    const gr = e.target.closest('[data-gear]'); if (gr) CH.putGear(gr.dataset.gear);
    if (a?.dataset.all === 'take') for (const k of Object.keys(CH.items)) CH.take(k);
    if (a?.dataset.all === 'put') for (const k of Object.keys(CH.inv)) if (CH.inv[k] > 0) CH.put(k);
    if (a?.dataset.all === 'stack') CH.stack(); if (a?.dataset.all === 'sort') CH.sort();
    renderChest();
  });
}

// ---------- character panel (skills & talents) ----------
export function renderChar() {
  const st = G.st, h = st.hero, need = 40 + (h.lvl - 1) * 30;
  const skills = Object.entries(SKILLS).map(([k, d]) => { const s = st.skills[k], nd = 6 + s.lvl * 2.2; return `<div class="skill"><span class="si">${d.i}</span><div class="sb"><div class="sr"><b>${d.n}</b><em>${s.lvl}</em></div><div class="bar thin"><i style="width:${Math.min(100, s.xp / nd * 100).toFixed(0)}%"></i></div><small>${d.d}</small></div></div>`; }).join('');
  const tal = Object.entries(TALENTS).map(([k, d]) => { const v = st.talents[k]; return `<div class="tal"><span class="si">${d.i}</span><div class="sb"><div class="sr"><b>${d.n}</b><em>${v}/${TALENT_MAX}</em></div><div class="pips">${'<i class="on"></i>'.repeat(v)}${'<i></i>'.repeat(TALENT_MAX - v)}</div><small>${d.d}</small></div><button data-tal="${k}" ${h.points > 0 && v < TALENT_MAX ? '' : 'disabled'}>+</button></div>`; }).join('');
  $('#char .inner').innerHTML = `<button class="close">✕</button>
    <div class="col"><h3>⭐ Герой — рівень ${h.lvl}</h3><div class="bar"><i class="xpf" style="width:${(h.xp / need * 100).toFixed(1)}%"></i></div>
      <div class="hint">Досвід ${Math.floor(h.xp)} / ${need}. Досвід дають вороги, скрині, завдання, боси й ріст навичок. Кожен рівень: +1 макс. здоров'я і очко таланту.</div>
      ${st.daily ? `<h3 style="margin-top:16px">📅 Завдання дня</h3>${st.daily.tasks.map(t => `<div class="skill"><span class="si">${t.done ? '✅' : t.k === 'gather' ? ITEMS[t.item].i : t.k === 'kill' ? '⚔️' : t.k === 'build' ? '🔨' : t.k === 'cook' ? '🍲' : '📦'}</span><div class="sb"><div class="sr"><b>${t.k === 'gather' ? 'Добудь ' + ITEMS[t.item].n : t.k === 'kill' ? 'Переможи ворогів' : t.k === 'build' ? 'Збудуй деталі' : t.k === 'cook' ? 'Приготуй страви' : 'Відкрий скрині'}</b><em>${t.have}/${t.need}</em></div><div class="bar thin"><i style="width:${t.have / t.need * 100}%"></i></div><small>Нагорода: ${t.coin} 🪙 + ${t.xp} досвіду</small></div></div>`).join('')}` : ''}
      ${st.story > 0 ? `<details class="sagad"><summary>📖 Сага: прочитано ${Math.min(st.story, STORY.length)}/${STORY.length}</summary>${STORY.slice(0, st.story).map(c => `<h4>${c.emblem} ${c.title}</h4>${c.lines.map(([w, x]) => `<p><b>${w}:</b> ${x}</p>`).join('')}`).join('')}</details>` : ''}
      <h3 style="margin-top:16px">🏆 Досягнення ${G.achievements().filter(a => a.done).length}/${G.achievements().length}</h3><div class="achs">${G.achievements().map(a => `<span class="ach${a.done ? ' done' : ''}" title="${a.d} · ${a.coin} 🪙">${a.i} ${a.n}</span>`).join('')}</div>
      <h3 style="margin-top:16px">Таланти <small>${h.points ? `<span class="got">вільних очок: ${h.points}</span>` : 'немає вільних очок'}</small></h3>${tal}</div>
    <div class="col"><h3>Навички <small>ростуть від використання</small></h3>${skills}</div>`;
}
export function bindChar(close) {
  $('#char').addEventListener('click', e => {
    if (e.target.closest('.close')) return close();
    const t = e.target.closest('[data-tal]'); if (t) { G.spendTalent(t.dataset.tal); renderChar(); }
  });
}

// ---------- blueprint catalog ----------
let BT = '', BP = null; // open tab ('' = whole buildings), all pieces
export function renderBlueprints(PIECES) {
  BP = PIECES; const st = G.st, open = p => !p.req || st.bosses.has(p.req);
  const items = PIECES.filter(p => BT ? !p.prefab && !p.hidden && G.rgroup(p) === BT : p.prefab);
  const cards = items.map(p => `<div class="bp${open(p) ? '' : ' locked'}${open(p) && G.canPay(p.cost) ? ' can' : ''}" data-bp="${p.id}"><img class="bpi3" data-th="${p.id}"><b>${p.n}</b>${p.size ? `<small class="bps">${p.size}</small>` : ''}<div class="bpd">${p.d || ''}</div><div class="bpc2">${open(p) ? costChips(p.cost, G.stock) : '🔒 після першого боса'}</div></div>`).join('');
  $('#blue .inner').innerHTML = `<button class="close">✕</button><h2>🔨 Будівництво</h2><div class="btabs">${['', ...G.buildGroups].map(c => `<button data-bt="${c}" class="${c === BT ? 'sel' : ''}">${c || '📐 Готові будівлі'}</button>`).join('')}</div>
    <div class="hint">Зелена рамка — ресурсів вистачає. Вибери, наведи на місце, <b>R</b> — повернути, ЛКМ — поставити. Поруч потрібен верстак.</div><div class="bpgrid">${cards}</div>`;
  // the pictures are drawn one per frame, so the window opens at once
  const imgs = [...document.querySelectorAll('#blue [data-th]')];
  const next = () => { const m = imgs.shift(); if (!m?.isConnected) return; m.src = G.pieceThumb(m.dataset.th); setTimeout(next, 0); };
  next();
}
export function bindBlueprints(pick, close) {
  $('#blue').addEventListener('click', e => {
    if (e.target.closest('.close')) return close();
    const t = e.target.closest('[data-bt]'); if (t) { BT = t.dataset.bt; return renderBlueprints(BP); }
    const c = e.target.closest('[data-bp]'); if (c && !c.classList.contains('locked')) pick(c.dataset.bp);
  });
}

export function bindMap() {
  const c = $('#bigmap canvas');
  const toWorld = e => { const r = c.getBoundingClientRect(); return [BM.cx + ((e.clientX - r.left) / r.width - .5) * BM.span, BM.cz + ((e.clientY - r.top) / r.height - .5) * BM.span]; };
  let drag = null;
  c.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, cx: BM.cx, cz: BM.cz, moved: 0 }; c.setPointerCapture(e.pointerId); });
  c.addEventListener('pointermove', e => { if (!drag) return; const r = c.getBoundingClientRect(), dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved = Math.max(drag.moved, Math.hypot(dx, dy)); if (drag.moved > 4) { BM.cx = drag.cx - dx / r.width * BM.span; BM.cz = drag.cz - dy / r.height * BM.span; drawBig(); } });
  c.addEventListener('pointerup', e => { if (drag && drag.moved <= 4) { const [x, z] = toWorld(e); G.setWaypoint(x, z); drawBig(); } drag = null; });
  c.addEventListener('wheel', e => { e.preventDefault(); const [x, z] = toWorld(e); zoomBig(Math.exp(e.deltaY * (e.ctrlKey ? .012 : .0025)), x, z); }, { passive: false });
  $('#bigmap').addEventListener('click', e => { const b = e.target.closest('[data-mz]'); if (!b) return; const a = b.dataset.mz;
    if (a === 'leg') { $('#bigmap .mleg').classList.toggle('hide'); return; }
    if (a === 'in') zoomBig(.6); if (a === 'out') zoomBig(1 / .6); if (a === 'me') { BM.cx = lastHud.pos.x; BM.cz = lastHud.pos.z; if (BM.span >= fullSpan()) BM.span = 500; drawBig(); } if (a === 'all') { BM.span = fullSpan(); BM.cx = 0; BM.cz = 0; drawBig(); } });
}

// ---------- trader ----------
let TR = null;
export function trade(ctx) { TR = ctx; renderTrade(); }
let shopTab = 'goods';
export function renderTrade() {
  if (!TR) return;
  const coins = TR.coins(), tabs = TR.tabs(), t = tabs.find(x => x.k === shopTab) || tabs[0], inner = $('#trade .inner'), top = inner.scrollTop;
  const card = c => { const ok = !c.lock && coins >= c.price; return `<div class="bp${ok ? ' can' : ''}${c.lock ? ' locked' : ''}" ${ok ? `data-buy="${c.id}"` : ''}><div class="bpi">${c.item ? icon(c.item, 40) : c.i}</div><b>${c.n}</b>${c.pips ? pips(...c.pips) : ''}<div class="bpd">${c.item ? (ITEM_INFO[c.item] || ['', ''])[1] : c.d}</div><div class="bpc2">${c.lock || `<span class="chip ${ok ? 'got' : 'nope'}">${icon('coin', 16)} ${c.price}</span>`}</div></div>`; };
  inner.innerHTML = `<button class="close">✕</button><h2>${TR.title}</h2><div class="hint">У тебе: ${icon('coin', 18)} <b>${coins}</b>. Монети дають вороги, скрині, набіги, сага й завдання дня.</div>
    <div class="btabs">${tabs.map(x => `<button data-st="${x.k}" class="${x === t ? 'sel' : ''}">${x.n}</button>`).join('')}</div>${t.hint ? `<div class="hint">${t.hint}</div>` : ''}<div class="bpgrid">${t.cards.map(card).join('')}</div>`;
  inner.scrollTop = top;
}
export function bindTrade(close) {
  $('#trade').addEventListener('click', e => {
    if (e.target.closest('.close')) return close(); if (!TR) return;
    const s = e.target.closest('[data-st]'); if (s) { shopTab = s.dataset.st; $('#trade .inner').scrollTop = 0; return renderTrade(); }
    const b = e.target.closest('[data-buy]'); if (b) { TR.buy(shopTab, b.dataset.buy); renderTrade(); }
  });
}

// ---------- portals ----------
let PO = null;
export function portals(ctx) { PO = ctx; renderPortals(); }
function renderPortals() {
  if (!PO) return;
  $('#portals .inner').innerHTML = `<button class="close">✕</button><h2>🌀 ${PO.here.label}</h2>
    <div class="chname">Назва цього порталу: <input type="text" id="poLabel" maxlength="24" value="${PO.here.label.replace(/"/g, '')}"></div>
    <h3>Перейти до:</h3>${PO.list.length ? PO.list.map((x, i) => `<div class="rec can"><span class="ri">🌀</span><div class="rb"><b>${x.name}</b><small> ${x.dist} м</small></div><button class="primary" data-go="${i}">Перейти</button></div>`).join('') : '<div class="hint">Інших порталів ще немає. Збудуй другий портальний камінь (B → Ремесло) далеко від бази — і зможеш миттєво переходити між ними.</div>'}`;
}
export function bindPortals(close) {
  $('#portals').addEventListener('click', e => { if (e.target.closest('.close')) return close(); const g = e.target.closest('[data-go]'); if (g && PO) PO.go(PO.list[+g.dataset.go].q); });
  $('#portals').addEventListener('input', e => { if (e.target.id === 'poLabel' && PO) { PO.rename(e.target.value); } });
  $('#portals').addEventListener('keydown', e => e.stopPropagation());
}
