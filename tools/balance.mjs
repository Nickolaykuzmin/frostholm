// Prints how long each boss lasts and how many blows a hero stands: node tools/balance.mjs
// Counted from the numbers in src/config.js for a hero who strikes without a pause and never dodges. A real fight takes two or three times longer.
// Fights played by the game itself: (await import('/tools/checks.js')).balance() in the browser console.
import * as C from '../src/config.js';
const BOOTS = { armor_lea: 'boots_lea', armor_cu: 'boots_fur', armor_fe: 'boots_fe', armor_ag: 'boots_ag', armor_au: 'boots_ag' };
const HERO = { // one row for each land: weapon, armour, their level, hero level, talent points in strength / health / armour, food health, amulet [strength, level]
  'щойно дійшов': [['club_stone', 'armor_lea', 0, 2, 0, 40], ['sword_cu', 'armor_cu', 0, 5, 0, 60], ['sword_fe', 'armor_fe', 0, 8, 0, 75], ['sword_ag', 'armor_ag', 0, 11, 0, 85], ['sword_ob', 'armor_ag', 0, 14, 0, 95]],
  'усе прокачав': [['spear', 'armor_lea', 3, 6, 2, 40], ['sword_cu', 'armor_cu', 3, 12, 4, 60, 'amu_dmg1', 2], ['sword_fe', 'armor_fe', 3, 18, 6, 75, 'amu_dmg1', 3], ['sword_ag', 'armor_ag', 3, 24, 8, 85, 'amu_dmg2', 2], ['sword_ob', 'armor_au', 3, 30, 10, 95, 'amu_dmg3', 3]],
};
const count = (b, [w, a, L, lvl, tal, food, am, aL]) => {
  const e = C.EQUIP[w], t = C.wtype(e), k = C.RESIST[b.id]?.[C.dtypeOf(e)] ?? 1;
  const hit = C.dmgAt(e, L) * t.dmg * (1 + tal * .04) * (1 + (am ? C.amuAt(C.EQUIP[am], aL) : 0)) * k, hp = 25 + food + tal * 5 + lvl - 1;
  return [Math.round(b.hp / (hit * 3.5 / (1.39 * t.t))), +(hp / (b.dmg * Math.max(.25, (1 - C.armorAt(C.EQUIP[a], L) - C.guardAt(C.EQUIP[BOOTS[a]], L)) * (1 - tal * .03)))).toFixed(1)];
};
for (const [title, list] of [['Боси', C.BOSSES], ['Володарі', C.LORDS]]) {
  console.log(`\n${title}: секунд ударів до перемоги / скільки ударів витримає герой`);
  for (const b of list) console.log(`  ${b.n.padEnd(20)} здоров'я ${String(b.hp).padStart(5)}, шкода ${String(b.dmg).padStart(2)}  ` + Object.entries(HERO).map(([n, h]) => { const [t, q] = count(b, h[b.biome]); return `${n}: ${t} с / ${q}`; }).join('   '));
}
for (const [n, h] of Object.entries(HERO)) { const t = C.BOSSES.map(b => count(b, h[b.biome])[0]); if (t.some((x, i) => i && x < t[i - 1])) console.log(`\nУВАГА: для героя «${n}» якийсь бос падає швидше за попереднього: ${t.join(', ')}`); }
