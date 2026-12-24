// What coins can buy. Goods: [item, amount, price, bosses beaten]. Prices of goods stay above what gathering them is worth.
export const GOODS = [
  ['arrow', 20, 8, 0], ['wood', 30, 10, 0], ['stone', 30, 10, 0], ['leather', 3, 8, 0], ['cooked', 3, 6, 0], ['bread', 2, 9, 0], ['mead', 2, 12, 0], ['stew', 2, 14, 0],
  ['carrot_seeds', 3, 5, 0], ['barley_seeds', 3, 5, 0], ['treasure_map', 1, 20, 0], ['rumor', 1, 12, 0],
  ['copper', 5, 15, 0], ['tusk', 1, 12, 0], ['iron', 4, 24, 1], ['gland', 1, 18, 1], ['slime', 1, 24, 2], ['silver', 4, 40, 3], ['crystal', 1, 35, 3], ['iceheart', 1, 40, 3], ['obsidian', 3, 60, 4], ['totem', 1, 60, 4], ['dust', 1, 15, 0], ['gold', 2, 60, 5],
];
// how many times each of the goods can be bought before the hourly delivery (a real hour)
export const STOCK = 5, RESTOCK = 3600e3;
// lasting training, five steps each
export const TRAIN_COST = [60, 120, 220, 360, 550];
export const TRAIN = {
  hp: { n: 'Гарт', i: '❤️', d: '+4 до здоров\'я' }, st: { n: 'Дихання', i: '⚡', d: '+5 до витривалості' },
  dmg: { n: 'Рука воїна', i: '⚔️', d: '+3% шкоди' }, luck: { n: 'Гостре око', i: '🍀', d: '+4% шанс подвійних ресурсів' },
};
// for BLESS_T seconds of play
export const BLESS_T = 600;
export const BLESS = {
  war: { n: 'Благословення меча', i: '🗡️', d: '+15% шкоди', price: 60 }, guard: { n: 'Благословення щита', i: '🛡️', d: '−15% отриманої шкоди', price: 60 },
  wind: { n: 'Благословення вітру', i: '💨', d: '+12% швидкості', price: 45 }, gold: { n: 'Благословення скарбу', i: '✨', d: 'Вдвічі більше монет із ворогів', price: 35 },
};
// dearer with every main boss beaten, and by half for each other blessing at work: about one barrow's coins for one of them
export const blessPrice = (id, bosses, others) => Math.round(BLESS[id].price * (1 + .4 * bosses) * (1 + .5 * others) / 5) * 5;

// Rare things: two runes and a few of these, new ones with every delivery. [item, amount, price, bosses beaten]
export const RARE = [
  ['dust', 5, 60, 0], ['blueprint', 1, 70, 0], ['potion_heal', 3, 45, 0], ['bomb', 6, 40, 0], ['potion_warm', 2, 35, 0],
  ['arrow_poison', 20, 45, 1], ['arrow_fire', 20, 45, 1], ['gland', 3, 50, 1], ['slime', 3, 65, 2], ['potion_anti', 3, 40, 2],
  ['arrow_frost', 20, 60, 3], ['iceheart', 2, 75, 3], ['crystal', 3, 95, 3], ['totem', 2, 110, 4], ['gold', 4, 110, 5],
];
export const runePrice = n => 60 + 40 * n;
