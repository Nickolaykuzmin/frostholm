// DOM HUD: bars, food, compass, minimap, big map, inventory/crafting, build bar, toasts, labels, menus.
import * as THREE from 'three';
import { STORY } from './story.js';
import { BLESS } from './shop.js';
import { PINS, armorAt, blockAt, scrapOf, RUNES, DTYPE, dtypeOf, wtype, gearOf, wcat, wscore, ITEM_INFO, ITEMS, FOODS, EQUIP, RECIPES, STATION_NAMES, BOSSES, LORDS, LINES, lineOf, POWERS, BIOMES, SKILLS, TALENTS, TALENT_MAX } from './config.js';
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
  while (box.children.length > 3) box.lastChild.remove();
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
  const g = $('#goals'), html = list.map(x => `<div class="gi">${x}</div>`).join('');
  if (g._h !== html) { g._h = html; g.innerHTML = html; }
}
export function dead(msg) {
  const d = $('#dead'); d.querySelector('.dm').textContent = msg; d.style.display = 'flex';
  document.exitPointerLock?.();
}
export function victory(day) { banner('👑 ПЕРЕМОГА', `Ти здолав усіх п'ятьох босів за ${day} днів. Світ можна досліджувати далі.`, '#ffd27a'); }

export function hitFrom(rel) { const e = $('#hitdir'); e.style.transform = `translate(-50%, -50%) rotate(${rel}rad)`; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }

// ---------- floating numbers & enemy labels ----------
const floats = [], v = new THREE.Vector3();
export function floatText(pos, text, color, big) {
  const e = el('div', 'float' + (big ? ' big' : ''), text); e.style.color = color; $('#labels').appendChild(e);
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
  $('#hud').classList.toggle('build', !!d);
  if (!d) { b.style.display = 'none'; b._h = null; return; }
  b.style.display = 'block';
  const { list, idx, cur, ok } = d, house = list.slice(0, d.nHouse), extra = idx < 0 || idx >= house.length ? cur : null;
  const card = (p, sel, key) => `<div class="bcard${sel ? ' sel' : ''}${Object.entries(p.cost).every(([k, n]) => d.stock(k) >= n) ? '' : ' no'}">${key ? `<b>${key}</b>` : ''}<img src="${d.thumb(p.id)}"></div>`;
  const html = `<div class="bcards">${extra ? card(extra, true) : ''}${house.map((p, i) => card(p, !extra && i === idx, (i + 1) % 10 + '')).join('')}<div class="bcard more"><b>Q</b><span>Усе</span></div></div>
    <div class="binfo"><span class="bname">${cur.n}</span>${costChips(cur.cost, d.stock)}${ok?.ok ? '' : `<span class="bbad">${ok?.why || ''}</span>`}${aimInfo ? `<span class="dim">${aimInfo}</span>` : ''}</div>
    <div class="bkeys"><span><b>тримай Q</b>вибрати</span><span><b>клік</b>${cur.id === 'stonify' ? 'одна деталь' : 'поставити'}</span>${cur.id === 'stonify' ? '<span><b>Shift + клік</b>уся хата</span>' : ''}<span><b>R</b>повернути</span><span><b>C</b>така сама</span><span><b>Z</b>скасувати</span><span><b>X</b>прибрати</span><span><b>B</b>вийти</span></div>`;
  if (b._h !== html) { b._h = html; b.innerHTML = html; }
}

// ---------- radial build menu ----------
export function radial(d) {
  const b = $('#radial'); $('#buildbar').style.visibility = d ? 'hidden' : '';
  if (!d) { b.style.display = 'none'; b._h = null; return; }
  b.style.display = 'block';
  const pos = (i, n, r) => { const a = i / n * Math.PI * 2; return `left:${(Math.sin(a) * r).toFixed(1)}px;top:${(-Math.cos(a) * r).toFixed(1)}px`; }, cur = d.items[d.ii];
  const h = `<div class="rdisc"></div>${d.cats.map((c, i) => `<div class="rcat${i === d.ci ? ' sel' : ''}" style="${pos(i, d.cats.length, 112)}">${c}</div>`).join('')}${d.items.map((it, i) => `<div class="ritem${i === d.ii ? ' sel' : ''}${it.ok && !it.lock && !it.plan ? '' : ' no'}" style="${pos(i, d.items.length, 238)}"><img src="${it.img}">${it.lock || it.plan ? `<u>${it.plan ? '📜' : '🔒'}</u>` : ''}</div>`).join('')}
    <div class="rmid"><b>${cur ? cur.n : d.cats[d.ci]}</b>${cur?.size ? `<span>${cur.size}</span>` : ''}${cur?.d && !cur.size && !cur.lock && !cur.plan ? `<span>${cur.d}</span>` : ''}${cur ? cur.plan ? '<span>🔒 знайди креслення 📜<br>у скарбах</span>' : cur.lock ? `<span>🔒 після боса:<br>${cur.lock}</span>` : `<div class="rcost">${costChips(cur.cost, d.stock)}</div>` : '<span>наведи й відпусти Q</span>'}</div>`;
  if (b._h !== h) { b._h = h; b.innerHTML = h + '<div class="rcur"></div>'; }
  b.lastChild.style.transform = `translate(${d.cursor[0] - 4}px,${d.cursor[1] - 4}px)`;
}

// ---------- HUD ----------
const icons = { warm: ['♨️', 'Зігрітий: холод не шкодить'], anti: ['💚', 'Захист від отрути'], poison: ['☠️', 'Отрута'], slow: ['🕸️', 'Сповільнення'], wet: ['💧', 'Мокрий'], cold: ['🥶', 'Холод'], hungry: ['🍽️', 'Голод: витривалість відновлюється повільніше'], rested: ['😌', 'Відпочилий'], ...Object.fromEntries(Object.entries(BLESS).map(([k, b]) => [k, [b.i, b.n]])) };
let mmT = 0, fogCanvas = null, fogT = 0;
export function hud(d) {
  const hpw = Math.max(0, d.hp / d.mh) * 100, stw = Math.max(0, d.st / d.ms) * 100;
  $('#hpf').style.width = hpw + '%'; $('#stf').style.width = stw + '%';
  $('#stf').classList.toggle('ex', d.exhausted);
  const hpt = `${Math.ceil(Math.max(0, d.hp))} / ${Math.round(d.mh)}`; if ($('#hpt')._t !== hpt) { $('#hpt')._t = hpt; $('#hpt').textContent = hpt; }
  // foods
  const fh = d.foods.map(f => { const k = f.left / FOODS[f.id].dur; return `<div class="food"><span>${ITEMS[f.id].i}</span><i style="height:${(k * 100).toFixed(0)}%"></i></div>`; }).join('') + (d.foods.length < 3 ? '<div class="food empty" title="F — поїсти">F</div>' : '');
  const fb = $('#foods'); if (fb._h !== fh) { fb._h = fh; fb.innerHTML = fh; }
  // status
  const sl = [];
  if (d.status.poison > 0) sl.push(['poison', Math.ceil(d.status.poison)]);
  if (d.status.slow > 0) sl.push(['slow', '']);
  if (d.status.wet > 0) sl.push(['wet', '']);
  if (d.status.cold) sl.push(['cold', '']);
  if (d.status.warm > 0) sl.push(['warm', Math.ceil(d.status.warm / 60) + 'х']);
  if (d.status.anti > 0) sl.push(['anti', Math.ceil(d.status.anti / 60) + 'х']);
  if (d.status.hungry) sl.push(['hungry', '']);
  if (d.rested > 0) sl.push(['rested', Math.ceil(d.rested / 60) + 'х']);
  for (const k in d.bless || {}) if (BLESS[k]) sl.push([k, Math.ceil(d.bless[k] / 60) + 'х']);
  let sh = sl.map(([k, t]) => `<span class="st" title="${icons[k][1]}">${icons[k][0]}<em>${t}</em></span>`).join('');
  if (d.status.power) sh += `<span class="st pw">${POWERS[d.status.power.id].i}<em>${Math.ceil(d.status.power.left)}</em></span>`;
  const sb = $('#status'); if (sb._h !== sh) { sb._h = sh; sb.innerHTML = sh; }
  // hotbar
  let hb = d.hotbar.map((w, i) => `<div class="slot${w === d.weapon ? ' sel' : ''}"><b>${i + 1}</b><span>${EQUIP[w].i}</span>${EQUIP[w].ranged ? `<em${d.arrowFx ? ` class="a-${d.arrowFx}"` : ''}>${d.arrows}</em>` : ''}</div>`).join('');
  if (d.potions) hb += `<div class="slot${d.healCd > 0 ? ' cd' : ''}"><b>C</b><span>🧪</span><em>${d.healCd > 0 ? Math.ceil(d.healCd) + 'с' : d.potions}</em></div>`;
  if (d.bombs) hb += `<div class="slot"><b>X</b><span>💣</span><em>${d.bombs}</em></div>`;
  if (d.power) hb += `<div class="slot power${d.powerCd > 0 ? ' cd' : ''}"><b>G</b><span>${POWERS[d.power].i}</span>${d.powerCd > 0 ? `<em>${Math.ceil(d.powerCd)}с</em>` : ''}</div>`;
  if (d.lamp) hb += `<div class="slot${d.lamp === 'on' ? ' sel' : ''}"><b>L</b><span>🏮</span></div>`;
  const hbb = $('#hotbar'); if (hbb._h !== hb) { hbb._h = hb; hbb.innerHTML = hb; }
  const cr = $('#cross'), dk = d.draw > 0 ? 6 + (1 - d.draw) * 26 : 0; if (cr._d !== dk) { cr._d = dk; cr.style.cssText = dk ? `width:${dk}px;height:${dk}px;margin:${-dk / 2}px;background:none;border:2px solid ${d.draw >= 1 ? '#ffd27a' : '#fff'}` : ''; } // the ring closes as the bow is drawn
  // clock
  const hrs = (d.t * 24 + 0) % 24, hh = Math.floor(hrs), mm = Math.floor((hrs - hh) * 60 / 10) * 10;
  const left = d.untilNight > 0 && d.untilNight < 180 ? ` · 🌙 через ${d.untilNight >= 60 ? Math.ceil(d.untilNight / 60) + ' хв' : Math.ceil(d.untilNight) + ' с'}` : '';
  const ck = `${d.season || ''} ${d.wx || (d.night ? '🌙' : '☀️')} День ${d.day} · ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}${left}`;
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
  let html = ''; const list = [];
  const marks = [['Пн', 0], ['Сх', 90], ['Пд', 180], ['Зх', 270]];
  for (let a = 0; a < 360; a += 15) {
    let rel = ((a - heading + 540) % 360) - 180; if (Math.abs(rel) > 70) continue;
    const m = marks.find(x => x[1] === a);
    if (m) list.push({ x: 50 + rel / 1.4, cls: '', ch: m[0], rank: 9, card: 1 });
  }
  // only what matters now: friends, danger, the goal, home. Marks that would cover each other give way to the more important one
  const far = (x, z) => Math.hypot(x - d.pos.x, z - d.pos.z);
  const poi = (x, z, cls, ch, rank, dist) => { const a = (Math.atan2(x - d.pos.x, -(z - d.pos.z)) * 180 / Math.PI + 360) % 360, rel = ((a - heading + 540) % 360) - 180; if (Math.abs(rel) < 68) list.push({ x: 50 + rel / 1.4, cls, ch, rank, dist: dist ? Math.round(far(x, z)) : 0 }); };
  for (const f of G.netDots?.() || []) poi(f.x, f.z, 'mk', '🧑', 0, 1);
  if (!d.dungeon) {
    for (const m of d.marks) if (m.icon === '💀') poi(m.x, m.z, 'mk', m.icon, 1); else if (m.target) poi(m.x, m.z, 'tgt', m.icon, 2, 1); else if (m.icon === '🏠') poi(m.x, m.z, 'mk', m.icon, 4); else if (m.compass && far(m.x, m.z) < 90 && !['✦', '⛬', '❔'].includes(m.icon)) poi(m.x, m.z, 'mk', m.icon, 5);
    const nb = BOSSES.find(b => !d.bosses.has(b.id)), alt = nb && d.discovered.has(nb.id) && d.altars.find(a => a.boss === nb.id); if (alt) poi(alt.x, alt.z, 'alt', '◆', 3, 1);
  }
  const shown = []; for (const p of list.sort((a, b) => a.rank - b.rank)) if (!shown.some(q => Math.abs(q.x - p.x) < 7)) { shown.push(p); html += p.card ? `<span class="cm" style="left:${p.x}%">${p.ch}</span>` : `<span class="cp ${p.cls}" style="left:${p.x}%">${p.ch}${p.dist ? `<small>${p.dist} м</small>` : ''}</span>`; }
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
  for (const m of d.marks) if (m.icon === '📣') { const [x, y] = P(m.x, m.z); ctx.fillText('📣', x, y); }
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
    if (m.off) { ctx.strokeStyle = '#ff6a5a'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x - fs / 2, y - fs / 2); ctx.lineTo(x + fs / 2, y + fs / 2); ctx.moveTo(x + fs / 2, y - fs / 2); ctx.lineTo(x - fs / 2, y + fs / 2); ctx.stroke(); }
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
  const wasOpen = BM.open; BM.open = !!on; closePin(); if (on) renderPinBar();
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
const REC_CATS = [['all', 'Усе'], ['weapon', '⚔️ Зброя'], ['tool', '🪓 Знаряддя'], ['armor', '🛡️ Захист'], ['food', '🍲 Їжа й зілля'], ['misc', '🏹 Стріли й інше'], ['up', '⬆ Покращення']];
let recTab = 'all';
const recCat = r => { if (r.item) return FOODS[r.id] || ITEMS[r.id].use ? 'food' : 'misc'; const e = EQUIP[r.id]; if (e.slot === 'light') return 'tool'; if (e.slot !== 'weapon') return 'armor'; return ['axe', 'pick', 'rod'].includes(wcat(e)) ? 'tool' : 'weapon'; };
function itemInfo(k) {
  if (!ITEMS[k]) return '';
  const inf = ITEM_INFO[k], f = FOODS[k];
  return `<div class="iihead">${icon(k, 34)}<b>${ITEMS[k].n}</b></div>${f ? `<div>🍽️ +${f.hp} ❤ здоров'я, +${f.st} ⚡ витривалості, ${Math.round(f.dur / 60)} хв</div>` : ''}${inf ? `<div><span class="dim">Де взяти:</span> ${inf[0]}</div><div><span class="dim">Для чого:</span> ${inf[1]}</div>` : ''}${G.stock(k) > (G.st.inv[k] || 0) ? `<div><span class="dim">У скринях поруч:</span> ${G.stock(k) - (G.st.inv[k] || 0)}</div>` : ''}`;
}
// item groups for the inventory grid
const ITEM_GROUP = k => FOODS[k] || ITEMS[k].use || /seeds$/.test(k) ? 'food' : /^t\d$/.test(k) || ['tusk', 'gland', 'slime', 'iceheart', 'totem', 'treasure_map'].includes(k) ? 'boss' : ['coin', 'bomb', 'arrow_poison', 'arrow_frost', 'arrow_fire', 'arrow', 'raft', 'drakkar'].includes(k) ? 'misc' : 'res';
const GROUP_N = { res: 'Ресурси', food: 'Їжа, зілля й насіння', boss: 'Трофеї та підношення', misc: 'Різне' };
const pips = (n, of) => `<span class="pips">${Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
let tipHtml = () => '';
// taking gear apart asks once more: the first click arms the button, the second one within 3 s does it
let armed = null;
const gotStr = got => Object.entries(got).map(([k, n]) => `${ITEMS[k].i}${n}`).join(' ') || 'нічого';
function scrapSure(key) { if (armed?.key === key && Date.now() < armed.until) { armed = null; return true; } armed = { key, until: Date.now() + 3000 }; setTimeout(() => { if (armed && Date.now() >= armed.until) { armed = null; renderInv(true); if ($('#chest').style.display === 'flex' && document.activeElement?.id !== 'chLabel') renderChest(); } }, 3050); return false; }
const scrapBtn = (attr, key, got) => `<button class="scrap${armed?.key === key ? ' sure' : ''}" ${attr}="${key}" title="Розібрати → ${gotStr(got)}">${armed?.key === key ? 'Точно?' : '♻️'}</button>`;
export function renderInv(force) {
  if (!dirty && !force) return; dirty = false;
  const st = G.st, p = $('#inv');
  const items = Object.entries(st.inv).filter(([, n]) => n > 0);
  // ---- left: what you carry ----
  let bag = '';
  for (const gk of ['res', 'food', 'boss', 'misc']) {
    const list = items.filter(([k]) => ITEM_GROUP(k) === gk); if (!list.length) continue;
    bag += `<h4>${GROUP_N[gk]}</h4><div class="grid">${list.map(([k, n]) => `<div class="cell${FOODS[k] || ITEMS[k].use ? ' click' : ''}" data-item="${k}">${icon(k, 30)}<b>${n}</b><em>${ITEMS[k].n}</em></div>`).join('')}</div>`;
  }
  // the one number that matters for a piece of gear
  const lv = id => st.upg[id] || 0;
  const main = (id, L = lv(id)) => { const e = EQUIP[id]; return e.light || e.fishing ? null : e.dmg != null ? { v: G.strike(id, L).hit, u: 'шкоди', i: '⚔️' } : e.block ? { v: Math.round(blockAt(e, L) * 100), p: '%', u: 'блок', i: '🛡️' } : e.armor ? { v: Math.round(armorAt(e, L) * 100), p: '%', u: 'захист', i: '🦺' } : null; };
  const extra = id => { const e = EQUIP[id], li = G.lineInfo(id); return e.light ? 'Світло в руці (L)' : e.fishing ? 'Риболовля' : e.mine ? `Добуває: ${li?.what || 'камінь'}` : e.chop > 1 ? `Рубка ${e.chop}` : e.cold ? 'Захищає від холоду' : e.dmg != null ? (e.ranged ? 'Здалеку' : wtype(e).s) : ''; };
  const owned = [...st.owned].filter(id => EQUIP[id] && id !== 'fists');
  const GEAR = [['Зброя', id => EQUIP[id].slot === 'weapon' && ['melee', 'spear', 'club', 'bow'].includes(wcat(EQUIP[id]))], ['Знаряддя', id => EQUIP[id].slot === 'light' || EQUIP[id].slot === 'weapon' && ['axe', 'pick', 'rod'].includes(wcat(EQUIP[id]))], ['Захист', id => ['shield', 'armor', 'cloak'].includes(EQUIP[id].slot)]];
  const scrapGot = id => ({ ...scrapOf(id, lv(id)), ...(G.runeOf(id) ? { ['rune_' + G.runeOf(id)]: 1 } : {}) });
  const tile = id => { const e = EQUIP[id], m = main(id), on = st.equip[e.slot] === id; return `<div class="gt${on ? ' on' : ''}" data-eq="${id}"><span class="gti">${e.i}</span><div><b>${e.n}${lv(id) ? ` +${lv(id)}` : ''}${G.runeOf(id) ? ' ' + RUNES[G.runeOf(id)].i : ''}</b><small>${extra(id)}</small></div>${m ? `<div class="gtv"><b>${m.v}${m.p || ''}</b><small>${m.u}</small></div>` : ''}${G.scrapNo(id) ? '' : scrapBtn('data-scrap', id, scrapGot(id))}</div>`; };
  const gearH = GEAR.map(([n, f]) => { const l = owned.filter(f).sort((x, y) => (main(y)?.v || 0) - (main(x)?.v || 0)); return l.length ? `<h4>${n}</h4>${l.map(tile).join('')}` : ''; }).join('');
  let html = `<div class="col gearc"><h3>Спорядження <small>клацни, щоб узяти</small></h3>${gearH || '<div class="emptyt">Зброї ще немає. Зроби дубину праворуч.</div>'}</div>
    <div class="col bag"><h3>Сумка <small>їжу й зілля можна клацнути</small></h3>${bag || '<div class="emptyt">Порожньо. Збирай гілки й камінці (E).</div>'}</div>`;
  tipHtml = (kind, id) => {
    if (kind === 'item') return itemInfo(id); const e = EQUIP[id], m = main(id), on = st.equip[e.slot] === id, row = (n, v) => `<div class="tr"><span>${n}</span><b>${v}</b></div>`;
    let h = `<div class="iihead"><span style="font-size:26px">${e.i}</span><b>${e.n}${lv(id) ? ` +${lv(id)}` : ''}</b></div>`;
    if (e.dmg != null && !e.fishing) { const q = G.strike(id); h += row(e.ranged ? 'Постріл із повним натягом' : 'Звичайний удар', q.hit) + (q.heavy ? row('Важкий удар (R)', q.heavy) : '') + row('Шкода за секунду', q.dps) + (q.reach ? row('Дальність', q.reach + ' м') : '') + row('Вид шкоди', DTYPE[dtypeOf(e)].i + ' ' + DTYPE[dtypeOf(e)].n) + (e.ranged ? '' : `<div class="dim">${wtype(e).d}</div>`); } else if (m) h += row(e.block ? 'Блокує шкоди' : 'Менше шкоди', m.v + '%');
    const fx = RUNES[e.fx || G.runeOf(id)]?.d; if (fx) h += row('Ефект', fx); if (extra(id) && (e.mine || e.chop > 1 || e.cold || e.light)) h += `<div>${extra(id)}</div>`;
    if (st.owned.has(id)) { // how this thing grows
      const li = G.lineInfo(id), L = lv(id), u = G.upgInfo(id), nx = li?.next; if (u) h += row('Рівень', `+${L} з +3`);
      if (nx) h += row('Далі', L < 3 && !e.mine ? `+${L + 1}${L < 2 ? '…+3' : ''}, потім ${nx.n}` : nx.n); else if (li) h += row('Далі', L < 3 ? `+${L + 1}` : 'найкраще, що є');
      if (!G.scrapNo(id)) h += row('♻️ Розібрати', gotStr(scrapGot(id)));
    } else if (G.stepNeeds(id)) h += `<div class="dim">Перековується з: ${EQUIP[G.stepNeeds(id)].n} +3</div>`;
    return h + (st.owned.has(id) ? `<div class="dim">${on ? 'Зараз використовується' : 'Клацни, щоб узяти'}</div>` : '');
  };
  // ---- column 3: crafting (gear lines show only the next step) ----
  const near = { null: true, bench: G.hasStation('bench'), forge: G.hasStation('forge'), fire: G.hasStation('fire') };
  const lineVisible = id => { const L = lineOf(id); if (!L) return true; const top = L.line.ids.reduce((b, x, i) => st.owned.has(x) ? i : b, -1); return L.tier === top + 1; };
  const recs = RECIPES.filter(r => r.item || (!st.owned.has(r.id) && lineVisible(r.id) && !G.stepNeeds(r.id))).map(r => ({ r, reqOk: near[r.station], payOk: G.canPay(r.cost), up: !r.item && lineOf(r.id)?.tier > 0 }));
  // improvements of what you own are in the same list
  for (const id of owned) { const u = G.upgInfo(id); if (u && !u.max) recs.push({ up: id, L: u.L + 1, r: { id, cost: u.cost, station: u.station }, reqOk: near[u.station], payOk: G.canPay(u.cost) }); }
  const known = x => Object.keys(x.r.cost).every(k => ['wood', 'stone', 'leather', 'berries', 'mushroom', 'meat'].includes(k) || st.flags.seen?.[k] || st.flags.seen?.[k + '_ore'] || G.stock(k) > 0); // things you have never seen stay out of the list
  const cat = x => x.up ? 'up' : recCat(x.r), can = x => x.reqOk && x.payOk, list = recs.filter(x => can(x) || typeof x.up === 'string' || known(x));
  const chipOf = (k, have, need) => `<span class="chip ${have >= need ? 'got' : 'nope'}" title="${ITEMS[k].n}">${icon(k, 18)}${have >= need ? need : `${have}/${need}`}</span>`;
  const row = x => {
    const { r, up, L } = x, better = typeof up === 'string', def = r.item ? ITEMS[r.id] : EQUIP[r.id], m = r.item ? null : main(r.id, better ? L : 0), f = FOODS[r.id];
    // compared with what is in use now (an improvement: with the same thing before it)
    const L0 = up === true && lineOf(r.id), from = L0 && L0.line.ids[L0.tier - 1]; // re-forging: compared with the piece it is made from
    const cur = !m ? null : better ? main(r.id) : from ? main(from) : st.equip[def.slot] && st.equip[def.slot] !== 'fists' && !(def.mine || def.chop > 1) ? main(st.equip[def.slot]) : null, dv = m && cur ? m.v - cur.v : 0;
    const stat = m ? `<span class="rs">${m.i} <b>${better || from ? `${cur.v} → ${m.v}` : m.v}${m.p || ''}</b> ${m.u}${!better && !from && dv ? ` <i class="${dv > 0 ? 'got' : 'nope'}">${dv > 0 ? '+' : ''}${dv}</i>` : ''}</span>` : f ? `<span class="rs">❤️ <b>+${f.hp}</b> ⚡ <b>+${f.st}</b> · ${Math.round(f.dur / 60)} хв</span>` : `<span class="rs dim">${r.item ? (ITEM_INFO[r.id] || ['', ''])[1] : extra(r.id)}</span>`;
    return `<div class="rec${can(x) ? ' can' : ''}" ${r.item ? `data-item="${r.id}"` : `data-tip="${r.id}"`}><span class="ri">${r.item ? icon(r.id, 30) : def.i}</span><div class="rb"><b>${from ? `${EQUIP[from].n}${lv(from) ? ' +' + lv(from) : ''} → ` : ''}${def.n}${r.qty ? ` ×${r.qty}` : ''}${better ? ` +${L}` : ''}</b>${stat}</div><div class="chips">${Object.entries(r.cost).map(([k, n]) => chipOf(k, G.stock(k), n)).join('')}</div><button class="track${G.tracked(r.id, better) ? ' on' : ''}" data-track="${r.id}" data-tup="${better ? 1 : 0}" title="${G.tracked(r.id, better) ? 'Прибрати з екрана' : 'Тримати на екрані, що треба зібрати'}">📌</button>${x.reqOk ? `<button data-${better ? 'up' : 'craft'}="${r.id}" ${can(x) ? '' : 'disabled'}>${better ? 'Покращити' : up ? 'Перекувати' : 'Створити'}</button>` : `<span class="rneed">Потрібно:<br>${STATION_NAMES[r.station]}</span>`}</div>`;
  };
  const cats = REC_CATS.filter(([k]) => k === 'all' || list.some(x => cat(x) === k)); if (!cats.some(([k]) => k === recTab)) recTab = 'all';
  html += `<div class="col wide"><div class="rhead"><h3>Ремесло</h3><button class="close2" data-close>✕</button></div><div class="rcats">${cats.map(([k, n]) => { const c = list.filter(x => can(x) && (k === 'all' || cat(x) === k)).length; return `<button class="${k === recTab ? 'on' : ''}" data-rcat="${k}">${n}${c ? ` <i>${c}</i>` : ''}</button>`; }).join('')}</div><div class="recipes">`;
  for (const [k, n] of cats) { if (k === 'all' || recTab !== 'all' && recTab !== k) continue; const l = list.filter(x => cat(x) === k).sort((a, b) => can(b) - can(a) || b.reqOk - a.reqOk); html += `${recTab === 'all' ? `<h4>${n}</h4>` : ''}${l.map(row).join('')}`; }
  html += '</div></div>';
  putInv(p, html, recTab);
}
function putInv(p, html, tab) {
  const tipBox = $('#invtip'); tipBox.style.display = 'none'; tipBox._t = null;
  // every column scrolls on its own and keeps its place when the window is redrawn
  const inner = p.querySelector('.inner'), pos = [...inner.querySelectorAll('.col, .recipes')].map(c => c.scrollTop), same = inner._tab === tab; inner._tab = tab;
  inner.innerHTML = html;
  inner.querySelectorAll('.col, .recipes').forEach((c, i) => { c.scrollTop = c.classList.contains('recipes') && !same ? 0 : pos[i] || 0; });
}
export function bindInv() {
  $('#inv').addEventListener('click', e => {
    if (e.target.closest('[data-close]')) return G.closePanels();
    const tr = e.target.closest('[data-track]'); if (tr) { G.track(tr.dataset.track, tr.dataset.tup === '1'); renderInv(true); return; }
    const rc = e.target.closest('[data-rcat]'); if (rc) { recTab = rc.dataset.rcat; return renderInv(true); }
    const sc = e.target.closest('[data-scrap]'); if (sc) { if (scrapSure(sc.dataset.scrap)) G.scrap(sc.dataset.scrap); renderInv(true); return; }
    const c = e.target.closest('[data-craft]'); if (c) { G.craft(c.dataset.craft); renderInv(true); return; }
    const up = e.target.closest('[data-up]'); if (up) { G.upgrade(up.dataset.up); renderInv(true); return; }
    const q = e.target.closest('[data-eq]'); if (q) { G.equip(q.dataset.eq); renderInv(true); }
    const fd = e.target.closest('.cell[data-item]'); if (fd && (FOODS[fd.dataset.item] || ['meat', 'fish'].includes(fd.dataset.item) || ITEMS[fd.dataset.item].use)) { G.eatItem(fd.dataset.item); renderInv(true); }
  });
  $('#inv').addEventListener('mousemove', e => { // details next to the pointer
    const t = e.target.closest('[data-item], [data-tip], .gt[data-eq]'), box = $('#invtip'); if (!box) return;
    if (!t || e.target.closest('button')) { box.style.display = 'none'; box._t = null; return; }
    if (box._t !== t) { box._t = t; box.innerHTML = t.dataset.item ? tipHtml('item', t.dataset.item) : tipHtml('gear', t.dataset.tip || t.dataset.eq); box.style.display = 'block'; }
    const w = box.offsetWidth, h = box.offsetHeight; box.style.left = Math.min(innerWidth - w - 10, e.clientX + 16) + 'px'; box.style.top = Math.max(10, Math.min(innerHeight - h - 10, e.clientY + 14)) + 'px';
  });
}

// ---------- FPS ----------
export function fps(v, q) { const f = $('#fps'); const t = `${v} FPS · ${q}`; if (f._t !== t) { f._t = t; f.textContent = t; f.style.color = v >= 55 ? '#8fe39a' : v >= 40 ? '#ffd27a' : '#ff7a5e'; } }

// ---------- chest panel ----------
let CH = null;
export function chest(ctx) { CH = ctx; renderChest(); }
// a friend changed a chest: redraw it if it is open right now (but not while its name is being typed)
export function chestChanged(items) { if (CH?.items === items && $('#chest').style.display === 'flex' && document.activeElement?.id !== 'chLabel') renderChest(); }
export function renderChest() {
  if (!CH) return; if (CH.status) return renderSmelter();
  const name = k => { const q = !ITEMS[k] && gearOf(k); return ITEMS[k] || (q ? { n: q.def.n + (q.L ? ` +${q.L}` : '') + (q.fx ? ' ' + RUNES[q.fx].i : ''), i: q.def.i } : { n: k, i: '?' }); };
  const cell = (k, n, side) => `<div class="cell click" data-${side}="${k}" title="${name(k).n}">${ITEMS[k] ? icon(k, 30) : `<span>${name(k).i}</span>`}<b>${n}</b><em>${name(k).n}</em>${side === 'take' && CH.canScrap?.(k) ? scrapBtn('data-chscrap', k, { ...scrapOf(gearOf(k).id, gearOf(k).L), ...(gearOf(k).fx ? { ['rune_' + gearOf(k).fx]: 1 } : {}) }) : ''}</div>`;
  const ci = Object.entries(CH.items).filter(([, n]) => n > 0), ii = Object.entries(CH.inv).filter(([, n]) => n > 0);
  const slots = CH.capacity?.slots || 20, used = ci.length, pct = used / slots * 100;
  $('#chest .inner').innerHTML = `<button class="close">✕</button>
    <div class="col"><h3>📦 ${CH.title}<small class="chcapnum">${used}/${slots} типів</small></h3><div class="chcap"><i style="width:${pct}%"></i></div><div class="hint chhint">${used >= slots ? 'Скриня заповнена' : `Вільно комірок: ${slots - used}`} · кількість одного типу без обмежень</div><div class="grid">${ci.map(([k, n]) => cell(k, n, 'take')).join('') || '<div class="emptyt">Порожньо</div>'}</div>
      <button class="primary" data-all="take" ${ci.length ? '' : 'disabled'}>Забрати все</button></div>
    <div class="col"><h3>🎒 Інвентар</h3><div class="grid">${ii.map(([k, n]) => cell(k, n, 'put')).join('') || '<div class="emptyt">Порожньо</div>'}</div>
      ${CH.gear ? `<h3>⚔️ Спорядження <small>поклади, щоб передати другові</small></h3><div class="grid">${CH.gear().map(g => `<div class="cell click" data-gear="${g.id}" title="${EQUIP[g.id].n}${g.on ? ' · зараз одягнено' : ''}"><span>${EQUIP[g.id].i}</span><b>${g.on ? '✔' : ''}${g.L ? '+' + g.L : ''}${g.fx ? RUNES[g.fx].i : ''}</b><em>${EQUIP[g.id].n}</em></div>`).join('') || '<div class="emptyt">Немає</div>'}</div>` : ''}
      <button data-all="put" ${ii.length ? '' : 'disabled'}>Покласти все</button> ${CH.stack ? '<button data-all="stack">Скласти схоже</button>' : ''}</div>
    ${CH.piece ? `<div class="chname">Назва скрині: <input type="text" id="chLabel" maxlength="20" value="${(CH.piece.label || '').replace(/"/g, '')}" placeholder="напр. Руда"> <button data-all="sort">Сортувати</button></div>` : ''}
    <div class="hint" style="flex-basis:100%">Клік — перекласти все, Shift + клік — половину, Alt (⌥) + клік — одну штуку. E або Esc — закрити.</div>`;
}
// the smelter uses the same window: what is inside on the left, what fits in on the right
function renderSmelter() {
  const cell = (k, n, side) => `<div class="cell click" data-${side}="${k}" title="${ITEMS[k].n}">${icon(k, 30)}<b>${n}</b><em>${ITEMS[k].n}</em></div>`, grid = (l, side, none) => `<div class="grid">${l.map(([k, n]) => cell(k, n, side)).join('') || `<div class="emptyt">${none}</div>`}</div>`;
  const inside = Object.entries(CH.items).filter(([k, n]) => n > 0 && ITEMS[k]), bars = inside.filter(([k]) => CH.bar(k)), load = inside.filter(([k]) => !CH.bar(k)), mine = Object.entries(CH.inv).filter(([k, n]) => n > 0 && CH.accept(k)), [k, text] = CH.status();
  $('#chest .inner').innerHTML = `<button class="close">✕</button>
    <div class="col"><h3>${CH.icon} ${CH.title}</h3><div class="chcap"><i id="chBar" style="width:${k * 100}%"></i></div><div class="hint chhint" id="chStatus">${text}</div>
      <h3>Готові злитки</h3>${grid(bars, 'take', 'Ще немає')}<button class="primary" data-all="bars" ${bars.length ? '' : 'disabled'}>Забрати злитки</button><h3>Усередині</h3>${grid(load, 'take', 'Порожньо')}</div>
    <div class="col"><h3>🎒 Руда й дрова в сумці</h3>${grid(mine, 'put', 'Руду добувають кайлом у Бору, Топях і Вершинах')}<button data-all="put" ${mine.length ? '' : 'disabled'}>Покласти все</button></div>
    <div class="hint" style="flex-basis:100%">Клацни, щоб перекласти. 1 руда й 2 деревини дають 1 злиток. E або Esc — закрити.</div>`;
}
export function chestStatus(items, [k, text]) { if (CH?.items !== items || !CH.status || $('#chest').style.display !== 'flex') return; const b = $('#chBar'), s = $('#chStatus'); if (b) b.style.width = k * 100 + '%'; if (s && s.textContent !== text) s.textContent = text; }
export function bindChest(close) {
  $('#chest').addEventListener('input', e => { if (e.target.id === 'chLabel' && CH?.piece) CH.piece.label = e.target.value.slice(0, 20); });
  $('#chest').addEventListener('keydown', e => e.stopPropagation());
  $('#chest').addEventListener('click', e => {
    if (!CH) return;
    if (e.target.closest('.close')) return close();
    const sc = e.target.closest('[data-chscrap]'); if (sc) { if (scrapSure(sc.dataset.chscrap)) CH.scrap(sc.dataset.chscrap); renderChest(); return; }
    const t = e.target.closest('[data-take]'), p = e.target.closest('[data-put]'), a = e.target.closest('[data-all]');
    const part = e.shiftKey ? 'half' : e.altKey ? 'one' : null;
    if (t) CH.take(t.dataset.take, part);
    if (p) CH.put(p.dataset.put, part);
    const gr = e.target.closest('[data-gear]'); if (gr) CH.putGear(gr.dataset.gear);
    if (a?.dataset.all === 'take') for (const k of Object.keys(CH.items)) CH.take(k);
    if (a?.dataset.all === 'put') for (const k of Object.keys(CH.inv)) if (CH.inv[k] > 0 && (!CH.accept || CH.accept(k))) CH.put(k);
    if (a?.dataset.all === 'bars') for (const k of Object.keys(CH.items)) if (CH.bar(k)) CH.take(k);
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
      ${st.daily ? `<h3 style="margin-top:16px">Виклики дня</h3>${st.daily.tasks.map(t => `<div class="skill"><span class="si">${t.done ? '✅' : '⚔️'}</span><div class="sb"><div class="sr"><b>${G.dailyText(t)}</b><em>${Math.floor(t.have)}/${t.need}</em></div><div class="bar thin"><i style="width:${t.have / t.need * 100}%"></i></div><small>Нагорода: ${t.coin} 🪙 + ${t.xp} досвіду</small></div></div>`).join('')}` : ''}
      ${st.story > 0 ? `<details class="sagad"><summary>📖 Сага: прочитано ${Math.min(st.story, STORY.length)}/${STORY.length}</summary>${STORY.slice(0, st.story).map(c => `<h4>${c.emblem} ${c.title}</h4>${c.lines.map(([w, x]) => `<p><b>${w}:</b> ${x}</p>`).join('')}`).join('')}</details>` : ''}
      <h3 style="margin-top:16px">Дім</h3><div class="hint">🏠 Затишок тут: <b>${G.comfortAt()}</b>. Кожні 3 різні меблі поруч дають +7 ❤ і ⚡ після відпочинку біля вогню чи печі під дахом, до +35.</div>
      <div class="hint">${G.season()[1]} ${G.season()[0]}: ${G.season()[2]}.</div>
      <h3 style="margin-top:16px">Боси ${st.bosses.size}/${BOSSES.length + LORDS.length}</h3>${[BOSSES, LORDS].map(l => `<div class="btiles">${l.map(b => { const got = st.bosses.has(b.id), h = st.flags.bheat?.[b.id] || 0; return `<div class="btile${got ? ' got' : ''}"><small>${got || st.discovered.has(b.id) ? b.n : '???'}</small>${got ? `<i>${h ? '★'.repeat(h) : '✔'}</i>` : ''}</div>`; }).join('')}</div>`).join('')}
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

// ---------- marks: pick an icon below the map, click the map. A click on a mark opens it ----------
let pinTool = 'go', pinId = null;
const TOOLS = () => [['go', '📍', 'Вести сюди'], ...Object.entries(PINS).map(([k, n]) => [k, k, n]), ...(G.net.role ? [['ping', '📣', 'Показати друзям']] : [])];
function renderPinBar() { const l = TOOLS(); if (!l.some(t => t[0] === pinTool)) pinTool = 'go'; $('#pinbar').innerHTML = l.map(([k, i, n]) => `<button data-tool="${k}" class="${k === pinTool ? 'on' : ''}"><span>${i}</span><small>${n}</small></button>`).join(''); }
function closePin() { pinId = null; $('#pinedit').style.display = 'none'; }
function openPin(q, e) {
  pinId = q.id; const b = $('#pinedit'); b.style.display = 'flex';
  b.innerHTML = `<div class="pr"><span class="pi">${q.k}</span><input type="text" maxlength="24" value="${q.n}" placeholder="Назва мітки"></div><div class="pr"><button data-pin="go">📍 Вести</button><button data-pin="done">${q.d ? '↩ Повернути' : '✖ Викреслити'}</button><button data-pin="del">🗑 Прибрати</button></div>`;
  b.style.left = Math.max(10, Math.min(innerWidth - b.offsetWidth - 10, e.clientX + 14)) + 'px'; b.style.top = Math.max(10, Math.min(innerHeight - b.offsetHeight - 10, e.clientY + 14)) + 'px';
}
const redrawSoon = () => setTimeout(() => BM.open && drawBig(), 160); // the marks are collected with the next HUD frame
function mapClick(e, x, z, r) {
  if (lastHud?.dungeon) return;
  const near = 18 / r.width * BM.span, hit = G.pins().map(q => [q, Math.hypot(q.x - x, q.z - z)]).filter(a => a[1] < near).sort((a, b) => a[1] - b[1])[0]?.[0];
  if (e.button === 2) { if (hit) { G.delPin(hit.id); closePin(); } }
  else if (hit) openPin(hit, e);
  else if (pinId) closePin();
  else if (pinTool === 'go') G.setWaypoint(x, z);
  else if (pinTool === 'ping') G.pingMap(x, z);
  else { const q = G.setPin({ k: pinTool, x, z, n: PINS[pinTool] }); if (q) { openPin(q, e); $('#pinedit input').select(); } }
  redrawSoon();
}
export function bindMap() {
  $('#pinbar').addEventListener('click', e => { const b = e.target.closest('[data-tool]'); if (b) { pinTool = b.dataset.tool; closePin(); renderPinBar(); } });
  const pe = $('#pinedit'), cur = () => G.pins().find(q => q.id === pinId), save = () => { const q = cur(), v = pe.querySelector('input')?.value; if (q && v != null && v !== q.n) G.setPin({ ...q, n: v }); };
  pe.addEventListener('keydown', e => { e.stopPropagation(); if (e.code === 'Enter') { save(); closePin(); redrawSoon(); } if (e.code === 'Escape') closePin(); });
  pe.addEventListener('keyup', e => e.stopPropagation());
  pe.addEventListener('change', () => { save(); redrawSoon(); });
  pe.addEventListener('click', e => { const a = e.target.closest('[data-pin]')?.dataset.pin, q = cur(); if (!a || !q) return; if (a === 'go') G.setWaypoint(q.x, q.z); if (a === 'done') G.setPin({ ...q, d: q.d ? 0 : 1 }); if (a === 'del') G.delPin(q.id); closePin(); redrawSoon(); });
  const c = $('#bigmap canvas');
  const toWorld = e => { const r = c.getBoundingClientRect(); return [BM.cx + ((e.clientX - r.left) / r.width - .5) * BM.span, BM.cz + ((e.clientY - r.top) / r.height - .5) * BM.span]; };
  let drag = null;
  c.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, cx: BM.cx, cz: BM.cz, moved: 0 }; c.setPointerCapture(e.pointerId); });
  c.addEventListener('pointermove', e => { if (!drag) return; const r = c.getBoundingClientRect(), dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved = Math.max(drag.moved, Math.hypot(dx, dy)); if (drag.moved > 4) { BM.cx = drag.cx - dx / r.width * BM.span; BM.cz = drag.cz - dy / r.height * BM.span; drawBig(); } });
  c.addEventListener('pointerup', e => { if (drag && drag.moved <= 4) { const [x, z] = toWorld(e); mapClick(e, x, z, c.getBoundingClientRect()); } drag = null; });
  c.addEventListener('wheel', e => { e.preventDefault(); const [x, z] = toWorld(e); zoomBig(Math.exp(e.deltaY * (e.ctrlKey ? .012 : .0025)), x, z); }, { passive: false });
  $('#bigmap').addEventListener('click', e => { const b = e.target.closest('[data-mz]'); if (!b) return; const a = b.dataset.mz;
    if (a === 'leg') { $('#bigmap .mleg').classList.toggle('hide'); return; }
    if (a === 'in') zoomBig(.6); if (a === 'out') zoomBig(1 / .6); if (a === 'me') { BM.cx = lastHud.pos.x; BM.cz = lastHud.pos.z; if (BM.span >= fullSpan()) BM.span = 500; drawBig(); } if (a === 'all') { BM.span = fullSpan(); BM.cx = 0; BM.cz = 0; drawBig(); } });
}

// ---------- trader ----------
let TR = null;
export function trade(ctx) { TR = ctx; renderTrade(); }
let shopTab = 'rare';
export function renderTrade() {
  if (!TR) return;
  const coins = TR.coins(), tabs = TR.tabs(), t = tabs.find(x => x.k === shopTab) || tabs[0], inner = $('#trade .inner'), top = inner.scrollTop;
  const card = c => { const ok = !c.lock && coins >= c.price; return `<div class="bp${ok ? ' can' : ''}${c.lock ? ' locked' : ''}" ${ok ? `data-buy="${c.id}"` : ''}><div class="bpi">${c.item ? icon(c.item, 40) : c.i}</div><b>${c.n}</b>${c.left ? `<small class="cleft">Лишилось ${c.left}</small>` : ''}${c.stat ? `<div class="cstat">${c.stat}</div>` : ''}${c.pips ? pips(...c.pips) : ''}<div class="bpd">${c.item ? (ITEM_INFO[c.item] || ['', ''])[1] : c.d}</div><div class="bpc2">${c.lock || `<span class="chip ${ok ? 'got' : 'nope'}">${icon('coin', 16)} ${c.price}</span>`}</div></div>`; };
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
    <h3>Перейти до:</h3>${PO.list.length ? PO.list.map((x, i) => `<div class="rec can"><span class="ri">🌀</span><div class="rb"><b>${x.name}</b><small> ${x.dist} м</small></div><button class="primary" data-go="${i}">Перейти</button></div>`).join('') : '<div class="hint">Інших порталів ще немає. Збудуй другий портальний камінь (B → Побут) далеко від бази — і зможеш миттєво переходити між ними.</div>'}`;
}
export function bindPortals(close) {
  $('#portals').addEventListener('click', e => { if (e.target.closest('.close')) return close(); const g = e.target.closest('[data-go]'); if (g && PO) PO.go(PO.list[+g.dataset.go].q); });
  $('#portals').addEventListener('input', e => { if (e.target.id === 'poLabel' && PO) { PO.rename(e.target.value); } });
  $('#portals').addEventListener('keydown', e => e.stopPropagation());
}
