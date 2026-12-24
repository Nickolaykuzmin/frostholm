// Questions and notices in the look of the game instead of the browser's own boxes.
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
function open(text, buttons) {
  return new Promise(done => {
    const d = document.createElement('div'); d.className = 'panel win'; d.style.cssText = 'display:flex;z-index:90';
    d.innerHTML = `<div class="brd modal askb"><p>${esc(text)}</p><div class="acts row2">${buttons.map(([v, n, w]) => `<button class="ibtn${w ? ' warm' : ''}" data-v="${v}">${esc(n)}</button>`).join('')}</div></div>`;
    const end = v => { removeEventListener('keydown', key, true); d.remove(); done(v); };
    const key = e => { e.stopPropagation(); if (e.code === 'Escape') { e.preventDefault(); end(false); } }; // the window below must not react
    d.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) end(b.dataset.v === '1'); }); addEventListener('keydown', key, true);
    document.body.append(d); d.querySelector('button:last-child').focus();
  });
}
// a list to pick from: rows of [value, name, small text]; null = nothing picked
export function choose(text, rows) {
  return new Promise(done => {
    const d = document.createElement('div'); d.className = 'panel win'; d.style.cssText = 'display:flex;z-index:90';
    d.innerHTML = `<div class="brd modal askb"><p>${esc(text)}</p><div class="picks">${rows.map(([, n, m], i) => `<button data-i="${i}"><b>${esc(n)}</b><span>${esc(m)}</span></button>`).join('')}</div><div class="acts row2"><button class="ibtn warm" data-no>Закрити</button></div></div>`;
    const end = v => { removeEventListener('keydown', key, true); d.remove(); done(v); }, key = e => { e.stopPropagation(); if (e.code === 'Escape') { e.preventDefault(); end(null); } };
    d.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) end(rows[+b.dataset.i][0]); else if (e.target.closest('[data-no]')) end(null); }); addEventListener('keydown', key, true);
    document.body.append(d); d.querySelector('[data-no]').focus();
  });
}
export const say = text => open(text, [[1, 'Зрозуміло', 1]]);
export const ask = (text, yes) => open(text, [[1, yes, 1], [0, 'Скасувати']]);
export const askDanger = (text, yes, no) => open(text, [[1, yes], [0, no, 1]]); // the safe answer is the bright one
