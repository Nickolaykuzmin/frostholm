// The maps are painted on parchment: what has been seen is in colour, the rest is bare sheet. A map picture from the world is turned
// into flat paint with ink lines, small trees and waves once, and laid over the sheet.
import { parchment } from './forge.js';
let sheet = null; const made = new WeakMap();
export const paper = () => sheet ||= parchment();
const SEA = [[24, 58, 98], [60, 124, 158]], mix = (a, b, k) => a + (b - a) * k, h2 = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
export function inked(src) {
  if (made.has(src)) return made.get(src);
  const N = Math.max(1024, src.width), make = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; }, cv = make(), c = cv.getContext('2d', { willReadFrequently: true }); c.imageSmoothingQuality = 'high'; c.drawImage(src, 0, 0, N, N);
  const d = c.getImageData(0, 0, N, N).data, o = c.createImageData(N, N), q = o.data, wat = i => d[i * 4 + 3] < 40 || d[i * 4 + 2] > d[i * 4] + 38, lum = i => (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3;
  // how near the shore is: the land, blurred
  const m = make(), g = m.getContext('2d', { willReadFrequently: true }), im = g.createImageData(N, N); for (let i = 0; i < N * N; i++) im.data[i * 4 + 3] = wat(i) ? 0 : 255; g.putImageData(im, 0, 0); const s = make(), sg = s.getContext('2d', { willReadFrequently: true }); sg.filter = 'blur(14px)'; sg.drawImage(m, 0, 0); const near = sg.getImageData(0, 0, N, N).data;
  const trees = [], peaks = [];
  for (let y = 2; y < N - 2; y++) for (let x = 2; x < N - 2; x++) {
    const i = y * N + x, w = wat(i), R = d[i * 4], G = d[i * 4 + 1], B = d[i * 4 + 2]; let t, ink = 0;
    if (w) { const k = Math.min(1, near[i * 4 + 3] / 110); t = [0, 1, 2].map(j => mix(SEA[0][j], SEA[1][j], k)); const v = (y + Math.round(Math.sin(x / 9) * 2)) % 15, on = h2(Math.floor(x / 26), Math.floor(y / 15)) > .45; if (v === 0 && on && k < .8) t = t.map(e => e + 26); if (k > .62 && k < .72) t = t.map(e => e + 22); }
    else {
      const L = lum(i), green = G > R * 1.14, hill = Math.max(-1, Math.min(1, (lum(i + 2 + 2 * N) - lum(i - 2 - 2 * N)) / 46)), f = .9 + .16 * h2(x >> 2, y >> 2);
      t = L > 150 ? [222, 230, 240] : green ? L > 72 ? [136, 156, 78] : [70, 104, 66] : R < 74 ? [84, 68, 66] : [158, 130, 88]; t = t.map(e => e * f * (1 + hill * .3));
      if (green && L <= 72 && x % 15 === 0 && y % 13 === 0 && h2(x, y) > .25) trees.push([x + h2(y, x) * 9, y + h2(x + 3, y) * 8, 1]); else if (green && L > 72 && x % 29 === 0 && y % 27 === 0 && h2(x, y) > .62) trees.push([x + h2(y, x) * 14, y + h2(x + 3, y) * 14, 0]); if (L > 150 && x % 34 === 0 && y % 30 === 0 && h2(x, y) > .35) peaks.push([x + h2(y, x) * 14, y]);
    }
    if (w !== wat(i + 1) || w !== wat(i + N) || w !== wat(i - 1) || w !== wat(i - N)) ink = .88;
    for (let j = 0; j < 3; j++) q[i * 4 + j] = t[j] * (1 - ink) + [38, 26, 20][j] * ink; q[i * 4 + 3] = d[i * 4 + 3] < 40 ? 0 : 255;
  }
  c.putImageData(o, 0, 0); c.lineJoin = 'round';
  for (const [x, y, dark] of trees) { if (wat(Math.min(N - 1, Math.round(y)) * N + Math.min(N - 1, Math.round(x)))) continue; c.lineWidth = 1; c.strokeStyle = 'rgba(24, 30, 20, .8)'; c.fillStyle = dark ? '#35593e' : '#5f7f3c'; c.beginPath(); if (dark) { c.moveTo(x, y - 11); c.lineTo(x + 5, y); c.lineTo(x - 5, y); c.closePath(); } else c.arc(x, y - 4, 4.4, 0, 7); c.fill(); c.stroke(); c.fillStyle = 'rgba(255, 255, 220, .22)'; c.beginPath(); if (dark) { c.moveTo(x, y - 11); c.lineTo(x, y); c.lineTo(x - 5, y); } else c.arc(x - 1.4, y - 5.4, 2.2, 0, 7); c.fill(); }
  for (const [x, y] of peaks) { c.fillStyle = '#8390ab'; c.strokeStyle = 'rgba(34, 40, 60, .85)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x, y - 17); c.lineTo(x + 13, y + 3); c.lineTo(x - 12, y + 3); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#f3f7ff'; c.beginPath(); c.moveTo(x, y - 17); c.lineTo(x + 6, y - 7); c.lineTo(x + 2, y - 9); c.lineTo(x - 1, y - 5); c.lineTo(x - 6.5, y - 6); c.closePath(); c.fill(); }
  made.set(src, cv); return cv;
}
// how much of the land has been seen; cells: the 128×128 grid of explored places
let land = null;
export function seenShare(src, cells) {
  if (!land) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0, 128, 128); const d = g.getImageData(0, 0, 128, 128).data; land = []; for (let i = 0; i < 16384; i++) if (d[i * 4 + 2] <= d[i * 4] + 38) land.push(i); }
  let n = 0; for (const i of land) if (cells[i]) n++; return n / Math.max(1, land.length);
}
