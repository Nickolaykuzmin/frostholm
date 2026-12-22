// What coins can buy. Goods: [item, amount, price, bosses beaten]. Prices of goods stay above what gathering them is worth.
export const GOODS = [
  ['arrow', 20, 8, 0], ['wood', 30, 10, 0], ['stone', 30, 10, 0], ['leather', 3, 8, 0], ['cooked', 3, 6, 0], ['bread', 2, 9, 0], ['mead', 2, 12, 0], ['stew', 2, 14, 0],
  ['carrot_seeds', 3, 5, 0], ['barley_seeds', 3, 5, 0], ['treasure_map', 1, 20, 0], ['rumor', 1, 12, 0],
  ['copper', 5, 15, 0], ['tusk', 1, 12, 0], ['iron', 4, 24, 1], ['gland', 1, 18, 1], ['slime', 1, 24, 2], ['silver', 4, 40, 3], ['crystal', 1, 35, 3], ['iceheart', 1, 40, 3], ['obsidian', 3, 60, 4], ['totem', 1, 60, 4],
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
