// Core gameplay: player, combat, enemies, bosses, survival, building glue, environment, saving.
import * as THREE from 'three';
import { DET } from './detail.js';
import { HOMES, homeFor, gritOf, GRIP, GRIP_EASY, SETS, setOf, temperedOf, MATE, guardAt, LORE, TROPHY_OF, FOOD_K, planTier, ISLE_BOSSES, SIGN_MOVES, STONES, SECRETS, RUNE_DUST, speedAt, amuAt, gearStat, ITEM_INFO, PINS, PIN_MAX, PACK_KIN, COWARDS, SMELT, SMELT_T, SMELT_FUEL, SMELT_CAP, DTYPE, dtypeOf, RESIST, RAGE, TUNE, TRICK, SAPLINGS, TREE_DAYS, wtype, gearOf, gearKey, dmgAt, armorAt, blockAt, chopAt, upgCost, scrapOf, runeable, RUNES, ACHIEVEMENTS, wcat, wscore, SKILLS, TALENTS, TALENT_MAX, DAY_PRESETS, BIOMES, ITEMS, FOODS, EQUIP, RECIPES, STATION_NAMES, PIECES, RES, ENEMIES, SPAWNS, TIER_ENEMIES, BOSSES, POWERS, DIFFS, ALL_BOSSES, LINES, lineOf, CHAMPIONS } from './config.js';
import { clamp, lerp, S, angDiff, rand, pick, weighted } from './noise.js';
import { createTactics } from './tactics.js';
import { makePlayerModel, gearModel, dressPlayer, animatePlayer, makeCreature, animateCreature, animateDeath, CLIPS, updateSerpentTrail, makeAltar, makeGrave, makeTrophy } from './actors.js';
import { createBuilder, prefabParts, PREFABS, pieceThumb } from './build.js';
import { setKinds, createBarrows, kindOf, barrowName } from './barrows.js';
import { LOOK } from './crypt.js';
import { generateSites, buildSiteMesh, buildDungeon, rollLoot, PLACES, RUIN_PLACES, makeChest, openChestAnim, WALL_H, STYLE_NAMES, ROOM_ROLES, TWISTS, twistOf, dungeonFloors } from './dungeon.js';
import { mulberry } from './noise.js';
import { createIslands, makeBoat, BOATS } from './islands.js';
import { animateBoat } from './ships.js';
import { createSea } from './sea.js';
import { createTale } from './tale.js';
import { U } from './gfx.js';
import * as UI from './ui.js';
import * as AU from './audio.js';
import { createWild } from './wild.js';
import { createSiege } from './siege.js';
import { createHerd, TROUGH_MAX } from './herd.js';
import { createScenery } from './scenery.js';
import { choose } from './dialog.js';
import { STORY, STORY_PROLOGUE, storyContext } from './story.js';
import { RARE, runePrice, STOCK, RESTOCK, GOODS, TRAIN, TRAIN_COST, BLESS, BLESS_T, blessPrice } from './shop.js';
import { HALF, SIZE, WATER } from './world.js';
import { createWays } from './ways.js';
import { saveSlot, packBits, unpackBits } from './save.js';
import { Track } from './net.js';

const V3 = THREE.Vector3;
const ORE_NAMES = { ore_cu: 'мідна руда', ore_fe: 'залізна руда', ore_ag: 'срібна руда', ore_ob: 'обсидіан', ore_au: 'золота руда', crystal: 'кристали' };
const WEATHER = {
  clear: { i: '☀️', n: 'Ясно', p: null, a: 0, fog: 1, cloud: .3, wind: 1 },
  rain: { i: '🌧️', n: 'Дощ', p: 'rain', a: .45, fog: 1.3, cloud: .85, wind: 1.4, dark: .25 },
  storm: { i: '⛈️', n: 'Гроза! Сховайся під дах', p: 'rain', a: .7, fog: 1.7, cloud: .98, wind: 2.6, dark: .5 },
  fog: { i: '🌫️', n: 'Густий туман', p: null, a: 0, fog: 3.5, cloud: .7, wind: .5, dark: .15 },
  snow: { i: '🌨️', n: 'Сніг', p: 'snow', a: .85, fog: 1.4, cloud: .8, wind: 1.2, dark: .2 },
  blizzard: { i: '❄️', n: 'Хуртовина — холодно й повільно!', p: 'snow', a: 1, fog: 3.2, cloud: .95, wind: 3, dark: .4 },
  ash: { i: '🌋', n: 'Попелопад', p: 'ash', a: .85, fog: 1.3, cloud: .6, wind: 1, dark: .1 },
};
const WX_BIOME = { 0: [['clear', 6], ['rain', 2.5], ['storm', 1], ['fog', .6]], 1: [['clear', 4], ['fog', 3], ['rain', 2.5], ['storm', .6]], 2: [['rain', 5], ['fog', 4], ['storm', 1.5], ['clear', 1]], 3: [['snow', 5], ['blizzard', 2.5], ['clear', 2]], 4: [['ash', 6], ['clear', 2], ['storm', 1]] };
const ORE_COL = { ore_cu: '#e8935a', ore_fe: '#9a6a4a', ore_ag: '#eef2f7', ore_ob: '#b07ae0', ore_au: '#ffcf4a', crystal: '#9fe8ff' };
const SWIM = -1.3, EXPN = 128;
const CHEST_SLOTS = 20; // kinds of items in one chest; the amount of each kind is not limited
const WEAPON_ORDER = ['fists', 'club', 'club_stone', 'axe', 'axe_cu', 'axe_fe', 'axe_guard', 'axe_frost', 'bow', 'bow_fe', 'rod', 'sword_bone', 'sword_venom', 'sword_flame', 'pick1', 'pick2', 'pick3', 'pick4', 'sword_cu', 'sword_fe', 'sword_ag', 'sword_ob'];
const TIPS = { // only what one cannot play without; everything else is in the help (H)
  start: 'Збери гілки й камінці (E), потім верстак (B).',
  bench: 'Tab — ремесло. B — будувати.',
  night: 'Тіньові вовки бояться вогню.',
  cold: 'Холодно: потрібен плащ або вогонь.',
  boss: 'Нова руна: G.',
  block: 'V — блок. Підніми його перед самим ударом, і ворог відкриється.',
  build: 'Q — усі деталі. Z — скасувати, X — прибрати.',
};

const cleanName = s => String(s || 'Друг').replace(/[<>&"]/g, '').slice(0, 20) || 'Друг';
// a map mark from a save or from a friend: only known icons, real numbers and short names
function cleanPin(q) {
  if (!q || !Object.hasOwn(PINS, q.k) || !Number.isFinite(q.x) || !Number.isFinite(q.z)) return null;
  return { id: String(q.id || '').slice(0, 24) || Math.random().toString(36).slice(2, 10), k: q.k, x: Math.round(q.x), z: Math.round(q.z), n: String(q.n ?? '').replace(/[<>&"]/g, '').slice(0, 24), d: q.d ? 1 : 0 };
}
export function createGame(ctx) {
  const { renderer, scene, camera, world, post, sky, water, weather, grassRef, settings, slot } = ctx;
  const diff = DIFFS[slot.diff] || DIFFS.normal;
  const dayP = DAY_PRESETS[slot.dayLen] || DAY_PRESETS.normal;
  const timeRate = () => sunElev > -.05 ? .52 / dayP.day : .48 / dayP.night; // fraction of the cycle per second
  let duskWarned = -1, eHoldT = 0;
  const builder = createBuilder({ scene, world });
  let D = null; // active underground dungeon (null = on the surface)
  const gY = (x, z) => D ? 0 : world.groundY(x, z);

  // ---------- lights ----------
  const hemi = new THREE.HemisphereLight(0xc0d6fa, 0x3a4a2a, .6); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe6c1, 2.4);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 1, far: 360 });
  sun.shadow.bias = -.0003; sun.shadow.normalBias = .05;
  scene.add(sun, sun.target);
  const lightPool = [0, 1, 2, 3].map(() => { const l = new THREE.PointLight(0xff9a40, 0, 20, 1.5); scene.add(l); return l; });

  // ---------- state ----------
  const st = {
    t: slot.t ?? .3, day: slot.day ?? 1, playTime: slot.playTime || 0,
    inv: Object.assign({}, slot.inv || {}), owned: new Set((slot.owned || ['fists']).filter(id => EQUIP[id])),
    equip: Object.assign({ weapon: 'fists', shield: null, armor: null, cloak: null, boots: null, amulet: null, amulet2: null, back: null }, slot.equip || {}), // back: the bow worn instead of a shield
    foods: (slot.foods || []).slice(), bosses: new Set(slot.bosses || []), powers: (slot.powers || []).slice(), activePower: slot.activePower || null, powerCd: slot.powerCd || 0,
    status: { rested: slot.rested || 0, poison: 0, burn: 0, slow: 0, wet: 0, cold: false, hungry: (slot.foodlessT || 0) >= 120, power: null },
    foodlessT: Math.max(0, Number(slot.foodlessT) || 0),
    spawn: slot.spawn || null, graves: (slot.graves || []).map(g => ({ ...g })), tips: new Set(slot.tips || []),
    explored: unpackBits(slot.explored, EXPN * EXPN), discovered: new Set(slot.discovered || []), victory: !!slot.victory,
    buildMode: false, pieceIdx: 0, rotIdx: 0, dead: false, paused: false, uiOpen: null,
    skills: Object.assign(Object.fromEntries(Object.keys(SKILLS).map(k => [k, { lvl: 1, xp: 0 }])), slot.skills || {}),
    hero: Object.assign({ lvl: 1, xp: 0, points: 0 }, slot.hero || {}), talents: Object.assign(Object.fromEntries(Object.keys(TALENTS).map(k => [k, 0])), slot.talents || {}),
    daily: slot.daily || null, blood: false,
    cleared: new Set(slot.cleared || []), waypoint: slot.waypoint || null, pins: (slot.pins || []).map(cleanPin).filter(Boolean), ores: new Set(slot.ores || []),
    quest: slot.quest || 0, story: Number.isInteger(slot.story) ? clamp(slot.story, 0, STORY.length) : 0, storyIntro: !!slot.storyIntro, flags: Object.assign({}, slot.flags || {}), stats: Object.assign({ trees: 0, kills: 0, built: 0, chests: 0, fish: 0, pets: 0, comps: 0, cooked: 0, portals: 0, islands: 0, camps: 0, storms: 0 }, slot.stats || {}),
    upg: Object.assign({}, slot.upg || {}), ach: new Set(slot.ach || []), wx: slot.wx || null, chests: Object.assign({}, slot.chests || {}), sitesSeen: new Set(slot.sitesSeen || []),
  };
  let storyReady = Number.isInteger(slot.story);
  const P = {
    obj: makePlayerModel(), pos: new V3(0, 0, 0), vel: new V3(), facing: 0, onGround: false, hp: 25, st: 50, phase: 0,
    swingT: 0, swingDur: .45, hitPending: 0, combo: 0, blocking: false, guardAt: -9, guardOff: -9, rollT: 0, rollDir: new V3(), iframes: 0,
    stDelay: 0, exhausted: false, knock: new V3(), restT: 0, biome: 0, lastBiome: -1, swimming: false, shake: 0,
  };
  scene.add(P.obj);
  const cam = { yaw: 0, pitch: .3, dist: 7 };
  const keys = {};
  // take a model out of the world and free its geometry on the graphics card (each creature and barrow has its own)
  const drop = g => { scene.remove(g); g.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); if (o.isInstancedMesh && o.parent === g) o.dispose(); }); };
  const enemies = [], projectiles = [], fx = [], parts = [], falling = [], telegraphs = [];
  let boss = null, raid = null, raidG = null /* the host's raid as a guest sees it */, wasNight = false, sleeping = 0;

  // ================= CO-OP: shared world =================
  // The host owns the world: it runs every enemy and boss, and everyone's changes (trees, buildings, chests) are
  // broadcast and kept in the host's save. Guests mirror the host's enemies and send their hits to the host.
  const NW = { role: null, eid: 0, applying: false, lastRM: false, B: null,
    send: () => {}, host: () => {}, guests: () => {}, to: () => {}, players: () => [], hostSpace: () => 'surface',
    remoteMode: () => NW.role === 'guest' && NW.hostSpace() === mySpace() };
  const mySpace = () => D ? `${D.site.id}:${D.floor}:${D.heat}` : 'surface';
  const RAID_END = { dawn: 'Світанок: набіг відступив', away: '⚔️ На базі нікого немає: вороги розійшлися', gone: '⚔️ Вороги відступили' };
  const RAID_SOON = '🌲 З лісу чути роги: цієї ночі чекай набігу на базу';
  // short announcements the host sends to friends (sent as a key, the text is put together on their side)
  const NOTES = {
    raid: a => { raidG = { left: +a?.s || 60, dir: +a?.dir || 0, tier: (+a?.b || 0) + 1 }; raidBanner(+a?.b || 0, raidG.left, raidG.dir); },
    raidwave: () => { if (raidG) raidG.left = 0; UI.toast('⚔️ Хвиля ворогів пішла на базу!'); },
    raidwon: n => { raidG = null; const c = clamp(Math.round(+n) || 0, 0, 200); UI.banner('Набіг відбито!', `База вистояла · +${c} 🪙`, '#8fe39a'); give('coin', c, true); },
    raidoff: () => { raidG = null; UI.banner('🕊️ Набігу не буде', 'Вороги взяли монети й повернули назад', '#8fe39a'); },
    raidend: why => { raidG = null; UI.toast(RAID_END[why] || RAID_END.dawn); },
    rage: id => { const b = ALL_BOSSES.find(x => x.id === id); if (b) { UI.banner(b.n, RAGE[id].n, '#ff7a5e'); AU.sfx('roar', { vol: .8 }); } },
    raidsoon: () => UI.toast(RAID_SOON, 'gold'),
    move: id => { const b = ALL_BOSSES.find(x => x.id === id); if (b && SIGN_MOVES[id]) { UI.banner(b.n, SIGN_MOVES[id].n, '#ffb35a'); AU.sfx('roar', { vol: .6, pitch: 1.2 }); } },
    land: a => wild.landHere(a || {}), landend: a => wild.landOver(a || {}), siege: k => siege.news(String(k)),
    champion: b => { const c = CHAMPIONS.find(x => x.id === b); if (c) UI.banner(`💀 ${c.n} вийшов на полювання`, 'Сильний чемпіон біому шукає вас', '#ff9d7a'); },
    trader: () => UI.toast('🧺 Неподалік з\'явився мандрівний торговець', 'gold'),
    camp: () => UI.toast('⚔️ Розвідка: неподалік табір ворогів зі скарбом — позначено ⚔️', 'gold'),
    meteor: () => UI.toast('☄️ Дивись у небо! Падає метеорит…', 'gold'),
    morning: () => UI.toast('💤 Друг проспав ніч — настав ранок', 'gold'),
  };
  const tell = (k, a) => { if (NW.role === 'host') NW.guests({ t: 'note', k, a }); };
  const setItems = (dst, src) => { for (const k in dst) delete dst[k]; return Object.assign(dst, src || {}); }; // keep the same object: a chest window may be showing it
  const giveLoot = items => { for (const k in items || {}) { if (ITEMS[k]) give(k, items[k]); else if (gearOf(k)) takeFound(k); } UI.markDirty(); };
  // found gear: new or better than yours is kept, the rest is taken apart for materials. True = a new piece
  function takeFound(k) {
    const g = gearOf(k), had = st.owned.has(g.id); if (rareGain(g)) { gainGear(gearKey(g.id, Math.max(g.L, had ? lvlOf(g.id) : 0), g.fx || (had ? runeOf(g.id) : null))); return !had; }
    scrapGain(g.id, g.L, g.fx); return false;
  }
  // materials from a piece of gear that was taken apart; its rune comes back whole
  function scrapGain(id, L, fx) {
    const got = scrapOf(id, L); if (fx) got['rune_' + fx] = 1; for (const k in got) give(k, got[k], true);
    UI.toast(`♻️ ${EQUIP[id].n}${L ? ' +' + L : ''} → ${costStr(got) || 'нічого'}`, 'gold'); return got;
  }
  // why this gear can't be taken apart (null = it can). Pickaxes and unique things can't be made again, so only a spare one may go
  function scrapNo(id, spare) {
    const e = EQUIP[id]; if (!e || id === 'fists') return 'Це не розібрати';
    if (e.mine || e.unique) { const l = lineOf(id), mine = spare && (l ? l.line.ids.slice(l.tier) : [id]).some(x => st.owned.has(x)); if (!mine) return e.mine ? 'Кайло не розбирають: нове без трофея не зробити' : 'Унікальну річ удруге не здобути'; }
    return null;
  }
  function scrap(id) { // from the bag
    if (!st.owned.has(id)) return; const no = scrapNo(id); if (no) return UI.toast(no);
    const L = lvlOf(id), fx = runeOf(id); loseGear(id); scrapGain(id, L, fx); AU.sfx('mine', { pitch: 1.3 });
  }
  // ---- gear can change hands through a chest; its improvements travel with it ----
  const gotScrap = new Map(), gotGear = new Set(); // taken from a chest just now: the host may still say that a friend was first
  function gearBlock(key) { // why this gear can't be taken (null = it can)
    const { id } = gearOf(key); if (st.owned.has(id)) return `У тебе вже є: ${EQUIP[id].n}`;
    const L = lineOf(id), better = L && L.line.ids.slice(L.tier + 1).find(x => st.owned.has(x));
    return better ? `У тебе вже є кращий предмет: ${EQUIP[better].n}` : null;
  }
  function gainGear(key) {
    const { id, L, fx, def } = gearOf(key), old = st.owned.has(id) && runeOf(id); st.owned.add(id); if (L) st.upg[id] = L; else delete st.upg[id]; if (old && old !== fx) give('rune_' + old, 1); setRune(id, fx);
    for (const o of normalizeLines()) scrapGain(o.id, o.L, o.fx); // the older piece it replaces
    dressPlayer(P.obj, st.equip, EQUIP); UI.toast(`Нове спорядження: ${def.i} ${def.n}${L ? ' +' + L : ''}${fx ? ' ' + RUNES[fx].i : ''}`, 'gold');
  }
  function loseGear(id) {
    const def = EQUIP[id]; st.owned.delete(id);
    for (const x of lineOf(id)?.line.ids || [id]) { delete st.upg[x]; setRune(x, null); }
    if (st.equip.back === id) st.equip.back = null; if (st.equip.amulet2 === id) st.equip.amulet2 = null;
    if (st.equip[def.slot] === id) st.equip[def.slot] = def.slot === 'weapon' ? 'fists' : null;
    if (st.equip.weapon === 'fists' && def.slot === 'weapon') { st.equip.weapon = null; st.equip.weapon = hotbar().find(w => w !== 'fists') || 'fists'; } // the best one left
    dressPlayer(P.obj, st.equip, EQUIP); UI.markDirty();
  }
  const LOCAL = { local: true, get pos() { return P.pos; }, get vel() { return P.vel; }, get blocking() { return P.blocking; }, get dead() { return st.dead; }, get roll() { return P.rollT > 0; } };
  function targets() { if (NW.role !== 'host') return [LOCAL]; const sp = mySpace(); return [LOCAL, ...NW.players().filter(r => r.space === sp)]; }
  function pickTarget(e) {
    if (e.tame || e.trader || NW.role !== 'host') return LOCAL;
    let best = LOCAL, bd = st.dead ? 1e9 : e.g.position.distanceTo(P.pos);
    for (const T of targets()) { if (T.local || T.dead) continue; const d = e.g.position.distanceTo(T.pos); if (d < bd) { bd = d; best = T; } }
    return best;
  }
  function hurtT(T, amount, src, o = {}) {
    if (T.local) return hurt(amount, src, o);
    NW.to(T.id, { t: 'hurt', amount, sx: src?.x, sz: src?.z, melee: !!o.melee, poison: !!o.poison, slow: !!o.slow, fire: !!o.fire, pr: !!o.proj, nid: o.enemy?.nid });
  }
  // ---- guest: mirrored enemies ----
  const inArea = (x, z, r, fn) => { for (const T of targets()) if (!T.dead && Math.hypot(T.pos.x - x, T.pos.z - z) < r) fn(T); };
  const replicas = new Map();
  function makeReplica(type, x, z, stars, size) {
    const bdef = ALL_BOSSES.find(b => b.id === type);
    if (bdef) { const g = makeCreature(bdef, bdef.size, { boss: true, crown: bdef.crown }); g.position.set(x, gY(x, z), z); scene.add(g); const e = { type, def: bdef, bossDef: bdef, g, size: bdef.size, hp: bdef.hp, maxHp: bdef.hp, stars: 0, remote: true, trail: [], stun: 0, kb: new V3(), flash: 0, hitT: 0, atk: null }; enemies.push(e);  return e; }
    if (!ENEMIES[type]) return null;
    const e = spawnEnemy(type, x, z, { stars, size: size / (1 + stars * .1), replica: true }); e.remote = true; e.aggro = false; return e;
  }
  function onEnemies(m) {
    if (!NW.remoteMode() || m.sp !== mySpace()) return;
    const seen = new Set();
    for (const [nid, type, x, y, z, ry, hpf, stars, atk, spd, fl, size, name, pet, clip] of m.l) {
      seen.add(nid);
      let e = replicas.get(nid);
      if (!e) { e = makeReplica(type, x, z, stars, size); if (!e) continue; e.nid = nid; replicas.set(nid, e); e.g.position.set(x, y, z); e.g.rotation.y = ry; e.track = new Track(150); }
      e.track.push(m.ts, x, y, z, ry); e.stun = fl & 8 ? .5 : 0; e.hp = hpf * e.maxHp; e.ratk = atk; e.rclip = CLIPS[clip]; e.rsp = spd;
      e.aggro = !!(fl & 1); e.tame = !!(fl & 2); e.trader = !!(fl & 4); e.mini = fl & 16 ? 1 : 0; e.stairsGuard = !!(fl & 32); e.guardian = !!(fl & 64); e.ruinGuard = !!(fl & 128); e.shell = fl & 256 ? 1 : 0; e.hot = fl & 512 ? 1 : 0; if (D?.kind) barrows.read(e, fl); e.hitT = e.aggro ? 1 : 0;
      if (name && e.def.n !== name) e.def = { ...e.def, n: name }; if (pet) e.petName = pet;
    }
    for (const nid of [...replicas.keys()]) if (!seen.has(nid)) dropReplica(nid, false);
  }
  function replicaStep(e, dt) {
    const p = e.g.position; e.track?.sample(p, e.g);
    e.flash -= dt; for (const m of e.g.userData.mats || []) if (m.emissive) m.emissive.setHex(glowOf(e));
    const ra = e.ratk || 0; e.vatk = ra > 0 ? Math.abs(ra - (e.vatk || 0)) < .9 ? (e.vatk || 0) + (ra - (e.vatk || 0)) * Math.min(1, dt * 16) : ra : 0; // ten updates a second, smoothed
    e.g.userData.stun = e.stun > 0; animateCreature(e.g, dt, e.rsp || 0, e.vatk, clock, e.rclip); pose(e, dt); if (e.type === 'spider') tactics.thread(e, !(ra > 0) && p.y - gY(p.x, p.z) > 2.2);
    if (e.def.shape === 'serpent') { e.trail.unshift(p.clone()); if (e.trail.length > 70) e.trail.pop(); updateSerpentTrail(e.g, e.trail); }
    if (e.bossDef) UI.bossBar(e.def.n + ' ' + weakOf(e) + bossState(e), e.hp / e.maxHp);
  }
  // ---- friends' pets: every guest runs their own pets and shows them to everybody (the host's pets travel with the enemies) ----
  const petGhosts = new Map();
  let petT = 0;
  const dropGhost = k => { const p = petGhosts.get(k); if (p) scene.remove(p.g); petGhosts.delete(k); };
  function onPets(m) {
    const seen = new Set(), now = performance.now();
    for (const [nid, type, x, y, z, ry, hpf, sp, atk, size, name] of m.l) {
      const def = ENEMIES[type]; if (!def) continue;
      const k = `${m.o}:${nid}`; seen.add(k);
      let p = petGhosts.get(k);
      if (!p) { p = { g: makeCreature(def, size), track: new Track(230) }; p.g.position.set(x, y, z); scene.add(p.g); petGhosts.set(k, p); }
      p.track.push(m.ts, x, y, z, ry); Object.assign(p, { owner: m.o, who: m.n, def, size, name, hp: hpf, speed: sp, atk, sp: m.sp, seenAt: now });
    }
    for (const [k, p] of [...petGhosts]) if (p.owner === m.o && !seen.has(k)) dropGhost(k);
  }
  function petsTick(dt) {
    for (const [k, p] of [...petGhosts]) {
      if (!NW.role || performance.now() - p.seenAt > 5000) { dropGhost(k); continue; }
      p.g.visible = p.sp === mySpace(); p.track.sample(p.g.position, p.g); animateCreature(p.g, dt, p.speed, p.atk, clock, 'over');
    }
    if (NW.role !== 'guest' || (petT -= dt) > 0) return;
    petT = .15;
    const mine = enemies.filter(e => e.tame && !e.remote);
    if (!mine.length && !petsTick.sent) return;
    petsTick.sent = mine.length > 0; // one last empty list when the pet is gone
    NW.send({ t: 'pets', o: NW.myId(), n: NW.myName(), sp: mySpace(), ts: Math.round(performance.now()), l: mine.map(e => { const q = e.g.position; return [e.nid, e.type, +q.x.toFixed(2), +q.y.toFixed(2), +q.z.toFixed(2), +e.g.rotation.y.toFixed(2), +(Math.max(0, e.hp) / e.maxHp).toFixed(3), +(e.netSp || 0).toFixed(1), +(e.netAtk || 0).toFixed(2), +e.size.toFixed(2), e.petName]; }) });
  }
  function dropReplica(nid, died) {
    const e = replicas.get(nid); if (!e) return; replicas.delete(nid);
    const i = enemies.indexOf(e); if (i >= 0) enemies.splice(i, 1);
    if (died && i >= 0) foeFalls(e);
    else drop(e.g);
    if (e.bossDef) UI.bossBar(null);
  }
  // ---- host: everyone who hit the foe gets their own full loot and XP ----
  const onlyGuests = e => NW.role === 'host' && !!e.hitBy?.size && !e.hitBy.has('me');
  function lootToGuest(e, id) {
    const items = {}, add = (k, n) => { if (n > 0) items[k] = (items[k] || 0) + n; };
    if (Math.random() < COIN_CH) add('coin', foeCoins(BIOMES[world.biomeAt(e.g.position.x, e.g.position.z)].tier, e.stars));
    const mult = (e.stars ? e.stars + 1 : 1) * (st.blood ? 2 : 1);
    for (const [it, a, b, ch] of e.def.drops || []) if (Math.random() < ch) add(it, Math.round(rand(a, b + .99) - .49) * mult);
    NW.to(id, { t: 'loot', items, tr: Math.random() < trophyChance(e) ? [dropLand(e), +e.g.position.x.toFixed(1), +e.g.position.z.toFixed(1)] : null, xp: Math.round(e.maxHp / 8 / (e.tune || 1)) + 2, kill: e.type, el: e.stars > 0 || !!e.champion });
  }
  // the host didn't touch this one: only the visuals and the world side of the death
  function diedToGuests(e) {
    foeFalls(e); tactics.fell(e);
    if (e.def.split && !e.small) for (let k = 0; k < 2; k++) { const sm = spawnEnemy(e.type, e.g.position.x + rand(-1, 1), e.g.position.z + rand(-1, 1), { stars: 0, size: .6, small: true, hpK: .35 }); sm.aggro = true; }
    if (e.raid && raid && !e.champion) { raid.left--; if (raid.left <= 0 && raid.waves <= 0) raidWon(); }
  }
  // ---- world changes: wrap the world/builder so every change is broadcast ----
  const pieceSnap = p => ({ k: p.k, id: p.id, x: p.x, y: p.y, z: p.z, rot: p.rot, o: p.open ? 1 : 0, c: p.items || null, h: p.hp, cr: p.crop || null, lb: p.label || null, u: p.uid });
  const pieceByUid = u => builder.pieces.find(p => p.uid === u);
  const keyOf = p => JSON.stringify([Math.round(p.hp), p.crop || null, p.label || null]);
  // Chests travel as changes (+3 wood, −5 stone), not as whole contents: two friends using one chest never wipe each other's items.
  // shadow = the contents everybody already knows about; anything different from it is our own, not sent yet.
  const chestSh = {}, prime = p => { p._nk = keyOf(p); p._ci = { ...(p.items || {}) }; };
  function diffItems(from, to) { let d = null; for (const k of new Set([...Object.keys(from), ...Object.keys(to)])) { const n = (to[k] || 0) - (from[k] || 0); if (n) (d ||= {})[k] = n; } return d; }
  function applyDelta(items, sh, d, from) {
    const late = {};
    for (const k in d) {
      const had = items[k] || 0, known = sh[k] || 0, n = +d[k] || 0, short = Math.max(0, -(had + n));
      if (had + n > 0) items[k] = had + n; else delete items[k];
      if (known + n > 0) sh[k] = known + n; else delete sh[k];
      // both took the same thing at the same moment: the host was first, the guest gives the extra back
      if (short && (NW.role === 'host' || known + n >= 0)) late[k] = short;
    }
    if (!Object.keys(late).length) return;
    if (NW.role === 'host') NW.to(from, { t: 'undo', items: late }); else undoItems(late);
  }
  function undoItems(items) { for (const k in items) if (gotScrap.has(k)) { const g = gotScrap.get(k); gotScrap.delete(k); for (const i in g) st.inv[i] = Math.max(0, (st.inv[i] || 0) - g[i]); } else if (gotGear.delete(k)) loseGear(gearOf(k).id); else if (ITEMS[k]) st.inv[k] = Math.max(0, (st.inv[k] || 0) - items[k]); UI.toast('🤝 Друг забрав це на мить раніше', 'dim'); UI.markDirty(); }
  // a resource was gathered: guests report what they got, so the host can cancel a double pick
  const claimed = new Set();
  function gather(key, items) { for (const k in items) give(k, items[k]); if (NW.role === 'guest') NW.host({ t: 'claim', key, items }); }
  const hurtRes = (r, dmg) => { r.hp -= dmg; if (NW.role && r.hp > 0) NW.send({ t: 'rdmg', id: r.id, d: +dmg.toFixed(2) }); };
  function initCoopHooks() {
    const on = () => NW.role && !NW.applying;
    const hide = world.hideRes; world.hideRes = r => { const was = r.alive; hide(r); if (was && NW.role) removed.add(r.id); if (was && on()) NW.send({ t: 'res', id: r.id, f: NW.fell || 0 }); };
    const bush = world.setBush; world.setBush = (r, full) => { bush(r, full); if (on()) NW.send({ t: 'bush', id: r.id, full }); };
    const B = NW.B = { add: builder.add, remove: builder.remove, setDoor: builder.setDoor, collapse: builder.collapse };
    builder.add = (...a) => { const p = B.add(...a); if (on()) { NW.send({ t: 'pc+', p: pieceSnap(p) }); prime(p); } return p; };
    builder.remove = p => { B.remove(p); if (on()) NW.send({ t: 'pc-', us: [p.uid] }); };
    builder.collapse = () => { const dead = B.collapse(); if (dead.length && on()) NW.send({ t: 'pc-', us: dead.map(p => p.uid) }); return dead; };
    builder.setDoor = (p, open) => { B.setDoor(p, open); if (on()) NW.send({ t: 'door', u: p.uid, open }); };
  }
  function netPrime() { for (const p of builder.pieces) prime(p); for (const id in chestSh) delete chestSh[id]; for (const id in st.chests) chestSh[id] = { ...st.chests[id] }; }
  function syncDirty() {
    for (const p of builder.pieces) { const k = keyOf(p); if (p._nk !== undefined && p._nk !== k) NW.send({ t: 'pcu', u: p.uid, h: p.hp, cr: p.crop || null, lb: p.label || null }); p._nk = k;
      if (p.items) { const d = diffItems(p._ci || {}, p.items); if (d) { NW.send({ t: 'cd', u: p.uid, d }); p._ci = { ...p.items }; } } }
    for (const id in st.chests) { const d = diffItems(chestSh[id] || {}, st.chests[id]); if (d) { NW.send({ t: 'cd', id, d }); chestSh[id] = { ...st.chests[id] }; } }
  }
  function worldSnapshot() { return { planted: plantList(), ground: [...ground], removed: [...removed], builds: builder.serialize(), chests: st.chests, pins: st.pins, fog: packBits(st.explored), boats: boats.map(boatSnap), sea: sea.snapshot(), siege: siege.snap(), empty: [...emptyBushes].map(r => r.id) }; }
  function syncChestVisual(id, open) {
    const obj = sites.find(sv => sv.id === id)?.g.userData.chest || D?.chests.find(c => c.id === id)?.obj;
    if (open) openChestAnim(obj);
  }
  function netApplyEmpty(ids) { for (const id of ids || []) { const r = world.resources[id]; if (r && r.full) { NW.applying = true; world.setBush(r, false); NW.applying = false; r.regrow = 240; emptyBushes.add(r); } } }
  // back after a lost connection: make our copy of the world equal to the host's again, without reloading the page
  function resync(w) {
    NW.applying = true;
    try {
      if (w.ground?.length) shapeGround(w.ground, true);
      { const have = new Set((w.planted || []).map(q => q.i)); for (const r of [...planted.values()]) if (!have.has(r.id)) world.hideRes(r); for (const q of w.planted || []) plantTree(q); }
      const theirs = new Set(w.removed || []);
      for (const id of theirs) { const r = world.resources[id]; if (r?.alive) world.hideRes(r); removed.add(id); }
      const keep = new Map((w.builds || []).map(b => [b.u, b]));
      for (const p of builder.pieces.slice()) if (!keep.has(p.uid)) NW.B.remove(p);
      for (const [u, b] of keep) {
        let p = pieceByUid(u); if (p && (p.k !== (b.k || 1) || Math.abs(p.y - b.y) > .02)) { NW.B.remove(p); p = null; } // its storey was raised while we were away
        if (!p) { NW.B.add(b.id, b.x, b.y, b.z, b.r * Math.PI / 2, { uid: u, open: !!b.o, k: b.k || 1, ...(b.c ? { items: b.c } : {}), ...(b.h != null ? { hp: b.h } : {}), ...(b.cr ? { crop: b.cr } : {}), ...(b.lb ? { label: b.lb } : {}) }); continue; }
        if (b.c || p.items) p.items = setItems(p.items || {}, b.c);
        p.hp = b.h ?? p.maxHp; p.crop = b.cr || null; p._stg = undefined; p.label = b.lb || undefined; if (!!p.open !== !!b.o) NW.B.setDoor(p, !!b.o);
      }
      for (const id in st.chests) if (!w.chests?.[id]) delete st.chests[id];
      for (const id in w.chests || {}) st.chests[id] = setItems(st.chests[id] || {}, w.chests[id]);
      st.pins = (w.pins || []).map(cleanPin).filter(Boolean); mergeFog(w.fog); siege.onNet(w.siege || {});
      for (const b of boats.slice()) if (b !== boatRide && !(w.boats || []).some(q => q.id === b.id)) removeBoat(b);
      for (const b of w.boats || []) applyBoat(b);
    } finally { NW.applying = false; }
    netApplyEmpty(w.empty);
    for (const nid of [...replicas.keys()]) dropReplica(nid, false);
    NW.lastRM = null; builder.solve(); updateLights(); netPrime(); UI.markDirty();
  }
  // the host is gone for good: everything mirrored becomes ours
  function goSolo() {
    NW.role = null; NW.lastRM = false;
    for (const nid of [...replicas.keys()]) dropReplica(nid, false);
    for (const ev of events) ev._remote = false; remoteEvents.clear(); UI.bossBar(null);
  }
  // ---- messages ----
  function onNet(m, from) {
    NW.applying = true;
    try {
      switch (m.t) {
        // world ops (everyone)
        case 'res': { const r = world.resources[m.id]; if (r?.alive) { world.hideRes(r); if (m.f && !D) treeFalls(r, new V3(m.f[0], 0, m.f[1])); } else if (r && NW.role === 'host') claimed.add(from + 'r' + m.id); removed.add(m.id); break; }
        case 'plant': plantTree(m.q); break;
        case 'gnd': shapeGround(m.e, true); NW.needSolve = true; break;
        case 'rcp': if (RECIPES.some(q => q.id === m.k)) learn(m.k, cleanName(m.n)); break;
        case 'bp': if (PIECES.some(p => p.bp && p.id === m.k)) learnDeco(m.k); break;
        case 'bush': { const r = world.resources[m.id]; if (!r) break; if (!m.full && !r.full && NW.role === 'host') claimed.add(from + 'b' + m.id); world.setBush(r, m.full); if (!m.full) { r.regrow = 240; emptyBushes.add(r); } else emptyBushes.delete(r); break; }
        case 'pc+': { const q = m.p; if (pieceByUid(q.u)) break; const ex = { uid: q.u, open: !!q.o, k: +q.k || 1 }; if (q.c) ex.items = q.c; if (q.h != null) ex.hp = q.h; if (q.cr) ex.crop = q.cr; if (q.lb) ex.label = q.lb; const p = NW.B.add(q.id, q.x, q.y, q.z, q.rot, ex); prime(p); NW.needSolve = true; break; }
        case 'pc-': { for (const u of m.us) { const p = pieceByUid(u); if (p) NW.B.remove(p); } NW.needSolve = true; break; }
        case 'door': { const p = pieceByUid(m.u); if (p) { NW.B.setDoor(p, m.open); snd('door', p); } break; }
        case 'pcu': { const p = pieceByUid(m.u); if (!p) break; if (m.h != null) p.hp = m.h; p.crop = m.cr || null; p._stg = undefined; p.label = m.lb || undefined; p._nk = keyOf(p); NW.needTint = true; UI.markDirty(); break; }
        case 'wch': { if (!st.chests[m.id]) { st.chests[m.id] = m.items || {}; chestSh[m.id] = { ...m.items }; } break; } // first opening: the loot is the same for everyone
        case 'cd': {
          const p = m.u && pieceByUid(m.u); let items;
          if (p) { items = p.items ||= {}; applyDelta(items, p._ci ||= {}, m.d, from); }
          else if (m.id) { items = st.chests[m.id] ||= {}; applyDelta(items, chestSh[m.id] ||= {}, m.d, from); if (!Object.keys(items).length) syncChestVisual(m.id, true); }
          if (items) UI.chestChanged(items); UI.markDirty(); break;
        }
        case 'undo': undoItems(m.items); break;
        case 'rdmg': { const r = world.resources[m.id]; if (r?.alive) { r.hp = Math.max(.01, r.hp - m.d); const at = new V3(r.x, r.y + 1.3, r.z); if (at.distanceTo(P.pos) < 45) { burst(at, RES[r.kind].tree ? 0x8a6235 : 0x8b8b86, 5, 3); snd(RES[r.kind].tree ? 'chop' : 'mine', r); } } break; }
        case 'claim': if (claimed.delete(from + m.key)) NW.to(from, { t: 'undo', items: m.items }); break;
        case 'pin': { const q = cleanPin(m.q); if (!q) break; const i = st.pins.findIndex(p => p.id === q.id); if (i >= 0) st.pins[i] = q; else if (st.pins.length < PIN_MAX) st.pins.push(q); break; }
        case 'pin-': st.pins = st.pins.filter(p => p.id !== m.id); break;
        case 'fog': mergeFog(m.f); break;
        case 'ping': showPing(m); break;
        case 'pow': if (Object.hasOwn(POWERS, m.id) && m.sp === mySpace() && !st.dead && !st.status.power && Math.hypot(m.x - P.pos.x, m.z - P.pos.z) < 30) { const pw = POWERS[m.id]; st.status.power = { id: m.id, left: pw.dur }; UI.banner(pw.i + ' ' + pw.n, `${cleanName(m.n)} ділиться силою: ${pw.d}`, '#9fd8ff'); AU.sfx('power'); burst(P.pos.clone().add(new V3(0, 1, 0)), 0x9fd8ff, 30, 6, 1, true); } break;
        case 'boat': applyBoat(m); break;
        case 'sea': sea.onNet(m); break;
        case 'serp': if (NW.role === 'host' && Number.isFinite(m.x) && Number.isFinite(m.z)) sea.call(m.x, m.z); break;
        case 'boat-': { const b = boats.find(q => q.id === m.id); if (b && b !== boatRide) removeBoat(b); break; }
        case 'coopworld': applyCoopWorld(m); break;
        case 'note': NOTES[m.k]?.(m.a); break;
        case 'gift': giveLoot(m.items); if (m.xp) heroXp(m.xp); if (m.camp) { st.stats.camps++; UI.banner('✔ Табір зачищено', 'Скарб твій!', '#7fe08a'); } if (m.why) UI.toast(m.why === 'raid' ? 'Запізно: вороги вже вийшли. Монети повернуто' : m.why === 'boss' ? 'Бос уже пробуджений — підношення повернуто' : `Спершу переможи охорону табору (лишилось ${+m.n || 0})`); break;
        // host -> guest
        case 'en': onEnemies(m); break;
        case 'pets': onPets(m); break;
        case 'edie': dropReplica(m.nid, true); break;
        case 'hurt': hurt(m.amount, m.sx != null ? { x: m.sx, z: m.sz } : null, { melee: m.melee, poison: m.poison, slow: m.slow, fire: m.fire, proj: !!m.pr, enemy: replicas.get(m.nid) }); break;
        case 'proj': if (m.sp === mySpace()) shoot(new V3(...m.f), new V3(...m.tgt), { ...m.o, dmg: 0, visual: true }); break;
        case 'trc': if (!D) { const p = pieceByUid(m.u); if (p) fireAt(p, new V3(...m.p)); } break;
        case 'tel': if (m.sp === mySpace()) telegraph(m.x, m.z, m.r, m.time, m.c); break;
        case 'zone': if (m.sp === mySpace()) addZone(m.x, m.z, m.r, m.l, m.c, { visual: true }); break;
        case 'wprop': if (m.sp === mySpace()) wild.prop(String(m.id), +m.x, +m.z, !!m.on, !!m.gone); break;
        case 'wburn': wild.kindle(String(m.id)); break;
        case 'siege': siege.onNet(m); break;
        case 'beam': if (m.sp === mySpace()) beam(m.x, m.z, m.c); break;
        case 'loot': { if (Array.isArray(m.tr) && m.tr[0] >= 0 && m.tr[0] < 5 && Number.isFinite(m.tr[1]) && Number.isFinite(m.tr[2])) dropTrophy(m.tr[0] | 0, m.tr[1], m.tr[2]); giveLoot(m.items); boneHeal(); if (m.kill === 'seaserpent') sea.slain(); heroXp(m.xp); skillXp('combat', 2); dailyEvent('crowd', m.kill, 1); if (m.el) dailyEvent('elite', m.kill, 1); st.stats.kills++; break; }
        case 'bossdown': { const def = ALL_BOSSES.find(b => b.id === m.id); if (def) bossDefeated({ heat: +m.h || 0, bossDef: def, g: { position: new V3(m.x, 0, m.z) } }); break; }
        // guest -> host
        case 'parry': { const e = enemies.find(x => x.nid === m.nid); if (e && !e.tame) e.parried = m.h ? 2.4 : 1.7; break; }
        case 'hit': { const e = enemies.find(x => x.nid === m.nid); if (e && !e.tame && !e.trader) damageEnemy(e, m.dmg, { x: m.x, z: m.z }, { player: m.player, heavy: m.heavy, poise: m.ps, kb: m.kb, big: m.big, ty: Object.hasOwn(DTYPE, m.ty) ? m.ty : null, fx: Object.hasOwn(DTYPE, m.fx) ? m.fx : null, by: from }); break; }
        case 'fx': { const e = enemies.find(x => x.nid === m.nid); if (e) applyFx(e, { fx: m.fx }, m.dmg); break; }
        case 'sleep': if (raidSoon()) tell('raidsoon'); else skipNight(); break;
        case 'raidoff': if (NW.role === 'host') { const c = clamp(Math.round(+m.c) || 0, 0, 200); if (!raidOff()) NW.to(from, { t: 'gift', items: { coin: c }, why: 'raid' }); } break;
        case 'tame': { const e = enemies.find(x => x.nid === m.nid); if (e && !e.tame && !e.bossDef) { drop(e.g); enemies.splice(enemies.indexOf(e), 1); } break; }
        case 'evopen': openEventFor(m.id, from); break;
        // shared barrows
        case 'dop': if (D && m.sp === mySpace()) ({ lever: pullLever, brazier: lightBrazier, shrine: useShrine, ambush: triggerAmbush, vein: mineVein, pact: makePact, captive: freeCaptive, mimic: wakeMimic, oath: barrows.challenge })[m.k]?.(m.i, true); break;
        case 'dask': if (D && m.sp === mySpace()) NW.to(from, { t: 'dst', sp: m.sp, ...floorState() }); break; // a friend came down after me: what is pulled and lit already
        case 'dst': if (D && m.sp === mySpace() && NW.remoteMode()) takeFloor(m); break;
        case 'dclear': guardianDown(m); break;
        case 'champ': { const def = CHAMPIONS.find(c => c.id === m.id); if (def && !D) championDown({ champion: def, g: { position: P.pos.clone() } }); break; }
        case 'mini': if (m.m && m.sp === mySpace()) minibossLoot({ mini: m.m }); break;
        case 'adopt': { // a friend was here first: take over their floor as it is
          if (!D || m.sp !== mySpace() || performance.now() - D.t0 > 6000) break;
          for (const e of enemies.slice()) if (e.dungeon) { drop(e.g); enemies.splice(enemies.indexOf(e), 1); }
          for (const [x, z, hpf, el, gd, stg, oath, held] of m.foes) { const e = spawnDungeonFoe({ x, z, elite: !!el, guardian: !!gd, stairs: !!stg, ...(D.kind && gd ? { hpK: D.spawns.find(q => q.guardian)?.hpK, type: D.spawns.find(q => q.guardian)?.type } : {}), ...(oath ? { oath: oath - 1, type: D.spawns.find(q => q.oath != null)?.type } : {}), held: !!held }, !held); e.hp = e.maxHp * hpf; }
          for (const i of m.lv) pullLever(i, true); for (const i of m.sh) { const s2 = D.shrines[i]; if (s2) { s2.used = true; s2.rune.material = s2.rune.material.clone(); s2.rune.material.color.setScalar(.3); } }
          if (m.rm) { const pre = roomKey('', ''); for (const k in m.rm) if (k.startsWith(pre)) (st.flags.rooms ||= {})[k] = st.day; restoreRooms(); }
          for (const i of m.am) if (D.ambushes[i]) D.ambushes[i].done = true;
          takeFloor({ bl: m.bl });
          if (m.bz && !D.forge) { D.braziers.forEach(b => { b.lit = 1e9; b.flame.visible = true; }); const ch = D.chests.find(c => c.hidden && c.pact == null); if (ch) { ch.hidden = false; ch.obj.visible = true; } }
          UI.toast('🤝 Друг уже розчистив частину цього поверху', 'gold'); break;
        }
        case 'summon': { const alt = altars.find(a => a.boss === m.id); if (alt && !boss && !D) summonBoss(alt, true, clamp(Math.round(+m.h) || 0, 0, 3)); else if (alt) NW.to(from, { t: 'gift', items: alt.def.offer, why: 'boss' }); break; }
      }
    } finally { NW.applying = false; }
  }
  let netT = 0, pieceT = 0;
  function netTick(dt) {
    if (!NW.role) return;
    // many pieces can arrive at once (a whole blueprint): recompute the structure once per frame, not once per piece
    if (NW.needSolve) { NW.needSolve = NW.needTint = false; builder.solve(); updateLights(); } else if (NW.needTint) { NW.needTint = false; builder.retint(); }
    if (NW.role === 'guest') {
      const rm = NW.remoteMode();
      if (rm !== NW.lastRM) {
        NW.lastRM = rm;
        if (rm && D && D.own) { // the host just joined my floor: hand it over as it is (not when we came in together: my list would be empty)
          const foes = enemies.filter(e => e.dungeon && !e.remote).map(e => [+e.g.position.x.toFixed(2), +e.g.position.z.toFixed(2), +(e.hp / e.maxHp).toFixed(3), e.stars === 2 && e.size > ENEMIES[e.type].size * 1.2 ? 1 : 0, e.guardian ? 1 : 0, e.stairsGuard ? 1 : 0, e.oath != null ? e.oath + 1 : 0, e.held ? 1 : 0]);
          NW.host({ t: 'adopt', sp: mySpace(), foes, lv: D.levers.map((l, i) => l.on ? i : -1).filter(i => i >= 0), sh: D.shrines.map((x, i) => x.used ? i : -1).filter(i => i >= 0), am: D.ambushes.map((a, i) => a.done ? i : -1).filter(i => i >= 0), rm: st.flags.rooms || {}, bl: floorState().bl, bz: D.braziers.length > 0 && D.braziers.every(b => b.lit > 1e8) });
        }
        if (rm) { for (const e of enemies.slice()) if (!e.tame && !e.remote) { drop(e.g); enemies.splice(enemies.indexOf(e), 1); } if (boss) { boss = null; UI.bossBar(null); } }
        else for (const nid of [...replicas.keys()]) dropReplica(nid, false);
      }
    }
    netT -= dt; pieceT -= dt;
    if (NW.role === 'host' && netT <= 0) {
      netT = .1;
      const sp = mySpace(), near = NW.players().filter(r => r.space === sp);
      if (near.length) {
        const l = [];
        for (const e of enemies) {
          const p = e.g.position; if (!near.some(r => Math.hypot(r.pos.x - p.x, r.pos.z - p.z) < 140)) continue;
          l.push([e.nid, e.bossDef ? e.bossDef.id : e.type, +p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2), +e.g.rotation.y.toFixed(2), +(Math.max(0, e.hp) / e.maxHp).toFixed(3), e.stars || 0, +(e.netAtk || 0).toFixed(2), +(e.netSp || 0).toFixed(1), (e.aggro ? 1 : 0) | (e.tame ? 2 : 0) | (e.trader ? 4 : 0) | (e.stun > 0 ? 8 : 0) | (e.mini ? 16 : 0) | (e.stairsGuard ? 32 : 0) | (e.guardian ? 64 : 0) | (e.ruinGuard ? 128 : 0) | (e.shell > 0 ? 256 : 0) | (e.hot > 0 ? 512 : 0) | (D?.kind ? barrows.flags(e) : 0), +e.size.toFixed(2), e.def.n, e.tame ? e.petName : 0, Math.max(0, CLIPS.indexOf(e.clip))]);
        }
        NW.guests({ t: 'en', ts: Math.round(performance.now()), sp, l });
      }
    }
    if (pieceT <= 0) { pieceT = .5; syncDirty(); }
    if (NW.role === 'host') { worldSyncT -= dt; if (worldSyncT <= 0) { worldSyncT = .5; sendCoopWorld(); } }
  }
  const islands = createIslands(world, slot.seed, scene);
  for (const b of ISLE_BOSSES) { const at = islands.altarSpot(b.isle); if (at) world.altars.push({ boss: b.id, ...at, lord: true }); }
  const altars = world.altars.map(a => { const def = ALL_BOSSES.find(b => b.id === a.boss); const g = makeAltar(def); g.position.set(a.x, a.y - .1, a.z); scene.add(g); builder.addStatics(g); world.clearGrass(a.x, a.z, 2.6); if (a.lord) for (const r of world.query(a.x, a.z, 7, [])) if (!RES[r.kind].pickup) world.hideRes(r); return { ...a, def, g }; });
  // ruins & barrow entrances
  const finds = [...world.addFinds(), ...world.addGold(), ...islands.addGold()]; // after the islands: ids of older resources must not move
  const islandSites = islands.flatMap((isl, k) => (islands.siteSpots[k] || []).map((p, j) => ({ id: (j ? 'd' : 'r') + (900 + k * 10 + j), kind: j ? 'dungeon' : 'ruin', biome: isl.biome, tier: isl.tier, x: p.x, z: p.z, y: p.y })));
  // How rich the treasure in the ruins is: 0 plain, 1 rich (★), 2 legendary (★★). Better treasure has stronger guards. The first ruin is always plain, the farthest one on the main island always legendary (ids from r900 lie on other islands).
  const allSites = [...generateSites(world, slot.seed), ...islandSites], ruins = allSites.filter(q => q.kind === 'ruin'), farthest = ruins.filter(q => +q.id.slice(1) < 900).sort((a, b) => Math.hypot(b.x, b.z) - Math.hypot(a.x, a.z))[0];
  ruins.forEach((q, i) => { const k = mulberry(slot.seed ^ (i * 7919 + 4243))(); q.rank = q.id === 'r0' ? 0 : q === farthest || k < .2 ? 2 : k < .55 ? 1 : 0; });
  { const done = [], turn = (slot.seed >>> 0) % 4; ruins.forEach((q, i) => { const near = done.slice().sort((a, b) => Math.hypot(a.x - q.x, a.z - q.z) - Math.hypot(b.x - q.x, b.z - q.z)).slice(0, 3).map(r => r.place); q.place = i ? RUIN_PLACES.map((_, k) => RUIN_PLACES[(k + i + turn) % 4]).find(p => !near.includes(p)) : 'wagon'; done.push(q); }); } // never the same as the three nearest ones
  const placeName = sv => PLACES[sv.place || 'grave'].n + ['', ' ★', ' ★★'][sv.rank || 0];
  setKinds(allSites, slot.seed);
  const sites = allSites.map(sv => {
    const wide = sv.kind === 'ruin' && !(slot.builds || []).some(b => Math.hypot(b.x - sv.x, b.z - sv.z) < 14); // don't push stones into somebody's house
    if (sv.kind === 'dungeon') sv.snug = (slot.builds || []).some(b => Math.hypot(b.x - sv.x, b.z - sv.z) < 17); // somebody lives close by: a smaller mound
    const g = buildSiteMesh(sv, mulberry(sv.x * 13 + sv.z * 7 | 0), (wide || sv.kind === 'dungeon') && ((x, z) => world.groundY(sv.x + x, sv.z + z) - sv.y)); g.position.set(sv.x, sv.y - .05, sv.z); scene.add(g);
    const obstacles = [];
    if (sv.kind === 'ruin') obstacles.push([0, 0, 0, .58, .38, 0, .95]);
    const tree = g.userData.landmark;
    if (tree) {
      obstacles.push([tree.position.x, tree.position.z, 0, .95, .9, tree.position.y - 1, tree.position.y + 4]);
    }
    builder.addStatics(g, { extra: obstacles });
    if (sv.kind === 'dungeon') { const { mound: m, steps } = g.userData, y = g.position.y; builder.addMound(sv.x, y + m.y, sv.z + m.z, m.r, m.h); for (const s of steps) builder.addStatic({ x: sv.x, z: sv.z + s.z, solids: [], walks: [{ cx: sv.x, cz: sv.z + s.z, rot: 0, hx: s.w / 2, hz: s.d / 2, y: y + s.y }] }); }
    if (sv.kind === 'ruin' && st.chests[sv.id] && !Object.keys(st.chests[sv.id]).length) openChestAnim(g.userData.chest);
    for (const [dz, rad] of sv.kind === 'dungeon' ? (sv.snug ? [[-1, 10]] : [[0, 12.5], [9, 7]]) : [[0, wide ? 12 : 7.5]]) for (const r of world.query(sv.x, sv.z + dz, rad, [])) if (!RES[r.kind].pickup) world.hideRes(r); // clear trees/rocks off the site and off the way to the door
    world.clearGrass(sv.x, sv.z, sv.kind === 'dungeon' ? 2 : 1.5);
    if (tree) {
      for (let z = 2; z <= 13; z += 1) world.clearGrass(sv.x + g.userData.path(z), sv.z + z, z < 6 ? 2.3 : 1.6);
    }
    return { ...sv, g };
  });
  const graveObjs = [];
  // the moves of the bosses, the rules of the islands, the troubles of the lands and the places worth finding
  const wild = createWild({ st, P, scene, world, gY: (x, z) => gY(x, z), enemies, slot, NW, UI, AU, rand, pick, islands, altars, sites, builder, RES, notes: NOTES, tell, D: () => D, boss: () => boss, raid: () => raid, space: () => mySpace(),
    targets: () => targets(), inArea: (...a) => inArea(...a), hurtT: (...a) => hurtT(...a), telegraph: (...a) => telegraph(...a), beam: (...a) => beam(...a), addZone: (...a) => addZone(...a), burst: (...a) => burst(...a), snd: (...a) => snd(...a), shake: k => { P.shake = Math.max(P.shake, k); },
    spawnEnemy: (...a) => spawnEnemy(...a), drop, stagger: (...a) => stagger(...a), give: (...a) => give(...a), giveLoot: (...a) => giveLoot(...a), gain: id => { if (!st.owned.has(id)) gainGear(id); }, heroXp: n => heroXp(n), homeAt: p => homeAt(p), nearFire: (...a) => nearFire(...a) });
  // giants, small things and the air of each land; a giant is left out where somebody has already built a house
  const scenery = createScenery({ scene, world, seed: slot.seed, busy: (x, z, r) => Math.hypot(x, z) < 16 + r || altars.some(a => Math.hypot(a.x - x, a.z - z) < 12 + r) || sites.some(q => Math.hypot(q.x - x, q.z - z) < 12 + r) || wild.spots.some(q => Math.hypot(q.x - x, q.z - z) < 4 + r) });
  for (const q of scenery.giants) {
    if ((slot.builds || []).some(b => Math.hypot(b.x - q.x, b.z - q.z) < q.r + 6)) { q.gone = true; scene.remove(q.g); continue; }
    builder.addStatics(q.g, { extra: q.solids }); for (const r of world.query(q.x, q.z, q.r, [])) if (!RES[r.kind].pickup) world.hideRes(r); wild.treasure(q);
  }
  // the stronghold and the lake of lava in the burnt lands: after everything else, so nothing older moves
  const siege = createSiege({ st, P, scene, world, scenery, enemies, slot, NW, UI, AU, rand, pick, altars, sites, spots: wild.spots, builder, RES, F: wild.F, tell, D: () => D, boss: () => boss, targets: () => targets(), telegraph: (...a) => telegraph(...a), burst: (...a) => burst(...a), snd: (...a) => snd(...a), shoot: (...a) => shoot(...a), wallHit: (...a) => wallHit(...a), resOf: (...a) => resOf(...a),
    hurt: (...a) => hurt(...a), spawnEnemy: (...a) => spawnEnemy(...a), drop, giveLoot: (...a) => giveLoot(...a), give: (...a) => give(...a), gain: id => { if (!st.owned.has(id)) gainGear(id); }, heroXp: n => heroXp(n), skillXp: (...a) => skillXp(...a), saveGame: q => saveGame(q) });
  { const at = st.spawn || { x: 0, z: 0 }; for (const gr of st.graves) if (Math.abs(gr.x) > 2500) { gr.x = at.x + 1.5; gr.z = at.z + 1.5; } } // graves once left at a barrow's inner coordinates, far outside the world
  const rebuildGraves = () => { graveObjs.forEach(g => scene.remove(g)); graveObjs.length = 0; for (const gr of st.graves) { const g = makeGrave(); g.position.set(gr.x, world.groundY(gr.x, gr.z), gr.z); scene.add(g); graveObjs.push(g); } };
  rebuildGraves();
  // ground made flat for building: vertex -> height, kept in the save and shared in co-op
  const ground = new Map(slot.ground || []);
  const wayStart = { x: 0, z: 4, start: true, n: 'Берег, де все почалося', c: '#e8dcc0' }, wayPlaces = sites.map(q => ({ id: q.id, x: q.x, z: q.z + (q.kind === 'dungeon' ? 6 : 0), n: q.kind === 'dungeon' ? barrowName(q) : placeName(q), c: (kindOf(q) || PLACES[q.place || 'grave']).c })), wayLegs = world.trails(wayPlaces, wayStart);
  for (const l of wayLegs) for (let i = 0; i < l.pts.length; i += 3) for (const r of world.query(l.pts[i][0], l.pts[i][1], 1.7, [])) if (RES[r.kind].tree || r.kind === 'rock') world.hideRes(r); // a way is not blocked by trees
  const ways = createWays({ world, scene, builder, places: [wayStart, ...wayPlaces], legs: wayLegs, free: (x, z) => !(slot.builds || []).some(b => Math.hypot(b.x - x, b.z - z) < 5) && !world.query(x, z, 1.5, []).some(r => RES[r.kind].tree || RES[r.kind].rock) });
  const tale = slot.menu ? null : createTale({ st, slot, P, scene, world, scenery, fort: () => siege.fort, builder, sites, altars, spots: wild.spots, legs: wayLegs, start: wayStart, UI, AU, RES, bosses: BOSSES, giveLoot: (...a) => giveLoot(...a), heroXp: n => heroXp(n), burst, snd, inDungeon: () => !!D, lightBeacon: () => lightBeacon(), tip: k => tip(k) });
  world.keepOff.push(...sites.map(q => ({ x: q.x, z: q.z, r: 15 })));
  if (ground.size) world.setGround([...ground]);
  function shapeGround(edits, fromNet) {
    if (!edits?.length) return null; const old = world.setGround(edits); for (const [i, h] of edits) ground.set(i, h); builder.drapeAll();
    if (!fromNet && NW.role && !NW.applying) NW.send({ t: 'gnd', e: edits }); return old;
  }
  if (slot.builds) builder.load(slot.builds);
  if (slot.builds?.length) shapeGround(builder.buried(), true); // floors that older versions left under the ground
  if (slot.removed) for (const id of slot.removed) { const r = world.resources[id]; if (r && r.alive) world.hideRes(r); }
  const removed = new Set(slot.removed || []);
  // ---------- planted trees ----------
  // q: { i: id, k: kind, x, z, a: day it was planted, s: size, r: turn }
  const planted = new Map(), plantList = () => [...planted.values()].filter(r => r.alive).map(r => r.plant);
  function plantTree(q) {
    if (!q || !RES[q.k]?.tree || planted.has(q.i) || world.resources[q.i] || ![q.x, q.z, q.a].every(Number.isFinite)) return null;
    const s = clamp(+q.s || 1, .6, 1.5), r = { id: q.i, kind: q.k, plant: q, x: q.x, y: world.groundY(q.x, q.z) - .1, z: q.z, s, sy: s, rot: +q.r || 0, hp: RES[q.k].hp, alive: true, full: true, r: 0, young: true, size: 0 };
    world.addPlanted(r); planted.set(r.id, r); growTree(r); return r;
  }
  function growTree(r) {
    const k = clamp((st.day + st.t - r.plant.a) / TREE_DAYS, 0, 1), size = .14 + .86 * k; if (r.size && Math.abs(size - r.size) < .004 && k < 1) return;
    r.size = size; r.grown = k; r.young = k < 1; r.r = k > .35 ? RES[r.kind].r * r.s * size : 0; world.setPlanted(r, size);
  }
  function growTick() { for (const [id, r] of planted) if (!r.alive) planted.delete(id); else if (r.young) growTree(r); }
  for (const q of slot.planted || []) plantTree(q);
  if (slot.builds?.length) for (const r of finds) if (r.alive && slot.builds.some(b => Math.abs(b.x - r.x) < 3 && Math.abs(b.z - r.z) < 3)) { world.hideRes(r); removed.add(r.id); } // nothing new grows inside a house

  // spawn position
  if (slot.player) { P.pos.set(slot.player.x, slot.player.y, slot.player.z); P.hp = slot.player.hp; P.st = slot.player.st; cam.yaw = slot.player.yaw || 0; }
  else if (slot.fresh && tale) { const w = tale.wakeAt; P.pos.set(w.x, gY(w.x, w.z) + .1, w.z); P.facing = tale.facing; cam.yaw = tale.facing + Math.PI; cam.pitch = .16; } // washed ashore beside the wreck
  else { P.pos.set(0, gY(0, 0) + .1, 0); }

  // ---------- helpers ----------
  const has = (id, n = 1) => (st.inv[id] || 0) >= n;
  const give = (id, n, quiet) => { if (n <= 0) return; if (!st.flags.seen?.[id]) (st.flags.seen ||= {})[id] = 1; st.inv[id] = (st.inv[id] || 0) + n; if (!quiet) UI.toast(`+${n} ${ITEMS[id].i} ${ITEMS[id].n}`); if (id === 'tusk') tip('tusk'); if (SMELT[id]) tip('ore'); if (!quiet) dailyEvent('gather', id, n); UI.markDirty(); };
  // chests within 20 m count as your stock for crafting and building
  const nearChests = () => D ? [] : builder.pieces.filter(p => p.id === 'chest' && p.items && Math.hypot(p.x - P.pos.x, p.z - P.pos.z) < 20 && Math.abs(p.y - P.pos.y) < 8);
  const stock = k => (st.inv[k] || 0) + nearChests().reduce((a, p) => a + (p.items[k] || 0), 0);
  const take = (cost) => {
    for (const k in cost) {
      let need = cost[k];
      const fromInv = Math.min(need, st.inv[k] || 0); st.inv[k] = (st.inv[k] || 0) - fromInv; need -= fromInv;
      for (const p of nearChests()) { if (need <= 0) break; const n = Math.min(need, p.items[k] || 0); p.items[k] -= n; need -= n; if (!p.items[k]) delete p.items[k]; }
    }
    UI.markDirty();
  };
  const canPay = cost => Object.entries(cost).every(([k, v]) => stock(k) >= v);
  function chestRoom(items, id) {
    const slots = Object.keys(items).filter(k => items[k] > 0).length;
    return items[id] > 0 || slots < CHEST_SLOTS ? Infinity : 0;
  }
  const costStr = cost => Object.entries(cost).map(([k, v]) => `${ITEMS[k].i}${v}`).join(' ');
  const lvlOf = id => st.upg[id] || 0;
  const runeOf = id => st.flags.runes?.[id] || null;
  // a new rune gives the old one back; a rune can be taken off, and a spare one broken into dust
  function putRune(id, fx) { const old = runeOf(id); setRune(id, fx); if (old) { give('rune_' + old, 1, true); UI.toast(`${RUNES[old].i} ${RUNES[old].n} повернулась у сумку`); } }
  function takeRune(id) { const fx = st.owned.has(id) && runeOf(id); if (!fx) return; setRune(id, null); give('rune_' + fx, 1); AU.sfx('clink', { vol: .6 }); }
  function breakRune(k) { if (!RUNES[k.slice(5)] || !has(k)) return; st.inv[k]--; give('dust', RUNE_DUST); AU.sfx('mine', { pitch: 1.5 }); }
  function setRune(id, fx) { if (fx) (st.flags.runes ||= {})[id] = fx; else if (st.flags.runes) delete st.flags.runes[id]; }
  const held = () => P.tool || st.equip.weapon; // a tool taken out for a while, or the weapon
  const weapon = () => { const id = held(), b = EQUIP[id] || EQUIP.fists, L = lvlOf(id), fx = b.fx || runeOf(id); return L || fx ? { ...b, fx, dmg: dmgAt(b, L), chop: chopAt(b, L) } : b; };
  const armorOf = () => ['armor', 'cloak'].reduce((a, s) => a + (st.equip[s] ? armorAt(EQUIP[st.equip[s]], lvlOf(st.equip[s])) : 0), guardAt(EQUIP[st.equip.boots], lvlOf(st.equip.boots)));
  // the set that is worn: [its key, is it tempered]; both armour and boots of one kind
  const setOn = () => { const a = st.equip.armor, b = st.equip.boots, k = a && b && setOf(a); return k && k === setOf(b) ? [k, temperedOf(a, lvlOf(a)) && temperedOf(b, lvlOf(b))] : [null, false]; }, hasSet = (k, hard) => { const [q, h] = setOn(); return q === k && (!hard || h); };
  const boneHeal = () => { if (hasSet('bone') && !st.dead) P.hp = Math.min(maxHp(), P.hp + maxHp() * .05); };
  const bootsK = () => ['boots', 'cloak'].reduce((a, s) => a + speedAt(EQUIP[st.equip[s]], s === 'boots' ? lvlOf(st.equip[s]) : 0), 0), firm = () => !!EQUIP[st.equip.boots]?.firm, amu = k => ['amulet', 'amulet2'].reduce((a, s) => { const id = st.equip[s], e = EQUIP[id]; return a + (e?.give === k ? amuAt(e, lvlOf(id)) : 0); }, 0); // two may be worn
  const hasShield = () => !!st.equip.shield && !st.equip.light; // only a shield in the hand can block
  const blade = () => { const e = EQUIP[st.equip.weapon]; return !!e && st.equip.weapon !== 'fists' && !e.ranged && !e.fishing; }, canGuard = () => hasShield() || blade(); // a blade guards too, only worse than a shield
  const blockOf = () => hasShield() ? blockAt(EQUIP[st.equip.shield], lvlOf(st.equip.shield)) : .4;
  // gear lines: one item per line, re-forged to the next tier; keep only the best of each line. The level stays with the old piece, the rune moves on.
  // Returns what went away; `fx` there is a rune that did not fit
  function normalizeLines() {
    const gone = [];
    for (const k in LINES) {
      const ids = LINES[k].ids, top = ids.reduce((b, id, i) => st.owned.has(id) ? i : b, -1); if (top < 0) continue;
      const best = ids[top];
      for (let i = 0; i < top; i++) { const id = ids[i]; if (!st.owned.has(id)) continue; st.owned.delete(id); const o = { id, L: lvlOf(id), fx: runeOf(id) }; delete st.upg[id]; if (o.fx && !runeOf(best) && runeable(best)) { setRune(best, o.fx); o.fx = null; } setRune(id, null); gone.push(o); for (const sl in st.equip) if (st.equip[sl] === id) st.equip[sl] = best; }
    }
    return gone;
  }
  // The next metal only comes from the same thing at +3. Pickaxes are held back by boss trophies instead. Returns the piece that is not ready yet, or null
  function stepNeeds(id) {
    const l = lineOf(id); if (!l || !l.tier || EQUIP[id].mine || st.owned.has(id)) return null;
    const prev = l.line.ids[l.tier - 1]; return st.owned.has(prev) && lvlOf(prev) >= 3 ? null : prev;
  }
  // info for the inventory card: this tier, and what the next one needs
  function lineInfo(id) {
    const L = lineOf(id); if (!L) return null;
    const nextId = L.line.ids[L.tier + 1], r = nextId && RECIPES.find(x => x.id === nextId);
    return { name: L.line.n, tier: L.tier + 1, of: L.line.ids.length, what: L.line.what?.[L.tier], next: nextId ? { id: nextId, need: stepNeeds(nextId), n: EQUIP[nextId].n, cost: r?.cost, station: r?.station, what: L.line.what?.[L.tier + 1], ok: r && hasStation(r.station) && canPay(r.cost) } : null };
  }
  function upgInfo(id) {
    const e = EQUIP[id]; if (!e || id === 'fists' || e.slot === 'light' || e.fishing || e.slot === 'cloak' && !e.armor) return null;
    const L = lvlOf(id); if (L >= 3) return { L, max: true };
    const r = RECIPES.find(x => x.id === id);
    const cost = upgCost(id, L), station = r && r.station !== 'forge' ? 'bench' : 'forge';
    const home = L === 2 && homeFor(id) > homeNow().rank ? homeFor(id) : 0; // the rank of home that is still missing
    return { L, cost, station, home, ok: !home && hasStation(station) && canPay(cost) };
  }
  function upgrade(id) {
    const u = upgInfo(id); if (!u || u.max) return;
    if (!hasStation(u.station)) return UI.toast(`Покращення — біля: ${STATION_NAMES[u.station]}`);
    if (u.home) return UI.toast(`${HOMES[u.home - 1].need}. ${homeLack(u.home)}`);
    if (!canPay(u.cost)) return UI.toast('Бракує матеріалів');
    take(u.cost); st.upg[id] = u.L + 1; AU.sfx('craft'); AU.sfx('mine', { pitch: 1.4 });
    UI.toast(`⬆ ${EQUIP[id].n} → +${u.L + 1}`, 'gold'); heroXp(10); UI.markDirty();
  }
  const isNight = () => sunElev < -.05;
  const piecesOf = id => builder.pieces.filter(p => p.id === id);
  const nearPiece = (id, x, z, r) => builder.pieces.some(p => p.id === id && Math.hypot(p.x - x, p.z - z) < r);
  const hearths = () => builder.pieces.filter(p => p.id === 'fire' || p.id === 'oven'); // a stove does all a campfire does
  const nearFire = (x, z, r = 6) => nearPiece('fire', x, z, r) || nearPiece('oven', x, z, r);
  const hasStation = s => !s || (s === 'fire' ? nearFire(P.pos.x, P.pos.z, 5) : nearPiece(s, P.pos.x, P.pos.z, s === 'bench' ? 40 : 20));
  function snd(name, pos, o = {}) {
    if (!pos) return AU.sfx(name, o);
    const dx = pos.x - P.pos.x, dz = pos.z - P.pos.z, d = Math.hypot(dx, dz), R = o.range || 45;
    if (d > R) return;
    const pan = d > .5 ? (dx * Math.cos(cam.yaw) - dz * Math.sin(cam.yaw)) / d : 0, behind = d > 2 ? (dx * Math.sin(cam.yaw) + dz * Math.cos(cam.yaw)) / d : 0; // -1 ahead of the camera, 1 right behind it
    AU.sfx(name, { ...o, vol: (o.vol ?? 1) * Math.pow(1 - d / R, 1.5), pan, behind });
  }
  function tip(k) { if (st.tips.has(k)) return; st.tips.add(k); UI.guide(TIPS[k]); }

  // ---------- derived stats ----------
  function foodBonus() {
    let s = 0; const l = [];
    for (const f of st.foods) { const d = FOODS[f.id], k = Math.min(1, f.left / (d.dur * .25)); l.push(d.hp * k); s += d.st * k; }
    return { hp: l.sort((a, b) => b - a).reduce((a, v, i) => a + v * (FOOD_K[i] || 0), 0), s };
  }
  const COZY = 7, COZY_MAX = 5; // each 3 kinds of furniture add COZY health and stamina, up to COZY_MAX times
  const cozy = () => st.status.rested > 0 ? (st.flags.cozy || 0) * COZY : 0; // a comfortable home follows you for as long as you are rested
  const maxHp = () => cozy() + 25 + amu('hp') + Object.keys(st.flags.wild?.stones || {}).length + foodBonus().hp + st.talents.hp * 5 + (st.hero.lvl - 1) + trainL('hp') * 4 + 2 * Object.values(st.flags.bheat || {}).reduce((a, b) => a + b, 0);
  const maxSt = () => cozy() + 50 + amu('st') + Object.keys(st.flags.wild?.stones || {}).length + foodBonus().s + st.talents.st * 6 + trainL('st') * 5;
  // ---------- progression ----------
  const sk = id => st.skills[id].lvl;
  const stFactor = () => 1 - st.talents.agi * .04; // stamina cost multiplier
  const dmgMul = (far = !!weapon().ranged) => (far && hasSet('hunt') ? 1.1 : 1) * (hasSet('bone', true) && P.hp < maxHp() / 2 ? 1.12 : 1) * (1 + (sk('combat') - 1) * .005) * (1 + st.talents.str * .04) * (1 + trainL('dmg') * .03) * (1 + amu('dmg')) * (blessed('war') ? 1.15 : 1) * (st.status.rested > 0 ? 1 + .02 * (st.flags.trophies || 0) : 1);
  // what a weapon really does to a foe right now: skills, talents, training and blessings included (each hit varies by 10%)
  const strike = (id, L = lvlOf(id)) => {
    const e = EQUIP[id], w = wtype(e), hit = dmgAt(e, L) * dmgMul(!!e.ranged) * (e.ranged ? 1.25 : w.dmg), t = e.ranged ? .4 + DRAW : 1.39 * w.t; // a bow at full draw; a sword's chain of three hits
    return { hit: Math.round(hit), heavy: e.ranged ? 0 : Math.round(hit * 2.2), dps: Math.round(hit * (e.ranged ? 1 : 3.5) / t), reach: e.ranged ? 0 : w.reach };
  };
  const heroNeed = l => 40 + (l - 1) * 30;
  function heroXp(n) {
    st.hero.xp += n;
    while (st.hero.xp >= heroNeed(st.hero.lvl)) {
      st.hero.xp -= heroNeed(st.hero.lvl); st.hero.lvl++; st.hero.points++;
      UI.banner(`⭐ Рівень ${st.hero.lvl}`, 'Нове очко таланту — відкрий «Персонаж» (K)', '#ffd27a'); AU.sfx('power');
      burst(P.pos.clone().add(new V3(0, 1, 0)), 0xffd27a, 30, 5, 1, true);
      if (!st.tips.has('talent')) { st.tips.add('talent');  }
    }
    UI.markDirty();
  }
  function skillXp(id, n) {
    const s = st.skills[id]; if (s.lvl >= 100) return;
    s.xp += n;
    const need = 6 + s.lvl * 2.2;
    if (s.xp >= need) { s.xp -= need; s.lvl++; UI.toast(`📈 ${SKILLS[id].i} ${SKILLS[id].n}: рівень ${s.lvl}`, 'gold'); heroXp(4); }
  }
  const lucky = () => Math.random() < st.talents.gath * .08 + trainL('luck') * .04;
  const powerOn = id => st.status.power?.id === id;

  // ---------- particles & fx ----------
  const pGeo = new THREE.BoxGeometry(.13, .13, .13), pMats = {};
  function burst(pos, color, n = 8, spd = 4, life = .7, glow = false) {
    const m = pMats[color + glow] ||= glow ? new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(4) }) : new THREE.MeshStandardMaterial({ color, flatShading: true });
    for (let i = 0; i < n; i++) { if (parts.length > 400) break; const o = new THREE.Mesh(pGeo, m); o.position.copy(pos); scene.add(o); parts.push({ o, v: new V3(rand(-1, 1) * spd, rand(.3, 1.3) * spd, rand(-1, 1) * spd), life, max: life }); }
  }
  const ringGeo = new THREE.RingGeometry(.9, 1, 48).rotateX(-Math.PI / 2), discGeo = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
  function telegraph(x, z, r, time, color = 0xff3322) {
    if (NW.role === 'host') NW.guests({ t: 'tel', x, z, r, time, c: color, sp: mySpace() });
    const m1 = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2.5), transparent: true, opacity: .9, depthWrite: false });
    const m2 = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.5), transparent: true, opacity: .25, depthWrite: false });
    const g = new THREE.Group(); const ring = new THREE.Mesh(ringGeo, m1), disc = new THREE.Mesh(discGeo, m2);
    g.add(ring, disc); g.position.set(x, gY(x, z) + .08, z); g.scale.setScalar(r); disc.scale.setScalar(.001); scene.add(g);
    const t = { g, disc, time, max: time, done: false }; telegraphs.push(t); return t;
  }
  function beam(x, z, color = 0xaee8ff) {
    if (NW.role === 'host') NW.guests({ t: 'beam', x, z, c: color, sp: mySpace() });
    const m = new THREE.Mesh(new THREE.CylinderGeometry(.12, .3, 40, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2.4), transparent: true, opacity: .9, depthWrite: false }));
    m.position.set(x, gY(x, z) + 20, z); scene.add(m); fx.push({ o: m, life: .35, max: .35, kind: 'beam' });
    burst(new V3(x, gY(x, z) + .3, z), color, 10, 6, .6, true);
    snd('thunder', { x, z }, { range: 120, vol: .8 });
  }
  const projGeo = new THREE.SphereGeometry(.22, 8, 6);
  function shoot(from, to, opt) {
    if (NW.role === 'host' && !opt.visual) NW.guests({ t: 'proj', sp: mySpace(), f: [from.x, from.y, from.z], tgt: [to.x, to.y, to.z], /* not `to`: that field is the network address */ o: { color: opt.color, speed: opt.speed, size: opt.size, arc: opt.arc, aoe: opt.aoe } });
    snd('shoot', from, { pitch: opt.slow ? .6 : 1 });
    const m = new THREE.Mesh(projGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(opt.color).multiplyScalar(5) }));
    m.scale.setScalar(opt.size ? opt.size / .22 : 1);
    m.position.copy(from); scene.add(m);
    const halo = new THREE.Mesh(projGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(opt.color).multiplyScalar(1.6), transparent: true, opacity: .35, depthWrite: false })); halo.scale.setScalar(2.1); m.add(halo); // easier to notice and dodge
    burst(from, opt.color, 6, 2.5, .35, true);
    const d = to.clone().sub(from); const dist = d.length(); d.normalize();
    const vel = d.multiplyScalar(opt.speed);
    if (opt.arc) vel.y += dist * .35;
    projectiles.push({ m, vel, dmg: opt.dmg, poison: opt.poison, slow: opt.slow, fire: opt.fire, life: 4, r: opt.size || .3, gravity: opt.arc ? 9 : 0, aoe: opt.aoe || 0, color: opt.color, from: opt.from, visual: !!opt.visual });
  }

  // the shot leaves in front of the shooter, but never from the other side of a wall he leans on
  function muzzle(at, dir, k) { const q = at.clone().addScaledVector(dir, k); return wallHit(at, q) || q; }

  // ---------- player damage ----------
  function hurt(amount, src, o = {}) {
    if (st.dead || amount <= 0) return;
    if (P.iframes > 0) { // rolled right through a blow: some of the stamina comes back
      if (P.rollT > 0 && !P.dodged && src && amount > 2) { P.dodged = true; P.st = Math.min(maxSt(), P.st + 12); UI.floatText(P.pos.clone().add(new V3(0, 2.2, 0)), '💨 Ухилився!', '#9fe8ff'); AU.sfx('swing', { pitch: 1.6 }); }
      return;
    }
    let dmg = amount, blockedIt = false;
    // a guard raised just before the blow: no harm at all, and the foe stands open (hits on a stunned foe are half as strong again)
    if (src && P.blocking && clock - P.guardAt < (hasShield() ? .32 : .25) && (o.enemy || o.proj) && Math.abs(angDiff(P.facing, Math.atan2(src.x - P.pos.x, src.z - P.pos.z))) < 1.2) {
      const hard = hasSet('guard', true); P.st = Math.min(maxSt(), P.st + (hard ? 24 : 12)); P.iframes = Math.max(P.iframes, .25); P.guardAt = -9; skillXp('block', 4); AU.sfx('parry'); hitStop = Math.max(hitStop, .09); P.shake = Math.max(P.shake, .12);
      burst(new V3(P.pos.x + Math.sin(P.facing) * .6, P.pos.y + 1.3, P.pos.z + Math.cos(P.facing) * .6), 0xfff0c0, 9, 5, .35); UI.floatText(P.pos.clone().add(new V3(0, 2.2, 0)), 'Відбито!', '#ffe08a');
      if (o.enemy?.remote) NW.host({ t: 'parry', nid: o.enemy.nid, h: hard ? 1 : 0 }); else if (o.enemy) o.enemy.parried = hard ? 2.4 : 1.7; return;
    }
    if (src && P.blocking) {
      const ang = Math.atan2(src.x - P.pos.x, src.z - P.pos.z);
      if (Math.abs(angDiff(P.facing, ang)) < 1.0) {
        const block = blockOf();
        const cost = dmg * (hasShield() ? .7 : .9);
        if (P.st >= cost) { P.st -= cost * (1 - (sk('block') - 1) / 150) * stFactor(); P.stDelay = 1; dmg *= 1 - block; blockedIt = true; skillXp('block', 1.5); AU.sfx('block'); burst(new V3(P.pos.x, P.pos.y + 1.2, P.pos.z), 0xd8c8a0, 5, 3); }
        else { P.st = 0; dmg *= .6; UI.toast('Блок пробито!'); }
      }
    }
    dmg *= Math.max(.25, (1 - armorOf()) * (1 - st.talents.arm * .03)); // a cloak can protect without armour too; all together keep away three quarters at most
    if (o.enemy?.affix === 'vampire') o.enemy.hp = Math.min(o.enemy.maxHp, o.enemy.hp + dmg * .4);
    if (powerOn('p4')) dmg *= .6;
    if (blessed('guard')) dmg *= .85;
    P.hp -= dmg; if (dmg > 2) AU.sfx('hurt', { vol: Math.min(1, .4 + dmg / 30) });
    if (src) UI.hitFrom(angDiff(cam.yaw + Math.PI, Math.atan2(src.x - P.pos.x, src.z - P.pos.z)) * -1);
    if (src && !hasSet('guard')) { const d = new V3(P.pos.x - src.x, 0, P.pos.z - src.z).normalize(); P.knock.addScaledVector(d, Math.min(10, 3 + dmg * .15)); }
    if (o.poison && !powerOn('p3') && !(st.status.anti > 0)) { st.status.poison = 8; tip('poison'); }
    if (o.slow) st.status.slow = 3.5;
    if (o.fire && !blockedIt) ignite(amount);
    post.grade.uniforms.uHurt.value = Math.min(.6, .2 + dmg / 40);
    P.shake = Math.min(.5, .1 + dmg / 60);
    UI.floatText(P.pos.clone().add(new V3(0, 2.2, 0)), '-' + Math.round(dmg), '#ff6b5e');
  }

  // Fire of foes, of the sky and of lava sets the hero alight for a few seconds. A roll or water puts it out, rain shortens it.
  const inWater = () => !D && (P.swimming || P.pos.y < .3);
  function ignite(amount) {
    if (EQUIP[st.equip.shield]?.nofire && !st.equip.light || inWater()) return;
    const S = st.status; S.burnK = Math.max(S.burn > 0 ? S.burnK : 0, clamp(amount * .1, 2, 6)); S.burn = S.wet > 0 ? 2 : 4;
    if (!st.tips.has('burn')) { st.tips.add('burn'); UI.guide('Ти гориш! Перекид (двічі W, A, S або D) чи вода збиває полум’я.'); }
  }
  function douse(why) { if (!(st.status.burn > 0)) return; st.status.burn = 0; UI.floatText(P.pos.clone().add(new V3(0, 2.4, 0)), why, '#9fe8ff'); AU.sfx('splash', { vol: .4, pitch: 1.5 }); }
  let flameT = 0;
  function burnTick(dt) {
    const S = st.status; if (!(S.burn > 0)) return; if (st.dead) { S.burn = 0; return; }
    if (inWater()) return douse('Вода загасила полум’я');
    S.burn = Math.max(0, S.burn - dt); P.hp -= S.burnK * dt;
    if ((flameT -= dt) <= 0) { flameT = .07; burst(P.pos.clone().add(new V3(rand(-.35, .35), rand(.3, 1.6), rand(-.35, .35))), 0xff7a1a, 1, 1.2, .5, true); }
  }

  // ---------- enemies ----------
  // How much stronger foes are than their base stats. Only the place matters, never the day, the bosses or the barrows cleared:
  // the biome's tier and the distance from the starting shore. 0 at home, .68 (HP x1.7, damage x1.3) at most.
  function threat(x, z) {
    return .07 * (BIOMES[world.biomeAt(x, z)].tier - 1) + .4 * clamp((Math.hypot(x, z) - 150) / 550, 0, 1);
  }
  // How much stronger ordinary foes are than their base: [health, damage]. Fixed by the land, the distance and how far the heroes have come (each main boss beyond
  // the land's own wakes it a little more), never by what they wear: better gear always helps.
  function foeStrength(x, z, tier) {
    const T = tier || BIOMES[world.biomeAt(x, z)].tier, place = (D ? 0 : threat(x, z)) + .04 * (T - 1), woken = .15 * Math.max(0, mainBosses() + 1 - T), tough = T > 1 ? [1.45, 1.15] : [1.1, 1];
    const isle = D ? +D.site.id.slice(1) >= 900 : !!world.islandAt?.(x, z); // the four islands are a harder place on purpose
    return [tough[0] * (1 + place + woken) * (isle ? 1.25 : 1), tough[1] * (1 + (place + woken) * .45) * (isle ? 1.15 : 1)];
  }
  function spawnEnemy(type, x, z, o = {}) {
    const def = ENEMIES[type];
    let stars = o.stars ?? (Math.random() < diff.stars * (isNight() ? 1.6 : 1) * (st.blood ? 2.5 : 1) * (o.dungeon ? 1 : 1 + threat(x, z)) ? (Math.random() < .3 ? 2 : 1) : 0);
    const size = (o.size || def.size) * (1 + stars * .1);
    const g = makeCreature(def, size);
    g.position.set(x, gY(x, z), z); g.rotation.y = Math.random() * 6.28; scene.add(g);
    // Barrows have their own tier and floor scaling.
    const [fH, fD] = def.beh !== 'passive' && !o.replica ? foeStrength(x, z, o.dungeon ? D?.site.tier : o.tier) : [1, 1];
    const partyK = NW.role === 'host' && def.beh !== 'passive' ? 1 + .35 * (targets().length - 1) : 1;  // co-op: +35% HP per extra player
    const [tH, tD] = !o.hpK && !o.dmgK && !o.raid && TUNE[type] || [1, 1];
    const hm = tH * diff.hp * (stars === 2 ? 3.5 : stars === 1 ? 2 : 1) * (o.hpK || 1) * fH * partyK;
    const e = { type, def, g, size, hp: def.hp * hm, maxHp: def.hp * hm, tune: tH * fH, dmg: def.dmg * tD * diff.dmg * (1 + stars * .5) * (o.dmgK || 1) * fD, stars, dungeon: !!o.dungeon, aggro: (def.beh === 'hostile' && !diff.passive) || !!o.raid, cd: rand(.25, .9), atk: null, atkT: 0, stun: 0, kb: new V3(), flash: 0, wander: null, wanderT: 0, raid: !!o.raid, small: !!o.small, life: 0, fade: 0, seen: false, hitT: 0, trail: [] };
    if (stars > 0 && !o.hpK && !o.dungeon && !o.replica && def.beh === 'hostile' && Math.random() < .6) {
      e.affix = pick(['swift', 'tough', 'vampire', 'burning']);
      if (e.affix === 'tough') { e.hp *= 1.6; e.maxHp *= 1.6; } if (e.affix === 'burning') e.dmg *= 1.35;
      e.def = { ...def, n: { swift: 'Швидкий', tough: 'Міцний', vampire: 'Вампір', burning: 'Палаючий' }[e.affix] + ' ' + def.n.toLowerCase(), speed: def.speed * (e.affix === 'swift' ? 1.4 : 1) };
      if (e.affix === 'burning') e.g.traverse(m => { if (m.isMesh && m.material?.emissive) { m.material = m.material.clone(); m.material.emissive.setHex(0x5a1a00); } });
    }
    e.home = new V3(x, 0, z); e.notice = 0; e.loseT = 0; e.returning = false; e.nid = ++NW.eid;
    enemies.push(e); return e;
  }
  const COIN_CH = .2, foeCoins = (tier, stars) => Math.ceil(rand(1.75, 5.25) * (1 + .6 * (tier - 1)) * (stars + 1)); // what an ordinary foe carries
  const dying = []; let hitStop = 0;
  // A foe falls away from the last blow. The bigger it is, the slower it goes down and the harder it lands; a strong one also stops time for a moment.
  const strong = e => !!(e.bossDef || e.champion || e.captain || e.guardian || e.mini || e.stars || e.lead || e.size >= 1.75);
  function foeFalls(e) {
    const s = e.size, big = strong(e), p = e.g.position, by = P.pos.distanceTo(p) < 7 + s && (e.flash > 0 || e.remote); if (e.line) e.line.visible = false;
    dying.push({ g: e.g, t: 0, side: Math.abs(e.flinchS || 0) > .15 ? Math.sign(e.flinchS) : Math.random() < .5 ? -1 : 1, back: (e.flinchF ?? 1) >= 0 ? 1 : -1, dur: clamp(.45 + s * .17, .5, 1.25), size: s, big, vx: (e.kb?.x || 0) * .55, vz: (e.kb?.z || 0) * .55, vy: 0 });
    burst(p.clone().add(new V3(0, s * .8, 0)), e.def.c1, big ? 22 : 10, big ? 6 : 4, .8); snd('kill', p, { pitch: 1.25 / Math.sqrt(s), big });
    if (by) { hitStop = Math.max(hitStop, e.bossDef ? .32 : big ? .2 : .09); P.shake = Math.max(P.shake, big ? .3 : .1); }
  }
  function updateDying(dt) {
    for (let i = dying.length - 1; i >= 0; i--) {
      const d = dying[i], p = d.g.position, dur = d.dur || .6; d.t += dt; animateDeath(d.g, Math.min(1, d.t / dur), d.side, d.back);
      if (d.vx || d.vz) { const x = p.x + d.vx * dt, z = p.z + d.vz * dt; if (!D || !D.blocked(x, z, .3)) { p.x = x; p.z = z; } d.vx *= Math.max(0, 1 - dt * 5); d.vz *= Math.max(0, 1 - dt * 5); }
      if (d.size) { const y = Math.max(gY(p.x, p.z), builder.supportY(p.x, p.z, p.y, .75)); if (p.y > y + .02) { d.vy -= 18 * dt; p.y = Math.max(y, p.y + d.vy * dt); } } // killed in the air: it drops
      if (!d.down && d.t > dur * .8) { d.down = true; const s = d.size || 1; burst(new V3(p.x, p.y + .15, p.z), 0x6b5f4c, d.big ? 14 : 6, d.big ? 4 : 2.4, .5); snd('thud', p, { pitch: 1.3 / Math.sqrt(s), vol: Math.min(1, .35 + s * .22) }); if (s >= 1.7 && P.pos.distanceTo(p) < 16) P.shake = Math.max(P.shake, Math.min(.35, s * .09)); }
      const stay = dur + (d.big ? 1.3 : .7); if (d.t > stay) for (const q of [d.g.userData.inner, ...d.g.userData.segs || []]) q.position.y -= (d.t - stay) * 1.1; if (d.t > stay + .9) { drop(d.g); dying.splice(i, 1); }
    }
  }
  function killEnemy(e) {
    const i = enemies.indexOf(e); if (i >= 0) enemies.splice(i, 1);
    if (e.minion && boss && TRICK[boss.def.id] === 'brood' && !brood(boss)) stagger(boss, 2.4, '💫 Лишився сам! Бий!');
    if (e.ruinGuard && !enemies.some(x => x.ruinGuard && x.ruinId === e.ruinId)) {
      st.flags.ruinGuards ||= {}; st.flags.ruinGuards[e.ruinId] = true;
      UI.banner('✔ Скарб звільнено', 'Охорону руїн переможено', '#7fe08a');
    }
    if (NW.role === 'host') NW.guests({ t: 'edie', nid: e.nid });
    if (NW.role === 'host' && D && (e.mini || e.guardian)) { NW.guests({ t: 'mini', m: e.mini, sp: mySpace() }); if (onlyGuests(e)) { if (e.mini) minibossLoot(e); if (e.guardian) guardianDown(); } }
    if (e.champion && NW.role === 'host') { NW.guests({ t: 'champ', id: e.champion.id }); if (onlyGuests(e)) championDown(e); }
    if (NW.role === 'host' && !e.bossDef) { for (const id of e.hitBy || []) if (id !== 'me') lootToGuest(e, id); if (onlyGuests(e)) return diedToGuests(e); }
    foeFalls(e); tactics.fell(e); st.stats.kills++; boneHeal();
    if (e.bossDef) { if (NW.role) NW.send({ t: 'bossdown', h: e.heat || 0, id: e.bossDef.id, x: e.g.position.x, z: e.g.position.z }); return bossDefeated(e); }
    dailyEvent('crowd', e.type, 1); if (e.stars > 0 || e.champion || e.mini) dailyEvent('elite', e.type, 1); if (e.sneaked) dailyEvent('sneak', e.type, 1);
    if (e.mini) minibossLoot(e);
    if (e.champion) championDown(e);
    if (e.guardian && D) guardianDown();
    if (e.sea) sea.slain();
    if (Math.random() < trophyChance(e)) dropTrophy(dropLand(e), e.g.position.x, e.g.position.z);
    if (e.mimic && D) { give('coin', 25 * D.site.tier, true); giveLoot(freshPlans(rollLoot(D.site.tier, Math.random, true, earned()))); }
    if (Math.random() < COIN_CH) give('coin', foeCoins(BIOMES[Math.min(4, P.biome)].tier, e.stars) * (blessed('gold') ? 2 : 1));
    const mult = (e.stars ? e.stars + 1 : 1) * (st.blood ? 2 : 1);
    for (const [it, a, b, ch] of e.def.drops || []) if (Math.random() < ch) give(it, Math.round(rand(a, b + .99) - .49) * mult * (lucky() ? 2 : 1));
    heroXp(Math.round(e.maxHp / 8 / (e.tune || 1)) + 2); skillXp('combat', 2);
    if (e.def.split && !e.small) for (let k = 0; k < 2; k++) { const s = spawnEnemy(e.type, e.g.position.x + rand(-1, 1), e.g.position.z + rand(-1, 1), { stars: 0, size: .6, small: true, hpK: .35 }); s.aggro = true; }
    if (e.raid && raid && !e.champion) { raid.left--; if (raid.left <= 0 && raid.waves <= 0) raidWon(); }
  }
  // ---------- kinds of damage: what suits this foe and what does not ----------
  const resOf = (e, ty) => (RESIST[e.bossDef ? e.bossDef.id : e.type] || {})[ty] ?? 1;
  const weakOf = e => Object.entries(RESIST[e.bossDef ? e.bossDef.id : e.type] || {}).filter(([, k]) => k >= 1.5).map(([t]) => DTYPE[t].i).join('');
  const soaked = e => !D && (WEATHER[st.wx?.type || 'clear'].p === 'rain' || gY(e.g.position.x, e.g.position.z) < WATER + .25); // rain or water: fire is weaker, frost stronger
  // ---------- lands and weapons: a club from the shore does little to what lives in the mountains ----------
  const landHere = e => e.bossDef ? e.bossDef.biome : e.land0 ??= D ? D.site.tier - 1 : world.biomeAt(e.g.position.x, e.g.position.z); // where it was met, not its kind: a skeleton of the first barrow stays easy
  const missing = (e, grit = gritOf(EQUIP[held()] || EQUIP.fists, lvlOf(held()))) => e.raid || e.tame || e.def.still || e.def.beh === 'passive' ? 0 : clamp(landHere(e) - grit, 0, 3);
  const holds = (e, grit) => (diff.passive || diff.hp < 1 ? GRIP_EASY : GRIP)[missing(e, grit)];
  function typeMul(e, o) { // o.ty: kind of the weapon, o.fx: element on it. Says it aloud now and then, so the player learns
    let k = o.ty ? resOf(e, o.ty) : 1; const el = o.fx ? resOf(e, o.fx) : 1, now = performance.now(), weak = weakOf(e), say = (t, c) => { if (now > (e.tyT || 0)) { e.tyT = now + 1600; UI.floatText(e.g.position.clone().add(new V3(0, e.size * 2 + 1.1, 0)), t, c); } };
    if (k < 1 && !st.tips.has('types')) { st.tips.add('types');  }
    if (k <= .25) say(`Ледь дряпає!${weak ? ' Спробуй ' + weak : ''}`, '#9fb4c8'); else if (o.fx && el === 0) say(`${DTYPE[o.fx].i} не діє`, '#9fb4c8'); else if (k < 1) say(`Опір${weak ? ' · слабкість ' + weak : ''}`, '#9fb4c8'); else if (k >= 1.5 || el >= 1.5) say(`${DTYPE[k >= 1.5 ? o.ty : o.fx].i} Слабке місце!`, '#ffd27a');
    return k + (o.fx && el >= 1.5 ? .2 : 0); // the right element adds to the blow at once, besides its burning or slowing
  }
  // o.player: hit by the player's melee; o.heavy: charged attack (breaks guards, staggers harder)
  // ---------- trophies ----------
  const LAND = {}; for (const b in SPAWNS) for (const [t] of SPAWNS[b]) if (ENEMIES[t].beh !== 'passive') LAND[t] ??= +b; Object.assign(LAND, { shade: 0, bandit: undefined, bandit_archer: undefined, ashbone: 4, ashbone_archer: 4, fort_lord: 4 });
  const landOf = e => LAND[e.type] ?? (D ? D.site.tier - 1 : world.biomeAt(e.g.position.x, e.g.position.z)), lore = land => Math.min(LORE.max, st.flags.lore?.[land] || 0);
  const dropLand = e => D && e.dungeon ? D.site.tier - 1 : landOf(e);
  // Who leaves a trophy: champions, the captains of rich treasures and barrow guardians always, a wild ★★ foe in a third of cases, a ★ one rarely
  const trophyChance = e => e.bossDef || e.def.beh === 'passive' || e.small || e.tame || e.mimic ? 0 : e.champion || e.captain || e.guardian || e.type === 'fort_lord' ? 1 : e.raid ? 0 : e.stars > 1 ? (e.dungeon ? .2 : .34) : e.stars ? .1 : 0;
  const trophyG = (() => { let geo; return () => geo ||= makeTrophy(); })(), trophyObjs = [];
  // It lies where the foe fell and shines until it is picked up; kept in the save, so it is never lost
  function dropTrophy(land, x, z) { (st.flags.trophyDrops ||= []).push({ k: 'tr' + (land + 1), x: +x.toFixed(1), z: +z.toFixed(1) }); AU.sfx('power', { vol: .5 }); if (!st.tips.has('trophy')) { st.tips.add('trophy'); UI.toast('💀 Сильний ворог лишив трофей. Підійди й підбери', 'gold'); } }
  function takeTrophy(d) {
    const L = st.flags.trophyDrops, i = L.indexOf(d); if (i < 0) return; L.splice(i, 1); give(d.k, 1, true); const land = +d.k[2] - 1; UI.banner(ITEMS[d.k].n, lore(land) >= LORE.max ? 'Повадки цих ворогів ти вже знаєш. Обміняй на монети в сумці.' : `Вивчи його в сумці (Tab): +4% шкоди ворогам ${TROPHY_OF[land]} назавжди`, '#ffd27a'); AU.sfx('pickup'); burst(new V3(d.x, P.pos.y + .8, d.z), 0xffc35a, 16, 3, .8, true); UI.markDirty();
  }
  function updateTrophies(dt) {
    const L = st.flags.trophyDrops || []; if (!L.length && !trophyObjs.length) return;
    for (const o of trophyObjs.slice()) if (!L.includes(o.d)) { scene.remove(o.g); trophyObjs.splice(trophyObjs.indexOf(o), 1); }
    for (const d of L.slice()) {
      const far = Math.hypot(d.x - P.pos.x, d.z - P.pos.z); if (far < 1.5 && !st.dead) { takeTrophy(d); continue; } // picked up by walking over it, so it never stands between the hero and a chest
      if (far > 60) { L.splice(L.indexOf(d), 1); give(d.k, 1); continue; } // left behind: it comes along by itself
      let o = trophyObjs.find(q => q.d === d); if (!o) { o = { d, g: trophyG().clone(), t: 0 }; scene.add(o.g); trophyObjs.push(o); beam(d.x, d.z, 0xffc35a); }
      o.t += dt; o.g.position.set(d.x, gY(d.x, d.z) + .55 + Math.sin(o.t * 2) * .06, d.z); o.g.rotation.y = o.t * .9; if (Math.random() < dt * 5) burst(o.g.position.clone(), 0xffc35a, 1, .7, .9, true);
    }
  }
  function studyTrophy(k) {
    const land = +k[2] - 1, F = st.flags.lore ||= {}, T = land + 1; if (!has(k)) return; st.inv[k]--;
    if (lore(land) >= LORE.max) { give('coin', 20 * T, true); give('dust', 1, true); UI.toast(`Повадки цих ворогів уже відомі: +${20 * T} 🪙 і рунний пил`, 'gold'); }
    else { F[land] = (F[land] || 0) + 1; heroXp(20 + 10 * T); AU.sfx('power'); UI.banner('Слабкі місця вивчено', `Вороги ${TROPHY_OF[land]}: +${Math.round(F[land] * LORE.dmg * 100)}% твоєї шкоди`, '#ffd27a'); }
    UI.markDirty();
  }
  // a blow too weak for this land: sparks and a dull clang instead of a wound
  const slip = (e, from) => { const p = e.g.position, d = new V3(from.x - p.x, 0, from.z - p.z).normalize(), at = p.clone().addScaledVector(d, e.size * .45).add(new V3(0, e.size * .9, 0)); burst(at, 0xffd890, 9, 7, .45, true); burst(at, 0x9aa2ad, 5, 3, .5); snd('clink', p, { pitch: .5 + Math.random() * .08, vol: .9 }); };
  function damageEnemy(e, dmg, from, o = {}) {
    const dull = o.hold < 1, slips = o.hold <= GRIP_EASY[2]; // undefined for all but the hero's own weapon
    if ((o.player || o.mine) && !o.by && !e.bossDef) dmg *= 1 + LORE.dmg * lore(landOf(e));
    if (e.remote) { // co-op guest: the host owns this foe
      const seen = dmg * typeMul(e, o);
      NW.host({ t: 'hit', nid: e.nid, dmg, heavy: !!o.heavy, player: !!o.player, ps: o.poise, kb: o.kb, big: !!o.big, ty: o.ty || null, fx: o.fx || null, x: from.x, z: from.z });
      if (slips) slip(e, from); else { e.flash = .14; recoil(e, from, o.heavy); snd('hit', e.g.position, { pitch: 1.2 / Math.sqrt(e.size) }); burst(e.g.position.clone().add(new V3(0, e.size * .8, 0)), e.def.c2 ?? e.def.c1, 6, 4); if (dull) snd('clink', e.g.position, { pitch: .6, vol: .4 }); }
      UI.floatText(e.g.position.clone().add(new V3(0, e.size * 1.8 + .5, 0)), Math.round(seen), dull ? '#aeb6c2' : '#ffe08a'); return;
    }
    if (o.player || o.by || o.mine) (e.hitBy ||= new Set()).add(o.by || 'me');
    if (D?.kind && (e.held || e.guardian)) dmg = barrows.hit(e, dmg);
    const ep = e.g.position, tag = (t, c) => UI.floatText(ep.clone().add(new V3(0, e.size * 2.2 + .8, 0)), t, c);
    if (o.player && !e.bossDef) {
      if (!e.aggro && !e.tame && e.def.beh !== 'passive' || (!e.aggro && e.def.beh === 'passive' && e.hitT <= 0)) { dmg *= 3; if (e.hp <= dmg) e.sneaked = true; tag('🗡 Скритний удар ×3', '#ffd27a'); }
      else if (e.def.guard && e.stun <= 0) {
        const fx = Math.sin(e.g.rotation.y), fz = Math.cos(e.g.rotation.y), ax = from.x - ep.x, az = from.z - ep.z, al = Math.hypot(ax, az) || 1;
        if ((fx * ax + fz * az) / al > .25) {
          if (o.heavy) { e.stun = 1.6; e.atk = null; tag('💥 Захист пробито!', '#ffb35a'); AU.sfx('parry'); }
          else { dmg *= .2; tag('🛡 Блок — бий важким (R) або зі спини', '#9fd8ff'); AU.sfx('block'); }
        }
      }
    }
    if (o.ty || o.fx) dmg *= typeMul(e, o);
    if (e.slowT > 0 && (o.heavy || o.ty === 'blunt') && !(e.shatT > performance.now())) { dmg *= 1.35; e.slowT = 0; e.shatT = performance.now() + 4000; tag('❄💥 Розкол ×1.35', '#bfefff'); burst(ep.clone().add(new V3(0, e.size, 0)), 0xbfefff, 14, 6, .7, true); } // frozen things break: one freezes, the other smashes
    if (o.player && e.aggro && e.stun <= 0) { const bx = ep.x - from.x, bz = ep.z - from.z, bl = Math.hypot(bx, bz) || 1; if ((Math.sin(e.g.rotation.y) * bx + Math.cos(e.g.rotation.y) * bz) / bl > .55) { dmg *= 1.3; if (!(e.backT > performance.now())) { e.backT = performance.now() + 1500; tag('🗡 У спину ×1.3', '#ffd27a'); } } }
    if (o.player && e.stun > 0 && !o.noCrit) { dmg *= 1.5; tag('✦ Крит ×1.5', '#ffe08a'); }
    // poise: enough damage in a short time staggers the foe
    if (o.player || o.pet) {
      const now = performance.now() / 1000; if (now - (e.poiseT || 0) > 3) e.poise = 0; e.poiseT = now;
      e.poise = (e.poise || 0) + dmg * (o.heavy ? 1.6 : 1) * (o.poise || 1);
      const th = e.maxHp * (e.bossDef ? .16 : .38);
      if (e.poise > th && e.stun <= 0) { e.poise = 0; e.stun = e.bossDef ? .9 : 1.4; e.atk = null; tag('😵 Оглушено!', '#ffd27a'); }
    }
    if (e.bossDef) dmg = bossHurt(e, dmg, o);
    e.hp -= dmg; e.aggro = true; e.hitT = 4; if (slips) slip(e, from); else { e.flash = .14; recoil(e, from, o.heavy); snd('hit', e.g.position, { pitch: 1.2 / Math.sqrt(e.size) }); if (dull) snd('clink', e.g.position, { pitch: .6, vol: .4 }); }
    const d = new V3(e.g.position.x - from.x, 0, e.g.position.z - from.z).normalize();
    if (!e.bossDef) e.kb.addScaledVector(d, Math.max(2, 8 - e.size * 2) * (o.heavy ? 2 : 1) * (o.kb || 1));
    if (!slips) burst(e.g.position.clone().add(new V3(0, e.size * .8, 0)), e.def.c2 ?? e.def.c1, 6, 4);
    UI.floatText(e.g.position.clone().add(new V3(0, e.size * 1.8 + .5, 0)), Math.round(dmg) || (dull ? '0' : '❄'), dull ? '#aeb6c2' : o.heavy || o.big ? '#ffb35a' : '#ffe08a', !dull && (o.heavy || o.big));
    if (e.hp <= 0) return killEnemy(e); // a silent kill warns nobody
    if (o.player || o.by || o.mine) { callPack(e); if (COWARDS.has(e.type) && ordinary(e) && !e.fled && e.hp < e.maxHp * .25) { e.fled = true; e.fleeT = 4.5; e.atk = null; e.hop = 0; tag('😨 Тікає!', '#9fd8ff'); } }
  }
  const ordinary = e => !e.bossDef && !e.tame && !e.trader && !e.raid && !e.dungeon && !e.mini && !e.champion && !e.captain && !e.ruinGuard;
  function callPack(e) { // the first wound: its kind nearby comes to help
    if (e.called || D || !PACK_KIN.has(e.type) || !ordinary(e)) return; e.called = true;
    for (const q of enemies) if (q !== e && q.type === e.type && !q.aggro && ordinary(q) && !q.remote && q.g.position.distanceTo(e.g.position) < 16) { q.aggro = true; q.returning = false; q.called = true; q.hitT = 4; UI.floatText(q.g.position.clone().add(new V3(0, q.size * 2 + .6, 0)), '❗', '#ffd27a'); }
  }

  const homeAt = at => { const b = builder.pieces.find(p => (p.id === 'bench' || p.id === 'bed') && Math.hypot(p.x - at.x, p.z - at.z) < 40); return !!b && builder.pieces.length >= 8; };
  function spawnManager() {
    if (boss || D || NW.remoteMode()) return;
    const C = pick(targets().filter(t => !t.dead)) || { pos: P.pos }, Cb = world.biomeAt(C.pos.x, C.pos.z);
    // Passive wildlife should not consume the hostile spawn budget. Otherwise
    // deer and other neutral creatures can fill the local cap and leave the
    // player with nothing to fight or loot from.
    let near = 0; for (const e of enemies) if (!e.bossDef && !e.tame && !e.trader && (e.aggro || e.def.beh === 'hostile') && e.g.position.distanceTo(C.pos) < 85) near++;
    const night = isNight(), calm = !night && !st.blood && homeAt(C.pos);
    if (calm && (near >= 1 || Math.random() < .6)) return; // time to build in peace
    const maxN = 3 + Math.ceil(BIOMES[Cb].tier / 2) + (night ? 2 : 0) + (diff.stars > .15 ? 1 : 0) + (st.blood ? 3 : 0);
    if (near >= maxN) return;
    for (let k = 0; k < 8; k++) {
      const a = Math.random() * 6.28, d = rand(55, 80), x = C.pos.x + Math.sin(a) * d, z = C.pos.z + Math.cos(a) * d;
      if (Math.abs(x) > 1900 || Math.abs(z) > 1900) continue;
      if (world.skerryAt(x, z)) continue; const h = gY(x, z), b = world.biomeAt(x, z);
      if (h < (b === 2 ? .15 : .6)) continue;
      if (builder.pieces.some(p => (p.id === 'bench' || p.id === 'fire' || p.id === 'oven') && Math.hypot(p.x - x, p.z - z) < 42)) continue;
      const list = SPAWNS[b].slice(); if (season() === 2 && b <= 1) list.push(['greywolf', 2.2]); if (night) list.push(['shade', st.day <= 1 ? .8 : st.day === 2 ? 2 : 4]); // first nights are gentler
      const quiet = st.day <= 1 && !night && Math.hypot(C.pos.x, C.pos.z) < 130, mild = quiet ? list.filter(([t]) => ENEMIES[t].beh !== 'hostile') : list; if (!mild.length) return; // the first day by the starting shore is for getting to know the game
      let type = weighted(mild);
      if (ENEMIES[type].night && !night) continue;
      const PACK = { icewolf: [2, 3], greywolf: [2, 4], wildling: [2, 3], ashhound: [2, 3], skeleton: [1, 3], leech: [2, 4], shade: [1, 2] }[type];
      const n = PACK ? PACK[0] + Math.floor(Math.random() * (PACK[1] - PACK[0] + 1)) : 1;
      for (let i = 0; i < n; i++) { const e = spawnEnemy(type, x + i * 1.5, z + (i % 2) * 1.5, i === 0 && n >= 3 && BIOMES[Cb].tier >= 2 ? { stars: 1 } : {}); if (i === 0 && n >= 3) { e.lead = true; e.def = { ...e.def, n: 'Ватажок: ' + e.def.n.toLowerCase() }; } tactics.settle(e); }
      if (type === 'shade' && !st.tips.has('night')) tip('night');
      return;
    }
  }

  // ---------- roaming champions ----------
  function spawnChampion(forceDef) {
    if (D || boss || enemies.some(e => e.champion)) return;
    const b = world.biomeAt(P.pos.x, P.pos.z), def = forceDef || CHAMPIONS.find(c => c.biome === b); if (!def) return;
    for (let k = 0; k < 30; k++) {
      const a = Math.random() * 6.28, d = rand(70, 95), x = P.pos.x + Math.sin(a) * d, z = P.pos.z + Math.cos(a) * d;
      if (gY(x, z) < .6 || world.biomeAt(x, z) !== b) continue;
      const e = spawnEnemy(def.base, x, z, { stars: 2, hpK: def.hpK, dmgK: def.dmgK, size: ENEMIES[def.base].size * def.size });
      e.champion = def; e.aggro = true; e.raid = true; e.def = { ...e.def, n: '💀 ' + def.n }; tell('champion', def.id);
      UI.banner(def.n, 'Хтось великий вийшов на твій слід', '#ff9d7a');
      AU.sfx('roar', { vol: .7 }); return e;
    }
  }
  function championDown(e) {
    const def = e.champion; st.flags.champs ||= {}; st.flags.champs[def.id] = (st.flags.champs[def.id] || 0) + 1;
    for (const k in def.loot) give(k, def.loot[k]); heroXp(120 + 60 * def.biome);
    UI.banner(`🏆 ${def.n} переможений!`, 'Здобич: ' + costStr(def.loot), '#ffd27a'); AU.sfx('victory');
    for (let i = 0; i < 4; i++) setTimeout(() => beam(e.g.position.x + rand(-3, 3), e.g.position.z + rand(-3, 3), 0xff9d7a), i * 150);
  }
  // ---------- bosses ----------
  // The first E at an altar tells what waits there, the second one within 15 s wakes the boss
  let looked = null;
  const lookedAt = (a, h) => looked?.a === a && looked.h === h && performance.now() < looked.until;
  function bossLook(a, heat) {
    const def = a.def, e = { bossDef: def }, hp = def.hp * diff.hp * (1 + .8 * (targets().length - 1)) * (1 + .5 * heat);
    looked = { a, h: heat, until: performance.now() + 15000 }; AU.sfx('ui');
    UI.guide(`${def.n}. E — розбудити.`);
  }
  function wakeBoss(a, heat) {
    if (boss || !canPay(a.def.offer) || lookedAt(a, heat)) { looked = null; summonBoss(a, false, heat); } else bossLook(a, heat);
  }
  // heat 1-3: the ★ challenge after the finale
  function summonBoss(alt, free = false, heat = 0) {
    const def = alt.def;
    if (boss) return UI.toast('Інший бос уже пробудився');
    if (!free && !canPay(def.offer)) return UI.toast(`Потрібне підношення: ${costStr(def.offer)}`);
    if (!free) take(def.offer);
    if (NW.remoteMode()) { NW.host({ t: 'summon', id: def.id, h: heat }); UI.banner(def.n, 'пробуджується…', '#' + def.glow.toString(16).padStart(6, '0')); return; }
    UI.banner(def.n, 'пробуджується…', '#' + def.glow.toString(16).padStart(6, '0'));
    P.shake = .6;
    for (let i = 0; i < 5; i++) setTimeout(() => beam(alt.x + rand(-6, 6), alt.z + rand(-6, 6), def.glow), i * 450);
    setTimeout(() => {
      const g = makeCreature(def, def.size, { boss: true, crown: def.crown });
      g.position.set(alt.x, gY(alt.x, alt.z), alt.z); scene.add(g);
      AU.sfx('roar');
      const friends = targets().length - 1, hp = def.hp * diff.hp * (1 + .8 * friends) * (1 + .5 * heat); // +80% for every friend, +50% for every ★
      boss = { nid: ++NW.eid, type: def.id, def, bossDef: def, g, size: def.size, hp, maxHp: hp, shells: 3, dmg: def.dmg * (1 + .1 * friends) * diff.dmg * (1 + .2 * heat), heat, stars: 0, aggro: true, cd: 2, atk: null, atkT: 0, stun: 0, kb: new V3(), flash: 0, alt, next: 0, aIdx: 0, trail: [], hitT: 99 };
      enemies.push(boss);
      burst(g.position.clone().add(new V3(0, 2, 0)), def.glow, 40, 10, 1.2, true);
    }, 2600);
  }
  function bossDefeated(e) {
    const def = e.bossDef;
    boss = null; UI.bossBar(null); zones.length = 0;
    if (e.heat) { // a ★ challenge: a lasting bonus instead of a trophy
      const bh = st.flags.bheat ||= {}, fresh = e.heat > (bh[def.id] || 0); bh[def.id] = Math.max(bh[def.id] || 0, e.heat);
      dailyEvent('heat', def.id, 1); give('coin', 50 * e.heat * (def.biome + 1), true); heroXp(120 * e.heat); AU.sfx('victory');
      UI.banner(`${'★'.repeat(e.heat)} ${def.n} підкорений!`, fresh ? '+2 до здоров\'я назавжди' : 'Монети й досвід твої', '#ffd27a'); saveGame(true); return;
    }
    st.bosses.add(def.id); AU.sfx('victory');
    if (def.lord) {
      if (!st.owned.has(def.reward)) st.owned.add(def.reward); give('coin', 60 + 40 * def.biome); heroXp(200 + 80 * def.biome);
      UI.banner(def.n + ' переможений!', def.unlock + ' — вибери в спорядженні (Tab)', '#ffd27a');
      for (let i = 0; i < 6; i++) setTimeout(() => beam(e.g.position.x + rand(-4, 4), e.g.position.z + rand(-4, 4), def.glow), i * 150);
      saveGame(true); return;
    }
    give(def.trophy, 1); heroXp(150); if (def.biome < 4) give('plan' + (def.biome + 2), 2);
    if (!st.powers.includes(def.power)) st.powers.push(def.power);
    st.activePower = def.power;
    UI.banner(def.n + ' переможений!', 'Відкрито: ' + def.unlock + ' · ' + POWERS[def.power].i + ' ' + POWERS[def.power].n + ' (G)', '#ffd27a');
    tip('boss');
    for (let i = 0; i < 6; i++) setTimeout(() => beam(e.g.position.x + rand(-4, 4), e.g.position.z + rand(-4, 4), def.glow), i * 150);
    if (def.id === 'b5') st.victory = true;
    saveGame(true);
  }
  const bossTag = (e, t, c) => UI.floatText(e.g.position.clone().add(new V3(0, e.size * 2.2 + 1.2, 0)), t, c, true);
  const stagger = (e, t, txt) => { e.stun = t; e.atk = null; e.hop = 0; bossTag(e, txt, '#ffd27a'); };
  const brood = e => TRICK[e.bossDef?.id] === 'brood' && enemies.some(q => q.minion && q.hp > 0);
  const bossState = e => e.shell > 0 ? ' · ❄ панцир: важкі удари (R)' : e.hot > 0 ? ' · 🔥 перегрівся' : e.stun > 0 ? ' · 💫 оглушений' : brood(e) ? ' · 🛡 під захистом помічників' : '';
  // what a blow really does to a boss
  function bossHurt(e, dmg, o) {
    if (wild.under(e)) return 0; // under the water
    const k = TRICK[e.bossDef.id], now = performance.now(), say = (t, c) => { if (now > (e.sayT || 0)) { e.sayT = now + 1800; bossTag(e, t, c); } }; e.quiet = 0;
    if (k === 'brood' && brood(e)) { say('🛡 Спершу вбий помічників', '#9fd8ff'); return dmg * .3; }
    if (e.hot > 0) return dmg * 1.6;
    if (k === 'shell') {
      if (e.shell > 0) { const hard = o.heavy || o.big || (o.poise || 1) > 2; e.shell -= dmg * (hard ? 2.5 : .5); if (!hard) say('❄ Бий важким (R)', '#9fd8ff'); if (e.shell <= 0) { burst(e.g.position.clone().add(new V3(0, e.size, 0)), 0xbfefff, 40, 9, 1, true); snd('parry', e.g.position, { range: 80 }); stagger(e, 2.4, '💥 Панцир розбито!'); } return 0; }
      if (e.shells > 0 && e.hp - dmg < e.maxHp * e.shells / 4) { const left = Math.max(0, e.hp - e.maxHp * e.shells / 4); e.shells--; e.shell = e.maxHp * .07; say('❄ Крижаний панцир!', '#bfefff'); snd('roar', e.g.position, { vol: .5, range: 80 }); return left; }
    }
    return dmg;
  }
  function bossTrick(e, dt) {
    if (e.hot > 0) e.hot -= dt; e.quiet = (e.quiet || 0) + dt; wild.move(e, dt);
    if (TRICK[e.bossDef.id] === 'regen' && e.quiet > 6 && e.hp < e.maxHp) { e.hp = Math.min(e.maxHp, e.hp + e.maxHp * .012 * dt); if ((e.healT = (e.healT || 0) - dt) <= 0) { e.healT = 1.5; bossTag(e, '💚 Лікується', '#8fe39a'); burst(e.g.position.clone().add(new V3(0, e.size, 0)), 0x7fe08a, 6, 3, .8, true); } }
  }
  function bossAttack(e, dt, d, toP, T) {
    const def = e.bossDef, s = e.size, rg = RAGE[def.id]; 
    if (!e.rage && rg && e.hp < e.maxHp * (e.heat >= 3 ? 1 : .5) && !e.atk) { // second phase
      e.rage = true; e.last = null; e.next = 0; NOTES.rage(def.id); tell('rage', def.id); P.shake = .6;
      e.atk = { k: 'nova', r: 8, wind: 1.3 }; e.atkT = 0; telegraph(e.g.position.x, e.g.position.z, 8, 1.3, def.glow); return true;
    }
    if (e.atk) {
      e.atkT += dt;
      const a = e.atk;
      switch (a.k) {
        case 'charge':
          if (e.atkT < .4) a.dir.copy(toP); // aims while it paws the ground, then runs straight
          if (e.atkT > .6 && e.atkT < 1.9) { e.g.position.addScaledVector(a.dir, def.speed * 2.6 * dt); if (!a.hit && T.pos.distanceTo(e.g.position) < s * .8 + 1) { a.hit = !T.roll; if (a.hit || !a.past) hurtT(T, e.dmg * 1.2, e.g.position, { melee: true, enemy: e }); a.past = true; } }
          if (e.alt && e.atkT > .6 && TRICK[def.id] === 'ram') { const q = Math.hypot(e.g.position.x - e.alt.x, e.g.position.z - e.alt.z); if (q > 6) a.far = true; else if (a.far && q < 3.6) { P.shake = .6; snd('boom', e.g.position, { range: 90 }); burst(e.g.position.clone().add(new V3(0, 1, 0)), 0x8b8b86, 26, 8); stagger(e, 5, '💫 Врізався у вівтар! Бий!'); break; } }
          if (e.atkT > 1.9 && !a.hit && TRICK[def.id] === 'ram') { e.atk = null; stagger(e, 2.2, '💫 Промахнувся! Бий!'); P.shake = .35; snd('boom', e.g.position, { range: 80 }); break; }
          if (e.atkT > 2.1) e.atk = null; break;
        case 'dive': wild.dive(e, T); break;
        case 'stomp': case 'sweep': case 'nova':
          if (!a.done && e.atkT > a.wind) { a.done = true; P.shake = .5; snd('boom', e.g.position, { range: 80 }); burst(e.g.position.clone().add(new V3(0, .3, 0)), def.glow, 30, 9, .8, true); inArea(e.g.position.x, e.g.position.z, a.r, T => hurtT(T, e.dmg * (a.k === 'nova' ? .8 : 1), e.g.position, { slow: a.k === 'nova', melee: a.k === 'sweep', enemy: e })); }
          if (e.atkT > a.wind + .4) e.atk = null; break;
        case 'bolts': case 'meteor':
          for (const m of a.marks) if (!m.done && e.atkT > m.at) {
            m.done = true;
            if (a.k === 'bolts') beam(m.x, m.z, def.glow); else { burst(new V3(m.x, gY(m.x, m.z) + .5, m.z), 0xff6a1a, 22, 8, .9, true); P.shake = .25; snd('boom', { x: m.x, z: m.z }, { range: 60, vol: .7 }); }
            inArea(m.x, m.z, 2.6, T => hurtT(T, e.dmg * .75, { x: m.x, z: m.z }, { fire: a.k === 'meteor' }));
          }
          if (e.atkT > 2.6) e.atk = null; break;
        case 'leap': { // jumps on the marked spot
          const t = clamp((e.atkT - .35) / .75, 0, 1); if (e.atkT > .35 && !a.done) { e.g.position.x = a.x0 + (a.x - a.x0) * t; e.g.position.z = a.z0 + (a.z - a.z0) * t; e.hop = Math.sin(t * Math.PI) * 5; }
          if (t >= 1 && !a.done) { a.done = true; e.hop = 0; P.shake = .5; snd('boom', e.g.position, { range: 80 }); burst(e.g.position.clone().add(new V3(0, .3, 0)), def.glow, 30, 9, .8, true); inArea(a.x, a.z, 5, T => hurtT(T, e.dmg * 1.1, { x: a.x, z: a.z })); }
          if (e.atkT > 1.7) e.atk = null; break;
        }
        case 'zones': if (e.atkT > 1.1) { for (const q of a.marks) addZone(q.x, q.z, 3, 7, def.glow, { dmg: e.dmg * .16, k: rg?.zone }); e.atk = null; } break;
        case 'ring':
          if (e.atkT > .9 + a.n * .55 && a.n < (e.heat ? 3 : 2)) { // rings of bolts with gaps to slip through
            const from = e.g.position.clone().add(new V3(0, 1.1, 0)), off = a.n * .22; a.n++;
            for (let i = 0; i < 14; i++) { const g = off + i / 14 * Math.PI * 2, dir = new V3(Math.sin(g), 0, Math.cos(g)); shoot(from.clone().addScaledVector(dir, s * .7), from.clone().addScaledVector(dir, 30), { color: def.glow, speed: 11, dmg: e.dmg * .45, slow: rg?.zone === 'slow', poison: rg?.zone === 'poison', size: .32 }); }
          }
          if (e.atkT > 2.6) e.atk = null; break;
        case 'bite': case 'melee':
          if (!a.done && e.atkT > .8) { a.done = true; if (d < s * 1.1 + 2.2 && facing(e, toP, .25)) hurtT(T, e.dmg, e.g.position, { melee: true, enemy: e }); }
          if (e.atkT > 1.35) e.atk = null; break;
        case 'web': case 'spit': case 'shards':
          if (!a.done && e.atkT > .6) {
            a.done = true;
            const from = muzzle(e.g.position.clone().add(new V3(0, s * 1.1, 0)), toP, s * .8);
            const n = a.k === 'shards' ? 9 : a.k === 'spit' ? 3 : 1, spread = a.k === 'shards' ? 1.1 : .35;
            for (let i = 0; i < n; i++) {
              const ang = Math.atan2(toP.x, toP.z) + (n > 1 ? (i / (n - 1) - .5) * spread : 0);
              const tgt = new V3(e.g.position.x + Math.sin(ang) * d, T.pos.y + 1, e.g.position.z + Math.cos(ang) * d);
              shoot(from, tgt, { color: a.k === 'web' ? 0xe8e8e8 : a.k === 'spit' ? 0x9cff3a : 0xbfefff, speed: 20, dmg: e.dmg * (a.k === 'shards' ? .45 : .6), poison: a.k === 'spit', slow: a.k !== 'spit', size: a.k === 'web' ? .5 : .3 });
            }
          }
          if (e.atkT > 1.05) e.atk = null; break;
        case 'summon':
          if (!a.done && e.atkT > .8) { a.done = true; const alive = enemies.filter(x => x.minion).length; for (let i = 0; i < Math.min(3, 6 - alive); i++) { const m = spawnEnemy(def.summon, e.g.position.x + rand(-5, 5), e.g.position.z + rand(-5, 5), { stars: 0, hpK: 1 }); m.aggro = true; m.minion = true; } burst(e.g.position.clone(), def.glow, 20, 6, .8, true); }
          if (e.atkT > 1.3) e.atk = null; break;
        case 'breath':
          if (e.atkT > .5 && e.atkT < 2.6) {
            if (!a.snd) { a.snd = true; snd('fireup', e.g.position, { vol: 1.5, range: 80 }); snd('roar', e.g.position, { vol: .5, range: 80 }); }
            const fwd = new V3(Math.sin(e.g.rotation.y), 0, Math.cos(e.g.rotation.y));
            const head = e.g.position.clone().add(new V3(0, s * 1.2, 0)).addScaledVector(fwd, s * 1.2);
            if (Math.random() < .7) { const o = head.clone(); parts.push({ o: new THREE.Mesh(pGeo, pMats.fire ||= new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff6a1a).multiplyScalar(5) })), v: fwd.clone().multiplyScalar(14).add(new V3(rand(-2, 2), rand(-1, 1.5), rand(-2, 2))), life: .7, max: .7 }); const pp = parts[parts.length - 1]; pp.o.position.copy(o); pp.o.scale.setScalar(3); scene.add(pp.o); }
            a.tick = (a.tick || 0) - dt;
            const toPl = new V3(T.pos.x - e.g.position.x, 0, T.pos.z - e.g.position.z); const dd = toPl.length();
            if (a.tick <= 0 && dd < 14 + s && toPl.normalize().dot(fwd) > .8) { a.tick = .25; hurtT(T, e.dmg * .22, e.g.position, { fire: true }); }
          }
          if (e.atkT > 2.8) { e.atk = null; if (TRICK[def.id] === 'heat') { e.hot = 3.5; e.next = Math.max(e.next, 2.4); bossTag(e, '🔥 Перегрівся! Бий!', '#ffb35a'); } } break;
      }
      return true;
    }
    e.next -= dt;
    if (e.next <= 0) {
      const all = [...new Set([...def.attacks, ...(e.rage ? rg.add : [])])], pool = all.filter(q => q !== e.last && !(q === 'summon' && brood(e))), k = pick(pool.length ? pool : all); // never the same twice in a row, and no second brood while the first one lives
      e.last = k; e.atk = { k }; e.atkT = 0; e.next = rand(2.2, 3.6) / (e.rage ? 1.35 : 1) / (e.hp < e.maxHp * .2 ? 1.25 : 1); // desperate at the end
      if (k === 'leap') { const L = Math.min(1, 22 / (d || 1)); Object.assign(e.atk, { x0: e.g.position.x, z0: e.g.position.z, x: e.g.position.x + (T.pos.x - e.g.position.x) * L, z: e.g.position.z + (T.pos.z - e.g.position.z) * L }); telegraph(e.atk.x, e.atk.z, 5, 1.1, def.glow); snd('roar', e.g.position, { vol: .5, range: 80 }); }
      if (k === 'zones') { e.atk.marks = []; for (let i = 0; i < 5; i++) { const x = T.pos.x + (i ? rand(-11, 11) : 0), z = T.pos.z + (i ? rand(-11, 11) : 0); e.atk.marks.push({ x, z }); telegraph(x, z, 3, 1.1, def.glow); } }
      if (k === 'ring') { e.atk.n = 0; telegraph(e.g.position.x, e.g.position.z, s * 1.4, .9, def.glow); }
      if (k === 'charge') e.atk.dir = new V3(toP.x, 0, toP.z).normalize();
      if (k === 'stomp') { e.atk.r = 7; e.atk.wind = 1; telegraph(e.g.position.x, e.g.position.z, 7, 1, def.glow); }
      if (k === 'sweep') { e.atk.r = 6.5; e.atk.wind = .8; telegraph(e.g.position.x, e.g.position.z, 6.5, .8, def.glow); }
      if (k === 'nova') { e.atk.r = 10; e.atk.wind = 1.2; telegraph(e.g.position.x, e.g.position.z, 10, 1.2, def.glow); }
      if (k === 'bolts' || k === 'meteor') {
        e.atk.marks = [];
        const n = k === 'bolts' ? 5 : 8;
        for (let i = 0; i < n; i++) { const x = T.pos.x + (i ? rand(-7, 7) : 0), z = T.pos.z + (i ? rand(-7, 7) : 0), at = 1.1 + i * .12; e.atk.marks.push({ x, z, at }); telegraph(x, z, 2.4, at, k === 'bolts' ? def.glow : 0xff5a10); }
      }
      if ((k === 'bite' || k === 'melee') && d > s * 1.1 + 3) { e.atk = null; e.next = .3; }
    }
    return false;
  }

  const glowOf = e => e.flash > 0 ? 0x662222 : e.shell > 0 ? 0x2a7ab0 : e.hot > 0 ? 0x8a3a00 : 0, slamR = e => Math.max(2.6, 3.2 * e.size / 2);
  // How long each boss attack winds up, holds and recovers, and the movement that shows it. Must follow the timing in bossAttack.
  const BOSS_BLOW = { dive: ['roar', .9, 2, .4], charge: ['charge', .6, 1.3, .2], stomp: ['slam', 1, .1, .3], sweep: ['sweep', .8, .1, .3], nova: ['roar', 1.2, .1, .3], bolts: ['cast', 1.1, .9, .6], meteor: ['cast', 1.1, .9, .6], leap: ['leap', .35, .75, .5], zones: ['cast', 1.1, .1, .3],
    ring: ['roar', .9, .8, .8], bite: ['over', .8, .1, .45], melee: ['over', .8, .1, .45], web: ['shot', .6, .1, .35], spit: ['shot', .6, .1, .35], shards: ['cast', .6, .1, .35], summon: ['roar', .8, .15, .35], breath: ['breath', .5, 2.1, .2] };
  const beat = (t, wind, hold, rec) => t < wind ? t / wind : t < wind + hold ? 1 : Math.min(2, 1 + (t - wind - hold) / rec);
  const facing = (e, toP, k) => Math.sin(e.g.rotation.y) * toP.x + Math.cos(e.g.rotation.y) * toP.z > k;
  // a hit makes a foe recoil from the side it came from; runs after animateCreature
  function pose(e, dt) {
    const u = e.g.userData, n = u.inner; if (!n || u.shape === 'serpent' || u.shape === 'hydra') return;
    if (e.flinch > 0) e.flinch = Math.max(0, e.flinch - dt * 4.5);
    const f = e.flinch || 0; n.rotation.x -= f * .38 * (e.flinchF ?? 1); n.rotation.z += f * .3 * (e.flinchS || 0) + (e.stun > 0 ? Math.sin(clock * 9) * .06 : 0);
    if (u.shape !== 'frog') n.scale.set(1 + f * .1, 1 - f * .13, 1 + f * .1);
  }
  function recoil(e, from, heavy) {
    const a = angDiff(e.g.rotation.y, Math.atan2(from.x - e.g.position.x, from.z - e.g.position.z)); e.flinch = heavy ? 1 : .65; e.flinchF = Math.cos(a); e.flinchS = Math.sin(a);
  }
  // close attacks need about the same height: a wolf cannot bite somebody standing on a platform above it
  const level = (e, T) => Math.abs(T.pos.y - e.g.position.y) < 1 + e.size * .6;
  const strikers = (T, me) => { let n = 0; for (const q of enemies) if (q !== me && q.atk && !q.bossDef && !q.tame && (q.atk.k === 'melee' || q.atk.k === 'slam') && Math.hypot(q.g.position.x - T.pos.x, q.g.position.z - T.pos.z) < 5) n++; return n; };
  // Barrows: the way through the rooms. dist = steps to the target's cell, worked out again when it changes cell.
  const flow = new Map();
  function flowTo(T) {
    const N = D.N, i = Math.floor((T.pos.x - D.ox) / D.CELL), j = Math.floor((T.pos.z - D.oz) / D.CELL), key = T.id || 'me', old = flow.get(key);
    if (old && old.D === D && old.c === j * N + i) return old.dist;
    const dist = new Int16Array(N * N).fill(-1), q = [j * N + i]; if (i >= 0 && j >= 0 && i < N && j < N) dist[q[0]] = 0; else q.length = 0;
    for (let h = 0; h < q.length; h++) { const c = q[h], x = c % N; for (const n of [x > 0 ? c - 1 : -1, x < N - 1 ? c + 1 : -1, c - N, c + N]) if (n >= 0 && n < N * N && D.open[n] && dist[n] < 0) { dist[n] = dist[c] + 1; q.push(n); } }
    flow.set(key, { D, c: j * N + i, dist }); return dist;
  }
  const turn = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return new V3(v.x * c + v.z * s, 0, v.z * c - v.x * s); };
  function steer(e, dir, d, T, dt) {
    const p = e.g.position;
    if (D && d > 3) { // follow the passages instead of pushing against a wall
      const N = D.N, C = D.CELL, i = Math.floor((p.x - D.ox) / C), j = Math.floor((p.z - D.oz) / C), dist = flowTo(T), here = dist[j * N + i];
      if (here > 1) { let best = null, bd = here; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const v = i + a >= 0 && i + a < N && j + b >= 0 && j + b < N ? dist[(j + b) * N + i + a] : -1; if (v >= 0 && v < bd) { bd = v; best = [i + a, j + b]; } } if (best) dir = new V3(D.ox + (best[0] + .5) * C - p.x, 0, D.oz + (best[1] + .5) * C - p.z).normalize(); }
    } else if (d > 4 && d < 16 && !e.raid && e.nid % 3) dir = turn(dir, (e.nid % 3 === 1 ? 1 : -1) * .5); // packs come from the sides
    if (e.wanted > 1e-4 && e.moved < e.wanted * .35) e.stuckT = (e.stuckT || 0) + dt; else e.stuckT = Math.max(0, (e.stuckT || 0) - dt * 2);
    if (e.stuckT > .35) { e.stuckT = 0; e.sideT = .7; e.side = Math.random() < .5 ? 1.25 : -1.25; } // walk around a tree, a rock or a corner
    if (e.sideT > 0) { e.sideT -= dt; dir = turn(dir, e.side); }
    return dir;
  }
  // patches of bad ground a boss leaves behind: stand clear until they fade
  const zones = [];
  function addZone(x, z, r, life, color, o = {}) {
    if (NW.role === 'host') NW.guests({ t: 'zone', x, z, r, l: life, c: color, sp: mySpace() });
    const y0 = gY(x, z), geo = new THREE.RingGeometry(.01, 1, 32, Math.max(2, Math.round(r / 1.2))).rotateX(-Math.PI / 2), v = geo.attributes.position; // lies on the slope, so its edge can be seen
    for (let i = 0; i < v.count; i++) v.setY(i, clamp(gY(x + v.getX(i) * r, z + v.getZ(i) * r) - y0, -3, 3) / r);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.4), transparent: true, opacity: .38, depthWrite: false, side: THREE.DoubleSide }));
    m.position.set(x, y0 + .14, z); m.scale.setScalar(r); scene.add(m); fx.push({ o: m, life, max: life, kind: 'zone' }); if (!o.visual) zones.push({ x, z, r, life, tick: .4, ...o });
  }
  function updateZones(dt) {
    for (let i = zones.length - 1; i >= 0; i--) {
      const q = zones[i]; q.life -= dt; q.tick -= dt;
      if (q.tick <= 0) { q.tick = .6; inArea(q.x, q.z, q.r, T => Math.abs(T.pos.y - gY(q.x, q.z)) < 2 && hurtT(T, q.dmg, null, { slow: q.k === 'slow', poison: q.k === 'poison', fire: q.k === 'fire' })); }
      if (q.life <= 0) zones.splice(i, 1);
    }
  }
  const tactics = createTactics({ THREE, enemies, world, UI, rand, angDiff, D: () => D, gY, level, telegraph, addZone, burst, snd, inArea, hurtT, passive: () => diff.passive, wall: (e, T) => wallHit(new V3(e.g.position.x, e.g.position.y + 1, e.g.position.z), new V3(T.pos.x, T.pos.y + 1, T.pos.z)), near: p => Math.hypot(p.x - P.pos.x, p.z - P.pos.z), shake: k => { P.shake = Math.max(P.shake, k); } }); // how the foes of each land fight
  function updateEnemies(dt) {
    tactics.tick(dt); const night = isNight(), fires = [...hearths(), ...piecesOf('brazier')];
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i]; if (!e) continue; // several foes can die within one step
      try {
      const p = e.g.position, def = e.def;
      if (e.remote) { replicaStep(e, dt); continue; }
      e.life += dt;
      const T = pickTarget(e);
      const toP = new V3(T.pos.x - p.x, 0, T.pos.z - p.z), d = toP.length() || .001; toP.divideScalar(d);
      if (!e.bossDef && !e.tame && !e.trader && !e.camp && d > 150) { /* the guards of a camp stay: without them its treasure would be free */ drop(e.g); enemies.splice(i, 1); continue; }
      if (d > 80 && !e.aggro && !e.bossDef && !e.tame && !e.raid && !e.champion && e.flash <= 0) continue; // optimisation: idle foes far away don't think
      if (e.dot) { e.dot.t -= dt; if (!(e.shell > 0) && !(e.bossDef && wild.under(e)) && !(e.bossDef && brood(e))) e.hp -= e.dot.dps * dt; e.dot.tick -= dt; if (e.dot.tick <= 0) { e.dot.tick = .5; burst(p.clone().add(new V3(0, e.size, 0)), e.dot.c, 3, 2, .4, true); } if (e.hp <= 0) { killEnemy(e); continue; } if (e.dot.t <= 0) e.dot = null; }
      if (e.slowT > 0) e.slowT -= dt; if (e.shyT > 0) e.shyT -= dt;
      if (e.bossDef && d > 220) { UI.toast(def.n + ' повернувся до вівтаря'); drop(e.g); enemies.splice(i, 1); boss = null; UI.bossBar(null); for (const k in def.offer) give(k, def.offer[k], true); continue; }
      e.flash -= dt; e.hitT -= dt;
      for (const m of e.g.userData.mats) if (m.emissive) m.emissive.setHex(glowOf(e));
      if (e.held) { e.notice = 0; e.stun = 0; e.kb.set(0, 0, 0); e.netSp = e.netAtk = 0; animateCreature(e.g, dt, 0, 0, clock); pose(e, dt); continue; } // the sworn dead of a barrow stand still until somebody wakes them
      if (def.still) { // gates, engines and furnaces of a stronghold: siege.js decides what they do
        p.set(e.home.x, e.baseY ?? p.y, e.home.z); e.kb.set(0, 0, 0); e.stun = 0; e.g.rotation.y = e.turn || 0; e.netSp = 0; e.netAtk = e.draw || 0; animateCreature(e.g, dt, 0, e.draw || 0, clock, 'over'); pose(e, dt); continue;
      }
      if (e.parried) { // its blow was turned aside
        const t0 = e.parried; e.parried = 0; if (e.bossDef) { const th = e.maxHp * .16, now = performance.now() / 1000; if (now - (e.poiseT || 0) > 3) e.poise = 0; e.poiseT = now; e.poise = (e.poise || 0) + th * .4; if (e.poise > th && !(e.stun > 0) && e.atk?.k !== 'dive') { e.poise = 0; stagger(e, t0 * .8, 'Відкрився!'); } }
        else if (!(e.shell > 0) && !e.def.still) { e.stun = Math.max(e.stun, t0); e.atk = null; e.hop = 0; }
      }
      if (e.sea) { const k = sea.hunt(e, dt, T); if (e.gone) { drop(e.g); enemies.splice(i, 1); continue; } animateCreature(e.g, dt, e.netSp, k, clock, 'charge'); e.trail.unshift(p.clone()); if (e.trail.length > 70) e.trail.pop(); updateSerpentTrail(e.g, e.trail); continue; }
      if (e.bossDef) bossTrick(e, dt); else if (!e.fury && (e.mini || e.champion || e.captain) && e.hp < e.maxHp / 2) { e.fury = true; e.def = { ...e.def, speed: e.def.speed * 1.2 }; bossTag(e, '😡 Лють!', '#ff7a5e'); snd('roar', p, { vol: .5 }); } // half dead: faster and angrier
      let sp = 0, dir = null, atkK = 0, plan = null;
      if (e.tame || e.trader) { const r = petAI(e, dt, d, toP); dir = r.dir; sp = r.sp; atkK = r.atkK || 0; }
      else if (e.stun > 0) { e.stun -= dt; }
      else if (e.bossDef) {
        const busy = bossAttack(e, dt, d, toP, T);
        if (!busy && d > e.size * 1.2 + 1.5) { dir = toP; sp = def.speed; }
        if (e.atk) { const a = e.atk, c = BOSS_BLOW[a.k]; atkK = beat(e.atkT, a.wind || c[1], c[2], c[3]); e.clip = c[0]; }
        UI.bossBar(def.n + ' ' + weakOf(e) + bossState(e), e.hp / e.maxHp);
      } else if (e.lurk) tactics.lurk(e, dt, d, toP, T);
      else {
        if (def.night && !night) { e.fade += dt; dir = toP.clone().negate(); sp = def.speed * 1.2; if (e.fade > 6) { burst(p.clone().add(new V3(0, 1, 0)), 0x222428, 12, 4); drop(e.g); enemies.splice(i, 1); continue; } }
        else if (def.beh === 'passive') { if (d < 16 || e.hitT > 0) { dir = toP.clone().negate(); sp = def.speed; } }
        else {
          // notice the player (short "!" delay), but not while walking back home
          const sense = (night ? 24 : 17) * (T.blocking ? .8 : 1) * (Math.hypot(T.vel.x, T.vel.z) > 7 ? 1.25 : 1);
          if (!e.aggro && def.beh === 'hostile' && !diff.passive && (!e.returning || d < 8) && !(e.shyT > 0 && !level(e, T)) && d < sense) {
            e.notice += dt;
            if (e.notice === dt) UI.floatText(p.clone().add(new V3(0, e.size * 2 + .6, 0)), '❗', '#ffd27a');
            if (e.notice > .7) { e.aggro = true; e.notice = 0; e.returning = false; if (def.shape === 'wolf' || def.shape === 'golem' || def.shape === 'biped') snd('growl', p, { pitch: def.shape === 'wolf' ? 1.3 : .8 / e.size }); }
          } else if (!e.aggro) e.notice = 0;
          if (e.aggro && T.dead) e.aggro = false;
          // give up the chase: player far away for a while, or dragged too far from home (not raiders / dungeon foes)
          if (e.aggro && !e.raid && !e.dungeon) {
            const far = d > (night ? 38 : 30) || Math.hypot(p.x - e.home.x, p.z - e.home.z) > 75;
            e.loseT = far ? e.loseT + dt : 0;
            if (e.loseT > 2.5 && e.hitT <= 0) { e.aggro = false; e.returning = true; e.loseT = 0; e.atk = null; UI.floatText(p.clone().add(new V3(0, e.size * 2 + .6, 0)), '💤', '#9fd8ff'); }
          }
          if (e.aggro) {
            // raiders smash buildings that stand in their way
            const smash = e.raid && !e.atk && (d > 4 || !level(e, T)) && builder.pieces.find(q => Math.hypot(q.x - p.x, q.z - p.z) < 1.9 && Math.abs(q.y - p.y) < 2.5 && canSmash(q));
            const fire = !smash && def.fearFire && fires.find(f => Math.hypot(f.x - p.x, f.z - p.z) < 8);
            if (smash) { e.cd -= dt; atkK = e.cd > 1.2 ? 1 + (1.7 - e.cd) * 2 : Math.max(0, 1 - e.cd / .7); e.clip = 'over'; if (e.cd <= 0) { e.cd = 1.7; raidHit(smash, e.dmg * .9); } }
            else if (e.fleeT > 0) { e.fleeT -= dt; dir = toP.clone().negate(); sp = def.speed * .85; if (e.fleeT <= 0 && e.lost) { e.lost = e.aggro = false; e.returning = true; } } // hurt: runs, then comes back
            else if (fire) { dir = new V3(p.x - fire.x, 0, p.z - fire.z).normalize(); sp = 2.5; }
            else if (e.atk) {
              const A = e.atk; e.atkT += dt; e.clip = A.clip || A.k; atkK = beat(e.atkT, A.wind, A.k === 'charge' ? .85 : A.k === 'leap' ? .45 : .1, .3);
              if (e.atk.k === 'leap') {
                const lt = e.atkT - e.atk.wind;
                if (lt > 0 && lt < .45) { dir = e.atk.dir; sp = e.atk.dist / .45; e.hop = A.from ? A.from * (1 - (lt / .45) ** 2) : Math.sin(lt / .45 * Math.PI) * (1 + e.size * .4); }
                if (lt >= .45 && !e.atk.hit) { e.atk.hit = true; e.hop = 0; burst(p.clone().add(new V3(0, .2, 0)), def.c1, 10, 4, .6); if (d < 1.9 + e.size * .6 && level(e, T)) hurtT(T, e.dmg * (A.dmgK || 1.25), p, { melee: true, enemy: e, poison: def.poison }); }
                if (lt > .85) { e.atk = null; e.hop = 0; e.cd = rand(1.4, 2.4); }
              }
              else if (e.atk.k === 'charge') { tactics.run(e, dt, toP, atkK); if (e.atkT > e.atk.wind) { dir = e.atk.dir; sp = def.speed * 2.3; if (!e.atk.hit && d < 1.4 + e.size * .5 && level(e, T)) { e.atk.hit = true; hurtT(T, e.dmg, p, { melee: true, enemy: e }); } } if (e.atkT > e.atk.wind + 1.05) { e.atk = null; e.cd = rand(1.5, 2.5); } }
              else if (e.atk.k === 'melee' && atkK < .72 && d > 1.1 + e.size * .45 && level(e, T)) { dir = toP; sp = def.speed; } // presses on while it winds up; from the last quarter on it is committed
              else if (!e.atk.done && e.atkT >= e.atk.wind) {
                e.atk.done = true;
                if (e.atk.k === 'melee' && d < 2 + e.size * .7 && level(e, T) && facing(e, toP, .4)) hurtT(T, e.dmg * (e.atk.dmgK || 1), p, { melee: true, enemy: e, poison: def.poison });
                if (e.atk) tactics.land(e);
                if (e.atk?.k === 'slam') { burst(p.clone().add(new V3(0, .3, 0)), 0x6a5a40, 18, 6); P.shake = .3; snd('boom', p, { vol: .7 }); inArea(p.x, p.z, slamR(e), T => level(e, T) && hurtT(T, e.dmg, p, { melee: true, enemy: e })); }
                if (e.atk?.k === 'ranged') shoot(muzzle(p.clone().add(new V3(0, 1.2 * e.size, 0)), toP, .8), T.pos.clone().add(new V3(0, 1, 0)).addScaledVector(T.vel, .3), { ...def.proj, dmg: e.dmg, arc: def.shape === 'golem', aoe: def.shape === 'golem' ? 2.2 : 0 });
              }
              if (e.atk && e.atk.k !== 'charge' && e.atk.k !== 'leap' && e.atkT > e.atk.wind + .35) { e.atk = null; e.cd = (def.atk === 'slam' ? 2.6 : def.atk === 'ranged' ? rand(2, 3) : rand(1, 1.7)) * (e.fury ? .55 : 1); }
            } else if (plan = tactics.plan(e, dt, d, toP, T)) { dir = plan.dir; sp = plan.sp; }
            else {
              e.cd -= dt;
              const reach = 1.7 + e.size * .6;
              if (def.shape === 'golem' && d < slamR(e) - .15) { if (e.cd <= 0) { e.atk = { k: 'slam', wind: .9 }; e.atkT = 0; telegraph(p.x, p.z, slamR(e), .9); } } // a golem does not run away: up close it pounds the ground
              else if (def.atk === 'ranged') {
                if (d < 7) { dir = def.shape === 'golem' ? toP : toP.clone().negate(); sp = def.speed; } else if (d > 15) { dir = toP; sp = def.speed; } else { dir = new V3(-toP.z, 0, toP.x); sp = def.speed * .4; }
                if (e.blindT > 0) { e.blindT -= dt; dir = toP; sp = def.speed; } // a wall in between: come closer instead of shooting at it
                if (e.cd <= 0 && d < 20 && wallHit(p.clone().add(new V3(0, 1.2 * e.size, 0)), new V3(T.pos.x, T.pos.y + 1, T.pos.z))) { e.cd = .4; e.blindT = .7; }
                else if (e.cd <= 0 && d < 20) e.atk = { k: 'ranged', wind: .7, clip: def.shape === 'golem' ? 'over' : def.shape !== 'biped' || /лучник/i.test(def.n) ? 'shot' : 'cast' }, e.atkT = 0;
              } else if (d < 5 && !level(e, T)) { // out of reach: prowl around for a moment, then give up and leave
                e.lostT = (e.lostT || 0) + dt; const side = e.nid % 2 ? 1 : -1; if (e.lostT < 2.5) { dir = toP; sp = def.speed; } else { dir = new V3(-toP.z * side - toP.x * .4, 0, toP.x * side - toP.z * .4).normalize(); sp = def.speed * .6; } // first it tries to get up there
                if (e.lostT > 5 && !e.raid && !e.champion && !e.dungeon) { e.lostT = 0; e.aggro = false; e.returning = true; e.atk = null; e.shyT = 12; UI.floatText(p.clone().add(new V3(0, e.size * 2 + .6, 0)), '💤', '#9fd8ff'); }
              } else if (def.atk === 'charge' && d > 4 && d < 12 && e.cd <= 0) { e.atk = { k: 'charge', wind: .8, dir: toP.clone() }; e.atkT = 0; snd('growl', p, { pitch: 1.6 / e.size, vol: .5 }); }
              else if (def.atk === 'leap' && d > 3.2 && d < 10 && e.cd <= 0) { e.atk = { k: 'leap', wind: .5, dir: toP.clone(), dist: d - 1 }; e.atkT = 0; telegraph(T.pos.x, T.pos.z, 1.8, .95); snd('growl', p, { pitch: 1.5 / e.size, vol: .5 }); }
              else if (d > reach) { dir = toP; sp = def.speed; }
              else if (e.cd <= 0 && strikers(T, e) >= 2) { const side = e.nid % 2 ? 1 : -1; dir = new V3(-toP.z * side, 0, toP.x * side); sp = def.speed * .4; } // two strike at once, the others circle
              else if (e.cd <= 0) { const el = e.mini || e.champion || e.captain, sl = el && (e.blows = (e.blows || 0) + 1) % 3 === 0; e.atk = def.atk === 'slam' || sl ? { k: 'slam', wind: .9 } : Math.random() < .35 ? { k: 'melee', wind: .75, dmgK: 1.25, clip: def.shape === 'biped' ? 'over' : 'slam' } : { k: 'melee', wind: .45, clip: def.shape === 'biped' ? 'sweep' : 'over' }; e.atkT = 0; if (e.atk.k === 'slam') telegraph(p.x, p.z, slamR(e), .9); }
            }
          } else {
            if (e.returning) { const hx = e.home.x - p.x, hz = e.home.z - p.z, hd = Math.hypot(hx, hz); if (hd < 4) e.returning = false; else { dir = new V3(hx / hd, 0, hz / hd); sp = def.speed * .7; } }
            else { e.wanderT -= dt;
            if (e.wanderT <= 0) { e.wanderT = rand(3, 7); e.wander = Math.random() < .55 ? new V3(rand(-1, 1), 0, rand(-1, 1)).normalize() : null; }
            if ((e.ruinGuard || e.camp) && Math.hypot(p.x - e.home.x, p.z - e.home.z) > 6) { e.wander = new V3(e.home.x - p.x, 0, e.home.z - p.z).normalize(); e.wanderT = 1; } // guards keep to what they guard
            if (e.wander) { dir = e.wander; sp = def.speed * .3; } }
          }
        }
      }
      if (dir && sp && !plan && !e.atk && !e.tame && !e.trader && !e.bossDef && e.aggro) dir = steer(e, dir, d, T, dt);
      // movement
      const ox = p.x, oz = p.z;
      if (e.slowT > 0) sp *= .45;
      if (dir && sp) { p.x += dir.x * sp * dt; p.z += dir.z * sp * dt; }
      p.x += e.kb.x * dt; p.z += e.kb.z * dt; e.kb.multiplyScalar(Math.max(0, 1 - dt * 6));
      if (!e.bossDef) {
        const near = world.query(p.x, p.z, 2.5, qbuf);
        for (const r of near) { if (!r.r || RES[r.kind].pickup || RES[r.kind].bush) continue; const dx = p.x - r.x, dz = p.z - r.z, mn = r.r + .4 * e.size, dd = Math.hypot(dx, dz); if (dd < mn && dd > 1e-3) { p.x += dx / dd * (mn - dd); p.z += dz / dd * (mn - dd); } }
        if (!(e.leapT > 0)) { tmpV.set(p.x, p.y, p.z); builder.collide(tmpV, .45 * e.size); p.x = tmpV.x; p.z = tmpV.z; }
      }
      const gh = gY(p.x, p.z);
      if (!e.sea && gh < (def.shape === 'blob' || def.shape === 'frog' || e.bossDef ? -1.4 : -.7)) { p.x = ox; p.z = oz; }
      if (e.sea && gh > -1.5) { p.x = ox; p.z = oz; }
      if (D) { if (D.blocked(p.x, oz, .35 * e.size)) p.x = ox; if (D.blocked(p.x, p.z, .35 * e.size)) p.z = oz; }
      p.y = e.sea ? -.7 : Math.max(gY(p.x, p.z), e.bossDef || def.shape === 'blob' ? -1 : -10);
      const sup = builder.supportY(p.x, p.z, Math.max(p.y, e.footY ?? p.y), e.bossDef ? 1.6 : .75); if (sup > p.y) p.y = sup; e.footY = p.y; // stairs and steps, but no jump onto a two-metre platform
      if (!e.bossDef && !e.tame) { tactics.crash(e, ox, oz, dir && sp ? sp * dt : 0, dt); tactics.lift(e, dt); }
      if (e.hop) p.y += e.hop;
      e.moved = Math.hypot(p.x - ox, p.z - oz); e.wanted = dir && sp ? sp * dt : 0;
      const face = (e.fleeT > 0 || plan?.turn) && dir ? Math.atan2(dir.x, dir.z) : e.aggro || e.bossDef ? Math.atan2(toP.x, toP.z) : dir ? Math.atan2(dir.x, dir.z) : e.g.rotation.y;
      // committed to the blow: it no longer turns after you, so a step or a roll aside makes it miss; a breath sweeps round slowly
      const committed = e.atk && atkK > .72 && atkK < 1.3 && e.atk.k !== 'breath';
      if (!committed) e.g.rotation.y += angDiff(e.g.rotation.y, face) * Math.min(1, dt * (e.atk?.k === 'breath' && atkK >= 1 ? 1.4 : 7));
      e.netSp = dir && sp ? sp : 0; e.netAtk = atkK; e.g.userData.stun = e.stun > 0;
      animateCreature(e.g, dt, dir && sp ? sp : 0, atkK, clock, e.clip); pose(e, dt); if (e.tame) herd.pose(e, dt, clock); else if (def.shape === 'wolf') tactics.look(e, toP, !!plan?.turn, dt);
      if (def.shape === 'serpent') { e.trail.unshift(p.clone()); if (e.trail.length > 70) e.trail.pop(); updateSerpentTrail(e.g, e.trail); }
      } catch (err) { // one broken foe must not stop the whole game: report it, and remove it if it keeps failing
        crash(err, `enemy ${e.type}`);
        if ((e.errs = (e.errs || 0) + 1) > 20 && !e.tame && !e.bossDef) { if (e.remote) dropReplica(e.nid, false); else { drop(e.g); const k = enemies.indexOf(e); if (k >= 0) enemies.splice(k, 1); } }
      }
    }
  }
  // Each part of the frame runs on its own, so an error in one of them never freezes the rest.
  const crash = (err, where) => game.onCrash ? game.onCrash(err, where) : console.error(where, err);
  const safe = (where, fn, dt) => { try { fn(dt); } catch (err) { crash(err, where); } };
  const qbuf = [], tmpV = new V3(), emptyBushes = new Set();

  // Where a shot from a to b is stopped by a wall (null = it is not): buildings and stones above, the rooms of a barrow below
  function wallHit(a, b) {
    if (!D) return builder.wallHit(a, b);
    const L = a.distanceTo(b), n = Math.max(1, Math.ceil(L / .15)), q = a.clone(); if (D.blocked(a.x, a.z, .05)) return null;
    for (let i = 1; i <= n; i++) { const x = lerp(a.x, b.x, i / n), z = lerp(a.z, b.z, i / n); if (D.blocked(x, z, .05)) return q; q.set(x, lerp(a.y, b.y, i / n), z); } return null;
  }
  const segA = new V3(), segD = new V3();
  // how close the way from a to b passes by the point c
  const passes = (a, b, c) => { segD.copy(b).sub(a); const l = segD.lengthSq(), t = l ? clamp(segA.copy(c).sub(a).dot(segD) / l, 0, 1) : 0; return segA.copy(a).addScaledVector(segD, t).distanceTo(c); };
  function updateProjectiles(dt) {
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      const mp = pr.m.position, was = mp.clone();
      pr.vel.y -= pr.gravity * dt; mp.addScaledVector(pr.vel, dt); pr.life -= dt;
      const wall = wallHit(was, mp); if (wall) mp.copy(wall);
      let hit = false;
      if ((pr.trail = (pr.trail || 0) - dt) <= 0) { pr.trail = .04; burst(mp, pr.color, 1, .5, .4, true); }
      if (pr.visual) hit = [P.pos, ...NW.players().map(r => r.pos)].some(q => passes(was, mp, tmpV.set(q.x, q.y + 1, q.z)) < pr.r + .6); // the host deals the damage, here it only bursts
      for (const T of pr.visual ? [] : targets()) {
        if (hit) break;
        if (passes(was, mp, tmpV.set(T.pos.x, T.pos.y + 1, T.pos.z)) < pr.r + .6 && !wallHit(mp, tmpV)) { hurtT(T, pr.dmg, mp, { poison: pr.poison, slow: pr.slow, fire: pr.fire, proj: true }); hit = true; }
      }
      if (!hit && (wall || mp.y < gY(mp.x, mp.z) || pr.life <= 0)) { hit = true; if (pr.aoe && !pr.visual) for (const T of targets()) if (Math.hypot(T.pos.x - mp.x, T.pos.z - mp.z) < pr.aoe && !wallHit(tmpV.copy(mp).setY(Math.max(mp.y, gY(mp.x, mp.z) + .6)), new V3(T.pos.x, T.pos.y + 1, T.pos.z))) hurtT(T, pr.dmg * .7, mp, { slow: pr.slow, fire: pr.fire }); }
      if (hit) { burst(mp.clone(), pr.color, 8, 4, .5, true); snd(pr.aoe ? 'boom' : 'hit', mp, { vol: .6 }); scene.remove(pr.m); projectiles.splice(i, 1); }
    }
  }

  // ---------- player actions ----------
  // ---- tools are not weapons: an axe, a pickaxe or a rod is taken out where there is work for it, and the weapon comes back afterwards ----
  const isTool = id => { const e = EQUIP[id]; return !!e && !e.unique && ['axe', 'pick', 'rod'].includes(wcat(e)); };
  const shownEquip = () => P.tool ? { ...st.equip, weapon: P.tool } : st.equip; // what others see in the hands
  function setTool(id) { if ((P.tool || null) === (id || null)) return; P.tool = id || null; dressPlayer(P.obj, shownEquip(), EQUIP); if (id) AU.sfx('clink', { vol: .25, pitch: 1.2 }); }
  const bestTool = c => [...st.owned].filter(w => EQUIP[w]?.slot === 'weapon' && wcat(EQUIP[w]) === c).sort((a, b) => wscore(EQUIP[b]) - wscore(EQUIP[a]))[0] || null;
  function toolFor(r) { // null: the hand will do, or there is nothing for it yet
    if (!r) return siege.pillar() ? bestTool('pick') : null; const d = RES[r.kind], id = d.tree ? bestTool('axe') : d.rock ? bestTool('pick') : null, w = EQUIP[st.equip.weapon];
    return !id || (d.tree ? w.chop >= EQUIP[id].chop : w.mine >= EQUIP[id].mine) ? null : id;
  }
  const foeNear = () => enemies.some(q => q.hp > 0 && !q.tame && !q.trader && (d => q.aggro ? d < 7 : d < 3.2)(q.g.position.distanceTo(P.pos)));
  function takeTool() { if (foeNear()) return setTool(null); const r = aimResource(), id = toolFor(r); if (id) { setTool(id); P.toolT = clock + 1.5; } else if (!r) setTool(null); }
  // light attacks chain into a 3-hit combo (3rd = finisher); holding LMB charges a heavy attack
  const toward = q => Math.atan2(q.x - P.pos.x, q.z - P.pos.z);
  function swing(heavy = false, at = null) { // at: the tree or the vein he works on; the hero turns to it, the camera stays where the player left it
    if (st.dead || P.swingT > 0 || P.rollT > 0 || st.buildMode) return;
    if (heavy) setTool(null); else if (!weapon().fishing && (!EQUIP[st.equip.weapon].ranged || P.tool)) takeTool();
    if (weapon().fishing) return fishAction();
    if (weapon().ranged) return shootArrow();
    const now = performance.now() / 1000;
    P.chain = heavy ? 0 : now - (P.lastSwing || 0) < 1.05 ? (P.chain % 3) + 1 : 1;
    const fin = P.chain === 3;
    const wt = wtype(weapon()), slow = aimResource() ? 1 : wt.t; // chopping and mining keep their pace
    const cost = (held() === 'fists' ? 4 : 7) * slow * (heavy ? 2.4 : fin ? 1.3 : 1) * stFactor();
    if (P.st < cost) return UI.toast('Бракує витривалості');
    P.heavy = heavy; P.finisher = fin; P.lastSwing = now; P.combo++; P.style = heavy ? 3 : fin ? 2 : P.chain === 2 ? 1 : 0; swingTrail();
    P.swingDur = (heavy ? .72 : fin ? .55 : .42) * slow; P.swingT = P.swingDur; P.hitPending = (heavy ? .4 : fin ? .25 : .17) * slow;
    AU.sfx('swing', { pitch: heavy ? .65 : fin ? .85 : held() === 'fists' ? 1.3 : 1 }); P.st -= cost; P.stDelay = .9;
    P.facing = at ? toward(at) : cam.yaw + Math.PI;
    if (!st.tips.has('heavy') && st.stats.kills >= 3) { st.tips.add('heavy'); UI.guide('R — важкий удар.'); }
  }
  function startWork() { const w = weapon(); P.work = (w.chop > 1 || w.mine) && !enemies.some(q => q.aggro && q.g.position.distanceTo(P.pos) < 7) ? aimResource() : null; }
  function aimResource() {
    const fw = new V3(Math.sin(P.facing), 0, Math.cos(P.facing));
    let best = null, bd = 1e9;
    for (const r of world.query(P.pos.x, P.pos.z, 4, qbuf)) {
      const def = RES[r.kind]; if (def.pickup || def.deco || r.young || def.bush && !r.full) continue;
      const dx = r.x - P.pos.x, dz = r.z - P.pos.z, d = Math.hypot(dx, dz);
      if (d > r.r + 2.4) continue;
      const look = (dx * fw.x + dz * fw.z) / (d || 1); if (look < .35 && d > r.r + .5) continue;
      const k = d - look * 1.5 + (def.bush ? 1.2 : 0); if (k < bd) { bd = k; best = r; } // what the hero looks at, not the bush beside it or in front
    }
    return best;
  }
  function doHit() {
    const w = weapon(), wt = wtype(w), fw = new V3(Math.sin(P.facing), 0, Math.cos(P.facing));
    let any = false; const ty = dtypeOf(w), struck = [];
    for (const e of enemies.slice()) {
      const p = e.g.position, dx = p.x - P.pos.x, dz = p.z - P.pos.z, d = Math.hypot(dx, dz);
      if (e.tame || e.trader) continue;
      const big = P.heavy || P.finisher;
      if (d < wt.reach + e.size * .7 + (big ? .6 : 0) && ((dx * fw.x + dz * fw.z) / (d || 1) > wt.arc - (big ? .35 : 0) || d < 1.2 + e.size * .5 && dx * fw.x + dz * fw.z > 0) && Math.abs(p.y - P.pos.y) < 1.1 + e.size * .6 + (w.model === 'spear' ? .7 : 0)) struck.push(e); // the same rule for the hero; a spear reaches a little further down
    }
    const share = struck.length < 2 ? 1 : struck.length ** (w.model === 'axe' ? -.35 : -.65); // one swing is shared between those it hits; an axe loses less
    for (const e of struck) {
      {
        const hold = holds(e), dmg = hold * (e.bossDef ? 1 : share) * w.dmg * wt.dmg * dmgMul() * (powerOn('p5') ? 1.5 : 1) * (.9 + Math.random() * .2) * (P.heavy ? 2.2 : P.finisher ? 1.5 : 1);
        damageEnemy(e, dmg, P.pos, { player: true, heavy: P.heavy, big: P.finisher, poise: wt.poise, kb: wt.kb * Math.sqrt(hold), ty, fx: w.fx, hold }); any = true; skillXp('combat', P.heavy ? 1.5 : 1); applyFx(e, w, dmg); hitStop = Math.max(hitStop, P.heavy ? .12 : P.finisher ? .08 : .055); P.shake = Math.max(P.shake, P.heavy ? .18 : .07);
      }
    }
    if (any || siege.mine(w)) return;
    const pc = builder.pieceAt(camera, P);
    if (pc && Math.hypot(pc.x - P.pos.x, pc.z - P.pos.z) < 3.4 && Math.abs(pc.y - P.pos.y) < 3) { damagePiece(pc, w.dmg * .7 + w.chop * 6, true); return; }
    const r = aimResource(); if (!r) return;
    const def = RES[r.kind];
    const at = new V3(r.x, r.y + 1, r.z);
    if (def.bush) return harvestBush(r);
    if (def.tree) {
      if (w.chop < (def.needChop || 2)) { UI.toast(bestTool('axe') ? 'Для цього дерева потрібна краща сокира 🪓' : 'Дерева рубають сокирою 🪓. Збирай гілки (E) і зроби її на верстаку'); burst(at, 0x6b4a2f, 3, 2); AU.sfx('clink', { vol: .5, pitch: .5 }); return; }
      hurtRes(r, w.chop * (1 + (sk('wood') - 1) / 100)); burst(at.clone().setY(r.y + 1.3), 0x8a6235, 6, 3); AU.sfx('chop'); skillXp('wood', 1);
      if (r.hp <= 0) fellTree(r, fw);
    } else if (def.rock) {
      const needT = Math.max(1, def.tier);
      if (w.mine < needT) { UI.toast(w.mine ? `Потрібне Кайло ${['', 'I', 'II', 'III', 'IV'][needT]} ⛏️` : 'Скелі б\'є лише кайло ⛏️. Камінці збирай із землі (E)'); burst(at, 0x777777, 3, 2); AU.sfx('clink'); return; }
      const pl = lvlOf(held()); hurtRes(r, (w.mine + 1) * (1 + .25 * pl) * (1 + (sk('mine') - 1) / 100)); skillXp('mine', 1); burst(at, 0x8b8b86, 7, 4); AU.sfx('mine', { pitch: .9 + Math.random() * .2 });
      if (r.hp <= 0) { world.hideRes(r); removed.add(r.id); burst(at, 0x8b8b86, 20, 6); const got = {}; for (const k in def.drop) got[k] = (def.drop[k] + (w.mine > 1 ? 1 : 0) + (pl >= 3 ? 1 : 0)) * (lucky() ? 2 : 1); gather('r' + r.id, got); heroXp(1); }
    }
  }
  function fellTree(r, dir) {
    NW.fell = [+dir.x.toFixed(2), +dir.z.toFixed(2)]; world.hideRes(r); NW.fell = null; removed.add(r.id); st.stats.trees++;
    treeFalls(r, dir);
    const got = {}; for (const k in RES[r.kind].drop) got[k] = (RES[r.kind].drop[k] + (weapon().chop >= 3 ? 1 : 0)) * (lucky() ? 2 : 1); got.tree_seeds = Math.random() < .3 ? 2 : 1; if (!st.tips.has('seeds')) { st.tips.add('seeds');  } gather('r' + r.id, got); heroXp(1);
  }
  function treeFalls(r, dir) {
    const m = new THREE.Mesh(world.KG[r.geoKey || r.kind], RES[r.kind].tree ? world.tmat : world.pmat);
    m.position.set(r.x, r.y, r.z); m.rotation.y = r.rot; m.scale.set(r.s, r.sy, r.s); m.castShadow = true; scene.add(m);
    snd('treefall', r);
    falling.push({ m, t: 0, axis: new V3(dir.z, 0, -dir.x).normalize(), r, dir: dir.clone(), q0: m.quaternion.clone() });
  }
  function harvestBush(r) {
    if (!r.full) return UI.toast('Ягоди ще не дозріли');
    world.setBush(r, false); r.regrow = 240; emptyBushes.add(r); gather('b' + r.id, { berries: 3 });
  }
  // Eating gives at once only the health by which the meal raises the limit. Dishes swapped in and out within a minute do not heal again.
  function consume(id, cur, m0, s0) {
    const hp0 = P.hp, st0 = P.st; if (clock - (P.ateAt ?? -99) > 60) P.ateHp = P.ateSt = 0; P.ateAt = clock; const h1 = Math.max(m0, P.ateHp), s1 = Math.max(s0, P.ateSt);
    const dur = FOODS[id].dur * (!D && nearPiece('table', P.pos.x, P.pos.z, 5) ? 1.25 : 1); // a meal at the table lasts longer
    if (cur) cur.left = dur; else st.foods.push({ id, left: dur });
    st.foodlessT = 0; st.status.hungry = false;
    P.hp = Math.min(maxHp(), hp0 + Math.max(0, maxHp() - h1)); P.st = Math.min(maxSt(), st0 + Math.max(0, maxSt() - s1)); P.ateHp = Math.max(h1, maxHp()); P.ateSt = Math.max(s1, maxSt()); const up = Math.round(maxHp() - m0), us = Math.round(maxSt() - s0), sg = v => (v < 0 ? '−' : '+') + Math.abs(v);
    st.inv[id]--; AU.sfx('eat'); UI.toast(`${ITEMS[id].i} ${ITEMS[id].n}: ${up || us ? `здоров’я ${sg(up)}, витривалість ${sg(us)}` : 'діє довше'}`);
    tip('food'); UI.markDirty();
  }
  // a click on food in the bag: the player chose it, so with a full stomach it replaces the dish that ends first
  function eatItem(id) {
    if (/^tr\d$/.test(id)) return studyTrophy(id);
    const m0 = maxHp(), s0 = maxSt();
    if (st.dead) return;
    if (ITEMS[id]?.use) return usePotion(id);
    if (id === 'meat' || id === 'fish') return UI.toast(id === 'meat' ? "Сире м'ясо треба посмажити: E біля вогнища" : 'Сиру рибу треба приготувати на вогнищі (Tab)');
    if (!FOODS[id] || !has(id)) return;
    const cur = st.foods.find(f => f.id === id);
    if (cur && cur.left > FOODS[id].dur * .75) return UI.toast(`${ITEMS[id].i} ${ITEMS[id].n} ще діє: ${Math.ceil(cur.left / 60)} хв. З'їж іншу страву`);
    if (!cur && st.foods.length >= 3) st.foods.splice(st.foods.indexOf(st.foods.reduce((a, b) => a.left < b.left ? a : b)), 1);
    consume(id, cur, m0, s0);
  }
  function eat() {
    const m0 = maxHp(), s0 = maxSt();
    const order = Object.keys(FOODS).sort((a, b) => FOODS[b].hp - FOODS[a].hp);
    for (const id of order) {
      if (!has(id)) continue;
      const cur = st.foods.find(f => f.id === id);
      if (cur && cur.left > FOODS[id].dur * .3) continue;
      // a full stomach only makes room for food whose bonus is already fading (last 25%), so max HP never drops on eating
      if (!cur && st.foods.length >= 3) { const low = st.foods.reduce((a, b) => a.left < b.left ? a : b); if (low.left > FOODS[low.id].dur * .25) continue; st.foods.splice(st.foods.indexOf(low), 1); }
      return consume(id, cur, m0, s0);
    }
    if (has('meat')) return UI.toast("Сире м'ясо треба посмажити: E біля вогнища");
    UI.toast(st.foods.length >= 3 ? 'Ти ситий: усі 3 слоти зайняті. Їж знову, коли страва майже скінчиться (смужка в слоті)' : 'Немає їжі, якої ти ще не наївся');
  }
  function usePower() {
    if (!st.activePower) return UI.toast('Немає руни. Переможи боса!');
    if (st.powerCd > 0) return UI.toast(`Руна відновлюється: ${Math.ceil(st.powerCd)} с`);
    const pw = POWERS[st.activePower];
    st.status.power = { id: st.activePower, left: pw.dur }; st.powerCd = pw.cd;
    if (NW.role) NW.send({ t: 'pow', id: st.activePower, x: P.pos.x, z: P.pos.z, sp: mySpace(), n: NW.myName?.() }); // friends within 30 m get it too
    UI.banner(pw.i + ' ' + pw.n, pw.d, '#9fd8ff'); AU.sfx('power'); burst(P.pos.clone().add(new V3(0, 1, 0)), 0x9fd8ff, 30, 6, 1, true);
  }
  // ---- recipes: the plain ones are known from the start, the rest are on scrolls lying in the world ----
  const knows = id => !planTier(id) || !!st.flags.recipes?.[id] || st.owned.has(id) || !!MATE[id] && knows(MATE[id]), hidden = t => RECIPES.filter(q => { const k = planTier(q.id); return k && k <= t && !MATE[q.id] && !knows(q.id); }) /* boots come with the armour of their set */.map(q => q.id);
  if (!st.flags.recipes) { // a world older than the scrolls: whatever was forged stays known, and so do the lands already won
    st.flags.recipes = {}; if (!slot.fresh && !slot.menu && !slot.demo) { const won = BOSSES.filter(b => st.bosses.has(b.id)).length; if (won && won < 5) st.inv['plan' + (won + 1)] = 2; /* what the last boss would have given */ for (const q of RECIPES) { const t = planTier(q.id), l = lineOf(q.id); if (t && (st.owned.has(q.id) || t <= won || l && l.line.ids.slice(l.tier).some(x => st.owned.has(x)))) st.flags.recipes[q.id] = 1; } }
  }
  function learn(id, from) { if (!planTier(id) || st.flags.recipes[id]) return; st.flags.recipes[id] = 1; UI.banner(`📜 ${(EQUIP[id] || ITEMS[id]).n}`, from ? `Рецепт від друга: ${from}` : 'Новий рецепт у ремеслі (Tab)', '#ffd27a'); AU.sfx('power'); UI.markDirty(); }
  async function readPlan(k) { // three to choose from, the finest metal of the scroll first
    const t = +k.slice(4), l = hidden(t).sort(() => Math.random() - .5).sort((a, b) => planTier(b) - planTier(a)).slice(0, 3); if (!has(k)) return;
    if (!l.length) { st.inv[k]--; give('dust', 2, true); UI.markDirty(); return UI.toast('Усе з цього рецепта ти вже знаєш: +2 рунного пилу', 'gold'); }
    const v = l.length === 1 ? l[0] : await choose('Що вивчити? Решта трапиться в інших сувоях.', l.map(id => { const e = EQUIP[id], c = RECIPES.find(q => q.id === id).cost; return [id, (e || ITEMS[id]).n + (Object.values(MATE).includes(id) ? ' і чоботи' : ''), `${e ? e.dmg != null ? `Шкода ${strike(id, 0).hit}` : (q => q ? `${q.u} ${q.v}${q.p}` : 'Захищає від холоду')(gearStat(e)) : 'Швидкий корабель'}`, { id, cost: Object.entries(c).map(([i, n]) => [i, ITEMS[i].n, n, stock(i)]) }]; }));
    if (!v || !has(k)) return; st.inv[k]--; learn(v); if (NW.role) NW.send({ t: 'rcp', k: v, n: NW.myName?.() }); saveGame(true); UI.markDirty();
  }
  // a scroll with nothing left to teach turns into rune dust while still in the chest
  // A rune you have already found gives way to one you have not. With nothing new left it is mostly rune dust, so chests do not fill the bag with the same rune.
  function freshRune(items) {
    const k = Object.keys(items).find(q => q.startsWith('rune_')); if (!k) return; const seen = st.flags.seen || {}; if (!seen[k]) return;
    const T = earned(), rest = Object.keys(RUNES).filter(q => RUNES[q].need < T && !seen['rune_' + q]); if (!rest.length && Math.random() < .25) return;
    delete items[k]; if (rest.length) items['rune_' + pick(rest)] = 1; else items.dust = (items.dust || 0) + 2;
  }
  function freshPlans(items) { freshRune(items); if (items.treasure_map && has('treasure_map')) { delete items.treasure_map; items.coin = (items.coin || 0) + 8; } /* one unused map is enough */ for (let t = 1; t <= 5; t++) { // scrolls waiting in the bag count too: no more of them than there are recipes left
      const k = 'plan' + t; if (!items[k]) continue; let held = 0; for (let j = 1; j <= 5; j++) held += st.inv['plan' + j] || 0;
      const extra = items[k] - clamp(hidden(t).length - held, 0, items[k]); if (!extra) continue; if (!(items[k] -= extra)) delete items[k];
      if (t < 5 && Math.random() < .15 && hidden(t + 1).length > held + (items[k] || 0) + (items['plan' + (t + 1)] || 0)) { items['plan' + (t + 1)] = (items['plan' + (t + 1)] || 0) + 1; break; } // now and then a recipe of the next land instead
      items.dust = (items.dust || 0) + extra; items.coin = (items.coin || 0) + 3 * t * extra;
    } return items; }
  const craftMax = r => Math.min(...Object.entries(r.cost).map(([k, n]) => Math.floor(stock(k) / n))); // how many times there is enough for it
  function craft(id, times = 1) {
    const r = RECIPES.find(x => x.id === id); if (!r) return;
    if (!knows(id)) return UI.toast('Рецепта ще немає: шукай сувої в руїнах, курганах і таборах');
    if (!hasStation(r.station)) return UI.toast(`Потрібно: ${STATION_NAMES[r.station]} поруч`);
    if (!canPay(r.cost)) return UI.toast('Бракує ресурсів');
    if (!r.item) {
      if (st.owned.has(id)) return; const l = lineOf(id); if (l && l.line.ids.slice(l.tier + 1).some(x => st.owned.has(x))) return; // never back to an older metal
      const need = stepNeeds(id); if (need) return UI.toast(`Спершу: ${EQUIP[need].n} +3`);
    }
    const N = r.item ? clamp(Math.floor(times), 1, craftMax(r)) : 1; for (let i = 0; i < N; i++) take(r.cost); AU.sfx('craft');
    if (r.item) { give(id, N * ((r.qty || 1) + (ITEMS[id].use && nearPiece('shelf', P.pos.x, P.pos.z, 7) ? 1 : 0))); if (r.station === 'fire') dailyEvent('cook', id, N); } // food, arrows, boats: go to the bag
    else { // gear: goes to the hands
      const L = lineOf(id), prev = L && L.line.ids.slice(0, L.tier).find(x => st.owned.has(x));
      st.owned.add(id); delete st.upg[id]; const e = EQUIP[id];
      if (e.slot === 'weapon') st.equip.weapon = id; else if (e.slot === 'amulet') { if (!prev || prev !== st.equip.amulet && prev !== st.equip.amulet2) wearAmulet(id); /* else it takes the place of the old one below */ } else st.equip[e.slot] = id;
      if (e.slot === 'shield') st.equip.light = st.equip.back = null; if (e.ranged && !st.equip.shield) st.equip.back = id;
      normalizeLines(); if (prev && !e.mine) st.upg[id] = 1; // the temper of the old piece is not all lost
      dressPlayer(P.obj, st.equip, EQUIP); UI.toast(prev ? `⬆ Перековано: ${EQUIP[prev].n} → ${e.i} ${e.n}${e.mine ? '' : ' +1'}` : `Створено: ${e.i} ${e.n}`, 'gold');
    }
    UI.markDirty();
  }
  function wearAmulet(id) { // a free place first; with both taken the one worn longer gives way
    const q = st.equip; if (q.amulet === id || q.amulet2 === id) return; if (!q.amulet) q.amulet = id; else if (!q.amulet2) q.amulet2 = id; else { q.amulet = q.amulet2; q.amulet2 = id; }
  }
  function equip(id) {
    const e = EQUIP[id]; if (!e || !st.owned.has(id)) return;
    if (e.slot === 'amulet') { const s = ['amulet', 'amulet2'].find(k => st.equip[k] === id); if (s) st.equip[s] = null; else wearAmulet(id); dressPlayer(P.obj, st.equip, EQUIP); return UI.markDirty(); }
    if (e.ranged) { st.equip.back = st.equip.back === id ? null : id; if (st.equip.back) { st.equip.shield = null; if (!st.tips.has('back')) { st.tips.add('back');  } } dressPlayer(P.obj, st.equip, EQUIP); return UI.markDirty(); }
    // clicking the shield that is put away behind the lantern takes it back into the hand
    if (e.slot === 'weapon') st.equip.weapon = id; else st.equip[e.slot] = st.equip[e.slot] === id && !(e.slot === 'shield' && st.equip.light) ? null : id;
    if (e.slot === 'shield') st.equip.light = st.equip.back = null;
    dressPlayer(P.obj, st.equip, EQUIP); UI.markDirty();
  }
  function swapHand() { // the bow from the back into the hands and back again
    const b = st.equip.back; P.draw = 0; P.work = null;
    if (st.equip.weapon !== b) { P.main = st.equip.weapon; st.equip.weapon = b; } else st.equip.weapon = st.owned.has(P.main) && !EQUIP[P.main]?.ranged ? P.main : hotbar().find(w => !EQUIP[w].ranged) || 'fists';
    AU.sfx('clink', { vol: .4, pitch: 1.3 }); dressPlayer(P.obj, st.equip, EQUIP); UI.markDirty();
  }
  // hotbar: weapons only, one slot per kind: the equipped one, else the best you own. A plain axe stands there only while there is nothing better to fight with
  function toggleLamp() {
    if (!st.owned.has('lamp')) return UI.toast('Немає ліхтаря 🏮: створи його на верстаку (Tab)');
    equip('lamp'); AU.sfx('clink', { vol: .4, pitch: 1.5 });
  }
  const hotbar = () => { const l = slotsOf(false); return l.length ? l : slotsOf(true); };
  const slotsOf = tools => ['melee', 'spear', 'club', 'axe', 'pick', 'bow', 'rod'].map(c => {
    const own = [...st.owned].filter(w => w !== 'fists' && EQUIP[w]?.slot === 'weapon' && wcat(EQUIP[w]) === c && (tools ? c !== 'rod' : !isTool(w) || w === st.equip.weapon));
    if (!own.length) return null;
    if (own.includes(st.equip.weapon)) return st.equip.weapon;
    return own.sort((a, b) => wscore(EQUIP[b]) - wscore(EQUIP[a]))[0];
  }).filter(Boolean);

  // ---------- interaction ----------
  function findInteract() {
    const res = [];
    if (seaInteract(res)) return best(res);
    for (const r of world.query(P.pos.x, P.pos.z, 3, qbuf)) {
      const d = Math.hypot(r.x - P.pos.x, r.z - P.pos.z);
      if (RES[r.kind].pickup && d < 2.4) res.push({ d, pickup: true, text: RES[r.kind].label + ' (утримуй E)', act: () => pickUp(r) });
      if (r.young && r.plant && d < 1.8) res.push({ d: d + .3, text: `саджанець росте: ${Math.floor(r.grown * 100)}% · викопати 🌰`, act: () => { world.hideRes(r); gather('r' + r.id, { tree_seeds: 1 }); AU.sfx('place', { pitch: 1.1 }); } });
      if (RES[r.kind].bush && r.full && d < 2.2) res.push({ d, text: 'зібрати ягоди 🫐', act: () => harvestBush(r) });
    }
    for (const p of builder.pieces) {
      const d = Math.hypot(p.x - P.pos.x, p.z - P.pos.z); if (d > 2.6 || Math.abs(p.y - P.pos.y) > 2.5) continue;
      if (p.id === 'door' || p.id === 'gate') res.push({ d, text: (p.open ? 'зачинити ' : 'відчинити ') + (p.id === 'gate' ? 'браму' : 'двері'), act: () => { builder.setDoor(p, !p.open); snd('door', p); } });
      if (p.id === 'bed' || p.id === 'tent') res.push({ d, text: (p.id === 'tent' ? '⛺ ' : '') + (isNight() ? 'спати 💤' : 'зробити точкою відродження'), act: () => useBed(p) });
      if ((p.id === 'fire' || p.id === 'oven') && has('meat')) res.push({ d, text: `смажити м'ясо (${st.inv.meat}) 🍖`, act: () => { const n = st.inv.meat; st.inv.meat = 0; give('cooked', n); dailyEvent('cook', 'cooked', n); AU.sfx('fireup'); burst(new V3(p.x, p.y + .8, p.z), 0xffaa44, 12, 2, .8, true); } });
      if (p.id === 'fire' || p.id === 'oven') res.push({ d: d + .01, text: `${p.id === 'oven' ? 'піч' : 'вогнище'}: готувати їжу 🍲`, act: () => UI.openCraft('fire') });
      if (p.id === 'barrel') {
        const left = p.crop ? BREW - (absT() - p.crop.at) : 0;
        if (!p.crop) res.push({ d, text: 'поставити медовуху (4 🌾 4 🫐) 🍺', act: () => { if (!has('barley', 4) || !has('berries', 4)) return UI.toast('Потрібно 4 ячменю й 4 ягоди'); st.inv.barley -= 4; st.inv.berries -= 4; p.crop = { type: 'mead', at: absT() }; AU.sfx('splash', { vol: .5 }); UI.toast('🍺 Медовуха бродить: буде готова за пів дня', 'gold'); } });
        else res.push({ d, text: left > 0 ? `медовуха бродить: ще ${Math.ceil(left * 24)} год` : 'налити медовухи 🍺', act: () => { if (absT() - p.crop.at < BREW) return; p.crop = null; give('mead', 4); AU.sfx('pickup'); } });
      }
      if (p.id === 'garden') {
        const stg = cropStage(p);
        if (stg < 0) { const seeds = Object.keys(CROPS).filter(c => has(CROPS[c].seed)); if (seeds.length) for (const c of seeds) res.push({ d, text: `посадити ${c === 'carrot' ? 'моркву 🥕' : 'ячмінь 🌾'}`, act: () => { st.inv[CROPS[c].seed]--; p.crop = { type: c, at: absT() }; p._stg = null; AU.sfx('place', { pitch: 1.3 }); UI.markDirty(); if (!st.tips.has('farm')) { st.tips.add('farm');  } } }); else res.push({ d, text: 'грядка порожня — потрібне насіння 🌱', act: () => UI.toast('Насіння: дика морква в Бору, дикий ячмінь у Пагорбах, торговець') }); }
        else if (stg === 2) res.push({ d, text: 'зібрати врожай 🧺', act: () => { for (const k in CROPS[p.crop.type].yield) give(k, CROPS[p.crop.type].yield[k]); p.crop = null; p._stg = null; AU.sfx('pickup'); heroXp(4); } });
        else res.push({ d, text: `росте… ${Math.round((absT() - p.crop.at) / CROPS[p.crop.type].grow * 100)}%`, act: () => {} });
      }
      if (p.id === 'trough') { const n = p.items?.hay || 0, own = Math.min(st.inv.hay || 0, TROUGH_MAX - n); res.push({ d, text: own ? `покласти сіно: ${own} (у годівниці ${n})` : n ? `у годівниці ${n} сіна` : 'годівниця порожня: сіно ріжуть з очерету біля води', act: () => { if (!own) return UI.toast(n >= TROUGH_MAX ? 'Годівниця повна' : 'Сіна в сумці немає: наріж очерету біля води або зроби з ячменю на верстаку'); st.inv.hay -= own; p.items = setItems(p.items || {}, { hay: n + own }); pieceT = 0; AU.sfx('place', { pitch: 1.4, vol: .6 }); updateGardens(); UI.markDirty(); } }); }
      if (p.id === 'chest') res.push({ d, text: `відкрити скриню${p.label ? ' «' + p.label + '»' : ''} 📦`, act: () => { p.items ||= {}; openChestUI(p.label || 'Скриня', p.items, p.g.userData.chest, null, p); } });
      if (p.id === 'wstand' || p.id === 'astand') standInteract(p, d, res);
      if (p.id === 'smelter') res.push({ d, text: `плавильня ${smeltText(p)}`, act: () => openSmelter(p) });
      if (p.id === 'stall') res.push({ d, text: 'торгова ятка 🎪', act: () => openTrade(true) });
      if (p.id === 'portal') res.push({ d, text: `портал${p.label ? ' «' + p.label + '»' : ''} 🌀 — куди перейти?`, act: () => openPortals(p) });
      if (p.id === 'bench' || p.id === 'forge') res.push({ d, text: p.id === 'bench' ? 'верстак: майструвати 🔨' : 'кузня: кувати 🔨', act: () => UI.openCraft(p.id) });
    }
    for (const e of enemies) {
      if (e.bossDef || e.trader) continue;
      const dd = e.g.position.distanceTo(P.pos); if (dd > 2.8) continue;
      if (e.tame) { petInteract(e, dd, res); continue; }
      const T = TAME[e.type]; if (!T || (T.needStun && e.stun <= 0)) continue;
      const food = T.food.find(f => has(f));
      res.push({ d: dd, text: food ? `нагодувати ${ITEMS[food].i} — приручення ${e.tameP || 0}/${T.need}` : `приручити: потрібна їжа ${T.food.map(f => ITEMS[f].i).join(' / ')}`, act: () => {
        if (!food) return UI.toast('Немає потрібної їжі');
        st.inv[food]--; e.tameP = (e.tameP || 0) + 1; e.aggro = false; e.stun = Math.max(e.stun, 1.5); UI.floatText(e.g.position.clone().add(new V3(0, 2, 0)), '❤', '#ff7aa0'); AU.sfx('eat');
        if (e.tameP >= T.need) {
          if (!e.remote) return tameIt(e);
          // the host gives the animal away, and it becomes our own pet
          const at = e.g.position.clone(); NW.host({ t: 'tame', nid: e.nid }); dropReplica(e.nid, false);
          tameIt(spawnEnemy(e.type, at.x, at.z, { stars: 0, replica: true }));
        }
      } });
    }
    if (!D) { const w = ways.near(P.pos.x, P.pos.z, 2.8); if (w) res.push({ d: w.d + .6, text: `вказівник: ${w.s.ways.slice(0, 3).map(q => `${q.to.n} (${dirText(q.to.x, q.to.z)})`).join(', ')}`, act: () => readSign(w.s) }); }
    eventInteract(res); compInteract(res);
    if (!D) for (const sv of sites) {
      if (sv.kind === 'ruin') { const d = Math.hypot(sv.x - P.pos.x, sv.z - P.pos.z); if (d < 2.6) { const it = st.chests[sv.id]; res.push({ d, text: it && !Object.keys(it).length ? 'скриня порожня' : `відкрити скриню: ${placeName(sv)} ${sv.rank > 1 ? '👑' : '📦'}`, act: () => openWorldChest(sv.id, sv.tier, sv.rank + 1, placeName(sv), sv.g.userData.chest) }); } }
      else { const d = Math.hypot(sv.x - P.pos.x, sv.z + 3 - P.pos.z); if (d < 4) {
        res.push({ d, text: `${kindOf(sv) ? `спуститися: «${kindOf(sv).n}» ⛬` : `спуститися в курган ⛬${TWISTS[twistOf(sv)] ? ` «${TWISTS[twistOf(sv)].n}»` : ''}`} (рівень ${sv.tier}, поверхів ${dungeonFloors(sv)})${st.cleared.has(sv.id) ? ' ✔' : ''}`, act: () => enterDungeon(sv) });
        const h = dHeat(sv.id) + 1; if (st.cleared.has(sv.id) && h <= 3) res.push({ d: d + .01, text: `⚔️ Виклик ${'★'.repeat(h)}: сильніші вороги, новий лут`, act: () => enterDungeon(sv, h) }); } }
    }
    if (D) dungeonInteract(res);
    for (const a of altars) {
      const d = Math.hypot(a.x - P.pos.x, a.z - P.pos.z); if (d > 4) continue;
      const done = st.bosses.has(a.boss), h = done && st.flags.beacon ? (st.flags.bheat?.[a.boss] || 0) + 1 : 0;
      res.push({ d, text: done ? h > 3 ? `${a.def.n} — підкорений ★★★` : h ? `Виклик ${'★'.repeat(h)}: ${a.def.n} (${costStr(a.def.offer)})` : `${a.def.n} — переможений ✓` : lookedAt(a, 0) ? `ще раз — розбудити: ${a.def.n}!` : `вівтар: ${a.def.n} (${costStr(a.def.offer)})`, act: () => { if (!done) wakeBoss(a, 0); else if (h && h <= 3) wakeBoss(a, h); } });
    }
    if (!D && !P.work && !fishing && Math.hypot(P.vel.x, P.vel.z) < 1.2 && !foeNear()) { // E works too: with a bow in the hands a click shoots
      const r = aimResource(), id = r && toolFor(r); if (id) res.push({ d: 4 + Math.hypot(r.x - P.pos.x, r.z - P.pos.z) * .1, text: RES[r.kind].tree ? 'рубати 🪓' : 'добувати ⛏️', act: () => { P.facing = toward(r); setTool(id); P.toolT = clock + 1.5; swing(false, r); startWork(); } });
      else if (bestTool('rod') && castSpot()) res.push({ d: 4.8, text: 'закинути вудку 🎣', act: () => { setTool(bestTool('rod')); P.toolT = clock + 1.2; fishAction(); } });
    } else if (fishing) res.push({ d: 0, text: fishing.bite ? 'підсікти ❗' : 'змотати вудку', act: () => { fishAction(); P.toolT = clock + .8; } });
    wild.interact(res); siege.interact(res); tale?.interact(res);
    st.graves.forEach((gr, i) => {
      const d = Math.hypot(gr.x - P.pos.x, gr.z - P.pos.z); if (d > 2.5) return;
      res.push({ d, text: 'забрати речі з могили ⚰️', act: () => { for (const k in gr.inv) give(k, gr.inv[k], true); UI.toast('Речі повернено'); st.graves.splice(i, 1); rebuildGraves(); } });
    });
    return best(res);
  }
  // The nearest thing. A second deed at the very same thing (another seed, a harder barrow, taking a boat away) goes to Shift + E.
  function best(res) {
    res.sort((a, b) => a.d - b.d); const it = res[0]; if (!it) return null;
    if (!it.pickup) it.alt = res.slice(1).find(q => !q.pickup && q.d - it.d < .03) || null; return it;
  }
  function pickUp(r) { world.hideRes(r); removed.add(r.id); const got = {}; for (const k in RES[r.kind].pickup) got[k] = RES[r.kind].pickup[k] * (lucky() ? 2 : 1) * (k === 'mushroom' && season() === 1 ? 2 : 1); gather('r' + r.id, got); AU.sfx('pickup'); }
  function useBed(p) {
    st.spawn = { x: p.x, z: p.z }; UI.toast('🛏️ Точку відродження встановлено');
    if (!isNight() && st.t < .7) return UI.toast('Спати можна ввечері або вночі');
    if (!builder.sheltered(p.x, p.y + .3, p.z)) return UI.toast('Не заснеш просто неба: потрібен дах над ліжком');
    if (raidG || raidSoon()) return UI.toast('⚔️ Не до сну: на базу йде набіг');
    if (enemies.some(e => e.aggro && e.g.position.distanceTo(P.pos) < 25)) return UI.toast('Поруч вороги — не до сну!');
    sleeping = 2.2; UI.fade(true);
  }

  // ---------- building glue ----------
  function availablePieces() { return PIECES.filter(p => !p.prefab && !p.hidden && decoOpen(p) && (!p.req || st.bosses.has(p.req))).sort((a, b) => GROUPS.indexOf(rgroup(a)) - GROUPS.indexOf(rgroup(b)) || houseOrd(a) - houseOrd(b)); }
  function selectBlueprint(id) {
    const def = PIECES.find(p => p.id === id); if (!def) return;
    if (def.req && !st.bosses.has(def.req)) return UI.toast(`🔒 Відкриється після перемоги: ${BOSSES.find(b => b.id === def.req).n}`);
    if (!decoOpen(def)) return UI.toast('🔒 Спершу знайди креслення 📜: вони бувають у скарбах руїн і курганів');
    takePiece(def); st.buildMode = true; st.rotSet = false; AU.sfx('ui');
  }
  const takePiece = def => { if (def.prefab) st.blueprint = def.id; else { st.blueprint = null; st.pieceIdx = availablePieces().findIndex(p => p.id === def.id); } ringLast[ringOf(def)] = def.id; };
  const curPiece = () => PIECES.find(p => p.id === (st.blueprint || availablePieces()[st.pieceIdx]?.id));
  const openPiece = p => decoOpen(p) && (!p.req || st.bosses.has(p.req)), groupBar = c => ringData().items(c).filter(openPiece); // the bar shows the whole group of the piece in hand
  // the last eight pieces that were really built stay at hand
  const recents = () => (st.flags.recB || []).map(id => PIECES.find(p => p.id === id)).filter(p => p && openPiece(p)), used = id => { st.flags.recB = [id, ...(st.flags.recB || []).filter(q => q !== id)].slice(0, 8); };
  let plan = null, planOk = null, lastPiece = null;
  const undo = []; // the last things built here: Z takes them back
  function updateBuild() {
    if (!st.buildMode) { builder.showGhost(null); return; }
    const list = availablePieces(); st.pieceIdx = (st.pieceIdx + list.length) % list.length;
    const def = st.blueprint ? PIECES.find(p => p.id === st.blueprint) : list[st.pieceIdx];
    if (lastPiece !== def.id) { lastPiece = def.id; st.rotSet = false; }
    plan = builder.plan(def.id, st.rotIdx, camera, P, !st.rotSet, !!(keys.ShiftLeft || keys.ShiftRight));
    if (plan?.parts || plan?.moves) def.cost = plan.cost; // a roof costs what it is made of
    planOk = builder.validate(plan, canPay, (x, z) => nearPiece('bench', x, z, 40)); if (planOk.ok && plan && siege.noBuild(plan.x ?? P.pos.x, plan.z ?? P.pos.z)) planOk = { ...planOk, ok: false, why: 'Ця земля належить Згарищам: тут не будують' };
    builder.showGhost(plan, planOk.ok);
    const weak = !def.prefab && planOk.sup != null && planOk.sup < .35; // colours show only when strength is the problem
    if (weak !== builder.integrity) builder.setIntegrityView(weak);
    const aimP = builder.pieceAt(camera, P);
    UI.buildbar({ list: groupBar(ringOf(def)), cur: def, ok: planOk, group: ringOf(def), thumb: pieceThumb, stock }, st.blueprint ? '' : aimP ? `Під прицілом: ${PIECES.find(d => d.id === aimP.id).n} ${Math.ceil(aimP.hp / aimP.maxHp * 100)}%` : '');
  }
  function pickPiece() { // take the piece under the crosshair, turned the same way
    const p = builder.pieceAt(camera, P); if (!p) return UI.toast('Наведи на деталь, щоб узяти таку саму');
    if (!availablePieces().some(d => d.id === p.id)) return UI.toast('Цю деталь окремо не ставлять');
    selectBlueprint(p.id); lastPiece = p.id; st.rotIdx = Math.round(p.rot / (Math.PI / 2)) & 3; st.rotSet = true; UI.toast(`🎯 ${PIECES.find(d => d.id === p.id).n}`, 'dim');
  }
  function undoBuild() {
    const u = undo.pop(); if (!u) return UI.toast('Немає що скасовувати');
    const left = u.ps.filter(p => builder.pieces.includes(p));
    if (left.some(p => Object.keys(p.items || {}).length)) { undo.push(u); return UI.toast('У скрині лежать речі: спершу забери їх'); }
    if (left.length) for (const p of left) builder.remove(p);
    if (!u.swap && left.length === u.ps.length) for (const k in u.cost) give(k, u.cost[k], true); // broken meanwhile: nothing to give back
    if (u.swap) { const all = u.swap.map(([uid, o]) => [builder.pieces.find(p => p.uid === uid), o]); if (!canPay(u.refund)) { undo.push(u); return UI.toast(`Щоб скасувати, треба повернути дерево: ${costStr(u.refund)}`); } if (all.every(q => q[0])) { builder.applySwap(all); for (const k in u.cost) give(k, u.cost[k], true); take(u.refund); } else UI.toast('Частину вже зламано: не скасувати'); }
    if (u.back) { builder.applyMoves(builder.movesBack(u.back)); }
    if (u.was) shapeGround(u.was); // the ground goes back too
    builder.collapse(); builder.solve(); AU.sfx('place', { pitch: .7 }); UI.toast(`↩ Скасовано: ${u.n}`, 'dim');
  }
  function lightBeacon() { if (st.flags.beacon) return; st.flags.beacon = true; UI.banner('🗼 Маяк Ейра горить', 'Біля вівтарів відкрито Виклики ★ — боси чекають реваншу', '#ffd27a'); AU.sfx('victory'); heroXp(200); }
  function placePiece() {
    if (!plan || !planOk?.ok) { if (planOk) UI.toast(planOk.why); return; }
    const def = PIECES.find(d => d.id === plan.id); used(def.id);
    if (plan.id === 'sapling') {
      const x = +plan.x.toFixed(2), z = +plan.z.toFixed(2), q = { i: 't' + Math.random().toString(36).slice(2, 10), k: weighted(SAPLINGS[world.biomeAt(x, z)] || SAPLINGS[0]), x, z, a: +(st.day + st.t).toFixed(3), s: +rand(.85, 1.25).toFixed(2), r: +rand(0, 6.28).toFixed(2) };
      take(def.cost); plantTree(q); if (NW.role) NW.send({ t: 'plant', q }); burst(new V3(x, plan.y + .2, z), 0x6a4e30, 8, 2); AU.sfx('place', { pitch: 1.3 }); return;
    }
    take(def.cost); const was = shapeGround(plan.edits);
    if (was && P.pos.y < world.groundY(P.pos.x, P.pos.z)) P.pos.y = world.groundY(P.pos.x, P.pos.z);
    const dig = () => { const e = builder.buried(); return e.length ? [...shapeGround(e), ...(was || [])] : was; }; // no floor stays under the ground; undo puts it back
    if (plan.tool) { undo.push({ ps: [], cost: {}, n: def.n, was: dig() }); if (undo.length > 30) undo.shift(); builder.solve(); AU.sfx('mine', { pitch: .6, vol: .6 }); burst(new V3(plan.x, plan.y + .3, plan.z), 0x6a4e30, 16, 4); return; }
    if (plan.swap) {
      const done = builder.applySwap(plan.swap.map(q => [q.old, q]));
      for (const k in plan.refund) give(k, plan.refund[k], true);
      undo.push({ ps: [], cost: { ...plan.cost }, refund: plan.refund, n: def.n, swap: done.map(([p, was]) => [p.uid, was]) }); if (undo.length > 30) undo.shift();
      for (const [p] of done.slice(0, 24)) burst(new V3(p.x, p.y + 1, p.z), 0x8b8b86, 5, 3);
      const more = done.length > 1; skillXp('build', Math.min(6, done.length)); builder.solve(); updateLights(); AU.sfx('mine', { pitch: .7 }); AU.sfx('place', { pitch: .6 });
      UI.toast(`🧱 ${more ? `Тепер кам'яне: ${done.length} дет.` : 'Тепер кам\'яне'}${plan.refund.wood ? ` · повернено 🪵${plan.refund.wood}` : ''}`, 'gold'); return;
    }
    if (plan.moves) {
      const fl = builder.supportY(P.pos.x, P.pos.z, P.pos.y + .3, .2), high = plan.moves.some(([p, y]) => y !== p.y && Math.abs(p.top - fl) < .05), by = plan.moves.reduce((m, [p, y]) => Math.max(m, Math.abs(y - p.y)), 0) * (plan.up ? 1 : -1);
      const back = builder.applyMoves(plan.moves); if (high) P.pos.y += by + .05; // whoever stands upstairs goes up with the floor
      undo.push({ ps: [], cost: def.cost, n: def.n, back }); if (undo.length > 30) undo.shift(); builder.solve(); updateLights(); AU.sfx('place', { pitch: .6 }); UI.toast(plan.up ? '⬆ Поверх став вищим' : '⬇ Поверх знову звичайний', 'gold'); return;
    }
    for (const p of plan.drop || []) builder.remove(p);
    const n0 = builder.pieces.length;
    if (def.prefab) { const pf = PREFABS[plan.id], odd = Math.round(plan.rot / (Math.PI / 2)) & 1, hx = (odd ? pf.l : pf.w) + 1, hz = (odd ? pf.w : pf.l) + 1; for (const r of world.query(plan.x, plan.z, Math.max(8, Math.hypot(hx, hz)), [])) { const dx = Math.abs(r.x - plan.x), dz = Math.abs(r.z - plan.z), d = Math.hypot(dx, dz); if (d < 7.5 || d < 8 && (RES[r.kind].deco || RES[r.kind].pickup) || dx < hx && dz < hz) { world.hideRes(r); removed.add(r.id); } } } // clear trees/rocks under the blueprint
    if (def.prefab) { for (const q of prefabParts(plan.id, plan.x, plan.y, plan.z, Math.round(plan.rot / (Math.PI / 2)) & 3, (x, z) => world.groundY(x, z))) builder.add(q.id, q.x, q.y, q.z, q.rot); UI.toast(`${def.icon || '🏠'} ${def.n}: готово!`, 'gold'); st.blueprint = null; }
    else if (plan.parts) { for (const q of plan.parts) builder.add(q.id, q.x, q.y, q.z, q.rot); UI.toast('🏠 Дах готовий!', 'gold'); }
    else builder.add(plan.id, plan.x, plan.y, plan.z, plan.rot, plan.k ? { k: plan.k } : {});
    AU.sfx(plan.id === 'fire' || plan.id === 'torch' || plan.id === 'forge' || plan.id === 'smelter' || plan.id === 'oven' ? 'fireup' : 'place', { pitch: def.mat === 'stone' ? .7 : 1 });
    const bk = 1 + (sk('build') - 1) / 100; for (const q of builder.pieces.slice(n0)) { q.maxHp = Math.round(q.maxHp * bk); q.hp = q.maxHp; }
    undo.push({ ps: builder.pieces.slice(n0), cost: def.cost, n: def.n, was: dig() }); if (undo.length > 30) undo.shift();
    skillXp('build', def.prefab ? 6 : 1); dailyEvent('build', def.id, builder.pieces.length - n0);
    builder.solve();
    burst(new V3(plan.x, plan.y + .5, plan.z), 0xa5753f, 6, 3); if (def.id === 'beacon') lightBeacon();
    if (plan.id === 'bench') tip('bench');
    tip('build');
  }
  // Raiders hurt the base but never wipe it out: crafting stations, beds, chests and floors are left alone, one raid destroys
  // only a few pieces (raid.loss, collapses included), and everything else holds on at 15% until it is repaired.
  const HOLD = .15, UNTOUCHED = new Set(['floor', 'sfloor', 'sbase', 'stairs', ...PIECES.filter(d => d.cat === 'Ремесло' && d.id !== 'torch').map(d => d.id)]);
  const breakable = q => !!raid && raid.loss > 0 && !raid.spared.has(q);
  const canSmash = q => !UNTOUCHED.has(q.id) && !Object.keys(q.items || {}).length && (breakable(q) || q.hp > q.maxHp * HOLD + .5);
  function raidHit(pc, dmg) {
    const k = warded(pc) ? .6 : 1;
    if (breakable(pc) && pc.hp - dmg * k <= 0) {
      const cost = 1 + builder.wouldFall(pc).length;
      if (cost <= raid.loss) { raid.loss -= cost; raid.broke += cost; return damagePiece(pc, dmg, false); }
      raid.spared.add(pc); // too much would come down with it
    }
    if (!breakable(pc)) dmg = Math.min(dmg, Math.max(0, pc.hp - pc.maxHp * HOLD) / k);
    if (dmg > 0) damagePiece(pc, dmg, false);
  }
  function damagePiece(pc, dmg, byPlayer) {
    const def = PIECES.find(d => d.id === pc.id);
    if (!byPlayer && warded(pc)) dmg *= .6;
    pc.hp -= dmg;
    const at = new V3(pc.x, pc.y + 1, pc.z);
    burst(at, def.mat === 'stone' ? 0x8b8b86 : 0x8a6235, 8, 4); snd(def.mat === 'stone' ? 'mine' : 'chop', at, { pitch: .8 });
    if (pc.hp > 0) { builder.retint(); if (byPlayer) { UI.floatText(at.clone().setY(pc.y + 2.2), `${def.n} ${Math.ceil(pc.hp / pc.maxHp * 100)}%`, '#e8d8b8'); if (!st.tips.has('break')) { st.tips.add('break');  } } return; }
    builder.remove(pc); if (byPlayer && pc.items) giveLoot(pc.items);
    let refund = '';
    if (byPlayer) { const back = {}; for (const k in def.cost) { back[k] = Math.floor(def.cost[k] / 2); if (back[k]) give(k, back[k], true); } refund = costStr(back); }
    UI.toast(`💥 Зламано: ${def.n}${refund ? ' (+' + refund + ')' : ''}`);
    burst(at, 0x7d5530, 16, 6);
    const fallen = builder.collapse();
    if (fallen.length) { AU.sfx('collapse'); UI.toast(`Обвалилось: ${fallen.length} дет.`); for (const f of fallen) burst(new V3(f.x, f.y + 1, f.z), 0x7d5530, 10, 5); }
  }
  function demolishAll() {
    const p = builder.pieceAt(camera, P); if (!p) return UI.toast('Наведи приціл на будову');
    const all = builder.structureOf(p), back = {};
    if (all.some(hasGear)) return UI.toast('У скрині цієї будови лежить спорядження: спершу забери його');
    for (const q of all) { const d = PIECES.find(x => x.id === q.id); for (const k in d.cost) back[k] = (back[k] || 0) + d.cost[k]; if (q.items) for (const k in q.items) back[k] = (back[k] || 0) + q.items[k]; builder.remove(q); burst(new V3(q.x, q.y + 1, q.z), 0x7d5530, 4, 4); }
    for (const k in back) if (ITEMS[k]) give(k, back[k], true);
    AU.sfx('collapse'); UI.toast(`🏚️ Знесено будову: ${all.length} дет. Повернено ${costStr(Object.fromEntries(Object.entries(back).filter(([k]) => ITEMS[k])))}`, 'gold');
  }
  function repair() {
    if (keys.ShiftLeft || keys.ShiftRight) return repairAll();
    const p = builder.pieceAt(camera, P); if (!p) return UI.toast('Наведи приціл на деталь (Shift+T — полагодити все поруч)');
    if (p.hp >= p.maxHp) return UI.toast('Ця деталь ціла');
    const mat = PIECES.find(d => d.id === p.id).mat, k = mat === 'stone' ? 'stone' : 'wood';
    if (!has(k)) return UI.toast(`Для ремонту потрібно: ${ITEMS[k].i}1`);
    st.inv[k]--; p.hp = p.maxHp; builder.retint(); AU.sfx('place'); UI.toast(`🔧 Відремонтовано (−${ITEMS[k].i}1)`); burst(new V3(p.x, p.y + 1, p.z), 0xffe08a, 8, 3, .6, true);
  }
  // Shift+T: repair every damaged piece within 15 m (1 wood/stone per piece)
  function repairAll() {
    const list = builder.pieces.filter(p => p.hp < p.maxHp && Math.hypot(p.x - P.pos.x, p.z - P.pos.z) < 15);
    if (!list.length) return UI.toast('Поруч усе ціле ✔');
    let n = 0;
    for (const p of list) { const k = PIECES.find(d => d.id === p.id).mat === 'stone' ? 'stone' : 'wood'; if (!has(k)) continue; st.inv[k]--; p.hp = p.maxHp; n++; burst(new V3(p.x, p.y + 1, p.z), 0xffe08a, 4, 2, .5, true); }
    builder.retint(); AU.sfx('place'); UI.markDirty();
    UI.toast(n === list.length ? `🔧 Полагоджено все поруч: ${n} дет.` : `🔧 Полагоджено ${n} з ${list.length}: бракує деревини/каменю`);
  }
  // rain slowly weathers wooden pieces that stand in the open (down to 50%); a roof keeps them safe
  let wearT = 20;
  function updateWear(dt) {
    if (NW.role === 'guest' || !['rain', 'storm', 'snow'].includes(st.wx?.type)) return;
    wearT -= dt; if (wearT > 0) return; wearT = 20;
    let changed = false;
    for (const p of builder.pieces) {
      const def = PIECES.find(d => d.id === p.id); if (def.mat !== 'wood' || p.hp <= p.maxHp * .5) continue;
      if (builder.sheltered(p.x, p.y + 1, p.z)) continue;
      p.hp = Math.max(p.maxHp * .5, p.hp - p.maxHp * .02); changed = true;
    }
    if (changed) { builder.retint(); if (!st.tips.has('wear')) { st.tips.add('wear');  } }
  }
  // base defense: spikes hurt foes that push into them, the ballista shoots by itself, the bell warns you
  let defT = 0, bellCd = 0, wardT = 0; const tracers = [];
  const warded = p => builder.pieces.some(q => q.id === 'ward' && Math.hypot(q.x - p.x, q.z - p.z) < 14);
  const SHOOTERS = { archer: { range: 20, cd: 1.5, dmg: () => 12 + st.bosses.size * 6, y: 1.6 }, ballista: { range: 26, cd: 2.2, dmg: () => 30 + st.bosses.size * 12, y: 1.2 } };
  function fireAt(p, to) { // turn the shooter and draw the shot; friends see it too
    if (NW.role === 'host' && !NW.applying) NW.guests({ t: 'trc', u: p.uid, p: [to.x, to.y, to.z] });
    const head = p.g.userData.head; if (head) head.rotation.y = Math.atan2(to.x - p.x, to.z - p.z) - p.rot;
    const from = new V3(p.x, p.y + SHOOTERS[p.id].y, p.z), len = from.distanceTo(to);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, len, 4), new THREE.MeshBasicMaterial({ color: 0xffe8b0, transparent: true }));
    m.position.copy(from).lerp(to, .5); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), to.clone().sub(from).normalize()); scene.add(m); tracers.push({ m, life: .25 });
    snd('shoot', from, { pitch: p.id === 'archer' ? 1.2 : .7 });
  }
  function updateDefense(dt) {
    bellCd -= dt;
    for (let i = tracers.length - 1; i >= 0; i--) { const t = tracers[i]; t.life -= dt; t.m.material.opacity = Math.max(0, t.life / .25); if (t.life <= 0) { scene.remove(t.m); tracers.splice(i, 1); } }
    for (const p of builder.pieces) if (p.ring > 0) { p.ring -= dt; const b = p.g.userData.bell; if (b) b.rotation.z = Math.sin(p.ring * 18) * .4 * p.ring; }
    defT -= dt; if (defT > 0 || D) return; defT = .25;
    if (!NW.remoteMode() && (wardT -= .25) <= 0) { // ward stones slowly mend everything around them
      wardT = 5; let any = false;
      if (piecesOf('ward').length) for (const p of builder.pieces) if (p.hp < p.maxHp && warded(p)) { p.hp = Math.min(p.maxHp, p.hp + p.maxHp * .05); any = true; }
      if (any) builder.retint();
    }
    const hostile = enemies.filter(e => !e.tame && !e.trader && e.aggro && !e.dungeon && e.hp > 0);
    if (!hostile.length) return;
    const owner = !NW.remoteMode(); // the host (or a solo player) runs the traps
    for (const p of builder.pieces.slice()) {
      if (p.id === 'spikes' && owner) for (const e of hostile) {
        if (e.remote || e.bossDef) continue;
        const ep = e.g.position; if (Math.hypot(ep.x - p.x, ep.z - p.z) > 1.5 + e.size * .4 || Math.abs(ep.y - p.y) > 2) continue;
        e.spikeCd = (e.spikeCd || 0) - .25; if (e.spikeCd > 0) continue; e.spikeCd = 1;
        damageEnemy(e, 10 + st.bosses.size * 5, { x: p.x, z: p.z }); damagePiece(p, 3, false); if (!builder.pieces.includes(p)) break;
      }
      if (p.id === 'firepit' && owner) for (const e of hostile) {
        if (e.remote || Math.hypot(e.g.position.x - p.x, e.g.position.z - p.z) > 1.3 + e.size * .3 || Math.abs(e.g.position.y - p.y) > 1.5) continue;
        e.slowT = Math.max(e.slowT || 0, .8); e.pitCd = (e.pitCd || 0) - .25; if (e.pitCd > 0) continue; e.pitCd = .5;
        damageEnemy(e, 6 + st.bosses.size * 3, { x: p.x, z: p.z }, { ty: 'fire' });
      }
      const gun = SHOOTERS[p.id];
      if (gun && owner) {
        p.cd = (p.cd || 0) - .25; if (p.cd > 0) continue;
        let tgt = null, bd = gun.range; for (const e of hostile) { if (e.remote) continue; const d = Math.hypot(e.g.position.x - p.x, e.g.position.z - p.z); if (d < bd) { bd = d; tgt = e; } }
        if (!tgt) continue;
        p.cd = gun.cd; fireAt(p, tgt.g.position.clone().add(new V3(0, tgt.size, 0))); damageEnemy(tgt, gun.dmg(), { x: p.x, z: p.z });
      }
      if (p.id === 'bell' && bellCd <= 0 && hostile.some(e => Math.hypot(e.g.position.x - p.x, e.g.position.z - p.z) < 30)) {
        bellCd = 30; p.ring = 1.6; for (let k = 0; k < 3; k++) setTimeout(() => snd('clink', p, { pitch: .5, vol: 1, range: 120 }), k * 350);
        UI.toast('🔔 Дзвін: вороги біля бази!', 'gold');
      }
    }
  }
  // ---- decor blueprints: each opens one rare piece, for the friend who is here too ----
  const decoOpen = p => !p.bp || !!st.flags.deco?.[p.id];
  function learnDeco(id) {
    if (st.flags.deco?.[id]) return; (st.flags.deco ||= {})[id] = 1; const d = PIECES.find(p => p.id === id);
    UI.banner(`📜 ${d.n}`, `Нове в будівництві: тримай Q → «${rgroup(d)}»`, '#ffd27a'); AU.sfx('power');
  }
  function readBlueprint() {
    const l = PIECES.filter(p => !decoOpen(p)); if (!l.length) { give('coin', 40, true); UI.toast('📜 Усі креслення вже відомі: +40 🪙', 'gold'); return; }
    const id = pick(l).id; learnDeco(id); if (NW.role) NW.send({ t: 'bp', k: id });
  }
  // ---- stands: one weapon or one suit of armour, kept in p.items like in a chest ----
  const onStand = p => Object.keys(p.items || {}).find(k => gearOf(k));
  function standInteract(p, d, res) {
    const k = onStand(p), arm = p.id === 'astand', id = arm ? st.equip.armor : st.equip.weapon;
    if (k) { const g = gearOf(k); return res.push({ d, text: `взяти: ${g.def.n}${g.L ? ' +' + g.L : ''} ${g.def.i}`, act: () => {
      const no = gearBlock(k); if (no) return UI.toast(no); delete p.items[k]; gainGear(k); gotGear.add(k); setTimeout(() => gotGear.delete(k), 4000);
      st.equip[g.def.slot] = g.id; dressPlayer(P.obj, st.equip, EQUIP); pieceT = 0; AU.sfx('pickup'); standTick(); } }); }
    if (!id || id === 'fists') return res.push({ d: d + .4, text: arm ? 'стійка порожня: вдягни броню, щоб повісити її' : 'стійка порожня: візьми в руки зброю', act: () => {} });
    res.push({ d, text: `поставити: ${EQUIP[id].n} ${EQUIP[id].i}`, act: () => { p.items = setItems(p.items || {}, { [gearKey(id, lvlOf(id), runeOf(id))]: 1 }); loseGear(id); pieceT = 0; AU.sfx('place', { vol: .6, pitch: 1.2 }); standTick(); } });
  }
  function standTick() {
    for (const p of builder.pieces) if (p.id === 'wstand' || p.id === 'astand') {
      const k = onStand(p) || '', u = p.g.userData; if ((u.shown || '') === k) continue; u.shown = k;
      if (u.show) { p.g.remove(u.show); u.show.traverse(o => o.geometry?.dispose()); u.show = null; }
      const g = k && gearOf(k); if (!g || (g.def.slot === 'armor') !== (p.id === 'astand')) continue;
      u.show = gearModel(g.id, EQUIP); if (p.id === 'wstand') { u.show.position.set(0, g.def.model === 'spear' ? .55 : g.def.model === 'bow' ? .85 : .3, .02); } p.g.add(u.show);
    }
  }
  const hasGear = p => Object.keys(p.items || {}).some(k => gearOf(k));
  function demolish() {
    const p = builder.pieceAt(camera, P); if (!p) return;
    if (hasGear(p)) return UI.toast('Тут лежить спорядження: спершу забери його');
    const def = PIECES.find(d => d.id === p.id);
    builder.remove(p); for (const k in def.cost) give(k, def.cost[k], true); if (p.items) giveLoot(p.items); AU.sfx('place', { pitch: .7 });
    UI.toast(`Розібрано: ${def.n} (ресурси повернено)`);
    burst(new V3(p.x, p.y + .8, p.z), 0xa5753f, 10, 4);
    const fallen = builder.collapse();
    for (const f of fallen) burst(new V3(f.x, f.y + 1, f.z), 0x7d5530, 12, 5);
    if (fallen.length) AU.sfx('collapse');
    if (fallen.length) UI.toast(`Обвалилось: ${fallen.length} дет.`);
  }

  // ---------- input ----------
  let noShieldT = 0;
  const lower = () => { if (P.blocking) P.guardOff = clock; P.blocking = false; };
  function guard() {
    if (canGuard()) { if (!P.blocking) P.guardAt = clock - (P.guardOff ?? -9) < .35 ? -9 : clock; P.blocking = true; P.work = null; return; } // pressing again and again does not help
    if (st.equip.back) return swapHand();
    if (performance.now() < noShieldT) return; noShieldT = performance.now() + 4000;
    UI.toast(st.equip.shield ? 'Щит за спиною: сховай ліхтар (L), щоб блокувати' : 'Голіруч не заблокуєш: двічі W, A, S чи D — перекид');
  }
  // roll away: V + Space, or a double tap on W, A, S, D while a foe is near
  const TAP = { KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] }, tap = { c: '', t: 0 };
  function dodge(dir) {
    if (st.dead || st.buildMode || st.uiOpen || boatRide || P.rollT > 0 || !P.onGround || P.swimming) return false;
    const cost = hasSet('hunt', true) ? 9 : 15; if (P.st < cost) { UI.toast('Бракує витривалості'); return false; }
    AU.sfx('swing', { pitch: .6 }); P.rollT = .55; P.iframes = Math.max(P.iframes, .42); P.dodged = false; P.st -= cost; P.stDelay = 1; P.swingT = P.hitPending = 0; P.work = null; P.blocking = false; P.rollDir.copy(dir); douse('Полум’я збито'); return true;
  }
  function tapDodge(code) {
    const now = performance.now(), twice = tap.c === code && now - tap.t < 260; tap.c = code; tap.t = twice ? 0 : now;
    if (!twice || !(st.status.burn > 0) && !enemies.some(q => q.aggro && !q.tame && q.g.position.distanceTo(P.pos) < 14 + q.size * 2)) return;
    const [x, z] = TAP[code], c = Math.cos(cam.yaw), s = Math.sin(cam.yaw); dodge(new V3(c * x + s * z, 0, c * z - s * x));
  }
  function onKey(e, down) {
    keys[e.code] = down;
    if (e.code === 'KeyQ') { // building, from anywhere: hold, point, let go. Letting go without a choice leaves things as they were
      if (!down) { if (radial && radial.moved < 12 && performance.now() - radial.t < 260) { radial.pin = true; drawRadial(); } else closeRadial(true); } // a short tap leaves the board open
      else if (radial) { if (!e.repeat) closeRadial(false); }
      else if (!e.repeat && !st.dead && !st.paused && !st.uiOpen && !boatRide) { if (D) return UI.toast('У кургані не будують'); warmThumbs(); P.blocking = false; P.work = null; openRadial(); if (!st.tips.has('build')) tip('build'); }
      return;
    }
    if (e.code === 'KeyV' && !e.repeat) { // block, the same as the right button
      if (!down) { const quick = P.blocking && P.vAt && performance.now() - P.vAt < 220; lower(); P.vAt = 0; if (quick && st.equip.back && !st.uiOpen && !st.paused && !st.dead) swapHand(); } // with a bow on the back a tap changes hands, holding guards
      else if (!st.buildMode && !radial && !st.dead && !st.paused && !st.uiOpen) { guard(); P.vAt = P.blocking ? performance.now() : 0; }
    }
    if (!down || st.dead || st.paused) return;
    if (radial && (e.code === 'Escape' || /^(Digit[1-9]|Arrow(Up|Down))$/.test(e.code))) { if (e.code === 'Escape') closeRadial(false); else if (e.code[0] === 'D') ringGroup(+e.code[5] - 1); else ringGroup(radial.ci + (e.code === 'ArrowDown' ? 1 : -1), true); return; }
    if (TAP[e.code] && !e.repeat) tapDodge(e.code);
    if (e.code === 'KeyB') { closeRadial(false); warmThumbs(); st.blueprint = null; st.buildMode = !st.buildMode; if (!st.buildMode) { builder.setIntegrityView(false); UI.buildbar(null); builder.showGhost(null); } else { tip('build'); if (!nearPiece('bench', P.pos.x, P.pos.z, 40)) st.pieceIdx = availablePieces().findIndex(p => p.id === 'bench'); } }
    if (e.code === 'KeyR' && st.buildMode) { if (!st.rotSet && plan?.id === 'roof') st.rotIdx = Math.round(plan.rot / (Math.PI / 2)) & 3; st.rotSet = true; st.rotIdx = (st.rotIdx + 1) % 4; }
    if (!st.buildMode && e.code === 'KeyZ') quickStack();
    if (st.buildMode && e.code === 'KeyZ') undoBuild();
    if (st.buildMode && e.code === 'ArrowLeft') stepPiece(-1);
    if (st.buildMode && e.code === 'ArrowRight') stepPiece(1);
    if (st.buildMode && (e.code === 'ArrowUp' || e.code === 'ArrowDown')) stepGroup(e.code === 'ArrowDown' ? 1 : -1);
    if (st.buildMode && e.code === 'KeyV' && !e.repeat) { const c = curPiece()?.id, q = recents().find(p => p.id !== c); if (q) selectBlueprint(q.id); else UI.toast('Тут з’явиться попередня деталь, коли поставиш дві різні', 'dim'); }
    if (e.code === 'KeyX' && st.buildMode) { if (keys.ShiftLeft || keys.ShiftRight) demolishAll(); else demolish(); }
    if (e.code === 'KeyT' && st.buildMode) repair();
    if (e.code === 'KeyC' && st.buildMode && !e.repeat) pickPiece();
    if (e.code === 'KeyY' && !e.repeat) pingAim();
    if (e.code === 'KeyE') { const it = findInteract(); if (it) ((keys.ShiftLeft || keys.ShiftRight) && it.alt || it).act(); }
    if (e.code === 'KeyF') eat();
    if (e.code === 'KeyC' && !st.buildMode) { if (has('potion_heal')) usePotion('potion_heal'); else UI.toast('Цілюще зілля варять на вогнищі: 5 ягід + 2 гриби'); }
    if (e.code === 'KeyX' && !st.buildMode && !e.repeat) throwBomb();
    if (e.code === 'KeyN' && !e.repeat) UI.sagaNext();
    if (e.code === 'KeyL' && !e.repeat) toggleLamp();
    if (e.code === 'KeyG') usePower();
    if (e.code === 'KeyJ' && !e.repeat) toggleHome();
    if (e.code === 'KeyR' && !st.buildMode && !e.repeat && !weapon().ranged && !weapon().fishing) { P.work = null; swing(true); }
    if (/^Digit[0-9]$/.test(e.code)) {
      const d = +e.code.slice(5), n = d === 0 ? 9 : d - 1;
      if (st.buildMode) { const q = d === 0 ? PIECES.find(p => p.id === 'level') : groupBar(ringOf(curPiece()))[n]; if (q) takePiece(q); } // the numbers seen on the bar; 0 levels the ground from any group
      else if (n < 9) { const hb = hotbar(); if (hb[n] && hb[n] === st.equip.weapon && EQUIP[hb[n]].ranged) nextArrow(); else if (hb[n]) { P.draw = 0; P.work = null; P.tool = null; st.equip.weapon = hb[n]; dressPlayer(P.obj, st.equip, EQUIP); UI.markDirty(); } }
    }
  }
  function onMouseDown(e) {
    if (st.dead || st.paused || st.uiOpen) return;
    if (radial) { const p = e.button === 0 && ringPick(); if (e.button === 0 && radial.pin && (!p || radial.ii < 0 && radial.ri < 0)) return; if (p && !openPiece(p)) return selectBlueprint(p.id); return closeRadial(e.button === 0); } // a click on a group or on a locked piece leaves the board open
    if (e.button === 0) { if (st.buildMode) placePiece(); else if (weapon().ranged) shootArrow(P.draw); else { swing(); startWork(); } }
    if (e.button === 1) { if (st.buildMode) pickPiece(); else pingAim(); }
    if (e.button === 2 && !st.buildMode) { guard(); if (!st.tips.has('block')) tip('block'); }
  }
  function onMouseUp(e) {
    if (e.button === 2) lower();
  }
  // ---------- build menu groups ----------
  const HOUSE = ['floor', 'wall', 'door', 'window', 'autoroof', 'roof', 'stairs', 'pillar', 'beam', 'level']; // in the order a house is built; keys 1-9 and 0
  const houseOrd = p => { const i = HOUSE.indexOf(p.id); return i < 0 ? 99 : i; };
  const RGROUP = { gable: 'Дім', raise: 'Дім', stonify: 'Дім', ...Object.fromEntries(HOUSE.map(k => [k, 'Дім'])), spire: 'Двір', halfwall: 'Оборона', fence: 'Оборона', table: 'Меблі', stool: 'Меблі', shelf: 'Меблі', barrel: 'Меблі', garden: 'Двір', sapling: 'Двір', dragon: 'Двір', sails: 'Двір', beacon: 'Двір', rug: 'Затишок', banner: 'Затишок', trophy: 'Затишок', lantern: 'Затишок', brazier: 'Затишок' };
  const rgroup = p => RGROUP[p.id] || (p.cat === 'Ремесло' ? 'Побут' : p.cat), GROUPS = ['Дім', 'Побут', 'Меблі', 'Затишок', 'Двір', 'Оборона', 'Камінь'];
  // ---------- the builder's board (Q): groups on the left, every piece of the group at once, the last used ones below ----------
  const YARDS = new Set(['greathall', 'tower', 'barn', 'palisade', 'mill', 'church', 'fort', 'jarl', 'keep', 'castle']); // two groups, so no page is crowded
  const ringOf = p => p.prefab ? YARDS.has(p.id) ? 'Великі' : 'Готові хати' : rgroup(p), RING = ['Дім', 'Готові хати', 'Великі', 'Побут', 'Меблі', 'Затишок', 'Двір', 'Оборона', 'Камінь'];
  const ringLast = {}; let radial = null, thumbsReady = false;
  const ringData = () => { const all = PIECES.filter(p => !p.hidden), cats = RING.filter(c => all.some(p => ringOf(p) === c)); return { cats, items: c => all.filter(p => ringOf(p) === c).sort((a, b) => houseOrd(a) - houseOrd(b)) }; };
  function warmThumbs() { // draw the pictures one at a time beforehand, so the ring opens without a hitch
    if (thumbsReady) return; thumbsReady = true; const l = PIECES.filter(p => !p.hidden);
    const next = () => { const p = l.shift(); if (p) { pieceThumb(p.id); setTimeout(next, 30); } }; setTimeout(next, 200);
  }
  function openRadial() {
    const { cats, items } = ringData(), cur = curPiece(), ci = Math.max(0, cur ? cats.indexOf(ringOf(cur)) : 0);
    radial = { x: 0, y: 0, ci, ci0: ci, ii: cur ? items(cats[ci]).indexOf(cur) : -1, ri: -1, hg: -1, moved: 0, t: performance.now() }; drawRadial(); [radial.x, radial.y] = UI.boardAt('i', Math.max(0, radial.ii)); drawRadial(); AU.sfx('ui'); // the pointer starts on the piece in hand
  }
  // what letting go would take: a piece, or what was used last in a newly opened group
  function ringPick() { const { cats, items } = ringData(), c = cats[radial.ci], l = items(c); return radial.ri >= 0 ? recents()[radial.ri] : radial.ii >= 0 ? l[radial.ii] : radial.ci !== radial.ci0 ? l.find(q => q.id === ringLast[c]) || l.find(openPiece) || l[0] : null; }
  function drawRadial() {
    const { cats, items } = ringData(), card = p => ({ id: p.id, n: p.n, size: p.size, d: p.d, img: pieceThumb(p.id), cost: p.cost, ok: canPay(p.cost), lock: p.req && !st.bosses.has(p.req) ? BOSSES.find(b => b.id === p.req).n : '', plan: !decoOpen(p) }), hot = ringPick() || curPiece();
    UI.radial({ home: homeHint(), cats, ci: radial.ci, ii: radial.ii, ri: radial.ri, pin: !!radial.pin, cursor: [radial.x, radial.y], stock, items: items(cats[radial.ci]).map(card), recent: recents().map(card), now: curPiece()?.id, hot: hot && card(hot) });
  }
  function ringGroup(i, round) { const n = ringData().cats.length; if (round) i = (i + n) % n; if (i < 0 || i >= n || i === radial.ci) return; radial.ci = i; radial.moved += 99; radial.ii = radial.ri = -1; AU.sfx('ui'); drawRadial(); ringHover(0, 0); }
  function ringHover(dx, dy) {
    const h = UI.boardHit(radial.x, radial.y), was = `${radial.ii},${radial.ri}`; radial.ii = h?.k === 'i' ? h.i : -1; radial.ri = h?.k === 'r' ? h.i : -1;
    if (h?.k !== 'g') radial.hg = -1; else if (h.i !== radial.hg && dx <= Math.abs(dy) * .8) { radial.hg = h.i; if (h.i !== radial.ci) return ringGroup(h.i); } // on the way from a group to its pieces the pointer may cross another group
    if (was !== `${radial.ii},${radial.ri}` && (radial.ii >= 0 || radial.ri >= 0)) AU.sfx('ui'); drawRadial();
  }
  function radialMove(e) {
    const u = UI.uiK(), k = .9 * settings.sens / u, was = [radial.x, radial.y]; let { x, y } = radial;
    if (!document.pointerLockElement && e.clientX != null) { x = (e.clientX - innerWidth / 2) / u; y = (e.clientY - innerHeight / 2) / u; } else { x += e.movementX * k; y += e.movementY * k; } // a free mouse points by itself
    radial.x = clamp(x, -UI.BOARD[0] / 2, UI.BOARD[0] / 2); radial.y = clamp(y, -UI.BOARD[1] / 2, UI.BOARD[1] / 2); radial.moved += Math.hypot(e.movementX, e.movementY); ringHover(radial.x - was[0], radial.y - was[1]);
  }
  function closeRadial(apply) {
    if (!radial) return; const p = apply && radial.moved > 4 ? ringPick() : null; // letting go without a choice leaves things as they were
    radial = null; UI.radial(null); if (p) selectBlueprint(p.id);
  }
  function onMouseMove(e) {
    if (radial) return radialMove(e);
    cam.yaw -= e.movementX * .0024 * settings.sens;
    cam.pitch = clamp(cam.pitch + e.movementY * .0024 * settings.sens, -1.5, 1.5); // straight up to straight down
  }
  let wheelAcc = 0, wheelT = 0, wheelNext = 0;
  const stepPiece = d => { const c = curPiece(), l = groupBar(ringOf(c)); takePiece(l[(l.indexOf(c) + d + l.length) % l.length]); }; // through the bar
  const stepGroup = d => { const { cats } = ringData(), l = cats.filter(c => groupBar(c).length), c = l[(l.indexOf(ringOf(curPiece())) + d + l.length) % l.length], g = groupBar(c); takePiece(g.find(q => q.id === ringLast[c]) || g[0]); AU.sfx('ui'); };
  function onWheel(e) {
    if (st.buildMode || radial) { // trackpads send many tiny deltas: step one piece per ~60px of scroll
      const now = performance.now(); if (now - wheelT > 250) wheelAcc = 0; wheelT = now; wheelAcc += e.deltaY; if (Math.abs(wheelAcc) >= 90) { if (now > wheelNext) { const d = wheelAcc > 0 ? 1 : -1; if (radial) ringGroup(radial.ci + d, true); else stepPiece(d); wheelNext = now + 140; } wheelAcc = 0; } return;
    }
    cam.dist = clamp(cam.dist + e.deltaY * .01, 2.5, 14);
  }

  // ---------- death ----------
  function die() {
    if (st.buildMode) { st.buildMode = false; builder.setIntegrityView(false); UI.buildbar(null); }
    builder.showGhost(null);
    if (boatRide) { sendBoat(boatRide, true); boatRide = null; }
    st.dead = true; P.hp = 0; P.blocking = false; P.work = null; AU.sfx('death');
    const lost = {};
    if (diff.death !== 'keep') { for (const k in st.inv) if (st.inv[k] > 0) { lost[k] = st.inv[k]; st.inv[k] = 0; } }
    if (diff.death === 'grave' && Object.keys(lost).length) { const at = D ? D.ret : P.pos; st.graves.push({ x: at.x, z: at.z, inv: lost }); rebuildGraves(); }
    if (diff.death === 'lose') { st.owned = new Set(['fists']); for (const k in st.upg) delete st.upg[k]; delete st.flags.runes; st.equip = { weapon: 'fists', shield: null, armor: null, cloak: null }; dressPlayer(P.obj, st.equip, EQUIP); }
    st.foods = []; st.status.rested = 0;
    UI.dead(diff.death === 'grave' ? (D ? 'Твої речі чекають у могилі ⚰️ біля входу в курган.' : 'Твої речі лишились у могилі ⚰️ — вона позначена на карті й компасі.') : diff.death === 'lose' ? 'Хардкор: усе втрачено.' : 'Речі збережено.');
  }
  function respawn() {
    st.flags.trek = null; // a road is walked in one go
    if (D) leaveDungeon(true);
    const b = st.spawn && [...piecesOf('bed'), ...piecesOf('tent')].find(p => Math.hypot(p.x - st.spawn.x, p.z - st.spawn.z) < .5);
    const x = b ? b.x + 1.2 : 0, z = b ? b.z : 0;
    P.pos.set(x, Math.max(gY(x, z), builder.supportY(x, z, 999)) + .1, z); P.vel.set(0, 0, 0);
    st.dead = false; P.hp = maxHp(); P.st = maxSt(); st.status.poison = st.status.burn = 0;
    P.iframes = 3; P.knock.set(0, 0, 0); // a moment to look around
    for (const e of enemies.slice()) if (!e.bossDef && !e.remote && !e.tame && e.g.position.distanceTo(P.pos) < 40) { drop(e.g); enemies.splice(enemies.indexOf(e), 1); }
    UI.markDirty();
  }

  // ---------- environment (sky, fog, lights, weather) ----------
  let sunElev = 1, clock = 0, envFog = new THREE.Color(), envK = 1, ashK = 0; const near = new THREE.Color(0, 0, 0), hereC = new THREE.Color(); /* the light of the torches where the hero stands */ const ASH_H = new THREE.Color(.8, .25, .06), ASH_Z = new THREE.Color(.42, .11, .04);
  const C = {
    zDay: new THREE.Color(0x4f74a6), hDay: new THREE.Color(0xc0cbd6), zDusk: new THREE.Color(0x3f4b82), hDusk: new THREE.Color(0x8f86b2), hemiDusk: new THREE.Color(0xa3a9d6),
    zNight: new THREE.Color(0x050a1a), hNight: new THREE.Color(0x22334f), sunW: new THREE.Color(0xffe2b4), sunD: new THREE.Color(0xffa06a), moon: new THREE.Color(0x8fa6ff),
  };
  const bFog = BIOMES.map(b => new THREE.Color().setRGB(...b.fog, THREE.SRGBColorSpace));
  const sunDir = new V3(); let mistK = 0, mistAt = [4, 34]; // the air on the island of mist
  function updateEnv(dt) {
    const a = st.t * Math.PI * 2;
    sunDir.set(Math.sin(a) * .85, -Math.cos(a), .4).normalize();
    sunElev = sunDir.y;
    const day = S(-.12, .25, sunElev), dusk = Math.max(0, 1 - Math.abs(sunElev + .02) / .39), night = 1 - S(-.2, .02, sunElev), eve = S(.36, .1, sunElev) * S(-.32, -.08, sunElev); // eve: the blue-violet hour while the sun is low
    const z = C.zNight.clone().lerp(C.zDay, day).lerp(C.zDusk, eve * .85);
    const h = C.hNight.clone().lerp(C.hDay, day).lerp(C.hDusk, eve * .82);
    // biome tint of fog/horizon
    const bf = bFog[P.biome], bk = BIOMES[P.biome].fogK;
    envFog.lerp(bf, Math.min(1, dt * .8)); envK = lerp(envK, bk, Math.min(1, dt * .8));
    const fogC = h.clone().lerp(envFog.clone().multiplyScalar(.25 + .75 * day), (.35 + .15 * (envK - 1)) * (1 - .6 * eve));
    ashK = lerp(ashK, !D && P.biome === 4 ? 1 : 0, Math.min(1, dt * .5)); // the burnt lands lie under a red haze
    if (ashK > .01) { const l = .16 + .84 * day; fogC.lerp(ASH_H.clone().multiplyScalar(l), .62 * ashK); z.lerp(ASH_Z.clone().multiplyScalar(l), .72 * ashK); }
    sky.uniforms.uZenith.value.copy(z); sky.uniforms.uHorizon.value.copy(fogC);
    sky.uniforms.uDay.value = day; sky.uniforms.uDusk.value = dusk; sky.uniforms.uNight.value = night;
    sky.uniforms.uCloud.value = P.biome === 2 ? .9 : P.biome === 3 ? .7 : .45 + .4 * ashK;
    sky.mesh.position.copy(camera.position);
    U.uSun.value.copy(sunDir); U.uSkyZ.value.copy(z); U.uSkyH.value.copy(fogC); U.uDayL.value = .15 + .85 * day;
    scene.fog.color.copy(fogC);
    const view = settings.view;
    scene.fog.near = lerp(60, 110, day) / envK; scene.fog.far = Math.min(view, lerp(240, view, day) / Math.sqrt(envK)); scene.fog.near *= 1 - .55 * ashK;
    const sunI = S(0, .2, sunElev), moonI = S(0, .2, -sunElev);
    const L = sunI >= moonI ? sunDir : sunDir.clone().negate();
    sun.intensity = sunI * 2.7 + moonI * 1.5;
    sun.color.copy(sunI >= moonI ? C.sunW : C.moon).lerp(C.sunD, sunI >= moonI ? dusk * .7 : 0);
    U.uSunCol.value.copy(sun.color).multiplyScalar(Math.max(.1, sunI));
    // shadow camera follows player, snapped to texels to avoid shimmer
    const sc = sun.shadow.camera, texel = (sc.right - sc.left) / sun.shadow.mapSize.x;
    const cx = Math.round(P.pos.x / texel) * texel, cz = Math.round(P.pos.z / texel) * texel;
    sun.target.position.set(cx, P.pos.y, cz); sun.position.set(cx, P.pos.y, cz).addScaledVector(L, 160);
    hemi.intensity = .85 + .85 * day + .75 * eve; DET.uEnv.value = .12 + .88 * day; hemi.color.copy(C.hNight).lerp(new THREE.Color(0xc0d6fa), day).lerp(new THREE.Color(0x8fa2e0), night * .75).lerp(C.hemiDusk, eve * .8);
    hemi.groundColor.setHex(0x6e604e).multiplyScalar(.6 + .4 * day);
    renderer.toneMappingExposure = .95 - .13 * day + .16 * eve;
    post.grade.uniforms.uTint.value.set(P.biome === 4 ? 1.06 : P.biome === 2 ? .98 : 1.02, P.biome === 2 ? 1.02 : 1, P.biome === 3 ? 1.04 : .97 + .04 * eve); post.grade.uniforms.uSat.value = 1.14 + .04 * eve;
    // weather
    const wx = st.wx?.type || 'clear', WX = WEATHER[wx];
    const wtype = D ? null : WX.p;
    const wu = weather.uniforms;
    const roofed = !D && builder.sheltered(camera.position.x, camera.position.y - .6, camera.position.z); // no rain or snow falling through the room
    wu.uAlpha.value = lerp(wu.uAlpha.value, wtype && !roofed ? WX.a : 0, Math.min(1, dt * (roofed ? 8 : .5)));
    if (wtype === 'rain') { wu.uSpeed.value = wx === 'storm' ? 30 : 22; wu.uSize.value = 5; wu.uStreak.value = 1; wu.uColor.value.setRGB(.7, .75, .85); }
    if (wtype === 'snow') { wu.uSpeed.value = wx === 'blizzard' ? 7 : 2.5; wu.uSize.value = wx === 'blizzard' ? 3 : 2.2; wu.uStreak.value = 0; wu.uColor.value.setRGB(1, 1, 1); }
    if (wtype === 'ash') { wu.uSpeed.value = 1.4; wu.uSize.value = 1.8; wu.uStreak.value = 0; wu.uColor.value.setRGB(1, .5, .2).multiplyScalar(2); }
    wu.uCam.value.copy(camera.position);
    const wk = WX.wind;
    U.uWind.value.set((Math.cos(clock * .05) * 1) * wk, (Math.sin(clock * .05) * .5 + .3) * wk);
    if (!D) { scene.fog.near /= WX.fog; scene.fog.far /= Math.sqrt(WX.fog); sky.uniforms.uCloud.value = Math.max(sky.uniforms.uCloud.value, WX.cloud); if (WX.dark) { sun.intensity *= 1 - WX.dark; hemi.intensity *= 1 - WX.dark * .5; } }
    sky.mesh.visible = !D;
    if (st.blood && night > .3) { const red = new THREE.Color(.5, .05, .04); scene.fog.color.lerp(red, .55); sky.uniforms.uHorizon.value.lerp(red, .6); sky.uniforms.uZenith.value.lerp(new THREE.Color(.15, .01, .02), .5); post.grade.uniforms.uTint.value.set(1.18, .86, .84); }
    const calm = ['clear', 'fog', undefined].includes(st.wx?.type) || P.biome > 2; scenery.hide(!!D); scenery.cam.copy(camera.position); if (!D) scenery.update(dt, P.pos, P.biome, night, calm);
    sky.uniforms.uAurora.value = lerp(sky.uniforms.uAurora.value, D ? 0 : P.biome === 3 ? 1 : season() === 2 ? .8 : world.islandAt?.(P.pos.x, P.pos.z)?.k === 2 ? 1 : P.pos.z < -350 ? .5 : 0, Math.min(1, dt * .3));
    const mist = !D && wild.fog(); mistK = lerp(mistK, mist ? 1 : 0, Math.min(1, dt * .7)); if (mist) mistAt = mist; if (mistK > .01) { sky.uniforms.uCloud.value = Math.max(sky.uniforms.uCloud.value, .97 * mistK); scene.fog.near = lerp(scene.fog.near, mistAt[0], mistK); scene.fog.far = lerp(scene.fog.far, mistAt[1], mistK); }
    if (D) { // underground: no sun, warm dim ambient, close dark fog
      sun.intensity = 0; const L = LOOK[clamp(D.site.tier, 1, 5)]; hemi.intensity = L.amb * (D.twist === 'dark' ? .55 : 1); hemi.color.setHex(L.sky); hemi.groundColor.setHex(L.gnd); if (D.lightAt) { near.lerp(D.lightAt(P.pos.x, P.pos.z, hereC), Math.min(1, dt * 4)); hemi.color.multiplyScalar(hemi.intensity).add(hereC.copy(near).multiplyScalar(.75)); hemi.groundColor.multiplyScalar(hemi.intensity).add(hereC.multiplyScalar(.4)); hemi.intensity = 1; }
      scene.fog.color.setHex(L.fog); scene.fog.near = 6; scene.fog.far = 60; wu.uAlpha.value = 0; U.uDayL.value = .25; DET.uEnv.value = .22;
      renderer.toneMappingExposure = 1.05;
    }
  }
  // nearest light sources → 4 pooled point lights (keeps shader light count constant)
  function updateLights() {
    const src = [];
    for (const p of builder.pieces) { if (p.id === 'beacon') src.push({ x: p.x, y: p.y + 7, z: p.z, c: 0xffb060, i: 60, r: 45, flick: true }); if (p.id === 'lantern') src.push({ x: p.x, y: p.y + 1.8, z: p.z, c: 0xffc060, i: 10, r: 12, flick: true }); if (p.id === 'candles') src.push({ x: p.x, y: p.y + .6, z: p.z, c: 0xffc070, i: 5, r: 7, flick: true }); if (p.id === 'candlestick') src.push({ x: p.x, y: p.y + 1.6, z: p.z, c: 0xffc070, i: 9, r: 10, flick: true }); if (p.id === 'chandelier') src.push({ x: p.x, y: p.y + .1, z: p.z, c: 0xffc070, i: 22, r: 15, flick: true }); if (p.id === 'brazier') src.push({ x: p.x, y: p.y + 1.4, z: p.z, c: 0xff8a30, i: 24, r: 18, flick: true }); if (p.id === 'portal') src.push({ x: p.x, y: p.y + 1.6, z: p.z, c: 0x4fe6ee, i: 10, r: 12 }); }
    for (const p of piecesOf('smelter')) if (p.crop) src.push({ x: p.x + Math.sin(p.rot) * 1.5, y: p.y + 1, z: p.z + Math.cos(p.rot) * 1.5, c: 0xff8030, i: 20, r: 16, flick: true });
    for (const p of piecesOf('oven')) src.push({ x: p.x + Math.sin(p.rot) * 1.6, y: p.y + 1.1, z: p.z + Math.cos(p.rot) * 1.6, c: 0xff9a40, i: 24, r: 20, flick: true }); // in front of the mouth
    for (const p of builder.pieces) if (p.id === 'fire' || p.id === 'torch' || p.id === 'forge') src.push({ x: p.x, y: p.y + (p.id === 'torch' ? 1.9 : 1.1), z: p.z, c: 0xff9a40, i: p.id === 'torch' ? 14 : p.id === 'forge' ? 18 : 34, r: p.id === 'torch' ? 14 : 22, flick: true });
    if (!D) src.push(...sea.lights().filter(l => Math.hypot(l.x - P.pos.x, l.z - P.pos.z) < 60), ...(boatRide && boatRide.type === 'drakkar' ? [{ x: P.pos.x, y: P.pos.y + 3, z: P.pos.z, c: 0xffa24a, i: 7, r: 12, flick: true, follow: P.pos }] : []), ...siege.lights(), ...(tale ? tale.lights() : []), ...ways.lights().filter(l => Math.hypot(l.x - P.pos.x, l.z - P.pos.z) < 40));
    for (const a of altars) src.push({ x: a.x, y: a.y + 2.5, z: a.z, c: a.def.glow, i: 10, r: 14 });
    if (!D) for (const sv of sites) {
      const tree = sv.g.userData.landmark;
      if (tree) src.push({ x: sv.x + tree.lamp.x, y: sv.g.position.y + tree.lamp.y, z: sv.z + tree.lamp.z, c: 0xff9a48, i: 18, r: 12, flick: true });
      const fire = sv.g.userData.fire; if (fire) { fire.visible = !st.cleared.has(sv.id); const l = fire.userData.light; if (fire.visible) src.push({ x: sv.x + l.x, y: sv.g.position.y + l.y, z: sv.z + l.z, c: l.c, i: 22, r: 11, flick: true }); } // the fire in the doorway burns until the barrow is cleared
    }
    if (!D) for (const sv of sites) if (sv.kind === 'ruin' && !(st.chests[sv.id] && !Object.keys(st.chests[sv.id]).length)) src.push({ x: sv.x, y: sv.y + 1.6, z: sv.z, c: sv.rank > 1 ? 0xc07aff : 0xffc35a, i: 8 + 6 * sv.rank, r: 10 + 3 * sv.rank });
    if (D) { src.length = 0; for (const t of D.torches) if (!t.low) src.push({ x: t.x, y: t.y, z: t.z, c: t.c || 0xff8a3a, i: (t.i || 16) * .7, r: t.r || 15, flick: true }); }
    for (const gr of graveObjs) src.push({ x: gr.position.x, y: gr.position.y + 1.2, z: gr.position.z, c: 0x9fd8ff, i: 6, r: 8 });
    for (const e of enemies) if (e.bossDef) { const q = e.g.position; src.push({ x: q.x, y: q.y + 3, z: q.z, c: e.bossDef.glow, i: 30, r: 20, follow: q }); }
    // friends' hand lanterns move with them
    if (NW.role) for (const r of NW.players()) if (r.light && r.model.visible) { const q = r.model.position; src.push({ x: q.x, y: q.y + 3, z: q.z, c: 0xffc070, i: 18, r: 18, flick: true, follow: q }); }
    src.forEach(s => s.d = Math.hypot(s.x - P.pos.x, s.z - P.pos.z));
    src.sort((a, b) => a.d - b.d);
    lightPool.forEach((l, i) => { const s = src[i]; if (!s || s.d > 70) { l.intensity = 0; return; } l.position.set(s.x, s.y, s.z); l.color.setHex(s.c); l.distance = s.r; l.userData = s; });
  }

  // ---------- explored map ----------
  function mergeFog(bits) { if (typeof bits !== 'string') return; try { const f = unpackBits(bits, EXPN * EXPN); for (let i = 0; i < f.length; i++) if (f[i]) st.explored[i] = 1; } catch { /* a broken map piece is not worth a crash */ } }
  function openFog(x, z) {
    const cs = SIZE / EXPN, R = 90, ci = Math.floor((x + HALF) / cs), cj = Math.floor((z + HALF) / cs), rr = Math.ceil(R / cs);
    for (let j = cj - rr; j <= cj + rr; j++) for (let i = ci - rr; i <= ci + rr; i++) {
      if (i < 0 || j < 0 || i >= EXPN || j >= EXPN) continue;
      if (Math.hypot((i - ci) * cs, (j - cj) * cs) < R) st.explored[j * EXPN + i] = 1;
    }
  }
  const SEE_ALTAR = 45; // how close one has to come to find an altar: until then no map shows it
  let fogSent = false;
  function reveal() {
    if (NW.role) { // friends explore for each other
      if (!fogSent) { fogSent = true; NW.send({ t: 'fog', f: packBits(st.explored) }); if (NW.role === 'guest') mergeFog(slot.fog); }
      for (const r of NW.players()) if (r.space === 'surface') {
        openFog(r.pos.x, r.pos.z);
        if (!D && Math.hypot(r.pos.x - P.pos.x, r.pos.z - P.pos.z) < 60) continue; // side by side: I find the same things myself
        for (const sv of sites) if (!st.sitesSeen.has(sv.id) && Math.hypot(sv.x - r.pos.x, sv.z - r.pos.z) < 110) { st.sitesSeen.add(sv.id); UI.toast(`🤝 ${r.name}: ${sv.kind === 'ruin' ? `знайдено: ${placeName(sv)} ✦` : `знайдено: ${barrowName(sv)} ⛬`}`, 'gold'); }
        for (const a of altars) if (!st.discovered.has(a.boss) && Math.hypot(a.x - r.pos.x, a.z - r.pos.z) < SEE_ALTAR) { st.discovered.add(a.boss); st.flags.rumors = rumors().filter(q => q.boss !== a.boss); UI.toast(`🤝 ${r.name}: знайдено вівтар ◆ ${a.def.n}`, 'gold'); }
      }
    } else fogSent = false;
    if (D) return;
    for (const sv of sites) if (!st.sitesSeen.has(sv.id) && Math.hypot(sv.x - P.pos.x, sv.z - P.pos.z) < 110) { st.sitesSeen.add(sv.id); UI.toast(sv.kind === 'ruin' ? `✦ ${placeName(sv)}: ${PLACES[sv.place].tip}` : kindOf(sv) ? `⛬ ${kindOf(sv).n}: ${kindOf(sv).tip}` : '⛬ Знайдено вхід у курган (підземелля)', 'gold'); }
    // remember ore deposits you have seen, so the map can show where to mine
    for (const r of world.query(P.pos.x, P.pos.z, 45, [])) if ((r.kind.startsWith('ore_') || r.kind === 'crystal') && !st.ores.has(r.id) && st.ores.size < 600) { st.ores.add(r.id); if (!st.tips.has('ore_' + r.kind)) { st.tips.add('ore_' + r.kind); UI.toast(`⛏️ Знайдено: ${ORE_NAMES[r.kind]} — позначено на карті`, 'gold'); } }
    openFog(P.pos.x, P.pos.z);
    for (const a of altars) if (Math.hypot(a.x - P.pos.x, a.z - P.pos.z) < SEE_ALTAR && !st.discovered.has(a.boss)) { st.discovered.add(a.boss); st.flags.rumors = rumors().filter(r => r.boss !== a.boss); UI.toast(`◆ Знайдено вівтар: ${a.def.n}`, 'gold'); tip('altar'); }
  }

  // ---------- goals (help tracker) ----------
  function dirText(x, z) {
    const dx = x - P.pos.x, dz = z - P.pos.z, d = Math.hypot(dx, dz);
    const ang = (Math.atan2(dx, -dz) * 180 / Math.PI + 360) % 360;
    const names = ['Пн', 'ПнСх', 'Сх', 'ПдСх', 'Пд', 'ПдЗх', 'Зх', 'ПнЗх'];
    return `≈${Math.round(d)} м, ${names[Math.round(ang / 45) % 8]}`;
  }
  // A goal is named for a moment when it changes. Its hint comes back for a while only if nothing has moved on for two and a half minutes; the map always tells it.
  let goalKey = null, goalT = 0;
  function goalStage(key) { if (goalKey !== key) { goalKey = key; goalT = clock; } const t = clock - goalT, k = t % 150; return t < 16 ? (key < 2 ? 2 : 1) : t >= 150 && k < 24 ? 2 : 0; }
  const nowGoal = () => { const q = QUESTS[st.quest], first = tale?.goal(); return first || (q ? [q.t, q.how + (q.boss && !D ? ' ' + rumorWay(q.boss) : '')] : !BOSSES.every(b => st.bosses.has(b.id)) ? ['Далі', `«${BIOMES[BOSSES.find(b => !st.bosses.has(b.id)).biome].name}» ще не скорені.`] : !st.flags.beacon ? ['Маяк Ейра', tale?.full() ? 'П’ять іскор удома. Запали його.' : 'Корона Змія стане його вогнем.'] : ['Острови', 'За обрієм лишилося ще багато.']); };
  function goals() { // whatever is urgent, and sometimes what to do next
    const g = [], line = (t, how = '') => `<b>${t}</b>${how ? `<small class="how">${how}</small>` : ''}`;
    if (raid || raidG) g.push(raidText());
    if (st.blood) g.push('🩸 <b>Кривавий місяць</b>: здобич ×2');
    for (const q of [...wild.goal(), ...siege.goal()]) g.push(line(...q));
    for (const gr of st.graves.slice(-1)) g.push(line('⚰️ Твої речі', dirText(gr.x, gr.z)));
    if (st.flags.home && !D) { const h = homeSpot(); g.push(line('🏠 Додому', dirText(h.x, h.z))); }
    if (st.waypoint && !(st.flags.home && !D)) g.push(line('📍 Мітка', dirText(st.waypoint.x, st.waypoint.z)));
    const tr = trackLine(); if (tr) g.push(line(...tr));
    const q = QUESTS[st.quest];
    if (D) {
      const guards = enemies.filter(e => e.stairsGuard && e.hp > 0).length;
      const guardian = enemies.some(e => e.guardian && e.hp > 0);
      const place = `Поверх ${D.floor + 1} з ${D.floors}`;
      if (D.kind) g.push(line(...barrows.goal()));
      else if (D.down) g.push(line(guards ? 'Здолай Сторожа сходів' : 'Знайди сходи вниз', place));
      else g.push(line(guardian ? 'Здолай Стража кургану' : 'Забери скарб або повертайся', place));
    }
    else {
      const [t, how] = nowGoal(), k = tale?.goal() ? 2 : goalStage(st.quest); if (k) g.push(line(t, k > 1 ? how : ''));
    }
    const c = !D && !q && st.daily?.tasks.find(t => !t.done); if (c) g.push(line(`Виклик дня: ${DAILY_TXT(c)}`, `${Math.floor(c.have)}/${c.need} · ${c.coin} 🪙`));
    return g.slice(0, tr ? 4 : 3);
  }
  // which way the rumour about a boss leads
  const rumorWay = id => { const q = rumorOf(id); return q ? `Чутка веде ${['на північ', 'на північний схід', 'на схід', 'на південний схід', 'на південь', 'на південний захід', 'на захід', 'на північний захід'][Math.round(((Math.atan2(q.x, -q.z) * 180 / Math.PI + 360) % 360) / 45) % 8]} від берега.` : 'Чутки про місце ходять у руїнах.'; };
  // ---------- a recipe pinned to the screen ----------
  function trackNeeds() {
    const t = st.flags.track; if (!t) return null;
    const r = t.up ? upgInfo(t.id) : RECIPES.find(x => x.id === t.id);
    if (!r?.cost || t.up && (r.max || !st.owned.has(t.id)) || !t.up && !r.item && st.owned.has(t.id)) { st.flags.track = null; return null; }
    return { cost: r.cost, station: r.station, n: (r.item ? ITEMS[t.id] : EQUIP[t.id]).n + (t.up ? ` +${r.L + 1}` : '') };
  }
  function trackLine() {
    const t = trackNeeds(); if (!t) return null;
    const miss = Object.entries(t.cost).filter(([k, n]) => stock(k) < n), q = st.flags.track, k0 = q && !q.up && !knows(q.id) && 'plan' + planTier(q.id);
    if (k0) return [`📌 ${t.n}: потрібен рецепт`, has(k0) ? `Прочитай у сумці: ${ITEMS[k0].n}` : `${ITEMS[k0].n}. ${ITEM_INFO[k0][0]}`];
    if (!miss.length) return [`📌 ${t.n}: усе є!`, t.station ? `${STATION_NAMES[t.station]} → E` : 'Tab → створити'];
    return [`📌 ${t.n}`, Object.entries(t.cost).map(([k, n]) => `${stock(k) >= n ? '✅' : ''}${ITEMS[k].i} ${Math.min(stock(k), n)}/${n}`).join(' · ') + (ITEM_INFO[miss[0][0]] ? `<br>${ITEMS[miss[0][0]].i} ${ITEM_INFO[miss[0][0]][0]}` : '')];
  }
  function track(id, up) { const t = st.flags.track; st.flags.track = t && t.id === id && !!t.up === !!up ? null : { id, up: !!up }; UI.goals(goals()); }


  // ---------- tutorial quests ----------
  const nearestSite = kind => { let b = null, bd = 1e9; for (const sv of sites) if (sv.kind === kind && sv.tier === 1) { const d = Math.hypot(sv.x - P.pos.x, sv.z - P.pos.z); if (d < bd) { bd = d; b = sv; } } return b; };
  const QUESTS = [
    { t: 'Знаряддя', how: 'Гілки й камінці в траві. B — верстак, на ньому сокира.', done: () => st.owned.has('axe'), reward: { cooked: 2 } },
    { t: 'Перша ніч', how: 'Дах, вогонь і ліжко. Q — будувати.', done: () => piecesOf('bed').length && hearths().length && st.day >= 2, reward: { leather: 4, arrow: 15 } },
    { t: 'Старі руїни', how: 'Стежка від берега веде до них.', target: () => nearestSite('ruin'), done: () => st.flags.ruin, reward: { coin: 20 } },
    { t: 'Під курганом', how: 'Сині ліхтарі ведуть туди. Поїж перед спуском.', target: () => nearestSite('dungeon'), done: () => st.flags.dchest, reward: { potion_heal: 2 } },
    { t: 'Грім серед пагорбів', how: 'Десь у Пагорбах гуде камінь.', boss: 'b1', done: () => st.discovered.has('b1') || st.bosses.has('b1'), reward: { potion_heal: 2 } },
    { t: 'Громовик', how: 'Камінь просить ікла.', done: () => st.bosses.has('b1') },
    // Later chapters: get ready, find, beat. Only ever add to the end: saves remember the number of the quest
    ...[['b2', 'Мідь', 'У Бору світяться помаранчеві жили.', () => metal() >= 1, { potion_heal: 2, dust: 1 }, 'Павутина', 'Вона десь у Сутінковому Бору.', { coin: 40 }, 'Здолай Королеву Павутини', 'Спершу вбивай помічників, а кокони розбивай, поки не вилупились.'],
      ['b3', 'Залізо', 'Іржаві скелі стоять у Топях.', () => metal() >= 2, { potion_anti: 2, dust: 1 }, 'Гнилий подих', 'Топі отруйні. Візьми протиотруту.', { coin: 60 }, 'Гідра', 'Не відступай надовго: вона лікується. Коли пірне, тікай із калюж.'],
      ['b4', 'Тепло', 'Без плаща в горах не вижити.', () => st.owned.has('cloak') || Object.values(EQUIP).some(e => e.cold && st.equip.cloak && EQUIP[st.equip.cloak] === e), { potion_warm: 2, dust: 1 }, 'Крижаний трон', 'Він там, де ніколи не тане.', { coin: 80 }, 'Здолай Ярла Інею', 'Панцир ламай важкими ударами (R). У хуртовину торкнись жаровні.'],
      ['b5', 'Срібло', 'Попіл витримає лише срібло.', () => metal() >= 3 && st.owned.has('pick4'), { potion_heal: 3, dust: 2 }, 'Попіл', 'Земля в Згарищах ще дихає.', { coin: 120 }, 'Змій', 'Після вогняного подиху він перегрівається: бий. Коли все горить, стій у синіх колах.'],
    ].flatMap(([id, t1, h1, d1, r1, t2, h2, r2, t3, h3]) => { const a = altars.find(q => q.boss === id), past = () => st.bosses.has(id); return [
      { t: t1, how: h1, done: () => past() || d1(), reward: r1 }, { t: t2, how: h2, boss: id, done: () => past() || st.discovered.has(id), reward: r2 },
      { t: t3, how: h3, done: past }]; }),
  ];
  // the best metal the hero wears or wields: 0 none, 1 copper, 2 iron, 3 silver, 4 obsidian or gold
  function metal() { let m = 0; for (const id of st.owned) { if (EQUIP[id]?.mine) continue; const c = RECIPES.find(r => r.id === id)?.cost || {}; m = Math.max(m, c.obsidian || c.gold ? 4 : c.silver ? 3 : c.iron && id !== 'cloak' ? 2 : c.copper ? 1 : 0); } return m; }
  let questReady = false;
  function checkQuest() {
    if (!questReady) { questReady = true; if (st.quest >= 6) while (QUESTS[st.quest]?.done()) st.quest++; } // a save older than these quests: what is done is done, without prizes
    let guard = 0;
    while (QUESTS[st.quest] && QUESTS[st.quest].done() && guard++ < 20) {
      const q = QUESTS[st.quest]; st.quest++; heroXp(15);
      if (q.reward) for (const k in q.reward) give(k, q.reward[k], true);
      UI.toast(`✅ ${q.t}${q.reward ? ' · +' + costStr(q.reward) : ''}`, 'gold'); AU.sfx('craft');
    }
  }
  function checkStory() {
    if (slot.menu || UI.sagaBusy() || combatT > 0 || boss || st.dead) return; // nobody reads in the middle of a fight
    const show = settings.saga !== false;
    if (!st.storyIntro) {
      if (slot.demo && !slot.fresh) return;
      st.storyIntro = true; if (show) UI.saga(STORY_PROLOGUE); return;
    }
    if (!storyReady) {
      // Older saves join the saga at their first unfinished milestone, without
      // replaying chapters whose events they already completed.
      const ctx = storyContext(st, hearths().length > 0);
      while (STORY[st.story]?.done(ctx)) st.story++;
      storyReady = true;
    }
    const beat = STORY[st.story];
    if (!beat || !beat.done(storyContext(st, hearths().length > 0))) return;
    st.story++;
    for (const k in beat.reward || {}) give(k, beat.reward[k], true);
    UI.toast(`📖 Розділ «${beat.title}» завершено · +${costStr(beat.reward)}`, 'gold');
    const end = () => { if (beat.id === 'serpent') UI.victory(st.day); };
    if (show) UI.saga({ ...beat, chapter: `${st.story}/${STORY.length}` }, end); else end();
    AU.sfx('victory', { vol: .35 });
  }

  // ---------- map & compass markers ----------
  function mapMarks() {
    const m = [];
    const bench = piecesOf('bench')[0];
    const home = piecesOf('roof')[0] || bench, going = !!st.flags.home, hs = going && homeSpot();
    if (hs || home) m.push({ x: (hs || home).x, z: (hs || home).z, icon: '🏠', label: st.flags.homeRank ? HOMES[st.flags.homeRank - 1].n : 'Дім', compass: true, target: going, color: '#ffb45a' });
    if (st.spawn) m.push({ x: st.spawn.x, z: st.spawn.z, icon: '🛏️', label: 'Ліжко', compass: !home || Math.hypot(st.spawn.x - home.x, st.spawn.z - home.z) > 15 });
    for (const p of piecesOf('chest')) m.push({ x: p.x, z: p.z, icon: '📦', label: '', small: true });
    for (const p of hearths()) m.push({ x: p.x, z: p.z, icon: '🔥', label: '', small: true });
    const q = QUESTS[st.quest], tgt = q?.target?.();
    for (const sv of sites) {
      const isTarget = tgt && tgt.id === sv.id;
      if (!st.sitesSeen.has(sv.id) && !isTarget) continue;
      const done = st.cleared.has(sv.id) || (sv.kind === 'ruin' && st.chests[sv.id] && !Object.keys(st.chests[sv.id]).length);
      m.push({ x: sv.x, z: sv.z, icon: done ? '✔' : sv.kind === 'ruin' ? '✦' : '⛬', label: (sv.kind === 'ruin' ? placeName(sv) : `${barrowName(sv)} ${sv.tier}`) + (done ? ' · зачищено' : ''), compass: !done, target: isTarget, color: done ? '#7fe08a' : sv.kind === 'ruin' ? PLACES[sv.place].c : kindOf(sv)?.c || '#c9a4ff' });
    }
    for (const gr of st.graves) m.push({ x: gr.x, z: gr.z, icon: '⚰️', label: 'Твої речі', compass: true, target: true, color: '#9fd8ff' });
    for (const id of st.ores) { const r = world.resources[id]; if (r && r.alive) m.push({ x: r.x, z: r.z, icon: '●', label: '', small: true, ore: true, color: ORE_COL[r.kind] }); }
    sea.marks(m); eventMarks(m); wild.marks(m); siege.marks(m); tale?.marks(m);
    for (const b of boats) m.push({ x: b.x, z: b.z, icon: '⛵', label: BOATS[b.type].n, small: true });
    for (const p of piecesOf('portal')) m.push({ x: p.x, z: p.z, icon: '🌀', label: p.label || 'Портал', color: '#b08aff' });
    for (const c of comps) m.push({ x: c.pos.x, z: c.pos.z, icon: '🧔', label: c.name, small: true });
    for (const gr of st.compGraves) m.push({ x: gr.x, z: gr.z, icon: '🪦', label: `Могила: ${gr.name}`, compass: true, color: '#c9c9c9' });
    for (const e of enemies) if (e.tame) m.push({ x: e.g.position.x, z: e.g.position.z, icon: e.def.shape === 'wolf' ? '🐺' : '🐗', label: e.petName, small: true });
    for (const p of petGhosts.values()) if (p.sp === mySpace()) m.push({ x: p.g.position.x, z: p.g.position.z, icon: p.def.shape === 'wolf' ? '🐺' : '🐗', label: p.name, small: true });
    for (const q of st.pins) m.push({ x: q.x, z: q.z, icon: q.k, label: q.n, pin: q.id, off: !!q.d, dim: !!q.d, compass: !q.d });
    for (const q of pings) m.push({ x: q.x, z: q.z, icon: '📣', label: q.n, compass: true, target: true, color: '#7fd8ff' });
    if (st.waypoint) m.push({ x: st.waypoint.x, z: st.waypoint.z, icon: '📍', label: 'Твоя мітка', compass: true, target: !st.flags.home, color: '#ff6a5a' });
    for (const a of altars) if (st.discovered.has(a.boss) && !st.bosses.has(a.boss)) m.push({ x: a.x, z: a.z, icon: '', compass: false, label: '' });
    return m;
  }

  // ---------- marks on the map and pings ----------
  // Marks belong to the world: friends see the same ones, like buildings
  function setPin(q) { q = cleanPin(q); if (!q) return null; const i = st.pins.findIndex(p => p.id === q.id); if (i < 0 && st.pins.length >= PIN_MAX) { UI.toast(`Забагато міток (${PIN_MAX}): прибери зайві`); return null; } if (i >= 0) st.pins[i] = q; else st.pins.push(q); if (NW.role) NW.send({ t: 'pin', q }); return q; }
  function delPin(id) { st.pins = st.pins.filter(p => p.id !== id); if (NW.role) NW.send({ t: 'pin-', id }); }
  const pings = [];
  function showPing(m) {
    if (![m.x, m.y, m.z].every(Number.isFinite) || m.sp !== mySpace()) return;
    const n = cleanName(m.n), old = pings.findIndex(q => q.n === n); if (old >= 0) { scene.remove(pings[old].g); pings.splice(old, 1); }
    const g = new THREE.Mesh(wpBeam.geometry, wpBeam.material.clone()); g.material.color.set(m.foe ? 0xff6a4a : 0x5fc8ff).multiplyScalar(2); g.position.set(m.x, m.y + 30, m.z); scene.add(g);
    pings.push({ x: m.x, z: m.z, n, g, sp: m.sp, until: clock + 12 }); AU.sfx('clink', { pitch: 1.6 });
    UI.toast(`📣 ${n}: ${m.foe ? 'ворог!' : 'сюди!'} ${dirText(m.x, m.z)}`, 'gold');
  }
  function sendPing(x, y, z, foe) { const m = { t: 'ping', x, y, z, foe: foe ? 1 : 0, sp: mySpace(), n: NW.role ? NW.myName?.() : 'Ти' }; if (NW.role) NW.send(m); showPing(m); }
  const pingMap = (x, z) => D ? UI.toast('З кургану на карту не покажеш') : sendPing(x, world.groundY(x, z), z);
  let pingAt = -9;
  function pingAim() { // point at what is in the middle of the screen
    if (clock - pingAt < 1) return; pingAt = clock;
    const o = camera.position, d = camera.getWorldDirection(new V3()), q = new V3(); let foe = null;
    for (let t = 2; t < 160; t += .5) {
      q.copy(o).addScaledVector(d, t); foe = enemies.find(e => !e.tame && !e.trader && Math.hypot(e.g.position.x - q.x, e.g.position.y + e.size - q.y, e.g.position.z - q.z) < .6 + e.size);
      if (foe || q.y < gY(q.x, q.z) || D?.blocked(q.x, q.z, .1)) break;
    }
    sendPing(q.x, gY(q.x, q.z), q.z, !!foe);
  }
  function updatePings() { for (let i = pings.length - 1; i >= 0; i--) if (clock > pings[i].until || pings[i].sp !== mySpace()) { scene.remove(pings[i].g); pings[i].g.material.dispose(); pings.splice(i, 1); } }

  // A signpost puts the places it names on the map and points at the nearest one that still has something to find
  function readSign(s) {
    const open = q => { const sv = sites.find(v => v.id === q.to.id); return sv && !st.cleared.has(sv.id) && !(st.chests[sv.id] && !Object.keys(st.chests[sv.id]).length); }; let n = 0;
    for (const q of s.ways) if (q.to.id && !st.sitesSeen.has(q.to.id)) { st.sitesSeen.add(q.to.id); n++; }
    const best = s.ways.filter(open).sort((a, b) => a.d - b.d)[0]; if (best) { st.waypoint = { x: best.to.x, z: best.to.z }; st.flags.home = false; } AU.sfx('ui');
    UI.toast(best ? `Мітка: ${best.to.n}. Стежка веде туди від вказівника${n ? '. Місця позначено на карті' : ''}` : 'Усе, куди ведуть ці стежки, ти вже обійшов', 'gold');
  }
  // ---------- the way home ----------
  // J: the compass, a warm beam and the goals lead home; the former goal waits and comes back on arrival. The bed first, then any roof, the bench, the shore where it began.
  function homeSpot() {
    const beds = [...piecesOf('bed'), ...piecesOf('tent')], b = st.spawn && beds.find(p => Math.hypot(p.x - st.spawn.x, p.z - st.spawn.z) < 1) || beds[0] || piecesOf('roof')[0] || piecesOf('bench')[0]; return b ? { x: b.x, z: b.z } : { x: wayStart.x, z: wayStart.z, start: true };
  }
  function toggleHome() {
    if (D) return UI.toast('Спершу вийди на поверхню'); const h = homeSpot(), far = Math.hypot(h.x - P.pos.x, h.z - P.pos.z);
    if (!st.flags.home && far < 14) return UI.toast('Ти вже вдома'); st.flags.home = !st.flags.home; AU.sfx('ui'); UI.toast(st.flags.home ? `${h.start ? 'Дому ще немає: веду до берега' : 'Веду додому'}, ${dirText(h.x, h.z)}` : 'Повертаюся до попередньої цілі', 'gold');
  }
  // Places far away: only their big shapes, then nothing at all once the fog has taken them. Their shadows are never seen beyond 75 m.
  function hideFar() {
    for (const s of [...sites, ...altars]) { const g = s.g, d = Math.hypot(s.x - P.pos.x, s.z - P.pos.z), k = d > Math.min(330, settings.view * .8) ? 3 : d > 120 ? 2 : d > 75 ? 1 : 0; if (g.userData.lod === k) continue; g.userData.lod = k; g.visible = k < 3;
      for (const o of g.children) { if (!o.isMesh || o.geometry.type === 'BoxGeometry' && !o.visible && !o.userData.lodOff) continue; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); o.userData.cast ??= o.castShadow; o.castShadow = o.userData.cast && !k; const hide = k > 1 && o.geometry.boundingSphere.radius < 1.2 && !o.material.isMeshBasicMaterial; if (hide && o.visible) { o.visible = false; o.userData.lodOff = true; } else if (!hide && o.userData.lodOff) { o.visible = true; o.userData.lodOff = false; } } }
  }
  // ---------- waypoint ----------
  const homeBeam = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, 70, 8, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .62, .22).multiplyScalar(2), transparent: true, opacity: .38, depthWrite: false, side: THREE.DoubleSide })); homeBeam.visible = false; scene.add(homeBeam);
  const wpBeam = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, 60, 8, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .35, .3).multiplyScalar(2), transparent: true, opacity: .35, depthWrite: false, side: THREE.DoubleSide }));
  wpBeam.visible = false; scene.add(wpBeam);
  function setWaypoint(x, z) {
    if (st.waypoint && Math.hypot(st.waypoint.x - x, st.waypoint.z - z) < 25) { st.waypoint = null; UI.toast('📍 Мітку знято'); }
    else { st.waypoint = { x, z }; UI.toast('📍 Мітку поставлено — дивись на компас'); AU.sfx('ui'); }
  }
  function updateWaypoint() {
    const going = st.flags.home && !D, h = going && homeSpot(); homeBeam.visible = !!going; if (h) { homeBeam.position.set(h.x, world.groundY(h.x, h.z) + 34, h.z); if (Math.hypot(h.x - P.pos.x, h.z - P.pos.z) < 9) { st.flags.home = false; UI.toast('Ти вдома', 'gold'); } }
    wpBeam.visible = !!st.waypoint && !D && !going;
    if (!st.waypoint) return;
    wpBeam.position.set(st.waypoint.x, world.groundY(st.waypoint.x, st.waypoint.z) + 30, st.waypoint.z);
    if (Math.hypot(st.waypoint.x - P.pos.x, st.waypoint.z - P.pos.z) < 6) { st.waypoint = null; UI.toast('📍 Ти на місці!', 'gold'); }
  }

  // ---------- chests ----------
  // rumors: vague circles on the map that point at an altar you haven't found yet
  const rumors = () => (st.flags.rumors ||= []);
  const rumorOf = id => rumors().find(r => r.boss === id) || null;
  function addRumor(preferNext) {
    const next = BOSSES.find(b => !st.bosses.has(b.id));
    const open = altars.filter(a => !st.discovered.has(a.boss) && !st.bosses.has(a.boss) && !rumorOf(a.boss));
    if (!open.length) return false;
    const alt = (preferNext && open.find(a => a.boss === next?.id)) || open.sort((a, b) => Math.hypot(a.x - P.pos.x, a.z - P.pos.z) - Math.hypot(b.x - P.pos.x, b.z - P.pos.z))[0];
    const ang = Math.random() * 6.28, off = rand(20, 70);
    rumors().push({ boss: alt.boss, x: alt.x + Math.sin(ang) * off, z: alt.z + Math.cos(ang) * off, r: 110 });
    const way = ['на півночі', 'на північному сході', 'на сході', 'на південному сході', 'на півдні', 'на південному заході', 'на заході', 'на північному заході'][Math.round(((Math.atan2(alt.x, -alt.z) * 180 / Math.PI + 360) % 360) / 45) % 8];
    UI.banner('🗣️ Чутка', `${{ b1: 'Камінь там гуде, як грім', b2: 'Ліс там сивий від павутиння', b3: 'Вода там дихає', b4: 'Лід там співає вночі', b5: 'Земля там не холоне' }[alt.boss] || 'Там стоїть старий вівтар'}: ${way}, ${(d => d < 180 ? 'зовсім недалеко' : d < 330 ? 'за пів дня ходи' : 'далеко')(Math.hypot(alt.x, alt.z))} від берега.`, '#c9a4ff'); AU.sfx('ui');
    return true;
  }
  const mainBosses = () => BOSSES.filter(b => st.bosses.has(b.id)).length, earned = () => Math.min(5, mainBosses() + 1); // the tier of loot the heroes have earned
  // The treasure of a place. The prizes of the last three chests are not given again, so two chests in a row never feel the same.
  // Now and then a rich chest holds a weapon better than what a smith could give right now: already tempered, sometimes with a rune. Armour and boots are never found, sets are only forged
  const BLADES = [null, ['spear', 'club_stone', 'bow'], ['sword_cu', 'spear_cu', 'axe_cu'], ['sword_fe', 'spear_fe', 'club_fe', 'bow_fe'], ['sword_ag', 'spear_ag', 'club_ag', 'bow_ag'], ['sword_ob', 'spear_ob', 'club_ob', 'bow_ob']];
  function foundBlade(tier, rng, big) {
    if (rng() >= [0, .1, .25, .5][big === true ? 2 : +big || 0]) return null; const T = clamp(Math.min(tier, earned()), 1, 5), L = 1 + Math.floor(rng() * 3), l = BLADES[T].filter(id => rareGain({ id, L, fx: null })); if (!l.length) return null;
    const fx = T > 1 && rng() < .3 ? Object.keys(RUNES).filter(k => RUNES[k].need < T) : []; return gearKey(l[Math.floor(rng() * l.length)], L, fx.length ? fx[Math.floor(rng() * fx.length)] : null);
  }
  function placeLoot(tier, rng, big, place) {
    const last = st.flags.lastLoot ||= [], picked = [], items = freshPlans(rollLoot(tier, rng, big, earned(), { place, avoid: last, picked }));
    if (picked[0]) { last.push(picked[0]); if (last.length > 3) last.shift(); } const b = foundBlade(tier, rng, big); if (b) items[b] = 1; return items;
  }
  // What the thing in a chest is good for right now: [text, is it wanted now]. The window shows the best find large.
  function useNow(k) {
    const b = BOSSES.find(x => !st.bosses.has(x.id)), need = b?.offer[k], tr = st.flags.track, left = need ? need - stock(k) : 0;
    if (need && left > 0) return [`Підношення, щоб викликати боса «${b.n}»: маєш ${stock(k)}, треба ${need}`, true];
    if (tr) { const r = RECIPES.find(q => q.id === tr.id), c = r && !tr.up && r.cost[k]; if (c && stock(k) < c) return [`Для закріпленого рецепта «${(EQUIP[r.id] || ITEMS[r.id]).n}»: маєш ${stock(k)}, треба ${c}`, true]; }
    if (/^tr\d$/.test(k)) return [ITEM_INFO[k][1], true];
    if (gearOf(k) && !ITEMS[k]) return [`Уже загартована. Шкода ${strike(gearOf(k).id, gearOf(k).L).hit}, у руках зараз ${strike(st.equip.weapon || 'fists').hit}`, true];
    return [ITEM_INFO[k]?.[1] || '', false];
  }
  function bestFind(items) {
    const rank = k => gearOf(k) && !ITEMS[k] ? 9 : /^tr\d/.test(k) ? 8 : k.startsWith('rune_') ? 7 : useNow(k)[1] ? 6 : /^plan/.test(k) ? 5 : k === 'blueprint' ? 4 : k === 'treasure_map' ? 3.5 : k === 'coin' ? 0 : k === 'dust' ? 1 : 2;
    const k = Object.keys(items).filter(q => items[q] > 0).sort((a, b) => rank(b) - rank(a))[0]; return k && rank(k) >= 1 ? { k, r: rank(k), n: items[k], why: useNow(k)[0], fresh: !st.flags.seen?.[k] } : null;
  }
  // big: false / true in the barrows, 1-3 (quality) in the ruins
  function openWorldChest(id, tier, big, title, obj, place = 'grave') {
    if (id[0] === 'r') {
      const guards = enemies.filter(e => e.ruinGuard && e.hp > 0 && (e.ruinId === id || (e.remote && obj && Math.hypot(e.g.position.x - obj.parent.position.x, e.g.position.z - obj.parent.position.z) < 10)));
      if (guards.length) { UI.toast(`Перемож охорону скарбу: ще ${guards.length}`, 'gold'); return; }
      st.flags.ruinGuards ||= {}; st.flags.ruinGuards[id] = true;
    }
    if (!st.chests[id] && (id[0] === 'r' ? !st.flags.ruin || Math.random() < .5 : big)) addRumor(!st.flags.ruin);
    const first = !st.chests[id]; if (first) { const h = [...id].reduce((a, ch) => Math.imul(a ^ ch.charCodeAt(0), 16777619), slot.seed | 0); st.chests[id] = placeLoot(tier, mulberry(h), big, id[0] === 'r' ? sites.find(s => s.id === id)?.place : place); const lk = amu('luck'); if (lk) for (const k in st.chests[id]) if (st.chests[id][k] > 1) st.chests[id][k] = Math.round(st.chests[id][k] * (1 + lk)); if (NW.role) { NW.send({ t: 'wch', id, items: st.chests[id] }); chestSh[id] = { ...st.chests[id] }; } }
    openChestUI(title, st.chests[id], obj, () => {
      if (id[0] === 'r') { st.flags.ruin = true; if (!Object.keys(st.chests[id]).length && !st.cleared.has(id)) { st.cleared.add(id); UI.toast('✔ Руїни зачищено', 'gold'); } }
      else if (id[0] === 'd') st.flags.dchest = true;
    }, null, first);
  }
  // ---------- smelter ----------
  // Its load lives in p.items (ore, wood, ready bars) and travels between friends like a chest; p.crop.at is the moment the current bar was started.
  // Only the owner of the world melts, from the world clock, so it goes on while everybody is away or asleep.
  const smeltOre = it => Object.keys(SMELT).find(k => it[k] > 0), smeltReady = it => Object.values(SMELT).reduce((a, k) => a + (it[k] || 0), 0);
  const smeltDrop = (it, k, n) => { if ((it[k] -= n) <= 0) delete it[k]; };
  function smeltTick() {
    for (const p of piecesOf('smelter')) {
      const it = p.items ||= {};
      if (NW.role !== 'guest') {
        const was = !!p.crop, n0 = smeltReady(it);
        for (let guard = 0; guard < 200; guard++) {
          const o = smeltOre(it); if (!o || (it.wood || 0) < SMELT_FUEL) { p.crop = null; break; }
          if (!Number.isFinite(p.crop?.at) || p.crop.at > absT()) p.crop = { type: 'smelt', at: absT() };
          if (absT() - p.crop.at < SMELT_T) break;
          smeltDrop(it, o, 1); smeltDrop(it, 'wood', SMELT_FUEL); it[SMELT[o]] = (it[SMELT[o]] || 0) + 1; p.crop = { type: 'smelt', at: p.crop.at + SMELT_T };
        }
        if (n0 !== smeltReady(it)) UI.chestChanged(it); if (was !== !!p.crop) { if (!p.crop) snd('clink', p, { pitch: .8, vol: .6 }); updateLights(); }
      }
      for (const f of p.g.userData.flames || []) f.visible = !!p.crop; UI.chestStatus(it, smeltStatus(p));
    }
  }
  const smeltText = p => { const it = p.items || {}, n = smeltReady(it); return p.crop ? `🔥 працює${n ? ` · готово ${n}` : ''}` : n ? `✔ готово злитків: ${n}` : smeltOre(it) ? '— бракує дров 🪵' : '— поклади руду й дрова'; };
  function smeltStatus(p) {
    const it = p.items || {}, o = smeltOre(it), left = Object.keys(SMELT).reduce((a, k) => a + (it[k] || 0), 0), can = Math.min(left, Math.floor((it.wood || 0) / SMELT_FUEL));
    const k = p.crop ? clamp((absT() - p.crop.at) / SMELT_T, 0, 1) : 0, min = Math.ceil((can - k) * SMELT_T / timeRate() / 60);
    return [k, p.crop && o ? `🔥 Топиться: ${ITEMS[o].n}. Вистачить на ${can}, ще ≈${min} хв` : o ? `Поклади дрова: ${SMELT_FUEL} 🪵 на кожен злиток` : 'Поклади руду й дрова. Плавильня працює й без вас'];
  }
  function openSmelter(p) {
    const items = p.items ||= {}, bars = new Set(Object.values(SMELT)), oreN = () => Object.keys(SMELT).reduce((a, k) => a + (items[k] || 0), 0);
    AU.sfx('fireup', { vol: .5 });
    UI.chest({
      title: 'Плавильня', icon: '🔥', items, inv: st.inv, status: () => smeltStatus(p), accept: k => !!SMELT[k] || k === 'wood', bar: k => bars.has(k),
      take: k => { const n = items[k]; if (!n || !builder.pieces.includes(p)) return; give(k, n, true); delete items[k]; pieceT = 0; AU.sfx('pickup'); },
      put: k => {
        if (!SMELT[k] && k !== 'wood' || !builder.pieces.includes(p)) return;
        const room = SMELT[k] ? SMELT_CAP.ore - oreN() : SMELT_CAP.wood - (items.wood || 0), n = Math.min(st.inv[k] || 0, room); if (n <= 0) return UI.toast(SMELT[k] ? `Більше руди не влізе: до ${SMELT_CAP.ore}` : `Більше дров не влізе: до ${SMELT_CAP.wood}`);
        items[k] = (items[k] || 0) + n; st.inv[k] -= n; pieceT = 0; AU.sfx('place', { vol: .5, pitch: 1.1 }); smeltTick(); UI.markDirty();
      },
    });
    game.openPanel?.('chest'); game.closeChest = null;
  }
  const partOf = (n, part) => part === 'half' ? Math.ceil(n / 2) : part === 'one' ? Math.min(1, n) : n;
  function openChestUI(title, items, obj, onLoot, piece, first) { // first: nobody has looked inside yet, the find is shown solemnly
    if (obj && !obj.userData.xp) { obj.userData.xp = true; heroXp(8); dailyEvent('chest', 'chest', 1); }
    openChestAnim(obj); AU.sfx('door', { pitch: .8 }); const find = !piece && bestFind(items);
    if (first && find) { if (obj) { const w = obj.getWorldPosition(new V3()); burst(w.add(new V3(0, .9, 0)), find.r >= 5 ? 0xffc35a : 0xe8dcc0, find.r >= 5 ? 26 : 12, 3.4, 1, true); } if (find.r >= 5) setTimeout(() => AU.sfx(find.r >= 7 ? 'victory' : 'power', { vol: .6 }), 260); }
    UI.chest({
      title, items, inv: st.inv, first: !!first, best: piece ? null : () => bestFind(items),
      take: (k, part) => {
        const n = items[k]; if (!n) return;
        if (gearOf(k)) {
          const no = gearBlock(k);
          if (no && piece) return UI.toast(no + (scrapNo(gearOf(k).id, true) ? '' : '. Зайве можна розібрати: ♻️')); // somebody's gear stays in our own chest; found loot improves ours or is taken apart
          if (!piece) { if (takeFound(k)) { gotGear.add(k); setTimeout(() => gotGear.delete(k), 4000); } } else { gainGear(k); gotGear.add(k); setTimeout(() => gotGear.delete(k), 4000); }
          if (n > 1) items[k] = n - 1; else delete items[k];
        } else { const q = partOf(n, part); (st.flags.seen ||= {})[k] = 1; st.inv[k] = (st.inv[k] || 0) + q; if (n > q) items[k] = n - q; else delete items[k]; }
         pieceT = 0; AU.sfx('pickup'); onLoot?.(); UI.markDirty(); dressPlayer(P.obj, st.equip, EQUIP);
      },
      capacity: { slots: CHEST_SLOTS },
      gear: piece ? () => [...st.owned].filter(id => id !== 'fists' && gearOf(id)).map(id => ({ id, L: lvlOf(id), fx: runeOf(id), on: st.equip[EQUIP[id].slot] === id || st.equip.back === id || st.equip.amulet2 === id })) : null,
      putGear: id => {
        if (!st.owned.has(id) || id === 'fists') return;
        const L = lvlOf(id), key = gearKey(id, L, runeOf(id));
        if (!chestRoom(items, key)) return UI.toast('Скриня заповнена: забери предмети або звільни комірку');
        items[key] = (items[key] || 0) + 1; loseGear(id); pieceT = 0; AU.sfx('place', { vol: .5, pitch: 1.3 });
        UI.toast(`У скрині: ${EQUIP[id].i} ${EQUIP[id].n}${L ? ' +' + L : ''}`);
      },
      canScrap: piece ? k => !!gearOf(k) && !scrapNo(gearOf(k).id, true) : null,
      scrap: k => { // a spare piece from our own chest
        const g = gearOf(k), n = items[k]; if (!piece || !n || !g || scrapNo(g.id, true)) return;
        if (n > 1) items[k] = n - 1; else delete items[k];
        gotScrap.set(k, scrapGain(g.id, g.L, g.fx)); setTimeout(() => gotScrap.delete(k), 4000); pieceT = 0; AU.sfx('mine', { pitch: 1.3 }); UI.markDirty();
      },
      piece, sort: () => { const o = Object.fromEntries(Object.entries(items).sort((a, b) => (ITEMS[a[0]]?.n || a[0]).localeCompare(ITEMS[b[0]]?.n || b[0]))); for (const k in items) delete items[k]; Object.assign(items, o); pieceT = 0; },
      stack: () => { for (const k of Object.keys(st.inv)) if ((st.inv[k] || 0) > 0 && items[k] > 0) { items[k] += st.inv[k]; st.inv[k] = 0; } pieceT = 0; AU.sfx('place', { vol: .5, pitch: 1.3 }); UI.markDirty(); },
      put: (k, part) => { const n = Math.min(partOf(st.inv[k] || 0, part), chestRoom(items, k)); if (!n) { if (st.inv[k] > 0) UI.toast('Скриня заповнена: забери предмети або звільни комірку'); return; } items[k] = (items[k] || 0) + n; st.inv[k] -= n; pieceT = 0; AU.sfx('place', { vol: .5, pitch: 1.3 }); UI.markDirty(); },
    });
    game.openPanel?.('chest');
    game.closeChest = () => { if (obj?.userData.lid) obj.userData.lid.rotation.x = 0; };
  }

  // ---------- dungeons ----------
  const DUNGEON_FOES = { 1: ['skeleton'], 2: ['skeleton', 'spider'], 3: ['drowned', 'skeleton', 'slime'], 4: ['icewolf', 'skeleton'], 5: ['savage', 'beetle', 'shaman'] };
  const dHeat = id => (st.flags.dheat || {})[id] || 0;
  function enterDungeon(sv, heat = 0) {
    if (boss) return UI.toast('Спершу розберись із босом!');
    if (st.buildMode) { st.buildMode = false; builder.setIntegrityView(false); UI.buildbar(null); builder.showGhost(null); }
    const ret = P.pos.clone(); ret.z += 6; ret.y = world.groundY(ret.x, ret.z) + .1;
    loadFloor(sv, 0, heat, ret);
  }
  // build one floor of a barrow; ret = where to put the player when they come back up
  function loadFloor(sv, floor, heat, ret) {
    UI.fade(true); AU.sfx('door', { pitch: .6 - floor * .08 });
    setTimeout(() => {
      if (D) { drop(D.group); for (const e of enemies.slice()) if (e.dungeon) { drop(e.g); enemies.splice(enemies.indexOf(e), 1); } }
      D = buildDungeon(sv, slot.seed, floor, heat); D.ret = ret; D.bake(); D.changed = () => flow.clear(); D.leave = () => leaveDungeon(); scene.add(D.group);
      for (const e of enemies.slice()) { if (e.tame || e.dungeon) continue; drop(e.g); enemies.splice(enemies.indexOf(e), 1); }
      P.pos.set(D.start.x, 0, D.start.z); P.vel.set(0, 0, 0); cam.yaw = 0; cam.pitch = .25;
      for (const e of enemies) if (e.tame && e.order !== 'home' && e.order !== 'wait') e.g.position.set(D.start.x + 1, 0, D.start.z + 1);
      D.t0 = performance.now(); D.own = !NW.remoteMode(); if (D.own) for (const sp of D.spawns) spawnDungeonFoe(sp);
      for (const c of D.chests) { const o = makeChest(c.big); o.position.set(c.x, 0, c.z); o.rotation.y = Math.PI; o.visible = !c.hidden; D.group.add(o); c.obj = o; if (st.chests[c.id] && !Object.keys(st.chests[c.id]).length) openChestAnim(o); }
      restoreRooms(); flow.clear(); if (!D.own) NW.host({ t: 'dask', sp: mySpace() });
      world.updateChunks(P.pos.x, P.pos.z, settings.view);
      UI.fade(false);
      const tw = TWISTS[D.twist]; // the rooms are for the player to discover
      if (D.kind) UI.banner(`⛬ ${kindOf(sv).n}${heat ? ' ' + '★'.repeat(heat) : ''}`, `${D.theme.n} · ${kindOf(sv).d}`, kindOf(sv).c);
      else UI.banner(`⛬ ${tw ? tw.n : D.theme.n}${heat ? ' ' + '★'.repeat(heat) : ''}`, `Поверх ${floor + 1}/${D.floors} · ${STYLE_NAMES[D.style]}${tw && floor === 0 ? ' · ' + tw.d : ''}`, '#c9a4ff');
      if (!st.tips.has('dungeon')) { st.tips.add('dungeon');  }
      updateLights();
    }, 450);
  }
  function spawnDungeonFoe(sp, aggro = false) {
    const sv = D.site, tierK = (D.twist === 'restless' && !sp.elite ? .7 : 1) * (sv.tier === 1 ? .45 : 1) * (1 + (D.kind && sv.tier > 1 ? 1 : D.floor) * .25) * (1 + D.heat * .4); // a barrow of one floor is as hard as the second floor of the others
    const type = sp.type || pick(DUNGEON_FOES[sv.tier]);
    const stars = Math.min(2, D.heat + (D.floor >= 2 && Math.random() < .3 ? 1 : 0));
    const e = spawnEnemy(type, sp.x, sp.z, sp.elite ? { stars: 2, hpK: tierK * (sp.hpK || (sp.guardian ? 2.8 : 1.8)), dmgK: tierK * 1.15, dungeon: true, size: ENEMIES[type].size * (type === 'magma' ? 1.05 : sp.guardian ? 1.45 : 1.25) } : { stars, hpK: tierK, dmgK: tierK, dungeon: true });
    e.aggro = aggro; e.def = { ...e.def, beh: 'hostile' };
    if (D.kind) barrows.born(e, sp);
    if (sp.guardian) { e.mini = sv.tier; e.guardian = true; e.def.n = D.heat ? `${D.forge ? 'Страж кузні' : 'Страж кургану'} ${'★'.repeat(D.heat)}` : D.forge ? 'Страж кузні' : 'Страж кургану'; }
    else if (sp.mimic) { e.def.n = 'Скриня-мімік'; e.mimic = true; }
    else if (sp.jailer) { e.jailer = true; e.def.n = 'Тюремник'; }
    else if (sp.stairs) { e.stairsGuard = true; e.def.n = 'Сторож сходів'; }
    return e;
  }
  function leaveDungeon(silent) {
    if (!D) return;
    drop(D.group);
    for (const e of enemies.slice()) if (e.dungeon) { drop(e.g); enemies.splice(enemies.indexOf(e), 1); }
    const r = D.ret; D = null;
    if (!silent) { P.pos.copy(r); P.vel.set(0, 0, 0); for (const e of enemies) if (e.tame && e.order !== 'home') e.g.position.set(r.x + 1.5, gY(r.x + 1.5, r.z + 1), r.z + 1); UI.toast('☀️ Ти вийшов на поверхню'); }
    world.updateChunks(P.pos.x, P.pos.z, settings.view); updateLights();
  }
  function guardianDown(fromNet) {
    const id = fromNet ? fromNet.id : D.site.id, h = fromNet ? fromNet.h : D.heat, floors = fromNet ? fromNet.floors : D.floors, tier = fromNet ? fromNet.tier : D.site.tier;
    if (!fromNet && NW.role) NW.send({ t: 'dclear', id, h, floors, tier });
    dailyEvent('barrow', id, 1);
    if (!st.cleared.has(id)) { st.cleared.add(id); heroXp(25 + 15 * floors); const K = kindOf(sites.find(q => q.id === id)); UI.banner(K ? `✔ ${K.n}: Стража здолано` : '✔ Курган підкорено', `Страж повалений. Тепер тут відкрито Виклик ★ — ворожі зірки й кращий лут`, '#7fe08a'); UI.toast('⚔️ Вороги у світі стали трохи сильнішими'); }
    else if (h > dHeat(id)) { (st.flags.dheat ||= {})[id] = h; give('coin', 40 * h * tier); heroXp(60 * h); UI.banner(`🏆 Виклик ${'★'.repeat(h)} пройдено!`, h < 3 ? `Відкрито Виклик ${'★'.repeat(h + 1)}` : 'Курган скорено повністю', '#ffd27a'); }
  }
  function dungeonInteract(res) {
    const d = Math.hypot(D.exit.x - P.pos.x, D.exit.z - P.pos.z); if (d < 3) res.push({ d, text: 'піднятися на поверхню ☀️', act: () => leaveDungeon() });
    if (D.down) { const dd = Math.hypot(D.down.x - P.pos.x, D.down.z - P.pos.z); if (dd < 2.5) {
      const guards = enemies.filter(e => e.stairsGuard).length;
      res.push({ d: dd, text: guards ? `сходи вниз охороняє Сторож (${guards}) ⚔️` : `спуститися глибше: поверх ${D.floor + 2}/${D.floors} ⬇️`, act: () => { if (guards) return UI.toast('Спершу здолай Сторожа сходів'); loadFloor(D.site, D.floor + 1, D.heat, D.ret); } }); } }
    const dTier = c => Math.min(5, D.site.tier + (D.last && (D.kind ? c.prize : c.big) ? 1 : 0) + (D.heat >= 2 ? 1 : 0));
    for (const c of D.chests) { if (c.hidden) continue; const dc = Math.hypot(c.x - P.pos.x, c.z - P.pos.z); if (dc < 2.4) {
      if (c.guardian && enemies.some(e => e.guardian && e.hp > 0)) res.push({ d: dc, text: 'скарб охороняє Страж кургану 🔒', act: () => UI.toast('Спершу здолай Стража кургану') });
      else if (c.locked) res.push({ d: dc, text: `сховище замкнене руною: потягни важелі (${D.levers.filter(l => l.on).length}/${D.levers.length}) 🔒`, act: () => UI.toast('Важелі — у сусідніх кімнатах (світяться фіолетовим)') });
      else res.push({ d: dc, text: c.big ? 'відкрити велику скриню 👑' : 'відкрити скриню 📦', act: () => openWorldChest(c.id, dTier(c), c.big, c.prize ? kindOf(D.site).prize : c.big ? 'Скарб кургану' : 'Скриня в кургані', c.obj, c.prize || 'grave') }); } }
    if (D.kind) barrows.interact(res);
    D.levers.forEach((l, i) => { const dl = Math.hypot(l.x - P.pos.x, l.z - P.pos.z); if (dl < 2.2 && !l.on) res.push({ d: dl, text: 'потягнути важіль 🔩', act: () => pullLever(i) }); });
    D.braziers.forEach((b, i) => { const db = Math.hypot(b.x - P.pos.x, b.z - P.pos.z); if (db < 2 && b.lit <= 0) res.push({ d: db, text: 'запалити жаровню 🔥', act: () => lightBrazier(i) }); });
    D.veins.forEach((v, i) => { const dv = Math.hypot(v.x - P.pos.x, v.z - P.pos.z); if (dv < 2.4 && v.left > 0) res.push({ d: dv, text: `виламати руду (${v.left}) ⛏️`, act: () => mineVein(i) }); });
    D.pacts.forEach((p, i) => { const dp = Math.hypot(p.x - P.pos.x, p.z - P.pos.z); if (dp < 2.4 && !p.used) res.push({ d: dp, text: 'віддати третину здоров\'я за скарб 🩸', act: () => { if (P.hp < maxHp() * .4) return UI.toast('Замало сил для такої угоди'); P.hp -= maxHp() * .33; post.grade.uniforms.uHurt.value = .5; makePact(i); } }); });
    D.captives.forEach((c, i) => { const dc = Math.hypot(c.x - P.pos.x, c.z - P.pos.z); if (dc < 2.6 && !c.free) { const g = enemies.filter(e => (e.jailer || e.remote && !e.tame) && Math.hypot(e.g.position.x - c.x, e.g.position.z - c.z) < 16).length; res.push({ d: dc, text: g ? `клітку стережуть (${g}) ⚔️` : 'звільнити бранця 🗝️', act: () => { if (g) UI.toast('Спершу здолай тюремників'); else freeCaptive(i); } }); } });
    D.mimics.forEach((q, i) => { const dq = Math.hypot(q.x - P.pos.x, q.z - P.pos.z); if (dq < 2.4 && !q.done) res.push({ d: dq, text: 'відкрити велику скриню 👑', act: () => wakeMimic(i) }); });
    D.shrines.forEach((s, i) => { const ds = Math.hypot(s.x - P.pos.x, s.z - P.pos.z); if (ds < 2.4 && !s.used) res.push({ d: ds, text: 'помолитися біля святилища ✨', act: () => useShrine(i) }); });
  }
  // what a friend who comes down later has to know: levers, shrines and the fires of a forge
  const floorState = () => { const on = (l, k) => l.map((x, i) => x[k] ? i : -1).filter(i => i >= 0); return { lv: on(D.levers, 'on'), sh: on(D.shrines, 'used'), bl: D.forge ? D.braziers.map((b, i) => b.lit > 0 ? i : -1).filter(i => i >= 0) : [] }; };
  function takeFloor(m) {
    for (const i of m.lv || []) if (D.levers[i] && !D.levers[i].on) { D.levers[i].on = true; D.levers[i].handle.rotation.x = .6; } if (D.vault && D.levers.every(l => l.on) && D.vault.open == null) { D.vault.chest.locked = false; D.vault.open = 0; }
    for (const i of m.sh || []) { const s = D.shrines[i]; if (s && !s.used) { s.used = true; s.rune.material = s.rune.material.clone(); s.rune.material.color.setScalar(.3); } }
    if (D.forge) for (const i of m.bl || []) if (D.braziers[i] && !(D.braziers[i].lit > 0)) barrows.lit(i, true);
  }
  // puzzle actions: applied locally and sent to everyone on the same floor (fromNet = it came from a friend)
  const dop = (k, i) => { if (NW.role && !NW.applying) NW.send({ t: 'dop', sp: mySpace(), k, i }); };
  function pullLever(i, fromNet) {
    const l = D.levers[i]; if (!l || l.on) return; dop('lever', i);
    {
      l.on = true; l.handle.rotation.x = .6; AU.sfx('door', { pitch: 1.4 });
      const n = D.levers.filter(x => x.on).length;
      if (n === D.levers.length && D.vault) { D.vault.chest.locked = false; D.vault.open = 0; UI.banner('🔓 Рунний замок знято', 'Ґрати сховища опускаються', '#c9a4ff'); AU.sfx('victory', { vol: .5 }); }
      else UI.toast(`🔩 Важіль ${n}/${D.levers.length}${fromNet ? ' (потягнув друг)' : ''}: десь клацнув механізм`); } }
  function lightBrazier(i, fromNet) {
    const b = D.braziers[i]; if (!b || b.lit > 0) return; dop('brazier', i); if (D.forge) return barrows.lit(i, fromNet);
    {
      if (D.braziers.every(x => x.lit <= 0)) UI.toast(`🔥 Запали всі ${D.braziers.length} жаровні, поки перша не згасла!`, 'gold');
      b.lit = 14; b.flame.visible = true; AU.sfx('fireup');
      if (D.braziers.every(x => x.lit > 0)) { D.braziers.forEach(x => x.lit = 1e9); const ch = D.chests.find(c => c.hidden && c.pact == null); if (ch) { ch.hidden = false; ch.obj.visible = true; burst(new V3(ch.x, 1, ch.z), 0xffc060, 30, 5, 1, true); } UI.banner('🔥 Загадку розгадано', 'З-під плит піднялася скриня', '#ffd27a'); AU.sfx('victory', { vol: .5 }); }
    } }
  // Finds inside a barrow come back only after five days, so leaving and entering again is not a gold mine.
  const roomKey = (k, i) => `${D.site.id}:${D.floor}:${D.heat}:${k}${i}`;
  const roomDone = (k, i) => { (st.flags.rooms ||= {})[roomKey(k, i)] = st.day; };
  function restoreRooms() {
    const R = st.flags.rooms ||= {}; for (const k in R) if (st.day - R[k] >= 5) delete R[k];
    D.veins.forEach((v, i) => { if (R[roomKey('vein', i)]) { v.left = 0; v.g.visible = false; } });
    D.captives.forEach((c, i) => { if (R[roomKey('captive', i)]) { c.free = true; c.g.visible = false; } });
    D.mimics.forEach((q, i) => { if (R[roomKey('mimic', i)]) { q.done = true; q.g.visible = false; } });
    D.pacts.forEach((p, i) => { if (R[roomKey('pact', i)]) { p.used = true; p.rune.visible = false; const ch = D.chests.find(c => c.pact === i); if (ch) { ch.hidden = false; ch.obj.visible = true; } } });
  }
  const veinOre = () => [['copper_ore', 2], ['copper_ore', 3], ['iron_ore', 3], ['silver_ore', 2], ['obsidian', 2]][D.site.tier - 1];
  function mineVein(i, fromNet) {
    const v = D.veins[i]; if (!v || v.left <= 0) return; dop('vein', i); v.left--; AU.sfx('mine'); burst(new V3(v.x, .7, v.z), 0x8b8b86, 9, 4); v.g.scale.setScalar(.45 + .55 * v.left / 3); if (!v.left) { v.g.visible = false; roomDone('vein', i); }
    if (!fromNet) { const [k, n] = veinOre(); give(k, n); skillXp('mine', 2); }
  }
  function makePact(i, fromNet) {
    const p = D.pacts[i]; if (!p || p.used) return; dop('pact', i); p.used = true; roomDone('pact', i); p.rune.material = p.rune.material.clone(); p.rune.material.color.setScalar(.15);
    const ch = D.chests.find(c => c.pact === i); if (ch) { ch.hidden = false; ch.obj.visible = true; burst(new V3(ch.x, 1, ch.z), 0xff4a3a, 30, 5, 1, true); }
    if (!NW.remoteMode()) for (const q of p.pts) { spawnDungeonFoe(q, true); burst(new V3(q.x, .5, q.z), 0x8a1a1a, 14, 3, .7); }
    UI.banner('🩸 Угоду прийнято', 'Скарб твій, якщо встоїш', '#ff7a5e'); AU.sfx('howl', { vol: .5, pitch: .6 });
  }
  function freeCaptive(i, fromNet) {
    const c = D.captives[i]; if (!c || c.free) return; dop('captive', i); c.free = true; roomDone('captive', i); c.cage.visible = false; AU.sfx('door', { pitch: 1.4 }); burst(new V3(c.x, 1.2, c.z), 0xffd27a, 24, 4, 1, true);
    give('coin', 15 * D.site.tier, true); give('potion_heal', 2, true); heroXp(30 * D.site.tier); if (NW.role !== 'guest') addRumor(false);
    UI.banner('🗝️ Бранець вільний', `Він віддячив: ${20 * D.site.tier} 🪙 і 2 🧪`, '#7fe08a'); setTimeout(() => { c.g.visible = false; }, 6000);
  }
  function wakeMimic(i, fromNet) {
    const q = D.mimics[i]; if (!q || q.done) return; dop('mimic', i); q.done = true; roomDone('mimic', i); q.g.visible = false; burst(new V3(q.x, .8, q.z), 0x8a5a32, 24, 5, .8); AU.sfx('roar', { vol: .6, pitch: 1.4 });
    if (!NW.remoteMode()) { const e = spawnDungeonFoe({ x: q.x, z: q.z, elite: true, mimic: true }, true); e.goldK = 1; }
    UI.toast('Це не скриня!', 'gold'); P.shake = .4;
  }
  // the shrine blesses everyone on the floor
  function useShrine(i, fromNet) {
    const s = D.shrines[i]; if (!s || s.used) return; dop('shrine', i);
    s.used = true; s.rune.material = s.rune.material.clone(); s.rune.material.color.setScalar(.3); P.hp = maxHp(); P.st = maxSt();
    burst(new V3(P.pos.x, 1.2, P.pos.z), 0x7fe08a, 26, 4, 1, true); UI.banner('✨ Благословення предків', `Здоров'я та витривалість відновлено${NW.role ? ' всім на поверсі' : ''}`, '#7fe08a'); AU.sfx('victory', { vol: .4 });
  }
  const barrows = createBarrows({ P, D: () => D, enemies, NW, UI, AU, burst, snd, dop, targets, relight: () => { D.bake(); updateLights(); }, shake: k => { P.shake = Math.max(P.shake, k); } });
  function updateDungeon(dt) {
    if (!D) return;
    const now = performance.now() / 1000; if (D.kind) { barrows.update(dt, now); if (!D) return; }
    for (const t of D.traps) { // cycle: 2.2s idle, .8s warning, 1.2s active
      const ph = (now + t.ph) % 4.2, warn = ph > 2.2 && ph < 3, up = ph >= 3;
      t.warn.material.opacity = warn ? .25 + .25 * Math.sin(now * 30) : up ? .35 : 0;
      if (t.kind === 'fire') t.mesh.visible = up; else t.mesh.position.y = up ? 0 : warn ? -.55 : -.75;
      if (up && !t.fired && Math.abs(P.pos.x - t.x) < t.r * .7 && Math.abs(P.pos.z - t.z) < t.r * .7 && P.pos.y < 1) { t.fired = true; hurt((8 + D.site.tier * 6 + D.floor * 4) * (t.kind === 'fire' ? 1.3 : 1), null); }
      if (!up) t.fired = false;
    }
    let anyLit = false, anyOut = false;
    for (const b of D.braziers) { if (b.lit > 0 && b.lit < 1e8) { b.lit -= dt; if (b.lit <= 0) b.flame.visible = false; } if (b.lit > 0) anyLit = true; else anyOut = true; }
    if (D.braziers.length && !anyLit && D.braziers.some(b => b.wasLit)) UI.toast('Жаровні згасли — спробуй швидше');
    D.braziers.forEach(b => b.wasLit = b.lit > 0 && b.lit < 1e8);
    if (D.vault && D.vault.open != null && D.vault.open < 1) { D.vault.open = Math.min(1, D.vault.open + dt * .5); D.vault.cage.position.y = -2.2 * D.vault.open; }
    D.ambushes.forEach((a, i) => { if (!a.done && targets().some(T => T.pos.x > a.x0 + 1 && T.pos.x < a.x1 - 1 && T.pos.z > a.z0 + 1 && T.pos.z < a.z1 - 1)) triggerAmbush(i); });
  }
  function triggerAmbush(i, fromNet) {
    const a = D.ambushes[i]; if (!a || a.done) return; dop('ambush', i);
    {
      a.done = true; if (!NW.remoteMode()) for (let k = 0; k < a.n; k++) { const p = a.pts[k % a.pts.length]; const e = spawnDungeonFoe(p, true); burst(new V3(p.x, .5, p.z), 0x5a4a3a, 14, 3, .7); }
      UI.toast('⚠️ Засідка! Мертві повстають з-під плит', ''); AU.sfx('howl', { vol: .5, pitch: .6 });
    }
  }

  // ================= NEW FEATURES: bow, fishing, farming, taming, events, daily tasks, minibosses =================
  const absT = () => st.day + st.t;
  // ---- seasons: five days each, the same for everybody in this world ----
  const SEASONS = [['Літо', '🌻', 'Ягоди й врожай ростуть як слід'], ['Осінь', '🍂', 'Грибів удвічі більше. Час робити запаси на зиму'], ['Зима', '❄️', 'Ягоди не ростуть, грядки ледь живі, а вночі без плаща чи вогню холодно'], ['Весна', '🌱', 'Ягоди й грядки ростуть швидше']];
  const SEASON_LEN = 5; let seasonNow = -1, growT = 0;
  const yearPos = () => (game?.seasonAt ?? (absT() - 1) / SEASON_LEN) % 4, season = () => Math.floor(yearPos());
  function seasonTick(dt) {
    const y = yearPos(), i = Math.floor(y), k = clamp((y - i) * SEASON_LEN / .8, 0, 1), w = [0, 0, 0, 0]; w[i] = k; w[(i + 3) % 4] = 1 - k; // the change takes most of a day
    DET.uSeason.value.set(w[1], w[2], w[3]);
    if (slot.menu) return;
    if (st.flags.season !== i) { const first = st.flags.season == null; st.flags.season = i; if (!first || i) UI.banner(`${SEASONS[i][1]} ${SEASONS[i][0]}`, SEASONS[i][2], '#ffd27a'); }
    // gardens: cold slows them down, spring and a tame boar at home speed them up
    if (NW.role !== 'guest' && (growT += dt) >= 10) {
      const el = growT * timeRate(), rate = [1, 1, .4, 1.35][i]; growT = 0;
      for (const p of builder.pieces) if (p.id === 'garden' && p.crop && cropStage(p) < 2) { const boar = enemies.some(e => e.tame && e.order === 'home' && e.def.shape === 'boar' && Math.hypot(e.home.x - p.x, e.home.z - p.z) < 22); p.crop.at += el * (1 - rate - (boar ? .3 : 0)); }
    }
  }
  // ---- weapon effects ----
  function applyFx(e, w, dmg) {
    if (e.remote) { if (w.fx) NW.host({ t: 'fx', nid: e.nid, fx: w.fx, dmg }); return; }
    if (!w.fx || !enemies.includes(e)) return; const k = resOf(e, w.fx); if (!k) return; const wet = soaked(e); dmg *= k;
    if (w.fx === 'poison') e.dot = { dps: dmg * .14, t: 5, tick: 0, c: 0x7cff3a };
    if (w.fx === 'fire') e.dot = { dps: dmg * (wet ? .1 : .2), t: 4, tick: 0, c: 0xff6a1a };
    if (w.fx === 'bleed') e.dot = { dps: dmg * .1, t: 6, tick: 0, c: 0xc22a2a };
    if (w.fx === 'frost') { e.slowT = 3.5 * k * (wet ? 1.5 : 1); burst(e.g.position.clone().add(new V3(0, e.size, 0)), 0xbfefff, 8, 3, .6, true); }
  }
  // ---- bow & arrows ----
  const arrows = [], arrowGeo = new THREE.CylinderGeometry(.02, .02, .8, 5).rotateX(Math.PI / 2), arrowMat = new THREE.MeshStandardMaterial({ color: 0x8a6a42 });
  // The bow draws by itself: a snap shot does under half of the damage and drops early, a full draw (DRAW seconds) does it all.
  const DRAW = .95, ARROWS = ['arrow', 'arrow_fire', 'arrow_poison', 'arrow_frost'], ARROW_FX = { arrow_fire: 'fire', arrow_poison: 'poison', arrow_frost: 'frost' };
  const arrowMats = { fire: 0xff7a1a, poison: 0x8cff3a, frost: 0x9fe8ff }, arrowMatOf = fx => fx ? arrowMats[fx].isMaterial ? arrowMats[fx] : (arrowMats[fx] = new THREE.MeshBasicMaterial({ color: new THREE.Color(arrowMats[fx]).multiplyScalar(2.2) })) : arrowMat;
  const arrowKind = () => has(st.flags.arrowT) && ARROWS.includes(st.flags.arrowT) ? st.flags.arrowT : ARROWS.find(k => has(k)) || 'arrow';
  function nextArrow() { const l = ARROWS.filter(k => has(k)); if (l.length < 2) return UI.toast('Інших стріл у сумці немає'); const k = st.flags.arrowT = l[(l.indexOf(arrowKind()) + 1) % l.length]; UI.toast(`🏹 ${ITEMS[k].n}: ${st.inv[k]}`); }
  function pickArrow(k) { // from the bag: these arrows, and the bow into the hands
    if (!ARROWS.includes(k) || !has(k)) return; st.flags.arrowT = k; const bow = hotbar().find(w => EQUIP[w]?.ranged); if (!bow) return UI.toast('Стріли вибрано, але ще потрібен лук');
    if (!weapon().ranged) { P.draw = 0; P.work = null; st.equip.weapon = bow; dressPlayer(P.obj, st.equip, EQUIP); } UI.toast(`🏹 ${ITEMS[k].n}: ${st.inv[k]}`); AU.sfx('clink', { vol: .5 }); UI.markDirty();
  }
  function launch(m, speed, up) {
    const dir = new V3(); camera.getWorldDirection(dir);
    const from = P.pos.clone().add(new V3(0, 1.25, 0)).addScaledVector(new V3(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw)), .3);
    const v = camera.position.clone().addScaledVector(dir, 70).sub(from).normalize().multiplyScalar(speed); v.y += up;
    const eye = P.pos.clone().add(new V3(0, 1.25, 0)); m.position.copy(wallHit(eye, from) ? eye : from); m.castShadow = true; scene.add(m); P.facing = cam.yaw + Math.PI; return v;
  }
  function shootArrow(pull = 0) {
    if (st.dead || P.swingT > 0 || P.rollT > 0) return;
    const kind = arrowKind(); if (!has(kind)) return UI.toast('Немає стріл — зроби на верстаку (Tab): 3 🪵 + 1 🪨 = 10 стріл');
    const k = clamp(pull / DRAW, 0, 1), cost = (4 + 4 * k) * stFactor(); if (P.st < cost) return UI.toast('Бракує витривалості');
    st.inv[kind]--; P.st -= cost; P.stDelay = .8; P.swingDur = .4; P.swingT = P.swingDur; P.combo++;
    P.draw = 0; const m = new THREE.Mesh(arrowGeo, arrowMatOf(k > .6 && ARROW_FX[kind])), v = launch(m, 26 + 30 * k, 1.2);
    arrows.push({ m, v, life: 4, stuck: false, grit: gritOf(EQUIP[held()], lvlOf(held())), fx: k > .6 ? ARROW_FX[kind] || weapon().fx : null, fx2: k > .6 && ARROW_FX[kind] && weapon().fx !== ARROW_FX[kind] ? weapon().fx : null, dmg: weapon().dmg * (.4 + .85 * k * k) * dmgMul() * (powerOn('p5') ? 1.5 : 1) });
    AU.sfx('shoot', { pitch: 1.6 - .4 * k }); UI.markDirty();
    if (k < .5 && !st.tips.has('draw')) { st.tips.add('draw');  }
  }
  const bombGeo = new THREE.SphereGeometry(.16, 10, 8), bombMat = new THREE.MeshStandardMaterial({ color: 0x6a9a2a, emissive: 0x1a3a08 }); let bombCd = 0;
  function throwBomb() {
    if (!has('bomb') || P.swingT > 0 || performance.now() < bombCd) return; bombCd = performance.now() + 900;
    st.inv.bomb--; P.swingDur = .4; P.swingT = .4; const m = new THREE.Mesh(bombGeo, bombMat), v = launch(m, 17, 4);
    arrows.push({ m, v, life: 4, bomb: true, dmg: bombDmg() }); AU.sfx('swing', { pitch: .7 }); UI.markDirty();
  }
  // a bomb costs something, so it always beats the heavy blow of the best weapon you own; a boss shrugs a part of it off
  const bombDmg = () => Math.max(55 * dmgMul(), ...[...st.owned].filter(id => EQUIP[id]?.slot === 'weapon' && EQUIP[id].dmg && !EQUIP[id].ranged && !EQUIP[id].fishing).map(id => (strike(id).heavy || 0) * 1.15));
  function explode(a) {
    const at = a.m.position; a.life = 0; burst(at.clone(), 0x9cff3a, 30, 8, .8, true); snd('boom', at, { vol: .8, range: 70 }); P.shake = Math.max(P.shake, .2);
    for (const e of enemies.slice()) if (!e.tame && !e.trader && e.g.position.distanceTo(at) < 4 + e.size * .5) damageEnemy(e, a.dmg * (e.bossDef ? .6 : 1), at.clone(), { mine: true, ty: 'blast', big: true });
  }
  // ---- potions ----
  function usePotion(id) {
    if (st.dead || !has(id)) return; const S = st.status;
    if (id === 'potion_heal') {
      if (S.healCd > 0) return UI.toast(`🧪 Ще ${Math.ceil(S.healCd)} с`); if (P.hp >= maxHp() - 1) return UI.toast('Здоров\'я повне');
      P.hp = Math.min(maxHp(), P.hp + 45); S.healCd = 45;
    } else if (/^plan\d$/.test(id)) return void readPlan(id);
    else if (id === 'blueprint') readBlueprint();
    else if (id.startsWith('rune_')) {
      const fx = id.slice(5), w = st.equip.weapon; if (!runeable(w)) return UI.toast('Візьми в руки меч, спис, булаву, сокиру або лук без власного ефекту'); if (runeOf(w) === fx) return UI.toast('Ця руна вже на зброї'); putRune(w, fx); UI.toast(`${EQUIP[w].i} ${EQUIP[w].n}: ${RUNES[fx].d}`, 'gold');
    } else if (id === 'potion_anti') { S.poison = 0; S.anti = 240; } else if (id === 'potion_warm') S.warm = 360;
    st.inv[id]--; AU.sfx('eat'); UI.toast(`${ITEMS[id].i} ${ITEMS[id].n}`); burst(P.pos.clone().add(new V3(0, 1.2, 0)), id === 'potion_warm' ? 0xffa040 : 0x7fe08a, 14, 3, .7, true); UI.markDirty();
  }
  function updateArrows(dt) {
    for (let i = arrows.length - 1; i >= 0; i--) {
      const a = arrows[i]; a.life -= dt;
      if (!a.stuck) {
        const was = a.m.position.clone(); a.v.y -= 9.8 * dt; a.m.position.addScaledVector(a.v, dt); const wall = wallHit(was, a.m.position); if (wall) a.m.position.copy(wall); a.m.lookAt(a.m.position.clone().add(a.v));
        for (const e of enemies) {
          if (e.tame || e.trader) continue;
          const c = e.g.position.clone(); c.y += e.size * .9;
          if (passes(was, a.m.position, c) < .45 + e.size * .55 && !wallHit(a.m.position, c)) { if (a.bomb) { explode(a); break; } const hold = holds(e, a.grit); if (a.fx2) applyFx(e, { fx: a.fx2 }, a.dmg * hold); if (a.fx) applyFx(e, a, a.dmg * hold); damageEnemy(e, a.dmg * hold * (.9 + Math.random() * .2), a.m.position.clone().addScaledVector(a.v, -.05), { mine: true, ty: 'pierce', fx: a.fx, hold }); skillXp('combat', 1); a.life = 0; break; }
        }
        if (a.life > 0 && (wall || a.m.position.y < gY(a.m.position.x, a.m.position.z))) { if (a.bomb) explode(a); else a.stuck = true; a.life = Math.min(a.life, 6); }
      }
      if (a.life <= 0) { scene.remove(a.m); arrows.splice(i, 1); }
    }
  }
  // ---- fishing ----
  let fishing = null; const bobber = new THREE.Mesh(new THREE.SphereGeometry(.12, 10, 8), new THREE.MeshStandardMaterial({ color: 0xe84a3a })); bobber.visible = false; scene.add(bobber);
  function castSpot() { // where on the water the eye rests
    const dir = new V3(); camera.getWorldDirection(dir);
    for (let t = 2; t < 30; t += .5) { const q = camera.position.clone().addScaledVector(dir, t); if (q.y <= WATER + .1) return world.groundY(q.x, q.z) < -.5 && Math.hypot(q.x - P.pos.x, q.z - P.pos.z) <= 18 ? q : null; if (q.y < world.groundY(q.x, q.z)) return null; }
    return null;
  }
  function fishAction() {
    if (fishing) {
      if (fishing.bite) {
        const roll = Math.random();
        if (roll < .04) give('treasure_map', 1); else if (roll < .14) give('coin', Math.ceil(rand(4, 12))); else give('fish', Math.random() < .25 ? 2 : 1);
        AU.sfx('splash'); heroXp(3); UI.toast('🎣 Улов!', 'gold');
      } else UI.toast('Рано! Чекай, поки клюне ❗');
      fishing = null; bobber.visible = false; return;
    }
    const spot = castSpot();
    if (!spot || Math.hypot(spot.x - P.pos.x, spot.z - P.pos.z) > 18) return UI.toast('🎣 Наведи приціл на воду (до 18 м)');
    fishing = { x: spot.x, z: spot.z, t: rand(3, 8), bite: false, biteT: 0, ox: P.pos.x, oz: P.pos.z };
    bobber.position.set(spot.x, .05, spot.z); bobber.visible = true; AU.sfx('swing', { pitch: .7 }); P.swingT = .4; P.swingDur = .4;
    if (!st.tips.has('fish')) { st.tips.add('fish');  }
  }
  function updateFishing(dt) {
    if (!fishing) return;
    if (Math.hypot(P.pos.x - fishing.ox, P.pos.z - fishing.oz) > 4 || weapon().fishing !== true) { fishing = null; bobber.visible = false; return; }
    if (!fishing.bite) {
      fishing.t -= dt; bobber.position.y = .05 + Math.sin(clock * 3) * .03;
      if (fishing.t <= 0) { fishing.bite = true; fishing.biteT = 1.3; burst(bobber.position.clone(), 0xbfe8ff, 10, 3, .5); AU.sfx('splash'); UI.floatText(bobber.position.clone().add(new V3(0, 1, 0)), '❗', '#ffd27a'); UI.toast('🐟 Клює! Тисни ЛКМ!'); }
    } else {
      fishing.biteT -= dt; bobber.position.y = -.12 + Math.sin(clock * 20) * .05;
      if (fishing.biteT <= 0) { UI.toast('Риба зірвалась… закинь ще'); fishing.bite = false; fishing.t = rand(3, 7); }
    }
  }
  // ---- farming ----
  const BREW = .5; // days
  const CROPS = { carrot: { seed: 'carrot_seeds', grow: .55, yield: { carrot: 3, carrot_seeds: 1 }, col: 0xe8812a }, barley: { seed: 'barley_seeds', grow: .65, yield: { barley: 4, barley_seeds: 1 }, col: 0xe0c070 } };
  function cropStage(p) { if (!p.crop) return -1; const k = (absT() - p.crop.at) / CROPS[p.crop.type].grow; return k >= 1 ? 2 : k >= .4 ? 1 : 0; }
  function updateGardens() {
    for (const p of builder.pieces) {
      if (p.id === 'trough' && p.g.userData.hay) { const n = p.items?.hay || 0, m = p.g.userData.hay; m.visible = n > 0; m.scale.y = .25 + .5 * Math.min(1, n / 25); continue; }
      if (p.id !== 'garden') continue;
      const stg = cropStage(p); if (p._stg === stg) continue; p._stg = stg;
      const grp = p.g.userData.crops; while (grp.children.length) grp.remove(grp.children[0]);
      if (stg < 0) continue;
      const C = CROPS[p.crop.type], h = [.12, .35, .6][stg];
      for (let i = 0; i < 9; i++) {
        const m = new THREE.Mesh(new THREE.ConeGeometry(.06 + stg * .02, h, 5), new THREE.MeshStandardMaterial({ color: stg === 2 && p.crop.type === 'barley' ? 0xd8b860 : 0x4f9a2c }));
        m.position.set(((i % 3) - 1) * .55, .15 + h / 2, (Math.floor(i / 3) - 1) * .55); grp.add(m);
        if (stg === 2 && p.crop.type === 'carrot') { const c = new THREE.Mesh(new THREE.SphereGeometry(.07, 6, 5), new THREE.MeshStandardMaterial({ color: C.col })); c.position.set(m.position.x, .17, m.position.z); grp.add(c); }
      }
    }
  }
  // ---- taming ----
  const TAME = { boar: { food: ['berries', 'carrot', 'mushroom'], need: 3 }, shade: { food: ['meat', 'cooked', 'fish'], need: 2, needStun: true }, icewolf: { food: ['meat', 'cooked', 'fish'], need: 3, needStun: true } };
  const PET_NAMES = ['Бурко', 'Сірко', 'Хрюша', 'Вітер', 'Тінь', 'Клик', 'Мох', 'Іскра', 'Грім', 'Рудь', 'Пеньок', 'Жолудь', 'Бурчик', 'Каштан', 'Полин', 'Вуглик', 'Реп’ях', 'Буря', 'Щетинка', 'Горіх'];
  const herd = createHerd({ world, builder, enemies, RES, NW, snd: (...a) => snd(...a), heart: e => { if (e.g.position.distanceTo(P.pos) < 30) UI.floatText(e.g.position.clone().add(new V3(0, 1.8, 0)), '❤', '#ff9db0'); } });
  function tameIt(e, quiet, name, hx, hz) {
    e.tame = true; e.aggro = false; e.atk = null; e.stun = 0; e.returning = false;
    { const used = new Set(enemies.filter(o => o.tame).map(o => o.petName)), left = PET_NAMES.filter(n => !used.has(n)); e.petName = name || pick(left.length ? left : PET_NAMES); }
    e.def = { ...e.def, beh: 'pet', night: false, fearFire: false };
    const bench = piecesOf('bench')[0];
    { const own = !quiet && e.type === 'boar' && herd.homeFor(e.g.position); if (own) { hx = own.x; hz = own.z; } }
    e.home = new V3(hx ?? (e.type === 'boar' && bench ? bench.x + 4 : e.g.position.x), 0, hz ?? (e.type === 'boar' && bench ? bench.z + 4 : e.g.position.z));
    e.produceT = 240; e.cd = 0;
    e.maxHp = Math.max(e.maxHp, 60 + st.bosses.size * 25); e.hp = e.maxHp; e.order = e.type === 'boar' ? 'home' : 'follow';
    if (!quiet) { st.stats.pets++; UI.banner(`❤ Приручено: ${e.petName}`, e.type === 'boar' ? 'Кабан житиме біля бази й щодня даватиме м\'ясо та шкуру (E біля нього)' : 'Вовк ходитиме за тобою й битиметься поруч', '#ff9db0'); burst(e.g.position.clone().add(new V3(0, 1.5, 0)), 0xff7aa0, 20, 3, 1, true); heroXp(30); }
  }
  function petAI(e, dt, d, toP) {
    const p = e.g.position;
    if (e.trader) { e.leaveT -= dt; if (e.leaveT <= 0) { e.trader = false; e.hp = 0; UI.toast(e.wanderer ? '🧔 Мандрівник пішов далі' : '🧺 Торговець пішов далі'); drop(e.g); enemies.splice(enemies.indexOf(e), 1); } return { dir: null, sp: 0 }; }
    // all pets obey orders: home (boar only) / follow / fight / wait
    e.produceT -= dt * (e.def.shape === 'wolf' || e.fed > 0 ? 1 : .5); if (e.produceT <= 0 && !e.produceReady) e.produceReady = true;
    const ord = e.order || 'follow';
    let guard = null; // at home a wolf keeps watch over the base
    if (ord === 'home' && e.def.shape === 'wolf') { let bd = 26; for (const o of enemies) if (o !== e && !o.tame && !o.trader && (o.aggro || o.def.beh === 'hostile')) { const od = Math.hypot(o.g.position.x - e.home.x, o.g.position.z - e.home.z); if (od < bd) { bd = od; guard = o; } } }
    if (ord !== 'home') e.grazing = false;
    if (ord === 'home' && e.def.shape !== 'wolf' && !D) return herd.ai(e, dt);
    if (ord === 'home' && !guard) {
      const hx = e.home.x - p.x, hz = e.home.z - p.z, hd = Math.hypot(hx, hz);
      if (hd > 9) return { dir: new V3(hx / hd, 0, hz / hd), sp: e.def.speed * (hd > 40 ? 1 : .5) };
      e.wanderT = (e.wanderT || 0) - dt; if (e.wanderT <= 0) { e.wanderT = rand(3, 7); e.wander = Math.random() < .5 ? new V3(rand(-1, 1), 0, rand(-1, 1)).normalize() : null; }
      return { dir: e.wander, sp: e.wander ? e.def.speed * .25 : 0 };
    }
    if (ord === 'wait') e.waitAt ||= p.clone(); else e.waitAt = null;
    if (!guard && ord !== 'wait' && d > 60) { p.set(P.pos.x - 2, gY(P.pos.x - 2, P.pos.z - 2), P.pos.z - 2); return { dir: null, sp: 0 }; }
    const anchor = ord === 'wait' ? e.waitAt : P.pos, range = ord === 'fight' ? 24 : ord === 'wait' ? 9 : 18;
    let tgt = guard, best = guard ? 0 : range;
    if (!guard) for (const o of enemies) {
      if (o === e || o.tame || o.trader || o.def.beh === 'passive') continue;
      if (!(o.aggro || o.bossDef || (ord === 'fight' && o.def.beh === 'hostile'))) continue;
      const od = o.g.position.distanceTo(anchor); if (od < best) { best = od; tgt = o; }
    }
    if (tgt) {
      const v = new V3(tgt.g.position.x - p.x, 0, tgt.g.position.z - p.z), dd = v.length(); v.divideScalar(dd || 1);
      e.cd -= dt;
      if (dd < 1.6 + tgt.size * .6) { if (e.cd <= 0) { e.cd = 1.1; damageEnemy(tgt, e.dmg * 1.3 + 5, p); snd('growl', p, { pitch: e.def.shape === 'boar' ? .8 : 1.4, vol: .5 }); } return { dir: v, sp: 0, atkK: e.cd > .5 ? .85 + (1.1 - e.cd) * 1.9 : 0 }; }
      return D ? { dir: v, sp: e.def.speed * 1.2 } : herd.reach(e, tgt.g.position.x, tgt.g.position.z, e.def.speed * 1.2, dt);
    }
    if (ord === 'wait') {
      const wx = e.waitAt.x - p.x, wz = e.waitAt.z - p.z, wd = Math.hypot(wx, wz);
      return wd > 1.5 ? D ? { dir: new V3(wx / wd, 0, wz / wd), sp: e.def.speed * .6 } : herd.reach(e, e.waitAt.x, e.waitAt.z, e.def.speed * .6, dt) : { dir: null, sp: 0 };
    }
    if (d > 4.5 || e.leapT > 0) return D ? { dir: toP, sp: e.def.speed * (d > 14 ? 1.5 : 1) } : herd.reach(e, P.pos.x, P.pos.z, e.def.speed * (d > 14 ? 1.5 : 1), dt, 3.5);
    return { dir: null, sp: 0 };
  }
  // ---- traders, enemy camps, meteors, blood moon ----
  const events = []; let tEvent = 150;
  const remoteEvents = new Map();
  function makeCampVisual(x, z) {
    const g = new THREE.Group(); g.position.set(x, world.groundY(x, z), z); scene.add(g);
    const tentM = new THREE.MeshStandardMaterial({ color: 0x7a5a3a, roughness: 1, flatShading: true });
    for (const [dx, dz] of [[-3, 0], [3, 1], [-5, 5.5], [5.5, 6]]) { const t = new THREE.Mesh(new THREE.ConeGeometry(1.8, 2.6, 4), tentM); t.position.set(dx, world.groundY(x + dx, z + dz) - g.position.y + 1.2, dz); t.castShadow = true; g.add(t); }
    for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; if (Math.abs(a - 1.57) < .35) continue; const px = Math.cos(a) * 9, pz = Math.sin(a) * 9, s = new THREE.Mesh(new THREE.ConeGeometry(.16, 1.9, 5), tentM); s.position.set(px, world.groundY(x + px, z + pz) - g.position.y + .75, pz); s.castShadow = true; g.add(s); } // a ring of stakes with a way in
    const chest = makeChest(true); chest.position.set(0, 0, -2.5); g.add(chest);
    const fireM = new THREE.Mesh(new THREE.ConeGeometry(.3, .8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff7a2a).multiplyScalar(5) })); fireM.position.set(0, .4, 1); g.add(fireM);
    builder.addStatics(g, { owner: g, extra: [[-3, 0], [3, 1], [-5, 5.5], [5.5, 6]].map(([dx, dz]) => { const y = world.groundY(x + dx, z + dz) - g.position.y; return [dx, dz, Math.PI / 4, .95, .95, y, y + 2]; }).concat([[0, -2.5, 0, .58, .38, 0, .95]]) });
    return { g, chest };
  }
  function applyCoopWorld(m) {
    if (NW.role !== 'guest') return;
    if (m.day != null) {
      if (m.day > st.day) UI.toast(`☀️ День ${m.day}`);
      if (m.day !== st.day || Math.abs(m.tm - st.t) > .002) { st.day = m.day; st.t = m.tm; }
      if (m.blood && !st.blood) UI.banner('🩸 Кривавий місяць', 'Вороги сильніші й частіші, але здобич подвоєна', '#ff5a4a');
      st.blood = !!m.blood;
    }
    if (m.wx) { if (st.wx && st.wx.type !== m.wx.type && WEATHER[m.wx.type]) UI.toast(`${WEATHER[m.wx.type].i} ${WEATHER[m.wx.type].n}`, 'dim'); st.wx = m.wx; }
    const wanted = new Set();
    for (const s of m.events || []) {
      wanted.add(s.id); let ev = remoteEvents.get(s.id);
      if (!ev && s.kind === 'camp') {
        const o = makeCampVisual(s.x, s.z);
        ev = { ...s, ...o, _remote: true, items: null }; remoteEvents.set(s.id, ev); events.push(ev);
      } else if (!ev && s.kind === 'meteor') {
        ev = { ...s, _remote: true, fall: new THREE.Mesh(new THREE.SphereGeometry(.8, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff8a3a).multiplyScalar(6) })) };
        scene.add(ev.fall); remoteEvents.set(s.id, ev); events.push(ev);
      }
      if (!ev) continue;
      Object.assign(ev, { x: s.x, z: s.z, tier: s.tier, done: !!s.done, landed: !!s.landed, t: s.t || 0 });
      if (ev.kind === 'camp' && ev.done) openChestAnim(ev.chest);
      if (ev.kind === 'meteor') {
        if (s.landed) {
          ev.fall.visible = false;
          if (!ev.rock) { ev.rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1, 0), new THREE.MeshStandardMaterial({ color: 0x3a2a30, emissive: new THREE.Color(0xff5a1a), emissiveIntensity: .9, flatShading: true })); scene.add(ev.rock); }
          ev.rock.position.set(s.x, world.groundY(s.x, s.z) + .4, s.z);
        } else ev.fall.visible = true;
      }
    }
    for (const [id, ev] of remoteEvents) if (!wanted.has(id)) { scene.remove(ev.g); scene.remove(ev.fall); scene.remove(ev.rock); events.splice(events.indexOf(ev), 1); remoteEvents.delete(id); }
  }
  let worldSyncT = 0;
  function sendCoopWorld() {
    const wireEvents = events.filter(e => e.kind === 'camp' || e.kind === 'meteor').map(e => e.kind === 'camp'
      ? { id: e.id, kind: e.kind, x: e.x, z: e.z, tier: e.tier, done: e.done }
      : { id: e.id, kind: e.kind, x: e.x, z: e.z, tier: e.tier, landed: e.landed, t: e.t });
    NW.guests({ t: 'coopworld', day: st.day, tm: st.t, blood: st.blood, wx: st.wx, events: wireEvents });
  }
  const ruinGuardSpawned = new Set();
  function updateRuinGuards() {
    if (NW.remoteMode() || D) return;
    st.flags.ruinGuards ||= {};
    // left alone they wander off (see updateEnemies) and are back at the next visit. Only once everybody is far away:
    // a hero who falls next to a ruin and wakes up near it must not meet a new guard at once.
    for (const id of ruinGuardSpawned) { const sv = sites.find(s => s.id === id); if (!enemies.some(e => e.ruinGuard && e.ruinId === id) && !targets().some(T => Math.hypot(sv.x - T.pos.x, sv.z - T.pos.z) < 90)) ruinGuardSpawned.delete(id); }
    for (const sv of sites) {
      if (sv.kind !== 'ruin' || st.flags.ruinGuards[sv.id] || st.chests[sv.id] && !Object.keys(st.chests[sv.id]).length || ruinGuardSpawned.has(sv.id)) continue;
      if (!targets().some(T => Math.hypot(sv.x - T.pos.x, sv.z - T.pos.z) < 48)) continue;
      ruinGuardSpawned.add(sv.id);
      const foes = (SPAWNS[sv.biome] || []).filter(([t]) => ENEMIES[t]?.beh === 'hostile').map(([t]) => t);
      if (!foes.length) foes.push('boar');
      const count = sv.id === 'r0' ? 2 : 3 + (sv.tier >= 3 ? 1 : 0); // r0 is the first ruin a new player meets
      for (let k = 0; k < count; k++) {
        const a = k / count * Math.PI * 2 + .4;
        const e = spawnEnemy(pick(foes), sv.x + Math.cos(a) * (6 + k % 2), sv.z + Math.sin(a) * (6 + k % 2), { stars: sv.tier >= 3 && k === 0 ? 1 : 0 });
        e.aggro = false; e.ruinGuard = true; e.ruinId = sv.id; // they stand by the treasure until somebody comes near: a ruin may lie 35 m from where a new hero wakes up
      }
      if (sv.rank) { // a captain, and for a legendary treasure somebody from the next land too
        const boss1 = foes.filter(t => ENEMIES[t].atk !== 'ranged'), e = spawnEnemy(pick(boss1.length ? boss1 : foes), sv.x, sv.z + 3.5, { stars: sv.rank }); e.captain = true; e.def = { ...e.def, n: sv.rank > 1 ? '👑 Хранитель легендарного скарбу' : '⚔️ Вартовий скарбу' }; e.aggro = false; e.ruinGuard = true; e.ruinId = sv.id;
        if (sv.rank > 1) { const x = spawnEnemy(pick(TIER_ENEMIES[Math.min(5, sv.tier + 1)].filter(t => t !== 'shade')), sv.x - 3.5, sv.z, { stars: 0 }); x.aggro = false; x.ruinGuard = true; x.ruinId = sv.id; }
      }
      UI.toast(['⚔️ Вороги охороняють скарб у руїнах', '⚔️ Багатий скарб ★: охорону веде сильний вартовий', '👑 Легендарний скарб ★★: охорона дуже небезпечна'][sv.rank || 0], 'gold');
    }
  }
  // ---- shop: the travelling trader and the stall at the base sell the same things ----
  const coins = () => st.inv.coin || 0, trainL = k => Math.min(TRAIN_COST.length, st.flags.train?.[k] || 0), blessed = k => (st.flags.bless?.[k] || 0) > 0;
  const damagedNear = () => builder.pieces.filter(p => p.hp < p.maxHp && Math.hypot(p.x - P.pos.x, p.z - P.pos.z) < 60);
  const repairPrice = list => Math.max(3, Math.ceil(list.reduce((a, p) => a + Math.min(200, p.maxHp - p.hp), 0) / 70));
  const talentsSpent = () => Object.values(st.talents).reduce((a, b) => a + b, 0);
  function goodsLeft() { // every player has a shelf of their own
    const S = st.flags.stock ||= { at: Date.now(), sold: {} }, now = Date.now(); if (now - S.at >= RESTOCK || S.at > now) { S.at = now; S.sold = {}; S.rare = null; }
    if (S.rare?.some(o => !/^(rune|item):/.test(o.k))) S.rare = null; // older saves: gear is not sold any more
    S.rare ||= rollRare(); return S;
  }
  // is this piece better than what is in the bag already?
  function rareGain({ id, L, fx }) {
    const l = lineOf(id); if (l && l.line.ids.slice(l.tier + 1).some(x => st.owned.has(x))) return false;
    return !st.owned.has(id) || L > lvlOf(id) || !!fx && !runeOf(id);
  }
  function rollRare() { // two runes and four rare things; never finished gear, that is forged. What there is follows the bosses you have beaten
    const n = Math.min(5, mainBosses()), mix = a => [...a].sort(() => Math.random() - .5), fxs = mix(Object.keys(RUNES).filter(k => RUNES[k].need <= n)).slice(0, 2);
    return [...fxs.map(k => ({ k: 'rune:' + k, price: runePrice(Math.min(4, n)) })), ...mix(RARE.filter(q => q[3] <= n)).slice(0, 4).map(([id, q, price]) => ({ k: `item:${id}:${q}`, price }))];
  }
  function rareCards(shelf) {
    return shelf.rare.map((o, i) => {
      const id = 'r' + i, gone = o.sold ? 'Продано' : '', [kind, k, q] = o.k.split(':');
      if (kind === 'rune') return { id, pic: 'rune_' + k, i: RUNES[k].i, n: RUNES[k].n, stat: RUNES[k].d, d: 'Ляже в сумку: накладеш, на що захочеш', price: o.price, lock: gone };
      return { id, pic: k, i: ITEMS[k].i, n: `${ITEMS[k].n} ×${q}`, stat: '', d: ITEM_INFO[k]?.[1] || '', price: o.price, lock: gone };
    });
  }
  function buyRare(i) {
    const o = goodsLeft().rare[i]; if (!o || o.sold) return; o.sold = true; const [kind, k, q] = o.k.split(':');
    if (kind === 'rune') { give('rune_' + k, 1, true); UI.toast(`${RUNES[k].i} ${RUNES[k].n} у сумці`, 'gold'); } else { give(k, +q, true); UI.toast(`+${q} ${ITEMS[k].i} ${ITEMS[k].n}`, 'gold'); }
    AU.sfx('craft');
  }
  function shopTabs() {
    const shelf = goodsLeft(), wait = Math.max(1, Math.ceil((shelf.at + RESTOCK - Date.now()) / 60000));
    const dmgd = D ? [] : damagedNear(), rd = raid ? (raid.first ? raid.tier : 0) : raidG?.left > 0 ? raidG.tier : 0;
    const respec = 30 + 5 * talentsSpent();
    return [
      { k: 'rare', n: '✨ Рідкісне', hint: `По одній штуці. Новий завіз за ${wait} хв. Зброю й броню куй сам.`, cards: rareCards(shelf) },
      { k: 'goods', n: '🧺 Товари', hint: `Кожен товар можна купити ${STOCK} разів. Новий завіз за ${wait} хв.`, cards: GOODS.map(([id, q, price, need]) => { const left = STOCK - (shelf.sold[id] || 0); return { id, item: id, n: `${ITEMS[id].n} ×${q}`, price, d: '', left: `${left}/${STOCK}`, lock: st.bosses.size < need ? `🔒 босів переможено: ${st.bosses.size}/${need}` : left <= 0 ? `Розкуплено · ще ${wait} хв` : '' }; }) },
      { k: 'train', n: '💪 Вишкіл', hint: 'Назавжди. Не залежить від талантів і не робить ворогів сильнішими.', cards: Object.entries(TRAIN).map(([id, t]) => { const L = trainL(id); return { id, i: t.i, n: t.n, d: `${t.d} за крок`, pips: [L, TRAIN_COST.length], price: TRAIN_COST[L], lock: L >= TRAIN_COST.length ? '✔ Найвищий рівень' : '' }; }) },
      { k: 'bless', n: '✨ Благословення', hint: 'Діє 10 хвилин гри. Кожне наступне, поки діють інші, дорожче на половину. Ціна росте з кожним переможеним босом.', cards: Object.entries(BLESS).map(([id, b]) => ({ id, i: b.i, n: b.n, d: b.d + (blessed(id) ? ` · ще ${Math.ceil(st.flags.bless[id] / 60)} хв` : ''), price: blessPrice(id, mainBosses(), Object.keys(BLESS).filter(k => k !== id && blessed(k)).length), on: blessed(id) })) },
      { k: 'help', n: '🛠️ Послуги', cards: [
        { id: 'repair', i: '🔧', n: 'Ремонт бази', d: dmgd.length ? `Полагодити все в межах 60 м: ${dmgd.length} дет.` : 'Полагодити все в межах 60 м', price: repairPrice(dmgd), lock: dmgd.length ? '' : 'Поруч усе ціле' },
        { id: 'raidoff', i: '🕊️', n: 'Відкупитися від набігу', d: 'Поки вороги ще не вийшли, вони візьмуть монети й підуть', price: 30 + 20 * (rd || 1), lock: rd ? '' : 'Набігу зараз не чекають' },
        { id: 'graves', i: '⚰️', n: 'Повернути речі', d: `Принесуть усе з твоїх могил${st.graves.length ? `: ${st.graves.length}` : ''}`, price: 20 + 5 * st.bosses.size, lock: st.graves.length ? '' : 'Могил немає' },
        { id: 'respec', i: '🔄', n: 'Перерозподілити таланти', d: 'Повертає всі витрачені очки талантів', price: respec, lock: talentsSpent() ? '' : 'Таланти ще не вивчено' },
      ] },
    ];
  }
  function buy(tab, id) {
    const c = shopTabs().find(t => t.k === tab)?.cards.find(x => x.id === id); if (!c || c.lock) return;
    if (coins() < c.price) return UI.toast('Бракує монет 🪙');
    if (tab === 'goods') {
      if (id === 'rumor' && !addRumor(true)) return UI.toast('Торговець не знає нових чуток');
      st.inv.coin -= c.price; const sold = goodsLeft().sold; sold[id] = (sold[id] || 0) + 1;
      if (id === 'treasure_map') useTreasureMap(); else if (id !== 'rumor') { const q = GOODS.find(o => o[0] === id)[1]; give(id, q, true); UI.toast(`+${q} ${ITEMS[id].i} ${ITEMS[id].n}`); } // quiet: bought things do not count for the daily tasks
    } else st.inv.coin -= c.price;
    if (tab === 'rare') buyRare(+id.slice(1));
    if (tab === 'train') { (st.flags.train ||= {})[id] = trainL(id) + 1; UI.toast(`${TRAIN[id].i} ${TRAIN[id].n}: рівень ${trainL(id)}`, 'gold'); AU.sfx('craft'); }
    if (tab === 'bless') { (st.flags.bless ||= {})[id] = BLESS_T; UI.toast(`${BLESS[id].i} ${BLESS[id].d}: 10 хвилин`, 'gold'); AU.sfx('craft'); }
    if (id === 'repair') { const l = damagedNear(); for (const p of l) p.hp = p.maxHp; builder.retint(); UI.toast(`🔧 Полагоджено: ${l.length} дет.`, 'gold'); AU.sfx('place'); }
    if (id === 'raidoff') { if (NW.role === 'guest') NW.host({ t: 'raidoff', c: c.price }); else raidOff(); }
    if (id === 'graves') { for (const gr of st.graves) for (const k in gr.inv) give(k, gr.inv[k], true); st.graves.length = 0; rebuildGraves(); UI.toast('⚰️ Усі речі знову в тебе', 'gold'); }
    if (id === 'respec') { for (const k in st.talents) { st.hero.points += st.talents[k]; st.talents[k] = 0; } P.hp = Math.min(P.hp, maxHp()); UI.toast('🔄 Очки талантів повернено: вікно персонажа (K)', 'gold'); }
    AU.sfx('pickup'); UI.markDirty();
  }
  function raidOff() { // true if there was still time to pay them off
    if (!raid?.first) return false;
    raid = null; NOTES.raidoff(); tell('raidoff'); return true;
  }
  function openTrade(stall) {
    UI.trade({ title: stall === true ? '🎪 Торгова ятка' : '🧺 Мандрівний торговець', coins, tabs: shopTabs, buy });
    game.openPanel?.('trade');
  }
  function useTreasureMap() {
    let best = null, bd = 1e9;
    for (const sv of sites) { if (st.sitesSeen.has(sv.id)) continue; const dd = Math.hypot(sv.x - P.pos.x, sv.z - P.pos.z); if (dd < bd) { bd = dd; best = sv; } }
    if (!best) return give('coin', 20);
    st.sitesSeen.add(best.id); st.waypoint = { x: best.x, z: best.z };
    UI.banner('🗺️ Мапа скарбів', `${best.kind === 'ruin' ? 'Руїни зі скарбом' : barrowName(best)} позначено на карті й компасі (📍)`, '#ffd27a');
  }
  function findSpot(dMin, dMax, sameBiome) {
    for (let t = 0; t < 60; t++) {
      const a = Math.random() * 6.28, dd = rand(dMin, dMax), x = P.pos.x + Math.sin(a) * dd, z = P.pos.z + Math.cos(a) * dd;
      if (Math.abs(x) > 1900 || Math.abs(z) > 1900) continue;
      const h = world.groundY(x, z); if (h < 1.5 || world.slopeAt(x, z) > .4) continue;
      if (sameBiome && world.biomeAt(x, z) !== P.biome) continue;
      if (builder.pieces.some(q => Math.hypot(q.x - x, q.z - z) < 25)) continue;
      if (sites.some(q => Math.hypot(q.x - x, q.z - z) < 24)) continue; // not on top of ruins and barrows
      return { x, z, y: h };
    }
    return null;
  }
  function spawnTrader() {
    const s = findSpot(22, 35, false); if (!s) return;
    const e = spawnEnemy('trader', s.x, s.z, { stars: 0 }); e.trader = true; e.aggro = false; e.leaveT = 360;
    events.push({ kind: 'trader', e, get x() { return e.g.position.x; }, get z() { return e.g.position.z; } });
    UI.toast('🧺 Неподалік з\'явився мандрівний торговець — позначено на компасі', 'gold'); AU.sfx('ui'); tell('trader');
    if (!st.tips.has('trader')) { st.tips.add('trader');  }
  }
  function spawnCamp() {
    const s = findSpot(90, 140, true); if (!s) return;
    const { g, chest: ch } = makeCampVisual(s.x, s.z);
    const tier = BIOMES[P.biome].tier, ev = { kind: 'camp', x: s.x, z: s.z, g, chest: ch, tier, items: null, done: false, id: 'camp' + Math.floor(Math.random() * 1e6) };
    const foes = SPAWNS[P.biome].filter(([t]) => ENEMIES[t].beh === 'hostile').map(([t]) => t); if (!foes.length) foes.push('boar');
    const n = 4 + Math.floor(tier / 2);
    for (let i = 0; i < n; i++) { const a = i / n * 6.28, e = spawnEnemy(pick(foes), s.x + Math.cos(a) * 6, s.z + Math.sin(a) * 6, { stars: Math.random() < .3 ? 1 : 0 }); e.camp = ev.id; e.aggro = false; }
    events.push(ev); tell('camp');
    UI.toast('⚔️ Розвідка: неподалік табір ворогів зі скарбом — позначено ⚔️', 'gold');
  }
  function spawnMeteor() {
    const s = findSpot(60, 110, false); if (!s) return;
    const fall = new THREE.Mesh(new THREE.SphereGeometry(.8, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff8a3a).multiplyScalar(6) }));
    fall.position.set(s.x + 80, s.y + 140, s.z + 50); scene.add(fall);
    const ev = { kind: 'meteor', id: 'meteor' + Math.floor(Math.random() * 1e9), x: s.x, z: s.z, fall, t: 0, landed: false, tier: Math.min(5, BIOMES[P.biome].tier + 1) };
    events.push(ev); tell('meteor'); UI.toast('☄️ Дивись у небо! Падає метеорит…', 'gold');
  }
  function updateEvents(dt) {
    if (NW.role === 'guest') { // the host decides; we only animate the falling star smoothly
      for (const ev of events) if (ev.kind === 'meteor' && !ev.landed) { ev.t += dt; const k = Math.min(1, ev.t / 2.4), y = world.groundY(ev.x, ev.z); ev.fall.position.set(ev.x + 80 * (1 - k), y + 140 * (1 - k), ev.z + 50 * (1 - k)); }
      return;
    }
    if (slot.menu) return;
    tEvent -= dt;
    if (tEvent <= 0 && !slot.demo && !D && !st.dead) {
      tEvent = rand(240, 420);
      const opts = [];
      if (!events.some(e => e.kind === 'trader')) opts.push(['trader', 3]);
      if (events.filter(e => e.kind === 'camp' && !e.done).length < 2) opts.push(['camp', 3]);
      if (isNight()) opts.push(['meteor', 3]);
      if (COMPANIONS && comps.length < 3 && !events.some(e => e.kind === 'wanderer')) opts.push(['wanderer', 2]);
      if (!isNight() && st.day >= 2 && P.biome <= 1 && !homeAt(P.pos)) { opts.push(['ambush', 2]); opts.push(['pack', 1.5]); }
      const k = opts.length ? weighted(opts) : null;
      if (k === 'wanderer') spawnWanderer(); if (k === 'ambush') spawnAmbush(); if (k === 'pack') spawnPack();
      if (k === 'trader') spawnTrader(); if (k === 'camp') spawnCamp(); if (k === 'meteor') spawnMeteor();
    }
    for (let i = events.length - 1; i >= 0; i--) {
      const ev = events[i];
      if ((ev.kind === 'trader' || ev.kind === 'wanderer') && !enemies.includes(ev.e)) { events.splice(i, 1); continue; }
      if (ev.kind === 'meteor' && !ev.landed) {
        ev.t += dt; const k = Math.min(1, ev.t / 2.4), y = world.groundY(ev.x, ev.z);
        ev.fall.position.set(ev.x + 80 * (1 - k), y + 140 * (1 - k), ev.z + 50 * (1 - k));
        if (Math.random() < .6) burst(ev.fall.position.clone(), 0xff7a2a, 2, 1, .8, true);
        if (k >= 1) {
          ev.landed = true; scene.remove(ev.fall);
          const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1, 0), new THREE.MeshStandardMaterial({ color: 0x3a2a30, emissive: new THREE.Color(0xff5a1a), emissiveIntensity: .9, flatShading: true }));
          rock.position.set(ev.x, y + .4, ev.z); rock.castShadow = true; scene.add(rock); ev.rock = rock;
          burst(rock.position.clone(), 0xff6a1a, 40, 10, 1.2, true); snd('boom', { x: ev.x, z: ev.z }, { range: 200, vol: 1.2 }); if (Math.hypot(ev.x - P.pos.x, ev.z - P.pos.z) < 120) P.shake = .4;
          UI.toast('☄️ Метеорит упав — позначено на компасі. Там цінна руда!', 'gold');
        }
      }
      if (ev.kind === 'camp' && ev.done && (ev.gone = (ev.gone || 0) + dt) > 120) { scene.remove(ev.g); events.splice(i, 1); }
    }
    if (st.blood && !isNight()) { st.blood = false; UI.toast('🌅 Кривавий місяць минув'); }
  }
  const meteorLoot = ev => ({ [['copper_ore', 'iron_ore', 'silver_ore', 'obsidian', 'obsidian'][ev.tier - 1]]: 5 + ev.tier, crystal: 2, coin: 5 * ev.tier });
  // host: a guest opens a camp chest or gathers a meteor
  function openEventFor(id, who) {
    const ev = events.find(e => e.id === id); if (!ev) return;
    if (ev.kind === 'camp' && !ev.done) {
      const left = enemies.filter(e => e.camp === ev.id).length;
      if (left) return NW.to(who, { t: 'gift', items: {}, why: 'guards', n: left });
      ev.items ||= placeLoot(ev.tier, Math.random, true, 'camp'); ev.done = true; openChestAnim(ev.chest);
      NW.to(who, { t: 'gift', items: { ...ev.items }, xp: 40, camp: 1 }); setItems(ev.items, {}); UI.chestChanged(ev.items);
    }
    if (ev.kind === 'meteor' && ev.landed && ev.rock) { scene.remove(ev.rock); ev.rock = null; events.splice(events.indexOf(ev), 1); NW.to(who, { t: 'gift', items: meteorLoot(ev), xp: 25 }); }
  }
  function eventInteract(res) {
    for (const ev of events) {
      if (ev._remote) { // the host owns these: ask it to open them for us
        const at = ev.kind === 'camp' && !ev.done ? ev.chest.getWorldPosition(new V3()) : ev.kind === 'meteor' && ev.landed ? ev : null; if (!at) continue;
        const dd = Math.hypot(at.x - P.pos.x, at.z - P.pos.z);
        if (dd < 3) res.push({ d: dd, text: ev.kind === 'camp' ? 'відкрити скриню табору 👑' : 'зібрати уламки метеорита ☄️', act: () => { if (performance.now() - (ev.askT || 0) < 1500) return; ev.askT = performance.now(); NW.host({ t: 'evopen', id: ev.id }); AU.sfx('mine'); } });
        continue;
      }
      if (ev.kind === 'trader' && !ev.e.wanderer) { const dd = ev.e.g.position.distanceTo(P.pos); if (dd < 3.2) res.push({ d: dd, text: 'торгувати з мандрівником 🧺', act: () => openTrade() }); }
      if (ev.kind === 'camp' && !ev.done) {
        const cp = ev.chest.getWorldPosition(new V3()), dd = Math.hypot(cp.x - P.pos.x, cp.z - P.pos.z);
        if (dd < 2.6) res.push({ d: dd, text: 'відкрити скриню табору 👑', act: () => {
          const left = enemies.filter(e => e.camp === ev.id).length;
          if (left) return UI.toast(`Спершу переможи охорону табору (лишилось ${left})`);
          const first = !ev.items; ev.items ||= placeLoot(ev.tier, Math.random, true, 'camp');
          openChestUI('Скарб табору', ev.items, ev.chest, () => { if (!Object.keys(ev.items).length && !ev.done) { ev.done = true; st.stats.camps++; heroXp(40); UI.banner('✔ Табір зачищено', 'Скарб твій!', '#7fe08a'); } }, null, first);
        } });
      }
      if (ev.kind === 'meteor' && ev.landed && ev.rock) {
        const dd = Math.hypot(ev.x - P.pos.x, ev.z - P.pos.z);
        if (dd < 3) res.push({ d: dd, text: 'зібрати уламки метеорита ☄️', act: () => {
          giveLoot(meteorLoot(ev));
          scene.remove(ev.rock); ev.rock = null; events.splice(events.indexOf(ev), 1); heroXp(25); AU.sfx('mine');
        } });
      }
    }
    if (NW.role === 'guest') for (const e of enemies) if (e.remote && e.trader) { const dd = e.g.position.distanceTo(P.pos); if (dd < 3.2) res.push({ d: dd, text: 'торгувати з мандрівником 🧺', act: () => openTrade() }); }
  }
  function eventMarks(m) {
    for (const ev of events) {
      if (ev.kind === 'trader') m.push({ x: ev.x, z: ev.z, icon: '🧺', label: 'Торговець', compass: true });
      if (ev.kind === 'wanderer') m.push({ x: ev.x, z: ev.z, icon: '🧔', label: `Мандрівник ${ev.name}`, compass: true });
      if (ev.kind === 'camp') m.push({ x: ev.x, z: ev.z, icon: ev.done ? '✔' : '⚔️', label: ev.done ? 'Табір · зачищено' : 'Табір ворогів', compass: !ev.done, color: ev.done ? '#7fe08a' : '#ff7a5e' });
      if (ev.kind === 'meteor' && ev.landed && ev.rock) m.push({ x: ev.x, z: ev.z, icon: '☄️', label: 'Метеорит', compass: true });
    }
  }
  // ---- daily tasks ----
  function genDaily() {
    const T = Math.min(5, st.bosses.size + 1), r = mulberry((slot.seed ^ (st.day * 7919)) >>> 0);
    const coop = NW.role === 'guest', pool = [
      { k: 'elite', need: T > 2 ? 2 : 1 }, { k: 'dark', need: 120 + 20 * T }, { k: 'crowd', need: 8 + 3 * T },
      ...(coop ? [] : [{ k: 'sneak', need: 2 }]), ...(st.day >= 3 ? [{ k: 'barrow', need: 1 }] : []), ...(st.owned.has('rod') ? [{ k: 'gather', item: 'fish', need: 5 }] : []),
      ...(st.flags.beacon ? [{ k: 'heat', need: 1 }] : []),
    ];
    const tasks = [];
    while (tasks.length < 2 && pool.length) { const t = pool.splice(Math.floor(r() * pool.length), 1)[0]; tasks.push({ ...t, have: 0, done: false, coin: 20 + 10 * T, xp: 50 + 20 * T }); }
    st.daily = { day: st.day, tasks };
  }
  const DAILY = { elite: 'вполюй ватажка або ★-ворога', dark: 'протримайся вночі далеко від вогню, с', crowd: 'здолай ворогів за день', sneak: 'убий зі скритного удару', barrow: 'повали Стража кургану', heat: 'пройди Виклик ★ боса' };
  const DAILY_TXT = t => DAILY[t.k] || (t.k === 'gather' ? `добудь: ${ITEMS[t.item].n}` : 'виконай завдання');
  function challengeTick(dt) {
    if (!st.flags.beacon && piecesOf('beacon').length) lightBeacon(); // also when a friend built it
    // a night in the open: no fire and no base within 40 m
    if (!st.dead && !D && isNight() && !st.paused && !builder.pieces.some(p => (p.id === 'fire' || p.id === 'oven' || p.id === 'bench' || p.id === 'bed' || p.id === 'tent') && Math.hypot(p.x - P.pos.x, p.z - P.pos.z) < 40)) dailyEvent('dark', '', dt);
  }
  function dailyEvent(k, item, n) {
    if (k === 'build') st.stats.built += n; if (k === 'chest') st.stats.chests += n; if (k === 'cook') st.stats.cooked += n; if (k === 'gather' && item === 'fish') st.stats.fish += n;
    if (!st.daily) return;
    for (const t of st.daily.tasks) {
      if (t.done || t.k !== k || (t.k === 'gather' && t.item !== item)) continue;
      t.have = Math.min(t.need, t.have + n);
      if (t.have >= t.need) { t.done = true; give('coin', t.coin, true); heroXp(t.xp); UI.toast(`✔ Виклик дня: ${DAILY_TXT(t)} · +${t.coin} 🪙`, 'gold'); AU.sfx('craft'); if (st.daily.tasks.every(x => x.done)) { give('treasure_map', 1, true); UI.banner('Виклики дня пройдено', 'Бонус: 🗺️ мапа скарбів', '#ffd27a'); } }
    }
  }
  // ---- dungeon miniboss loot ----
  function minibossLoot(e) {
    const uq = Object.keys(EQUIP).find(k => EQUIP[k].unique === Math.min(e.mini, earned()));
    if (uq && !st.owned.has(uq)) { st.owned.add(uq); UI.banner('👑 Унікальна зброя!', `${EQUIP[uq].i} ${EQUIP[uq].n} — вибери в спорядженні (Tab)`, '#ffd27a'); AU.sfx('victory'); }
    else give('coin', 15 * e.mini);
    heroXp(40 * e.mini);
  }
  function updateFeatures(dt) {
    updateArrows(dt); updateTrophies(dt); walkRoads(dt); updateFishing(dt); updateEvents(dt); updateRuinGuards(); updateCompanions(dt); updatePets(dt); if (!slot.menu) updateWeather(dt);
    if (!st.daily || st.daily.day !== st.day || st.daily.tasks.some(t => !DAILY[t.k] && t.k !== 'gather')) genDaily(); // also swaps the chores of older saves
  }

  // ================= COMPANIONS: hire wandering vikings, give orders, they can die =================
  const COMP_NAMES = ['Ейрік', 'Бйорн', 'Сігрід', 'Астрід', 'Лейф', 'Гуннар', 'Інгрід', 'Ульф', 'Фрейя', 'Торвальд', 'Хельга', 'Рагнар'];
  const ORDERS = { follow: 'за мною', wait: 'чекай тут', gather: 'збирай ресурси', fight: 'бийся' }, ORDER_SEQ = ['follow', 'gather', 'fight', 'wait'];
  const TUNICS = [0x2f5a8a, 0x3a6a2a, 0x6a2a5a, 0x8a6a2a, 0x2a6a6a, 0x5a3a2a];
  const comps = [], compGraveObjs = [];
  // hired viking companions are switched off: friends play together in co-op instead
  const COMPANIONS = false;
  st.compGraves = COMPANIONS ? (slot.compGraves || []).slice() : [];
  function makeComp(name, opts = {}) {
    const obj = makePlayerModel();
    const eq = { weapon: opts.weapon || 'axe', shield: 'shield_wood', armor: null, cloak: null }; dressPlayer(obj, eq, EQUIP);
    obj.userData.tunic.color.setHex(opts.color ?? pick(TUNICS)); obj.scale.setScalar(.97);
    scene.add(obj);
    const c = { name, obj, pos: new V3(opts.x ?? P.pos.x + 2, 0, opts.z ?? P.pos.z + 2), vel: new V3(), phase: 0, swingT: 0, swingDur: .45, combo: 0, blocking: false, rollT: 0, onGround: true, facing: 0,
      maxHp: opts.maxHp || 80 + st.bosses.size * 30, hp: 0, dmg: opts.dmg || 12 + st.bosses.size * 6, order: opts.order || 'follow', cd: 0, foodT: 60, hungry: false, waitAt: null, color: obj.userData.tunic.color.getHex(), tgtRes: null };
    c.hp = opts.hp ?? c.maxHp; c.pos.y = gY(c.pos.x, c.pos.z);
    comps.push(c); return c;
  }
  function rebuildCompGraves() { compGraveObjs.forEach(o => scene.remove(o)); compGraveObjs.length = 0; for (const gr of st.compGraves) { const o = makeGrave(); o.position.set(gr.x, world.groundY(gr.x, gr.z), gr.z); scene.add(o); compGraveObjs.push(o); } }
  rebuildCompGraves();
  if (COMPANIONS) for (const cs of slot.companions || []) makeComp(cs.name, cs);
  function hireWanderer(ev) {
    if (comps.length >= 3) return UI.toast('У загоні вже 3 вікінги — більше не прогодуєш');
    const free = !st.flags.hiredOnce, price = free ? 0 : 20 + st.bosses.size * 10;
    if (!free && (st.inv.coin || 0) < price) return UI.toast(`Найм коштує ${price} 🪙 — бракує монет`);
    if (!free) st.inv.coin -= price; st.flags.hiredOnce = true;
    const p = ev.e.g.position; scene.remove(ev.e.g); enemies.splice(enemies.indexOf(ev.e), 1); events.splice(events.indexOf(ev), 1);
    const c = makeComp(ev.name, { x: p.x, z: p.z }); st.stats.comps++;
    UI.banner(`🧔 ${c.name} у загоні!`, 'E біля товариша — змінити наказ: за мною / збирай / бийся / чекай', '#9fd8ff'); AU.sfx('craft'); heroXp(10);
    if (!st.tips.has('comp')) { st.tips.add('comp');  }
  }
  function spawnWanderer() {
    const s = findSpot(25, 40, false); if (!s) return;
    const name = pick(COMP_NAMES.filter(n => !comps.some(c => c.name === n)));
    const e = spawnEnemy('trader', s.x, s.z, { stars: 0 }); e.trader = true; e.wanderer = true; e.aggro = false; e.leaveT = 420;
    e.g.traverse(o => { if (o.isMesh && o.material?.color && o.material.color.getHex() === ENEMIES.trader.c1) o.material = o.material.clone(), o.material.color.setHex(pick(TUNICS)); });
    events.push({ kind: 'wanderer', e, name, get x() { return e.g.position.x; }, get z() { return e.g.position.z; } });
    UI.toast(`🧔 Неподалік мандрівний вікінг ${name} — його можна найняти (позначено на компасі)`, 'gold'); st.flags.metWanderer = true;
  }
  function compDie(c) {
    scene.remove(c.obj); comps.splice(comps.indexOf(c), 1);
    st.compGraves.push({ name: c.name, x: c.pos.x, z: c.pos.z, maxHp: c.maxHp, dmg: c.dmg, color: c.color }); rebuildCompGraves();
    UI.banner(`💀 ${c.name} загинув`, 'Могила 🪦 позначена на карті — там можна воскресити за монети', '#ff7a5e'); AU.sfx('death');
  }
  function updateCompanions(dt) {
    // spawn the first wanderer after a couple of minutes, so the player meets the feature
    if (COMPANIONS && !st.flags.metWanderer && st.playTime > 150 && !D && !slot.menu && !slot.demo) spawnWanderer();
    for (const c of comps.slice()) {
      const toP = new V3(P.pos.x - c.pos.x, 0, P.pos.z - c.pos.z), d = toP.length() || .001; toP.divideScalar(d);
      if (c.order !== 'wait' && d > 70) { c.pos.set(P.pos.x - 2, gY(P.pos.x - 2, P.pos.z - 2), P.pos.z - 2); continue; }
      // food & healing
      c.foodT -= dt;
      if (c.foodT <= 0) {
        const f = Object.keys(FOODS).sort((a, b) => FOODS[a].hp - FOODS[b].hp).find(k => has(k));
        if (f) { st.inv[f]--; c.hungry = false; c.foodT = 300; UI.markDirty(); } else { if (!c.hungry) UI.toast(`🍽️ ${c.name} голодний — тримай їжу в інвентарі`); c.hungry = true; c.foodT = 60; }
      }
      if (!c.hungry) c.hp = Math.min(c.maxHp, c.hp + 1.2 * dt);
      // enemies next to a companion hit them
      for (const e of enemies) {
        if (!e.aggro || e.tame || e.trader || e.def.beh === 'passive') continue;
        if (e.g.position.distanceTo(c.pos) < 1.8 + e.size * .7) { e.compCd = (e.compCd ?? 1) - dt; if (e.compCd <= 0) { e.compCd = 1.5; c.hp -= e.dmg * .8; burst(c.pos.clone().add(new V3(0, 1.2, 0)), 0xc22a2a, 5, 3); UI.floatText(c.pos.clone().add(new V3(0, 2.3, 0)), '-' + Math.round(e.dmg * .8), '#ff8a7a'); } }
      }
      if (c.hp <= 0) { compDie(c); continue; }
      // choose what to do
      let dir = null, sp = 0, target = null;
      const range = c.order === 'fight' ? 26 : c.order === 'wait' ? 9 : 18, anchor = c.order === 'wait' ? (c.waitAt || c.pos) : P.pos;
      let best = range;
      for (const e of enemies) { if (e.tame || e.trader || e.def.beh === 'passive' || !(e.aggro || c.order === 'fight' && e.def.beh === 'hostile')) continue; const ed = e.g.position.distanceTo(anchor); if (ed < best) { best = ed; target = e; } }
      c.cd -= dt;
      if (target) {
        const v = new V3(target.g.position.x - c.pos.x, 0, target.g.position.z - c.pos.z), vd = v.length(); v.divideScalar(vd || 1);
        c.facing = Math.atan2(v.x, v.z);
        if (vd < 2.2 + target.size * .6) { if (c.cd <= 0) { c.cd = 1.0; c.swingT = c.swingDur; c.combo++; setTimeout(() => { if (enemies.includes(target)) damageEnemy(target, c.dmg * (.9 + Math.random() * .2), c.pos); }, 180); AU.sfx('swing', { vol: .4 }); } }
        else { dir = v; sp = 6.5; }
      } else if (c.order === 'gather') {
        if (!c.tgtRes || !c.tgtRes.alive) {
          c.tgtRes = null; let rb = 25;
          for (const r of world.query(P.pos.x, P.pos.z, 25, [])) { const R = RES[r.kind]; if (r.young || !(R.tree || R.pickup || (R.rock && !R.tier) || (R.bush && r.full))) continue; const rd = Math.hypot(r.x - c.pos.x, r.z - c.pos.z); if (rd < rb && !comps.some(o => o !== c && o.tgtRes === r)) { rb = rd; c.tgtRes = r; } }
        }
        const r = c.tgtRes;
        if (r) {
          const v = new V3(r.x - c.pos.x, 0, r.z - c.pos.z), vd = v.length(); v.divideScalar(vd || 1); c.facing = Math.atan2(v.x, v.z);
          if (vd > (r.r || 0) + 1.3) { dir = v; sp = 5.5; }
          else if (c.cd <= 0) {
            c.cd = 1.1; c.swingT = c.swingDur; c.combo++;
            const R = RES[r.kind];
            if (R.pickup) { world.hideRes(r); removed.add(r.id); for (const k in R.pickup) give(k, R.pickup[k]); }
            else if (R.bush) { world.setBush(r, false); r.regrow = 240; emptyBushes.add(r); give('berries', 3); }
            else { r.hp -= R.tree ? 3 : 2; AU.sfx(R.tree ? 'chop' : 'mine', { vol: .5 }); burst(new V3(r.x, r.y + 1, r.z), R.tree ? 0x8a6235 : 0x8b8b86, 5, 3); if (r.hp <= 0) { if (R.tree) fellTree(r, v); else { world.hideRes(r); removed.add(r.id); for (const k in R.drop) give(k, R.drop[k]); } } }
          }
        } else if (d > 4) { dir = toP; sp = 5.5; }
      } else if (c.order === 'wait') {
        c.waitAt ||= c.pos.clone();
        const v = new V3(c.waitAt.x - c.pos.x, 0, c.waitAt.z - c.pos.z), vd = v.length(); if (vd > 1.5) { dir = v.divideScalar(vd); sp = 4; }
      } else if (d > 4) { dir = toP; sp = d > 12 ? 8.5 : 5.5; }
      if (c.order !== 'wait') c.waitAt = null;
      // move
      const ox = c.pos.x, oz = c.pos.z;
      if (dir && sp) { c.pos.x += dir.x * sp * dt; c.pos.z += dir.z * sp * dt; c.facing += angDiff(c.facing, Math.atan2(dir.x, dir.z)) * Math.min(1, dt * 10); }
      tmpV.copy(c.pos); builder.collide(tmpV, .4); c.pos.x = tmpV.x; c.pos.z = tmpV.z;
      if (D && D.blocked(c.pos.x, c.pos.z)) { c.pos.x = ox; c.pos.z = oz; }
      if (!D && world.groundY(c.pos.x, c.pos.z) < -1.2) { c.pos.x = ox; c.pos.z = oz; }
      c.pos.y = Math.max(gY(c.pos.x, c.pos.z), builder.supportY(c.pos.x, c.pos.z, c.pos.y + .5, .7));
      c.vel.set(dir ? dir.x * sp : 0, 0, dir ? dir.z * sp : 0);
      if (c.swingT > 0) c.swingT -= dt;
      c.obj.position.copy(c.pos); c.obj.rotation.y = c.facing; animatePlayer(c.obj, c, dt);
    }
  }
  function compInteract(res) {
    for (const c of comps) {
      const dd = c.pos.distanceTo(P.pos); if (dd > 3) continue;
      const next = ORDER_SEQ[(ORDER_SEQ.indexOf(c.order) + 1) % ORDER_SEQ.length];
      res.push({ d: dd, text: `${c.name}: «${ORDERS[c.order]}» → наказати «${ORDERS[next]}»`, act: () => { c.order = next; c.tgtRes = null; UI.floatText(c.pos.clone().add(new V3(0, 2.4, 0)), `«${ORDERS[next]}»`, '#9fd8ff'); AU.sfx('ui'); } });
    }
    st.compGraves.forEach((gr, i) => {
      const dd = Math.hypot(gr.x - P.pos.x, gr.z - P.pos.z); if (dd > 2.6) return;
      const price = 15 + st.bosses.size * 10;
      res.push({ d: dd, text: `воскресити ${gr.name} за ${price} 🪙`, act: () => {
        if ((st.inv.coin || 0) < price) return UI.toast('Бракує монет 🪙');
        st.inv.coin -= price; st.compGraves.splice(i, 1); rebuildCompGraves();
        const c = makeComp(gr.name, { x: gr.x + 1, z: gr.z, maxHp: gr.maxHp, dmg: gr.dmg, color: gr.color }); c.hp = c.maxHp * .5;
        UI.banner(`✨ ${gr.name} повернувся!`, 'Нагодуй товариша, щоб він відновився', '#9fd8ff'); burst(c.pos.clone().add(new V3(0, 1.5, 0)), 0x9fd8ff, 30, 4, 1, true); AU.sfx('power');
      } });
    });
    for (const ev of events) if (ev.kind === 'wanderer') { const dd = ev.e.g.position.distanceTo(P.pos); if (dd < 3.2) res.push({ d: dd, text: `найняти ${ev.name}${st.flags.hiredOnce ? ` за ${20 + st.bosses.size * 10} 🪙` : ' (перший — безкоштовно)'} 🧔`, act: () => hireWanderer(ev) }); }
  }

  // ================= BATCH: weather, achievements, quick-stack, portals, ambushes, pet orders, juice =================
  const trails = [];
  function swingTrail() {
    const w = weapon(), down = P.style >= 2 || w.model === 'pick'; if (w.ranged || w.fishing || w.model === 'spear') return;
    const m = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.45, 18, 1, 0, Math.PI * .9), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .95, .85).multiplyScalar(1.6), transparent: true, opacity: .55, side: THREE.DoubleSide, depthWrite: false }));
    m.rotation.order = 'YXZ'; m.rotation.set(-Math.PI / 2 + .25, cam.yaw + Math.PI, P.style ? .3 : -2.2);
    if (down) m.rotation.set(0, cam.yaw + Math.PI * 1.5, .2); // an overhead blow leaves an upright arc
    m.position.copy(P.pos).add(new V3(0, 1.25, 0)); scene.add(m); trails.push({ m, t: 0, dir: down ? -1 : P.style ? 1 : -1 });
  }
  const COMFORT_IDS = new Set(['oven', 'chimney', 'tent', 'bed', 'fire', 'chest', 'table', 'stool', 'rug', 'banner', 'barrel', 'shelf', 'lantern', 'brazier', 'trophy', 'bench', 'forge', 'smelter', 'torch', 'garden', ...PIECES.filter(p => p.cat === 'Меблі' || p.cat === 'Затишок').map(p => p.id)]);
  // ---------- home: what stands around the nearest bed under a roof ----------
  let homeT = -1, homeQ = null;
  function homeNow(fresh) {
    if (!fresh && homeQ && Math.abs(clock - homeT) < .6) return homeQ; homeT = clock; let bed = null, bd = 40;
    for (const p of builder.pieces) if (p.id === 'tent' || p.id === 'bed' && builder.sheltered(p.x, p.y + 1, p.z)) { const d = Math.hypot(p.x - P.pos.x, p.z - P.pos.z); if (d < bd) { bd = d; bed = p; } }
    const by = new Map(); if (bed) for (const p of builder.pieces) if (Math.hypot(p.x - bed.x, p.z - bed.z) < 18) { if (!by.has(p.id)) by.set(p.id, []); by.get(p.id).push(p); }
    const has = (...l) => l.some(id => by.has(id)), kinds = [...by.keys()].filter(id => COMFORT_IDS.has(id)).length, inside = id => (by.get(id) || []).some(p => builder.sheltered(p.x, p.y + 1, p.z));
    const lack = [[!bed && 'ліжко під дахом', !has('fire', 'oven') && 'вогнище'], [!has('bed') && 'справжнє ліжко', !has('bench') && 'верстак', !has('chest') && 'скриня'], [!inside('forge') && 'кузня під дахом', !has('garden', 'trough') && 'грядка чи годівниця'], [!has('trophy') && 'трофей на стіні']]
      .map((l, i) => [...l.filter(Boolean), ...(bed && kinds < HOMES[i].kinds ? [`ще ${HOMES[i].kinds - kinds} ${HOMES[i].kinds - kinds === 1 ? 'річ' : HOMES[i].kinds - kinds < 5 ? 'різні речі' : 'різних речей'} для дому`] : [])]);
    let rank = 0; while (rank < 4 && !lack[rank].length) rank++; return homeQ = { rank, kinds, lack, bed };
  }
  const homeLack = r => { const l = homeNow().lack.slice(0, r).flat(), k = l.filter(t => / для дому$/.test(t)), o = [...new Set(l.filter(t => !/ для дому$/.test(t))), ...k.slice(-1)]; return o.length ? 'Бракує: ' + o.join(', ') : ''; };
  const homeHint = () => { const h = homeNow(), next = HOMES[h.rank]; return !h.bed ? null : next ? [h.rank ? `${HOMES[h.rank - 1].n} → ${next.n}` : next.n, homeLack(h.rank + 1)] : [HOMES[3].n, 'Тут можна загартувати все']; }; // for the builder's board: what the home may become
  function growHome() { const h = homeNow(true), f = st.flags; if (f.homeRank == null) { f.homeRank = st.playTime > 900 ? h.rank : 0; } if (h.rank > f.homeRank) { f.homeRank = h.rank; const H = HOMES[h.rank - 1]; heroXp(20 * h.rank); UI.banner(H.n, `Тут можна загартувати ${H.opens} до +3`, '#ffd27a'); AU.sfx('victory', { vol: .5 }); } }
  function comfortAt() { const ids = new Set(builder.pieces.filter(p => COMFORT_IDS.has(p.id) && Math.hypot(p.x - P.pos.x, p.z - P.pos.z) < 10).map(p => p.id)); return ids.size + (builder.sheltered(P.pos.x, P.pos.y + 1, P.pos.z) ? 1 : 0); }
  // ---- weather ----
  let lightningT = 8, stormOutT = 0;
  function rollWeather(announce) {
    let t = weighted(boatRide && sea.offshore(P.pos.x, P.pos.z, 60) ? [['clear', 4.5], ['fog', 2.5], ['storm', 1.7], ['rain', 1.6]] : WX_BIOME[P.biome] || [['clear', 1]]); if (P.biome < 3 && season() === 2 && (t === 'rain' || t === 'storm')) t = 'snow';
    const changed = st.wx?.type !== t;
    st.wx = { type: t, t: rand(180, 360), b: P.biome };
    if (announce && changed) UI.toast(`${WEATHER[t].i} ${WEATHER[t].n}`, t === 'clear' ? 'dim' : '');
  }
  function updateWeather(dt) {
    if (NW.role === 'guest') return; // weather rolls on the host and is mirrored in net time packets
    if (!st.wx) rollWeather(false);
    st.wx.t -= dt;
    if (st.wx.t <= 0 || (st.wx.b !== P.biome && !D)) rollWeather(true);
    if (st.wx.type === 'storm' && !D) {
      lightningT -= dt;
      if (lightningT <= 0) {
        lightningT = rand(5, 14);
        const a = Math.random() * 6.28, d = rand(35, 110), x = P.pos.x + Math.sin(a) * d, z = P.pos.z + Math.cos(a) * d;
        post.grade.uniforms.uFlash.value = .35; beam(x, z, 0xdfe8ff);
        setTimeout(() => snd('thunder', { x, z }, { range: 260, vol: 1.2 }), d * 6);
      }
      if (!builder.sheltered(P.pos.x, P.pos.y + 1, P.pos.z)) { stormOutT += dt; if (stormOutT > 60) st.stats.storms = Math.max(st.stats.storms, 1); }
    }
  }
  // ---- achievements ----
  function checkAch() {
    for (const a of ACHIEVEMENTS) {
      if (st.ach.has(a.id)) continue;
      let ok = false; try { ok = a.t(st.stats, st); } catch {}
      if (!ok) continue;
      st.ach.add(a.id); give('coin', a.coin, true); heroXp(20);
      UI.banner(`🏆 ${a.n}`, `+${a.coin} 🪙`, '#ffd27a'); AU.sfx('victory');
    }
  }
  // ---- quick stack into chests ----
  function quickStack() {
    const chests = builder.pieces.filter(p => p.id === 'chest' && Math.hypot(p.x - P.pos.x, p.z - P.pos.z) < 12);
    if (!chests.length) return UI.toast('Поруч немає скринь (12 м)');
    // Things go where the same things already lie. New kinds go to a chest without a name, the emptiest first.
    // What you use on the road stays with you: food, potions, arrows, bombs, coins.
    const free = c => CHEST_SLOTS - Object.values(c.items).filter(n => n > 0).length;
    for (const c of chests) c.items ||= {};
    let moved = 0, left = 0;
    for (const k of Object.keys(st.inv)) {
      if (!(st.inv[k] > 0) || FOODS[k] || ITEMS[k]?.use || /^(arrow|bomb|coin)/.test(k)) continue;
      const c = chests.find(q => q.items[k] > 0) || chests.filter(q => !q.label && free(q) > 0).sort((a, b) => free(b) - free(a))[0];
      if (!c) { left++; continue; }
      c.items[k] = (c.items[k] || 0) + st.inv[k]; st.inv[k] = 0; moved++;
    }
    pieceT = 0;
    UI.toast(moved ? `📦 Розкладено по скринях: ${moved} вид(ів)${left ? ` · без місця: ${left}` : ''}` : left ? 'Для цих речей немає місця: потрібна ще одна скриня без назви' : 'Нема чого складати');
    if (moved) AU.sfx('place', { pitch: 1.3 }); UI.markDirty();
  }
  // ---- portals ----
  // Two stones are joined only when the hero has walked the way between them there and back, so the first way home with the loot is always on foot.
  // roads: 'a>b' = walked from a to b; trek = the stone he was last at. Stones that stood in older worlds stay joined.
  const stoneKey = p => Math.round(p.x) + ',' + Math.round(p.z), roads = () => st.flags.roads ||= (() => { const r = {}, l = piecesOf('portal').map(stoneKey); for (const a of l) for (const b of l) if (a !== b) r[a + '>' + b] = 1; return r; })();
  const joined = (a, b) => !!(roads()[a + '>' + b] && roads()[b + '>' + a]);
  function reachable(p) { const all = piecesOf('portal'), seen = new Set([p]), line = [p]; while (line.length) { const a = line.pop(); for (const q of all) if (!seen.has(q) && joined(stoneKey(a), stoneKey(q))) { seen.add(q); line.push(q); } } seen.delete(p); return seen; }
  let roadT = 0;
  function walkRoads(dt) {
    if ((roadT -= dt) > 0 || D || st.dead) return; roadT = .5; const R = roads(), p = piecesOf('portal').find(q => Math.hypot(q.x - P.pos.x, q.z - P.pos.z) < 8); if (!p) return;
    const k = stoneKey(p), from = st.flags.trek; st.flags.trek = k; if (!from || from === k || !piecesOf('portal').some(q => stoneKey(q) === from)) return; const was = joined(from, k); R[from + '>' + k] = 1;
    if (!was && joined(from, k)) { const a = piecesOf('portal').find(q => stoneKey(q) === from); UI.banner('Дорогу пройдено', `«${a.label || 'Портал'}» і «${p.label || 'Портал'}» тепер з’єднані`, '#c9a4ff'); AU.sfx('power'); }
  }
  function openPortals(p) {
    const all = piecesOf('portal');
    p.label ||= `Портал ${all.indexOf(p) + 1}`;
    for (const q of all) q.label ||= `Портал ${all.indexOf(q) + 1}`;
    UI.portals({
      here: p, list: all.filter(q => q !== p).map(q => ({ q, name: q.label, open: reachable(p).has(q), half: !!(roads()[stoneKey(p) + '>' + stoneKey(q)] || roads()[stoneKey(q) + '>' + stoneKey(p)]), dist: Math.round(Math.hypot(q.x - p.x, q.z - p.z)) })).sort((a, b) => b.open - a.open || a.dist - b.dist),
      go: q => { if (!reachable(p).has(q)) return; st.flags.trek = stoneKey(q); roadT = 1.2; /* the jump is not a walk: nothing is counted until he stands there */ game.closePanels?.(); UI.fade(true); AU.sfx('power');
        setTimeout(() => { const fx = Math.sin(q.rot) * 2.4, fz = Math.cos(q.rot) * 2.4; P.pos.set(q.x + fx, Math.max(world.groundY(q.x + fx, q.z + fz), builder.supportY(q.x + fx, q.z + fz, q.y + 1, 1.5)) + .05, q.z + fz); P.vel.set(0, 0, 0); st.stats.portals++; world.updateChunks(P.pos.x, P.pos.z, settings.view); UI.fade(false); UI.toast(`🌀 ${q.label}`, 'gold'); burst(P.pos.clone().add(new V3(0, 1, 0)), 0xb08aff, 30, 5, 1, true); }, 500); },
      rename: name => { p.label = (name || '').slice(0, 24) || p.label; },
    });
    game.openPanel?.('portals');
    if (!st.tips.has('portal')) { st.tips.add('portal');  }
  }
  // ---- ambushes & wolf packs ----
  function spawnAmbush() {
    const n = 3 + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, d = rand(18, 25), x = P.pos.x + Math.sin(a) * d, z = P.pos.z + Math.cos(a) * d; if (world.groundY(x, z) < .5) continue; const e = spawnEnemy(i === 0 ? 'bandit_archer' : 'bandit', x, z, {}); e.aggro = true; }
    UI.banner('⚔️ Засідка!', 'Розбійники вискочили з кущів — у них є монети', '#ff7a5e'); AU.sfx('growl', { pitch: .8 });
  }
  function spawnPack() {
    const a = Math.random() * 6.28, cx = P.pos.x + Math.sin(a) * 30, cz = P.pos.z + Math.cos(a) * 30;
    for (let i = 0; i < 4; i++) { const x = cx + rand(-3, 3), z = cz + rand(-3, 3); if (world.groundY(x, z) < .5) continue; const e = spawnEnemy('greywolf', x, z, {}); e.aggro = true; }
    UI.toast('🐺 Зграя вовків вийшла на полювання!', ''); AU.sfx('howl', { vol: .7 });
  }
  // ---- pets: orders & damage ----
  const petOrder = (e, o = e.order) => o === 'home' && e.def.shape !== 'wolf' ? 'пасись удома' : PET_ORDERS[o];
  const PET_ORDERS = { follow: 'за мною', wait: 'чекай тут', fight: 'бийся', home: 'стережи базу' };
  const PET_SEQ = { wolf: ['follow', 'fight', 'wait', 'home'], boar: ['home', 'follow', 'fight', 'wait'] };
  function updatePets(dt) {
    for (const p of enemies.slice()) {
      if (!p.tame) continue;
      p.hp = Math.min(p.maxHp, p.hp + .8 * dt);
      for (const e of enemies) {
        if (!e.aggro || e.tame || e.trader || e.def.beh === 'passive') continue;
        if (e.g.position.distanceTo(p.g.position) < 1.8 + e.size * .7) { e.compCd = (e.compCd ?? 1) - dt; if (e.compCd <= 0) { e.compCd = 1.5; p.hp -= e.dmg * .8; p.flash = .14; UI.floatText(p.g.position.clone().add(new V3(0, 1.8, 0)), '-' + Math.round(e.dmg * .8), '#ff8a7a'); } }
      }
      if (p.hp <= 0) { enemies.splice(enemies.indexOf(p), 1); dying.push({ g: p.g, t: 0, side: 1 }); UI.banner(`💀 ${p.petName} загинув`, 'Приручи нового звіра — нагодуй його', '#ff7a5e'); AU.sfx('death'); }
    }
  }
  function herdRow() { // boars at home take one line, not one each
    const l = enemies.filter(e => e.tame && !e.remote && e.order === 'home' && e.def.shape !== 'wolf'); if (!l.length) return []; const fed = l.filter(e => e.fed > 0).length, gifts = l.filter(e => e.produceReady).length;
    return [{ name: `🐗 ${l.length > 1 ? 'Кабани: ' + l.length : l[0].petName}`, hp: l.reduce((a, e) => a + e.hp / e.maxHp, 0) / l.length, order: `ситих ${fed} з ${l.length}${gifts ? `, дарів ${gifts}` : ''}` }];
  }
  function petInteract(e, dd, res) {
    if (e.remote) return;
    if (e.produceReady) res.push({ d: dd, text: `забрати дари від ${e.petName} 🥩🟫`, act: () => { e.produceReady = false; e.produceT = 240; give('meat', 2); give('leather', 1); } });
    const seq = PET_SEQ[e.def.shape === 'wolf' ? 'wolf' : 'boar'], next = seq[(seq.indexOf(e.order) + 1) % seq.length];
    res.push({ d: dd + .01, text: `${e.petName}: «${petOrder(e)}» → «${petOrder(e, next)}»`, act: () => { e.order = next; e.waitAt = e.g.position.clone(); if (next === 'home') { const b = piecesOf('bench')[0]; e.home = e.def.shape !== 'wolf' && herd.homeFor(e.g.position) || (b ? new V3(b.x + 4, 0, b.z + 4) : e.g.position.clone()); } UI.floatText(e.g.position.clone().add(new V3(0, 2, 0)), `«${petOrder(e, next)}»`, '#ff9db0'); AU.sfx('ui'); } });
  }

  // ================= SEA: boats, island discovery, sea serpents =================
  const boats = []; let boatRide = null, shoalMsg = 0;
  function addBoat(type, x, z, rot = 0, id) { const g = makeBoat(type); g.position.set(x, 0, z); scene.add(g); const b = { id: id || Math.random().toString(36).slice(2, 10), type, g, x, z, rot, speed: 0 }; boats.push(b); return b; }
  const sea = createSea({ scene, world, seed: slot.seed | 0, st, P, NW, UI, AU, builder, give, giveLoot: (...a) => giveLoot(...a), heroXp: n => heroXp(n), burst, snd, telegraph, hurtT, targets: () => targets(), spawnEnemy: (...a) => spawnEnemy(...a), enemies, drop, openChest: (...a) => openWorldChest(...a), tier: () => earned(), islands, view: () => settings.view, inDungeon: () => !!D, isNight: () => isNight() });
  function removeBoat(b) { scene.remove(b.g); const i = boats.indexOf(b); if (i >= 0) boats.splice(i, 1); }
  const boatSnap = b => ({ id: b.id, type: b.type, x: +b.x.toFixed(2), z: +b.z.toFixed(2), rot: +b.rot.toFixed(3), f: b.fig ? 1 : 0, u: b.up ? 1 : 0, s: +(b.speed || 0).toFixed(1) });
  // boats belong to everyone; whoever steers one sends where it is
  let boatT = 0;
  function sendBoat(b, end) { if (NW.role) NW.send({ t: 'boat', ts: Math.round(performance.now()), ...boatSnap(b), ride: end ? 0 : 1, end: end ? 1 : 0 }); }
  const boatTaken = b => !!b.taken && performance.now() - b.seenAt < 2500;
  function applyBoat(m) {
    if (!BOATS[m.type]) return;
    let b = boats.find(q => q.id === m.id); if (b && b === boatRide) return;
    b ||= addBoat(m.type, m.x, m.z, m.rot, m.id);
    b.x = m.x; b.z = m.z; b.rot = m.rot; b.speed = +m.s || 0; b.up = !!m.u; b.fig = !!m.f; b.g.userData.figure?.(b.fig); b.taken = !!m.ride; b.seenAt = performance.now();
    if (m.ts) (b.track ||= new Track()).push(m.ts, m.x, 0, m.z, m.rot);
  }
  for (const b of slot.boats || []) addBoat(b.type, b.x, b.z, b.rot, b.id);
  if (slot.player) boatRide = boats.find(b => Math.hypot(b.x - P.pos.x, b.z - P.pos.z) < 3.4) || null; // saved aboard: wake up aboard, not in the water
  function waterAhead() { const fx = Math.sin(P.facing), fz = Math.cos(P.facing); for (const d of [2.5, 3.5, 5]) { const x = P.pos.x + fx * d, z = P.pos.z + fz * d; if (world.groundY(x, z) < -.9) return { x, z }; } return null; }
  function boardBoat(b) { boatRide = b; b.fig = b.type === 'drakkar' && !!st.flags.sea?.figure; b.g.userData.figure?.(b.fig); b.track = null; sendBoat(b); boatT = 0; P.vel.set(0, 0, 0); st.buildMode = false; UI.buildbar(null); builder.showGhost(null); if (!st.tips.has('boat')) { st.tips.add('boat');  } AU.sfx('splash'); }
  const landBy = b => { for (let r = 3; r <= 18; r += 3) for (let a = 0; a < 12; a++) if (world.groundY(b.x + Math.cos(a / 12 * 6.28) * r, b.z + Math.sin(a / 12 * 6.28) * r) > .3) return true; return false; };
  function leaveBoat() {
    const b = boatRide;
    for (let r = 2; r <= 18; r++) for (let a = 0; a < 24; a++) { const x = b.x + Math.cos(a / 24 * 6.28) * r, z = b.z + Math.sin(a / 24 * 6.28) * r; if (world.groundY(x, z) > .3) { sendBoat(b, true); boatRide = null; P.pos.set(x, world.groundY(x, z) + .05, z); P.vel.set(0, 0, 0); AU.sfx('jump'); return; } }
    UI.toast('Підпливи ближче до берега, щоб зійти');
  }
  function updateBoat(dt) {
    const b = boatRide, def = BOATS[b.type];
    const sail = b.type === 'drakkar' && (keys.ShiftLeft || keys.ShiftRight);
    const fwd = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), turn = (keys.KeyA ? 1 : 0) - (keys.KeyD ? 1 : 0);
    const wild1 = st.wx?.type === 'storm' && sea.offshore(b.x, b.z, 40), target = (fwd > 0 ? (sail ? def.sail * (wild1 ? 1.12 : 1) : def.speed) : fwd < 0 ? -2 : 0) * (b.fig && fwd > 0 ? 1.12 : 1); b.up = !!sail && fwd > 0;
    b.speed += (target - b.speed) * Math.min(1, dt * (fwd ? .8 : .5));
    b.rot += turn * def.turn * dt * Math.min(1, .3 + Math.abs(b.speed) / 4);
    const nx = b.x + Math.sin(b.rot) * b.speed * dt, nz = b.z + Math.cos(b.rot) * b.speed * dt;
    if (wild1) b.rot += Math.sin(clock * .7) * .1 * dt; // a storm pushes the bow about
    if (world.groundY(nx, nz) > -.6) { b.speed *= -.2; if (clock - shoalMsg > 25) { shoalMsg = clock; UI.toast('Мілина — E, щоб зійти на берег'); } }
    else { b.x = nx; b.z = nz; }
    boatT -= dt; if (boatT <= 0) { boatT = Math.abs(b.speed) > .05 || turn ? .08 : .5; sendBoat(b); }
    if (Math.abs(b.speed) > 4 && Math.random() < .3) burst(new V3(b.x - Math.sin(b.rot) * 2, .1, b.z - Math.cos(b.rot) * 2), 0xdff4ff, 1, 1.5, .5);
    const u = b.g.userData, sx = b.x + Math.sin(b.rot) * u.stand, sz = b.z + Math.cos(b.rot) * u.stand; P.pos.set(sx, sea.wave(sx, sz) + u.deck, sz); P.vel.set(0, 0, 0); P.facing = P.swingT > 0 || P.draw > 0 || P.blocking ? cam.yaw + Math.PI : b.rot; P.onGround = true; P.swimming = false;
  }
  function boatVisuals(vdt = .016) { for (const b of boats) { let x = b.x, z = b.z, rot = b.rot; if (b.track && b !== boatRide && performance.now() - b.seenAt < 1000) { b.track.sample(b.g.position, b.g); x = b.g.position.x; z = b.g.position.z; rot = b.g.rotation.y; } const fx = Math.sin(rot), fz = Math.cos(rot), h1 = sea.wave(x + fx * 3.5, z + fz * 3.5), h0 = sea.wave(x - fx * 3.5, z - fz * 3.5), l1 = sea.wave(x + fz * 1.6, z - fx * 1.6), l0 = sea.wave(x - fz * 1.6, z + fx * 1.6); b.g.position.set(x, sea.wave(x, z) - .04, z); b.g.rotation.set(-Math.atan2(h1 - h0, 7) + Math.sin(clock * 1.3 + b.id.charCodeAt(1)) * .012, rot, Math.atan2(l1 - l0, 3.2) + Math.sin(clock * 1.1) * .02, 'YXZ'); animateBoat(b.g, vdt, b.speed, b.up, clock); } }
  function seaInteract(res) {
    sea.interact(res); if (boatRide) { if (landBy(boatRide)) res.push({ d: 3, text: 'зійти на берег', act: leaveBoat }); return true; }
    for (const b of boats) { const dd = Math.hypot(b.x - P.pos.x, b.z - P.pos.z); if (dd < 4.5) { if (boatTaken(b)) { res.push({ d: dd, text: 'човен зайнятий: ним пливе друг ⛵', act: () => {} }); continue; } res.push({ d: dd, text: `сісти в ${BOATS[b.type].n.toLowerCase()} ⛵`, act: () => boardBoat(b) }); res.push({ d: dd + .02, text: `забрати ${BOATS[b.type].n.toLowerCase()} в інвентар`, act: () => { removeBoat(b); if (NW.role) NW.send({ t: 'boat-', id: b.id }); give(b.type, 1); } }); } }
    for (const t of ['drakkar', 'raft']) if (has(t)) { const w = waterAhead(); if (w) { res.push({ d: 3, text: `спустити ${BOATS[t].n.toLowerCase()} на воду 🌊`, act: () => { st.inv[t]--; const b = addBoat(t, w.x, w.z, P.facing); boardBoat(b); UI.markDirty(); } }); break; } }
    return false;
  }
  // island discovery
  st.islSeen = new Set(slot.islSeen || []); st.islVisited = new Set(slot.islVisited || []);
  const ISLE_RULE = ['Три уламки мапи ведуть до схованки.', 'Туман густий: іди на голос дзвонів і бери ліхтар.', 'Лютий мороз: перебігай від вогнища до вогнища.', 'Вулкан не спить: під час виверження ховайся в печері.'];
  function updateIslands() {
    for (const isl of islands) {
      const d = Math.hypot(isl.cx - P.pos.x, isl.cz - P.pos.z);
      isl.group.visible = d < settings.view + isl.size; isl.mesh.visible = d < 2200;
      if (d < isl.r + 380 && !st.islSeen.has(isl.k)) { st.islSeen.add(isl.k); UI.toast(`🏝️ На обрії: ${isl.name} — позначено на карті`, 'gold'); }
      if (!boatRide && !D && world.islandAt(P.pos.x, P.pos.z) === isl && P.pos.y > .2 && !st.islVisited.has(isl.k)) {
        st.islVisited.add(isl.k); st.stats.islands = st.islVisited.size; heroXp(60);
        UI.banner(`🏝️ ${isl.name}`, `${ISLE_RULE[isl.k]} Рівень ${isl.tier}: ${earned() >= isl.tier ? 'ти готовий' : 'ще зарано, вороги тут значно сильніші'}.`, '#9fd8ff');
      }
    }
  }

  // ---------- main update ----------
  let tSpawn = 2, tSlow = 0, tLights = 0, tSave = 120, tReveal = 0;
  const mv = new V3();
  function update(dt) {
    clock += dt; U.uTime.value = clock;
    if (st.paused) { updateEnv(0); return; }
    st.playTime += dt;
    if (sleeping > 0) {
      sleeping -= dt;
      if (sleeping <= 0) { if (NW.role === 'guest') NW.host({ t: 'sleep' }); else skipNight(true); st.status.rested = 300; UI.fade(false); UI.toast(NW.role === 'guest' ? '☀️ Ти добре виспався' : `☀️ День ${st.day}. Ти добре виспався`, 'gold'); saveGame(true); }
    }
    if (!st.dead || NW.role) { st.t += dt * timeRate(); if (st.t >= 1) { if (NW.role === 'guest') st.t = .9999; else { st.t -= 1; st.day++; UI.toast(`☀️ День ${st.day}`); } } } // a guest waits for the host's midnight
    if (!isNight() && st.t > .66 && st.t < .7 && duskWarned !== st.day) {
      duskWarned = st.day;
      UI.toast(`🌅 Сутеніє: до ночі ≈${Math.max(1, Math.round(untilNight() / 60))} хв`, 'gold');
      if (!st.tips.has('dusk')) { st.tips.add('dusk');  }
    }
    // hold E to keep picking things up
    if (keys.KeyE && !st.buildMode && !st.dead && !st.uiOpen) { eHoldT -= dt; if (eHoldT <= 0) { eHoldT = .18; const it = findInteract(); if (it?.pickup) it.act(); } } else eHoldT = .35;
    const night = isNight();
    if (night && !wasNight) onNightfall();
    wasNight = night;

    // ----- player movement -----
    const f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
    mv.set(-Math.sin(cam.yaw) * f + Math.cos(cam.yaw) * s, 0, -Math.cos(cam.yaw) * f - Math.sin(cam.yaw) * s);
    const moving = !boatRide && !st.dead && mv.lengthSq() > 0 && !st.uiOpen; if (moving) mv.normalize(); else mv.set(0, 0, 0);
    const g0 = gY(P.pos.x, P.pos.z);
    const wasSwim = P.swimming;
    P.swimming = !boatRide && !D && g0 < SWIM - .2 && P.pos.y <= SWIM + .05;
    if (P.swimming && !wasSwim) AU.sfx('splash');
    if (P.exhausted && P.st > maxSt() * .3) P.exhausted = false;
    const sprint = keys.ShiftLeft && moving && !P.exhausted && !P.swimming && !P.blocking;
    let speed = P.swimming ? 3 * (1 + (sk('swim') - 1) / 200) : sprint ? 9.5 * (1 + (sk('run') - 1) / 400) : 5.3;
    speed *= 1 + bootsK(); if (P.blocking) speed *= .6;
    if (st.status.slow > 0 && !firm()) speed *= .55;
    if (powerOn('p2')) speed *= 1.35; if (blessed('wind')) speed *= 1.12;
    if (st.wx?.type === 'blizzard' && !D && !firm()) speed *= .85;
    if (st.buildMode) speed = Math.min(speed, 5.3);
    if (sprint) { P.st -= 14 * dt * (1 - (sk('run') - 1) / 200) * (1 - 2 * bootsK()) * stFactor(); P.stDelay = .9; skillXp('run', dt * .35); }
    if (P.swimming) { P.st -= 6 * dt * (1 - (sk('swim') - 1) / 150) * stFactor(); P.stDelay = .9; skillXp('swim', dt * .4); if (P.st <= 0 && !st.dead) P.hp -= 6 * dt; }
    if (P.st <= 0) { P.st = 0; P.exhausted = true; }
    // roll
    if (P.blocking && !canGuard()) lower(); // put away while blocking
    if (keys.Space && (P.blocking || keys.KeyV)) { dodge(moving ? mv : new V3(-Math.sin(P.facing), 0, -Math.cos(P.facing))); keys.Space = false; } // standing still: away from the foe
    if (P.rollT > 0) { P.rollT -= dt; P.vel.x = P.rollDir.x * 9; P.vel.z = P.rollDir.z * 9; P.facing = Math.atan2(P.rollDir.x, P.rollDir.z); }
    else { P.vel.x = mv.x * speed; P.vel.z = mv.z * speed; }
    P.iframes -= dt;
    if (P.blocking || P.swingT > 0) P.facing += angDiff(P.facing, P.work && !P.blocking ? toward(P.work) : cam.yaw + Math.PI) * Math.min(1, dt * 14);
    else if (moving) P.facing += angDiff(P.facing, Math.atan2(mv.x, mv.z)) * Math.min(1, dt * 12);
    if (keys.Space && !boatRide && !P.blocking && P.onGround && P.st > 8 && !P.swimming && !st.dead) { P.vel.y = 8.4 * (1 + (sk('jump') - 1) / 300); P.st -= 8 * stFactor(); P.stDelay = .9; P.onGround = false; AU.sfx('jump'); skillXp('jump', 1); }
    P.vel.y -= 25 * dt;
    const px0 = P.pos.x, pz0 = P.pos.z;
    P.pos.x += (P.vel.x + P.knock.x) * dt; P.pos.z += (P.vel.z + P.knock.z) * dt; P.pos.y += P.vel.y * dt;
    P.knock.multiplyScalar(Math.max(0, 1 - dt * 7));
    // collisions
    for (const r of world.query(P.pos.x, P.pos.z, 2.5, qbuf)) {
      if (!r.r || RES[r.kind].pickup) continue;
      const dx = P.pos.x - r.x, dz = P.pos.z - r.z, mn = r.r + .4, d = Math.hypot(dx, dz);
      if (d < mn && d > 1e-4 && P.pos.y < r.y + (RES[r.kind].rock ? r.sy * 1.1 : 6)) { P.pos.x += dx / d * (mn - d); P.pos.z += dz / d * (mn - d); }
    }
    builder.collide(P.pos, .42);
    for (const a of altars) { const dx = P.pos.x - a.x, dz = P.pos.z - a.z, d = Math.hypot(dx, dz); if (d < 1.1 && d > 1e-3) { P.pos.x = a.x + dx / d * 1.1; P.pos.z = a.z + dz / d * 1.1; } }
    if (D) { if (D.blocked(P.pos.x, pz0)) P.pos.x = px0; if (D.blocked(P.pos.x, P.pos.z)) P.pos.z = pz0; }
    else { P.pos.x = clamp(P.pos.x, -1900, 1900); P.pos.z = clamp(P.pos.z, -1900, 1900); }
    const ground = Math.max(gY(P.pos.x, P.pos.z), builder.supportY(P.pos.x, P.pos.z, P.pos.y, .65));
    if (ground < SWIM && P.pos.y <= SWIM) { P.pos.y = SWIM; P.vel.y = Math.max(0, P.vel.y); P.onGround = false; }
    else if (P.pos.y <= ground || (P.onGround && P.pos.y - ground < .4 && P.vel.y <= 0)) { if (P.vel.y < -18) hurt((-P.vel.y - 18) * 3, null); P.pos.y = ground; P.vel.y = 0; P.onGround = true; }
    else P.onGround = false;
    if (boatRide) updateBoat(dt); sea.update(dt, boatRide); tale?.update(dt);

    // ----- combat timers -----
    if (P.swingT > 0) P.swingT -= dt;
    if (P.hitPending > 0) { P.hitPending -= dt; if (P.hitPending <= 0) doHit(); }
    // the bow draws itself between the shots
    if (weapon().ranged && !st.dead && !st.buildMode && has(arrowKind())) { if (P.swingT <= 0) P.draw = Math.min(DRAW, (P.draw || 0) + dt * (st.equip.back === st.equip.weapon ? 1.25 : 1)); } else P.draw = 0;
    // one click on a tree or a rock: the hero works on until it is done, he moves or a foe comes
    if (P.work) { if (moving || st.dead || st.buildMode || !P.work.alive || P.rollT > 0 || enemies.some(q => q.aggro && q.g.position.distanceTo(P.pos) < 7)) P.work = null; else if (P.swingT <= 0 && P.st > 14) { if (aimResource() === P.work) swing(false, P.work); else P.work = null; } }

    // the tool goes back when the work is over, at once if a foe comes
    if (P.tool && P.swingT <= 0 && !P.work && !fishing && (clock > (P.toolT || 0) || foeNear())) setTool(null);

    // ----- survival -----
    for (const fd of st.foods) fd.left -= dt;
    st.foods = st.foods.filter(fd => fd.left > 0);
    const mh = maxHp(), ms = maxSt();
    const S2 = st.status;
    S2.poison = Math.max(0, S2.poison - dt); S2.slow = Math.max(0, S2.slow - dt); S2.rested = Math.max(0, S2.rested - dt);
    if (S2.power) { S2.power.left -= dt; if (S2.power.left <= 0) S2.power = null; }
    st.powerCd = Math.max(0, st.powerCd - dt); UI.sagaTick(dt);
    for (const k in st.flags.bless || {}) if ((st.flags.bless[k] -= dt) <= 0) { delete st.flags.bless[k]; if (BLESS[k]) UI.toast(`${BLESS[k].i} ${BLESS[k].n} минуло`, 'dim'); }
    const shelter = builder.sheltered(P.pos.x, P.pos.y + 1, P.pos.z), warm = nearFire(P.pos.x, P.pos.z, 6) || wild.warmAt(P.pos) || tale?.warmAt(P.pos);
    S2.cold = !st.dead && !D && (P.biome === 3 || season() === 2 && isNight() && yearPos() % 1 > .12 || st.wx?.type === 'blizzard') && !st.equip.cloak && !(S2.warm > 0) && !powerOn('p4') && !warm && !shelter;
    if (S2.cold) tip('cold');
    if (WEATHER[st.wx?.type || 'clear'].p === 'rain' && !shelter && !D) S2.wet = 60; else S2.wet = Math.max(0, S2.wet - dt);
    if (warm && shelter && !st.dead) { P.restT += dt; if (P.restT > 8 && S2.rested < 30) { const comfort = comfortAt(); S2.rested = 120 + comfort * 45 + homeNow().rank * 60; st.flags.cozy = Math.min(COZY_MAX, Math.floor(comfort / 3)); st.flags.trophies = Math.min(3, builder.pieces.filter(p => p.id === 'trophy' && Math.hypot(p.x - P.pos.x, p.z - P.pos.z) < 14).length); UI.toast(`😌 Відпочилий, затишок ${comfort}${st.flags.cozy ? `: +${st.flags.cozy * COZY} ❤ і ⚡` : ': став меблі, буде більше'}`, 'gold'); tip('rested'); } } else P.restT = 0;
    if (!st.foods.length) st.foodlessT += dt;
    else st.foodlessT = 0;
    const wasHungry = S2.hungry;
    S2.hungry = st.foodlessT >= 120;
    if (S2.hungry && !wasHungry) UI.toast('Голод: витривалість відновлюється повільніше. З’їж щось (F)', 'gold');
    if (!st.dead) {
      if (S2.poison > 0) P.hp -= 2.5 * dt * (1 - Math.min(.8, amu('anti')));
      burnTick(dt);
      if (S2.cold) P.hp -= 1.1 * dt * (1 - (EQUIP[st.equip.boots]?.warm || 0));
      if (st.foods.length && !S2.cold) P.hp += (1.4 * (S2.rested > 0 ? 1.6 : 1) + (powerOn('p3') ? 2 : 0) + (warm ? 1.5 : 0) + (st.flags.beacon && nearPiece('beacon', P.pos.x, P.pos.z, 60) ? 1.5 : 0)) * dt;
      P.stDelay -= dt;
      if (P.stDelay <= 0 && !sprint) P.st += 24 * Math.max(1, ms / 100) * dt * (S2.rested > 0 ? 1.4 : 1) * (powerOn('p1') ? 2 : 1) * (S2.wet > 0 ? .75 : 1) * (S2.cold ? .5 : 1) * (S2.hungry ? .65 : 1);
      P.hp = Math.min(P.hp, mh); P.st = clamp(P.st, 0, ms);
      if (P.hp <= 0) die();
    }
    post.grade.uniforms.uHurt.value = Math.max(0, post.grade.uniforms.uHurt.value - dt * 1.5);
    post.grade.uniforms.uFlash.value = Math.max(0, post.grade.uniforms.uFlash.value - dt * .6);

    // ----- world sim -----
    tSpawn -= dt; if (tSpawn <= 0) { tSpawn = st.blood ? 3.5 : isNight() ? 6 : 9; spawnManager(); }
    safe('features', updateFeatures, dt); safe('dungeon', updateDungeon, dt); safe('net', netTick, dt); safe('herd', herd.tick, dt); safe('pets', petsTick, dt); safe('wear', updateWear, dt); safe('defense', updateDefense, dt); safe('wild', wild.update, dt); safe('siege', siege.update, dt);
    safe('enemies', updateEnemies, dt); safe('projectiles', updateProjectiles, dt); safe('zones', updateZones, dt);
    if (raid && raid.waves > 0 && !D) { const was = raid.nextWave; raid.nextWave -= dt; if (raid.first) raidRemind(was, raid.nextWave); if (raid.nextWave <= 0) raidWave(); }
    if (raid && !isNight() && raid.waves <= 0) raidEnd('dawn');
    if (raidG) { if (NW.role !== 'guest') raidG = null; else if (raidG.left > 0) { const was = raidG.left; raidG.left -= dt; raidRemind(was, raidG.left); } }
    for (const r of emptyBushes) { r.regrow -= dt * [1, 1, 0, 2][season()]; if (r.regrow <= 0) { world.setBush(r, true); emptyBushes.delete(r); } }
    tSlow -= dt;
    if (tSlow <= 0) {
      tSlow = .5; safe('raids', raidTick, .5); for (const k of ['healCd', 'anti', 'warm']) if (st.status[k] > 0) st.status[k] = Math.max(0, st.status[k] - .5);
      safe('challenges', challengeTick, .5); safe('seasons', seasonTick, .5); safe('trees', growTick, .5); safe('smelters', smeltTick, .5); safe('stands', standTick, .5);
      const atSea = !D && (!!boatRide || !!world.skerryAt(P.pos.x, P.pos.z)), b = D ? P.biome : atSea ? 0 : world.biomeAt(P.pos.x, P.pos.z); // the sea belongs to no region
      safe('quests', () => { checkQuest(); checkStory(); checkAch(); }); st.comfortNow = comfortAt(); if (!D && !slot.menu) safe('home', growHome); safe('islands', updateIslands);
      if (b !== P.biome || P.lastBiome < 0) {
        const back = P.landBiome === b; P.biome = b;
        if (!atSea && !back) { if (P.lastBiome >= 0) { tSpawn = Math.max(tSpawn, 20); /* breathing room after entering a new biome */ if (BIOMES[b].tier > earned()) UI.toast(`⚠️ ${BIOMES[b].name}: тут тобі ще небезпечно`); } UI.biomeTitle(BIOMES[b].name, BIOMES[b].tier); if (b > 0) tip('biome' + b); }
        if (!atSea) P.landBiome = b; P.lastBiome = b; }
      world.updateChunks(P.pos.x, P.pos.z, settings.view); hideFar();
      UI.goals(goals());
    }
    tReveal -= dt; if (tReveal <= 0) { tReveal = .5; reveal(); }
    tLights -= dt; if (tLights <= 0) { tLights = .25; updateLights(); updateGardens(); }
    tSave -= dt; if (tSave <= 0) { tSave = 120; saveGame(true); }
    if (st.buildMode && !st.dead && !st.uiOpen) updateBuild(); else builder.showGhost(null);
    // prompt
    const it = st.dead || st.buildMode ? null : findInteract();
    UI.prompt(it ? 'E — ' + it.text : null, it?.alt?.text);
  }
  // one sleeper is enough to bring the morning for everybody
  function skipNight(mine) { if (!isNight() && st.t < .7) return; if (st.t > .5) st.day++; st.t = .27; tell('morning'); worldSyncT = 0; if (!mine) NOTES.morning(); }
  function untilNight() { // real seconds of daylight left
    const end = .755; return st.t < end && st.t > .2 ? (end - st.t) / (.52 / dayP.day) : 0;
  }
  function onNightfall() {
    if (NW.role === 'guest') return;
    AU.sfx('howl', { wet: .7, vol: .6 });
    if (raid || raidSoon()) return; // one trouble a night: no champion or blood moon on top of a raid
    if (st.day >= 2 && !D && !slot.menu && !slot.demo && Math.random() < .4) setTimeout(spawnChampion, 20000);
    if (st.day >= 3 && !D && !slot.menu && Math.random() < .16) { st.blood = true; UI.banner('🩸 Кривавий місяць', 'Вороги сильніші й частіші, але здобич подвоєна. Протримайся до ранку!', '#ff5a4a'); AU.sfx('roar', { vol: .4 }); }
  }
  // Raids come every few days (diff.raids) and only while somebody is at home. If the base is empty that night, the raid waits
  // for a night when it is not; if everybody leaves during a raid, the raiders go away too.
  const surfaceHeroes = () => [...(D ? [] : [LOCAL]), ...(NW.role === 'host' ? NW.players().filter(r => r.space === 'surface') : [])].filter(T => !T.dead);
  const atBase = (b, r) => surfaceHeroes().filter(T => Math.hypot(T.pos.x - b.x, T.pos.z - b.z) < r);
  function raidBase() { // a real base, not a campfire in the wild: a workbench or a bed with some building around it
    for (const p of builder.pieces) {
      if (p.id !== 'bench' && p.id !== 'bed' || !atBase(p, 40).length) continue;
      if (builder.pieces.filter(q => Math.hypot(q.x - p.x, q.z - p.z) < 20).length >= 8) return p;
    }
    return null;
  }
  const raidHour = () => st.t > .7 && st.t < .95; // later there would be too little night left
  const raidSoon = () => NW.role !== 'guest' && (!!raid || !!st.flags.raidDue && raidHour() && !!raidBase());
  let raidHomeT = 0;
  function raidTick(dt) {
    if (NW.role === 'guest' || slot.menu || !diff.raids) return;
    if (raid) {
      raid.awayT = atBase(raid.base, 70).length ? 0 : raid.awayT + dt;
      if (raid.awayT > 25) return raidEnd('away');
      if (!raid.first) { raid.left = enemies.filter(e => e.raid && !e.champion).length; if (!raid.left && raid.waves <= 0) raidEnd('gone'); } // some may have been lost on the way
      return;
    }
    if (st.t > .7 && st.flags.raidRoll !== st.day) { // once every evening
      st.flags.raidRoll = st.day;
      const [a, b] = diff.raids, gap = st.day - (st.flags.raidDay ?? 0);
      if (gap >= a && Math.random() < (gap - a + 1) / (b - a + 1)) st.flags.raidDue = true;
      if (raidSoon()) { UI.toast(RAID_SOON, 'gold'); tell('raidsoon'); }
    }
    const base = st.flags.raidDue && isNight() && raidHour() && !boss ? raidBase() : null;
    raidHomeT = base ? raidHomeT + dt : 0;
    if (raidHomeT >= 8) { raidHomeT = 0; startRaid(base); }
  }
  function raidEnd(why) {
    for (const e of enemies.slice()) if (e.raid && !e.champion) {
      if (why === 'dawn') { e.raid = false; continue; } // the last ones stay as ordinary foes
      burst(e.g.position.clone().add(new V3(0, 1, 0)), 0x9a9a90, 8, 3); drop(e.g); enemies.splice(enemies.indexOf(e), 1);
    }
    if (why === 'away' && raid.first) st.flags.raidDue = true; // nobody was there to fight: they will try again
    raid = null; UI.toast(RAID_END[why]); tell('raidend', why);
  }
  // Who comes: in gentle lands it depends on the heroes (one tier above the land at most), in harsh lands on the land itself,
  // but never more than one tier above what the heroes can handle.
  function raidPlan(x, z) {
    const T = BIOMES[world.biomeAt(x, z)].tier, H = Math.min(5, mainBosses() + .6);
    const tier = T <= 2 ? clamp(Math.round(H), 1, T + 1) : clamp(Math.round(H) + 1, 1, T);
    return { tier, waves: H < 1.4 ? 1 : H < 3.2 ? 2 : 3, extra: Math.round(clamp(H - tier, 0, 2)) };
  }
  function startRaid(base) {
    const first = !st.flags.raidDay; st.flags.raidDay = st.day; st.flags.raidDue = false;
    const secs = first ? 120 : Math.round(rand(60, 120)); // time to run home, shut the gate and light the pits
    const size = builder.pieces.filter(q => Math.hypot(q.x - base.x, q.z - base.z) < 30).length;
    raid = { base, loss: clamp(Math.round(size * .08), 2, diff.raidLoss || 6), broke: 0, spared: new Set(), awayT: 0, ...raidPlan(base.x, base.z), wave: 0, nextWave: secs, left: 0, first: true, side: Math.random() * 6.28 }; // they come from one side, so a wall with archers can hold them
    AU.sfx('howl', { wet: .6 }); setTimeout(() => AU.sfx('roar', { vol: .5 }), 1200);
    raidBanner(raid.tier - 1, secs, raid.side); tip('raid'); tell('raid', { b: raid.tier - 1, s: secs, dir: +raid.side.toFixed(2) });
  }
  const clockT = s => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const raidFrom = a => ['півночі', 'північного сходу', 'сходу', 'південного сходу', 'півдня', 'південного заходу', 'заходу', 'північного заходу'][Math.round(((Math.atan2(Math.sin(a), -Math.cos(a)) * 180 / Math.PI + 360) % 360) / 45) % 8];
  const raidBanner = (b, s, dir) => UI.banner('⚔️ Наближається набіг!', `${BIOMES[b]?.name || 'Вороги'}: підуть зі сторони ${raidFrom(dir)} через ${clockT(s)}. Готуйте браму, вогонь і стріли!`, '#ff7a5e');
  function raidRemind(was, now) { for (const s of [60, 30, 10]) if (was > s && now <= s) { UI.toast(`⚔️ Набіг за ${s} с`); if (s < 60) AU.sfx('howl', { wet: .7, vol: s === 10 ? .6 : .35 }); } }
  const raidText = () => raid ? (raid.first ? `⚔️ <b>Набіг за ${clockT(raid.nextWave)}</b> · зі сторони ${raidFrom(raid.side)}` : `⚔️ <b>Набіг, хвиля ${raid.wave}/${raid.wave + raid.waves}</b>: лишилось ворогів ${raid.left}`)
    : raidG.left > 0 ? `⚔️ <b>Набіг за ${clockT(raidG.left)}</b> · зі сторони ${raidFrom(raidG.dir)}` : '⚔️ <b>Набіг!</b> Захищайте базу';
  function raidWave() {
    raid.waves--; raid.nextWave = 45; raid.first = false; raid.wave++;
    const n = Math.min(10, 1 + Math.round(.8 * raid.tier) + raid.extra + (raid.wave - 1) + (diff.dmg > 1 ? 1 : 0) + Math.max(0, atBase(raid.base, 70).length - 1));
    const last = raid.waves <= 0 && raid.wave > 1; // the last of several waves is led by a chief
    for (let i = 0; i < n; i++) {
      let x, z, ok = false; for (let k = 0; k < 8 && !ok; k++) { const a = raid.side + rand(-.5, .5) * (1 + k * .5), r = 42 - k * 2; x = raid.base.x + Math.sin(a) * r; z = raid.base.z + Math.cos(a) * r; ok = gY(x, z) >= .3; }
      if (!ok) continue;
      const chief = last && i === 0, e = spawnEnemy(pick(TIER_ENEMIES[raid.tier]), x, z, { raid: true, tier: raid.tier, stars: chief ? 1 : undefined }); raid.left++;
      if (chief) e.def = { ...e.def, n: '🚩 Ватажок набігу' };
    }
    if (!raid.left && raid.waves <= 0) return raidEnd('gone'); // the sea all around: nobody could land
    tell('raidwave'); UI.toast(raid.wave > 1 ? (last ? '🚩 Остання хвиля веде ватажка!' : '⚔️ Наступна хвиля!') : '⚔️ Вороги йдуть на базу!');
  }
  function raidWon() {
    const c = raid.tier * 6 + raid.wave * 4, broke = raid.broke; raid = null;
    UI.banner('Набіг відбито!', `${broke ? `Втрачено деталей: ${broke}. Полагодити решту: B, Shift+T` : 'Твоя база вистояла'} · +${c} 🪙`, '#8fe39a'); give('coin', c, true); tell('raidwon', c);
  }

  // visuals each frame (also while paused)
  // soft glints above nearby ground pickups so they are easy to spot in grass
  const glintMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .92, .6).multiplyScalar(2.2), transparent: true, opacity: .8, depthWrite: false });
  const glints = Array.from({ length: 14 }, () => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(.07), glintMat); m.visible = false; scene.add(m); return m; });
  let glintT = 0;
  function updateGlints(dt) {
    glintT -= dt;
    if (glintT <= 0) {
      glintT = .3;
      const near = world.query(P.pos.x, P.pos.z, 12, []).filter(r => RES[r.kind].pickup).map(r => [r, Math.hypot(r.x - P.pos.x, r.z - P.pos.z)]).filter(a => a[1] < 12).sort((a, b) => a[1] - b[1]);
      glints.forEach((g, i) => { const r = near[i]?.[0]; g.visible = !!r && !st.buildMode; if (r) g.userData.r = r; });
    }
    for (const g of glints) if (g.visible) { const r = g.userData.r; g.position.set(r.x, r.y + .75 + Math.sin(clock * 3 + r.id) * .08, r.z); g.rotation.y += dt * 2; g.scale.setScalar(.8 + Math.sin(clock * 5 + r.id) * .25); }
  }
  const camTgt = new V3(), camDir = new V3(), camRay = new THREE.Raycaster();
  // warm lamp that follows the player indoors and at night, so houses aren't pitch dark
  const lamp = new THREE.PointLight(0xffc890, 0, 9, 1.6); scene.add(lamp); let lampK = 0;
  let combatT = 0;
  // height of the boards or the roof over somebody's head
  function ceilingAt(x, y, z) {
    let best = 1e9;
    for (const p of builder.pieces) {
      if (p.y < y + .4 && p.id !== 'roof' || Math.abs(p.x - x) > 1.05 || Math.abs(p.z - z) > 1.05 || !['floor', 'sfloor', 'roof'].includes(p.id)) continue;
      let h = p.y; if (p.id === 'roof') { const c = Math.cos(p.rot), s = Math.sin(p.rot), lz = (x - p.x) * s + (z - p.z) * c; h = p.y + .95 - lz; }
      if (h > y + 1.2 && h < best) best = h;
    }
    return best;
  }
  // Smoke over the stoves: one Points object, 14 puffs for each of the four nearest. It leaves from the top of the flue.
  const SMOKE = 56, smokeP = new Float32Array(SMOKE * 3), smokeC = new Float32Array(SMOKE * 4), smokeG = new THREE.BufferGeometry(); let smoke = null, smokeT = 0, vents = [];
  function smokeTick(dt) {
    if ((smokeT -= dt) <= 0) { smokeT = .5; vents = D ? [] : [...piecesOf('oven'), ...piecesOf('smelter').filter(p => p.crop)].map(p => ({ p, d: Math.hypot(p.x - P.pos.x, p.z - P.pos.z) })).filter(q => q.d < 90).sort((a, b) => a.d - b.d).slice(0, 4).map(({ p }) => { const top = builder.flueTop(p), cy = ceilingAt(p.x, top.top - .3, p.z); return { x: p.x, y: top.top + .1, z: p.z, h: Math.min(5, cy - top.top - .2) }; }); }
    if (!smoke) { if (!vents.length) return; const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), r = c.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, 64, 64);
      smokeG.setAttribute('position', new THREE.BufferAttribute(smokeP, 3)); smokeG.setAttribute('color', new THREE.BufferAttribute(smokeC, 4)); smoke = new THREE.Points(smokeG, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(cv), size: 1.15, vertexColors: true, transparent: true, depthWrite: false })); smoke.frustumCulled = false; scene.add(smoke); }
    smoke.visible = vents.length > 0; if (!smoke.visible) return; const lum = isNight() ? .16 : .62;
    for (let i = 0; i < SMOKE; i++) {
      const v = vents[Math.floor(i / 14)], k = (clock * .16 + (i % 14) / 14 + i * .013) % 1, a = v && v.h > .15 ? Math.sin(Math.min(1, k * 5) * Math.PI / 2) * (1 - k) * .42 : 0; smokeC.set([lum, lum, lum * 1.04, a], i * 4); if (!a) continue;
      smokeP[i * 3] = v.x + Math.sin(i * 2.4 + clock * .7) * (.08 + k * .45) + k * k * 1.3; smokeP[i * 3 + 1] = v.y + k * v.h; smokeP[i * 3 + 2] = v.z + Math.cos(i * 1.7 + clock * .6) * (.08 + k * .45);
    }
    smokeG.attributes.position.needsUpdate = smokeG.attributes.color.needsUpdate = true;
  }
  function updateVisuals(dt) {
    P.obj.position.copy(P.pos); P.obj.rotation.y = P.facing;
    P.obj.visible = !st.dead;
    const ph0 = P.phase;
    animatePlayer(P.obj, P, dt);
    updateGlints(dt); smokeTick(dt); updateWaypoint(); updatePings(); boatVisuals(dt);
    if (P.onGround && !st.dead && Math.floor(P.phase / Math.PI) !== Math.floor(ph0 / Math.PI)) AU.sfx('step', { snow: P.biome === 3, vol: Math.hypot(P.vel.x, P.vel.z) > 7 ? 1 : .7 });
    // adaptive music + ambience
    let threat = false;
    for (const e of enemies) if (!e.bossDef && e.aggro && e.def.beh !== 'passive' && e.g.position.distanceTo(P.pos) < 24) { threat = true; break; }
    combatT = threat ? 6 : Math.max(0, combatT - dt);
    AU.setMusic(slot.menu ? 'menu' : boss ? 'boss' : combatT > 0 ? 'combat' : isNight() ? 'night' : 'day', P.biome);
    let fireDist = 99; for (const p of builder.pieces) if (p.id === 'fire' || p.id === 'oven' || p.id === 'forge') fireDist = Math.min(fireDist, Math.hypot(p.x - P.pos.x, p.z - P.pos.z));
    AU.ambience(dt, { biome: P.biome, night: isNight(), height: P.pos.y, rain: WEATHER[st.wx?.type || 'clear'].p === 'rain' && !D, indoor: !!D || builder.sheltered(P.pos.x, P.pos.y + 1, P.pos.z), fireDist, menu: !!slot.menu });
    // camera
    const rt = new V3(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw));
    camTgt.copy(P.pos).add(new V3(0, 1.45, 0)).addScaledVector(rt, .45);
    // Indoors the camera stays under the ceiling and behind the hero: it goes lower and closer instead of into the boards above.
    const roomY = D ? 1e9 : ceilingAt(P.pos.x, P.pos.y, P.pos.z), inRoom = roomY < P.pos.y + 4.5;
    if (inRoom) camTgt.y = Math.min(camTgt.y, roomY - .5);
    // Looking up, the camera hardly sinks: it stays behind the hero and tilts, so the ground never stops the view.
    const op = cam.pitch > 0 ? cam.pitch : Math.max(-.14, cam.pitch * .3), cp = Math.cos(op), dist = inRoom ? Math.min(cam.dist, 4.2) : st.buildMode ? Math.max(cam.dist, 7) : cam.dist;
    const vp = Math.cos(cam.pitch), want = new V3(Math.sin(cam.yaw) * vp, Math.sin(cam.pitch), Math.cos(cam.yaw) * vp), off = new V3(Math.sin(cam.yaw) * cp, Math.sin(op), Math.cos(cam.yaw) * cp).multiplyScalar(dist); let under = false;
    const steep = clamp((cam.pitch - .6) / .75, 0, 1); // indoors: how close to straight down
    if (inRoom && off.y > roomY - .28 - camTgt.y) { under = true; off.y = roomY - .28 - camTgt.y; const h = Math.max(cp * dist, .3 + 1.9 * (1 - steep)); off.x = Math.sin(cam.yaw) * h; off.z = Math.cos(cam.yaw) * h; }
    camera.position.copy(off).add(camTgt);
    if (D) { // keep the camera inside the corridors
      const dir = camera.position.clone().sub(camTgt), L = dir.length(); dir.divideScalar(L);
      let k = .3; while (k < L && !D.hides(camTgt.x + dir.x * k, camTgt.z + dir.z * k)) k += .2;
      camera.position.copy(camTgt).addScaledVector(dir, Math.max(.3, k - .3));
      camera.position.y = Math.min(Math.max(camera.position.y, .5), WALL_H - .4);
    } else {
      // keep the camera out of walls/roofs: pull it in front of the first building piece behind the player
      if (builder.pieces.length) {
        camDir.copy(camera.position).sub(camTgt); const L = camDir.length(); camDir.divideScalar(L);
        camRay.set(camTgt, camDir); camRay.far = L;
        const hit = camRay.intersectObject(builder.group, true)[0];
        if (hit) { camera.position.copy(camTgt).addScaledVector(camDir, Math.max(.35, hit.distance - .3)); if (inRoom) camera.position.y = Math.min(camera.position.y, roomY - .28); }
      }
      camDir.copy(camera.position).sub(camTgt); { const L = camDir.length(); camDir.divideScalar(L); let k = .5;
        const rocks = world.query(camTgt.x, camTgt.z, L + 2, []).filter(r => RES[r.kind].rock || RES[r.kind].tree);
        for (; k < L; k += .25) { const qx = camTgt.x + camDir.x * k, qy = camTgt.y + camDir.y * k, qz = camTgt.z + camDir.z * k;
          if (qy < gY(qx, qz) + .35) break;
          if (rocks.some(r => Math.hypot(r.x - qx, r.z - qz) < (RES[r.kind].rock ? r.r * 1.05 + .2 : r.r + .25) && qy < r.y + (RES[r.kind].rock ? r.sy * 1.2 : 3))) break; }
        if (k < L) camera.position.copy(camTgt).addScaledVector(camDir, Math.max(.4, k - .3)); }
      const gy = Math.max(gY(camera.position.x, camera.position.z), WATER) + .45; if (camera.position.y < gy) camera.position.y = gy;
    }
    if (!D && builder.pieces.length) { const c = camera.position, fl = builder.supportY(c.x, c.z, P.pos.y + .3, .1); if (c.y < fl + .3 && c.y > fl - 1.5) c.y = fl + .3; } // and above the boards you stand on
    if (P.shake > 0) { P.shake -= dt; camera.position.add(new V3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(P.shake * .25)); }
    if (under) camera.lookAt(camDir.copy(camTgt).sub(camera.position).normalize().multiplyScalar(.45 * (1 - steep)).addScaledVector(want, -.55).add(camera.position)); // still look where the player points, down to the floor too
    else camera.lookAt(camDir.copy(camera.position).sub(want)); // always exactly where the player points, wherever the camera was pushed
    U.uPlayer.value.copy(P.pos); D?.cull(camera);
    const indoor = !D && builder.sheltered(P.pos.x, P.pos.y + 1, P.pos.z);
    lampK += ((st.buildMode && sunElev < .16 && !D ? 2.6 : indoor ? 1 : isNight() && !D ? .35 : 0) - lampK) * Math.min(1, dt * 3);
    const lit = !!st.equip.light && !st.dead; // the hand lantern: brighter, wider and in front of the hero
    lamp.distance = lit ? 24 : st.buildMode ? 26 : 9; lamp.decay = lit ? 1.15 : 1.6; lamp.intensity = lit ? 12 * (.94 + Math.sin(clock * 13) * .04 + Math.sin(clock * 29) * .02) : lampK * 9;
    if (lit) { // ahead of the hero, unless that is inside a barrow wall
      const lx = P.pos.x + Math.sin(P.facing) * 1.5 - Math.cos(P.facing) * .5, lz = P.pos.z + Math.cos(P.facing) * 1.5 + Math.sin(P.facing) * .5, bad = D && D.blocked(lx, lz, .3);
      lamp.position.set(bad ? P.pos.x : lx, Math.min(P.pos.y + (bad ? 3.2 : 2.6), roomY - .4), bad ? P.pos.z : lz);
    }
    else if (st.buildMode && !D) lamp.position.set(P.pos.x, Math.min(P.pos.y + 5, roomY - .4), P.pos.z); // work light: high above, so the whole room is lit
    else { camDir.copy(camera.position).sub(P.pos).setY(0); const far = camDir.length(); camDir.multiplyScalar(Math.min(1.3, far) / (far || 1)); lamp.position.set(P.pos.x + camDir.x, Math.min(P.pos.y + 2.3, roomY - .4), P.pos.z + camDir.z); } // not right over the helmet, which would burn out to white
    grassRef.mesh.userData.uniforms.uCenter.value.set(P.pos.x, P.pos.z);
    updateEnv(dt);
    // falling trees
    for (let i = falling.length - 1; i >= 0; i--) {
      const fl = falling[i]; fl.t += dt;
      const k = Math.min(1, fl.t / 1.2), ang = k * k * Math.PI / 2;
      fl.m.quaternion.copy(new THREE.Quaternion().setFromAxisAngle(fl.axis, ang).multiply(fl.q0));
      if (fl.t > 1.25 && !fl.thud) { fl.thud = true; P.shake = Math.max(P.shake, .15); burst(new V3(fl.r.x, fl.r.y + .3, fl.r.z).addScaledVector(fl.dir, 4), 0x6b5a40, 14, 4); }
      if (fl.t > 2.2) { scene.remove(fl.m); falling.splice(i, 1); burst(new V3(fl.r.x, fl.r.y + .5, fl.r.z).addScaledVector(fl.dir, 3.5), 0x2c5a33, 16, 4); }
    }
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.v.y -= 14 * dt; p.o.position.addScaledVector(p.v, dt); p.life -= dt; p.o.scale.setScalar(Math.max(.01, p.life / p.max) * (p.o.scale.x > 1.5 ? 3 : 1)); if (p.life <= 0) { scene.remove(p.o); parts.splice(i, 1); } }
    for (let i = fx.length - 1; i >= 0; i--) { const f = fx[i]; f.life -= dt; if (f.kind === 'zone') f.o.material.opacity = .38 * Math.min(1, f.life) * (.85 + .15 * Math.sin(clock * 6)); else { f.o.material.opacity = f.life / f.max; f.o.scale.x = f.o.scale.z = f.life / f.max; } if (f.life <= 0) { scene.remove(f.o); fx.splice(i, 1); } }
    for (let i = telegraphs.length - 1; i >= 0; i--) { const t = telegraphs[i]; t.time -= dt; t.disc.scale.setScalar(Math.max(.001, 1 - t.time / t.max)); if (t.time <= 0) { scene.remove(t.g); telegraphs.splice(i, 1); } }
    // flames & pooled lights flicker
    builder.batch(); for (const p of builder.pieces) if (p.g.userData.sweep) { p.g.userData.sweep.rotation.y = clock * .5; p.g.userData.sweep.visible = isNight(); }
    for (const p of builder.pieces) if (p.g.userData.sails) p.g.userData.sails.rotation.z = clock * .6 + p.x;
    for (const p of builder.pieces) if (p.g.userData.flames) { const n = .85 + Math.sin(clock * 17 + p.x) * .08 + Math.sin(clock * 29 + p.z) * .07; p.g.userData.flames.forEach((f, i) => { f.scale.set(1, i ? 2 - n : n * 1.1, 1); f.rotation.y += dt * 2; }); }
    for (const l of lightPool) { const s = l.userData; if (s?.follow && l.intensity) l.position.set(s.follow.x, s.follow.y + 3, s.follow.z); if (s && s.i) l.intensity = s.i * (s.flick ? .85 + Math.sin(clock * 17 + s.x) * .1 + Math.sin(clock * 31) * .07 : 1) * (s.d > 50 ? Math.max(0, (70 - s.d) / 20) : 1); }
    for (const a of altars) { a.g.userData.glyph.rotation.z += dt; }
    updateDying(dt);
    for (let i = trails.length - 1; i >= 0; i--) { const t = trails[i]; t.t += dt; t.m.material.opacity = Math.max(0, .55 * (1 - t.t / .2)); t.m.rotation.z += dt * 14 * t.dir; if (t.t > .2) { scene.remove(t.m); trails.splice(i, 1); } }
    for (const p of builder.pieces) if (p.g.userData.swirl) { p.g.userData.swirl.rotation.z += dt * 1.5; p.g.userData.swirl.material.opacity = .6 + Math.sin(clock * 3) * .15; }
    // HUD
    const nearE = [];
    for (const e of enemies) {
      if (e.bossDef) continue;
      const d = e.g.position.distanceTo(P.pos);
      if (d < 28 && (e.aggro || e.hitT > 0 || e.tame && (d < 4.5 || e.hp < e.maxHp * .98 || e.order !== 'home') || e.trader || e.mini)) nearE.push({ pos: e.g.position.clone().add(new V3(0, e.size * 1.9 + .4, 0)), name: e.tame ? `❤ ${e.petName}` : e.wanderer ? '🧔 Мандрівний вікінг (E — найняти)' : e.trader ? '🧺 Торговець (E)' : (e.mini ? `👑 ${e.def.n}` : e.def.n) + (weakOf(e) ? ' ' + weakOf(e) : ''), hard: e.trader ? 0 : missing(e), stars: e.tame || e.trader ? 0 : e.stars, hp: e.trader ? 1 : e.hp / e.maxHp });
    }
    for (const p of builder.pieces) if ((p.id === 'chest' && p.label) || p.id === 'portal') { const dd = Math.hypot(p.x - P.pos.x, p.z - P.pos.z); if (dd < (p.id === 'portal' ? 18 : 9)) nearE.push({ pos: new V3(p.x, p.y + (p.id === 'portal' ? 3.8 : 1.3), p.z), name: (p.id === 'portal' ? '🌀 ' : '📦 ') + (p.label || 'Портал'), stars: 0, hp: null }); }
    for (const p of petGhosts.values()) if (p.g.visible && p.g.position.distanceTo(P.pos) < 28) nearE.push({ pos: p.g.position.clone().add(new V3(0, p.size * 1.9 + .4, 0)), name: `❤ ${p.name} · ${p.who}`, stars: 0, hp: p.hp, ally: true });
    if (game.netLabels) nearE.push(...game.netLabels());
    UI.labels(nearE, camera);
    UI.hud({
      lamp: st.owned.has('lamp') ? (st.equip.light ? 'on' : 'off') : null,
      hero: st.hero, heroNeed: heroNeed(st.hero.lvl), hp: P.hp, mh: maxHp(), st: P.st, ms: maxSt(), foods: st.foods, status: st.status, rested: st.status.rested, bless: st.flags.bless, swimming: P.swimming,
      day: st.day, t: st.t, night: isNight(), untilNight: isNight() ? 0 : untilNight(), yaw: cam.yaw, pos: P.pos, altars, discovered: st.discovered, bosses: st.bosses, graves: st.graves, spawn: st.spawn,
      marks: mapMarks(), dungeon: D ? { N: D.N, open: D.open, ox: D.ox, oz: D.oz, C: D.CELL, down: D.down, chests: D.chests.filter(c => !c.hidden).map(c => ({ x: c.x, z: c.z, done: !!(st.chests[c.id] && !Object.keys(st.chests[c.id]).length) })), exit: D.exit } : null,
      party: [...(game.netParty?.() || []), ...comps.map(c => ({ name: '🧔 ' + c.name, hp: c.hp / c.maxHp, order: ORDERS[c.order], hungry: c.hungry })), ...herdRow(), ...enemies.filter(e => e.tame && !e.remote && !(e.order === 'home' && e.def.shape !== 'wolf')).map(e => ({ name: (e.def.shape === 'wolf' ? '🐺 ' : '🐗 ') + e.petName, hp: e.hp / e.maxHp, order: petOrder(e) }))],
      season: SEASONS[season()][1], wx: (st.wx?.type || 'clear') === 'clear' ? '' : WEATHER[st.wx.type].i, comfort: st.comfortNow || 0, arrows: st.inv[arrowKind()] || 0, arrowFx: ARROW_FX[arrowKind()], arrowK: weapon().ranged && has(arrowKind()) ? arrowKind() : null, arrowsN: ARROWS.filter(k => has(k)).length, potions: st.inv.potion_heal || 0, healCd: st.status.healCd || 0, bombs: st.inv.bomb || 0, draw: weapon().ranged && P.draw > 0 ? clamp(P.draw / DRAW, 0, 1) : 0, daily: st.daily, hotbar: hotbar(), weapon: st.equip.weapon, power: st.activePower, powerCd: st.powerCd, biome: P.biome, exhausted: P.exhausted,
    });
  }

  // ---------- save ----------
  function serialize() {
    return Object.assign(slot, {
      v: 2, t: st.t, day: st.day, playTime: st.playTime, fresh: false, story: st.story, storyIntro: st.storyIntro,
      player: D ? { x: D.ret.x, y: D.ret.y, z: D.ret.z, hp: P.hp, st: P.st, yaw: cam.yaw } : { x: P.pos.x, y: P.pos.y, z: P.pos.z, hp: P.hp, st: P.st, yaw: cam.yaw },
      pins: st.pins, boats: boats.map(boatSnap), islSeen: [...st.islSeen], islVisited: [...st.islVisited], quest: st.quest, upg: st.upg, ach: [...st.ach], wx: st.wx, companions: comps.map(c => ({ name: c.name, hp: Math.round(c.hp), maxHp: c.maxHp, dmg: c.dmg, order: c.order, color: c.color })), compGraves: st.compGraves, daily: st.daily, pets: enemies.filter(e => e.tame).map(e => ({ type: e.type, x: e.order === 'home' ? e.home.x : (D ? D.ret.x : P.pos.x), z: e.order === 'home' ? e.home.z : (D ? D.ret.z : P.pos.z), hx: e.home.x, hz: e.home.z, name: e.petName, order: e.order, hp: Math.round(e.hp), fed: Math.round(e.fed || 0) })), cleared: [...st.cleared], waypoint: st.waypoint, ores: [...st.ores], flags: st.flags, stats: st.stats, chests: st.chests, sitesSeen: [...st.sitesSeen],
      inv: st.inv, owned: [...st.owned], equip: st.equip, foods: st.foods, bosses: [...st.bosses], powers: st.powers, activePower: st.activePower, powerCd: st.powerCd,
      rested: st.status.rested, foodlessT: st.foodlessT, spawn: st.spawn, graves: st.graves, skills: st.skills, hero: st.hero, talents: st.talents, tips: [...st.tips], explored: packBits(st.explored), discovered: [...st.discovered], victory: st.victory,
      planted: plantList(), ground: [...ground], removed: [...removed].filter(i => typeof i === 'number'), builds: builder.serialize(),
    });
  }
  function saveGame(auto) {
    if (slot.demo) return; // a demo world is for looking only: it must not appear among the saves
    if (st.dead) return false;
    try { saveSlot(serialize()); UI.toast(auto ? '💾 Автозбереження' : '💾 Гру збережено', auto ? 'dim' : 'gold'); return true; }
    catch (err) { UI.toast('Помилка збереження: ' + err.message); return false; }
  }

  // initial
  normalizeLines(); initCoopHooks();
  dressPlayer(P.obj, st.equip, EQUIP);
  if (!slot.player) { P.hp = maxHp(); P.st = maxSt(); }
  for (const pt of slot.pets || []) { const e = spawnEnemy(pt.type, pt.x + 1, pt.z + 1, { stars: 0 }); tameIt(e, true, pt.name, pt.hx ?? (pt.type === 'boar' ? pt.x : undefined), pt.hz ?? (pt.type === 'boar' ? pt.z : undefined)); if (pt.order) e.order = pt.order; e.fed = +pt.fed || 0; }
  if (slot.fresh && !tale?.goal()) setTimeout(() => tip('start'), 1500); // with a hearth on the shore the hint waits until it burns
  envFog.copy(bFog[0]);

  const game = {
    st, P, cam, builder, update, updateVisuals, onKey, onMouseDown, onMouseUp, onMouseMove, onWheel, saveGame, respawn, craft, craftMax: id => craftMax(RECIPES.find(r => r.id === id)), equip, eat, eatItem,
    canPay, hasStation, costStr, sun, sunLight: sun, diff, altars, isNight, maxHp, maxSt, keys, enemies,
    scenery, warmList: () => { const c = makeCampVisual(0, 0).g; scene.remove(c); c.position.set(0, 0, 0); return [c]; }, // things that turn up later in the game, for the warm-up behind the loading screen
    tale, knows, hiddenRecipes: () => hidden(5).length, learn, herd, sea, boats, nowGoal, shownEquip, hotbar, setOn, ways, homeSpot, toggleHome, readPlan, freshPlans, placeLoot, arrowKind, pickArrow, bombDmg, wild, siege, G_hurt: hurt, G_dmg: damageEnemy, G_dodge: () => { P.onGround = true; return dodge(new V3(1, 0, 0)); }, wallHit, giveLoot, spawnEnemy, foeStrength, missing, holds, homeNow, homeLack, raidPlan, dailyText: DAILY_TXT, strike, armor: () => armorOf(), runeOf, takeRune, breakRune, swapHand, comfortAt, season: () => SEASONS[season()], seasonAt: null, usePotion, throwBomb, shootArrow, startRaid, raidTick, raidHit, canSmash, raidBase, raid: () => raid, summonBoss, give, setPaused: v => { st.paused = v || !!NW.frozen; }, resync, goSolo, surfacePos: () => D ? D.ret : P.pos,
    // the window lost focus: keyup events never come, so the hero would run on forever
    releaseKeys: () => { for (const k in keys) keys[k] = false; P.blocking = false; P.work = null; closeRadial(false); }, world, explored: () => st.explored,
    islands, islSeen: () => st.islSeen, islVisited: () => st.islVisited, selectBlueprint, rgroup, closeRadial: () => closeRadial(false), ringOpen: () => !!radial, setWaypoint, setPin, delPin, pins: () => st.pins, pingMap, track, tracked: (id, up) => { const t = st.flags.track; return !!t && t.id === id && !!t.up === !!up; }, upgInfo, lineInfo, stepNeeds, scrap, scrapNo, upgrade, quickStack, scaleDt: dt => { if (hitStop > 0) { hitStop -= dt; return dt * .15; } return dt; }, achievements: () => ACHIEVEMENTS.map(a => ({ ...a, done: st.ach.has(a.id) })), stock, chestStockOn: () => nearChests().length > 0,
    _dbg: { tactics, noBoats: () => { boatRide = null; for (const b of boats.slice()) removeBoat(b); }, noBoss: () => { boss = null; zones.length = 0; UI.bossBar(null); }, addRumor, spawnChampion, spawnTrader, spawnCamp, spawnMeteor, spawnWanderer, comps, events, tameIt, arrows, get fishing() { return fishing; } },
    spendTalent: id => { if (st.hero.points <= 0 || st.talents[id] >= TALENT_MAX) return; st.talents[id]++; st.hero.points--; AU.sfx('craft'); UI.markDirty(); },
    net: NW, onNet, netPrime, worldSnapshot, netApplyEmpty, serialize, sites, enterDungeon, leaveDungeon, loadFloor, inDungeon: () => !!D, dungeon: () => D, checkQuest,
  };
  return game;
}
