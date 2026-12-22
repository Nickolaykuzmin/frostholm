// Hand-drawn SVG icons for materials (emoji were too vague for copper, iron, leather…).
import { ITEMS } from './config.js';

const svg = (body, vb = '0 0 48 48') => `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const ingot = (top, front, side, shine) => svg(`
  <polygon points="10,30 38,30 44,40 4,40" fill="${front}"/>
  <polygon points="14,20 34,20 38,30 10,30" fill="${top}"/>
  <polygon points="34,20 38,30 44,40 40,28" fill="${side}" opacity=".7"/>
  <polygon points="16,22 24,22 22,27 14,27" fill="${shine}" opacity=".8"/>
  <polygon points="10,30 38,30 44,40 4,40" fill="none" stroke="rgba(0,0,0,.35)" stroke-width="1.2"/>
  <polygon points="14,20 34,20 38,30 10,30" fill="none" stroke="rgba(0,0,0,.3)" stroke-width="1"/>`, '2 12 44 32');
const ore = (vein, shine) => svg(`<polygon points="7,33 11,18 23,9 36,13 43,27 35,39 16,41" fill="#6f6860"/><polygon points="11,18 23,9 30,15 20,22" fill="#948c82"/><polygon points="14,29 21,24 26,29 21,35" fill="${vein}"/><polygon points="28,17 35,18 36,25 30,26" fill="${vein}"/><polygon points="28,32 34,30 35,35 30,37" fill="${vein}"/><polygon points="16,28 21,25 22,28" fill="${shine}"/><polygon points="29,18 33,19 31,22" fill="${shine}"/><polygon points="7,33 11,18 23,9 36,13 43,27 35,39 16,41" fill="none" stroke="rgba(0,0,0,.45)" stroke-width="1.4"/>`);
const crown = (c, gem) => svg(`<polygon points="6,36 9,14 18,24 24,10 30,24 39,14 42,36" fill="${c}" stroke="rgba(0,0,0,.4)" stroke-width="1.4"/><rect x="6" y="34" width="36" height="6" rx="2" fill="${c}" stroke="rgba(0,0,0,.4)"/><circle cx="24" cy="29" r="4" fill="${gem}"/>`);
const ICONS = {
  wood: svg(`<g transform="rotate(-20 24 24)"><rect x="6" y="17" width="32" height="14" rx="3" fill="#8a5a32"/><rect x="6" y="17" width="32" height="4" fill="#a8743f"/><ellipse cx="38" cy="24" rx="5" ry="7" fill="#d8b07a" stroke="#6a4424" stroke-width="1.2"/><ellipse cx="38" cy="24" rx="2.5" ry="3.5" fill="none" stroke="#9a6a3a"/></g>`),
  stone: svg(`<polygon points="8,34 12,18 24,10 36,14 42,28 34,38 16,40" fill="#8d8c86"/><polygon points="12,18 24,10 30,16 20,22" fill="#b1b0aa"/><polygon points="8,34 12,18 20,22 18,36" fill="#6e6d68"/><polygon points="8,34 12,18 24,10 36,14 42,28 34,38 16,40" fill="none" stroke="rgba(0,0,0,.35)" stroke-width="1.2"/>`),
  copper: ingot('#e8935a', '#c2652e', '#8e4520', '#ffd0a8'),
  iron: ingot('#a7adb4', '#7c838b', '#5a6068', '#e6eaee'),
  silver: ingot('#eef2f7', '#c9d0d8', '#9aa3ad', '#ffffff'),
  copper_ore: ore('#e8935a', '#ffd0a8'), iron_ore: ore('#a5522e', '#d98a5c'), silver_ore: ore('#e6ecf3', '#ffffff'),
  obsidian: svg(`<polygon points="24,4 36,20 30,44 16,42 12,18" fill="#3a1f4a"/><polygon points="24,4 30,20 24,44 16,42 12,18" fill="#5b2f78"/><polygon points="24,4 28,16 22,22 16,16" fill="#b07ae0" opacity=".8"/><polygon points="24,4 36,20 30,44 16,42 12,18" fill="none" stroke="rgba(0,0,0,.4)" stroke-width="1.2"/>`),
  crystal: svg(`<polygon points="24,4 30,16 28,42 20,42 18,16" fill="#9fe8ff"/><polygon points="24,4 30,16 24,42 20,42" fill="#d8f6ff"/><polygon points="12,18 17,26 16,42 10,42 8,26" fill="#7fd0f0"/><polygon points="36,16 40,26 38,42 32,42 32,24" fill="#7fd0f0"/>`),
  leather: svg(`<path d="M14 8 Q24 12 34 8 Q38 14 42 14 Q38 24 40 34 Q34 36 32 42 Q24 38 16 42 Q14 36 8 34 Q10 24 6 14 Q10 14 14 8Z" fill="#8a5a36" stroke="#5a3a22" stroke-width="1.5"/><path d="M16 16 Q24 20 32 16 M14 26 Q24 30 34 26" stroke="#a87448" stroke-width="2" fill="none"/>`),
  tusk: svg(`<path d="M10 40 Q12 18 34 8 Q40 6 40 10 Q26 18 20 40 Z" fill="#f2ead6" stroke="#b8ab8a" stroke-width="1.5"/><path d="M14 36 Q18 22 32 12" stroke="#fff" stroke-width="2" fill="none" opacity=".7"/>`),
  bone: svg(`<g transform="rotate(-35 24 24)"><rect x="12" y="21" width="24" height="6" fill="#ece4cf"/><circle cx="11" cy="19" r="5" fill="#ece4cf"/><circle cx="11" cy="29" r="5" fill="#ece4cf"/><circle cx="37" cy="19" r="5" fill="#ece4cf"/><circle cx="37" cy="29" r="5" fill="#ece4cf"/></g>`),
  gland: svg(`<ellipse cx="24" cy="27" rx="14" ry="13" fill="#7a2a3a"/><ellipse cx="20" cy="22" rx="5" ry="4" fill="#c25a6a" opacity=".7"/><path d="M24 4 L24 14 M10 10 L18 18 M38 10 L30 18" stroke="#ddd" stroke-width="1.5"/><circle cx="28" cy="30" r="2" fill="#ffd0d8"/>`),
  slime: svg(`<path d="M24 6 Q36 22 36 30 A12 12 0 0 1 12 30 Q12 22 24 6Z" fill="#7cc23a" stroke="#4a8a1a" stroke-width="1.5"/><ellipse cx="19" cy="28" rx="3" ry="5" fill="#d8ff9a" opacity=".7"/>`),
  iceheart: svg(`<path d="M24 42 L8 24 A8 8 0 0 1 24 14 A8 8 0 0 1 40 24 Z" fill="#7fd6ff" stroke="#3a8ab8" stroke-width="1.5"/><polygon points="24,14 24,42 8,24" fill="#bfeeff" opacity=".6"/>`),
  totem: svg(`<rect x="15" y="6" width="18" height="36" rx="3" fill="#8a5a32" stroke="#5a3a22" stroke-width="1.5"/><circle cx="20" cy="16" r="2.5" fill="#ff6a2a"/><circle cx="28" cy="16" r="2.5" fill="#ff6a2a"/><rect x="19" y="24" width="10" height="3" fill="#3a2414"/><path d="M15 34 H33" stroke="#e8c088" stroke-width="2"/>`),
  t1: svg(`<path d="M10 40 Q12 18 34 8 Q40 6 40 10 Q26 18 20 40 Z" fill="#f2ead6"/><polygon points="30,14 22,26 28,26 20,40 34,22 27,22" fill="#7fd8ff" stroke="#2a7aa8"/>`),
  t2: crown('#d8d0c8', '#c22a2a'),
  t3: svg(`<ellipse cx="24" cy="24" rx="18" ry="12" fill="#f0e8a8" stroke="#8a7a2a" stroke-width="1.5"/><circle cx="24" cy="24" r="8" fill="#9cff3a"/><ellipse cx="24" cy="24" rx="2.5" ry="7" fill="#1a2a0a"/>`),
  t4: crown('#bfe8ff', '#3a8ad8'),
  t5: crown('#ff8a3a', '#ffe066'),
};
// html for an item icon: SVG when we have one, else the emoji
export function icon(id, size = 26) {
  const s = ICONS[id];
  return s ? `<span class="ico" style="width:${size}px;height:${size}px">${s}</span>` : `<span class="emo" style="font-size:${size * .85}px">${ITEMS[id]?.i ?? '?'}</span>`;
}
