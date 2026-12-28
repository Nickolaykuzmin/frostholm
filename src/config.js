// All game content lives here: biomes, items, recipes, building pieces, enemies, bosses, difficulty.

export const DAY_LEN = 720; // legacy
// weapon categories for the hotbar: only the best (or the equipped) item of each kind is shown
export const wcat = e => e.fishing ? 'rod' : e.ranged ? 'bow' : e.model === 'pick' ? 'pick' : e.model === 'axe' ? 'axe' : e.model === 'spear' ? 'spear' : e.model === 'club' ? 'club' : 'melee';
// How each kind of weapon fights. t: swing time, dmg: damage, reach (m), arc: how wide (lower = wider), poise: how fast it stuns, kb: push
export const WTYPE = {
  sword: { t: 1, dmg: 1, reach: 2.8, arc: .3, poise: 1, kb: 1, s: 'Швидкий', d: 'швидкий, серія з трьох ударів' },
  axe: { t: 1.3, dmg: 1.3, reach: 2.9, arc: -.1, poise: 1.2, kb: 1.2, s: 'Повільна, широка', d: 'повільна, дістає кількох одразу' },
  club: { t: 1.15, dmg: 1, reach: 2.7, arc: .3, poise: 2.4, kb: 1.8, s: 'Оглушує', d: 'швидко оглушує й відкидає' },
  spear: { t: .95, dmg: .92, reach: 4.3, arc: .8, poise: .8, kb: .8, s: 'Б\'є здалеку', d: 'довгий укол, тримає ворога на відстані' },
};
export const wtype = e => WTYPE[e.model] || WTYPE.sword;
export const WCAT = { melee: { n: 'Меч', i: '⚔️' }, spear: { n: 'Спис', i: '🔱' }, club: { n: 'Булава', i: '🔨' }, axe: { n: 'Сокира', i: '🪓' }, pick: { n: 'Кайло', i: '⛏️' }, bow: { n: 'Лук', i: '🏹' }, rod: { n: 'Вудка', i: '🎣' } };
export const wscore = e => wcat(e) === 'axe' ? e.chop * 100 + e.dmg : wcat(e) === 'pick' ? e.mine * 100 + e.dmg : e.dmg;
// Gear lines: one item per line that is re-forged to the next tier (older tiers leave the inventory).
export const LINES = {
  pick: { n: 'Кайло', ids: ['pick1', 'pick2', 'pick3', 'pick4'], what: ['камінь і мідь', 'залізо', 'срібло й кристали', 'обсидіан'] },
  axe: { n: 'Сокира', ids: ['axe', 'axe_cu', 'axe_fe'] },
  club: { n: 'Булава', ids: ['club', 'club_stone', 'club_fe', 'club_ag', 'club_ob'] },
  spear: { n: 'Спис', ids: ['spear', 'spear_cu', 'spear_fe', 'spear_ag', 'spear_ob'] },
  sword: { n: 'Меч', ids: ['sword_cu', 'sword_fe', 'sword_ag', 'sword_ob'] },
  bow: { n: 'Лук', ids: ['bow', 'bow_fe', 'bow_ag', 'bow_ob'] },
  shield: { n: 'Щит', ids: ['shield_wood', 'shield_cu', 'shield_fe', 'shield_ag'] },
  armor: { n: 'Броня', ids: ['armor_lea', 'armor_cu', 'armor_fe', 'armor_ag', 'armor_au'] },
  boots: { n: 'Взуття', ids: ['boots_lea', 'boots_fur', 'boots_fe', 'boots_ag'] },
  armor_b: { n: 'Кістяна броня', ids: ['armor_bone', 'armor_bone2', 'armor_bone3', 'armor_bone4'] },
  boots_b: { n: 'Кістяне взуття', ids: ['boots_bone', 'boots_bone2', 'boots_bone3', 'boots_bone4'] },
  armor_h: { n: 'Куртка мисливця', ids: ['armor_hunt', 'armor_hunt2', 'armor_hunt3', 'armor_hunt4'] },
  boots_h: { n: 'Взуття мисливця', ids: ['boots_hunt', 'boots_hunt2', 'boots_hunt3', 'boots_hunt4'] },
  amu_hp: { n: 'Амулет життя', ids: ['amu_hp1', 'amu_hp2', 'amu_hp3'] },
  amu_st: { n: 'Амулет дихання', ids: ['amu_st1', 'amu_st2', 'amu_st3'] },
  amu_dmg: { n: 'Амулет сили', ids: ['amu_dmg1', 'amu_dmg2', 'amu_dmg3'] },
};
// What one improvement (+1, +2, +3) gives. The numbers are chosen so that the next tier at +0 is never weaker than this one at +3.
// How far a weapon holds. Every land is tougher than the one before: what is a step too weak there does half the harm, two steps too weak it almost slips off.
// The step comes from the strength of the weapon itself, so finds take their place among forged things; tempering to +3 is worth one step.
export const gritOf = (e, L = 0) => (e.dmg < 12 ? 0 : e.dmg < 18 ? 1 : e.dmg < 26 ? 2 : e.dmg < 40 ? 3 : e.dmg < 55 ? 4 : 5) + (L >= 3 ? 1 : 0);
export const GRIP = [1, .5, .2, .1], GRIP_EASY = [1, .7, .45, .3]; // by the number of missing steps; the lands need 0, 1, 2, 3, 4
export const dmgAt = (e, L = 0) => Math.round(e.dmg * (1 + .12 * L));
export const armorAt = (e, L = 0) => e.armor ? e.armor + .03 * L : 0;
export const guardAt = (e, L = 0) => e?.guard ? e.guard + .003 * L : 0; // boots protect a little too
// Sets: armour and boots of one kind. They are only ever forged. full: both are worn; hard: both have been tempered to +3 once (every later piece is forged from one at +3, so it stays)
export const SETS = {
  guard: { n: 'Варта', ids: ['armor_cu', 'armor_fe', 'armor_ag', 'armor_au', 'boots_fur', 'boots_fe', 'boots_ag'], full: 'Удари тебе не відкидають', hard: 'Вчасний блок довше оглушує ворога й повертає вдвічі більше витривалості' },
  bone: { n: 'Мерці', ids: ['armor_bone', 'armor_bone2', 'armor_bone3', 'armor_bone4', 'boots_bone', 'boots_bone2', 'boots_bone3', 'boots_bone4'], full: 'Кожне вбивство повертає 5% здоров’я', hard: 'Коли здоров’я менше половини, шкода +12%' },
  hunt: { n: 'Мисливець', ids: ['armor_hunt', 'armor_hunt2', 'armor_hunt3', 'armor_hunt4', 'boots_hunt', 'boots_hunt2', 'boots_hunt3', 'boots_hunt4'], full: 'Стріли б’ють на 10% сильніше', hard: 'Перекид забирає на 40% менше витривалості' },
};
export const temperedOf = (id, L) => L >= 3 || (l => !!l && l.ids.filter(x => EQUIP[x].slot === EQUIP[id].slot).indexOf(id) > 0)(SETS[setOf(id)]);
export const setOf = id => Object.keys(SETS).find(k => SETS[k].ids.includes(id)) || null;
// boots that are learned together with the armour of their set
export const MATE = { boots_fur: 'armor_cu', boots_fe: 'armor_fe', boots_ag: 'armor_ag', boots_bone: 'armor_bone', boots_bone2: 'armor_bone2', boots_bone3: 'armor_bone3', boots_bone4: 'armor_bone4', boots_hunt: 'armor_hunt', boots_hunt2: 'armor_hunt2', boots_hunt3: 'armor_hunt3', boots_hunt4: 'armor_hunt4' };
export const blockAt = (e, L = 0) => Math.min(.97, e.block + (e.step || .03) * L);
export const speedAt = (e, L = 0) => e?.speed ? e.speed + .01 * L : 0; // boots: faster, and a run takes less stamina
export const amuAt = (e, L = 0) => e?.amt ? e.amt + e.step * L : 0;
const AMU_U = { hp: ['Здоров’я', ''], st: ['Витривалість', ''], dmg: ['Сила удару', '%'], luck: ['Більше зі скринь', '%'], anti: ['Слабша отрута', '%'] };
// the one number that matters for gear that is not a weapon: v value, p its sign, u its name
export const gearStat = (e, L = 0) => e.block ? { v: Math.round(blockAt(e, L) * 100), p: '%', u: 'Блок' } : e.armor ? { v: Math.round(armorAt(e, L) * 100), p: '%', u: 'Захист' } : e.speed ? { v: Math.round(speedAt(e, L) * 100), p: '%', u: 'Швидкість' } : e.amt ? { v: Math.round(amuAt(e, L) * (e.amt < 1 ? 100 : 1)), p: AMU_U[e.give][1], u: AMU_U[e.give][0] } : null;
export const chopAt = (e, L = 0) => e.chop > 1 ? e.chop + L / 3 : e.chop;
// A home grows with the road: the last tempering (+3) is done only at home, and better metal asks for a better one. The next metal comes from a thing at +3.
export const HOMES = [
  { n: 'Прихисток', need: 'Потрібен Прихисток', kinds: 0, opens: 'камінь і шкіру' }, { n: 'Дім', need: 'Потрібен Дім', kinds: 6, opens: 'мідь' },
  { n: 'Двір', need: 'Потрібен Двір', kinds: 9, opens: 'залізо' }, { n: 'Садиба', need: 'Потрібна Садиба', kinds: 13, opens: 'срібло й обсидіан' },
];
export const homeFor = id => { const e = EQUIP[id], l = lineOf(id); return Math.max(1, Math.min(4, e.dmg != null && !e.mine ? gritOf(e) : l ? l.tier + 1 : 2)); };
export const lineOf = id => { for (const k in LINES) { const i = LINES[k].ids.indexOf(id); if (i >= 0) return { key: k, line: LINES[k], tier: i }; } return null; };
// real-time length of daylight and of night (seconds); daylight runs slower than night
export const DAY_PRESETS = {
  short: { n: 'Коротка', d: 'день 8 хв, ніч 3 хв', day: 480, night: 180 },
  normal: { n: 'Звичайна', d: 'день 20 хв, ніч 6 хв', day: 1200, night: 360 },
  long: { n: 'Довга', d: 'день 30 хв, ніч 7 хв', day: 1800, night: 420 },
};

export const BIOMES = [
  { id: 0, name: 'Зелені Пагорби', tier: 1, ground: [.37, .426, .26], grass: [.48, .55, .316], grassDens: 1.0, fog: [.58, .69, .81], fogK: 1.0 },
  { id: 1, name: 'Сутінковий Бір', tier: 2, ground: [.226, .287, .214], grass: [.304, .406, .26], grassDens: .55, fog: [.45, .55, .5], fogK: 1.5 },
  { id: 2, name: 'Гнилі Топи', tier: 3, ground: [.2, .21, .12], grass: [.29, .35, .15], grassDens: .42, fog: [.42, .47, .38], fogK: 2.6, weather: 'rain' },
  { id: 3, name: 'Крижані Вершини', tier: 4, ground: [.46, .47, .45], grass: [.46, .52, .38], grassDens: .2, fog: [.85, .89, .95], fogK: 1.8, weather: 'snow', cold: true },
  { id: 4, name: 'Згарища', tier: 5, ground: [.24, .18, .15], grass: [.4, .2, .11], grassDens: .2, fog: [.66, .36, .24], fogK: 1.6, weather: 'ash' },
];

export const ITEMS = {
  rumor: { n: 'Чутка про вівтар', i: '🗣️' },
  wood: { n: 'Деревина', i: '🪵' }, stone: { n: 'Камінь', i: '🪨' }, berries: { n: 'Ягоди', i: '🫐' }, mushroom: { n: 'Гриби', i: '🍄' },
  meat: { n: "Сире м'ясо", i: '🥩' }, cooked: { n: "Смажене м'ясо", i: '🍖' }, stew: { n: 'Рагу', i: '🍲' }, leather: { n: 'Шкура', i: '🟫' },
  tusk: { n: 'Ікло кабана', i: '🦷' }, gland: { n: 'Павуча залоза', i: '🕸️' }, bone: { n: 'Кістка', i: '🦴' }, slime: { n: 'Есенція слизу', i: '🟢' },
  iceheart: { n: 'Крижане серце', i: '💠' }, totem: { n: 'Тотем', i: '🗿' }, copper: { n: 'Мідний злиток', i: '🟠' }, iron: { n: 'Залізний злиток', i: '⚙️' },
  copper_ore: { n: 'Мідна руда', i: '🟤' }, iron_ore: { n: 'Залізна руда', i: '⚫' }, silver_ore: { n: 'Срібна руда', i: '⚪' },
  silver: { n: 'Срібний злиток', i: '🥈' }, obsidian: { n: 'Обсидіан', i: '🔮' }, crystal: { n: 'Кристал', i: '💎' },
  gold_ore: { n: 'Золота руда', i: '🟡' }, gold: { n: 'Золотий злиток', i: '🥇' }, dust: { n: 'Рунний пил', i: '🧂' },
  coin: { n: 'Монети', i: '🪙' }, raft: { n: 'Пліт', i: '🛶' }, drakkar: { n: 'Драккар', i: '⛵' }, arrow: { n: 'Стріли', i: '🏹' }, fish: { n: 'Сира риба', i: '🐟' }, fish_cooked: { n: 'Смажена риба', i: '🍣' },
  hay: { n: 'Сіно', i: '🟡' }, tree_seeds: { n: 'Насіння дерева', i: '🌰' }, carrot_seeds: { n: 'Насіння моркви', i: '🌱' }, barley_seeds: { n: 'Зерно ячменю', i: '🌾' }, carrot: { n: 'Морква', i: '🥕' }, barley: { n: 'Ячмінь', i: '🌾' },
  bread: { n: 'Хліб', i: '🍞' }, carrot_soup: { n: 'Морквяна юшка', i: '🥘' }, mead: { n: 'Медовуха', i: '🍺' }, treasure_map: { n: 'Мапа скарбів', i: '🗺️' },
  skewer: { n: 'Шашлик', i: '🍢' }, soup: { n: 'Грибна юшка', i: '🥣' }, mors: { n: 'Ягідний морс', i: '🧃' },
  arrow_poison: { n: 'Отруйні стріли', i: '🏹' }, arrow_frost: { n: 'Морозні стріли', i: '🏹' }, arrow_fire: { n: 'Вогняні стріли', i: '🏹' }, bomb: { n: 'Слизова бомба', i: '💣' },
  potion_heal: { n: 'Цілюще зілля', i: '🧪', use: true }, potion_anti: { n: 'Протиотрута', i: '💚', use: true }, potion_warm: { n: 'Зігрівальний настій', i: '♨️', use: true },
  blueprint: { n: 'Креслення', i: '📜', use: true },
  plan1: { n: 'Рецепт: кістка', i: '🧾', use: true }, plan2: { n: 'Рецепт: мідь', i: '🧾', use: true }, plan3: { n: 'Рецепт: залізо', i: '🧾', use: true }, plan4: { n: 'Рецепт: срібло', i: '🧾', use: true }, plan5: { n: 'Рецепт: обсидіан і золото', i: '🧾', use: true },
  rune_bleed: { n: 'Руна крові', i: '🩸', use: true }, rune_frost: { n: 'Руна морозу', i: '❄️', use: true }, rune_poison: { n: 'Руна отрути', i: '☠️', use: true }, rune_fire: { n: 'Руна вогню', i: '🔥', use: true },
  web_ragout: { n: 'Павуче рагу', i: '🥘' }, bog_soup: { n: 'Болотна юшка', i: '🍲' }, peak_roast: { n: 'Печеня Вершин', i: '🍖' }, ash_feast: { n: 'Вогняний бенкет', i: '🍗' },
  tr1: { n: 'Трофей Пагорбів', i: '💀', use: true }, tr2: { n: 'Трофей Бору', i: '💀', use: true }, tr3: { n: 'Трофей Топей', i: '💀', use: true }, tr4: { n: 'Трофей Вершин', i: '💀', use: true }, tr5: { n: 'Трофей Згарищ', i: '💀', use: true },
  t1: { n: 'Громове ікло', i: '⚡' }, t2: { n: 'Шовкова корона', i: '👑' }, t3: { n: 'Око Гідри', i: '👁️' }, t4: { n: 'Корона Інею', i: '❄️' }, t5: { n: 'Корона Змія', i: '🔥' },
};

// The smelter: one ore and FUEL wood become one bar in SMELT_T of a day (about 25 s by day, and a whole load over a night's sleep).
export const SMELT = { copper_ore: 'copper', iron_ore: 'iron', silver_ore: 'silver', gold_ore: 'gold' }, SMELT_T = .01, SMELT_FUEL = 2, SMELT_CAP = { ore: 30, wood: 60 };

// where to get each item and what it is for (shown when hovering items)
// Trophies: what a strong foe of a land leaves behind. Studying one teaches the weak spots of that land's creatures for good.
export const LORE = { max: 5, dmg: .04 }, TROPHY_OF = ['Зелених Пагорбів', 'Сутінкового Бору', 'Гнилих Топей', 'Крижаних Вершин', 'Згарищ'];
const trophyInfo = k => [`Сильні вороги ${TROPHY_OF[k]}: ★★, ватажки, вартові багатих скарбів, Стражі курганів`, `Клацни, щоб вивчити: +4% шкоди звичайним ворогам ${TROPHY_OF[k]} назавжди, до +20%`];
export const ITEM_INFO = {
  tr1: trophyInfo(0), tr2: trophyInfo(1), tr3: trophyInfo(2), tr4: trophyInfo(3), tr5: trophyInfo(4),
  arrow_poison: ['Верстак: 10 стріл + 1 павуча залоза', 'Отруюють ворога на 5 секунд. Вибери в сумці або ще раз натисни номер лука'],
  arrow_fire: ['Верстак: 10 стріл + 1 шкура + 3 деревини', 'Підпалюють ворога. Добрі проти павуків, моховиків і льодових істот. Вибери в сумці або ще раз натисни номер лука'],
  arrow_frost: ['Верстак: 15 стріл + 1 крижане серце', 'Сповільнюють ворога. Вибери в сумці або ще раз натисни номер лука'],
  bomb: ['Верстак: есенція слизу + 4 камені = 3 бомби', 'X — кинути. Б’є всіх у радіусі 4 м, сильніше за важкий удар твоєї найкращої зброї. Трощить брами, гнізда й кам’яних ворогів, а босам шкодить менше'],
  potion_heal: ['Вогнище: 5 ягід + 2 гриби', 'C — випити: +45 здоров\'я, раз на 45 секунд'],
  potion_anti: ['Вогнище: павуча залоза + 2 гриби', 'Знімає отруту й захищає від неї 4 хвилини'],
  potion_warm: ['Вогнище: ікло кабана + 4 ягоди', 'Захищає від холоду 6 хвилин, навіть без плаща'],
  web_ragout: ['Вогнище: залоза, 2 м\'яса, 2 гриби = 2 порції', 'Страва Сутінкового Бору'], bog_soup: ['Вогнище: есенція слизу, 2 м\'яса, 2 гриби = 2 порції', 'Страва Гнилих Топей'],
  peak_roast: ['Вогнище: крижане серце, 3 м\'яса, 3 ягоди = 3 порції', 'Страва Крижаних Вершин'], ash_feast: ['Вогнище: тотем, 4 м\'яса, 2 ячменю = 3 порції', 'Найситніша страва островів'],
  raft: ['Верстак: 30 деревини + 4 шкури', 'Стань біля води з плотом і натисни E — спустити на воду. Пливе до інших островів'],
  drakkar: ['Кузня: 60 деревини, 8 заліза, 10 шкур', 'Швидкий корабель з вітрилом (Shift — підняти вітрило)'],
  coin: ['Скрині, вороги, щоденні завдання, табори ворогів', 'Крамниця: мандрівний торговець або торгова ятка (B → «Ремесло»). Товари, вишкіл, благословення, ремонт'],
  arrow: ['Верстак: 3 деревини + 1 камінь = 10 стріл; торговець', 'Постріли з лука'],
  fish: ['Риболовля вудкою біля води', 'Смаж на вогнищі'],
  fish_cooked: ['Вогнище: сира риба', 'Їжа'],
  blueprint: ['Скарби: руїни й великі скрині курганів', 'Клацни: відкриє рідкісний декор — люстру, картину, гобелен або стійку'],
  plan1: ['Скарби Зелених Пагорбів', 'Прочитай і вибери один із трьох рецептів'], plan2: ['Вепр; руїни, кургани й табори Сутінкового Бору', 'Прочитай і вибери один із трьох рецептів'], plan3: ['Королева; скарби Гнилих Топей', 'Прочитай і вибери один із трьох рецептів'], plan4: ['Гідра; скарби Крижаних Вершин', 'Прочитай і вибери один із трьох рецептів'], plan5: ['Ярл; скарби Згарищ', 'Прочитай і вибери один із трьох рецептів'],
  rune_bleed: ['Багаті й легендарні скарби', 'Візьми меч, спис, булаву, сокиру або лук у руки й клацни по руні: ворог стікатиме кров\'ю'], rune_frost: ['Багаті й легендарні скарби', 'Візьми меч, спис, булаву, сокиру або лук у руки й клацни по руні: удари сповільнюють'],
  rune_poison: ['Багаті й легендарні скарби', 'Візьми меч, спис, булаву, сокиру або лук у руки й клацни по руні: удари отруюють'], rune_fire: ['Багаті й легендарні скарби', 'Візьми меч, спис, булаву, сокиру або лук у руки й клацни по руні: удари підпалюють'],
  tree_seeds: ['Зрубай будь-яке дерево', 'Посади: тримай Q → «Двір» → «Саджанець». Виросте дерево тієї землі, де садиш'],
  carrot_seeds: ['Дика морква в Сутінковому Бору (E), торговець', 'Посади на грядці (E)'],
  barley_seeds: ['Дикий ячмінь у Зелених Пагорбах (E), торговець', 'Посади на грядці (E)'],
  hay: ['Очерет біля води (E) або верстак: 1 ячмінь = 4 сіна', 'Поклади в годівницю: ситі кабани вдвічі швидше дають м’ясо й шкуру'], carrot: ['Урожай із грядки', 'Їжа, морквяна юшка'], barley: ['Урожай із грядки', 'Хліб, медовуха'],
  bread: ['Вогнище: 3 ячменю', 'Ситна їжа на витривалість'], carrot_soup: ['Вогнище: 2 моркви + гриб', 'Ситна їжа'], mead: ['Вогнище: 2 ячменю + 3 ягоди', 'Їжа: дуже багато витривалості'],
  treasure_map: ['Торговець', 'Відкриває на карті найближчий незнайдений скарб чи курган (з\'являється одразу)'],
  wood: ['Гілки на землі (E), дерева — сокирою', 'Будівництво, верстак, зброя, вогнище'],
  stone: ['Камінці на землі (E), скелі — кайлом', 'Вогнище, сокира, кам\'яні будівлі, кузня'],
  berries: ['Кущі з ягодами (E) у Зелених Пагорбах', 'Їжа (F), морс, грибна юшка'],
  mushroom: ['Червоні гриби в траві та лісі (E)', 'Їжа (F), шашлик, юшка, рагу'],
  meat: ['Олені, кабани, вовки', 'Смаж на вогнищі (E біля вогню)'],
  cooked: ['Смаження м\'яса на вогнищі', 'Ситна їжа (F), рагу'],
  stew: ['Вогнище: смажене м\'ясо + гриби + ягоди', 'Найситніша їжа'],
  skewer: ['Вогнище: 2 м\'яса + гриб', 'Їжа: багато здоров\'я'],
  soup: ['Вогнище: 3 гриби + ягода', 'Їжа: витривалість'],
  mors: ['Вогнище: 4 ягоди', 'Їжа: багато витривалості'],
  leather: ['Олені, кабани, вовки; скрині', 'Броня, щит, ліжко, плащ'],
  tusk: ['Кабани в Зелених Пагорбах; скрині', '+2 і +3 для кам\'яних і шкіряних речей, підношення Вепру-Громовику (3 шт.)'],
  gland: ['Павуки в Сутінковому Бору', '+2 і +3 для мідних речей, підношення Королеві Павутини (4 шт.)'],
  bone: ['Кістяки й утопленики, підземелля', 'Набір «Мерці»: броня й чоботи, амулети'],
  slime: ['Слизні й жаби в Гнилих Топях', '+2 і +3 для залізних речей, підношення Гідрі Трясовини (4 шт.)'],
  iceheart: ['Сніжні големи в Крижаних Вершинах', '+2 і +3 для срібних речей, підношення Ярлу Інею (3 шт.)'],
  totem: ['Черепоголови й шамани в Згарищах', '+2 і +3 для обсидіанових речей, підношення Попелястому Змію'],
  copper_ore: ['Скелі з помаранчевими жилами в Сутінковому Бору (Кайло I)', 'Плавильня: 1 руда + 2 деревини = злиток'],
  iron_ore: ['Чорні скелі з іржавими жилами в Гнилих Топях (Кайло II)', 'Плавильня: 1 руда + 2 деревини = злиток'],
  silver_ore: ['Світлі скелі в Крижаних Вершинах (Кайло III)', 'Плавильня: 1 руда + 2 деревини = злиток'],
  gold_ore: ['Темні скелі із золотими жилами у Згарищах, найбільше на Вулканічному острові (Кайло IV)', 'Плавильня: 1 руда + 2 деревини = злиток'],
  gold: ['Плавильня: золота руда + 2 деревини', 'Золота броня й золоті амулети'],
  dust: ['Розбий зайву руну в сумці; скрині; торговець', '+2 і +3 для взуття й амулетів'],
  copper: ['Плавильня: мідна руда + 2 деревини; скрині, торговець', 'Кузня, мідні меч, сокира, щит, броня, Кайло II'],
  iron: ['Плавильня: залізна руда + 2 деревини; утопленики', 'Залізні меч, сокира, щит, броня, плащ, Кайло III'],
  silver: ['Плавильня: срібна руда + 2 деревини', 'Срібні меч і броня, Кайло IV'],
  crystal: ['Кристали в горах (Кайло III), сніжні големи', 'Срібний меч'],
  obsidian: ['Фіолетові скелі в Згарищах (Кайло IV), вогняні жуки', 'Обсидіановий клинок, підношення Змію'],
  t1: ['Трофей Вепра-Громовика', 'Кайло I на верстаку'], t2: ['Трофей Королеви Павутини', 'Кайло II в кузні'],
  t3: ['Трофей Гідри Трясовини', 'Кайло III в кузні'], t4: ['Трофей Ярла Інею', 'Кайло IV в кузні'], t5: ['Трофей Попелястого Змія', 'Перемога!'],
};
// Health of the best dish counts in full, of the second by half, of the third by a quarter (FOOD_K): a feast helps, but it does not make a giant. Stamina adds up in full.
export const FOOD_K = [1, .5, .25];
export const FOODS = {
  berries: { hp: 12, st: 20, dur: 300 },
  web_ragout: { hp: 42, st: 34, dur: 960 }, bog_soup: { hp: 50, st: 46, dur: 1020 }, peak_roast: { hp: 58, st: 44, dur: 1140 }, ash_feast: { hp: 66, st: 60, dur: 1200 },
  mushroom: { hp: 16, st: 14, dur: 360 },
  cooked: { hp: 30, st: 12, dur: 600 },
  stew: { hp: 36, st: 40, dur: 900 },
  skewer: { hp: 30, st: 18, dur: 720 },
  fish_cooked: { hp: 26, st: 26, dur: 660 },
  carrot: { hp: 10, st: 16, dur: 360 },
  bread: { hp: 28, st: 42, dur: 900 },
  carrot_soup: { hp: 32, st: 30, dur: 840 },
  mead: { hp: 12, st: 50, dur: 720 },
  soup: { hp: 20, st: 28, dur: 560 },
  mors: { hp: 8, st: 36, dur: 480 },
};

export const EQUIP = {
  fists: { n: 'Кулаки', i: '✊', slot: 'weapon', dmg: 6, chop: 1, mine: 0, model: null },
  club: { n: 'Дубина', i: '🏏', slot: 'weapon', dmg: 11, chop: 1, mine: 0, model: 'club' },
  axe: { n: "Кам'яна сокира", i: '🪓', slot: 'weapon', dmg: 13, chop: 3, mine: 0, model: 'axe' },
  club_stone: { n: "Кам'яна булава", i: '🔨', slot: 'weapon', dmg: 17, chop: 1, mine: 0, model: 'club', color: 0x8a8a86 },
  club_fe: { n: 'Залізний молот', i: '🔨', slot: 'weapon', dmg: 31, chop: 1, mine: 0, model: 'club', color: 0x9aa3ad },
  club_ag: { n: 'Срібний молот', i: '🔨', slot: 'weapon', dmg: 45, chop: 1, mine: 0, model: 'club', color: 0xeef4fa },
  club_ob: { n: 'Обсидіановий молот', i: '🔨', slot: 'weapon', dmg: 62, chop: 1, mine: 0, model: 'club', color: 0x6a2a9a },
  spear: { n: 'Кам\'яний спис', i: '🔱', slot: 'weapon', dmg: 13, chop: 1, mine: 0, model: 'spear', color: 0x8a8a86 },
  spear_cu: { n: 'Мідний спис', i: '🔱', slot: 'weapon', dmg: 22, chop: 1, mine: 0, model: 'spear', color: 0xd2783a },
  spear_fe: { n: 'Залізний спис', i: '🔱', slot: 'weapon', dmg: 34, chop: 1, mine: 0, model: 'spear', color: 0xa9b2bc },
  spear_ag: { n: 'Срібний спис', i: '🔱', slot: 'weapon', dmg: 48, chop: 1, mine: 0, model: 'spear', color: 0xeef4fa },
  spear_ob: { n: 'Обсидіановий спис', i: '🔱', slot: 'weapon', dmg: 66, chop: 1, mine: 0, model: 'spear', color: 0x6a2a9a },
  axe_cu: { n: 'Мідна сокира', i: '🪓', slot: 'weapon', dmg: 19, chop: 4, mine: 0, model: 'axe', color: 0xd2783a },
  axe_fe: { n: 'Залізна сокира', i: '🪓', slot: 'weapon', dmg: 26, chop: 5, mine: 0, model: 'axe', color: 0xa9b2bc },
  pick1: { n: 'Кайло I', i: '⛏️', slot: 'weapon', dmg: 9, chop: 1, mine: 1, model: 'pick', color: 0x8a8a86 },
  pick2: { n: 'Кайло II', i: '⛏️', slot: 'weapon', dmg: 12, chop: 1, mine: 2, model: 'pick', color: 0xd2783a },
  pick3: { n: 'Кайло III', i: '⛏️', slot: 'weapon', dmg: 16, chop: 1, mine: 3, model: 'pick', color: 0x9aa3ad },
  pick4: { n: 'Кайло IV', i: '⛏️', slot: 'weapon', dmg: 22, chop: 1, mine: 4, model: 'pick', color: 0xe8eef5 },
  sword_cu: { n: 'Мідний меч', i: '🗡️', slot: 'weapon', dmg: 22, chop: 1, mine: 0, model: 'sword', color: 0xd2783a },
  sword_fe: { n: 'Залізний меч', i: '⚔️', slot: 'weapon', dmg: 34, chop: 1, mine: 0, model: 'sword', color: 0xa9b2bc },
  sword_ag: { n: 'Срібний меч', i: '⚔️', slot: 'weapon', dmg: 48, chop: 1, mine: 0, model: 'sword', color: 0xeef4fa },
  sword_ob: { n: 'Обсидіановий клинок', i: '🗡️', slot: 'weapon', dmg: 66, chop: 1, mine: 0, model: 'sword', color: 0x6a2a9a },
  bow: { n: 'Мисливський лук', i: '🏹', slot: 'weapon', dmg: 16, chop: 1, mine: 0, model: 'bow', ranged: true },
  bow_fe: { n: 'Залізний лук', i: '🏹', slot: 'weapon', dmg: 30, chop: 1, mine: 0, model: 'bow', ranged: true, color: 0x6a6f76 },
  bow_ag: { n: 'Срібний лук', i: '🏹', slot: 'weapon', dmg: 42, chop: 1, mine: 0, model: 'bow', ranged: true, color: 0xe4ebf2 },
  bow_ob: { n: 'Обсидіановий лук', i: '🏹', slot: 'weapon', dmg: 58, chop: 1, mine: 0, model: 'bow', ranged: true, color: 0x6a2a9a },
  rod: { n: 'Вудка', i: '🎣', slot: 'weapon', dmg: 3, chop: 1, mine: 0, model: 'rod', fishing: true },
  axe_guard: { n: 'Сокира Стража', i: '🪓', slot: 'weapon', dmg: 21, chop: 4, mine: 0, model: 'axe', color: 0x7fd8ff, unique: 1 },
  sword_bone: { n: 'Кістяний меч', i: '🗡️', slot: 'weapon', dmg: 25, chop: 1, mine: 0, model: 'sword', color: 0xe8dcc0, unique: 2, fx: 'bleed' },
  sword_venom: { n: 'Отруйний клинок', i: '🗡️', slot: 'weapon', dmg: 38, chop: 1, mine: 0, model: 'sword', color: 0x7cff3a, unique: 3, fx: 'poison' },
  axe_frost: { n: 'Морозна сокира', i: '🪓', slot: 'weapon', dmg: 52, chop: 5, mine: 0, model: 'axe', color: 0xbfefff, unique: 4, fx: 'frost' },
  sword_flame: { n: "Полум'яний клинок", i: '🔥', slot: 'weapon', dmg: 72, chop: 1, mine: 0, model: 'sword', color: 0xff6a1a, unique: 5, fx: 'fire' },
  bow_spirit: { n: 'Лук Привида', i: '🏹', slot: 'weapon', dmg: 22, chop: 1, mine: 0, model: 'bow', ranged: true, color: 0xb8c8ff, unique: 'e1' },
  axe_drowned: { n: 'Сокира Глибин', i: '🪓', slot: 'weapon', dmg: 48, chop: 5, mine: 0, model: 'axe', color: 0x6affc8, unique: 'e3', fx: 'poison' },
  shield_moss: { n: 'Мохова тарча', i: '🛡️', slot: 'shield', block: .86, unique: 'e2' },
  cloak_wolf: { n: 'Плащ Ватажка', i: '🧥', slot: 'cloak', cold: true, armor: .08, unique: 'e4' },
  armor_ash: { n: 'Попеляста броня', i: '🦺', slot: 'armor', armor: .56, color: 0x4a2a1a, unique: 'e5' },
  shield_wood: { n: "Дерев'яний щит", i: '🛡️', slot: 'shield', block: .6 },
  shield_cu: { n: 'Мідний щит', i: '🛡️', slot: 'shield', block: .72 },
  shield_fe: { n: 'Залізний щит', i: '🛡️', slot: 'shield', block: .82 },
  shield_ag: { n: 'Срібний щит', i: '🛡️', slot: 'shield', block: .91, step: .02 },
  armor_lea: { n: 'Шкіряна броня', i: '🦺', slot: 'armor', armor: .12, color: 0x7a5a3a },
  armor_bone: { n: 'Кістяна броня', i: '🦴', slot: 'armor', armor: .18, color: 0xd8d0bc },
  armor_bone2: { n: 'Могильна броня', i: '🦴', slot: 'armor', armor: .29, color: 0xb9ae94 },
  armor_bone3: { n: 'Броня мерця', i: '🦴', slot: 'armor', armor: .4, color: 0xe6e2d4 },
  armor_bone4: { n: 'Броня Костяника', i: '🦴', slot: 'armor', armor: .51, color: 0x8d7f9c },
  armor_hunt: { n: 'Куртка ловця', i: '🦺', slot: 'armor', armor: .15, color: 0x5f6a3a },
  armor_hunt2: { n: 'Куртка слідопита', i: '🦺', slot: 'armor', armor: .25, color: 0x3f5a44 },
  armor_hunt3: { n: 'Куртка єгеря', i: '🦺', slot: 'armor', armor: .35, color: 0x6f8794 },
  armor_hunt4: { n: 'Куртка Дикого Лову', i: '🦺', slot: 'armor', armor: .45, color: 0x54304a },
  armor_cu: { n: 'Мідна броня', i: '🦺', slot: 'armor', armor: .22, color: 0xb86a3a },
  armor_fe: { n: 'Залізна броня', i: '🦺', slot: 'armor', armor: .34, color: 0x8a9298 },
  armor_ag: { n: 'Срібна броня', i: '🦺', slot: 'armor', armor: .46, color: 0xd8e0ea },
  armor_au: { n: 'Золота броня', i: '🦺', slot: 'armor', armor: .57, color: 0xd9a63a },
  // boots: warm = the part of the harm of cold they keep away
  boots_lea: { n: 'Шкіряні чоботи', i: '🥾', slot: 'boots', speed: .03, guard: .02, color: 0x6e4a2c },
  boots_fur: { n: 'Хутряні чоботи', i: '🥾', slot: 'boots', speed: .06, guard: .03, warm: .5, color: 0x8a745c },
  boots_fe: { n: 'Залізні чоботи', i: '🥾', slot: 'boots', speed: .09, guard: .045, warm: .5, color: 0x8a9298 },
  boots_ag: { n: 'Срібні чоботи', i: '🥾', slot: 'boots', speed: .12, guard: .06, warm: .75, color: 0xd8e0ea },
  boots_bone: { n: 'Кістяні чоботи', i: '🥾', slot: 'boots', speed: .02, guard: .02, color: 0xd8d0bc },
  boots_bone2: { n: 'Могильні чоботи', i: '🥾', slot: 'boots', speed: .05, guard: .035, warm: .5, color: 0xb9ae94 },
  boots_bone3: { n: 'Чоботи мерця', i: '🥾', slot: 'boots', speed: .08, guard: .045, warm: .75, color: 0xe6e2d4 },
  boots_bone4: { n: 'Чоботи Костяника', i: '🥾', slot: 'boots', speed: .11, guard: .06, warm: .75, color: 0x8d7f9c },
  boots_hunt: { n: 'Чоботи ловця', i: '🥾', slot: 'boots', speed: .05, guard: .015, warm: .5, color: 0x5f5a36 },
  boots_hunt2: { n: 'Чоботи слідопита', i: '🥾', slot: 'boots', speed: .08, guard: .025, warm: .5, color: 0x3f5044 },
  boots_hunt3: { n: 'Чоботи єгеря', i: '🥾', slot: 'boots', speed: .11, guard: .035, warm: .75, color: 0x6f8794 },
  boots_hunt4: { n: 'Чоботи Дикого Лову', i: '🥾', slot: 'boots', speed: .14, guard: .05, warm: .75, color: 0x54304a },
  // amulets: give = what it makes stronger
  amu_hp1: { n: 'Кістяний амулет життя', i: '📿', slot: 'amulet', give: 'hp', amt: 6, step: 2, color: 0xddcfae },
  amu_hp2: { n: 'Срібний амулет життя', i: '📿', slot: 'amulet', give: 'hp', amt: 12, step: 2, color: 0xd8e0ea },
  amu_hp3: { n: 'Золотий амулет життя', i: '📿', slot: 'amulet', give: 'hp', amt: 18, step: 2, color: 0xd9a63a },
  amu_st1: { n: 'Кістяний амулет дихання', i: '📿', slot: 'amulet', give: 'st', amt: 9, step: 3, color: 0xddcfae },
  amu_st2: { n: 'Срібний амулет дихання', i: '📿', slot: 'amulet', give: 'st', amt: 18, step: 3, color: 0xd8e0ea },
  amu_st3: { n: 'Золотий амулет дихання', i: '📿', slot: 'amulet', give: 'st', amt: 27, step: 3, color: 0xd9a63a },
  amu_dmg1: { n: 'Кістяний амулет сили', i: '📿', slot: 'amulet', give: 'dmg', amt: .04, step: .01, color: 0xddcfae },
  amu_dmg2: { n: 'Срібний амулет сили', i: '📿', slot: 'amulet', give: 'dmg', amt: .07, step: .01, color: 0xd8e0ea },
  amu_dmg3: { n: 'Золотий амулет сили', i: '📿', slot: 'amulet', give: 'dmg', amt: .1, step: .01, color: 0xd9a63a },
  // from the lords of the islands (i1-i4) and the secret places (u1-u5): one of each, never forged
  amu_luck: { n: 'Амулет Капітана', i: '📿', slot: 'amulet', give: 'luck', amt: .3, step: .1, color: 0xe0b040, unique: 'i1' },
  amu_anti: { n: 'Амулет Матері Боліт', i: '📿', slot: 'amulet', give: 'anti', amt: .5, step: .1, color: 0x7fae4a, unique: 'i2' },
  boots_ice: { n: 'Чоботи Велета', i: '🥾', slot: 'boots', speed: .1, guard: .05, warm: .75, firm: true, color: 0xbfe6ff, unique: 'i3' },
  club_volcano: { n: 'Серце Вулкана', i: '🔨', slot: 'weapon', dmg: 60, chop: 1, mine: 0, model: 'club', color: 0xff6a1a, unique: 'i4', fx: 'fire' },
  cloak_wind: { n: 'Плащ Чотирьох Вітрів', i: '🧥', slot: 'cloak', cold: true, speed: .04, unique: 'u1' },
  spear_whisper: { n: 'Спис Шепоту', i: '🔱', slot: 'weapon', dmg: 27, chop: 1, mine: 0, model: 'spear', color: 0xc8a4ff, unique: 'u2', fx: 'bleed' },
  club_tide: { n: 'Молот Припливу', i: '🔨', slot: 'weapon', dmg: 36, chop: 1, mine: 0, model: 'club', color: 0x4aa08a, unique: 'u3', fx: 'poison' },
  bow_mirror: { n: 'Дзеркальний лук', i: '🏹', slot: 'weapon', dmg: 44, chop: 1, mine: 0, model: 'bow', ranged: true, color: 0xcff4ff, unique: 'u4', fx: 'frost' },
  shield_fort: { n: 'Щит Твердині', i: '🛡️', slot: 'shield', block: .92, step: .015, nofire: true, color: 0x6a4a8a, unique: 'f5' },
  axe_giant: { n: 'Сокира Велетнів', i: '🪓', slot: 'weapon', dmg: 58, chop: 6, mine: 0, model: 'axe', color: 0xb0502a, unique: 'u5', fx: 'bleed' },
  cloak: { n: 'Хутряний плащ', i: '🧥', slot: 'cloak', cold: true },
  lamp: { n: 'Ручний ліхтар', i: '🏮', slot: 'light', light: true }, // held in the left hand: the shield is put away while it burns
};

export const RUNE_DUST = 4; // from one broken rune
// runes: a lasting effect on a weapon. need: bosses beaten before the trader sells it
export const RUNES = {
  bleed: { n: 'Руна крові', i: '🩸', d: 'Кровотеча', need: 0 }, frost: { n: 'Руна морозу', i: '❄️', d: 'Сповільнює', need: 3 },
  poison: { n: 'Руна отрути', i: '☠️', d: 'Отрута', need: 2 }, fire: { n: 'Руна вогню', i: '🔥', d: 'Підпалює', need: 1 },
};
// gear inside a chest: "sword_fe", improved "sword_fe+2", with a rune "sword_fe+2~fire"
export const gearOf = key => { const [a, r] = String(key).split('~'), [id, l] = a.split('+'); return EQUIP[id] && !ITEMS[id] ? { id, L: Math.max(0, Math.min(3, +l || 0)), fx: RUNES[r] ? r : null, def: EQUIP[id] } : null; };
export const gearKey = (id, L, fx) => id + (L ? '+' + L : '') + (fx ? '~' + fx : '');
export const runeable = id => { const e = EQUIP[id]; return !!e && e.slot === 'weapon' && !e.fx && !e.fishing && ['sword', 'axe', 'club', 'spear', 'bow'].includes(e.model); };

// Taking gear apart gives back half of its materials and half of what its improvements took. Boss trophies stay spent.
// +2 and +3 also take trophies of the foes who live where the metal comes from (1 and 2 of them).
const TROPHY = ['tusk', 'gland', 'slime', 'iceheart', 'totem'];
const metalTier = id => { const u = EQUIP[id].unique, c = RECIPES.find(x => x.id === id)?.cost || {}; return u ? +String(u).replace(/\D/g, '') - (/^i/.test(u) ? 0 : 1) : c.obsidian || c.gold ? 4 : c.silver ? 3 : c.iron ? 2 : c.copper || c.bone ? 1 : 0; };
export const upgCost = (id, L) => { // what the step from +L to +(L+1) takes
  const base = RECIPES.find(x => x.id === id)?.cost || { iron: 3, coin: 20 }, cost = {};
  for (const k in base) if (!/^t\d$/.test(k)) cost[k] = Math.ceil(base[k] * .35 * (L + 1));
  if (['boots', 'amulet'].includes(EQUIP[id].slot)) { if (L) cost.dust = L; return cost; } // small things take rune dust instead of trophies
  if (L) { const t = TROPHY[metalTier(id)]; cost[t] = Math.max(cost[t] || 0, L); } return cost;
};
export const scrapOf = (id, L = 0) => {
  const sum = {}, out = {}, add = c => { for (const k in c) if (!/^t\d$/.test(k) && k !== 'coin') sum[k] = (sum[k] || 0) + c[k]; };
  add(RECIPES.find(x => x.id === id)?.cost || { iron: 3 }); for (let i = 0; i < L; i++) add(upgCost(id, i));
  for (const k in sum) if (sum[k] > 1) out[k] = Math.floor(sum[k] / 2); return out;
};

export const RECIPES = [
  { id: 'club', station: null, cost: { wood: 5 } },
  { id: 'axe', station: 'bench', cost: { wood: 5, stone: 4 } },
  { id: 'bow', station: 'bench', cost: { wood: 12, leather: 3 } },
  { id: 'lamp', station: 'bench', cost: { wood: 4, stone: 2, leather: 1 } },
  { id: 'raft', station: 'bench', cost: { wood: 30, leather: 4 }, item: true },
  { id: 'drakkar', station: 'forge', cost: { wood: 60, iron: 8, leather: 10 }, item: true },
  { id: 'arrow', station: 'bench', cost: { wood: 3, stone: 1 }, item: true, qty: 10 },
  { id: 'rod', station: 'bench', cost: { wood: 4, leather: 1 } },
  { id: 'bow_fe', station: 'forge', cost: { wood: 10, iron: 4, leather: 2 } },
  { id: 'club_stone', station: 'bench', cost: { wood: 4, stone: 6 } },
  { id: 'shield_wood', station: 'bench', cost: { wood: 8, leather: 2 } },
  { id: 'armor_bone', station: 'bench', cost: { bone: 6, leather: 2 } },
  { id: 'boots_bone', station: 'bench', cost: { bone: 5, leather: 3 } },
  { id: 'armor_bone2', station: 'forge', cost: { bone: 10, iron: 6, leather: 3 } },
  { id: 'boots_bone2', station: 'forge', cost: { bone: 6, iron: 3 } },
  { id: 'armor_bone3', station: 'forge', cost: { bone: 14, silver: 6 } },
  { id: 'boots_bone3', station: 'forge', cost: { bone: 8, silver: 4 } },
  { id: 'armor_bone4', station: 'forge', cost: { bone: 18, obsidian: 6, silver: 3 } },
  { id: 'boots_bone4', station: 'forge', cost: { bone: 10, obsidian: 4 } },
  { id: 'armor_hunt', station: 'forge', cost: { leather: 10, copper: 3 } },
  { id: 'boots_hunt', station: 'forge', cost: { leather: 6, copper: 2 } },
  { id: 'armor_hunt2', station: 'forge', cost: { leather: 12, iron: 4 } },
  { id: 'boots_hunt2', station: 'forge', cost: { leather: 8, iron: 3 } },
  { id: 'armor_hunt3', station: 'forge', cost: { leather: 14, silver: 5 } },
  { id: 'boots_hunt3', station: 'forge', cost: { leather: 9, silver: 3 } },
  { id: 'armor_hunt4', station: 'forge', cost: { leather: 16, obsidian: 5, silver: 2 } },
  { id: 'boots_hunt4', station: 'forge', cost: { leather: 10, obsidian: 3 } },
  { id: 'armor_lea', station: 'bench', cost: { leather: 6 } },
  { id: 'pick1', station: 'bench', cost: { wood: 6, stone: 4, t1: 1 } },
  { id: 'sword_cu', station: 'forge', cost: { copper: 8, wood: 2 } },
  { id: 'axe_cu', station: 'forge', cost: { copper: 6, wood: 3 } },
  { id: 'shield_cu', station: 'forge', cost: { copper: 6, wood: 4 } },
  { id: 'armor_cu', station: 'forge', cost: { copper: 12, leather: 4 } },
  { id: 'pick2', station: 'forge', cost: { copper: 8, wood: 2, t2: 1 } },
  { id: 'sword_fe', station: 'forge', cost: { iron: 10, wood: 2 } },
  { id: 'axe_fe', station: 'forge', cost: { iron: 8, wood: 3 } },
  { id: 'armor_fe', station: 'forge', cost: { iron: 14, leather: 4 } },
  { id: 'shield_fe', station: 'forge', cost: { iron: 6, wood: 6 } },
  { id: 'cloak', station: 'forge', cost: { leather: 8, iron: 2 } },
  { id: 'pick3', station: 'forge', cost: { iron: 8, wood: 2, t3: 1 } },
  { id: 'sword_ag', station: 'forge', cost: { silver: 10, crystal: 2 } },
  { id: 'armor_ag', station: 'forge', cost: { silver: 14, leather: 4 } },
  { id: 'pick4', station: 'forge', cost: { silver: 8, wood: 2, t4: 1 } },
  { id: 'sword_ob', station: 'forge', cost: { obsidian: 10, silver: 4 } },
  { id: 'bow_ag', station: 'forge', cost: { silver: 8, wood: 8, crystal: 1 } },
  { id: 'bow_ob', station: 'forge', cost: { obsidian: 8, silver: 4 } },
  { id: 'shield_ag', station: 'forge', cost: { silver: 8, leather: 4 } },
  { id: 'armor_au', station: 'forge', cost: { gold: 14, silver: 4, leather: 4 } },
  { id: 'boots_lea', station: 'bench', cost: { leather: 5 } },
  { id: 'boots_fur', station: 'forge', cost: { leather: 8, copper: 3 } },
  { id: 'boots_fe', station: 'forge', cost: { iron: 6, leather: 4 } },
  { id: 'boots_ag', station: 'forge', cost: { silver: 6, leather: 4 } },
  { id: 'amu_hp1', station: 'bench', cost: { bone: 6, berries: 6 } },
  { id: 'amu_st1', station: 'bench', cost: { bone: 6, mushroom: 4 } },
  { id: 'amu_dmg1', station: 'bench', cost: { bone: 6, tusk: 2 } },
  { id: 'amu_hp2', station: 'forge', cost: { silver: 5, berries: 10 } },
  { id: 'amu_st2', station: 'forge', cost: { silver: 5, mushroom: 8 } },
  { id: 'amu_dmg2', station: 'forge', cost: { silver: 5, crystal: 2 } },
  { id: 'amu_hp3', station: 'forge', cost: { gold: 5, crystal: 2 } },
  { id: 'amu_st3', station: 'forge', cost: { gold: 5, iceheart: 1 } },
  { id: 'amu_dmg3', station: 'forge', cost: { gold: 5, totem: 1 } },
  { id: 'spear', station: 'bench', cost: { wood: 6, stone: 3 } },
  { id: 'spear_cu', station: 'forge', cost: { copper: 6, wood: 5 } },
  { id: 'spear_fe', station: 'forge', cost: { iron: 8, wood: 5 } },
  { id: 'spear_ag', station: 'forge', cost: { silver: 8, crystal: 2 } },
  { id: 'spear_ob', station: 'forge', cost: { obsidian: 9, silver: 3 } },
  { id: 'club_fe', station: 'forge', cost: { iron: 10, wood: 4 } },
  { id: 'club_ag', station: 'forge', cost: { silver: 10, iceheart: 1 } },
  { id: 'club_ob', station: 'forge', cost: { obsidian: 10, totem: 1 } },
  { id: 'arrow_poison', station: 'bench', cost: { arrow: 10, gland: 1 }, item: true, qty: 10 },
  { id: 'arrow_fire', station: 'bench', cost: { arrow: 10, leather: 1, wood: 3 }, item: true, qty: 10 },
  { id: 'arrow_frost', station: 'bench', cost: { arrow: 15, iceheart: 1 }, item: true, qty: 15 },
  { id: 'hay', station: 'bench', cost: { barley: 1 }, item: true, qty: 4 },
  { id: 'bomb', station: 'bench', cost: { slime: 1, stone: 4 }, item: true, qty: 3 },
  { id: 'potion_heal', station: 'fire', cost: { berries: 5, mushroom: 2 }, item: true },
  { id: 'potion_anti', station: 'fire', cost: { gland: 1, mushroom: 2 }, item: true, qty: 2 },
  { id: 'potion_warm', station: 'fire', cost: { tusk: 1, berries: 4 }, item: true },
  { id: 'web_ragout', station: 'fire', cost: { gland: 1, meat: 2, mushroom: 2 }, item: true, qty: 2 },
  { id: 'bog_soup', station: 'fire', cost: { slime: 1, meat: 2, mushroom: 2 }, item: true, qty: 2 },
  { id: 'peak_roast', station: 'fire', cost: { iceheart: 1, meat: 3, berries: 3 }, item: true, qty: 3 },
  { id: 'ash_feast', station: 'fire', cost: { totem: 1, meat: 4, barley: 2 }, item: true, qty: 3 },
  { id: 'fish_cooked', station: 'fire', cost: { fish: 1 }, item: true },
  { id: 'bread', station: 'fire', cost: { barley: 3 }, item: true },
  { id: 'carrot_soup', station: 'fire', cost: { carrot: 2, mushroom: 1 }, item: true },
  { id: 'mead', station: 'fire', cost: { barley: 2, berries: 3 }, item: true },
  { id: 'skewer', station: 'fire', cost: { meat: 2, mushroom: 1 }, item: true },
  { id: 'soup', station: 'fire', cost: { mushroom: 3, berries: 1 }, item: true },
  { id: 'mors', station: 'fire', cost: { berries: 4 }, item: true },
  { id: 'stew', station: 'fire', cost: { cooked: 1, mushroom: 2, berries: 2 }, item: true },
];
// Which scroll teaches this recipe: 1 bone, 2 copper, 3 iron, 4 silver, 5 obsidian and gold; 0 = everybody knows it from the start.
// Pickaxes are opened by the trophies of bosses, food and supplies by nothing at all.
export const planTier = id => { const r = RECIPES.find(q => q.id === id), c = r?.cost; if (!c || EQUIP[id]?.mine || r.item && id !== 'drakkar') return 0; return c.obsidian || c.gold ? 5 : c.silver ? 4 : c.iron ? 3 : c.copper ? 2 : c.bone ? 1 : 0; };
export const STATION_NAMES = { bench: 'Верстак', forge: 'Кузня', fire: 'Вогнище або піч' };

// Building pieces. mat: wood/stone/prop. Stability: wood loses more horizontally, stone is strong vertically.
export const PIECES = [
  { id: 'bench', n: 'Верстак', cat: 'Ремесло', cost: { wood: 10 }, mat: 'prop', noBench: true },
  { id: 'fire', n: 'Вогнище', cat: 'Ремесло', cost: { wood: 4, stone: 3 }, mat: 'prop', noBench: true },
  { id: 'chest', n: 'Скриня', cat: 'Ремесло', cost: { wood: 10 }, mat: 'prop' },
  { id: 'stall', n: 'Торгова ятка', cat: 'Ремесло', cost: { wood: 20, leather: 4, coin: 40 }, mat: 'prop', hp: 120, d: 'Крамниця на базі: товари, вишкіл, благословення, ремонт і відкуп від набігу за монети' },
  { id: 'trough', n: 'Годівниця', cat: 'Двір', cost: { wood: 6 }, mat: 'prop', noBench: true, d: 'Поклади сіно: приручені кабани самі прийдуть їсти. Обгороди її парканом, і вони житимуть у загоні' },
  { id: 'garden', n: 'Грядка', cat: 'Ремесло', cost: { wood: 3, stone: 2 }, mat: 'prop', noBench: true },
  { id: 'tent', n: 'Похідний намет', cat: 'Ремесло', cost: { wood: 6, leather: 4 }, mat: 'prop', noBench: true, d: 'Дах і постіль у поході: сон, точка відродження, відпочинок' },
  { id: 'torch', n: 'Факел', cat: 'Ремесло', cost: { wood: 2 }, mat: 'prop' },
  { id: 'bed', n: 'Ліжко', cat: 'Ремесло', cost: { wood: 8 }, mat: 'prop' },
  { id: 'oven', n: 'Піч', cat: 'Ремесло', cost: { stone: 14, wood: 4 }, mat: 'prop' },
  { id: 'chimney', n: 'Димова шахта', cat: 'Ремесло', cost: { stone: 4 }, mat: 'prop' }, // stands on the stove, goes through floors and the roof
  { id: 'forge', n: 'Кузня', cat: 'Ремесло', cost: { stone: 12, wood: 6, copper: 4 }, mat: 'prop', req: 'b1' },
  { id: 'floor', n: 'Підлога', cat: 'Дерево', cost: { wood: 2 }, mat: 'wood' },
  { id: 'autoroof', n: 'Дах на всю хату', cat: 'Дерево', cost: {}, mat: 'wood', d: 'Наведи на стіну: дах із фронтонами стане на всю хату одразу, старі схили замінить' },
  { id: 'raise', n: 'Вищий поверх', cat: 'Дерево', cost: {}, mat: 'prop', d: 'Наведи на стіну: увесь поверх стане вищим, а все над ним підніметься' },
  { id: 'stonify', n: 'Покращити до каменю', cat: 'Дерево', cost: {}, mat: 'prop', req: 'b1', d: 'Дерев\'яна підлога, стіна, вікно чи стовп стає кам\'яним. Shift + клік — уся хата. Половина дерева повертається' },
  { id: 'level', n: 'Рівна земля', cat: 'Дерево', cost: {}, mat: 'prop', noBench: true, size: '4×4 м', d: 'Робить землю рівною на висоті твоїх ніг. Під підлогою й готовими хатами земля рівняється сама' },
  { id: 'wall', n: 'Стіна', cat: 'Дерево', cost: { wood: 2 }, mat: 'wood' },
  { id: 'halfwall', n: 'Низька стіна', cat: 'Дерево', cost: { wood: 1 }, mat: 'wood' },
  { id: 'window', n: 'Стіна з вікном', cat: 'Дерево', cost: { wood: 2 }, mat: 'wood' },
  { id: 'door', n: 'Двері', cat: 'Дерево', cost: { wood: 4 }, mat: 'wood' },
  { id: 'pillar', n: 'Стовп', cat: 'Дерево', cost: { wood: 1 }, mat: 'wood' },
  { id: 'beam', n: 'Балка', cat: 'Дерево', cost: { wood: 1 }, mat: 'wood' },
  { id: 'roof', n: 'Схил даху', cat: 'Дерево', cost: { wood: 2 }, mat: 'wood' },
  { id: 'gable', n: 'Фронтон', cat: 'Дерево', cost: { wood: 1 }, mat: 'wood' },
  { id: 'spire', n: 'Шпиль', cat: 'Дерево', cost: { wood: 8 }, mat: 'wood' },
  { id: 'stairs', n: 'Сходи', cat: 'Дерево', cost: { wood: 3 }, mat: 'wood' },
  { id: 'fence', n: 'Паркан', cat: 'Дерево', cost: { wood: 1 }, mat: 'wood' },
  { id: 'table', n: 'Стіл', cat: 'Дерево', cost: { wood: 4 }, mat: 'prop', d: 'Їжа за столом діє на чверть довше' },
  { id: 'stool', n: 'Табурет', cat: 'Дерево', cost: { wood: 2 }, mat: 'prop', d: '+1 до затишку' },
  { id: 'sapling', n: 'Саджанець', cat: 'Декор', cost: { tree_seeds: 1 }, mat: 'prop', noBench: true, d: 'Виросте в дерево за 2 дні' },
  { id: 'rug', n: 'Килим', cat: 'Декор', cost: { leather: 3 }, mat: 'prop' },
  { id: 'banner', n: 'Банер', cat: 'Декор', cost: { leather: 2, wood: 2 }, mat: 'prop' },
  { id: 'barrel', n: 'Бочка', cat: 'Декор', cost: { wood: 4 }, mat: 'prop', d: 'Варить медовуху: 4 ячменю й 4 ягоди, за пів дня 4 кухлі' },
  { id: 'shelf', n: 'Полиця', cat: 'Декор', cost: { wood: 3 }, mat: 'prop', d: 'Поруч із вогнищем дає на одне зілля більше' },
  { id: 'lantern', n: 'Ліхтар', cat: 'Декор', cost: { wood: 2, copper: 1 }, mat: 'prop' },
  { id: 'brazier', n: 'Жаровня', cat: 'Декор', cost: { stone: 4, copper: 2 }, mat: 'prop' },
  { id: 'dragon', n: 'Голова дракона', cat: 'Декор', cost: { wood: 5 }, mat: 'prop' },
  { id: 'sails', n: 'Крила млина', cat: 'Декор', cost: { wood: 8, leather: 2 }, mat: 'prop' },
  { id: 'trophy', n: 'Трофей на стіну', cat: 'Декор', cost: { tusk: 1, wood: 2 }, mat: 'prop', d: 'Після відпочинку вдома +2% шкоди за кожен, до 6%' },
  { id: 'smelter', n: 'Плавильня', cat: 'Ремесло', cost: { stone: 20, wood: 6 }, mat: 'prop', hp: 200, req: 'b1', d: 'Топить руду на злитки: 1 руда й 2 деревини. Працює, навіть коли вас немає поруч' },
  // furniture and decor; bp: opened by a blueprint (📜) from treasure
  { id: 'lavka', n: 'Лава', cat: 'Меблі', cost: { wood: 4 }, mat: 'prop', d: '+1 до затишку' },
  { id: 'armchair', n: 'Крісло', cat: 'Меблі', cost: { wood: 6, leather: 3 }, mat: 'prop', d: '+1 до затишку' },
  { id: 'wardrobe', n: 'Шафа', cat: 'Меблі', cost: { wood: 14 }, mat: 'prop', d: '+1 до затишку' },
  { id: 'bookshelf', n: 'Книжкова полиця', cat: 'Меблі', cost: { wood: 10, leather: 2 }, mat: 'prop', d: '+1 до затишку' },
  { id: 'wstand', n: 'Стійка для зброї', cat: 'Меблі', cost: { wood: 6, copper: 2 }, mat: 'prop', bp: true, d: 'E — поставити зброю з рук або взяти її' },
  { id: 'astand', n: 'Стійка для броні', cat: 'Меблі', cost: { wood: 6, leather: 2 }, mat: 'prop', bp: true, d: 'E — повісити свою броню або взяти її' },
  { id: 'candles', n: 'Свічки', cat: 'Затишок', cost: { leather: 1 }, mat: 'prop', d: 'Маленькі: стають і на стіл, і на полицю' },
  { id: 'candlestick', n: 'Підсвічник', cat: 'Затишок', cost: { copper: 2, leather: 1 }, mat: 'prop', d: 'Світить, +1 до затишку' },
  { id: 'vase', n: 'Ваза з квітами', cat: 'Затишок', cost: { stone: 3 }, mat: 'prop', d: 'Стає і на стіл. +1 до затишку' },
  { id: 'hide', n: 'Шкура на підлогу', cat: 'Затишок', cost: { leather: 4 }, mat: 'prop', d: '+1 до затишку' },
  { id: 'chandelier', n: 'Люстра', cat: 'Затишок', cost: { copper: 6, wood: 4, leather: 2 }, mat: 'prop', bp: true, d: 'Висить під стелею й освітлює всю кімнату' },
  { id: 'painting', n: 'Картина', cat: 'Затишок', cost: { wood: 3, berries: 4, leather: 1 }, mat: 'prop', bp: true, d: 'Наведи на стіну. На новому місці — інший краєвид' },
  { id: 'tapestry', n: 'Гобелен', cat: 'Затишок', cost: { leather: 4, copper: 1 }, mat: 'prop', bp: true, d: 'Наведи на стіну. +1 до затишку' },
  { id: 'portal', n: 'Портальний камінь', cat: 'Ремесло', cost: { stone: 15, copper: 4, wood: 6 }, mat: 'prop', req: 'b1' },
  { id: 'hut', n: 'Хатина', cat: 'Креслення', cost: {}, mat: 'prop', prefab: true, icon: '🛖', size: '4×4 м', d: 'Найменший будиночок: двері, вікно, дах. Влазять ліжко й скриня.' },
  { id: 'camp', n: 'Табір', cat: 'Креслення', cost: {}, mat: 'prop', prefab: true, icon: '🔥', size: '5×5 м', d: 'Вогнище, стіл, табурети, скриня й факели — швидкий привал.' },
  { id: 'workshop', n: 'Майстерня', cat: 'Креслення', cost: {}, mat: 'prop', prefab: true, icon: '🔨', size: '4×4 м', d: 'Навіс на стовпах з верстаком, вогнищем і скринею.' },
  { id: 'house6', n: 'Хата', cat: 'Креслення', cost: {}, mat: 'prop', prefab: true, icon: '🏠', size: '6×6 м', d: 'Простора хата з дверима посередині та вікнами.' },
  { id: 'house6f', n: 'Обжита хата', cat: 'Креслення', cost: {}, mat: 'prop', prefab: true, icon: '🏡', size: '6×6 м', d: 'Хата з ліжком, скринею, столом, табуретами й вогнищем усередині.' },
  { id: 'house2', n: 'Двоповерховий дім', cat: 'Креслення', cost: {}, mat: 'prop', prefab: true, icon: '🏘️', size: '6×6 м', d: 'Два поверхи, сходи всередині.' },
  { id: 'manor', n: 'Велика садиба', cat: 'Креслення', cost: {}, mat: 'prop', prefab: true, icon: '🏡', size: '8×10 м', d: 'Двоповерхова оселя з просторими кімнатами, спальнею та освітленням.' },
  { id: 'longhouse', n: 'Довгий дім', cat: 'Креслення', cost: {}, mat: 'prop', prefab: true, icon: '🏚️', size: '6×10 м', d: 'Класичний довгий дім для великої бази.' },
  { id: 'greathall', n: 'Великий зал', cat: 'Креслення', cost: {}, mat: 'prop', prefab: true, icon: '🏛️', size: '10×14 м', d: 'Величезний зал для всього клану.' },
  { id: 'tower', n: 'Сторожова вежа', cat: 'Креслення', cost: {}, mat: 'prop', prefab: true, icon: '🗼', size: '4×4 м', d: 'Поміст на висоті 2 м зі сходами, парканом і дахом.' },
  { id: 'barn', n: 'Повітка з парканом', cat: 'Креслення', cost: {}, mat: 'prop', prefab: true, icon: '🐖', size: '10×12 м', d: 'Навіс і огороджене подвір\'я з воротами.' },
  { id: 'palisade', n: 'Частокіл', cat: 'Креслення', cost: {}, mat: 'prop', prefab: true, icon: '🧱', size: '12×12 м', d: 'Стіна навколо бази з дверима — захист від набігів.' },
  { id: 'mill', n: 'Вітряк', cat: 'Креслення', cost: {}, mat: 'prop', prefab: true, icon: '🌬️', size: '4×4 м', d: 'Вежа зі шпилем і крилами, що крутяться. Два поверхи.' },
  { id: 'church', n: 'Ставова церква', cat: 'Креслення', cost: {}, mat: 'prop', prefab: true, icon: '⛪', size: '8×8 м', d: 'Багатоярусні дахи, високий неф, шпиль і голови драконів.' },
  { id: 'fort', n: 'Форт', cat: 'Креслення', cost: {}, mat: 'prop', prefab: true, icon: '🏕️', size: '12×12 м', d: 'Міцний частокіл і брама, дві вежі з вартовими лучниками, вогняні ями, кілки, дзвін та рунний оберіг.' },
  { id: 'jarl', n: 'Дім ярла', cat: 'Креслення', cost: {}, mat: 'prop', prefab: true, icon: '🐉', size: '8×16 м', d: 'Медова зала з ґанком, драконами на даху, довгими столами й вогнищами.' },
  { id: 'smithy', n: 'Кузня майстра', cat: 'Креслення', cost: {}, mat: 'prop', prefab: true, req: 'b1', icon: '⚒️', size: '6×4 м', d: 'Кам\'яна майстерня з кузнею, верстаком і скринею.' },
  { id: 'tavern', n: 'Таверна', cat: 'Креслення', cost: {}, mat: 'prop', prefab: true, req: 'b1', icon: '🍺', size: '8×10 м', d: 'Кам\'яний низ, дерев\'яний верх, балкон, столи, бочки й ліжка.' },
  { id: 'keep', n: 'Донжон', cat: 'Креслення', cost: {}, mat: 'prop', prefab: true, req: 'b1', icon: '🗼', size: '6×6 м', d: 'Кам\'яна вежа на два поверхи з терасою, зубцями й шпилем.' },
  { id: 'stonehouse', n: "Кам'яний дім", cat: 'Креслення', cost: {}, mat: 'prop', prefab: true, req: 'b1', icon: '🏰', size: '6×6 м', d: 'Міцні кам\'яні стіни, дерев\'яний дах.' },
  { id: 'castle', n: 'Замок', cat: 'Креслення', cost: {}, mat: 'prop', prefab: true, req: 'b1', icon: '🏰', size: '16×16 м', d: 'Мури із зубцями й подвійна брама, чотири башти зі шпилями та донжон із дзвіницею.' },
  { id: 'beacon', n: 'Маяк Ейра', cat: 'Декор', cost: { stone: 40, obsidian: 6, t5: 1 }, mat: 'prop', hp: 900, req: 'b5', d: 'Горить після перемоги над Змієм. Поруч здоров\'я відновлюється швидше, а біля вівтарів відкриваються Виклики ★' },
  { id: 'spikes', n: 'Кілки', cat: 'Оборона', cost: { wood: 4 }, mat: 'prop', d: 'Ранять ворогів, що лізуть крізь них' },
  { id: 'bell', n: 'Сигнальний дзвін', cat: 'Оборона', cost: { wood: 4, stone: 2 }, mat: 'prop', d: 'Дзвонить, коли вороги підходять до бази' },
  { id: 'ballista', n: 'Баліста', cat: 'Оборона', cost: { wood: 16, copper: 4 }, mat: 'prop', hp: 160, req: 'b1', d: 'Сама стріляє у ворогів до 26 м, б\'є сильно' },
  { id: 'stakewall', n: 'Частокіл', cat: 'Оборона', cost: { wood: 3 }, mat: 'wood', hp: 260, d: 'Стіна з колод: утричі міцніша за звичайну' },
  { id: 'gate', n: 'Укріплена брама', cat: 'Оборона', cost: { wood: 6, stone: 2 }, mat: 'wood', hp: 280, d: 'Міцні двері для частоколу' },
  { id: 'archer', n: 'Вартовий лучник', cat: 'Оборона', cost: { wood: 10, leather: 2 }, mat: 'prop', hp: 120, d: 'Сам стріляє у ворогів до 20 м' },
  { id: 'firepit', n: 'Вогняна яма', cat: 'Оборона', cost: { wood: 5, stone: 5 }, mat: 'prop', hp: 200, d: 'Палить і сповільнює ворогів, що йдуть крізь неї' },
  { id: 'ward', n: 'Рунний оберіг', cat: 'Оборона', cost: { stone: 12, wood: 4 }, mat: 'prop', hp: 200, d: 'Будівлі в межах 14 м отримують на 40% менше шкоди й самі лагодяться' },
  { id: 'sfloor', n: "Кам'яна підлога", cat: 'Камінь', cost: { stone: 4 }, mat: 'stone', req: 'b1' },
  { id: 'swall', n: "Кам'яна стіна", cat: 'Камінь', cost: { stone: 5 }, mat: 'stone', req: 'b1' },
  { id: 'sbase', n: 'Фундамент', cat: 'Камінь', cost: {}, mat: 'stone', hidden: true }, // only placed by blueprints on slopes
  { id: 'swindow', n: 'Бійниця', cat: 'Камінь', cost: { stone: 5 }, mat: 'stone', req: 'b1' },
  { id: 'merlon', n: 'Зубці', cat: 'Камінь', cost: { stone: 3 }, mat: 'stone', req: 'b1' },
  { id: 'spillar', n: "Кам'яна колона", cat: 'Камінь', cost: { stone: 3 }, mat: 'stone', req: 'b1' },
];
// ---------- character progression ----------
// skills grow from use (level 1–100); every skill level also gives hero XP
export const SKILLS = {
  combat: { n: 'Бій', i: '⚔️', d: '+0,5% шкоди за рівень' },
  wood: { n: 'Рубання', i: '🪓', d: '+1% сили рубання за рівень' },
  mine: { n: 'Добування', i: '⛏️', d: '+1% сили кайла за рівень' },
  block: { n: 'Блок', i: '🛡️', d: 'блок забирає менше витривалості' },
  run: { n: 'Біг', i: '🏃', d: 'біг швидший і менш втомливий' },
  swim: { n: 'Плавання', i: '🏊', d: 'плавання менш втомливе' },
  jump: { n: 'Стрибки', i: '🦘', d: 'вищі стрибки' },
  build: { n: 'Будівництво', i: '🔨', d: 'деталі міцніші' },
};
// talents bought with points from hero levels (max 10 each)
export const TALENTS = {
  str: { n: 'Сила', i: '💪', d: '+4% шкоди' },
  hp: { n: 'Здоров\'я', i: '❤️', d: '+5 макс. здоров\'я' },
  st: { n: 'Витривалість', i: '⚡', d: '+6 макс. витривалості' },
  agi: { n: 'Спритність', i: '🌀', d: '−4% витрат витривалості' },
  gath: { n: 'Збиральник', i: '🎒', d: '+8% шанс подвійних ресурсів' },
  arm: { n: 'Загартування', i: '🪨', d: '−3% отриманої шкоди' },
};
export const TALENT_MAX = 10;
export const ACHIEVEMENTS = [
  { id: 'wood1', i: '🪓', n: 'Лісоруб', d: 'Зрубай 25 дерев', t: s => s.trees >= 25, coin: 15 },
  { id: 'wood2', i: '🌲', n: 'Гроза лісу', d: 'Зрубай 150 дерев', t: s => s.trees >= 150, coin: 60 },
  { id: 'kill1', i: '⚔️', n: 'Перша кров', d: 'Переможи 10 ворогів', t: s => s.kills >= 10, coin: 10 },
  { id: 'kill2', i: '💀', n: 'Берсерк', d: 'Переможи 150 ворогів', t: s => s.kills >= 150, coin: 80 },
  { id: 'boss1', i: '⚡', n: 'Убивця Вепра', d: 'Переможи Вепра-Громовика', t: (s, st) => st.bosses.has('b1'), coin: 30 },
  { id: 'boss3', i: '👁️', n: 'Легенда Топів', d: 'Переможи трьох босів', t: (s, st) => st.bosses.size >= 3, coin: 100 },
  { id: 'boss5', i: '👑', n: 'Володар Frostholm', d: 'Переможи п’ятьох головних босів', t: (s, st) => BOSSES.every(b => st.bosses.has(b.id)), coin: 300 },
  { id: 'beacon', i: '🗼', n: 'Світло маяка', d: 'Запали маяк Ейра', t: (s, st) => !!st.flags.beacon, coin: 100 },
  { id: 'heat5', i: '⭐', n: 'Гроза велетнів', d: 'Здобудь 5 зірок у викликах босів', t: (s, st) => Object.values(st.flags.bheat || {}).reduce((a, b) => a + b, 0) >= 5, coin: 150 },
  { id: 'build1', i: '🔨', n: 'Тесляр', d: 'Збудуй 50 деталей', t: s => s.built >= 50, coin: 20 },
  { id: 'build2', i: '🏰', n: 'Зодчий', d: 'Збудуй 300 деталей', t: s => s.built >= 300, coin: 80 },
  { id: 'chest1', i: '📦', n: 'Шукач скарбів', d: 'Відкрий 10 скринь', t: s => s.chests >= 10, coin: 25 },
  { id: 'dung1', i: '⛬', n: 'Розкрадач курганів', d: 'Зачисть 3 кургани', t: (s, st) => [...st.cleared].filter(x => x[0] === 'd').length >= 3, coin: 60 },
  { id: 'fish1', i: '🎣', n: 'Рибалка', d: 'Злови 10 риб', t: s => s.fish >= 10, coin: 20 },
  { id: 'pet1', i: '❤', n: 'Друг звірів', d: 'Приручи тварину', t: s => s.pets >= 1, coin: 15 },
  { id: 'comp1', i: '🐺', n: 'Ватажок зграї', d: 'Приручи трьох тварин', t: s => s.pets >= 3, coin: 25 },
  { id: 'day10', i: '🌅', n: 'Виживальник', d: 'Проживи 10 днів', t: (s, st) => st.day >= 10, coin: 40 },
  { id: 'lvl10', i: '⭐', n: 'Досвідчений', d: 'Досягни 10 рівня героя', t: (s, st) => st.hero.lvl >= 10, coin: 50 },
  { id: 'ore1', i: '⛏️', n: 'Рудокоп', d: 'Знайди 20 рудних жил', t: (s, st) => st.ores.size >= 20, coin: 20 },
  { id: 'cook1', i: '🍲', n: 'Кухар', d: 'Приготуй 20 страв', t: s => s.cooked >= 20, coin: 20 },
  { id: 'upg1', i: '⬆', n: 'Коваль', d: 'Покращ предмет до +3', t: (s, st) => Object.values(st.upg).some(v => v >= 3), coin: 40 },
  { id: 'port1', i: '🌀', n: 'Мандрівник порталами', d: 'Скористайся порталом', t: s => s.portals >= 1, coin: 15 },
  { id: 'sea1', i: '⛵', n: 'Мореплавець', d: 'Допливи до іншого острова', t: s => s.islands >= 1, coin: 50 },
  { id: 'isle1', i: '👑', n: 'Володар островів', d: 'Переможи всіх чотирьох володарів островів', t: (s, st) => ISLE_BOSSES.every(b => st.bosses.has(b.id)), coin: 250 },
  { id: 'stone1', i: '📜', n: 'Читець рун', d: 'Прочитай 10 рунних каменів', t: (s, st) => Object.keys(st.flags.wild?.stones || {}).length >= 10, coin: 100 },
  { id: 'secret1', i: '⭐', n: 'Загадкар', d: 'Розгадай 3 таємні місця', t: (s, st) => Object.keys(st.flags.wild?.secrets || {}).length >= 3, coin: 80 },
  { id: 'sea4', i: '🗺️', n: 'Відкривач', d: 'Побувай на всіх островах', t: s => s.islands >= 4, coin: 150 },
  { id: 'camp1', i: '⚔️', n: 'Гроза таборів', d: 'Зачисть 3 табори ворогів', t: s => s.camps >= 3, coin: 40 },
  { id: 'storm', i: '⛈️', n: 'Під грозою', d: 'Переживи грозу надворі', t: s => s.storms >= 1, coin: 10 },
];
export const PIECE_HP = { wood: 90, stone: 220, prop: 60 };
export const STABILITY = { wood: { v: .125, h: .22 }, stone: { v: .05, h: .5 }, prop: { v: .1, h: .3 } };

// World resources (instanced). hp: hits; chop: needs axe power; tier: pick tier for ore.
export const RES = {
  birch: { tree: true, hp: 3, drop: { wood: 3 }, r: .35 },
  oak: { tree: true, hp: 9, drop: { wood: 8 }, r: .75, needChop: 3 },
  pine: { tree: true, hp: 4, drop: { wood: 4 }, r: .4 },
  pine_dark: { tree: true, hp: 5, drop: { wood: 5 }, r: .45 },
  pine_snow: { tree: true, hp: 5, drop: { wood: 4 }, r: .4 },
  dead: { tree: true, hp: 3, drop: { wood: 3 }, r: .35 },
  ash_tree: { tree: true, hp: 4, drop: { wood: 3 }, r: .4 },
  bush: { bush: true, r: .45 },
  mushroom: { pickup: { mushroom: 1 }, r: 0, label: 'зібрати гриби 🍄' },
  branch: { pickup: { wood: 1 }, r: 0, label: 'підібрати гілку 🪵' },
  flower: { deco: true, r: 0 }, fern: { deco: true, r: 0 }, reed: { pickup: { hay: 2 }, r: 0, label: 'нарізати очерету на сіно' }, heather: { deco: true, r: 0 }, log: { deco: true, r: .55 }, stump: { deco: true, r: .4 }, boulder: { deco: true, r: 1.15 },
  wild_carrot: { pickup: { carrot_seeds: 2, carrot: 1 }, r: 0, label: 'зібрати дику моркву 🥕' },
  wild_barley: { pickup: { barley_seeds: 2 }, r: 0, label: 'зібрати дикий ячмінь 🌾' },
  pebble: { pickup: { stone: 1 }, r: 0, label: 'підібрати камінці 🪨' },
  // old hiding places: one touch, a small treasure of the land they lie in
  cache0: { pickup: { coin: 7, arrow: 10 }, r: 0, label: 'відкрити схрон 📦', cache: true },
  cache1: { pickup: { coin: 11, arrow_poison: 10 }, r: 0, label: 'відкрити схрон 📦', cache: true },
  cache2: { pickup: { coin: 16, bomb: 1, potion_anti: 1 }, r: 0, label: 'відкрити схрон 📦', cache: true },
  cache3: { pickup: { coin: 20, arrow_frost: 15, potion_heal: 1 }, r: 0, label: 'відкрити схрон 📦', cache: true },
  cache4: { pickup: { coin: 29, ash_feast: 1, potion_heal: 2 }, r: 0, label: 'відкрити схрон 📦', cache: true },
  rock: { rock: true, hp: 6, drop: { stone: 4 }, r: 1, tier: 0 },
  ore_cu: { rock: true, hp: 10, drop: { copper_ore: 3, stone: 1 }, r: 1, tier: 1 },
  ore_fe: { rock: true, hp: 12, drop: { iron_ore: 4 }, r: 1, tier: 2 },
  ore_ag: { rock: true, hp: 14, drop: { silver_ore: 3 }, r: 1, tier: 3 },
  crystal: { rock: true, hp: 6, drop: { crystal: 2 }, r: .8, tier: 3 },
  ore_ob: { rock: true, hp: 16, drop: { obsidian: 3 }, r: 1, tier: 4 },
  ore_au: { rock: true, hp: 18, drop: { gold_ore: 3 }, r: 1, tier: 4 },
};
// per-biome density table for resources
export const BIOME_RES = {
  0: [['birch', .30], ['oak', .10], ['bush', .07], ['rock', .05], ['mushroom', .02]],
  1: [['pine', .55], ['pine_dark', .45], ['rock', .07], ['ore_cu', .035], ['mushroom', .07]],
  2: [['dead', .25], ['ore_fe', .03], ['rock', .02], ['mushroom', .03]],
  3: [['pine_snow', .22], ['rock', .10], ['ore_ag', .035], ['crystal', .03]],
  4: [['ash_tree', .07], ['rock', .07], ['ore_ob', .035]],
};

export const ENEMIES = {
  deer: { n: 'Олень', shape: 'deer', hp: 20, dmg: 0, speed: 7.5, size: 1, c1: 0x9b6a3c, c2: 0xe9dcc5, eyes: 0x111111, beh: 'passive', drops: [['meat', 1, 2, 1], ['leather', 1, 2, 1]] },
  boar: { n: 'Кабан', shape: 'boar', hp: 34, dmg: 7, speed: 5.5, size: 1, c1: 0x5a4030, c2: 0x2e2219, eyes: 0x221100, beh: 'neutral', atk: 'charge', drops: [['meat', 1, 2, 1], ['leather', 1, 1, .7], ['tusk', 1, 1, .55]] },
  shade: { n: 'Тіньовий вовк', shape: 'wolf', hp: 38, dmg: 8, speed: 6.3, size: 1, c1: 0x2c2f38, c2: 0x16181d, eyes: 0xff3a22, beh: 'hostile', fearFire: true, night: true, drops: [['meat', 1, 2, 1], ['leather', 0, 1, .6]] },
  spider: { n: 'Павук', shape: 'spider', hp: 45, dmg: 11, speed: 6.5, size: 1, c1: 0x2b2422, c2: 0x7a2a1a, eyes: 0x66ff44, beh: 'hostile', drops: [['gland', 1, 1, .6]] },
  skeleton: { n: 'Кістяк', shape: 'biped', hp: 55, dmg: 13, speed: 4.4, size: 1, c1: 0xd8d0bc, c2: 0x6a6458, eyes: 0x55ccff, beh: 'hostile', weapon: 'sword', bony: true, drops: [['bone', 1, 2, 1]] },
  mossgiant: { n: 'Мохобород', shape: 'biped', hp: 240, dmg: 30, speed: 3.1, size: 2.3, c1: 0x3e5a2a, c2: 0x5a4630, eyes: 0xffe066, beh: 'hostile', atk: 'slam', drops: [['wood', 6, 10, 1], ['copper', 2, 4, .5]] },
  slime: { n: 'Слизень', shape: 'blob', hp: 64, dmg: 12, speed: 3.6, size: 1.2, c1: 0x6a9a2a, c2: 0x3a5a1a, eyes: 0x111111, beh: 'hostile', poison: true, split: true, drops: [['slime', 1, 1, .8]] },
  drowned: { n: 'Утопленик', shape: 'biped', hp: 95, dmg: 19, speed: 4.2, size: 1.05, c1: 0x5b6b5a, c2: 0x2f3a2c, eyes: 0xb8ff66, beh: 'hostile', weapon: 'axe', drops: [['bone', 1, 2, 1], ['iron', 0, 2, .4]] },
  frog: { n: 'Жаба-плювака', shape: 'frog', hp: 58, dmg: 14, speed: 4, size: 1, c1: 0x4a6a2a, c2: 0xb8a050, eyes: 0xff9900, beh: 'hostile', atk: 'ranged', proj: { color: 0x9cff3a, speed: 16, poison: true }, drops: [['slime', 0, 1, .5]] },
  icewolf: { n: 'Крижаний вовк', shape: 'wolf', hp: 115, dmg: 23, speed: 7.6, size: 1.15, c1: 0xdfe8f2, c2: 0x9fb0c6, eyes: 0x66ccff, beh: 'hostile', drops: [['leather', 1, 2, 1], ['meat', 1, 2, 1]] },
  golem: { n: 'Сніжний голем', shape: 'golem', hp: 330, dmg: 34, speed: 3, size: 2.1, c1: 0xa9b8c8, c2: 0x6d7f93, eyes: 0x88eeff, beh: 'hostile', atk: 'ranged', proj: { color: 0xcff4ff, speed: 20, size: .55, slow: true }, drops: [['iceheart', 1, 1, .6], ['crystal', 1, 2, .8]] },
  savage: { n: 'Черепоголов', shape: 'biped', hp: 230, dmg: 38, speed: 5, size: 1.25, c1: 0x8a4a30, c2: 0xe8dcc0, eyes: 0xff5522, beh: 'hostile', weapon: 'club', skull: true, drops: [['totem', 0, 1, .35], ['leather', 1, 2, 1]] },
  shaman: { n: 'Шаман', shape: 'biped', hp: 160, dmg: 30, speed: 4, size: 1.1, c1: 0x6a3a5a, c2: 0xe8dcc0, eyes: 0xff33ff, beh: 'hostile', atk: 'ranged', proj: { color: 0xff6a1a, speed: 18, fire: true }, weapon: 'staff', skull: true, drops: [['totem', 1, 1, .6]] },
  bandit: { n: 'Розбійник', shape: 'biped', hp: 60, dmg: 11, speed: 5, size: 1, c1: 0x6a4a3a, c2: 0x3a2a1a, eyes: 0xffaa66, beh: 'hostile', weapon: 'axe', drops: [['coin', 2, 6, .9], ['leather', 0, 1, .5], ['arrow', 2, 5, .4]] },
  bandit_archer: { n: 'Розбійник-лучник', shape: 'biped', hp: 45, dmg: 10, speed: 5, size: 1, c1: 0x4a5a3a, c2: 0x3a2a1a, eyes: 0xffaa66, beh: 'hostile', atk: 'ranged', proj: { color: 0xd8c090, speed: 26 }, weapon: 'staff', drops: [['coin', 2, 6, .9], ['arrow', 4, 8, .8]] },
  greywolf: { n: 'Сірий вовк', shape: 'wolf', hp: 45, dmg: 9, speed: 7, size: .95, c1: 0x6a6a6a, c2: 0x4a4a4a, eyes: 0xffd040, beh: 'hostile', drops: [['meat', 1, 2, 1], ['leather', 1, 1, .7]] },
  seaserpent: { n: 'Морський змій', shape: 'serpent', hp: 260, dmg: 18, speed: 9, size: 1.5, c1: 0x1a4a5a, c2: 0x3aa0b0, eyes: 0xffee33, glow: 0x6af0ff, beh: 'hostile', drops: [['coin', 10, 25, 1], ['crystal', 1, 2, .6]] },
  // things that only stand and hatch (egg): the queen's cocoons and the nests in the dusky wood
  cocoon: { n: 'Кокон', shape: 'blob', hp: 30, dmg: 0, speed: 0, size: .9, c1: 0xe6e2d8, c2: 0x8a7a6a, eyes: 0x331111, beh: 'neutral', egg: true, drops: [] },
  nest: { n: 'Павуче гніздо', shape: 'blob', hp: 170, dmg: 0, speed: 0, size: 1.7, c1: 0xcfc8bc, c2: 0x6a2a2a, eyes: 0x331111, beh: 'neutral', egg: true, drops: [['gland', 1, 2, 1], ['dust', 1, 1, 1], ['coin', 8, 14, 1]] },
  // the stronghold in the burnt lands (siege.js). still: stands where it was put, siege.js moves its parts
  fort_gate: { n: 'Брама Твердині', shape: 'fort', part: 'gate', hp: 420, dmg: 0, speed: 0, size: 2, c1: 0x3a2a20, c2: 0x5a4a3a, eyes: 0xb060ff, beh: 'neutral', still: true, drops: [] },
  fort_bow: { n: 'Стріломет', shape: 'fort', part: 'bow', hp: 110, dmg: 44, speed: 0, size: 1.2, c1: 0x4a3626, c2: 0x55585e, eyes: 0xb060ff, beh: 'neutral', still: true, drops: [] },
  fort_forge: { n: 'Кістяне горно', shape: 'fort', part: 'forge', hp: 300, dmg: 0, speed: 0, size: 1.6, c1: 0x2a2426, c2: 0xcabf9f, eyes: 0xb060ff, beh: 'neutral', still: true, drops: [['bone', 3, 6, 1]] },
  ashbone: { n: 'Обвуглений кістяк', shape: 'biped', hp: 150, dmg: 34, speed: 5.4, size: 1.1, c1: 0x35302e, c2: 0x5a3a2a, eyes: 0xb060ff, beh: 'hostile', weapon: 'sword', bony: true, char: 0x4a3f3a, drops: [['bone', 1, 2, 1], ['coin', 2, 6, .5]] },
  ashbone_archer: { n: 'Обвуглений лучник', shape: 'biped', hp: 110, dmg: 30, speed: 4.6, size: 1.05, c1: 0x35302e, c2: 0x5a3a2a, eyes: 0xb060ff, beh: 'hostile', atk: 'ranged', proj: { color: 0xc080ff, speed: 27 }, weapon: 'staff', bony: true, char: 0x4a3f3a, drops: [['bone', 1, 2, 1], ['arrow', 3, 6, .7]] },
  fort_lord: { n: 'Воєвода Попелу', shape: 'biped', hp: 1500, dmg: 44, speed: 4.7, size: 2.1, c1: 0x2c2624, c2: 0x6a3aa0, eyes: 0xc070ff, beh: 'hostile', weapon: 'axe', bony: true, char: 0x3a3134, drops: [['coin', 40, 70, 1], ['totem', 1, 2, 1]] },
  trader: { n: 'Мандрівний торговець', shape: 'biped', hp: 9999, dmg: 0, speed: 0, size: 1, c1: 0x5a3a7a, c2: 0x8a6a3a, eyes: 0x222222, beh: 'passive', weapon: 'staff', proj: { color: 0xffd27a }, drops: [] },
  // --- more variety: new foes per biome ---
  ram: { n: 'Гірський баран', shape: 'deer', hp: 40, dmg: 9, speed: 6.5, size: .9, c1: 0xd8ccb0, c2: 0x7a6a50, eyes: 0x221100, beh: 'neutral', atk: 'charge', drops: [['meat', 1, 2, 1], ['leather', 1, 2, .8]] },
  wildling: { n: 'Лісовик', shape: 'biped', hp: 30, dmg: 6, speed: 6, size: .75, c1: 0x5a6a3a, c2: 0x3a2a1a, eyes: 0x9cff3a, beh: 'hostile', atk: 'leap', weapon: 'club', drops: [['wood', 1, 3, .8], ['berries', 1, 3, .6], ['coin', 1, 3, .5]] },
  skel_archer: { n: 'Кістяк-лучник', shape: 'biped', hp: 40, dmg: 12, speed: 4.4, size: 1, c1: 0xd8d0bc, c2: 0x6a6458, eyes: 0x55ccff, beh: 'hostile', atk: 'ranged', proj: { color: 0xe8dcc0, speed: 28 }, weapon: 'staff', bony: true, drops: [['bone', 1, 2, 1], ['arrow', 2, 6, .7]] },
  skel_guard: { n: 'Кістяк-щитоносець', shape: 'biped', hp: 90, dmg: 15, speed: 3.8, size: 1.1, c1: 0xd8d0bc, c2: 0x6a6458, eyes: 0x55ccff, beh: 'hostile', weapon: 'sword', bony: true, guard: true, drops: [['bone', 2, 3, 1], ['copper', 0, 2, .4]] },
  leech: { n: "Болотна п'явка", shape: 'blob', hp: 30, dmg: 9, speed: 5, size: .6, c1: 0x3a2a3a, c2: 0x6a3a4a, eyes: 0xff3355, beh: 'hostile', atk: 'leap', poison: true, drops: [['slime', 0, 1, .4]] },
  bogwitch: { n: 'Болотна відьма', shape: 'biped', hp: 110, dmg: 18, speed: 4, size: 1, c1: 0x3a4a2a, c2: 0x6a5a3a, eyes: 0x9cff3a, beh: 'hostile', atk: 'ranged', proj: { color: 0x9cff3a, speed: 15, poison: true, size: .45 }, weapon: 'staff', skull: true, drops: [['slime', 1, 2, .7], ['mushroom', 1, 3, .6], ['coin', 2, 6, .6]] },
  yeti: { n: 'Сніговий шатун', shape: 'biped', hp: 280, dmg: 36, speed: 4.6, size: 1.8, c1: 0xeef2f6, c2: 0xb8c4d0, eyes: 0x66ccff, beh: 'hostile', atk: 'slam', drops: [['leather', 2, 4, 1], ['meat', 2, 3, 1], ['iceheart', 0, 1, .25]] },
  wraith: { n: 'Крижаний привид', shape: 'biped', hp: 140, dmg: 28, speed: 5, size: 1.05, c1: 0x9fd8ff, c2: 0x5d7da8, eyes: 0xe8faff, beh: 'hostile', atk: 'ranged', proj: { color: 0xcff4ff, speed: 22, slow: true }, weapon: 'staff', skull: true, drops: [['crystal', 1, 2, .7], ['silver', 0, 1, .3]] },
  ashhound: { n: 'Попелястий пес', shape: 'wolf', hp: 140, dmg: 30, speed: 8, size: 1.1, c1: 0x3a2a24, c2: 0x1a1210, eyes: 0xff6a1a, beh: 'hostile', atk: 'leap', drops: [['leather', 1, 2, 1], ['obsidian', 0, 1, .25]] },
  magma: { n: 'Магмовий голем', shape: 'golem', hp: 380, dmg: 40, speed: 2.8, size: 2.1, c1: 0x3a2420, c2: 0xff5a1a, eyes: 0xffcc33, beh: 'hostile', atk: 'ranged', proj: { color: 0xff6a1a, speed: 18, size: .6, fire: true }, drops: [['obsidian', 1, 2, .7], ['stone', 3, 6, 1]] },
  beetle: { n: 'Вогняний жук', shape: 'beetle', hp: 125, dmg: 26, speed: 6, size: 1, c1: 0x3a1a10, c2: 0xff5a10, eyes: 0xffcc00, beh: 'hostile', drops: [['obsidian', 0, 1, .4]] },
};
// Balance of ordinary foes: [health, damage] on top of the base numbers above. Champions, raiders, barrow guards and the bosses' helpers have
// their own numbers and do not use it. Aim: a small foe lives long enough to strike, and one blow costs about a tenth of a hero's health in his own land.
// ---------- kinds of damage ----------
// Weapons: slash (sword, axe), pierce (spear, arrows), blunt (club, fists), pick. Elements come from runes and special arrows: fire, frost, poison, bleed.
export const DTYPE = { slash: { n: 'рубляча', i: '🗡️' }, pierce: { n: 'колюча', i: '🔱' }, blunt: { n: 'дробляча', i: '🔨' }, pick: { n: 'кайло', i: '⛏️' }, blast: { n: 'вибух', i: '💣' }, fire: { n: 'вогонь', i: '🔥' }, frost: { n: 'мороз', i: '❄️' }, poison: { n: 'отрута', i: '☠️' }, bleed: { n: 'кровотеча', i: '🩸' } };
export const dtypeOf = e => e.ranged || e.model === 'spear' ? 'pierce' : e.model === 'club' || !e.model ? 'blunt' : e.model === 'pick' ? 'pick' : 'slash';
// What a foe takes: 1.5 weak, .5 resists, .25 hardly a scratch, 0 immune (elements only: any weapon does at least a little). Missing = 1.
const BONES = { blunt: 1.5, pierce: .5, fire: 1.5, frost: .5, poison: 0, bleed: 0 }, ROCK = { blunt: 1.5, blast: 1.5, pick: 3, slash: .4, pierce: .4, poison: 0, bleed: 0 };
export const RESIST = {
  wildling: { fire: 1.5, slash: 1.25 }, shade: { fire: 1.5, frost: .5 }, spider: { fire: 1.5, blunt: 1.25, poison: 0 }, skeleton: BONES, skel_archer: BONES, skel_guard: BONES, mossgiant: { fire: 1.5, slash: 1.5, pierce: .5, blunt: .5, bleed: 0 },
  slime: { blunt: 1.5, frost: 1.5, slash: .5, pierce: .5, poison: 0, bleed: 0 }, leech: { fire: 1.5, slash: 1.25, poison: 0 }, drowned: { slash: 1.5, fire: .5, poison: 0 }, frog: { pierce: 1.5, poison: 0 }, bogwitch: { fire: 1.5, poison: 0 },
  icewolf: { fire: 1.5, frost: 0 }, yeti: { fire: 1.5, pierce: 1.25, frost: .5 }, golem: { ...ROCK, fire: 1.5, frost: 0 }, wraith: { fire: 1.5, slash: .5, pierce: .5, frost: 0, poison: 0, bleed: 0 },
  savage: { frost: 1.5, blunt: 1.25, fire: .5 }, shaman: { frost: 1.5, slash: 1.25, fire: 0 }, beetle: { pierce: 1.5, frost: 1.5, slash: .75, fire: 0 }, ashhound: { frost: 1.5, pierce: 1.25, fire: 0 }, magma: { ...ROCK, frost: 1.5, fire: 0 }, seaserpent: { pierce: 1.5, fire: .5 },
  b1: { pierce: 1.25 }, b2: { fire: 1.5, blunt: 1.25, poison: 0 }, b3: { fire: 1.5, slash: 1.25, poison: 0 }, b4: { fire: 1.5, blunt: 1.25, pierce: .5, frost: 0 }, b5: { frost: 1.5, pierce: 1.25, fire: 0 },
  i1: { slash: 1.25, poison: 1.5 }, i2: { fire: 1.5, slash: 1.25, poison: 0 }, i3: { fire: 1.5, blunt: 1.5, pierce: .5, frost: 0, poison: 0, bleed: 0 }, i4: { frost: 1.5, blunt: 1.5, pierce: .5, fire: 0, poison: 0, bleed: 0 },
  ashbone: BONES, ashbone_archer: BONES, fort_lord: { blunt: 1.5, frost: 1.25, pierce: .75, fire: .5, poison: 0, bleed: 0 },
  fort_gate: { blast: 2.5, fire: 1.5, blunt: 1.5, slash: .75, pierce: .25, poison: 0, bleed: 0 }, fort_bow: { blast: 1.5, fire: 1.5, blunt: 1.25, poison: 0, bleed: 0 }, fort_forge: { blast: 1.5, blunt: 1.5, frost: 1.5, pick: 1.5, fire: 0, poison: 0, bleed: 0 },
  cocoon: { fire: 1.5 }, nest: { blast: 1.5, fire: 1.5, slash: 1.25, poison: 0 },
  e1: { fire: 1.5, poison: 0, bleed: 0 }, e2: { fire: 1.5, slash: 1.25, blunt: .5, poison: .5 }, e3: { slash: 1.25, fire: .5, poison: 0 }, e4: { fire: 1.5, pierce: 1.25, frost: 0 }, e5: { frost: 1.5, pierce: 1.25, slash: .75, fire: 0 },
};
// Every boss has a trick and a weak spot. ram: a charge that hits nobody leaves it stunned. brood: guarded while its helpers live. regen: heals when left alone.
// shell: ice armour at 3/4, 1/2 and 1/4 of its health, which heavy blows break. heat: overheated after its breath and takes more damage.
export const TRICK = {
  i1: 'brood', i2: 'regen', i3: 'shell', i4: 'heat',
  b1: 'ram', e1: 'ram', e4: 'ram', b2: 'brood', e2: 'brood', b3: 'regen', e3: 'regen', b4: 'shell', b5: 'heat', e5: 'heat',
};
// marks a player can put on the map: icon -> its usual name
export const PINS = { '🏠': 'База', '⛏️': 'Руда', '📦': 'Схованка', '💀': 'Небезпека', '🌿': 'Припаси', '❗': 'Важливо' };
export const PIN_MAX = 150;
// foes that call their kind for help and run away for a while when badly hurt
export const PACK_KIN = new Set(['boar', 'greywolf', 'icewolf', 'ashhound', 'wildling', 'bandit', 'bandit_archer', 'savage']);
export const COWARDS = new Set(['boar', 'greywolf', 'icewolf', 'wildling', 'bandit', 'bandit_archer']);
export const TUNE = {
  boar: [1.3, 1], ram: [1.3, 1], wildling: [1.4, 1.1], bandit: [1.3, 1], bandit_archer: [1.3, 1], shade: [1.25, 1],
  spider: [1.7, 1.35], skeleton: [1.6, 1.35], skel_archer: [1.35, 1.15], skel_guard: [1, 1.1], greywolf: [1.7, 1.35], mossgiant: [1.6, 1],
  slime: [1.6, 1.5], drowned: [1.6, 1.45], frog: [1.5, 1.35], leech: [1.8, 1.5], bogwitch: [1.35, 1.35],
  icewolf: [1.7, 1.55], golem: [1.5, 1.15], yeti: [1.6, 1.15], wraith: [1.35, 1.35],
  savage: [1.5, 1.35], shaman: [1.4, 1.35], beetle: [1.8, 1.6], ashhound: [1.7, 1.5], magma: [1.7, 1.2],
};
// What grows from a tree seed in each biome (weights), and how many days it takes
export const SAPLINGS = [[['birch', 3], ['oak', 1]], [['pine', 1], ['pine_dark', 1]], [['dead', 1]], [['pine_snow', 1]], [['ash_tree', 1]]], TREE_DAYS = 2;
export const SPAWNS = {
  0: [['deer', 4], ['boar', 4], ['ram', 1.5], ['wildling', .9], ['bandit', .6]],
  1: [['spider', 3], ['skeleton', 2.4], ['skel_archer', 1.3], ['skel_guard', 1.1], ['mossgiant', .8], ['deer', 1], ['greywolf', 1.5]],
  2: [['slime', 2.6], ['drowned', 2.6], ['frog', 1.8], ['leech', 1.8], ['bogwitch', .9]],
  3: [['icewolf', 3], ['golem', 1], ['yeti', 1.2], ['wraith', 1.1]],
  4: [['savage', 2.6], ['shaman', 1.8], ['beetle', 2], ['ashhound', 1.6], ['magma', .8]],
};
export const TIER_ENEMIES = { 1: ['boar', 'shade', 'wildling'], 2: ['spider', 'skeleton', 'skel_archer', 'skel_guard'], 3: ['drowned', 'slime', 'frog', 'leech', 'bogwitch'], 4: ['icewolf', 'golem', 'yeti', 'wraith'], 5: ['savage', 'shaman', 'beetle', 'ashhound'] };

export const BOSSES = [
  { id: 'b1', n: 'Вепр-Громовик', biome: 0, shape: 'boar', size: 3.4, hp: 1000, dmg: 19, speed: 6.5, c1: 0x3a3f55, c2: 0x1b1d29, eyes: 0x7fd8ff, glow: 0x7fd8ff, offer: { tusk: 3 }, attacks: ['charge', 'stomp', 'bolts'], trophy: 't1', power: 'p1', unlock: 'Кайло I (верстак) і кам\'яні будівлі' },
  { id: 'b2', n: 'Королева Павутини', biome: 1, shape: 'spider', size: 3.6, hp: 2800, dmg: 28, speed: 6, c1: 0x1d1414, c2: 0x9a2a2a, eyes: 0xff2222, glow: 0xff4444, offer: { gland: 4 }, attacks: ['bite', 'web', 'summon'], summon: 'spider', trophy: 't2', power: 'p2', unlock: 'Кайло II — добування заліза' },
  { id: 'b3', n: 'Гідра Трясовини', biome: 2, shape: 'hydra', size: 2.6, hp: 6500, dmg: 34, speed: 2.4, c1: 0x3d5a2a, c2: 0x8fae4a, eyes: 0xffee33, glow: 0x9cff3a, offer: { slime: 4 }, attacks: ['spit', 'sweep', 'spit'], trophy: 't3', power: 'p3', unlock: 'Кайло III — срібло і кристали' },
  { id: 'b4', n: 'Ярл Інею', biome: 3, shape: 'biped', size: 4, hp: 8500, dmg: 62, speed: 4, c1: 0xbcd2e8, c2: 0x5d7da8, eyes: 0x9ff0ff, glow: 0x9ff0ff, weapon: 'axe', crown: true, offer: { iceheart: 3 }, attacks: ['shards', 'nova', 'melee'], trophy: 't4', power: 'p4', unlock: 'Кайло IV — обсидіан' },
  { id: 'b5', n: 'Попелястий Змій', biome: 4, shape: 'serpent', size: 3, hp: 17500, dmg: 85, speed: 5, c1: 0x2a1410, c2: 0xff6a1a, eyes: 0xffdd33, glow: 0xff6a1a, offer: { obsidian: 5, totem: 2 }, attacks: ['breath', 'meteor', 'summon'], summon: 'beetle', trophy: 't5', power: 'p5', unlock: 'Перемога!' },
];

// Optional "lord" bosses: one more per biome, found by exploring. No trophy gate; each drops a unique piece of gear.
export const LORDS = [
  { id: 'e1', n: 'Олень-Привид', biome: 0, shape: 'deer', size: 3, hp: 1000, dmg: 21, speed: 7, c1: 0xdfe8ff, c2: 0x9ab0ff, eyes: 0x9fd8ff, glow: 0xb8c8ff, offer: { meat: 6, leather: 4 }, attacks: ['charge', 'bolts', 'stomp', 'charge'], reward: 'bow_spirit', lord: true },
  { id: 'e2', n: 'Праотець Мохобород', biome: 1, shape: 'biped', moss: true, size: 4.2, hp: 2600, dmg: 29, speed: 3.5, c1: 0x3e5a2a, c2: 0x5a4630, eyes: 0xffe066, glow: 0xb8ff6a, offer: { bone: 8, mushroom: 6 }, attacks: ['stomp', 'melee', 'summon', 'sweep'], summon: 'skeleton', reward: 'shield_moss', lord: true },
  { id: 'e3', n: 'Король Утоплеників', biome: 2, shape: 'biped', crown: true, weapon: 'axe', size: 3.2, hp: 6000, dmg: 32, speed: 4, c1: 0x5b6b5a, c2: 0x2f3a2c, eyes: 0xb8ff66, glow: 0x6affc8, offer: { iron: 6, bone: 6 }, attacks: ['melee', 'spit', 'summon', 'sweep'], summon: 'drowned', reward: 'axe_drowned', lord: true },
  { id: 'e4', n: 'Ватажок Хуртовини', biome: 3, shape: 'wolf', size: 3, hp: 7600, dmg: 55, speed: 8, c1: 0xeef4ff, c2: 0x9fb0c6, eyes: 0x66ccff, glow: 0x9ff0ff, offer: { crystal: 4, leather: 8 }, attacks: ['charge', 'nova', 'summon', 'bite'], summon: 'icewolf', reward: 'cloak_wolf', lord: true },
  { id: 'e5', n: 'Матір Жуків', biome: 4, shape: 'beetle', size: 3.4, hp: 14500, dmg: 78, speed: 4.5, c1: 0x3a1a10, c2: 0xff5a10, eyes: 0xffcc00, glow: 0xff8a2a, offer: { obsidian: 4, totem: 2 }, attacks: ['breath', 'summon', 'meteor', 'bite'], summon: 'beetle', reward: 'armor_ash', lord: true },
];
LORDS.forEach(l => l.unlock = 'Унікальне спорядження: ' + EQUIP[l.reward].i + ' ' + EQUIP[l.reward].n);
// The masters of the four islands (isle: index in ISLAND_DEFS). Nobody has to beat them; they are harder than the boss of the same land.
export const ISLE_BOSSES = [
  { id: 'i1', isle: 0, n: 'Капітан Розбійників', biome: 1, shape: 'biped', weapon: 'axe', crown: true, size: 3, hp: 3600, dmg: 34, speed: 5, c1: 0x5a2a22, c2: 0xc09030, eyes: 0xffc060, glow: 0xffb040, offer: { coin: 40, copper: 6 }, attacks: ['melee', 'sweep', 'summon', 'leap'], summon: 'bandit', reward: 'amu_luck', lord: true },
  { id: 'i2', isle: 1, n: 'Матір Боліт', biome: 2, shape: 'biped', weapon: 'staff', size: 3.4, hp: 8000, dmg: 42, speed: 3.8, c1: 0x2f4a2a, c2: 0x8a9a4a, eyes: 0xc8ff5a, glow: 0x9cff3a, offer: { slime: 5, iron: 4 }, attacks: ['spit', 'nova', 'summon', 'melee'], summon: 'leech', reward: 'amu_anti', lord: true },
  { id: 'i3', isle: 2, n: 'Крижаний Велет', biome: 3, shape: 'golem', size: 3.8, hp: 11000, dmg: 74, speed: 3.6, c1: 0xc4dcee, c2: 0x7a9ab8, eyes: 0x9ff0ff, glow: 0x9ff0ff, offer: { crystal: 5, iceheart: 2 }, attacks: ['stomp', 'shards', 'sweep', 'leap'], reward: 'boots_ice', lord: true },
  { id: 'i4', isle: 3, n: 'Серце Вулкана', biome: 4, shape: 'golem', size: 4, hp: 21000, dmg: 98, speed: 3.8, c1: 0x3a2420, c2: 0xff5a1a, eyes: 0xffcc33, glow: 0xff7a2a, offer: { gold: 3, totem: 2 }, attacks: ['meteor', 'stomp', 'breath', 'sweep'], reward: 'club_volcano', lord: true },
];
ISLE_BOSSES.forEach(l => l.unlock = 'Унікальне спорядження: ' + EQUIP[l.reward].i + ' ' + EQUIP[l.reward].n);
ACHIEVEMENTS.forEach(a => { a.coin = Math.round(a.coin * .6 / 5) * 5; }); // coins must stay worth something
export const ALL_BOSSES = [...BOSSES, ...LORDS, ...ISLE_BOSSES];
// The own move of each boss, from half of its health (wild.js). hatch: who comes out of the cocoons
export const SIGN_MOVES = {
  b1: { k: 'hunt', n: 'Гроза йде за тобою: не зупиняйся!' }, b2: { k: 'eggs', hatch: 'spider', n: 'Розбий кокони, поки павуки не вилупились!' }, b3: { k: 'dive', n: 'Гідра пірнула! Геть із калюж' },
  b4: { k: 'white', n: 'Хуртовина! Торкнись жаровні й тримайся вогню' }, b5: { k: 'fire', n: 'Усе горить! Безпечно лише в синіх колах' },
  i1: { k: 'hunt', n: 'Залп лучників: не зупиняйся!' }, i2: { k: 'eggs', hatch: 'leech', n: 'Розчави кладку, поки не вилупились п’явки!' }, i3: { k: 'white', n: 'Крижаний подих! Торкнись жаровні й тримайся вогню' }, i4: { k: 'fire', n: 'Лава піднялась! Безпечно лише в синіх колах' },
};
// Ten stones with the old tale, two in each land
export const STONES = [
  'Перший вогонь на маяку запалили не для кораблів. Його запалили, щоб темрява знала межу.', 'П’ять сестер ткали завісу над Бором. Четверо пішли додому. П’ята й досі тче.',
  'Коли болото співає, не підспівуй. Воно запам’ятає твій голос.', 'Ярл просив у зими один рік миру. Зима погодилась і забрала всі інші.',
  'Змій не народився з вогню. Він випив його, бо боявся темряви більше за всіх.', 'Вепр був сторожем дороги. Грім дістався йому за те, що він не відступив.',
  'Хто йде Бором уночі, хай несе світло в лівій руці: у правій має бути зброя.', 'Дзвони на острові Туманів вилили з якорів. Тому вони кличуть до берега.',
  'На льоду не став питань. Лід відповідає тріщиною.', 'Золото Велетнів тепле й узимку. Кажуть, воно пам’ятає сонце, якого вже немає.',
];
// One secret place in each land. order: sun = from the east with the sun, low = by the voice of the bell, small = by height; time: light them all within so many seconds
export const SECRETS = [
  { id: 'u1', n: 'Коло Вітрів', look: 'stone', order: 'sun', glow: 0xbfe8a0, reward: 'cloak_wind', hint: 'Торкнися каменів так, як іде сонце: зі сходу на південь, далі захід і північ.', after: 'Чотири вітри заснули в каменях.' },
  { id: 'u2', n: 'Шепітні Вогні', look: 'fire', time: 14, glow: 0xc8a4ff, reward: 'spear_whisper', hint: 'Чотири вогні мають горіти разом. Вони не люблять чекати: поквапся.', after: 'Вогні шепочуть, але вже без злості.' },
  { id: 'u3', n: 'Затоплені Дзвони', look: 'bell', order: 'low', glow: 0x6affc8, reward: 'club_tide', hint: 'Спершу найнижчий голос, далі вищий, і так до найтоншого. Помилишся — почуєш їх знову.', after: 'Дзвони мовчать. Вода відступила.' },
  { id: 'u4', n: 'Дзеркало Льоду', look: 'stone', order: 'small', glow: 0x9ff0ff, reward: 'bow_mirror', hint: 'Лід росте поволі: від найменшого каменя до найбільшого.', after: 'У дзеркалі видно лише тебе.' },
  { id: 'u5', n: 'Кузня Велетнів', look: 'fire', time: 40, guard: 'savage', glow: 0xff8a3a, reward: 'axe_giant', hint: 'Запали чотири горна, доки не згасло перше. Велетнів немає, та сторожі лишились.', after: 'Горна охололи. Робота скінчена.' },
];
// Below half health a boss changes the fight: two more attacks and burning/frozen/poisoned ground (zone: what it does to you)
export const RAGE = {
  b1: { add: ['leap', 'zones'], n: 'Грім рветься назовні!' }, b2: { add: ['zones', 'ring'], zone: 'slow', n: 'Павутиння вкриває землю!' }, b3: { add: ['zones', 'ring'], zone: 'poison', n: 'Трясовина кипить отрутою!' },
  b4: { add: ['leap', 'zones'], zone: 'slow', n: 'Земля береться кригою!' }, b5: { add: ['ring', 'zones'], zone: 'fire', n: 'Попіл спалахує!' },
  e1: { add: ['leap', 'ring'], n: 'Привид роздвоюється у світлі!' }, e2: { add: ['leap', 'zones'], zone: 'slow', n: 'Коріння лізе з-під землі!' }, e3: { add: ['zones', 'ring'], zone: 'poison', n: 'Глибини кличуть!' },
  i1: { add: ['zones', 'charge'], zone: 'fire', n: 'Команда йде в бій!' }, i2: { add: ['zones', 'ring'], zone: 'poison', n: 'Трясовина слухається її!' }, i3: { add: ['zones', 'ring'], zone: 'slow', n: 'Острів тріщить від морозу!' }, i4: { add: ['zones', 'ring'], zone: 'fire', n: 'Вулкан прокинувся!' },
  e4: { add: ['leap', 'ring'], zone: 'slow', n: 'Хуртовина лютує!' }, e5: { add: ['zones', 'ring'], zone: 'fire', n: 'Рій прокинувся!' },
};

// Roaming champions: named elites that hunt at night in their biome (one more "boss" per biome, no altar).
// a wandering champion has about 40% of the health of its land's boss
export const CHAMPIONS = [
  { id: 'c1', base: 'boar', n: 'Ікластий Ватажок', biome: 0, hpK: 3.8, dmgK: 1.15, size: 1.9, loot: { leather: 6, tusk: 3, coin: 40 } },
  { id: 'c2', base: 'spider', n: 'Чорна Вдова', biome: 1, hpK: 4.7, dmgK: 1, size: 1.9, loot: { gland: 4, copper: 8, coin: 60 } },
  { id: 'c3', base: 'drowned', n: 'Болотяний Владика', biome: 2, hpK: 4.3, dmgK: 0.9, size: 1.7, loot: { iron: 8, bone: 6, coin: 80 } },
  { id: 'c4', base: 'icewolf', n: 'Морозний Ікол', biome: 3, hpK: 4.6, dmgK: 1, size: 1.8, loot: { silver: 6, crystal: 3, coin: 100 } },
  { id: 'c5', base: 'savage', n: 'Вождь Черепоголовів', biome: 4, hpK: 3.7, dmgK: 0.85, size: 1.6, loot: { obsidian: 5, totem: 2, coin: 140 } },
];

export const POWERS = {
  p1: { n: 'Руна Вітру', i: '🌪️', d: 'Витривалість відновлюється вдвічі швидше', dur: 300, cd: 900 },
  p2: { n: 'Руна Тіні', i: '🌑', d: '+35% швидкості руху', dur: 300, cd: 900 },
  p3: { n: 'Руна Трясовини', i: '🐍', d: 'Імунітет до отрути, +2 HP/с', dur: 300, cd: 900 },
  p4: { n: 'Руна Морозу', i: '🧊', d: '−40% отриманої шкоди, без холоду', dur: 300, cd: 900 },
  p5: { n: "Руна Полум'я", i: '🔥', d: '+50% шкоди', dur: 300, cd: 900 },
};

// raids: [soonest, latest] day of the next raid after the last one; raidLoss: the most pieces one raid may destroy
export const DIFFS = {
  peaceful: { n: 'Мирна', d: 'Вороги нападають лише у відповідь, без набігів', dmg: .5, hp: .75, raids: null, death: 'keep', stars: 0, passive: true },
  easy: { n: 'Легка', d: 'Слабші вороги, речі не губляться', dmg: .5, hp: .75, raids: [5, 8], raidLoss: 3, death: 'keep', stars: .03 },
  normal: { n: 'Нормальна', d: 'Як задумано: могила з речами після смерті', dmg: 1, hp: 1, raids: [3, 5], raidLoss: 6, death: 'grave', stars: .08 },
  hard: { n: 'Складна', d: 'Шкода ×1.3, HP ×1.25, частіші набіги та ★-вороги', dmg: 1.3, hp: 1.25, raids: [2, 4], raidLoss: 9, death: 'grave', stars: .18 },
  hardcore: { n: 'Хардкор', d: 'Шкода ×1.6, HP ×1.5, речі після смерті зникають', dmg: 1.6, hp: 1.5, raids: [2, 3], raidLoss: 12, death: 'lose', stars: .25 },
};

export const QUALITY = {
  ultra: { n: 'Ультра', pr: 2, ao: true, msaa: 4, shadow: 4096, shadowEvery: 1, grass: 90000, grassNearR: 24, grassFar: 70000, grassR: 64, view: 520, bloom: true },
  high: { n: 'Висока', pr: 1.5, ao: false, msaa: 0, shadow: 2048, shadowEvery: 2, grass: 55000, grassNearR: 20, grassFar: 40000, grassR: 50, view: 430, bloom: true },
  medium: { n: 'Середня', pr: 1.2, ao: false, msaa: 0, shadow: 2048, shadowEvery: 2, grass: 36000, grassNearR: 17, grassFar: 24000, grassR: 40, view: 340, bloom: true },
  low: { n: 'Низька', pr: 1, ao: false, msaa: 0, shadow: 1024, shadowEvery: 3, grass: 18000, grassNearR: 14, grassFar: 10000, grassR: 30, view: 260, bloom: false },
};
export const QUALITY_ORDER = ['low', 'medium', 'high', 'ultra'];
