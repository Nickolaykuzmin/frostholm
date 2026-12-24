// Materials for the interface: every surface is a small height map lit from the top left, so wood, iron and carving
// share one light. Nothing is downloaded; each picture becomes a CSS variable (--t-oak, --t-slot, …).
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

const OAK = [58, 45, 35], IRON = [70, 72, 75], RUST = [92, 62, 44];
const oakAt = (u, v, planks) => { // vertical boards
  const k = u * planks, id = Math.floor(k), e = Math.min(k - id, 1 - k + id) * 128 / planks * 4, gr = fbm(u + id * .37, v + rnd(id, 0, 3), 40, 3, 5 + id), big = fbm(u, v, 5, 3, 31);
  return { h: gr * 5.5 + sm(0, 3.5, e) * 4, c: mix3([34, 26, 20], OAK, clamp(gr * 1.3 - .2 + (big - .5) * .7 + (rnd(id, 4, 1) - .5) * .25)), s: .05 };
};
const ironAt = (u, v, s = 1) => { const f = fbm(u, v, 7 * s, 7 * s, 11), d = fbm(u, v, 22 * s, 22 * s, 17); return { h: f * 7 + d * 2.2, c: mix3(IRON, RUST, sm(.55, .8, f) * .55), s: .16 + .2 * d }; };

function oak() { return lit(512, 512, (x, y) => oakAt(x / 512, y / 512, 4), { tile: true }); }
function iron() { return lit(256, 256, (x, y) => ironAt(x / 256, y / 256), { tile: true }); }
function hide() { // dark leather for lists
  return lit(256, 256, (x, y) => { const u = x / 256, v = y / 256, a = fbm(u, v, 26, 26, 3), b = fbm(u, v, 4, 4, 9); return { h: a * 4, c: mix3([30, 24, 20], [48, 38, 31], b), s: .05 }; }, { tile: true });
}
export function parchment(w = 512, h = 512) {
  return lit(w, h, (x, y) => { const u = x / 512, v = y / 512, a = fbm(u, v, 5, 5, 41), b = fbm(u, v, 50, 50, 43); return { h: a * 3 + b * 1.3, c: mix3([178, 156, 118], [212, 194, 156], a * .9 + b * .2), s: 0 }; }, { tile: true });
}
// chamfered box: >0 inside, distance to the edge in px
const box = (x, y, w, h, c) => Math.min(x, y, w - x, h - y, (x + y - c) * .707, (w - x + y - c) * .707, (x + h - y - c) * .707, (w - x + h - y - c) * .707);

function slot(on) { // a socket hammered into iron: rim + sunken leather
  const N = 128;
  return lit(N, N, (x, y) => {
    const d = box(x + .5, y + .5, N, N, 22), ir = ironAt(x / N, y / N, .8), rim = 11;
    if (d < rim) { const k = d / rim; return { h: ir.h * .55 + Math.sin(clamp(k) * Math.PI) * 5.5, c: on ? mix3(ir.c, [150, 178, 190], .5) : ir.c, a: clamp(d + .5), s: ir.s * 1.6 }; }
    const g = fbm(x / N, y / N, 13, 13, 7), dish = sm(rim, 46, d); return { h: -4 * sm(rim, rim + 5, d) + g * 1.6, c: mix3([15, 13, 12], on ? [52, 66, 74] : [38, 32, 28], dish), s: .03 };
  });
}
function plate(warm) { // iron plate for buttons, 9-slice
  const W = 320, Hh = 72;
  return lit(W, Hh, (x, y) => {
    const d = box(x + .5, y + .5, W, Hh, 18), ir = ironAt(x / 256, y / 256, 1); let h = ir.h * .8 + sm(0, 5, d) * 5 - sm(7, 9, d) * 1.6 + sm(9, 11, d) * 1.6, c = warm ? mix3(ir.c, [120, 44, 30], .72) : mix3(ir.c, [40, 40, 42], .45);
    for (const rx of [19, W - 19]) { const r = Math.hypot(x - rx, y - Hh / 2); if (r < 5.5) { h += Math.sqrt(30.25 - r * r) * 1.1; c = [105, 104, 102]; } }
    return { h, c, a: clamp(d + .5), s: ir.s };
  });
}
function trough() { // a long narrow socket for bars, 9-slice
  const W = 160, Hh = 40; return lit(W, Hh, (x, y) => { const d = box(x + .5, y + .5, W, Hh, 14), ir = ironAt(x / 200, y / 200, 1); return d < 7 ? { h: ir.h * .5 + Math.sin(d / 7 * Math.PI) * 4, c: ir.c, a: clamp(d + .5), s: ir.s * 1.5 } : { h: -3, c: [14, 12, 12], s: 0 }; });
}
function frame() { // carved two-strand braid between iron edges, 9-slice (40 px)
  const W = 208, B = 40, P = 64;
  const strip = (t, s) => { // t along the edge, s across: 0 outer … B inner
    const ed = Math.min(s, B - s), g = fbm(t / 128, s / 128, 6, 50, 5); if (ed < 5) return { h: Math.sin(ed / 5 * Math.PI) * 3 + g * 2, c: IRON, s: .35 };
    let h = g * 2 - 3, c = [30, 22, 17]; const m = s - B / 2;
    for (const i of [0, 1]) { const a = t / P * Math.PI * 2 + i * Math.PI, q = Math.abs(m - 8 * Math.sin(a)) / 4.6; if (q < 1) { const z = Math.sqrt(1 - q * q) * 5 + 2.4 * Math.cos(a) + g * 2.2; if (z > h) { h = z; c = mix3([70, 53, 39], [104, 82, 60], g); } } }
    return { h, c, s: .08 };
  };
  return lit(W, W, (x, y) => {
    const l = x, t = y, r = W - 1 - x, b = W - 1 - y, nx = Math.min(l, r), ny = Math.min(t, b);
    if (nx < B && ny < B) { const ir = ironAt(x / 256, y / 256, 1), e = Math.min(nx, ny, B - nx, B - ny), q = Math.hypot(nx - B / 2, ny - B / 2); let h = ir.h * .7 + sm(0, 4, e) * 4, c = ir.c; if (q < 10) { h += Math.sqrt(100 - q * q) * .9; c = [98, 98, 98]; } else if (q < 13) h -= 2; return { h, c, a: nx + ny < 8 ? 0 : 1, s: .4 }; }
    if (ny < B) return strip(x - B, ny); if (nx < B) return strip(y - B, nx); return { h: 0, c: [0, 0, 0], a: 0 };
  });
}
function mask(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); draw(g); return g.getImageData(0, 0, w, h).data; }
function ring() { // minimap ring: the 24 runes of the elder futhark cut into iron
  const N = 440, R = N / 2, runes = [...'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ'];
  const m = mask(N, N, g => { g.fillStyle = '#fff'; g.font = '600 23px "Noto Sans Runic", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.filter = 'blur(.7px)'; runes.forEach((q, i) => { g.save(); g.translate(R, R); g.rotate(i / 24 * Math.PI * 2 + Math.PI / 24); g.fillText(q, 0, -R + 20); g.restore(); }); });
  return lit(N, N, (x, y) => {
    const r = Math.hypot(x - R + .5, y - R + .5), d = Math.min(R - 1 - r, r - (R - 38)), ir = ironAt(x / 256, y / 256, 1), k = m[(y * N + x) * 4 + 3] / 255; if (d < 0) return { h: 0, c: [0, 0, 0], a: clamp(d + 1) };
    return { h: ir.h * .7 + sm(0, 6, d) * 6 - k * 5, c: mix3(ir.c, [16, 14, 13], k * .75), a: clamp(d + .5), s: ir.s * 1.3 * (1 - k) };
  });
}
// carved lettering: the mask is blurred a few times, which gives rounded edges
export function relief(text, { font = '900 150px Cinzel', w = 1300, h = 210, c0 = [150, 164, 174], c1 = [226, 234, 238], track = '14px', deep = 1 } = {}) {
  const draw = b => mask(w, h, g => { g.filter = b ? `blur(${b}px)` : 'none'; g.fillStyle = '#fff'; g.font = font; g.letterSpacing = track; g.textBaseline = 'middle'; g.fillText(text, 14, h / 2); });
  const a = draw(0), b1 = draw(2), b2 = draw(6);
  return lit(w, h, (x, y) => { const i = (y * w + x) * 4 + 3, f = fbm(x / 512, y / 512, 6, 6, 3), chip = fbm(x / 512, y / 512, 34, 34, 8); return { h: (b1[i] / 255 * 5 + b2[i] / 255 * 12) * deep + f * 3.5 + chip * 2, c: mix3(c0, c1, clamp(1.15 - y / h + (f - .5) * .6)), a: a[i] / 255 * (1 - sm(.7, .78, chip) * .55), s: .5 }; }, { shin: 30 });
}
export function forge() {
  const set = (n, cv) => document.documentElement.style.setProperty('--t-' + n, `url(${cv.toDataURL()})`);
  set('oak', oak()); set('iron', iron()); set('hide', hide()); set('parch', parchment()); set('slot', slot(false)); set('slot-on', slot(true));
  set('plate', plate(false)); set('plate-warm', plate(true)); set('trough', trough()); set('frame', frame()); set('ring', ring());
}
