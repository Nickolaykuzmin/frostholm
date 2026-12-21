// Boot: renderer, world, menus, pause/settings, quality & auto-downgrade, demo modes for screenshots.
import * as THREE from 'three';
import { PIECES, QUALITY, QUALITY_ORDER, DIFFS, DAY_PRESETS, BIOMES, BOSSES, EQUIP } from './config.js';
import { createWorld, SIZE } from './world.js';
import { patchFog, makeSky, makeWater, makeGrass, makeWeather, makePost, U } from './gfx.js';
import { createGame } from './game.js';
import { initDetail, detailQuality } from './detail.js';
import * as UI from './ui.js';
import * as AU from './audio.js';
import { listSlots, loadSlot, saveSlot, deleteSlot, newSlot, exportSlot, importFile, loadSettings, saveSettings } from './save.js';
import * as NET from './net.js';
import { LOOK, randomLook, applyLook, dressPlayer } from './actors.js';

const $ = s => document.querySelector(s);
const params = new URLSearchParams(location.search);
const DEMO = params.get('demo');
const settings = loadSettings();
if (params.get('q')) settings.quality = params.get('q');
settings.musicVol ??= .6; settings.sfxVol ??= .8;
let Q = QUALITY[settings.quality] || QUALITY.high;
settings.view = Q.view;

const seedOf = s => { if (/^\d+$/.test(String(s))) return +s % 2147483647; let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

// ---------- choose slot ----------
let slot = null, mode = 'menu';
if (params.get('play')) { slot = loadSlot(params.get('play')); if (slot) mode = 'play'; }
if (DEMO && DEMO !== 'menu') { mode = 'play'; slot = { v: 2, id: 'demo', name: 'Demo', seed: seedOf(params.get('seed') || 'frostholm'), diff: 'normal', t: .3, day: 3, fresh: false, demo: true }; }
// joining a friend: connect first, then build the same world from the host's seed
let hello = null;
if (params.get('join')) {
  const code = params.get('join').toUpperCase(), known = listSlots().find(s => s.join === code), menu = async () => { location.href = location.pathname; await new Promise(() => {}); };
  $('#loading .lt').textContent = known ? `Заходжу: ${known.name}…` : `Підключаюсь до друга (код ${code})…`;
  $('#joinMenu').onclick = menu; $('#joinSolo').onclick = () => location.search = '?play=' + known.id; $('#joinSolo').style.display = known ? '' : 'none';
  // the friend may not have opened the world yet: wait and walk in by ourselves as soon as it is there
  while (!hello) {
    try { hello = await NET.join(code, settings.playerName || 'Друг'); }
    catch (e) {
      if (e.stop) { alert('Не вдалося приєднатися: ' + e.message); await menu(); }
      $('#loading .lt').textContent = known ? `${known.name}: друг ще не відкрив світ. Зайду сам, щойно він з'явиться…` : `Світ із кодом ${code} зараз не відкрито. Зайду сам, щойно він з'явиться…`;
      $('#joinWait').style.display = 'flex'; await new Promise(r => setTimeout(r, 4000));
    }
  }
  $('#joinWait').style.display = 'none';
  try {
    const id = 'coop' + hello.seed;
    slot = loadSlot(id) || { v: 2, id, name: `🤝 Світ гравця ${hello.hostName}`, seed: hello.seed, diff: hello.diff, dayLen: hello.dayLen, created: Date.now(), playTime: 0, fresh: true };
    if (hello.prog) Object.assign(slot, hello.prog, { fresh: false }); // character progress kept in the host's world
    if (hello.world) Object.assign(slot, { removed: hello.world.removed, builds: hello.world.builds, chests: hello.world.chests, boats: hello.world.boats || [] }); // host world state
    if (hello.yourName) hello.renamed = hello.yourName !== (settings.playerName || 'Друг');
    Object.assign(slot, { day: hello.day, t: hello.tm, diff: hello.diff, dayLen: hello.dayLen, wx: hello.wx || slot.wx, join: code }); saveSlot(slot); mode = 'play';
  } catch (e) { alert('Не вдалося приєднатися: ' + (e.message || e.type || e)); location.href = location.pathname; await new Promise(() => {}); }
}
if (!slot) slot = { v: 2, id: 'menu', seed: seedOf('frostholm'), diff: 'peaceful', t: .3, day: 1, menu: true };

// ---------- renderer & scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, Q.pr));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);
patchFog(); initDetail(renderer); detailQuality(settings.quality);
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xa9cbe6, 80, Q.view);
const camera = new THREE.PerspectiveCamera(settings.fov, innerWidth / innerHeight, .1, 2000);

$('#loading .lt').textContent = 'Генерую світ…';
await new Promise(r => setTimeout(r, 30));
const t0 = performance.now();
const world = createWorld(slot.seed);
console.log('world gen ms', Math.round(performance.now() - t0));
scene.add(world.terrain, world.group);
const sky = makeSky(); scene.add(sky.mesh);
const water = makeWater(world, SIZE); scene.add(water);
const grassRef = { mesh: makeGrass(world, Q, SIZE) }; scene.add(grassRef.mesh);
const weather = makeWeather(); scene.add(weather.mesh);
const hideList = [grassRef.mesh, water, sky.mesh, weather.mesh]; // hidden during the AO pass
const post = makePost(renderer, scene, camera, hideList, Q.msaa);
renderer.shadowMap.autoUpdate = false; let frameN = 0;
post.gtao.enabled = Q.ao; post.bloom.enabled = Q.bloom;

// An error must never freeze the picture: keep going, tell the player once, and remember it for a bug report.
const crashes = new Map();
function crash(err, where) {
  const msg = `${where}: ${err?.message || err}`, n = (crashes.get(msg) || 0) + 1; crashes.set(msg, n);
  if (n > 1) return; // the same error can repeat every frame
  console.error('[Frostholm]', where, err);
  try { const l = JSON.parse(localStorage.fh_errors || '[]'); l.push({ at: new Date().toISOString(), msg, stack: String(err?.stack || '').slice(0, 1500), role: NET.net.role }); localStorage.fh_errors = JSON.stringify(l.slice(-10)); } catch { /* storage full */ }
  UI.toast(`⚠️ Збій (${msg.slice(0, 90)}). Гра продовжується — надішли скриншот`, 'gold');
}
renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); crash(new Error('графіку скинуто, відновлюю'), 'webgl'); });
const game = createGame({ renderer, scene, camera, world, post, sky, water, weather, grassRef, settings, slot });
game.sun.shadow.mapSize.set(Q.shadow, Q.shadow);
UI.init(game, world); UI.bindInv(); UI.bindChest(() => closePanels()); UI.bindChar(() => closePanels()); UI.bindMap(); UI.bindTrade(() => closePanels()); UI.bindPortals(() => closePanels()); UI.bindBlueprints(id => { closePanels(); game.selectBlueprint(id); }, () => closePanels());
game.onCrash = crash; game.openPanel = openPanel; game.closePanels = () => closePanels();
// hero look (each player gets a random one the first time, so friends don't look the same)
if (!settings.look) { settings.look = randomLook(); saveSettings(settings); }
function refreshLook() { applyLook(game.P.obj, settings.look); dressPlayer(game.P.obj, game.st.equip, EQUIP); NET.net.look = settings.look; }
refreshLook();
// ---------- co-op ----------
NET.net.scene = scene;
game.netLabels = NET.labels; game.netParty = NET.party; game.netDots = () => NET.dots(game);
const chatLog = $('#chatlog'), chatIn = $('#chatin');
NET.net.onChat = (who, text, color) => {
  const line = document.createElement('div');
  if (who) { const b = document.createElement('b'); b.textContent = who + ': '; b.style.color = color || '#fff'; line.append(b, document.createTextNode(text)); }
  else { line.className = 'sys'; line.textContent = '🤝 ' + text; }
  chatLog.append(line); while (chatLog.children.length > 8) chatLog.firstChild.remove();
  setTimeout(() => line.classList.add('old'), 14000);
  if (who && who !== NET.net.name) AU.sfx('ui');
};
// shared world: the game sends world changes through these
function wireNet() {
  const N = game.net; N.role = NET.net.role;
  Object.assign(N, { send: NET.sendWorld, host: NET.sendHost, guests: NET.sendGuests, to: NET.sendTo, players: NET.players, myId: () => NET.net.myId, myName: () => NET.net.name, hostSpace: NET.hostSpace });
  game.netPrime(); NET.setReady();
}
NET.net.onWorld = (m, from) => game.onNet(m, from);
NET.net.onEvent = (ev, name, back) => {
  if (ev === 'join') { game.setPaused(false); UI.banner(`🤝 ${name} ${back ? 'повернувся' : 'приєднався'}`, 'Enter — написати в чат', '#7fd8ff'); updateCoopChip(); }
  if (ev === 'lost') { // the host reloads, sleeps or lost the network: wait for them instead of drifting apart
    game.releaseKeys(); game.net.frozen = true; game.setPaused(true); if (document.pointerLockElement) document.exitPointerLock();
    $('#coopLost').style.display = 'flex'; updateCoopChip();
  }
  if (ev === 'back') { // name = the host's fresh hello
    try { game.resync(name.world || {}); } catch (e) { crash(e, 'resync'); }
    unfreeze(); wireNet(); updateCoopChip();
    UI.banner('🤝 Зв’язок відновлено', `Ти знову у світі гравця ${name.hostName}`, '#7fd8ff');
  }
  if (ev === 'hostLeft') { game.goSolo(); unfreeze(); UI.banner('🤝 Хост вийшов з гри', 'Ти граєш далі сам у своїй копії світу', '#ff9d7a'); updateCoopChip(); }
};
function unfreeze() { game.net.frozen = false; $('#coopLost').style.display = 'none'; game.setPaused(panel === 'pause' && !NET.net.shared); game.P.iframes = Math.max(game.P.iframes, 3); }
$('#coopSolo').onclick = () => NET.goSolo();
// friends' characters are saved inside the host's world
const PROG_KEYS = ['player', 'inv', 'owned', 'equip', 'foods', 'skills', 'hero', 'talents', 'powers', 'activePower', 'tips', 'quest', 'story', 'storyIntro', 'rested', 'foodlessT', 'powerCd', 'upg', 'flags', 'daily', 'cleared', 'sitesSeen', 'islSeen', 'islVisited', 'explored', 'spawn', 'graves', 'discovered', 'stats', 'ach', 'pets'];
NET.net.onProgress = (name, data) => { if (!data || typeof data !== 'object') return; (slot.coopGuests ||= {})[name] = Object.fromEntries(PROG_KEYS.filter(k => k in data).map(k => [k, data[k]])); slot.coopGuests[name].at = Date.now(); };
function pushProgress() { if (NET.net.role === 'guest' && !NET.net.lost && !game.st.dead) { const s = game.serialize(); NET.sendProgress(Object.fromEntries(PROG_KEYS.map(k => [k, s[k]]))); } }
setInterval(pushProgress, 15000);
addEventListener('beforeunload', pushProgress, { capture: true });
function updateCoopChip() { const c = $('#coopChip'); c.style.display = NET.net.active ? '' : 'none'; c.textContent = NET.net.role === 'host' ? `🤝 Код: ${NET.net.code} · гравців ${NET.net.count}` : NET.net.lost ? '🔌 Зв’язок втрачено, перепідключаюсь…' : NET.stall() === 'link' ? '⏳ Зв’язок із хостом переривається…' : NET.stall() === 'host' ? '⏳ Гра хоста не відповідає…' : `🤝 У гостях · гравців ${NET.net.count}${NET.net.ping != null ? ` · ${NET.net.ping} мс` : ''}`; }
setInterval(() => NET.net.active && updateCoopChip(), 700);
function openChat() { if (!NET.net.active) return; game.releaseKeys(); chatIn.style.display = 'block'; chatIn.value = ''; chatIn.focus(); chatLog.classList.add('open'); }
function closeChat() { chatIn.style.display = 'none'; chatIn.blur(); chatLog.classList.remove('open'); }
chatIn.addEventListener('keydown', e => { e.stopPropagation(); if (e.code === 'Enter') { NET.chat(chatIn.value); closeChat(); } if (e.code === 'Escape') { e.preventDefault(); closeChat(); } });
chatIn.addEventListener('keyup', e => e.stopPropagation());
// a world keeps its code, so friends can come back with the same link
let opening = false;
async function startHosting(resume = false) {
  if (NET.net.active) return showCoop();
  if (opening) return UI.toast('🤝 Кімната вже відкривається, зачекай кілька секунд');
  opening = true;
  const name = settings.playerName || 'Вікінг';
  if (resume) UI.toast('🤝 Відкриваю світ для друзів…', 'dim');
  else { $('#coopInfo').innerHTML = '<div class="dim">Створюю код…</div>'; $('#coop').style.display = 'flex'; }
  try {
    await NET.host(name, guest => ({ world: game.worldSnapshot(), seed: slot.seed, diff: slot.diff, dayLen: slot.dayLen || 'normal', day: game.st.day, tm: game.st.t, wx: game.st.wx, x: game.surfacePos().x, z: game.surfacePos().z, prog: slot.coopGuests?.[guest] || null }), { code: slot.coopCode, keep: resume });
    wireNet(); updateCoopChip(); slot.coopCode = NET.net.code; delete slot.join; saveSlot(slot);
    if (resume) UI.toast('🤝 Світ відкрито: друзі заходять без коду', 'gold'); else showCoop();
  } catch (e) { if (resume) UI.toast('Не вдалося відкрити світ для друзів: Esc → «Запросити друга»'); $('#coopInfo').innerHTML = `<div class="warn">Не вдалося: ${e.message || e.type || e}</div>`; }
  finally { opening = false; }
}
function showCoop() {
  $('#coop').style.display = 'flex';
  const link = `${location.origin}${location.pathname}?join=${NET.net.code}`;
  $('#coopInfo').innerHTML = `<div class="code">${NET.net.code}</div>
    <div>Код потрібен лише першого разу: друг відкриває гру → «🤝 Приєднатися до друга» → вводить код. Далі він заходить кнопкою «Зайти», а твій світ відкривається для нього сам.</div>
    <div class="dim">Або посилання: <code>${link}</code></div>
    ${['localhost', '127.0.0.1', '::1'].includes(location.hostname) ? '<div class="warn">Гра відкрита лише на цьому пристрої. Для кооперативу обом потрібне посилання на опубліковану HTTPS версію гри; localhost-посилання другові не працюватиме.</div>' : ''}
    <div class="dim">Гравців зараз: ${NET.net.count} з 4. Поки друг у світі, гра не стає на паузу.</div>`;
}

// ---------- quality ----------
function applyQuality(key, persist = true) {
  Q = QUALITY[key]; detailQuality(key); settings.quality = key; settings.view = Q.view; if (persist) saveSettings(settings);
  renderer.setPixelRatio(Math.min(devicePixelRatio, Q.pr)); onResize();
  post.gtao.enabled = Q.ao; post.bloom.enabled = Q.bloom;
  const s = game.sun.shadow; if (s.mapSize.x !== Q.shadow) { s.mapSize.set(Q.shadow, Q.shadow); s.map?.dispose(); s.map = null; }
  scene.remove(grassRef.mesh); grassRef.mesh.dispose();
  grassRef.mesh = makeGrass(world, Q, SIZE); scene.add(grassRef.mesh);
  hideList[0] = grassRef.mesh;
  for (const rt of [post.composer.renderTarget1, post.composer.renderTarget2]) if (rt.samples !== Q.msaa) { rt.samples = Q.msaa; rt.dispose(); }
  camera.far = Q.view + 300; camera.updateProjectionMatrix();
  world.updateChunks(game.P.pos.x, game.P.pos.z, Q.view);
}
function onResize() {
  renderer.setSize(innerWidth, innerHeight); post.composer.setPixelRatio(renderer.getPixelRatio()); post.composer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
addEventListener('resize', onResize);
camera.far = Q.view + 300; camera.updateProjectionMatrix();

// ---------- audio: browsers allow sound only after the first click / key ----------
const startAudio = () => { AU.start(); AU.setVolume(settings.musicVol, settings.sfxVol); if (mode === 'menu') AU.setMusic('menu', 0); };
addEventListener('pointerdown', startAudio); addEventListener('keydown', startAudio);
document.addEventListener('click', e => { if (e.target.closest('button')) AU.sfx('ui'); });

// ---------- panels & input ----------
let panel = null; // 'inv' | 'pause' | 'map' | 'help' | 'settings'
const locked = () => document.pointerLockElement === renderer.domElement;
function lock() { if (mode === 'play' && !DEMO) renderer.domElement.requestPointerLock?.()?.catch?.(() => {}); }
function openPanel(p) {
  game.closeBuildRadial?.(false);
  closePanels(true);
  panel = p; game.st.uiOpen = p;
  if (p === 'inv') { $('#inv').style.display = 'flex'; UI.renderInv(true); }
  if (p === 'chest') $('#chest').style.display = 'flex';
  if (p === 'trade') $('#trade').style.display = 'flex';
  if (p === 'portals') $('#portals').style.display = 'flex';
  if (p === 'blue') { $('#blue').style.display = 'flex'; UI.renderBlueprints(PIECES); }
  if (p === 'char') { $('#char').style.display = 'flex'; UI.renderChar(); }
  if (p === 'map') UI.toggleMap(true);
  if (p === 'pause') { $('#pause').style.display = 'flex'; game.setPaused(!NET.net.shared); }
  if (p === 'help') $('#help').style.display = 'flex';
  if (p === 'settings') { $('#settings').style.display = 'flex'; fillSettings(); }
  if (document.pointerLockElement) document.exitPointerLock();
}
function closePanels(keep) {
  game.closeChest?.(); game.closeChest = null;
  ['#inv', '#chest', '#trade', '#portals', '#blue', '#char', '#pause', '#help', '#settings', '#coop'].forEach(s => $(s).style.display = 'none'); UI.toggleMap(false);
  panel = null; game.st.uiOpen = null; game.setPaused(false);
  if (!keep) lock();
}
document.addEventListener('pointerlockchange', () => { if (!locked() && mode === 'play' && !panel && !game.st.dead) openPanel('pause'); });
addEventListener('keydown', e => {
  if (mode !== 'play') return;
  if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if ((panel === 'chest' || panel === 'trade' || panel === 'portals') && (e.code === 'KeyE' || e.code === 'Tab' || e.code === 'Escape')) { closePanels(); return; }
  if (e.code === 'Tab' || e.code === 'KeyI') { panel === 'inv' ? closePanels() : openPanel('inv'); return; }
  if (e.code === 'KeyP') { toggleFull(); return; }
  if (e.code === 'KeyV') { panel === 'blue' ? closePanels() : openPanel('blue'); return; }
  if (e.code === 'KeyK') { panel === 'char' ? closePanels() : openPanel('char'); return; }
  if (e.code === 'Minus') { UI.zoomMini(1.4); return; }
  if (e.code === 'Equal') { UI.zoomMini(1 / 1.4); return; }
  if (e.code === 'KeyM') { panel === 'map' ? closePanels() : openPanel('map'); return; }
  if (e.code === 'KeyH') { panel === 'help' ? closePanels() : openPanel('help'); return; }
  if (e.code === 'Escape' && panel && panel !== 'pause') { closePanels(); return; }
  if (e.code === 'KeyG') { const i = QUALITY_ORDER.indexOf(settings.quality); applyQuality(QUALITY_ORDER[(i + 1) % QUALITY_ORDER.length]); UI.toast('Графіка: ' + Q.n); return; }
  if (e.code === 'F5') { e.preventDefault(); game.saveGame(false); return; }
  if ((e.code === 'Enter' || (e.code === 'KeyT' && !game.st.buildMode)) && !panel && NET.net.active) { e.preventDefault(); openChat(); return; }
  if (panel) return;
  game.onKey(e, true);
});
addEventListener('keyup', e => { if (mode === 'play') game.onKey(e, false); });
renderer.domElement.addEventListener('mousedown', e => { if (mode !== 'play') return; if (!locked() && !panel) lock(); if (!panel) game.onMouseDown(e); });
addEventListener('mouseup', e => mode === 'play' && game.onMouseUp(e));
// camera: pointer lock when the browser allows it; otherwise drag with any mouse button held
addEventListener('mousemove', e => { if (mode !== 'play' || panel) return; if (locked() || e.buttons) game.onMouseMove(e); });
document.addEventListener('pointerlockerror', () => { if (mode === 'play' && !panel) UI.toast('Браузер не дав захопити мишу: клацни по грі ще раз або крути камеру, затиснувши кнопку миші'); });
addEventListener('wheel', e => { if (mode === 'play' && !panel) game.onWheel(e); }, { passive: true });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('blur', () => { if (mode === 'play') game.releaseKeys(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') { game.releaseKeys(); if (!slot.demo) { game.saveGame(true); pushProgress(); } } });
addEventListener('beforeunload', () => { if (mode === 'play' && !slot.demo) game.saveGame(true); });

$('#pause').addEventListener('click', e => {
  const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
  if (a === 'resume') closePanels();
  if (a === 'save') { game.saveGame(false); }
  if (a === 'settings') openPanel('settings');
  if (a === 'help') openPanel('help');
  if (a === 'menu') { game.saveGame(true); pushProgress(); const go = () => location.href = location.pathname; if (NET.net.active) { NET.leave(true); setTimeout(go, 250); } else go(); }
  if (a === 'full') toggleFull();
  if (a === 'coop') { if (slot.demo && !params.get('coopdemo')) return UI.toast('У демо-режимі кооп вимкнено'); startHosting(); }
});
$('#dead button').addEventListener('click', () => { $('#dead').style.display = 'none'; game.respawn(); lock(); });
document.querySelectorAll('.close').forEach(b => b.addEventListener('click', () => mode === 'play' ? closePanels() : (b.closest('.panel').style.display = 'none')));

function fillSettings() {
  const s = $('#settings .inner');
  s.innerHTML = `<h2>Налаштування</h2>
    <label>Якість графіки <select id="setQ">${QUALITY_ORDER.map(k => `<option value="${k}" ${k === settings.quality ? 'selected' : ''}>${QUALITY[k].n}</option>`).join('')}</select></label>
    <label><input type="checkbox" id="setAuto" ${settings.autoQ ? 'checked' : ''}> Автоматично знижувати якість, якщо FPS < 45</label>
    <label>Чутливість миші <input type="range" id="setSens" min=".3" max="2.5" step=".05" value="${settings.sens}"></label>
    <label>Поле зору (FOV) <input type="range" id="setFov" min="50" max="90" step="1" value="${settings.fov}"></label>
    <label>Музика <input type="range" id="setMus" min="0" max="1" step=".05" value="${settings.musicVol}"></label>
    <label>Звуки <input type="range" id="setSfx" min="0" max="1" step=".05" value="${settings.sfxVol}"></label>
    <label><input type="checkbox" id="setFps" ${settings.showFps ? 'checked' : ''}> Показувати FPS</label>
    <label><input type="checkbox" id="setSaga" ${settings.saga !== false ? 'checked' : ''}> Показувати сагу (репліки й цілі сюжету)</label>
    <label>Обмеження FPS <select id="setCap">${[[30, '30'], [60, '60'], [120, '120'], [0, 'Без обмеження']].map(([v, n]) => `<option value="${v}" ${settings.fpsCap === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <h3 style="margin:14px 0 4px">🧔 Зовнішність героя</h3>
    <label>Шкіра <select id="lkSkin">${LOOK.skinN.map((n, i) => `<option value="${i}" ${settings.look.skin === i ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <label>Волосся й борода <select id="lkHair">${LOOK.hairN.map((n, i) => `<option value="${i}" ${settings.look.hair === i ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <label>Туніка <select id="lkTunic">${LOOK.tunicN.map((n, i) => `<option value="${i}" ${settings.look.tunic === i ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <label><input type="checkbox" id="lkHelm" ${settings.look.helm !== false ? 'checked' : ''}> Рогатий шолом</label>
    <label><input type="checkbox" id="lkBeard" ${settings.look.beard !== false ? 'checked' : ''}> Борода</label>
    <div class="row"><button data-back>Готово</button></div>`;
  s.querySelector('#setQ').onchange = e => applyQuality(e.target.value);
  s.querySelector('#setAuto').onchange = e => { settings.autoQ = e.target.checked; saveSettings(settings); };
  s.querySelector('#setSens').oninput = e => { settings.sens = +e.target.value; saveSettings(settings); };
  s.querySelector('#setFov').oninput = e => { settings.fov = +e.target.value; camera.fov = settings.fov; camera.updateProjectionMatrix(); saveSettings(settings); };
  s.querySelector('#setMus').oninput = e => { settings.musicVol = +e.target.value; AU.setVolume(settings.musicVol, settings.sfxVol); saveSettings(settings); };
  s.querySelector('#setSfx').oninput = e => { settings.sfxVol = +e.target.value; AU.setVolume(settings.musicVol, settings.sfxVol); saveSettings(settings); };
  s.querySelector('#setFps').onchange = e => { settings.showFps = e.target.checked; $('#fps').style.display = settings.showFps ? '' : 'none'; saveSettings(settings); };
  s.querySelector('#setSaga').onchange = e => { settings.saga = e.target.checked; saveSettings(settings); };
  s.querySelector('#setCap').onchange = e => { settings.fpsCap = +e.target.value; saveSettings(settings); };
  const setLook = (k, v) => { settings.look[k] = v; saveSettings(settings); refreshLook(); };
  s.querySelector('#lkSkin').onchange = e => setLook('skin', +e.target.value);
  s.querySelector('#lkHair').onchange = e => setLook('hair', +e.target.value);
  s.querySelector('#lkTunic').onchange = e => setLook('tunic', +e.target.value);
  s.querySelector('#lkHelm').onchange = e => setLook('helm', e.target.checked);
  s.querySelector('#lkBeard').onchange = e => setLook('beard', e.target.checked);
  s.querySelector('[data-back]').onclick = () => mode === 'play' ? openPanel('pause') : ($('#settings').style.display = 'none');
}

// ---------- main menu ----------
function fmtTime(s) { const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h ? `${h} год ${m} хв` : `${m} хв`; }
function renderMenu() {
  const slots = listSlots();
  $('#menu .slots').innerHTML = slots.length ? slots.map(s => `
    <div class="slotc" data-id="${s.id}">
      <div class="sn">${s.name}</div>
      <div class="sm">День ${s.day} · ${DIFFS[s.diff]?.n || s.diff} · босів ${s.bosses}/5 · ${fmtTime(s.playTime)}</div>
      <div class="sm dim">Сід ${s.seed} · ${new Date(s.updated).toLocaleString('uk-UA')}</div>
      <div class="sa">${s.join ? '<button data-join>🤝 Зайти</button><button data-play title="Грати самому у своїй копії світу">Сам</button>' : '<button data-play>Грати</button>'}<button data-exp title="Експорт у файл">⤓</button><button data-del title="Видалити">✕</button></div>
    </div>`).join('') : '<div class="dim">Ще немає збережених світів — створи новий!</div>';
  $('#btnContinue').style.display = slots.length ? '' : 'none'; $('#btnContinue').textContent = slots[0]?.join ? `▶ Зайти: ${slots[0].name.replace('🤝 ', '')}` : '▶ Продовжити';
}
function showMenu() {
  $('#menu').style.display = 'flex'; $('#hud').style.display = 'none';
  renderMenu();
  $('#diffs').innerHTML = Object.entries(DIFFS).map(([k, d]) => `<label class="diff"><input type="radio" name="diff" value="${k}" ${k === 'normal' ? 'checked' : ''}><div><b>${d.n}</b><small>${d.d}</small></div></label>`).join('');
  $('#nSeed').value = Math.floor(Math.random() * 1e9);
  $('#dayLens').innerHTML = Object.entries(DAY_PRESETS).map(([k, d]) => `<label class="diff"><input type="radio" name="dayLen" value="${k}" ${k === 'normal' ? 'checked' : ''}><div><b>${d.n}</b><small>${d.d}</small></div></label>`).join('');
}
$('#menu').addEventListener('click', e => {
  const c = e.target.closest('.slotc');
  if (c && e.target.closest('[data-play]')) location.search = '?play=' + c.dataset.id;
  if (c && e.target.closest('[data-join]')) location.search = '?join=' + listSlots().find(s => s.id === c.dataset.id).join;
  if (c && e.target.closest('[data-exp]')) exportSlot(c.dataset.id);
  if (c && e.target.closest('[data-del]') && confirm('Видалити цей світ назавжди?')) { deleteSlot(c.dataset.id); renderMenu(); }
});
$('#btnContinue').onclick = () => { const s = listSlots()[0]; if (s) location.search = s.join ? '?join=' + s.join : '?play=' + s.id; };
$('#btnNew').onclick = () => { $('#newWorld').style.display = 'flex'; };
$('#btnCreate').onclick = () => {
  const name = $('#nName').value.trim() || 'Мій світ';
  const seed = seedOf($('#nSeed').value.trim() || Date.now());
  const diff = document.querySelector('input[name=diff]:checked').value;
  const dayLen = document.querySelector('input[name=dayLen]:checked')?.value || 'normal';
  const s = newSlot({ name, seed, diff, dayLen });
  location.search = '?play=' + s.id;
};
$('#btnRandSeed').onclick = () => $('#nSeed').value = Math.floor(Math.random() * 1e9);
$('#btnImport').onclick = () => $('#importFile').click();
$('#importFile').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { await importFile(f); renderMenu(); UI.toast('Світ імпортовано'); } catch (err) { alert(err.message); } };
$('#btnSettings').onclick = () => { $('#settings').style.display = 'flex'; fillSettings(); };
$('#btnJoin').onclick = () => { $('#joinName').value = settings.playerName || ''; $('#join').style.display = 'flex'; $('#joinCode').focus(); };
$('#btnJoinGo').onclick = () => {
  const code = $('#joinCode').value.trim().toUpperCase().replace(/[^A-Z0-9]/g, ''), name = $('#joinName').value.trim().slice(0, 20);
  if (code.length !== 4) return alert('Код складається з 4 символів, наприклад K7P2');
  if (name) { settings.playerName = name; saveSettings(settings); }
  location.search = '?join=' + code;
};
$('#nPlayer').value = settings.playerName || '';
$('#nPlayer').onchange = e => { settings.playerName = e.target.value.trim().slice(0, 20); saveSettings(settings); };
$('#btnHelp').onclick = () => $('#help').style.display = 'flex';
$('#btnFull').onclick = () => toggleFull();
// fullscreen: hides browser tabs/toolbars; pointer lock is re-acquired on the next click
function toggleFull() {
  if (document.fullscreenElement) document.exitFullscreen?.();
  else document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(() => { if (mode === 'play' && panel === 'pause') closePanels(); }).catch(() => UI.toast('Браузер не дозволив повний екран — натисни Ctrl+Cmd+F'));
}

// ---------- demo setups (for screenshots) ----------
function findBiomeSpot(b, minH = 2) {
  let best = null;
  for (let r = 0; r < 4000; r++) {
    const a = r * 2.39996, d = 40 + r * .16, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (Math.abs(x) > 640 || Math.abs(z) > 640) continue;
    if (world.biomeAt(x, z) === b && world.groundY(x, z) > minH && world.slopeAt(x, z) < .35) { best = { x, z }; if (r > 60) break; }
  }
  return best || { x: 0, z: 0 };
}
function demoSetup() {
  const g = game, P = g.P;
  const owned = ['club', 'axe', 'pick1', 'sword_fe', 'shield_wood', 'armor_fe'];
  owned.forEach(o => g.st.owned.add(o)); Object.assign(g.st.equip, { weapon: 'sword_fe', shield: null, armor: null }); g.equip('shield_wood'); g.equip('sword_fe');
  Object.assign(g.st.inv, { wood: 500, stone: 700, berries: 9, mushroom: 5, cooked: 6, leather: 12, tusk: 2, copper: 14, iron: 9 });
  g.st.foods = [{ id: 'cooked', left: 500 }, { id: 'berries', left: 200 }];
  P.hp = g.maxHp(); P.st = g.maxSt();
  g.st.bosses.add('b1'); g.st.tips = new Set(['start', 'night', 'build', 'block', 'food', 'tusk', 'rested', 'biome1', 'biome2', 'biome3', 'biome4', 'bench', 'altar', 'cold', 'poison', 'boss', 'raid']);
  g.st.discovered.add('b1'); g.st.discovered.add('b2');
  const px = +params.get('x') || 0, pz = +params.get('z') || 0;
  let spot = { x: px, z: pz };
  const kind = DEMO;
  if (/^biome\d$/.test(kind)) spot = findBiomeSpot(+kind[5]);
  P.pos.set(spot.x, world.groundY(spot.x, spot.z), spot.z);
  g.cam.yaw = +(params.get('yaw') ?? .6); g.cam.pitch = +(params.get('pitch') ?? .18); g.cam.dist = +(params.get('dist') ?? 7);
  g.st.t = +(params.get('t') ?? (kind === 'night' ? .9 : kind === 'dusk' ? .73 : .36));
  for (let i = 0; i < 16; i++) g.explored()[i * 128 + 60] = 1;
  if (kind === 'build' || kind === 'night' || kind === 'inv' || kind === 'raid') {
    // a small house with stone base, roof, fire and bench
    const fx0 = -Math.sin(g.cam.yaw), fz0 = -Math.cos(g.cam.yaw), hd = +(params.get('hd') ?? 13);
    const bx = Math.round((P.pos.x + fx0 * hd) / 2) * 2, bz = Math.round((P.pos.z + fz0 * hd) / 2) * 2;
    const gy = Math.max(...[-3, -1, 1, 3].flatMap(i => [-3, -1, 1, 3].map(j => world.groundY(bx + i, bz + j)))) - .05;
    const b = g.builder;
    for (const i of [-1, 1]) for (const j of [-1, 1]) b.add('floor', bx + i, gy, bz + j, 0);
    for (const i of [-1, 1]) { b.add(i < 0 ? 'door' : 'wall', bx + i, gy + .2, bz - 2, 0); b.add(i < 0 ? 'window' : 'wall', bx + i, gy + .2, bz + 2, 0); b.add('wall', bx - 2, gy + .2, bz + i, Math.PI / 2); b.add(i < 0 ? 'wall' : 'window', bx + 2, gy + .2, bz + i, Math.PI / 2); }
    for (const i of [-1, 1]) { b.add('roof', bx + i, gy + 2.2, bz - 1, Math.PI); b.add('roof', bx + i, gy + 2.2, bz + 1, 0); }
    for (const i of [-1, 1]) b.add('beam', bx + i, gy + 2.2, bz - 2, 0);
    b.add('bed', bx + 1, gy + .2, bz + 1, Math.PI / 2);
    b.add('bench', bx - 1, gy + .2, bz + 1.2, 0);
    const fx = Math.round(P.pos.x + fx0 * 6 + fz0 * 3), fz = Math.round(P.pos.z + fz0 * 6 - fx0 * 3); b.add('fire', fx, world.groundY(fx, fz), fz, 0);
    b.add('torch', bx + 3, world.groundY(bx + 3, bz - 3), bz - 3, 0); b.add('torch', bx - 3, world.groundY(bx - 3, bz + 3), bz + 3, 0);
    b.add('pillar', bx + 6, world.groundY(bx + 6, bz), bz, 0); b.add('pillar', bx + 6, world.groundY(bx + 6, bz) + 2, bz, 0); b.add('beam', bx + 7, world.groundY(bx + 6, bz) + 3.8, bz, 0);
    b.solve();
    if (kind === 'build') { g.st.buildMode = true; g.builder.setIntegrityView(true); g.st.pieceIdx = 1; }
    if (kind === 'night' || kind === 'raid') { for (let i = 0; i < 4; i++) { const ex = P.pos.x + fx0 * (9 + i) - fz0 * (6 - i * 4), ez = P.pos.z + fz0 * (9 + i) + fx0 * (6 - i * 4); const e = g.spawnEnemy('shade', ex, ez, { stars: i === 1 ? 1 : 0 }); e.aggro = true; } }
  }
  if (kind === 'boss' || kind === 'boss2' || kind === 'boss5') {
    const idx = kind === 'boss' ? 0 : kind === 'boss2' ? 1 : 4;
    const alt = g.altars.find(a => a.boss === BOSSES[idx].id);
    P.pos.set(alt.x + 14, world.groundY(alt.x + 14, alt.z + 3), alt.z + 3);
    for (const k in alt.def.offer) g.give(k, alt.def.offer[k], true);
    g.summonBoss(alt);
  }
  if (kind === 'dungeon') { const sv = g.sites.find(x => x.kind === 'dungeon'); g.enterDungeon(sv); }
  if (kind === 'ruin') { const sv = g.sites.find(x => x.kind === 'ruin'); P.pos.set(sv.x + 7, world.groundY(sv.x + 7, sv.z + 4), sv.z + 4); g.cam.yaw = Math.atan2(7, 4); }
  if (kind === 'hut') {
    const fx0 = -Math.sin(g.cam.yaw), fz0 = -Math.cos(g.cam.yaw);
    const cx = Math.round((P.pos.x + fx0 * 9) / 2) * 2, cz = Math.round((P.pos.z + fz0 * 9) / 2) * 2;
    const cy = Math.max(...[-2, 0, 2].flatMap(u => [-2, 0, 2].map(v => world.groundY(cx + u, cz + v)))) - .05;
    import('./build.js').then(({ hutParts }) => { for (const q of hutParts(cx, cy, cz, 1)) g.builder.add(q.id, q.x, q.y, q.z, q.rot); g.builder.add('bed', cx + 1, cy + .2, cz + 1, 0); g.builder.add('chest', cx - 1, cy + .2, cz + 1.3, 0); g.builder.add('fence', cx + 4, world.groundY(cx + 4, cz - 3), cz - 3, Math.PI / 2); g.builder.add('fence', cx + 4, world.groundY(cx + 4, cz - 1), cz - 1, Math.PI / 2); g.builder.add('table', cx - 3.5, world.groundY(cx - 3.5, cz - 4), cz - 4, 0); g.builder.add('fire', cx + 1, world.groundY(cx + 1, cz - 5), cz - 5, 0); g.builder.solve(); });
    g.st.spawn = { x: cx + 1, z: cz + 1 };
  }
  if (kind === 'houses') {
    import('./build.js').then(({ prefabParts }) => {
      const fx0 = -Math.sin(g.cam.yaw), fz0 = -Math.cos(g.cam.yaw), rx = -fz0, rz = fx0;
      const list = (params.get('which') || 'house6,longhouse,house2,barn').split(',');
      list.forEach((id, k) => {
        const off = (k - (list.length - 1) / 2) * 15, cx = Math.round(P.pos.x + fx0 * 22 + rx * off) + 1, cz = Math.round(P.pos.z + fz0 * 22 + rz * off) + 1;
        const cy = Math.max(...[-4, 0, 4].flatMap(u => [-5, 0, 5].map(v => world.groundY(cx + u, cz + v)))) - .05;
        for (const r of world.query(cx, cz, 8, [])) if (Math.hypot(r.x - cx, r.z - cz) < 7.5) world.hideRes(r);
        for (const q of prefabParts(id, cx, cy, cz, 2, (x, z) => world.groundY(x, z))) g.builder.add(q.id, q.x, q.y, q.z, q.rot);
      });
      g.builder.solve();
    });
  }
  if (kind === 'enemies') {
    const types = ['deer', 'boar', 'spider', 'skeleton', 'slime', 'drowned', 'frog', 'icewolf', 'golem', 'savage', 'shaman', 'beetle', 'mossgiant'];
    types.forEach((t, i) => { const x = P.pos.x - 18 + (i % 7) * 6, z = P.pos.z - 14 - Math.floor(i / 7) * 8; const e = g.spawnEnemy(t, x, z, { stars: 0 }); e.g.rotation.y = .4; e.def = { ...e.def, speed: 0, beh: 'passive' }; });
  }
}

// ---------- loop ----------
const clock = new THREE.Clock();
let lastSim = performance.now();
let fpsAcc = 0, fpsN = 0, fpsT = 0, lowT = 0, menuA = 0;
settings.fpsCap ??= 60;
let capAcc = 0, capLast = performance.now();
function simulate(dt) {
  lastSim = performance.now();
  const gdt = game.scaleDt(dt), P = game.P, wait = mode === 'play' && $('#clickToPlay').style.display === 'flex' && [P.hp, P.st]; // not in yet: don't freeze, drown or starve
  try { NET.update(dt, game); } catch (e) { crash(e, 'network'); }
  try { if (DEMO) { const t = game.st.t; game.update(gdt); game.st.t = t; } else game.update(gdt); } catch (e) { crash(e, 'update'); }
  if (wait && !game.st.dead) [P.hp, P.st] = wait;
  try { game.updateVisuals(gdt); } catch (e) { crash(e, 'visuals'); }
}
// Browsers stop requestAnimationFrame in a hidden or covered window. In co-op that would freeze the enemies, the time
// and our hero for everybody, so a worker timer (not throttled) keeps the world running, just without drawing.
if (mode === 'play' && !DEMO) {
  const src = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 50)'], { type: 'text/javascript' }));
  new Worker(src).onmessage = () => {
    if (!NET.net.shared) return;
    let late = (performance.now() - lastSim) / 1000; if (late < .15 && !document.hidden || late < .04) return;
    for (late = Math.min(late, .5); late > .001; late -= .05) simulate(Math.min(late, .05));
    clock.getDelta();
  };
}
function frame() {
  requestAnimationFrame(frame);
  // FPS cap: skip display refreshes until enough time has passed (saves battery and heat)
  if (settings.fpsCap) { const now = performance.now(); capAcc += now - capLast; capLast = now; const step = 1000 / settings.fpsCap; if (capAcc < step - 1) return; capAcc = Math.min(capAcc - step, step); }
  const dt = Math.min(clock.getDelta(), 1 / 20);
  if (mode === 'menu') {
    game.st.t = .3 + Math.sin(performance.now() / 60000) * .02;
    game.updateVisuals(dt);
    menuA += dt * .03;
    camera.position.set(Math.sin(menuA) * 55, world.groundY(0, 0) + 16, Math.cos(menuA) * 55);
    camera.lookAt(0, world.groundY(0, 0) + 4, 0);
    sky.mesh.position.copy(camera.position);
  } else {
    simulate(dt);
    if (panel === 'inv') UI.renderInv();
    const hint = !DEMO && !panel && !locked() && !game.st.dead && $('#clickToPlay').style.display !== 'flex'; if ($('#lockHint')._v !== hint) { $('#lockHint')._v = hint; $('#lockHint').style.opacity = hint ? 1 : 0; }
  }
  renderer.shadowMap.needsUpdate = (frameN++ % Q.shadowEvery) === 0; // shadows don't need a full redraw every frame
  post.composer.render(dt);
  // fps + auto quality
  fpsAcc += dt; fpsN++; fpsT += dt;
  if (fpsT >= 1) {
    const f = Math.round(fpsN / fpsAcc); UI.fps(f, Q.n); if (params.get('bench')) console.log('FPS', f, Q.n, renderer.info.render.calls, renderer.info.render.triangles); fpsAcc = 0; fpsN = 0; fpsT = 0;
    if (settings.autoQ && mode === 'play' && !DEMO && !document.hidden) {
      lowT = f < 45 ? lowT + 1 : 0;
      const i = QUALITY_ORDER.indexOf(settings.quality);
      if (lowT >= 4 && i > 0) { applyQuality(QUALITY_ORDER[i - 1]); UI.toast(`FPS низький — якість знижено до «${Q.n}»`); lowT = 0; }
    }
  }
}

$('#fps').style.display = settings.showFps ? '' : 'none';
$('#loading').style.display = 'none';
if (mode === 'menu') { showMenu(); if (DEMO === 'menu') { /* screenshot */ } }
else {
  $('#hud').style.display = 'block';
  if (DEMO) { demoSetup(); if (DEMO === 'inv') openPanel('inv'); if (DEMO === 'blue') openPanel('blue'); if (DEMO === 'bigmap') { openPanel('map'); setTimeout(() => { document.querySelector('[data-mz=me]').click(); document.querySelector('[data-mz=in]').click(); }, 300); } if (DEMO === 'char') { Object.assign(game.st.hero, { lvl: 6, xp: 70, points: 2 }); Object.assign(game.st.talents, { str: 2, hp: 2, gath: 1 }); for (const [k, v] of Object.entries({ combat: 14, wood: 22, mine: 6, block: 9, run: 17, swim: 4, jump: 8, build: 12 })) game.st.skills[k] = { lvl: v, xp: v * 1.3 }; openPanel('char'); } if (DEMO === 'map') { for (let i = 0; i < 128 * 128; i++) game.explored()[i] = Math.hypot((i % 128) - 64, Math.floor(i / 128) - 64) < 30 ? 1 : 0; game.update(.016); game.updateVisuals(.016); openPanel('map'); } }
  else { $('#clickToPlay').style.display = 'flex'; game.P.iframes = 1e9; $('#clickToPlay').onclick = () => { $('#clickToPlay').style.display = 'none'; game.P.iframes = 4; lock(); }; } // nobody hurts you until you are in
  world.updateChunks(game.P.pos.x, game.P.pos.z, Q.view);
}
if (hello) { wireNet(); game.netApplyEmpty(hello.world?.empty); }
if (hello && !hello.prog?.player) { const P = game.P, x = hello.x + 2, z = hello.z + 2; P.pos.set(x, world.groundY(x, z) + .2, z); P.vel.set(0, 0, 0); world.updateChunks(x, z, Q.view); updateCoopChip(); }
if (hello) { updateCoopChip(); UI.banner(`🤝 Ти в світі гравця ${hello.hostName}`, hello.prog ? 'Прогрес твого героя збережено в цьому світі · Enter — чат' : 'Enter або T — чат · Esc — меню', '#7fd8ff'); }
if (hello?.renamed) UI.toast(`Таке ім'я вже є у світі, тож ти тут «${hello.yourName}»`, 'gold');
if (mode === 'play' && !hello && !slot.demo && slot.coopCode) startHosting(true); // friends have been here before: open the room by itself
window.NET = NET;
window.game = { game, world, scene, camera, renderer, post, applyQuality, U, AU };
frame();
