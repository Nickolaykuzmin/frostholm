// Materials for the interface: wool, iron and carving are small height maps lit from the top left, sockets are drawn.
// Nothing is downloaded; each picture becomes a CSS variable (--t-wool, --t-slot, …).
const rnd = (x, y, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
function vn(x, y, px, py, s) { // tiling value noise
  const xi = Math.floor(x), yi = Math.floor(y), f = x - xi, t = y - yi, a = f * f * (3 - 2 * f), c = t * t * (3 - 2 * t);
  const r = (i, j) => rnd(((xi + i) % px + px) % px, ((yi + j) % py + py) % py, s);
  return (r(0, 0) * (1 - a) + r(1, 0) * a) * (1 - c) + (r(0, 1) * (1 - a) + r(1, 1) * a) * c;
}
export const fbm = (u, v, px, py, s) => vn(u * px, v * py, px, py, s) * .5 + vn(u * px * 2, v * py * 2, px * 2, py * 2, s + 1) * .27 + vn(u * px * 4, v * py * 4, px * 4, py * 4, s + 2) * .15 + vn(u * px * 8, v * py * 8, px * 8, py * 8, s + 3) * .08;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sm = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const mix = (a, b, k) => a + (b - a) * k, mix3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

// f(x, y) → { h: height in px, c: [r,g,b] 0..255, a: alpha, s: shine 0..1 }
export function lit(w, h, f, { tile = false, shin = 22 } = {}) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'), im = g.createImageData(w, h), px = new Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px[y * w + x] = f(x, y);
  const at = (x, y) => px[(tile ? (y + h) % h : clamp(y, 0, h - 1)) * w + (tile ? (x + w) % w : clamp(x, 0, w - 1))].h;
  const L = [-.42, -.68, .6], H = [-.24, -.39, .89];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = px[y * w + x], i = (y * w + x) * 4, nx = -(at(x + 1, y) - at(x - 1, y)) / 2, ny = -(at(x, y + 1) - at(x, y - 1)) / 2, l = Math.hypot(nx, ny, 1);
    const d = Math.max(0, (nx * L[0] + ny * L[1] + L[2]) / l), sp = Math.pow(Math.max(0, (nx * H[0] + ny * H[1] + H[2]) / l), shin) * (p.s || 0);
    for (let k = 0; k < 3; k++) im.data[i + k] = p.c[k] * (.3 + 1.15 * d) + sp * [205, 212, 220][k];
    im.data[i + 3] = 255 * (p.a ?? 1);
  }
  g.putImageData(im, 0, 0); return cv;
}

const IRON = [78, 82, 92], RUST = [70, 66, 66];
const ironAt = (u, v, s = 1) => { const f = fbm(u, v, 7 * s, 7 * s, 11), d = fbm(u, v, 22 * s, 22 * s, 17); return { h: f * 7 + d * 2.2, c: mix3(IRON, RUST, sm(.55, .8, f) * .55), s: .16 + .2 * d }; };
function iron() { return lit(256, 256, (x, y) => ironAt(x / 256, y / 256), { tile: true }); }
// midnight wool: the ground of every window
function wool() {
  return lit(256, 256, (x, y) => { const u = x / 256, v = y / 256, a = fbm(u, v, 5, 5, 3), t = fbm(u, v, 60, 60, 9), w = Math.sin(x * Math.PI / 2) * Math.sin(y * Math.PI / 2); return { h: t * 1.5 + w * .22, c: mix3([20, 28, 43], [29, 39, 58], a * .8 + t * .25), s: 0 }; }, { tile: true });
}
export function parchment(w = 512, h = 512) {
  return lit(w, h, (x, y) => { const u = x / 512, v = y / 512, a = fbm(u, v, 5, 5, 41), b = fbm(u, v, 50, 50, 43); return { h: a * 3 + b * 1.3, c: mix3([178, 156, 118], [212, 194, 156], a * .9 + b * .2), s: 0 }; }, { tile: true });
}
// sockets and troughs are drawn twice as fine as they are shown
const draw = (w, h, f) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; f(cv.getContext('2d')); return cv; };
function slot(on) { // a dark square with a thin edge: bronze, or gold when it is chosen
  return draw(176, 176, c => {
    const r = (d, k) => { c.beginPath(); c.roundRect(d, d, 176 - 2 * d, 176 - 2 * d, k); }, g = c.createLinearGradient(0, 0, 0, 176); r(4, 18); g.addColorStop(0, '#1d2636'); g.addColorStop(1, '#0e1420'); c.fillStyle = g; c.fill();
    const q = c.createRadialGradient(88, 80, 8, 88, 88, 98); q.addColorStop(0, on ? 'rgba(240, 184, 60, .34)' : 'rgba(120, 146, 190, .2)'); q.addColorStop(1, on ? 'rgba(240, 184, 60, .05)' : 'rgba(6, 9, 16, .42)'); c.fillStyle = q; c.fill();
    r(9, 14); c.strokeStyle = 'rgba(5, 8, 14, .85)'; c.lineWidth = 6; c.stroke(); r(5, 18); const e = c.createLinearGradient(0, 0, 0, 176); e.addColorStop(0, on ? '#ffe49a' : '#8d8064'); e.addColorStop(1, on ? '#d8942c' : '#554b39'); c.strokeStyle = e; c.lineWidth = on ? 7 : 4; c.stroke();
  });
}
function trough() { // a long narrow groove for bars, 9-slice
  return draw(160, 40, c => { c.beginPath(); c.roundRect(2, 2, 156, 36, 18); c.fillStyle = '#0a0e16'; c.fill(); c.strokeStyle = '#6e6146'; c.lineWidth = 3.4; c.stroke(); });
}
function mask(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); draw(g); return g.getImageData(0, 0, w, h).data; }
// carved lettering: the mask is blurred a few times, which gives rounded edges
export function relief(text, { font = '900 150px Cinzel', w = 1300, h = 210, c0 = [150, 164, 174], c1 = [226, 234, 238], track = '14px', deep = 1 } = {}) {
  const cut = b => mask(w, h, g => { g.filter = b ? `blur(${b}px)` : 'none'; g.fillStyle = '#fff'; g.font = font; g.letterSpacing = track; g.textBaseline = 'middle'; g.fillText(text, 14, h / 2); });
  const a = cut(0), b1 = cut(2), b2 = cut(6);
  return lit(w, h, (x, y) => { const i = (y * w + x) * 4 + 3, f = fbm(x / 512, y / 512, 6, 6, 3), chip = fbm(x / 512, y / 512, 34, 34, 8); return { h: (b1[i] / 255 * 5 + b2[i] / 255 * 12) * deep + f * 3.5 + chip * 2, c: mix3(c0, c1, clamp(1.15 - y / h + (f - .5) * .6)), a: a[i] / 255 * (1 - sm(.7, .78, chip) * .55), s: .5 }; }, { shin: 30 });
}
export function forge() {
  const set = (n, cv) => document.documentElement.style.setProperty('--t-' + n, `url(${cv.toDataURL()})`);
  set('wool', wool()); set('iron', iron()); set('slot', slot(false)); set('slot-on', slot(true)); set('trough', trough());
}
