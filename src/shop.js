// What coins can buy. Goods: [item, amount, price, bosses beaten]. Prices of goods stay above what gathering them is worth.
export const GOODS = [
  ['arrow', 20, 8, 0], ['wood', 30, 10, 0], ['stone', 30, 10, 0], ['leather', 3, 8, 0], ['cooked', 3, 6, 0], ['bread', 2, 9, 0], ['mead', 2, 12, 0], ['stew', 2, 14, 0],
  ['carrot_seeds', 3, 5, 0], ['barley_seeds', 3, 5, 0], ['treasure_map', 1, 20, 0], ['rumor', 1, 12, 0],
  ['copper', 5, 15, 0], ['tusk', 1, 12, 0], ['iron', 4, 24, 1], ['gland', 1, 18, 1], ['slime', 1, 24, 2], ['silver', 4, 40, 3], ['crystal', 1, 35, 3], ['iceheart', 1, 40, 3], ['obsidian', 3, 60, 4], ['totem', 1, 60, 4], ['dust', 1, 15, 0], ['gold', 2, 60, 5],
];
// how many times each of the goods can be bought before the hourly delivery (a real hour)
export const STOCK = 5, RESTOCK = 3600e3;
// lasting training, five steps each
export const TRAIN_COST = [40, 80, 150, 250, 400];
export const TRAIN = {
  hp: { n: 'Гарт', i: '❤️', d: '+4 до здоров\'я' }, st: { n: 'Дихання', i: '⚡', d: '+5 до витривалості' },
  dmg: { n: 'Рука воїна', i: '⚔️', d: '+3% шкоди' }, luck: { n: 'Гостре око', i: '🍀', d: '+4% шанс подвійних ресурсів' },
};
// for BLESS_T seconds of play
export const BLESS_T = 600;
export const BLESS = {
  war: { n: 'Благословення меча', i: '🗡️', d: '+15% шкоди', price: 25 }, guard: { n: 'Благословення щита', i: '🛡️', d: '−15% отриманої шкоди', price: 25 },
  wind: { n: 'Благословення вітру', i: '💨', d: '+12% швидкості', price: 20 }, gold: { n: 'Благословення скарбу', i: '✨', d: 'Вдвічі більше монет із ворогів', price: 15 },
};

// Rare gear: a few random pieces, new ones with every delivery. RARE[n] is on sale once n bosses are beaten.
export const RARE = [
  { price: 45, ids: ['club_stone', 'spear', 'shield_wood', 'armor_lea', 'boots_lea', 'amu_hp1'] },
  { price: 90, ids: ['sword_cu', 'spear_cu', 'axe_cu', 'club_stone', 'shield_cu', 'armor_cu', 'boots_fur', 'amu_st1', 'amu_dmg1'] },
  { price: 160, ids: ['sword_fe', 'spear_fe', 'club_fe', 'axe_fe', 'shield_fe', 'armor_fe', 'bow_fe', 'boots_fe', 'bow_spirit'] },
  { price: 260, ids: ['sword_ag', 'spear_ag', 'club_ag', 'bow_ag', 'armor_ag', 'shield_ag', 'boots_ag', 'amu_hp2', 'amu_st2', 'amu_dmg2', 'shield_moss'] },
  { price: 400, ids: ['sword_ob', 'spear_ob', 'club_ob', 'bow_ob', 'axe_drowned', 'armor_ag', 'shield_ag', 'boots_ag', 'shield_moss'] },
];
export const rarePrice = (t, L, fx) => Math.round((RARE[t].price * (1 + .25 * L) + (fx ? 30 + 30 * t : 0)) / 5) * 5;
export const runePrice = n => 60 + 40 * n;
