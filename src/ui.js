// DOM HUD: bars, food, compass, minimap, big map, inventory/crafting, build bar, toasts, labels, menus.
import * as THREE from 'three';
import { STORY } from './story.js';
import { BLESS } from './shop.js';
import { HOMES, gritOf, SETS, setOf, temperedOf, guardAt, LORE, TROPHY_OF, planTier, PINS, RUNE_DUST, gearStat, scrapOf, RUNES, DTYPE, dtypeOf, wtype, gearOf, wcat, wscore, ITEM_INFO, ITEMS, FOODS, EQUIP, RECIPES, STATION_NAMES, BOSSES, LORDS, ISLE_BOSSES, STONES, SECRETS, LINES, lineOf, POWERS, BIOMES, SKILLS, TALENTS, TALENT_MAX } from './config.js';
import { SIZE, HALF } from './world.js';
import { icon, glyph, pretty, esc, signOf, drawSign } from './icons.js';
import { hero, turntable } from './studio.js';
import { inked, paper, seenShare } from './mapink.js';

const $ = s => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
let G = null, W = null, dirty = true;
export function init(game, world) { G = game; W = world; fit(); addEventListener('resize', fit); }
// the interface is drawn for 1600×900 and grows or shrinks with the window
function fit() { document.documentElement.style.setProperty('--ui', Math.max(.6, Math.min(1.7, innerWidth / 1600, innerHeight / 900)).toFixed(3)); }
export const uiK = () => +getComputedStyle(document.documentElement).getPropertyValue('--ui') || 1;
export function markDirty() { dirty = true; }

// ---------- toasts / banners / guide ----------
export function toast(msg, cls = '') {
  const box = $('#toasts'); const t = el('div', 'toast ' + cls, pretty(msg)); box.prepend(t);
  while (box.children.length > 3) box.lastChild.remove();
  setTimeout(() => t.classList.add('out'), 3200); setTimeout(() => t.remove(), 3800);
}
let bannerT;
export function banner(title, sub, color = '#ffd27a') {
  const b = $('#banner'); b.innerHTML = `<div class="bt" style="color:${color}">${pretty(title)}</div><div class="bs">${pretty(sub || '')}</div>`;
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
  const g = $('#guide'); g.querySelector('.gtext').innerHTML = pretty(esc(text)); g.classList.add('show');
  clearTimeout(guideT); guideT = setTimeout(() => g.classList.remove('show'), 4500 + text.length * 25);
}
// ---------- saga: a few spoken lines at the bottom while the game goes on; N = next ----------
let SG = null;
export const sagaBusy = () => !!SG;
export function saga(scene, onDone) { SG = { scene, onDone, i: 0, t: 0 }; paintSaga(); }
function paintSaga() {
  const { scene: s, i } = SG, [who, text] = s.lines[i], box = $('#saga');
  SG.t = 2.5 + text.length * .062; box.style.setProperty('--tone', s.tone);
  box.innerHTML = `<div class="sge">${pretty(s.emblem)}</div><div class="sgb"><div class="sgt">${s.chapter ? `Розділ ${s.chapter} · ` : ''}${s.title}</div><b>${who}</b><p>${text}</p></div><div class="sgn"><kbd>N</kbd> ${i < s.lines.length - 1 ? 'далі' : 'закрити'}</div>`;
  box.classList.add('show');
}
export function sagaNext() {
  if (!SG) return; if (++SG.i < SG.scene.lines.length) return paintSaga();
  const done = SG.onDone; SG = null; $('#saga').classList.remove('show'); done?.();
}
export function sagaTick(dt) { if (SG && (SG.t -= dt) <= 0) sagaNext(); }
export function prompt(text, alt) { const p = $('#prompt'), all = text + '|' + (alt || ''); if (p._t === all) return; p._t = all; const k = /^(\S{1,3}) — (.)(.*)$/su.exec(text || ''); p.innerHTML = k ? `<kbd>${esc(k[1])}</kbd>${pretty(esc(k[2].toUpperCase() + k[3]))}` : pretty(esc(text || '')); if (k && alt) p.innerHTML += `<div class="alt"><kbd>Shift</kbd><kbd>E</kbd>${pretty(esc(alt[0].toUpperCase() + alt.slice(1)))}</div>`; p.style.opacity = text ? 1 : 0; }
export function fade(on) { $('#fade').classList.toggle('on', on); }
export function bossBar(name, frac) {
  const b = $('#bossbar');
  if (!name) { b.style.display = 'none'; return; }
  b.style.display = 'block'; if (b._n !== name) { b._n = name; b.querySelector('.bbn').innerHTML = pretty(esc(name)); }
  b.querySelector('.bbf').style.width = (Math.max(0, frac) * 100).toFixed(1) + '%';
}
export function goals(list) {
  const g = $('#goals'), html = list.map(x => `<div class="gi">${pretty(x)}</div>`).join('');
  if (g._h !== html) { g._h = html; g.innerHTML = html; }
}
export function dead(msg) {
  const d = $('#dead'); d.querySelector('.dm').innerHTML = pretty(esc(msg || '')); d.style.display = 'flex';
  document.exitPointerLock?.();
}
export function victory(day) { banner('👑 ПЕРЕМОГА', `Ти здолав усіх п'ятьох босів за ${day} днів. Світ можна досліджувати далі.`, '#ffd27a'); }

export function hitFrom(rel) { const e = $('#hitdir'); e.style.transform = `translate(-50%, -50%) rotate(${rel}rad)`; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }

// ---------- floating numbers & enemy labels ----------
const floats = [], v = new THREE.Vector3();
export function floatText(pos, text, color, big) {
  const e = el('div', 'float' + (big ? ' big' : ''), pretty(text)); e.style.color = color; $('#labels').appendChild(e);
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
    if (e._n !== nm || e._h !== (it.hard || 0)) { e._n = nm; e._h = it.hard || 0; e.firstChild.innerHTML = pretty(esc(nm)); e.firstChild.className = 'en' + (it.hard ? ' hard' + Math.min(2, it.hard) : it.stars ? ' star' : ''); } // hard: the weapon in the hand is too weak for it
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
const lacks = (p, stock) => Object.entries(p.cost).some(([k, n]) => stock(k) < n);
// the whole group of the piece in hand at once: numbers and the wheel walk through it, ↑ ↓ change the group
export function buildbar(d, aimInfo = '') {
  const b = $('#buildbar');
  $('#hud').classList.toggle('build', !!d);
  if (!d) { b.style.display = 'none'; b._h = null; return; }
  b.style.display = 'block';
  const { list, cur, ok } = d, card = (p, key) => `<div class="bcard${p.id === cur.id ? ' sel' : ''}${lacks(p, d.stock) ? ' no' : ''}">${key ? `<b>${key}</b>` : ''}<img src="${d.thumb(p.id)}"></div>`, k = (key, text) => `<span><b>${key}</b>${text}</span>`;
  const html = `<div class="bcards${list.length > 10 ? ' many' : ''}">${list.map((p, i) => card(p, p.id === 'level' ? '0' : i < 9 ? i + 1 : '')).join('')}</div>
    <div class="binfo"><span class="bgrp">${glyph(GROUP_SIGN[d.group] || 'hammer')}${groupN(d.group)}</span><span class="bname">${cur.n}</span>${costChips(cur.cost, d.stock)}${ok?.ok ? '' : `<span class="bbad">${ok?.why || ''}</span>`}${aimInfo ? `<span class="dim">${aimInfo}</span>` : ''}</div>
    <div class="bkeys">${k('Q', 'усі деталі')}${k('↑↓', 'група')}${k('V', 'попередня')}${cur.id === 'stonify' ? k('клік', 'одна') + k('Shift + клік', 'уся хата') : k('R', 'повернути') + k('C', 'така сама')}${k('Z', 'скасувати')}${k('X', 'прибрати')}${k('B', 'вийти')}</div>`;
  if (b._h !== html) { b._h = html; b.innerHTML = pretty(html); }
}

// ---------- the builder's board: groups on the left, all pieces of one group, the last used ones below, the chosen one on the right ----------
const GROUP_SIGN = { 'Дім': 'hammer', 'Готові хати': 'home', 'Великі': 'flag', 'Побут': 'flame', 'Меблі': 'bed', 'Затишок': 'lamp', 'Двір': 'leaf', 'Оборона': 'shield', 'Камінь': 'ruin' };
const groupN = c => c === 'Великі' ? 'Великі будівлі' : c;
export const BOARD = [1300, 760];
export function radial(d) {
  const b = $('#radial'); $('#buildbar').style.visibility = d ? 'hidden' : '';
  if (!d) { b.style.display = 'none'; b._h = null; return; }
  b.style.display = 'block'; const x = d.hot, shut = p => p.lock || p.plan;
  const tile = (p, attr, on, small) => `<div class="bt${on ? ' sel' : ''}${p.id === d.now ? ' now' : ''}${shut(p) || !p.ok ? ' no' : ''}${small ? ' small' : ''}" ${attr}><span class="sl${on ? ' on' : ''}"><img src="${p.img}">${shut(p) ? `<u>${glyph(p.plan ? 'scroll' : 'lock')}</u>` : ''}</span>${small ? '' : `<span class="nm">${p.n}</span>${shut(p) ? '' : `<span class="ct">${p.size && !Object.keys(p.cost).length || Object.keys(p.cost).length > 3 ? p.size || '' : Object.entries(p.cost).map(([k, n]) => `<i class="${d.stock(k) >= n ? '' : 'nope'}">${icon(k, 20)}${n}</i>`).join('')}</span>`}`}</div>`;
  const info = !x ? '<p>Наведи на деталь.</p>' : `<div class="pic"><img src="${x.img}"></div><h2>${x.n}</h2>${x.size ? `<div class="sub">${x.size}</div>` : ''}${x.d ? `<p>${x.d}${/[.!]$/.test(x.d) ? '' : '.'}</p>` : ''}${x.plan ? `<p class="dn">${glyph('scroll')} Спершу знайди креслення: вони лежать у скарбах руїн і курганів.</p>` : x.lock ? `<p class="dn">${glyph('lock')} Відкриє перемога: ${x.lock}.</p>` : ''}
    ${Object.entries(x.cost).map(([k, n]) => `<div class="stt${d.stock(k) >= n ? '' : ' no'}"><span>${icon(k, 30)}${ITEMS[k].n}</span><b>${d.stock(k)}<i> / ${n}</i></b></div>`).join('') || (x.lock || x.plan ? '' : '<p>Ціна залежить від місця: наведи на хату.</p>')}`;
  const h = `<div class="brd bb"><div class="bbg">${d.cats.map((c, i) => `<div class="bbt${i === d.ci ? ' on' : ''}" data-bg="${i}">${glyph(GROUP_SIGN[c] || 'hammer')}<span>${groupN(c)}</span><em>${i + 1}</em></div>`).join('')}</div>
    <div class="bbm"><div class="bbgrid">${d.items.map((p, i) => tile(p, `data-bi="${i}"`, i === d.ii)).join('')}</div>${d.recent.length ? `<div class="bbr"><h4>Недавні</h4>${d.recent.map((p, i) => tile(p, `data-br="${i}"`, i === d.ri, true)).join('')}</div>` : ''}</div>
    <div class="bbd">${info}</div><div class="bbh"><span>${d.pin ? '<kbd>клік</kbd>взяти' : '<kbd>Q</kbd>відпусти, щоб узяти'}</span><span><kbd>1</kbd> – <kbd>9</kbd>або колесо: група</span><span>${d.pin ? '<kbd>Q</kbd>закрити' : '<kbd>Q</kbd>коротко: дошка лишається відкритою'}</span></div>${d.home ? `<div class="bbhome">${glyph('home')}<b>${d.home[0]}</b><span>${d.home[1]}</span></div>` : ''}</div>`;
  if (b._h !== h) { b._h = h; b.innerHTML = h + '<div class="rcur"></div>'; }
  b.lastChild.style.transform = `translate(${d.cursor[0]}px,${d.cursor[1]}px)`;
}
// places on the board are counted from its middle, in the units it is drawn in, whatever the scale of the window
function boardRects() { const f = $('#radial .bb').getBoundingClientRect(), k = BOARD[0] / f.width, mx = f.left + f.width / 2, my = f.top + f.height / 2; return [...document.querySelectorAll('#radial [data-bg], #radial [data-bi], #radial [data-br]')].map(e => { const r = e.getBoundingClientRect(), t = 'bg' in e.dataset ? 'g' : 'bi' in e.dataset ? 'i' : 'r'; return { k: t, i: +e.dataset['b' + t], l: (r.left - mx) * k, r: (r.right - mx) * k, t: (r.top - my) * k, b: (r.bottom - my) * k }; }); }
export function boardAt(k, i) { const r = boardRects().find(q => q.k === k && q.i === i); return r ? [(r.l + r.r) / 2, (r.t + r.b) / 2] : [0, 0]; }
export function boardHit(x, y) { return boardRects().find(r => x >= r.l - 4 && x <= r.r + 4 && y >= r.t - 4 && y <= r.b + 4) || null; }

// ---------- HUD ----------
const icons = { warm: ['♨️', 'Зігрітий: холод не шкодить'], anti: ['💚', 'Захист від отрути'], poison: ['☠️', 'Отрута'], burn: ['🔥', 'Гориш: перекид або вода гасить полум’я'], slow: ['🕸️', 'Сповільнення'], wet: ['💧', 'Мокрий'], cold: ['🥶', 'Холод'], hungry: ['🍽️', 'Голод: витривалість відновлюється повільніше'], rested: ['😌', 'Відпочилий'], ...Object.fromEntries(Object.entries(BLESS).map(([k, b]) => [k, [b.i, b.n]])) };
let mmT = 0, fogCanvas = null, fogT = 0;
export function hud(d) {
  const hpw = Math.max(0, d.hp / d.mh) * 100, stw = Math.max(0, d.st / d.ms) * 100;
  $('#hpf').style.width = hpw + '%'; $('#stf').style.width = stw + '%';
  $('#stf').classList.toggle('ex', d.exhausted); $('#life').classList.toggle('low', d.hp > 0 && hpw < 30);
  const hpt = `${Math.ceil(Math.max(0, d.hp))} / ${Math.round(d.mh)}`; if ($('#hpt')._t !== hpt) { $('#hpt')._t = hpt; $('#hpt').textContent = hpt; }
  const stt = `${Math.ceil(Math.max(0, d.st))} / ${Math.round(d.ms)}`; if ($('#stt')._t !== stt) { $('#stt')._t = stt; $('#stt').textContent = stt; }
  // foods
  const fh = d.foods.map(f => { const k = f.left / FOODS[f.id].dur; return `<div class="food">${icon(f.id, 40)}<i style="height:${(100 - k * 100).toFixed(0)}%"></i></div>`; }).join('') + (d.foods.length < 3 ? '<div class="food empty" title="F — поїсти">F</div>' : '');
  const fb = $('#foods'); if (fb._h !== fh) { fb._h = fh; fb.innerHTML = fh; }
  // status
  const sl = [];
  if (d.status.poison > 0) sl.push(['poison', Math.ceil(d.status.poison)]);
  if (d.status.burn > 0) sl.push(['burn', Math.ceil(d.status.burn)]);
  if (d.status.slow > 0) sl.push(['slow', '']);
  if (d.status.wet > 0) sl.push(['wet', '']);
  if (d.status.cold) sl.push(['cold', '']);
  if (d.status.warm > 0) sl.push(['warm', Math.ceil(d.status.warm / 60) + 'х']);
  if (d.status.anti > 0) sl.push(['anti', Math.ceil(d.status.anti / 60) + 'х']);
  if (d.status.hungry) sl.push(['hungry', '']);
  if (d.rested > 0) sl.push(['rested', Math.ceil(d.rested / 60) + 'х']);
  for (const k in d.bless || {}) if (BLESS[k]) sl.push([k, Math.ceil(d.bless[k] / 60) + 'х']);
  let sh = sl.map(([k, t]) => `<span class="st" title="${icons[k][1]}">${pretty(icons[k][0])}<em>${t}</em></span>`).join('');
  if (d.status.power) sh += `<span class="st pw">${icon('t' + d.status.power.id.slice(1), 28)}<em>${Math.ceil(d.status.power.left)}</em></span>`;
  const sb = $('#status'); if (sb._h !== sh) { sb._h = sh; sb.innerHTML = sh; document.documentElement.style.setProperty('--life', $('#life').offsetHeight + sb.offsetHeight + 'px'); }
  // hotbar
  let hb = d.hotbar.map((w, i) => `<div class="slot${w === d.weapon ? ' sel' : ''}"><b>${i + 1}</b>${icon(w, 54)}${EQUIP[w].ranged ? `<em${d.arrowFx ? ` class="a-${d.arrowFx}"` : ''}>${d.arrows}</em>` : ''}</div>`).join('');
  if (d.potions || d.bombs || d.power || d.lamp || d.arrowK) hb += '<div class="gap"></div>';
  const bowKey = d.hotbar.indexOf(d.weapon) + 1; if (d.arrowK) hb += `<div class="slot">${d.arrowsN > 1 ? `<b>${bowKey}</b>` : ''}${icon(d.arrowK, 54)}<em${d.arrowFx ? ` class="a-${d.arrowFx}"` : ''}>${d.arrows}</em></div>`;
  if (d.potions) hb += `<div class="slot${d.healCd > 0 ? ' cd' : ''}"><b>C</b>${icon('potion_heal', 54)}<em>${d.healCd > 0 ? Math.ceil(d.healCd) + 'с' : d.potions}</em></div>`;
  if (d.bombs) hb += `<div class="slot"><b>X</b>${icon('bomb', 54)}<em>${d.bombs}</em></div>`;
  if (d.power) hb += `<div class="slot power${d.powerCd > 0 ? ' cd' : ''}"><b>G</b>${icon('t' + d.power.slice(1), 54)}${d.powerCd > 0 ? `<em>${Math.ceil(d.powerCd)}с</em>` : ''}</div>`;
  if (d.lamp) hb += `<div class="slot${d.lamp === 'on' ? ' sel' : ''}"><b>L</b>${icon('lamp', 54)}</div>`;
  hb = `<p${d.arrowK ? '' : ' class="nm"'}>${d.weapon && d.weapon !== 'fists' ? EQUIP[d.weapon].n + (d.arrowK ? ` · ${ITEMS[d.arrowK].n}${d.arrowsN > 1 ? ` (${bowKey} — змінити)` : ''}` : '') : ''}</p><div class="hrow">${hb}</div>`; const hbb = $('#hotbar'); if (hbb._h !== hb) { hbb._h = hb; hbb.innerHTML = hb; }
  const cr = $('#cross'), dk = d.draw > 0 ? 6 + (1 - d.draw) * 26 : 0; if (cr._d !== dk) { cr._d = dk; cr.style.cssText = dk ? `width:${dk}px;height:${dk}px;margin:${-dk / 2}px;background:none;border:2px solid ${d.draw >= 1 ? '#ffd27a' : '#fff'}` : ''; } // the ring closes as the bow is drawn
  // clock
  const hrs = (d.t * 24 + 0) % 24, hh = Math.floor(hrs), mm = Math.floor((hrs - hh) * 60 / 10) * 10;
  const left = d.untilNight > 0 && d.untilNight < 180 ? ` · ніч через ${d.untilNight >= 60 ? Math.ceil(d.untilNight / 60) + ' хв' : Math.ceil(d.untilNight) + ' с'}` : '';
  const ck = `${d.wx || (d.night ? '🌙' : '☀️')} День ${d.day}, ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}${left}`;
  if ($('#clock')._t !== ck) { $('#clock')._t = ck; $('#clock').innerHTML = pretty(ck); }
  compass(d);
  const ph = (d.party || []).map(c => `<div class="pm"><b>${pretty(esc(c.name))}</b><small>${pretty((c.hungry ? '🍽️ голодний · ' : '') + c.order)}</small><div class="bar thin"><i style="width:${Math.max(0, c.hp * 100).toFixed(0)}%;background:linear-gradient(90deg,#3a8a4a,#7fe08a)"></i></div></div>`).join('');
  const pb = $('#party'); if (pb._h !== ph) { pb._h = ph; pb.innerHTML = ph; pb.style.display = ph ? '' : 'none'; document.documentElement.style.setProperty('--party', ph ? pb.offsetHeight + 8 + 'px' : '0px'); }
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
    if (m) list.push({ x: 50 + rel / 1.4, cls: '', ch: m[0], rank: 9, card: 1 }); else html += `<s style="left:${(50 + rel / 1.4).toFixed(1)}%"></s>`;
  }
  // only what matters now: friends, danger, the goal, home. Marks that would cover each other give way to the more important one
  const far = (x, z) => Math.hypot(x - d.pos.x, z - d.pos.z);
  const poi = (x, z, cls, ch, rank, dist) => { const a = (Math.atan2(x - d.pos.x, -(z - d.pos.z)) * 180 / Math.PI + 360) % 360, rel = ((a - heading + 540) % 360) - 180; if (Math.abs(rel) < 68) list.push({ x: 50 + rel / 1.4, cls, ch, rank, dist: dist ? Math.round(far(x, z)) : 0 }); };
  for (const f of G.netDots?.() || []) poi(f.x, f.z, 'mk', '🧑', 0, 1);
  if (!d.dungeon) {
    for (const m of d.marks) if (m.icon === '💀') poi(m.x, m.z, 'mk', m.icon, 1); else if (m.target) poi(m.x, m.z, 'tgt', m.icon, 2, 1); else if (m.icon === '🏠') poi(m.x, m.z, 'mk', m.icon, 2.5, 1); else if (m.compass && far(m.x, m.z) < 90 && !['✦', '⛬', '❔'].includes(m.icon)) poi(m.x, m.z, 'mk', m.icon, 5);
  }
  const shown = []; for (const p of list.sort((a, b) => a.rank - b.rank)) if (!shown.some(q => Math.abs(q.x - p.x) < 7)) { shown.push(p); html += p.card ? `<span class="cm" style="left:${p.x}%">${p.ch}</span>` : `<span class="cp ${p.cls}" style="left:${p.x}%">${p.ch === 'altar' ? glyph('altar') : p.ch === '✦' || p.ch === '⛬' ? glyph('ruin') : pretty(p.ch)}${p.dist ? `<small>${p.dist} м</small>` : ''}</span>`; }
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
// fog of war: what has been seen is a soft-edged stencil for the painted map
function fogImage() {
  const N = 128;
  if (!fogCanvas) { fogCanvas = document.createElement('canvas'); fogCanvas.width = fogCanvas.height = N; }
  const ctx = fogCanvas.getContext('2d'), img = ctx.createImageData(N, N), ex = G.explored();
  for (let i = 0; i < N * N; i++) img.data[i * 4 + 3] = ex[i] ? 255 : 0;
  ctx.putImageData(img, 0, 0);
  return fogCanvas;
}
const INK = '#35190c', RED = '#8f2414', EDGE = 'rgba(228,211,174,.95)';
function sheetOn(ctx, size) { ctx.fillStyle = ctx.createPattern(paper(), 'repeat'); ctx.fillRect(0, 0, size, size); }
function inkText(ctx, t, x, y, col = INK) { ctx.lineJoin = 'round'; ctx.lineWidth = parseFloat(ctx.font.match(/([\d.]+)px/)[1]) * .24; ctx.strokeStyle = EDGE; ctx.strokeText(t, x, y); ctx.fillStyle = col; ctx.fillText(t, x, y); }
function drawMe(ctx, x, y, yaw, s) { ctx.save(); ctx.translate(x, y); ctx.rotate(-yaw); ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(0, -s * 1.25); ctx.lineTo(s * .85, s); ctx.lineTo(0, s * .5); ctx.lineTo(-s * .85, s); ctx.closePath(); ctx.strokeStyle = EDGE; ctx.lineWidth = s * .55; ctx.stroke(); ctx.fillStyle = '#17394b'; ctx.fill(); ctx.restore(); }
function drawDungeonMap(ctx, size, d) {
  const g = d.dungeon, s = size / (g.N * 1.05), o = (size - s * g.N) / 2, big = size > 400;
  sheetOn(ctx, size);
  const open = (i, j) => i >= 0 && j >= 0 && i < g.N && j < g.N && g.open[j * g.N + i];
  for (let j = 0; j < g.N; j++) for (let i = 0; i < g.N; i++) if (open(i, j)) {
    const x = o + i * s, y = o + j * s, w = Math.max(1.5, s * .13); ctx.fillStyle = 'rgba(110,72,36,.28)'; ctx.fillRect(x, y, s + .5, s + .5); ctx.fillStyle = INK;
    if (!open(i - 1, j)) ctx.fillRect(x, y, w, s + .5); if (!open(i + 1, j)) ctx.fillRect(x + s - w, y, w, s + .5); if (!open(i, j - 1)) ctx.fillRect(x, y, s + .5, w); if (!open(i, j + 1)) ctx.fillRect(x, y + s - w, s + .5, w);
  }
  const P = (x, z) => [o + (x - g.ox) / g.C * s, o + (z - g.oz) / g.C * s], k = Math.max(s * .8, big ? 40 : 15);
  for (const c of g.chests) { const [x, y] = P(c.x, c.z); ctx.globalAlpha = c.done ? .4 : 1; drawSign(ctx, 'chest', x, y, k, INK, EDGE); ctx.globalAlpha = 1; }
  { const [x, y] = P(g.exit.x, g.exit.z); drawSign(ctx, 'sun', x, y, k, '#9a6410', EDGE); }
  if (g.down) { const [x, y] = P(g.down.x, g.down.z); ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI); drawSign(ctx, 'up', 0, 0, k, INK, EDGE); ctx.restore(); }
  for (const e of G.enemies) { if (!e.dungeon) continue; const [x, y] = P(e.g.position.x, e.g.position.z); ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(x, y, big ? 9 : 3, 0, 7); ctx.fill(); }
  for (const m of d.marks) if (m.icon === '📣') { const [x, y] = P(m.x, m.z); drawSign(ctx, 'horn', x, y, k, '#17394b', EDGE); }
  drawFriends(ctx, P, size, big);
  drawMe(ctx, ...P(d.pos.x, d.pos.z), d.yaw, big ? 20 : 8);
}
// friends: always on the map. On the round minimap a far friend sticks to the edge, pointing the way
function drawFriends(ctx, P, size, big) {
  for (const f of G.netDots?.() || []) {
    let [x, y] = P(f.x, f.z), edge = false; const c = size / 2, r = c - 9, d = Math.hypot(x - c, y - c);
    if (!big && d > r) { x = c + (x - c) / d * r; y = c + (y - c) / d * r; edge = true; }
    ctx.globalAlpha = f.dead ? .5 : 1; ctx.fillStyle = f.c; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, big ? size / 90 : edge ? 5 : 6, 0, 7); ctx.fill(); ctx.stroke();
    if (big) { ctx.font = `700 ${size / 44}px "Alegreya Sans", sans-serif`; ctx.textAlign = 'center'; inkText(ctx, f.name + (f.dead ? ' (загинув)' : f.under ? ' (у кургані)' : ''), x, y - size / 38); }
    ctx.globalAlpha = 1;
  }
}
let mapLayer = null;
function drawMap(ctx, size, cx, cz, span, d, big) {
  if (d.dungeon) return drawDungeonMap(ctx, size, d);
  const P = (x, z) => [(x - cx + span / 2) / span * size, (z - cz + span / 2) / span * size], z = big ? size / 780 : 1, near = !big || span < 1700, font = (px, f = 'Forum, serif', w = 400) => ctx.font = `${w} ${px * z}px ${f}`; // z: the big sheet is drawn finer than it is shown
  const [mx0, my0] = P(-HALF, -HALF), mw = SIZE / span * size;
  mapLayer ||= document.createElement('canvas'); if (mapLayer.width !== size) mapLayer.width = mapLayer.height = size;
  const L = mapLayer.getContext('2d'); L.globalCompositeOperation = 'source-over'; L.globalAlpha = 1; L.clearRect(0, 0, size, size); L.imageSmoothingEnabled = true;
  L.drawImage(inked(W.mapCanvas), mx0, my0, mw, mw);
  fogT -= 1; if (fogT <= 0 || big) { fogT = 10; fogImage(); }
  L.globalCompositeOperation = 'destination-in'; L.filter = `blur(${Math.max(1.5, Math.min(14, mw / 128 * .7)).toFixed(1)}px)`; L.drawImage(fogCanvas, mx0, my0, mw, mw); L.filter = 'none'; L.globalCompositeOperation = 'source-over';
  const isles = (G.islands || []).map(isl => ({ isl, x: P(isl.x0, isl.z0)[0], y: P(isl.x0, isl.z0)[1], w: isl.size / span * size, seen: G.islSeen().has(isl.k) })).filter(q => q.x < size && q.y < size && q.x + q.w > 0 && q.y + q.w > 0);
  for (const q of isles) { L.globalAlpha = q.seen ? 1 : .28; L.drawImage(inked(q.isl.canvas), q.x, q.y, q.w, q.w); } L.globalAlpha = 1;
  ctx.save(); sheetOn(ctx, size); ctx.globalAlpha = .93; ctx.drawImage(mapLayer, 0, 0); ctx.globalAlpha = 1;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (big) for (const q of isles) { font(18); inkText(ctx, q.seen ? `${G.islVisited().has(q.isl.k) ? '✓ ' : ''}${q.isl.name}, рівень ${q.isl.tier}` : 'Невідомий острів', q.x + q.w / 2, q.y + q.w + 14 * z, q.seen ? INK : '#7c6446'); }
  const ex = G.explored(), known = (x, z) => ex[Math.floor((z + HALF) / SIZE * 128) * 128 + Math.floor((x + HALF) / SIZE * 128)];
  // the ways between places, as far as they have been seen
  ctx.save(); ctx.strokeStyle = '#5a2f14'; ctx.lineWidth = (big ? 3.2 : 3.4) * z; ctx.setLineDash(big ? [6 * z, 5 * z] : [7, 5]); ctx.lineCap = 'round'; ctx.globalAlpha = .9;
  for (const l of G.ways?.legs || []) { let on = false; ctx.beginPath(); for (let i = 0; i < l.pts.length; i += 6) { const [wx, wz] = l.pts[i]; if (!known(wx, wz) || W.groundY(wx, wz) < .6) { on = false; continue; } const [x, y] = P(wx, wz); if (on) ctx.lineTo(x, y); else ctx.moveTo(x, y); on = true; } ctx.stroke(); } ctx.restore();
  for (const m of d.marks) if (m.rumorR) { const [x, y] = P(m.x, m.z), rr = m.rumorR / span * size; ctx.save(); ctx.setLineDash([7 * z, 6 * z]); ctx.strokeStyle = RED; ctx.lineWidth = 2 * z; ctx.beginPath(); ctx.arc(x, y, rr, 0, 7); ctx.stroke(); ctx.fillStyle = 'rgba(143,36,20,.1)'; ctx.fill(); ctx.restore(); }
  if (big) for (const [i, q] of biomeLabels().entries()) { if (!near || !known(q.x, q.z)) continue; const [x, y] = P(q.x, q.z), tw = biomeLabels()[i - 1]; if (tw?.name === q.name && known(tw.x, tw.z) && Math.hypot(tw.x - q.x, tw.z - q.z) < span * .45) continue; // one name per place
    font(26, 'Forum, serif', 'italic 400'); ctx.globalAlpha = .8; inkText(ctx, q.name, x, y, '#5a341a'); ctx.globalAlpha = 1; }
  for (const m of d.marks) {
    const [x, y] = P(m.x, m.z); if (x < -20 || y < -20 || x > size + 20 || y > size + 20) continue;
    if (m.ore) { if (!big && size < 400) continue; ctx.fillStyle = m.color; ctx.beginPath(); ctx.arc(x, y, big ? 5 * z : 3, 0, 7); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke(); continue; }
    if (!m.icon) continue;
    const fs = (big ? 26 * z : 24) * (m.small ? .72 : 1), hot = m.target || m.icon === '💀' || m.icon === '⚔️' || m.icon === '❔', col = hot ? RED : INK, sg = m.icon === '✦' || m.icon === '⛬' ? 'ruin' : signOf(m.icon);
    ctx.globalAlpha = m.dim ? .45 : 1;
    if (m.target) { ctx.strokeStyle = RED; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, fs * .85, 0, 7); ctx.stroke(); }
    if (sg) drawSign(ctx, sg, x, y, fs, col, EDGE); else { font(fs / z); inkText(ctx, m.icon, x, y, col); }
    if (big && m.label && (span < 800 || m.target || m.pin && near)) { font(17); inkText(ctx, m.label, x, y + fs * .5 + 10 * z, col); }
    if (m.off) { ctx.strokeStyle = RED; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - fs / 2, y - fs / 2); ctx.lineTo(x + fs / 2, y + fs / 2); ctx.moveTo(x + fs / 2, y - fs / 2); ctx.lineTo(x - fs / 2, y + fs / 2); ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
  for (const a of d.altars) {
    if (!d.bosses.has(a.boss)) continue; // a living boss is never on the map: he has to be found
    const [x, y] = P(a.x, a.z), done = d.bosses.has(a.boss); ctx.globalAlpha = done ? .55 : 1; drawSign(ctx, 'altar', x, y, big ? 27 * z : 24, done ? INK : RED, EDGE); if (big && near) { font(17); inkText(ctx, a.def.n, x, y + 24 * z, done ? INK : RED); } ctx.globalAlpha = 1;
  }
  for (const e of G.enemies) { if (big || !e.aggro || e.bossDef) continue; const [x, y] = P(e.g.position.x, e.g.position.z); ctx.fillStyle = '#c0301c'; ctx.strokeStyle = EDGE; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, e.bossDef ? 7 : 4, 0, 7); ctx.fill(); ctx.stroke(); }
  drawFriends(ctx, P, size, big);
  drawMe(ctx, ...P(d.pos.x, d.pos.z), d.yaw, big ? 12 * z : 10); ctx.restore();
}
let miniSpan = 220;
export function zoomMini(k) { miniSpan = Math.max(90, Math.min(900, miniSpan * k)); toast(`Міні-карта: ${Math.round(miniSpan)} м`, 'dim'); }
function minimap(d) { const c = $('#minimap'); drawMap(c.getContext('2d'), c.width, d.pos.x, d.pos.z, miniSpan, d, false); lastHud = d; if (BM.open && (BM.redraw = (BM.redraw || 0) + 1) % 5 === 0) drawBig(); }
let lastHud = null;
// big map with zoom (wheel / pinch / buttons) and drag-to-pan
const BM = { open: false, span: 0, cx: 0, cz: 0 };
const fullSpan = () => G.islands?.length ? 3300 : SIZE;
function drawBig() { const c = $('#bigmap canvas'); if (!lastHud) return; drawMap(c.getContext('2d'), c.width, BM.cx, BM.cz, BM.span, lastHud, true); $('#mzoom').textContent = `${Math.round(fullSpan() / BM.span * 10) / 10}×`; }
function mapSides() { // what is written around the sheet
  const st = G.st, nb = BOSSES.find(b => !st.bosses.has(b.id)), ore = [['#e8935a', 'мідь'], ['#9a6a4a', 'залізо'], ['#eef2f7', 'срібло'], ['#b07ae0', 'обсидіан'], ['#ffcf4a', 'золото'], ['#9fe8ff', 'кристали']], sg = [['home', 'дім'], ['bed', 'ліжко'], ['chest', 'скриня'], ['flame', 'вогнище'], ['altar', 'переможений бос'], ['ruin', 'руїни, курган'], ['check', 'зачищено'], ['tomb', 'твої речі']];
  $('#bigmap .navAt').innerHTML = headH('map');
  $('#bigmap .mleg').innerHTML = `<h3>Розвідано</h3><div class="pct">${Math.round(seenShare(W.mapCanvas, G.explored()) * 100)}%</div><p>Рунні камені: ${G.wild.stones()} з ${STONES.length}</p><p>Таємні місця: ${G.wild.secrets()} з ${SECRETS.length}</p><div class="cutl"></div>${(() => { const [t, h] = G.nowGoal(); return `<h3>${t}</h3><p>${h}</p><div class="cutl"></div>`; })()}<h3>Позначки</h3><div class="legl">${sg.map(([k, n]) => `<div>${glyph(k)}${n}</div>`).join('')}${ore.map(([c, n]) => `<div><i style="background:${c}"></i>${n}</div>`).join('')}</div>`;
}
export function toggleMap(on) {
  const m = $('#bigmap'); m.style.display = on ? 'flex' : 'none'; if (on) mapSides();
  const wasOpen = BM.open; BM.open = !!on; closePin(); if (on) renderPinBar();
  if (on) {
    const c = m.querySelector('canvas'); c.width = c.height = 1400;
    if (!wasOpen) { BM.span ||= 780; if (BM.span < fullSpan() && lastHud) { BM.cx = lastHud.pos.x; BM.cz = lastHud.pos.z; } }
    drawBig();
  }
}
function zoomBig(k, ax, az) { const ns = Math.max(260, Math.min(fullSpan(), BM.span * k)); if (ax != null) { BM.cx = ax + (BM.cx - ax) * ns / BM.span; BM.cz = az + (BM.cz - az) * ns / BM.span; } BM.span = ns; if (ns >= fullSpan()) { BM.cx = 0; BM.cz = 0; } drawBig(); }

// ---------- inventory / crafting ----------
// a station opens its own recipes; Tab opens the window where it was left
let atSt = null, tabWas = 'bag';
export function openCraft(station) { if (!atSt) tabWas = invTab; atSt = station; invTab = 'craft'; recReset(); G.openPanel?.('inv'); }
export const atStation = () => atSt;
export function leaveStation() { recReset(); if (!atSt) return; atSt = null; invTab = tabWas; }
const REC_CATS = [['all', 'Усе', 'star'], ['weapon', 'Зброя', 'sword'], ['tool', 'Знаряддя', 'pick'], ['armor', 'Захист', 'shield'], ['food', 'Їжа й зілля', 'pot'], ['misc', 'Припаси', 'chest'], ['up', 'Покращення', 'up']];
let readyOnly = false, invTab = 'bag', pick = '', act = () => {}, flash = 0;
// crafting: each station remembers its group and the last choice (flags.craftUi), the order of things stays put while the window is open
const PER = 24, craftUi = () => { const m = G.st.flags.craftUi ||= {}; for (const k of ['tab', 'pick', 'fav']) m[k] ||= {}; return m; }, atK = () => atSt || 'any';
let recCur = '', recHit = '', recOpen = 0, recQ = '', recPage = -1, recRank = null, recFlat = [], recPages = 1, recCols = 6;
const recReset = () => { recQ = recHit = ''; recPage = -1; recRank = null; }, recShow = () => { recPage = -1; recRank = null; }, norm = s => s.toLowerCase().replace(/[’'`ʼ]/g, '');
const recCat = r => { if (r.item) return FOODS[r.id] || ITEMS[r.id].use ? 'food' : 'misc'; const e = EQUIP[r.id]; if (e.slot === 'light') return 'tool'; if (e.slot !== 'weapon') return 'armor'; return ['axe', 'pick', 'rod'].includes(wcat(e)) ? 'tool' : 'weapon'; };
const ITEM_GROUP = k => /^tr\d$/.test(k) ? 'boss' : FOODS[k] || ITEMS[k].use || /seeds$/.test(k) || ['meat', 'fish', 'barley'].includes(k) ? 'food' : /^tr?\d$/.test(k) || ['tusk', 'gland', 'slime', 'iceheart', 'totem', 'treasure_map'].includes(k) ? 'boss' : ['coin', 'bomb', 'arrow_poison', 'arrow_frost', 'arrow_fire', 'arrow', 'raft', 'drakkar'].includes(k) ? 'misc' : 'res';
const GROUP_N = { res: 'Ресурси', food: 'Їжа, зілля й насіння', boss: 'Трофеї та підношення', misc: 'Різне' };
// taking gear apart asks once more: the first click arms the button, the second one within 3 s does it
let armed = null;
const gotStr = got => Object.entries(got).map(([k, n]) => `${ITEMS[k].i}${n}`).join(' ') || 'нічого';
function scrapSure(key) { if (armed?.key === key && Date.now() < armed.until) { armed = null; return true; } armed = { key, until: Date.now() + 3000 }; setTimeout(() => { if (armed && Date.now() >= armed.until) { armed = null; renderInv(true); if ($('#chest').style.display === 'flex' && document.activeElement?.id !== 'chLabel') renderChest(); } }, 3050); return false; }
const scrapBtn = (attr, key, got) => `<button class="scrap${armed?.key === key ? ' sure' : ''}" ${attr}="${key}" title="Розібрати → ${gotStr(got)}">${armed?.key === key ? 'Точно?' : '♻️'}</button>`;
// the hero and the turning thing keep their canvases: only the window around them is redrawn
let heroV = null, turnV = null, lookV = null, tickT = 0;
const canvas = (id, w, h) => { const c = document.createElement('canvas'); c.id = id; c.width = w; c.height = h; return c; };
export function setLook(L) { lookV = L; heroV?.o.look(L); }
function tickInv() {
  const now = performance.now(), dt = (now - tickT) / 1000; if (dt < 1 / 32) return; tickT = now; // the world behind is being drawn too
  if (invTab === 'bag') heroV?.o.tick(Math.min(dt, .1)); else turnV?.o.tick(Math.min(dt, .1));
}
const slotH = (id, attr, o = {}) => `<button class="sl${o.on ? ' on' : ''}" ${attr} data-tt="${esc((EQUIP[id] || ITEMS[id]).n)}">${icon(id, o.s || 66)}${o.n != null ? `<b>${o.n}</b>` : ''}${o.q ? `<span class="q">+${o.q}</span>` : ''}${o.fx ? `<span class="fx f-${o.fx}"></span>` : ''}</button>`;
const statH = (n, v, extra = '') => `<div class="stt"><span>${n}</span><span><b>${v}</b>${extra}</span></div>`;
const deltaH = d => d ? `<i class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '+' : '−'}${Math.abs(d)}</i>` : '';
const headH = on => `<div class="itabs2"><div class="l">${icon('coin', 38)}<b>${G.st.inv.coin || 0}</b></div>${[['itab="bag', 'Спорядження'], ['itab="craft', 'Ремесло'], ['panel="char', 'Герой'], ['panel="map', 'Карта']].map(([k, n]) => `<button data-${k}" class="${k.endsWith('"' + on) ? 'on' : ''}">${n}</button>`).join('')}<button class="r" data-close><kbd>Esc</kbd>до гри</button></div>`;
function navClick(t) { const d = t.dataset; if ('close' in d) G.closePanels(); else if (d.panel) G.openPanel(d.panel); else if (d.itab) { leaveStation(); invTab = d.itab; G.openPanel('inv'); } else return false; return true; }
function mountHero(at) { heroV ||= (() => { const cv = canvas('heroCv', 640, 899); return { cv, o: hero(cv) }; })(); if (lookV) heroV.o.look(lookV); heroV.o.dress(G.st.equip); at.append(heroV.cv); heroV.o.tick(0); }
// names of things next to the pointer
// the squares of the bag shrink a little until every group is seen without scrolling
function fitCells(e) { for (let c = 82; c > 45; c -= 3) { e.style.setProperty('--c', c + 'px'); if (e.scrollHeight <= e.clientHeight) break; } }
const hideTip = () => { $('#tip').style.display = 'none'; };
export function bindTips() {
  addEventListener('pointermove', e => { const t = e.target.closest?.('[data-tt]'), b = $('#tip'); if (!t) { if (b.style.display !== 'none') hideTip(); return; } if (b._t !== t.dataset.tt) { b._t = t.dataset.tt; b.textContent = b._t; } b.style.display = 'block'; const k = +getComputedStyle(document.documentElement).getPropertyValue('--ui') || 1; b.style.left = Math.min(innerWidth / k - b.offsetWidth - 10, e.clientX / k + 20) + 'px'; b.style.top = Math.min(innerHeight / k - b.offsetHeight - 10, e.clientY / k + 18) + 'px'; });
}
export function renderInv(force) {
  if (!force && $('#inv').style.display === 'flex') tickInv();
  if (!dirty && !force) return; dirty = false; hideTip();
  const st = G.st, p = $('#inv'), lv = id => st.upg[id] || 0, stage = p.querySelector('.stage'); p.dataset.tab = invTab;
  // the one number that matters for a piece of gear
  const main = (id, L = lv(id)) => { const e = EQUIP[id]; return e.light || e.fishing ? null : e.dmg != null ? { v: G.strike(id, L).hit, p: '', u: 'Шкода' } : gearStat(e, L); };
  const extra = id => { const e = EQUIP[id], li = G.lineInfo(id); return e.light ? 'Світло в руці (L)' : e.fishing ? 'Риболовля' : e.mine ? `Добуває: ${li?.what || 'камінь'}` : e.chop > 1 ? `Рубка ${e.chop}` : e.slot === 'boots' ? `Взуття${e.warm ? `, холод шкодить на ${e.warm * 100}% менше` : ''}${e.firm ? ', ніщо не сповільнює' : ''}` : e.slot === 'amulet' ? 'Амулет, можна носити два' : e.slot === 'cloak' && e.speed ? `Захищає від холоду, швидкість +${e.speed * 100}%` : e.cold ? 'Захищає від холоду' : e.dmg != null ? (e.ranged ? 'Здалеку' : wtype(e).s) : e.block ? 'Щит' : 'Броня'; };
  const owned = [...st.owned].filter(id => EQUIP[id] && id !== 'fists'), worn = id => st.equip[EQUIP[id].slot] === id || st.equip.back === id || st.equip.amulet2 === id;
  const scrapGot = id => ({ ...scrapOf(id, lv(id)), ...(G.runeOf(id) ? { ['rune_' + G.runeOf(id)]: 1 } : {}) });
  const gearInfo = (id, L = lv(id), mine = st.owned.has(id), vs = null) => { // everything about a piece of gear; vs: [what it is compared with, its level]
    const e = EQUIP[id], m = main(id, L); let h = '';
    if (e.dmg != null && !e.fishing) { const q = G.strike(id, L), w = vs && EQUIP[vs[0]].dmg != null ? G.strike(...vs) : null; h += (q.heavy ? statH('Важкий удар (R)', q.heavy, w?.heavy ? deltaH(q.heavy - w.heavy) : '') : '') + statH('Шкода за секунду', q.dps, w ? deltaH(q.dps - w.dps) : '') + (q.reach ? statH('Дальність', q.reach + ' м', w?.reach ? deltaH(+(q.reach - w.reach).toFixed(1)) : '') : '') + statH('Вид шкоди', DTYPE[dtypeOf(e)].n); if (!e.mine) { const far = i => Math.min(4, gritOf(...i)), a = far([e, L]), b = vs && EQUIP[vs[0]].dmg != null ? far([EQUIP[vs[0]], vs[1]]) : a; h += statH('Край', BIOMES[a].name, a === b ? '' : `<i class="${a > b ? 'up' : 'dn'}">${a > b ? 'далі' : 'ближче'}</i>`); } }
    if (e.guard) { const g = L0 => +(guardAt(e, L0) * 100).toFixed(1), w = vs && EQUIP[vs[0]].guard ? +(guardAt(EQUIP[vs[0]], vs[1]) * 100).toFixed(1) : null; h += statH('Захист', g(L) + '%', w != null ? deltaH(+(g(L) - w).toFixed(1)) : ''); }
    if (e.mine) h += statH('Видобуток', `+${25 * L}%`, vs && EQUIP[vs[0]].mine && vs[0] === id ? deltaH(25 * (L - vs[1])) : '') + '<p>На +3 дає на одну руду більше з жили.</p>';
    const fx = RUNES[e.fx || mine && G.runeOf(id)]?.d; if (fx) h += statH('Ефект', fx);
    if (mine) { const li = G.lineInfo(id), u = G.upgInfo(id), nx = li?.next; if (u) h += statH('Гартування', `${L} з 3`); if (nx) h += `<p>Далі: ${L < 3 && !e.mine ? `гарт до +3, потім ${nx.n}` : nx.n}</p>`; }
    const sk = setOf(id); if (sk) { const S = SETS[sk], [on, hard] = G.setOn(); h += `<p class="gset"><b>Набір «${S.n}»: броня й чоботи</b><span class="${on === sk ? 'on' : ''}">${S.full}</span><span class="${on === sk && hard ? 'on' : ''}">Гарт +3 обох речей: ${S.hard[0].toLowerCase() + S.hard.slice(1)}</span></p>`; }
    if (!e.ranged && e.dmg != null && !e.fishing && !e.mine) h += `<p>${wtype(e).d[0].toUpperCase() + wtype(e).d.slice(1)}.</p>`; return { m, h };
  };
  const itemRows = (k, made) => { const f = FOODS[k], inf = ITEM_INFO[k]; return `${f ? statH('Здоров’я', 'до +' + f.hp) + statH('Витривалість', '+' + f.st) + statH('Діє', Math.round(f.dur / 60) + ' хв') + '<p>Здоров’я найкращої страви діє повністю, другої наполовину, третьої на чверть.</p>' : ''}${inf ? `${made ? '' : `<p><span>Де взяти:</span> ${inf[0]}</p>`}<p><span>Для чого:</span> ${inf[1]}</p>` : ''}`; };
  const head = headH(invTab);
  let html = head, mount = null;
  if (invTab === 'bag') {
    const items = Object.entries(st.inv).filter(([k, n]) => n > 0 && ITEMS[k]), kind = pick[0], id0 = pick.slice(2);
    if (!pick || (kind === 'g' ? !st.owned.has(id0) || !EQUIP[id0] : !(st.inv[id0] > 0))) pick = st.equip.weapon && st.equip.weapon !== 'fists' ? 'g:' + st.equip.weapon : items[0] ? 'i:' + items[0][0] : '';
    const isG = pick[0] === 'g', id = pick.slice(2), gear = id => slotH(id, `data-pick="g:${id}"`, { on: pick === 'g:' + id, q: lv(id), fx: EQUIP[id].fx || G.runeOf(id) });
    const eq = (slot, g) => { const id = st.equip[slot]; return id && id !== 'fists' ? gear(id) : `<div class="sl none" data-tt="Порожньо">${glyph(g)}</div>`; };
    const kinds = [['Зброя', id => EQUIP[id].slot === 'weapon' && ['melee', 'spear', 'club', 'bow'].includes(wcat(EQUIP[id]))], ['Знаряддя', id => EQUIP[id].slot === 'light' || EQUIP[id].slot === 'weapon' && ['axe', 'pick', 'rod'].includes(wcat(EQUIP[id]))], ['Захист', id => ['shield', 'armor', 'cloak', 'boots', 'amulet'].includes(EQUIP[id].slot)]];
    const rest = owned.filter(x => !worn(x)), order = l => l.sort((x, y) => (main(y)?.v || 0) - (main(x)?.v || 0));
    let bag = kinds.map(([n, f]) => [n, order(rest.filter(f))]).filter(q => q[1].length).map(([n, l]) => `<div class="grp"><h4>${n}</h4><div class="sgrid">${l.map(gear).join('')}</div></div>`).join('');
    for (const gk of ['res', 'food', 'boss', 'misc']) { const l = items.filter(([k]) => ITEM_GROUP(k) === gk); if (l.length) bag += `<div class="grp"><h4>${GROUP_N[gk]}</h4><div class="sgrid">${l.map(([k, n]) => slotH(k, `data-pick="i:${k}"`, { n, on: pick === 'i:' + k })).join('')}</div></div>`; }
    const w = main(st.equip.weapon || 'fists');
    let det = '<p>Порожньо. Збирай гілки й камінці (E).</p>'; act = () => {};
    if (id && isG) {
      const e = EQUIP[id], on = worn(id), { m, h } = gearInfo(id), now = e.ranged ? st.equip.back : e.slot === 'amulet' && !st.equip.amulet2 ? null : st.equip[e.slot], cur0 = !on && now && now !== 'fists' ? main(now) : null, cur = cur0?.u === m?.u ? cur0 : null, rn = G.runeOf(id), got = scrapGot(id), no = G.scrapNo(id), sure = armed?.key === id;
      act = () => { if (!on || e.slot !== 'weapon' || e.ranged) G.equip(id); };
      det = `<div class="pic">${icon(id, rn ? 170 : 236)}</div><h2>${e.n}${lv(id) ? ` +${lv(id)}` : ''}</h2><div class="sub">${extra(id)}${on ? ', у користуванні' : ''}</div>${m ? statH(m.u, m.v + m.p, cur ? deltaH(m.v - cur.v) : '') : ''}${h}
        <div class="acts">${e.ranged ? `<button class="ibtn warm" data-act>${st.equip.back === id ? 'Зняти зі спини' : 'За спину замість щита'}</button>` : on && e.slot === 'weapon' ? '' : `<button class="ibtn warm" data-act>${on ? 'Зняти' : 'Взяти'}</button>`}${rn ? `<button class="ibtn" data-unrune="${id}">Зняти руну</button>` : ''}${no ? '' : `<button class="ibtn${sure ? ' warm' : ''}" data-scrap="${id}">${sure ? 'Точно розібрати?' : 'Розібрати'}</button><div class="got2">Дасть: ${Object.entries(got).map(([k, n]) => `${icon(k, 26)}${n}`).join(' ') || 'нічого'}</div>`}</div>`;
    } else if (id) {
      const use = FOODS[id] || ITEMS[id].use, shot = /^arrow/.test(id), bowOn = shot && EQUIP[st.equip.weapon]?.ranged && G.arrowKind() === id; act = () => { if (shot) return G.pickArrow(id); if (use || ['meat', 'fish'].includes(id)) G.eatItem(id); };
      det = `<div class="pic">${icon(id, 236)}</div><h2>${ITEMS[id].n}</h2><div class="sub">У сумці: ${st.inv[id]}${bowOn ? ', на тятиві' : ''}</div>${itemRows(id)}<div class="acts">${shot && !bowOn ? '<button class="ibtn warm" data-act>Стріляти цими</button>' : ''}${use ? `<button class="ibtn warm" data-act>${FOODS[id] ? 'З’їсти' : /^potion/.test(id) ? 'Випити' : /^rune_/.test(id) ? 'На зброю в руках' : /^plan/.test(id) ? 'Прочитати' : 'Використати'}</button>` : ''}${/^rune_/.test(id) ? `<button class="ibtn${armed?.key === id ? ' warm' : ''}" data-brk="${id}">${armed?.key === id ? 'Точно розбити?' : 'Розбити'}</button><div class="got2">Дасть: ${icon('dust', 26)}${RUNE_DUST}</div>` : ''}</div>`;
    }
    html += `<div class="heroAt"></div><div class="eqs">${eq('weapon', 'sword')}${eq(st.equip.back ? 'back' : 'shield', 'shield')}${eq('light', 'lamp')}</div><div class="eqs rr">${eq('armor', 'torso')}${eq('cloak', 'cape')}${eq('boots', 'boot')}${eq('amulet', 'drop')}${eq('amulet2', 'drop')}</div>
      <div class="sums"><div data-tt="Здоров’я">${glyph('heart')}<b>${Math.round(G.maxHp())}</b></div><div data-tt="Шкода">${glyph('sword')}<b>${w ? w.v : 0}</b></div><div data-tt="Захист">${glyph('shield')}<b>${Math.round(G.armor() * 100)}%</b></div><div data-tt="Витривалість">${glyph('bolt')}<b>${Math.round(G.maxSt())}</b></div></div>
      <div class="brd bagb"><h3>Сумка</h3><div class="scr fitb" data-k="bag">${bag || '<p>Сумка порожня.</p>'}</div></div><div class="brd detp"><div class="detb scr" data-k="det">${det}</div></div>`;
    mount = root => { mountHero(root.querySelector('.heroAt')); fitCells(root.querySelector('.fitb')); };
  } else {
    const near = { null: true, bench: G.hasStation('bench'), forge: G.hasStation('forge'), fire: G.hasStation('fire') };
    // gear lines show only the next step
    const lineVisible = id => { const L = lineOf(id); if (!L) return true; const top = L.line.ids.reduce((b, x, i) => st.owned.has(x) ? i : b, -1); return L.tier === top + 1; };
    const recs = RECIPES.filter(r => r.item || (!st.owned.has(r.id) && lineVisible(r.id) && !G.stepNeeds(r.id))).map(r => ({ r, lock: !G.knows(r.id), reqOk: near[r.station], payOk: G.canPay(r.cost), up: !r.item && lineOf(r.id)?.tier > 0 }));
    for (const id of owned) { const u = G.upgInfo(id); if (u && !u.max) recs.push({ up: id, L: u.L + 1, home: u.home, r: { id, cost: u.cost, station: u.station }, reqOk: near[u.station] && !u.home, payOk: G.canPay(u.cost) }); }
    const known = x => Object.keys(x.r.cost).every(k => ['wood', 'stone', 'leather', 'berries', 'mushroom', 'meat'].includes(k) || st.flags.seen?.[k] || st.flags.seen?.[k + '_ore'] || G.stock(k) > 0); // things you have never seen stay out of the list
    const better = x => typeof x.up === 'string', key = x => (better(x) ? 'u:' : 'c:') + x.r.id, cat = x => x.up ? 'up' : recCat(x.r), can = x => !x.lock && x.reqOk && x.payOk, list = recs.filter(x => (can(x) || better(x) || known(x)) && (!atSt || x.r.station === atSt));
    const def = r => r.item ? ITEMS[r.id] : EQUIP[r.id], from = q => { const L0 = q.up === true && lineOf(q.r.id); return L0 && L0.line.ids[L0.tier - 1]; };
    const title = q => def(q.r).n + (better(q) ? ` +${q.L}` : ''), M = craftUi(), at = atK(), cats = REC_CATS.filter(([k]) => k === 'all' || list.some(x => cat(x) === k)), tab = recQ || !cats.some(([k]) => k === M.tab[at]) ? 'all' : M.tab[at];
    const find = norm(recQ.trim()), here = x => find ? norm(title(x)).includes(find) || Object.keys(x.r.cost).some(k => norm(ITEMS[k].n).includes(find)) : tab === 'all' || cat(x) === tab; // a search looks through every group, by name and by material
    const live = x => (M.fav[x.r.id] ? 0 : 4) + (can(x) ? 0 : x.reqOk ? 1 : 2), rank = x => recRank.get(key(x)) ?? live(x), nth = x => REC_CATS.findIndex(c => c[0] === cat(x));
    const wornSet = new Set(Object.values(st.equip)), worn = x => !!x.up && wornSet.has(better(x) ? x.r.id : from(x)), first = x => tab === 'up' && !worn(x) ? 1 : 0; // among upgrades what is worn now comes first
    const open = list.filter(x => !x.lock && here(x) && (!readyOnly || can(x))), shut = list.filter(x => x.lock && here(x)).sort((a, b) => planTier(a.r.id) - planTier(b.r.id));
    recRank ||= new Map(list.map(x => [key(x), live(x)])); open.sort((a, b) => first(a) - first(b) || rank(a) - rank(b) || nth(a) - nth(b));
    const all = [...open, ...shut], x = all.find(q => key(q) === M.pick[at]) || open.find(can) || all[0]; recFlat = all.map(key); recCur = x ? key(x) : ''; recOpen = open.length; recPages = Math.max(1, Math.ceil(open.length / PER)); recCols = open.length > 12 ? 6 : 4; // few things are shown larger
    if (recPage < 0) recPage = Math.max(0, Math.floor(open.indexOf(x) / PER)); recPage = Math.min(recPage, recPages - 1);
    const why = q => q.lock ? st.inv['plan' + planTier(q.r.id)] > 0 ? 'Сувій є в сумці' : ITEMS['plan' + planTier(q.r.id)].n : q.home ? HOMES[q.home - 1].need : !q.reqOk ? 'Потрібно: ' + STATION_NAMES[q.r.station] : q.payOk ? 'Можна зробити' : 'Бракує матеріалів';
    const cell = q => { const k = key(q), ok = can(q); return `<button class="rc${worn(q) ? ' worn' : ''}${k === recCur ? ' on' : ''}${ok ? ' can' : q.payOk && !q.reqOk ? ' far' : ' no'}" data-rec="${k}" data-tt="${esc(title(q))}. ${why(q)}"><span class="sl${k === recCur ? ' on' : ''}">${icon(q.r.id, 68)}${better(q) ? `<span class="q">+${q.L}</span>` : from(q) ? `<span class="q">${glyph('up')}</span>` : ''}${worn(q) ? '<span class="wn">На тобі</span>' : ''}${q.r.qty ? `<b>×${q.r.qty}</b>` : ''}${ok ? `<span class="ok">${glyph('check')}</span>` : q.payOk && !q.reqOk ? `<span class="ok st">${glyph(q.r.station === 'fire' ? 'flame' : 'hammer')}</span>` : ''}${M.fav[q.r.id] || G.tracked(q.r.id, better(q)) ? `<span class="fv">${M.fav[q.r.id] ? glyph('star') : ''}${G.tracked(q.r.id, better(q)) ? glyph('pin') : ''}</span>` : ''}</span><span class="nm">${title(q)}</span></button>`; };
    const unk = G.hiddenRecipes(), CH_N = recPages > 1 ? 7 : 9, chips = shut.slice(0, CH_N); if (x?.lock && !chips.includes(x)) chips[CH_N - 1] = x;
    html += `<div class="brd recb"><div class="rcat2">${cats.map(([k, n, g]) => { const c = list.filter(q => can(q) && (k === 'all' || cat(q) === k)).length; return `<button class="${k === tab && !find ? 'on' : ''}" data-rcat="${k}">${glyph(g)}<span>${n}</span>${c ? `<i>${c}</i>` : ''}</button>`; }).join('')}</div>
      <div class="recs"><h3>${at === 'any' ? 'Ремесло' : STATION_NAMES[at]}</h3>${atSt ? '<button class="allr" data-allr>усі рецепти</button>' : ''}<label class="recq">${glyph('find')}<input type="text" id="recQ" maxlength="24" autocomplete="off" spellcheck="false" value="${esc(recQ)}" placeholder="Пошук (F)"></label><button class="recfilter${readyOnly ? ' on' : ''}" data-ready aria-pressed="${readyOnly}">Можна зробити зараз</button></div>
      <div class="rgrid${recCols === 4 ? ' big' : ''}">${open.slice(recPage * PER, recPage * PER + PER).map(cell).join('') || `<p>${find ? 'Нічого не знайдено.' : readyOnly ? 'Зараз бракує матеріалів. Вимкни «Можна зробити зараз», щоб побачити все.' : 'Тут поки порожньо.'}</p>`}</div>
      <div class="recf">${unk || shut.length ? `<span class="unk" data-tt="Сувої з рецептами лежать у руїнах, курганах і таборах, їх мають і боси">${glyph('scroll')}Невідомі рецепти: ${unk}</span>${chips.map(q => `<button class="rx${key(q) === recCur ? ' on' : ''}${st.inv['plan' + planTier(q.r.id)] > 0 ? ' has' : ''}" data-rec="${key(q)}" data-tt="${esc(title(q))}. ${why(q)}">${icon(q.r.id, 34)}<small>${why(q)}</small></button>`).join('')}${shut.length > chips.length ? `<span>+${shut.length - chips.length}</span>` : ''}` : ''}${recPages > 1 ? `<span class="pgr"><button data-page="-1" aria-label="Назад">‹</button>${recPage + 1} з ${recPages}<button data-page="1" aria-label="Далі">›</button></span>` : ''}</div></div>
      <div class="hintl rech"><span><kbd>1</kbd> – <kbd>${cats.length}</kbd>розділ</span><span><kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd>вибрати</span><span><kbd>Enter</kbd>зробити</span><span><kbd>Shift</kbd>і клік: п’ять</span>${atSt ? '<span><kbd>E</kbd>закрити</span>' : ''}</div>`;
    act = () => {};
    if (x) {
      const { r } = x, b = better(x), fr = from(x), d = def(r), kept = fr && !d.mine ? 1 : 0, m = r.item ? null : main(r.id, b ? x.L : kept), hand = st.equip[d.slot], bow = EQUIP[hand]?.ranged ? hand : st.equip.back;
      // compared with what is in use now (an improvement: with the same thing before it; re-forging: with the piece it is made from; a bow: with the other bow)
      const wearing = d.ranged ? bow : EQUIP[hand]?.ranged ? null : hand, vs = r.item ? null : b ? r.id : fr || (wearing && wearing !== 'fists' && !(d.mine || d.chop > 1 || d.fishing) ? wearing : null), cur0 = vs && main(vs), cur = cur0?.u === m?.u ? cur0 : null, tracked = G.tracked(r.id, b);
      const scroll = x.lock ? 'plan' + planTier(r.id) : null, gotScroll = scroll && st.inv[scroll] > 0, most = r.item && can(x) ? Math.min(20, G.craftMax(r.id)) : 1;
      act = (n = 1) => { if (scroll) return gotScroll && G.eatItem(scroll); if (can(x)) flash = 1; b ? G.upgrade(r.id) : G.craft(r.id, n); };
      const where = k => ITEM_INFO[k] ? `<div class="where">${ITEM_INFO[k][0]}</div>` : '';
      html += `<div class="turnAt${flash ? ' forged' : ''}"></div><button class="favb${M.fav[r.id] ? ' on' : ''}" data-fav="${r.id}" data-tt="${M.fav[r.id] ? 'Прибрати з улюблених' : 'Улюблене: стоятиме першим'}">${glyph('star')}</button>
        <div class="ttl"><h1>${title(x)}${kept ? ' +1' : ''}${r.qty ? ` ×${r.qty}` : ''}</h1><p>${r.item ? `Уже є: ${G.stock(r.id)}` : extra(r.id)}</p>${cur ? `<p class="vs">${b ? `Зараз: ${d.n}${lv(r.id) ? ` +${lv(r.id)}` : ''}` : `${fr ? 'Перекувати з' : 'Проти'}: ${EQUIP[vs].n}${lv(vs) ? ` +${lv(vs)}` : ''}`}</p>` : ''}
          <div class="cmp">${m ? statH(m.u, `${cur && cur.v !== m.v ? `<s>${cur.v}${cur.p}</s> ` : ''}${m.v + m.p}`, cur ? deltaH(m.v - cur.v) : '') : ''}${r.item ? itemRows(r.id, true) : gearInfo(r.id, b ? x.L : kept, false, cur ? [vs, lv(vs)] : null).h}</div></div>
        <div class="brd needb"><h3>Що потрібно<small class="${x.reqOk ? '' : 'dn'}">${r.station ? STATION_NAMES[r.station] : 'Руками'}</small></h3><div class="needl">${x.home ? `<p class="homy"><b>+3 гартують удома</b>${G.homeLack(x.home)}</p><div class="cutl"></div>` : ''}${scroll ? `<div class="ingr${gotScroll ? '' : ' no'}"><span class="sl">${icon(scroll, 46)}</span><span>${ITEMS[scroll].n}</span><b>${st.inv[scroll] || 0}<i> / 1</i></b></div><p>${gotScroll ? 'Сувій уже в сумці. Прочитай його: він дасть вибрати один рецепт із трьох.' : `<span>Де шукати сувій:</span> ${ITEM_INFO[scroll][0]}. Один сувій дає вибрати рецепт із трьох.`}</p><div class="cutl"></div>` : ''}${Object.entries(r.cost).map(([k, n]) => { const no = G.stock(k) < n; return `<div class="ingr${no ? ' no' : ''}"><span class="sl">${icon(k, 46)}</span><span>${ITEMS[k].n}</span><b>${G.stock(k)}<i> / ${n}</i></b></div>${no && !scroll ? where(k) : ''}`; }).join('')}</div>
          <div class="acts"><button class="ibtn warm big" data-act ${can(x) || gotScroll ? '' : 'disabled'}>${scroll ? gotScroll ? 'Прочитати сувій' : 'Знайди рецепт' : x.home ? HOMES[x.home - 1].need : !x.reqOk ? `Потрібно: ${STATION_NAMES[r.station]}` : !x.payOk ? 'Бракує матеріалів' : b ? 'Покращити' : fr ? 'Перекувати' : r.station === 'forge' && !r.item ? 'Викувати' : 'Зробити'}</button>${most > 1 ? `<div class="row3">${[...new Set([Math.min(5, most), most])].map(n => `<button class="ibtn" data-many="${n}" data-tt="Вийде ${n * (r.qty || 1)} шт.">×${n}</button>`).join('')}</div>` : ''}<button class="trk${tracked ? ' on' : ''}" data-track="${r.id}" data-tup="${b ? 1 : 0}">${glyph('pin')}${tracked ? 'Прибрати з екрана' : 'Тримати на екрані'}</button></div></div>`;
      mount = root => { turnV ||= (() => { const cv = canvas('turnCv', 640, 640); return { cv, o: turntable(cv) }; })(); turnV.o.set(r.id); root.querySelector('.turnAt').append(turnV.cv); };
    }
    flash = 0;
  }
  // every list keeps its place when the window is redrawn
  const pos = {}, typing = document.activeElement?.id === 'recQ' && [document.activeElement.selectionStart, document.activeElement.selectionEnd]; stage.querySelectorAll('.scr').forEach(c => pos[c.dataset.k] = c.scrollTop);
  stage.innerHTML = html; mount?.(stage); if (typing && $('#recQ')) { $('#recQ').focus(); $('#recQ').setSelectionRange(...typing); } stage.querySelectorAll('.scr').forEach(c => c.scrollTop = pos[c.dataset.k] || 0); tickT = 0; tickInv();
}
const recSet = k => { if (k) craftUi().pick[atK()] = k; };
const recTabTo = k => { craftUi().tab[atK()] = k; recQ = ''; recShow(); };
function recMove(d) { // through the grid and on to the line of unknown recipes; the page follows
  const i = recFlat.indexOf(recCur), n = i < 0 ? 0 : Math.max(0, Math.min(recFlat.length - 1, i + d)); recSet(recFlat[n]); if (n < recOpen) recPage = Math.floor(n / PER);
}
function recTurn(d) { const p = Math.max(0, Math.min(recPages - 1, recPage + d)); if (p === recPage) return false; recPage = p; return true; }
function bagMove(dx, dy) { // the nearest square in that direction
  const l = [...document.querySelectorAll('#inv [data-pick]')], on = l.find(e => e.dataset.pick === pick); if (!on) return; const c = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [x, y] = c(on);
  let best = null, bd = 1e9; for (const e of l) { const [a, b] = c(e), f = (a - x) * dx + (b - y) * dy, s = Math.abs((a - x) * dy) + Math.abs((b - y) * dx); if (e === on || f < 6) continue; const q = f + s * 2.5; if (q < bd) { bd = q; best = e; } } if (best) pick = best.dataset.pick;
}
export function bindInv() {
  $('#inv').addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
    if (navClick(t)) return;
    if ('allr' in d) { leaveStation(); invTab = 'craft'; return renderInv(true); }
    if (d.track) G.track(d.track, d.tup === '1'); else if ('ready' in d) { readyOnly = !readyOnly; recShow(); } else if (d.rcat) recTabTo(d.rcat); else if (d.page) recTurn(+d.page);
    else if (d.fav) { const f = craftUi().fav; if (f[d.fav]) delete f[d.fav]; else f[d.fav] = 1; recShow(); }
    else if (d.rec) { if (recHit === d.rec && t.classList.contains('can')) act(e.shiftKey ? 5 : 1); recSet(recHit = d.rec); } // the second click on the same thing makes it
    else if (d.unrune) G.takeRune(d.unrune); else if (d.brk) { if (scrapSure(d.brk)) G.breakRune(d.brk); }
    else if (d.scrap) { if (scrapSure(d.scrap)) G.scrap(d.scrap); } else if ('act' in d) { recSet(recCur); act(e.shiftKey ? 5 : 1); } else if (d.many) { recSet(recCur); act(+d.many); }
    else if (d.pick) { if (pick === d.pick) act(); else pick = d.pick; } // the second click on the same thing takes, eats or drinks it
    renderInv(true);
  });
  $('#inv').addEventListener('input', e => { if (e.target.id !== 'recQ') return; recQ = e.target.value; craftUi().pick[atK()] = ''; recShow(); renderInv(true); });
  let turned = 0; $('#inv').addEventListener('wheel', e => { if (invTab !== 'craft' || !e.target.closest('.recb') || Math.abs(e.deltaY) < 8 || performance.now() - turned < 260) return; if (recTurn(Math.sign(e.deltaY))) { turned = performance.now(); renderInv(true); } }, { passive: true });
  addEventListener('keydown', e => { // before the keys of the game
    if ($('#inv').style.display !== 'flex' || $('.askb') || e.ctrlKey || e.metaKey || e.altKey) return; const c = e.code, craft = invTab === 'craft', stop = () => { e.preventDefault(); e.stopImmediatePropagation(); renderInv(true); };
    if (e.target.id === 'recQ') { if (c === 'Tab') return; if (c === 'Escape' && recQ) { recQ = ''; e.target.value = ''; recShow(); return stop(); } if (['Escape', 'Enter', 'NumpadEnter', 'ArrowDown'].includes(c)) { e.target.blur(); return stop(); } return e.stopImmediatePropagation(); }
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[c];
    if (dir) { craft ? recMove(dir[0] + dir[1] * recCols) : bagMove(...dir); return stop(); }
    if ((c === 'Enter' || c === 'NumpadEnter') && !e.repeat) { const b = $('#inv [data-act]'); if (craft) recSet(recCur); if (b && !b.disabled) act(craft && e.shiftKey ? 5 : 1); return stop(); }
    if (!craft) return;
    if (c === 'PageDown' || c === 'PageUp') { recTurn(c === 'PageDown' ? 1 : -1); return stop(); }
    if (c === 'KeyF') { stop(); $('#recQ')?.focus(); return; }
    const n = /^Digit([1-9])$/.exec(c), t = n && document.querySelectorAll('#inv [data-rcat]')[n[1] - 1]; if (t) { recTabTo(t.dataset.rcat); stop(); }
  }, true);
}

// ---------- FPS ----------
export function fps(v, q) { const f = $('#fps'); const t = `${v} FPS · ${q}`; if (f._t !== t) { f._t = t; f.textContent = t; f.style.color = v >= 55 ? '#8fe39a' : v >= 40 ? '#ffd27a' : '#ff7a5e'; } }

// ---------- chest panel ----------
let CH = null;
export function chest(ctx) { CH = ctx; renderChest(); }
// a friend changed a chest: redraw it if it is open right now (but not while its name is being typed)
export function chestChanged(items) { if (CH?.items === items && $('#chest').style.display === 'flex' && document.activeElement?.id !== 'chLabel') renderChest(); }
const cellH = (id, n, attr, o = {}) => `<div class="sl can" role="button" ${attr} data-tt="${esc(o.t || ITEMS[id]?.n || id)}">${icon(id, 66)}${n ? `<b>${n}</b>` : ''}${o.q ? `<span class="q">+${o.q}</span>` : ''}${o.fx ? `<span class="fx f-${o.fx}"></span>` : ''}${o.on ? `<span class="wornv">${glyph('check')}</span>` : ''}${o.scrap || ''}</div>`;
// the same groups as in the bag, so things are always looked for in one place
const groupsH = (list, attr) => ['res', 'food', 'boss', 'misc'].map(g => { const l = list.filter(([k]) => ITEMS[k] && ITEM_GROUP(k) === g); return l.length ? `<h4>${GROUP_N[g]}</h4><div class="sgrid">${l.map(([k, n]) => cellH(k, n, `data-${attr}="${k}"`)).join('')}</div>` : ''; }).join('');
function putStage(sel, html) { // lists keep their place when a window is redrawn
  const s = $(sel + ' .stage'), pos = {}; s.querySelectorAll('.scr').forEach(c => pos[c.dataset.k] = c.scrollTop); s.innerHTML = html; s.querySelectorAll('.scr').forEach(c => c.scrollTop = pos[c.dataset.k] || 0); return s;
}
export function renderChest() {
  if (!CH) return; if (CH.status) return renderSmelter(); hideTip();
  const all = Object.entries(CH.items).filter(([, n]) => n > 0), gear = all.filter(([k]) => !ITEMS[k] && gearOf(k)), odd = all.filter(([k]) => !ITEMS[k] && !gearOf(k)), ii = Object.entries(CH.inv).filter(([, n]) => n > 0), slots = CH.capacity?.slots || 20, used = all.length;
  // the best find stands apart, with what it is good for right now; the first look into a chest shows things one by one
  const best = CH.best?.(), bg = best && !ITEMS[best.k] && gearOf(best.k), firstLook = CH.first && !CH.shown; CH.shown = true;
  const spotlight = best ? `<div class="lootspot r${best.r >= 7 ? 3 : best.r >= 5 ? 2 : 1}"><span>${icon(bg ? bg.id : best.k, 92)}</span><div><small>${best.fresh ? 'Нова знахідка' : best.r >= 5 ? 'Цінна знахідка' : 'Стане в пригоді'}</small><strong>${esc(bg ? bg.def.n : ITEMS[best.k].n)}${best.n > 1 ? ` <em>×${best.n}</em>` : ''}</strong><p>${pretty(esc(best.why || 'Переглянь у спорядженні після отримання.'))}</p></div><button class="ibtn" data-take="${esc(best.k)}">Взяти</button></div>` : '';
  const gc = ([k, n]) => { const q = gearOf(k); return cellH(q.id, n > 1 ? n : 0, `data-take="${k}"`, { t: q.def.n + (q.L ? ` +${q.L}` : ''), q: q.L, fx: q.fx, scrap: CH.canScrap?.(k) ? scrapBtn('data-chscrap', k, { ...scrapOf(q.id, q.L), ...(q.fx ? { ['rune_' + q.fx]: 1 } : {}) }) : '' }); };
  const rest = best ? all.filter(([k]) => k !== best.k) : all, flat = rest.length ? `<h4>${best ? 'І ще тут' : 'Тут лежить'}</h4><div class="sgrid">${rest.map(e => ITEMS[e[0]] || !gearOf(e[0]) ? cellH(e[0], e[1], `data-take="${e[0]}"`) : gc(e)).join('')}</div>` : ''; // found treasure is one short grid without headings: nothing to scroll
  const mine = CH.gear?.() || [];
  putStage('#chest', `<div class="brd chb${firstLook ? ' reveal' : ''}"><h3>${esc(CH.title)}<small class="${used >= slots ? 'dn' : ''}">${CH.best ? '' : used >= slots ? 'Заповнена' : `${used} з ${slots} видів`}</small></h3>${CH.piece ? `<label class="chl">Назва<input type="text" id="chLabel" maxlength="20" value="${esc(CH.piece.label || '')}" placeholder="напр. Руда"></label>` : ''}
      ${spotlight}<div class="scr" data-k="in">${CH.best ? flat : ''}${CH.best ? '' : gear.length ? `<h4>Спорядження</h4><div class="sgrid">${gear.map(gc).join('')}</div>` : ''}${CH.best ? '' : groupsH(all, 'take')}${CH.best ? '' : odd.length ? `<div class="sgrid">${odd.map(([k, n]) => cellH(k, n, `data-take="${k}"`)).join('')}</div>` : ''}${used ? '' : `<p>${CH.best ? 'Усе забрано.' : 'Порожньо.'}</p>`}</div>
      <div class="acts row2"><button class="ibtn warm" data-all="take" ${used ? '' : 'disabled'}>Забрати все</button>${CH.piece ? '<button class="ibtn" data-all="sort">Сортувати</button>' : ''}</div></div>
    <div class="brd chb rr"><h3>Сумка</h3><div class="scr" data-k="bag">${groupsH(ii, 'put') || '<p>Порожньо.</p>'}
      ${mine.length ? `<h4>Спорядження: поклади, щоб передати другові</h4><div class="sgrid">${mine.map(g => cellH(g.id, 0, `data-gear="${g.id}"`, { t: EQUIP[g.id].n + (g.on ? ' (на тобі)' : ''), q: g.L, fx: g.fx, on: g.on })).join('')}</div>` : ''}</div>
      <div class="acts row2">${CH.stack ? `<button class="ibtn warm" data-all="stack">Скласти однакове</button>` : ''}<button class="ibtn" data-all="put" ${ii.length ? '' : 'disabled'}>Покласти все</button></div></div>
    <div class="hintl"><span>Клац переносить усе</span><span><kbd>Shift</kbd>половину</span><span><kbd>Alt</kbd>одну штуку</span><span><kbd>E</kbd>закрити</span></div><button class="closeb close"><kbd>Esc</kbd>до гри</button>`);
}
// the smelter uses the same window: what is inside on the left, what fits in on the right
function renderSmelter() {
  hideTip(); const grid = (l, side, none) => l.length ? `<div class="sgrid">${l.map(([k, n]) => cellH(k, n, `data-${side}="${k}"`)).join('')}</div>` : `<p>${none}</p>`;
  const inside = Object.entries(CH.items).filter(([k, n]) => n > 0 && ITEMS[k]), bars = inside.filter(([k]) => CH.bar(k)), load = inside.filter(([k]) => !CH.bar(k)), mine = Object.entries(CH.inv).filter(([k, n]) => n > 0 && CH.accept(k)), [k, text] = CH.status();
  putStage('#chest', `<div class="brd chb"><h3>${esc(CH.title)}<small>${glyph('flame')}</small></h3><div class="trg heat"><i id="chBar" style="width:${k * 100}%"></i></div><p id="chStatus">${pretty(esc(text))}</p>
      <div class="scr" data-k="in"><h4>Готові злитки</h4>${grid(bars, 'take', 'Ще немає.')}<h4>Усередині</h4>${grid(load, 'take', 'Порожньо.')}</div><div class="acts row2"><button class="ibtn warm" data-all="bars" ${bars.length ? '' : 'disabled'}>Забрати злитки</button></div></div>
    <div class="brd chb rr"><h3>Руда й дрова в сумці</h3><div class="scr" data-k="bag">${grid(mine, 'put', 'Руду добувають кайлом у Бору, Топях і Вершинах.')}</div><div class="acts row2"><button class="ibtn warm" data-all="put" ${mine.length ? '' : 'disabled'}>Покласти все</button></div></div>
    <div class="hintl"><span>1 руда й 2 деревини дають 1 злиток</span><span><kbd>E</kbd>закрити</span></div><button class="closeb close"><kbd>Esc</kbd>до гри</button>`);
}
export function chestStatus(items, [k, text]) { if (CH?.items !== items || !CH.status || $('#chest').style.display !== 'flex') return; const b = $('#chBar'), s = $('#chStatus'); if (b) b.style.width = k * 100 + '%'; if (s && s._t !== text) { s._t = text; s.innerHTML = pretty(esc(text)); } }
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
const T_RUNE = { str: 'ᚢ', hp: 'ᛒ', st: 'ᛊ', agi: 'ᛖ', gath: 'ᛃ', arm: 'ᛉ' }, SK_SIGN = { combat: 'sword', wood: 'axe', mine: 'pick', block: 'shield', run: 'boot', swim: 'wave', jump: 'jump', build: 'hammer' };
let charTab = 'tal';
export function renderChar() {
  hideTip(); const st = G.st, h = st.hero, need = 40 + (h.lvl - 1) * 30, bar = (k, c) => `<div class="trg" style="--k:${c}"><i style="width:${Math.max(0, Math.min(100, k * 100)).toFixed(1)}%"></i></div>`;
  const tabs = [['tal', 'Таланти'], ['deeds', 'Подвиги'], ...(st.story > 0 ? [['saga', 'Сага']] : [])]; let mid = '';
  if (charTab === 'tal') mid = `<div class="tfree ${h.points ? 'has' : ''}">${h.points ? `Вільних очок: ${h.points}. Обери рунний камінь` : 'Нове очко дає кожен рівень героя'}</div><div class="runes">${Object.entries(TALENTS).map(([k, t]) => { const v = st.talents[k]; return `<button class="rsn${v ? ' lit' : ''}" data-tal="${k}" ${h.points > 0 && v < TALENT_MAX ? '' : 'disabled'}><span class="stone">${T_RUNE[k] || 'ᚠ'}</span><b>${t.n}</b><span class="pipd">${Array.from({ length: TALENT_MAX }, (_, i) => `<i class="${i < v ? 'on' : ''}"></i>`).join('')}</span><small>${t.d}</small></button>`; }).join('')}</div>`;
  else if (charTab === 'saga') mid = `<div class="scr sagas" data-k="saga">${STORY.slice(0, st.story).map(c => `<h3>${c.title}</h3>${c.lines.map(([w, x]) => `<p><span>${w}:</span> ${pretty(x)}</p>`).join('')}`).join('')}</div>`;
  else {
    const ach = G.achievements(), got = ach.filter(a => a.done).length;
    mid = `<div class="scr" data-k="deeds">${st.daily ? `<h4>Виклики дня</h4>${st.daily.tasks.map(t => `<div class="dly${t.done ? ' ok' : ''}"><span>${pretty(G.dailyText(t)).replace(/^./u, c => c.toUpperCase())}</span><b>${t.done ? glyph('check') : `${Math.floor(t.have)} з ${t.need}`}</b>${bar(t.have / t.need, '#8c8064')}<small>Нагорода: ${icon('coin', 24)}${t.coin}, досвід ${t.xp}</small></div>`).join('')}` : ''}
      <h4>Боси: ${st.bosses.size} з ${BOSSES.length + LORDS.length + ISLE_BOSSES.length}</h4><div class="bossg">${[...BOSSES, ...LORDS, ...ISLE_BOSSES].map(b => { const w = st.bosses.has(b.id), n = st.flags.bheat?.[b.id] || 0, kn = w || st.discovered.has(b.id); return `<div class="${w ? 'got' : ''}"><span class="sl${w ? '' : ' none'}">${w ? b.trophy && ITEMS[b.trophy] ? icon(b.trophy, 56) : glyph('altar') : glyph('skull')}</span>${kn ? b.n : 'Невідомий'}${n ? `<em>${'◆'.repeat(n)}</em>` : ''}</div>`; }).join('')}</div>
      <h4>Знахідки</h4><p>Рунні камені: ${G.wild.stones()} з ${STONES.length}. Кожен додає +1 до здоров’я й витривалості.</p><p>Таємні місця: ${G.wild.secrets()} з ${SECRETS.length}. У кожному краї одне, і в ньому річ, якої більше ніде немає.</p>
      <h4>Трофеї: слабкі місця ворогів</h4><div class="bossg">${TROPHY_OF.map((n, i) => { const v = Math.min(LORE.max, st.flags.lore?.[i] || 0); return `<div class="${v ? 'got' : ''}"><span class="sl${v ? '' : ' none'}">${v ? icon('tr' + (i + 1), 56) : glyph('skull')}</span>${n}<em>${v ? `+${Math.round(v * LORE.dmg * 100)}%` : ''}</em></div>`; }).join('')}</div>
      <h4>Досягнення: ${got} з ${ach.length}</h4><div class="achl">${ach.map(a => `<div class="${a.done ? 'ok' : ''}"><i>${a.done ? glyph('check') : ''}</i><span>${a.n}<small>${pretty(a.d)}</small></span><b>${icon('coin', 24)}${a.coin}</b></div>`).join('')}</div></div>`;
  }
  const S = G.season(), root = putStage('#char', `${headH('char')}<div class="halo" style="left:-90px"></div><div class="heroAt"></div><div class="lvlb"><h1>Рівень ${h.lvl}</h1>${bar(h.xp / need, '#5f93a8')}<p>Досвід ${Math.floor(h.xp)} з ${need}</p></div>
    <div class="brd midb"><div class="ctabs">${tabs.map(([k, n]) => `<button data-ctab="${k}" class="${charTab === k ? 'on' : ''}">${n}</button>`).join('')}</div>${mid}</div>
    <div class="brd skb"><h3>Навички<small>ростуть від діла</small></h3>${Object.entries(SKILLS).map(([k, d]) => { const s = st.skills[k]; return `<div class="skl" data-tt="${esc(d.d)}">${glyph(SK_SIGN[k] || 'star')}<span>${d.n}</span><b>${s.lvl}</b>${bar(s.xp / (6 + s.lvl * 2.2), '#8c8064')}</div>`; }).join('')}</div>
    <div class="brd homeb"><h3>Затишок дому<b>${G.comfortAt()}</b></h3><p>Кожні 3 різні меблі поруч додають +7 здоров’я й витривалості після відпочинку, до +35.</p><p><span>${S[0]}:</span> ${S[2]}.</p></div>`);
  mountHero(root.querySelector('.heroAt'));
}
export function tickChar() { const now = performance.now(), dt = (now - tickT) / 1000; if (dt < 1 / 32) return; tickT = now; heroV?.o.tick(Math.min(dt, .1)); }
export function bindChar() {
  $('#char').addEventListener('click', e => { const t = e.target.closest('button'); if (!t || navClick(t)) return; if (t.dataset.ctab) charTab = t.dataset.ctab; if (t.dataset.tal) G.spendTalent(t.dataset.tal); renderChar(); });
}

// ---------- marks: pick an icon below the map, click the map. A click on a mark opens it ----------
let pinTool = 'go', pinId = null;
const TOOLS = () => [['go', '📍', 'Вести сюди'], ...Object.entries(PINS).map(([k, n]) => [k, k, n]), ...(G.net.role ? [['ping', '📣', 'Показати друзям']] : [])];
function renderPinBar() { const l = TOOLS(); if (!l.some(t => t[0] === pinTool)) pinTool = 'go'; $('#pinbar').innerHTML = l.map(([k, i, n]) => `<button data-tool="${k}" class="${k === pinTool ? 'on' : ''}">${pretty(i)}${n}</button>`).join(''); }
function closePin() { pinId = null; $('#pinedit').style.display = 'none'; }
function openPin(q, e) {
  pinId = q.id; const b = $('#pinedit'); b.style.display = 'flex';
  b.innerHTML = `<div class="pr"><span class="pi">${pretty(q.k)}</span><input type="text" maxlength="24" value="${esc(q.n)}" placeholder="Назва мітки"></div><div class="pr"><button data-pin="go">Вести сюди</button><button data-pin="done">${q.d ? 'Повернути' : 'Викреслити'}</button><button data-pin="del">Прибрати</button></div>`;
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
  $('#bigmap').addEventListener('click', e => { const t = e.target.closest('button'); if (t && navClick(t)) return; const b = e.target.closest('[data-mz]'); if (!b) return; const a = b.dataset.mz;
    if (a === 'in') zoomBig(.6); if (a === 'out') zoomBig(1 / .6); if (a === 'me') { BM.cx = lastHud.pos.x; BM.cz = lastHud.pos.z; if (BM.span >= fullSpan()) BM.span = 500; drawBig(); } if (a === 'all') { BM.span = fullSpan(); BM.cx = 0; BM.cz = 0; drawBig(); } });
}

// ---------- trader ----------
let TR = null;
export function trade(ctx) { TR = ctx; renderTrade(); }
let shopTab = 'rare';
export function renderTrade() {
  if (!TR) return; hideTip();
  const coins = TR.coins(), tabs = TR.tabs(), t = tabs.find(x => x.k === shopTab) || tabs[0];
  const card = c => { const ok = !c.lock && coins >= c.price, id = c.item || c.pic; return `<div class="ware${c.lock ? ' lock' : ''}"><span class="sl">${id && id !== 'rumor' ? icon(id, 72) : `<span class="sgn">${pretty(c.i || '🗣️')}</span>`}</span><div class="wb"><b>${pretty(c.n)}</b>${c.stat ? `<div class="wst">${pretty(c.stat)}</div>` : ''}${c.pips ? `<div class="pipd">${Array.from({ length: c.pips[1] }, (_, i) => `<i class="${i < c.pips[0] ? 'on' : ''}"></i>`).join('')}</div>` : ''}<p>${pretty(c.item ? (ITEM_INFO[c.item] || ['', ''])[1] : c.d)}</p></div>
    <div class="wp">${c.left ? `<small>Лишилось ${c.left}</small>` : ''}${c.lock ? `<small>${pretty(c.lock)}</small>` : `<button class="ibtn${ok ? ' warm' : ''}" data-buy="${c.id}" ${ok ? '' : 'disabled'}>${icon('coin', 28)}${c.price}</button>`}</div></div>`; };
  putStage('#trade', `<div class="brd trl"><h1>${pretty(TR.title)}</h1><div class="purse">${icon('coin', 64)}<b>${coins}</b></div><div class="plain">${tabs.map(x => `<button data-st="${x.k}" class="${x === t ? 'on' : ''}">${pretty(x.n).replace(/^<[^]*?<\/svg>|^<span[^]*?<\/span>/, '')}</button>`).join('')}</div><p class="low">Монети дають вороги, скрині, набіги, сага й завдання дня.</p></div>
    <div class="brd trr">${t.hint ? `<p class="hnt">${pretty(t.hint)}</p>` : ''}<div class="scr" data-k="tr${t.k}">${t.cards.map(card).join('')}</div></div><button class="closeb close"><kbd>Esc</kbd>до гри</button>`);
}
export function bindTrade(close) {
  $('#trade').addEventListener('click', e => {
    if (e.target.closest('.close')) return close(); if (!TR) return;
    const s = e.target.closest('[data-st]'); if (s) { shopTab = s.dataset.st; return renderTrade(); }
    const b = e.target.closest('[data-buy]'); if (b) { TR.buy(shopTab, b.dataset.buy); renderTrade(); }
  });
}

// ---------- portals ----------
let PO = null;
export function portals(ctx) { PO = ctx; renderPortals(); }
function renderPortals() {
  if (!PO) return;
  putStage('#portals', `<div class="brd pob"><h1>Портал</h1><label class="chl">Назва<input type="text" id="poLabel" maxlength="24" value="${esc(PO.here.label)}"></label><h3>Куди перейти</h3>
    <div class="scr" data-k="po">${PO.list.length ? PO.list.map((x, i) => `<button class="rrow${x.open ? '' : ' no'}" data-go="${i}" ${x.open ? '' : 'disabled'}><span class="sl">${glyph('portal')}</span><span class="nm">${esc(x.name)}<small>${x.open ? `${x.dist} м звідси` : x.half ? 'Лишилося пройти назад пішки' : 'Спершу пройди цю дорогу туди й назад'}</small></span></button>`).join('') : '<p>Інших порталів ще немає. Постав другий камінь далеко звідси й пройди дорогу між ними туди й назад.</p>'}</div></div><button class="closeb close"><kbd>Esc</kbd>до гри</button>`);
}
export function bindPortals(close) {
  $('#portals').addEventListener('click', e => { if (e.target.closest('.close')) return close(); const g = e.target.closest('[data-go]'); if (g && PO) PO.go(PO.list[+g.dataset.go].q); });
  $('#portals').addEventListener('input', e => { if (e.target.id === 'poLabel' && PO) { PO.rename(e.target.value); } });
  $('#portals').addEventListener('keydown', e => { if (e.target.id === 'poLabel') e.stopPropagation(); });
}

// ---------- the hero in the settings ----------
let mirror = null;
export function showMirror(at, L) { mirror ||= (() => { const cv = canvas('mirrorCv', 560, 786); return { cv, o: hero(cv) }; })(); mirror.o.look(L); mirror.o.dress({ weapon: null, shield: null, armor: null, cloak: null, ...G?.st?.equip }); at.append(mirror.cv); mirror.o.tick(0); }
export function tickMirror() { const now = performance.now(), dt = (now - tickT) / 1000; if (!mirror || dt < 1 / 32) return; tickT = now; mirror.o.tick(Math.min(dt, .1)); }
