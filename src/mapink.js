// The maps are ink on parchment. A map picture from the world is turned into tints and ink lines once; the maps multiply it over the sheet.
import { parchment } from './forge.js';
let sheet = null; const made = new WeakMap();
export const paper = () => sheet ||= parchment();
export function inked(src) {
  if (made.has(src)) return made.get(src);
  const N = Math.max(512, src.width), cv = document.createElement('canvas'); cv.width = cv.height = N;
  const c = cv.getContext('2d', { willReadFrequently: true }); c.imageSmoothingQuality = 'high'; c.drawImage(src, 0, 0, N, N);
  const im = c.getImageData(0, 0, N, N), o = c.createImageData(N, N), d = im.data, q = o.data, k0 = N / 1024;
  const wat = i => d[i * 4 + 3] < 40 || d[i * 4 + 2] > d[i * 4] + 38, lum = i => (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3;
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
    const i = y * N + x, w = wat(i), R = d[i * 4], Gr = d[i * 4 + 1], X = x / k0 | 0, Y = y / k0 | 0; let t, ink = 0;
    if (w) { const e = Math.max(0, Math.min(1, Math.min(x, y, N - x, N - y) / N * 14)); t = [1 - .36 * e, 1 - .27 * e, 1 - .24 * e]; if ((Y + Math.round(Math.sin(X / 7) * 1.6)) % 9 === 0) ink = .24 * e; }
    else {
      const L = lum(i), green = Gr > R * 1.25; t = L > 150 ? [1, 1, 1] : green ? L > 75 ? [.93, .95, .76] : [.76, .8, .63] : [.85, .73, .58];
      ink = Math.max(0, Math.min(.62, (lum(i - 1 - N) - lum(i + 1 + N)) / 60));
      if (green && L < 75) { const tx = X % 13, ty = (Y + (Math.floor(X / 13) % 2) * 7) % 14; if (ty > 2 && ty < 11 && Math.abs(tx - 6) < (ty - 2) * .42) ink = Math.max(ink, .4); }
    }
    if (w !== wat(i + 1) || w !== wat(i + N) || w !== wat(i - 1)) ink = .85;
    for (let j = 0; j < 3; j++) q[i * 4 + j] = 255 * (t[j] * (1 - ink) + [.22, .13, .07][j] * ink); q[i * 4 + 3] = d[i * 4 + 3] < 40 ? 0 : 255;
  }
  c.putImageData(o, 0, 0); made.set(src, cv); return cv;
}
// how much of the land has been seen; cells: the 128×128 grid of explored places
let land = null;
export function seenShare(src, cells) {
  if (!land) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0, 128, 128); const d = g.getImageData(0, 0, 128, 128).data; land = []; for (let i = 0; i < 16384; i++) if (d[i * 4 + 2] <= d[i * 4] + 38) land.push(i); }
  let n = 0; for (const i of land) if (cells[i]) n++; return n / Math.max(1, land.length);
}
