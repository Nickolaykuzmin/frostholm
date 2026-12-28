// Procedural audio (Web Audio API, no files): adaptive Nordic-style music, sound effects, ambience.
// Music reacts to mood (menu / day / night / combat / boss) and biome (each biome has its own key & timbre).

let ctx = null, master, musicBus, sfxBus, ambBus, reverb, revMusic, revSend, noiseBuf;
const vol = { music: .6, sfx: .8 };

// ---------- setup ----------
export function start() {
  if (ctx) return wake();
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC({ latencyHint: 'interactive' });
  // Out: gentle levelling, then a limiter, so a roar or thunder never jumps out in headphones. Rumble below hearing is cut.
  const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -5; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .002; lim.release.value = .12; const trim = ctx.createGain(); trim.gain.value = .5; lim.connect(trim); trim.connect(ctx.destination); // browsers add gain of their own to compressors: take it back
  const air = ctx.createBiquadFilter(); air.type = 'highshelf'; air.frequency.value = 7000; air.gain.value = -2.5; air.connect(lim);
  const low = ctx.createBiquadFilter(); low.type = 'highpass'; low.frequency.value = 30; low.connect(air);
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 14; comp.ratio.value = 3; comp.attack.value = .008; comp.release.value = .22; comp.connect(low);
  watchOutput();
  master = ctx.createGain(); master.gain.value = .9; master.connect(comp);
  reverb = ctx.createConvolver(); reverb.buffer = impulse(3.2, 2.6); revSend = ctx.createGain(); 
  revMusic = ctx.createGain(); revSend.connect(reverb); revMusic.connect(reverb); reverb.connect(master); // echoes obey the sliders too: revMusic the music one, revSend the sounds one
  musicBus = ctx.createGain(); musicBus.connect(master); sfxBus = ctx.createGain(); sfxBus.connect(master); ambBus = ctx.createGain(); ambBus.connect(master);
  for (const [bus, v] of levels()) bus.gain.value = v;
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  initMusic(); initAmbience();
  setInterval(schedule, 60);
}
// Headphones plugged in, pulled out or a Bluetooth pair switching over: browsers may pause the sound. Bring it back by itself.
function wake() { if (ctx && ctx.state !== 'running' && ctx.state !== 'closed' && !document.hidden) ctx.resume().catch(() => {}); }
function watchOutput() {
  ctx.onstatechange = () => setTimeout(wake, 150);
  navigator.mediaDevices?.addEventListener?.('devicechange', () => { wake(); setTimeout(wake, 600); setTimeout(wake, 2000); });
  document.addEventListener('visibilitychange', wake); addEventListener('focus', wake);
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, wake, { passive: true });
}
const side = (p, dest) => { const s = ctx.createStereoPanner(); s.pan.value = p; s.connect(dest); return s; };
// the ear hears loudness as a curve, so the lower half of a slider is really quiet and 0 is silence
const levels = () => { const m = vol.music ** 1.7, s = vol.sfx ** 1.7; return [[musicBus, m * .6], [revMusic, m * .33], [sfxBus, s], [ambBus, s * .7], [revSend, s * .5]]; };
export function setVolume(music, sfx) {
  vol.music = music; vol.sfx = sfx; if (!ctx) return;
  for (const [bus, v] of levels()) { bus.gain.cancelScheduledValues(ctx.currentTime); bus.gain.setTargetAtTime(v, ctx.currentTime, .08); }
}
function impulse(sec, decay) {
  const n = ctx.sampleRate * sec, b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
  return b;
}
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function env(g, t, a, peak, dur, rel = .3) {
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.setTargetAtTime(0, t + a + dur, rel);
}
function osc(type, f, t, stopAt, dest) { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(dest); o.start(t); o.stop(stopAt); return o; }
function noise(t, dur, dest, rate = 1) { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = rate; s.loop = true; s.connect(dest); s.start(t, Math.random() * 1.5); s.stop(t + dur); return s; }
function filt(type, f, q = 1, dest) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(dest); return b; }
function gain(v, dest) { const g = ctx.createGain(); g.gain.value = v; g.connect(dest); return g; }

// ---------- music ----------
const SCALES = { dorian: [0, 2, 3, 5, 7, 9, 10], aeolian: [0, 2, 3, 5, 7, 8, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], phrygdom: [0, 1, 4, 5, 7, 8, 10] };
const KEYS = [
  { root: 50, scale: 'dorian', prog: [0, 6, 3, 4], bright: 1 },     // Зелені Пагорби — D дорійський, світлий
  { root: 45, scale: 'aeolian', prog: [0, 5, 6, 4], bright: .75 },  // Сутінковий Бір — A мінор
  { root: 52, scale: 'phrygian', prog: [0, 1, 0, 6], bright: .45 }, // Гнилі Топи — E фригійський, сирий
  { root: 47, scale: 'aeolian', prog: [0, 3, 5, 6], bright: 1.2 },  // Крижані Вершини — B мінор, повітряний
  { root: 49, scale: 'phrygdom', prog: [0, 1, 6, 1], bright: .6 },  // Згарища — C# фригійський домінантовий
];
const MOODS = {
  menu: { bpm: 60, drone: .32, pad: .5, mel: .55, drum: 0, hb: 0 },
  day: { bpm: 64, drone: .22, pad: .42, mel: .45, drum: 0, hb: 0 },
  night: { bpm: 52, drone: .42, pad: .28, mel: .22, drum: 0, hb: .5 },
  combat: { bpm: 100, drone: .4, pad: .26, mel: .32, drum: .8, hb: 0 },
  boss: { bpm: 116, drone: .55, pad: .3, mel: .45, drum: 1, hb: 0 },
};
const M = { mood: 'menu', biome: 0, next: 0, beat: 0, bar: 0, melDeg: 7, cur: { ...MOODS.menu }, drone: null };
function initMusic() {
  const out = gain(1, musicBus); const send = gain(.6, revMusic);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; lp.Q.value = 2;
  const dg = ctx.createGain(); dg.gain.value = 0; lp.connect(dg); dg.connect(out); dg.connect(send);
  const oscs = [0, 7, 12].map((iv, i) => { const o = ctx.createOscillator(); o.type = i === 2 ? 'triangle' : 'sawtooth'; o.detune.value = (i - 1) * 6; o.connect(lp); o.start(); return { o, iv }; });
  const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = .07; lg.gain.value = 220; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
  M.drone = { oscs, dg, lp }; M.out = out; M.send = send;
  setDroneKey();
  M.next = ctx.currentTime + .2;
}
function setDroneKey() {
  const k = KEYS[M.biome], t = ctx.currentTime;
  for (const { o, iv } of M.drone.oscs) o.frequency.setTargetAtTime(mtof(k.root - 12 + iv), t, 1.5);
  M.drone.lp.frequency.setTargetAtTime(380 + 260 * k.bright, t, 2);
}
export function setMusic(mood, biome) {
  if (!ctx) return;
  if (biome !== M.biome) { M.biome = biome; setDroneKey(); }
  if (mood !== M.mood) { const now = ctx.currentTime; M.mood = mood; if (mood === 'boss' || mood === 'combat' && now > (M.sting || 0)) { M.sting = now + 25; stinger(mood); } } // not at every small scuffle
}
const deg = (k, d, oct = 0) => { const sc = SCALES[k.scale], n = sc.length; const o = Math.floor(d / n); return k.root + sc[((d % n) + n) % n] + 12 * (o + oct); };
function schedule() {
  if (!ctx || ctx.state !== 'running') return;
  const tgt = MOODS[M.mood];
  for (const key in tgt) M.cur[key] += (tgt[key] - M.cur[key]) * .04; // smooth crossfade between moods
  M.drone.dg.gain.setTargetAtTime(M.cur.drone * .16, ctx.currentTime, .5);
  if (M.next < ctx.currentTime - .05) M.next = ctx.currentTime + .06; // after a pause go on from here, not with all the missed notes at once
  while (M.next < ctx.currentTime + .25) { playBeat(M.next); M.next += 60 / M.cur.bpm / 2; } // eighth notes
}
function playBeat(t) {
  const k = KEYS[M.biome], c = M.cur, e = M.beat % 8, beatLen = 60 / c.bpm;
  if (e === 0) {
    M.bar++;
    if (M.bar % 2 === 1) { const d = k.prog[Math.floor(M.bar / 2) % k.prog.length]; pad([d, d + 2, d + 4, d + 7].map(x => deg(k, x)), t, beatLen * 8, c.pad, k.bright); bassNote(deg(k, d, -1), t, beatLen * 7.5, c.pad); }
  }
  // melody: sparse random walk over a pentatonic-ish subset, phrases with rests
  if (e % 2 === 0 && Math.random() < c.mel * (M.bar % 4 === 0 ? .3 : .65)) {
    const steps = [-2, -1, -1, 1, 1, 2, 0, 3, -3]; M.melDeg = Math.max(3, Math.min(13, M.melDeg + steps[Math.floor(Math.random() * steps.length)]));
    const dur = beatLen * (Math.random() < .4 ? 2 : 1) * (M.mood === 'boss' ? .5 : 1);
    lead(deg(k, M.melDeg, 1), t, dur, .9 * Math.min(1, c.mel * 1.6), k.bright);
  }
  // drums
  if (c.drum > .05) {
    const pat = M.mood === 'boss' ? [1, 0, .5, 1, 0, 1, .5, .7] : [1, 0, 0, .6, 0, .8, 0, .4];
    if (pat[e]) drum(t, pat[e] * c.drum, e === 0 ? 1 : .85);
    if (e % 2 === 1 && Math.random() < c.drum * .5) shaker(t, c.drum * .35);
  }
  if (c.hb > .05 && (e === 0 || e === 1)) drum(t, c.hb * (e ? .45 : .6), .7); // slow heartbeat at night
  M.beat++;
}
function pad(notes, t, dur, amp, bright) {
  if (amp < .02) return;
  const g = ctx.createGain(); const lp = filt('lowpass', 900 + 900 * bright, .7, g); g.connect(M.out); g.connect(M.send);
  env(g, t, dur * .3, .05 * amp, dur * .45, dur * .2);
  const L = side(-.45, lp), R = side(.45, lp); // one voice to each ear, a little apart
  for (const n of notes) for (const dt of [-7, 7]) { const o = osc(n % 2 ? 'triangle' : 'sawtooth', mtof(n), t, t + dur * 1.4, dt < 0 ? L : R); o.detune.value = dt; }
}
function bassNote(n, t, dur, amp) {
  const g = ctx.createGain(); g.connect(M.out); env(g, t, .4, .09 * amp, dur * .6, .6);
  osc('sine', mtof(n), t, t + dur + 2, g);
}
function lead(n, t, dur, amp, bright) {
  // breathy flute / bowed-lyre hybrid: sine + filtered triangle + noise breath, vibrato
  const g = ctx.createGain(); g.connect(side(Math.sin(n * 1.7) * .3, M.out)); const s = gain(.9, M.send); g.connect(s);
  env(g, t, .08, .07 * amp, dur * .7, .25);
  const vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = 5.2; vg.gain.value = 0; vg.gain.linearRampToValueAtTime(7, t + .3); vib.connect(vg); vib.start(t); vib.stop(t + dur + 1.5);
  const o1 = osc('sine', mtof(n), t, t + dur + 1.5, g); vg.connect(o1.detune);
  const lp = filt('lowpass', 1400 * bright + 600, 1, g); const o2 = osc('triangle', mtof(n), t, t + dur + 1.5, lp); o2.detune.value = 4; vg.connect(o2.detune);
  const bg = ctx.createGain(); bg.connect(g); env(bg, t, .03, .25, .08, .05); noise(t, .4, filt('bandpass', mtof(n) * 2, 2, bg));
}
function drum(t, amp, pitch = 1) {
  const g = ctx.createGain(); g.connect(M.out); const s = gain(.4, M.send); g.connect(s);
  g.gain.setValueAtTime(.55 * amp, t); g.gain.exponentialRampToValueAtTime(.001, t + .5);
  const o = osc('sine', 110 * pitch, t, t + .6, g); o.frequency.exponentialRampToValueAtTime(45 * pitch, t + .35);
  const ng = ctx.createGain(); ng.connect(g); ng.gain.setValueAtTime(.4, t); ng.gain.exponentialRampToValueAtTime(.001, t + .08);
  noise(t, .1, filt('lowpass', 1200, 1, ng));
}
function shaker(t, amp) { const g = ctx.createGain(); g.connect(side(.35, M.out)); g.gain.setValueAtTime(.12 * amp, t); g.gain.exponentialRampToValueAtTime(.001, t + .09); noise(t, .1, filt('highpass', 6000, 1, g)); }
function stinger(mood) {
  const t = ctx.currentTime + .05, k = KEYS[M.biome];
  for (const [i, d] of [0, 4, 7].entries()) lead(deg(k, d, mood === 'boss' ? 0 : 1), t + i * .12, .6, 1.2, k.bright);
  drum(t, 1, .8);
}

// ---------- sound effects ----------
export function sfx(name, o = {}) {
  if (!ctx || ctx.state !== 'running') return;
  const v = (o.vol ?? 1), t = ctx.currentTime + .005;
  if (v < .02) return;
  // never fully in one ear; what is behind you sounds duller, so in headphones you can tell where it is
  const pan = side(Math.max(-1, Math.min(1, o.pan || 0)) * .8, sfxBus);
  const out = gain(v, o.behind > .1 ? filt('lowpass', 9000 - 6500 * Math.min(1, o.behind), .5, pan) : pan); const wet = gain(o.wet ?? .15, revSend); out.connect(wet);
  const p = o.pitch || (1 + (Math.random() - .5) * .12);
  const G = (peak, a, d) => { const g = ctx.createGain(); g.connect(out); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0008, t + a + d); return g; };
  switch (name) {
    case 'swing': { const g = G(.35, .04, .22); const bp = filt('bandpass', 700 * p, 1.4, g); bp.frequency.setValueAtTime(400 * p, t); bp.frequency.exponentialRampToValueAtTime(2200 * p, t + .2); noise(t, .3, bp); break; }
    case 'hit': { const g = G(.7, .002, .2); const o2 = osc('sine', 160 * p, t, t + .3, g); o2.frequency.exponentialRampToValueAtTime(60, t + .2); noise(t, .12, filt('bandpass', 1800 * p, 1, G(.5, .002, .08))); break; }
    case 'chop': { const g = G(.6, .002, .16); osc('triangle', 210 * p, t, t + .25, g).frequency.exponentialRampToValueAtTime(120, t + .15); noise(t, .1, filt('bandpass', 900 * p, 3, G(.6, .002, .07))); break; }
    case 'mine': { for (const f of [1250, 1890, 2710]) osc('square', f * p, t, t + .35, filt('bandpass', f * p, 8, G(.12, .001, .28))); noise(t, .06, filt('highpass', 3000, 1, G(.4, .001, .04))); break; }
    case 'clink': { for (const f of [700, 1400]) osc('triangle', f * p, t, t + .3, G(.15, .001, .2)); break; }
    case 'block': { for (const f of [380, 920, 1530]) osc('square', f * p, t, t + .4, filt('bandpass', f * p, 6, G(.2, .001, .3))); noise(t, .08, filt('bandpass', 2500, 1, G(.5, .001, .06))); break; }
    case 'parry': { for (const f of [880, 1320, 1760, 2640]) osc('sine', f * p, t, t + 1.2, G(.16, .001, .9)); noise(t, .1, filt('highpass', 4000, 1, G(.4, .001, .1))); break; }
    case 'hurt': { const g = G(.8, .003, .3); const o2 = osc('sawtooth', 130 * p, t, t + .4, filt('lowpass', 600, 1, g)); o2.frequency.exponentialRampToValueAtTime(55, t + .3); noise(t, .15, filt('lowpass', 900, 1, G(.5, .002, .12))); break; }
    case 'pickup': { [0, 7].forEach((iv, i) => { const g = ctx.createGain(); g.connect(out); env(g, t + i * .07, .005, .12, .05, .08); osc('triangle', mtof(79 + iv) * p, t + i * .07, t + .6, g); }); break; }
    case 'craft': { [0, 4, 7, 12].forEach((iv, i) => { const g = ctx.createGain(); g.connect(out); env(g, t + i * .06, .005, .1, .06, .12); osc('triangle', mtof(72 + iv), t + i * .06, t + 1, g); }); sfx('chop', { vol: v * .6 }); break; }
    case 'place': { const g = G(.55, .002, .18); osc('sine', 150 * p, t, t + .3, g).frequency.exponentialRampToValueAtTime(70, t + .15); noise(t, .12, filt('lowpass', 1500, 1, G(.35, .002, .09))); break; }
    case 'collapse': { noise(t, 1.2, filt('lowpass', 500, 1, G(.8, .01, 1))); for (let i = 0; i < 5; i++) setTimeout(() => sfx('chop', { vol: v * .5, pitch: .6 + Math.random() * .3 }), i * 120); break; }
    case 'treefall': { noise(t, .5, filt('bandpass', 1400, 2, G(.5, .002, .35))); setTimeout(() => { if (!ctx) return; const t2 = ctx.currentTime; const g = ctx.createGain(); g.connect(out); g.gain.setValueAtTime(.9, t2); g.gain.exponentialRampToValueAtTime(.001, t2 + 1.2); osc('sine', 70, t2, t2 + 1.3, g).frequency.exponentialRampToValueAtTime(30, t2 + 1); noise(t2, 1, filt('lowpass', 300, 1, g)); }, 1150); break; }
    case 'kill': { // a dull crack; a strong foe goes down with a deep blow and a last breath
      osc('triangle', 260 * p, t, t + .3, G(.4, .002, .2)).frequency.exponentialRampToValueAtTime(90 * p, t + .18); noise(t, .14, filt('bandpass', 1300 * p, 1.2, G(.55, .002, .11))); noise(t + .03, .3, filt('lowpass', 520 * p, 1, G(.35, .01, .28)));
      if (o.big) { osc('sine', 95, t, t + 1, G(.9, .003, .8)).frequency.exponentialRampToValueAtTime(34, t + .6); const b = osc('sawtooth', 120 * p, t, t + 1.1, filt('lowpass', 480, 2, G(.28, .08, .9))); b.frequency.exponentialRampToValueAtTime(48 * p, t + 1); } break; }
    case 'thud': { osc('sine', 105 * p, t, t + .35, G(.75, .002, .26)).frequency.exponentialRampToValueAtTime(42 * p, t + .2); noise(t, .16, filt('lowpass', 620 * p, 1, G(.5, .002, .14))); break; }
    case 'eat': { for (let i = 0; i < 3; i++) noise(t + i * .13, .07, filt('bandpass', 1800 + i * 300, 2, (() => { const g = ctx.createGain(); g.connect(out); g.gain.setValueAtTime(0, t + i * .13); g.gain.linearRampToValueAtTime(.35, t + i * .13 + .01); g.gain.exponentialRampToValueAtTime(.001, t + i * .13 + .07); return g; })())); break; }
    case 'step': { noise(t, .09, filt(o.snow ? 'bandpass' : 'lowpass', o.snow ? 1800 : 700, o.snow ? 1.5 : .7, G(.16, .005, .07)), o.snow ? .6 : 1); break; }
    case 'jump': { noise(t, .15, filt('lowpass', 500, 1, G(.2, .01, .1))); break; }
    case 'splash': { noise(t, .5, filt('bandpass', 900, .8, G(.4, .01, .4))); break; }
    case 'howl': { const g = G(.22, .5, 2.4); const o2 = osc('sine', 380, t, t + 3.2, g); o2.frequency.linearRampToValueAtTime(690, t + .7); o2.frequency.linearRampToValueAtTime(610, t + 2); o2.frequency.linearRampToValueAtTime(420, t + 3); const lf = ctx.createOscillator(), lg = ctx.createGain(); lf.frequency.value = 6; lg.gain.value = 18; lf.connect(lg); lg.connect(o2.detune); lf.start(t); lf.stop(t + 3.2); osc('sine', 760, t, t + 3.2, gain(.15, g)).frequency.linearRampToValueAtTime(1300, t + .7); break; }
    case 'growl': { const g = G(.35, .05, .5); const o2 = osc('sawtooth', 70 * p, t, t + .7, filt('lowpass', 500, 4, g)); const lf = ctx.createOscillator(), lg = ctx.createGain(); lf.frequency.value = 28; lg.gain.value = 25; lf.connect(lg); lg.connect(o2.frequency); lf.start(t); lf.stop(t + .7); break; }
    case 'roar': { const g = G(.9, .15, 1.8); const ws = ctx.createWaveShaper(); ws.curve = distCurve(); ws.connect(filt('lowpass', 900, 1, g)); for (const f of [55, 82, 110]) { const o2 = osc('sawtooth', f, t, t + 2.2, ws); o2.frequency.linearRampToValueAtTime(f * .7, t + 2); } noise(t, 2, filt('bandpass', 400, 1, G(.5, .2, 1.5))); break; }
    case 'thunder': { noise(t, .15, filt('highpass', 2500, 1, G(.6, .001, .1))); noise(t, 2.5, filt('lowpass', 220, 1, G(1, .05, 2.2)), .5); break; }
    case 'boom': { const g = G(.9, .002, 1.2); osc('sine', 80, t, t + 1.3, g).frequency.exponentialRampToValueAtTime(28, t + 1); noise(t, 1, filt('lowpass', 700, 1, G(.6, .002, .7))); break; }
    case 'shoot': { const g = G(.25, .01, .3); const o2 = osc('sawtooth', 300 * p, t, t + .35, filt('lowpass', 1500, 2, g)); o2.frequency.exponentialRampToValueAtTime(900 * p, t + .25); break; }
    case 'fireup': { noise(t, 1.2, filt('bandpass', 600, .7, G(.4, .2, .9))); break; }
    case 'power': { [0, 5, 7, 12, 17].forEach((iv, i) => { const g = ctx.createGain(); g.connect(out); env(g, t + i * .09, .01, .12, .3, .5); osc('sine', mtof(64 + iv), t + i * .09, t + 2.5, g); }); break; }
    case 'door': { const g = G(.3, .05, .35); osc('sawtooth', 160 * p, t, t + .45, filt('bandpass', 700, 6, g)).frequency.linearRampToValueAtTime(240 * p, t + .4); sfx('place', { vol: v * .6, pitch: .8 }); break; }
    case 'ui': { const g = G(.12, .002, .08); osc('sine', 1100, t, t + .12, g); break; }
    case 'death': { const k = KEYS[M.biome]; [0, -2, -4, -7].forEach((d, i) => { const g = ctx.createGain(); g.connect(out); env(g, t + i * .35, .02, .16, .3, .5); osc('triangle', mtof(deg(k, d + 7)), t + i * .35, t + 3, g); }); break; }
    case 'victory': { const k = KEYS[M.biome]; [0, 2, 4, 7, 9, 11, 14].forEach((d, i) => { const g = ctx.createGain(); g.connect(out); env(g, t + i * .14, .01, .14, .4, .8); osc('triangle', mtof(deg(k, d, 1)), t + i * .14, t + 4, g); }); drum(t, 1, .9); break; }
  }
}
let _dist = null;
function distCurve() { if (_dist) return _dist; const n = 1024; _dist = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / n * 2 - 1; _dist[i] = Math.tanh(x * 4); } return _dist; }

// ---------- ambience: wind, rain, birds, crickets, fire crackle ----------
const A = { wind: null, rain: null, birdT: 2, crickT: 0, crackT: 0, howlT: 30 };
function loopNoise(type, f, q) { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = ctx.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(ambBus); s.start(); return { g, fl }; }
function initAmbience() {
  A.wind = loopNoise('bandpass', 420, .6);
  const lf = ctx.createOscillator(), lg = ctx.createGain(); lf.frequency.value = .11; lg.gain.value = 180; lf.connect(lg); lg.connect(A.wind.fl.frequency); lf.start();
  A.rain = loopNoise('highpass', 2500, .5);
}
export function ambience(dt, s) {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  const windAmt = .05 + (s.biome === 3 ? .25 : 0) + Math.min(.2, Math.max(0, s.height - 25) * .008) + (s.biome === 4 ? .06 : 0);
  A.wind.g.gain.setTargetAtTime(s.indoor ? windAmt * .3 : windAmt, t, 1);
  A.rain.g.gain.setTargetAtTime(s.rain ? (s.indoor ? .05 : .16) : 0, t, 1.5);
  if (s.menu) return;
  // birds by day in green biomes
  A.birdT -= dt;
  if (A.birdT <= 0) { A.birdT = 1.5 + Math.random() * 5; if (!s.night && s.biome <= 1) bird(); }
  // crickets at night
  A.crickT -= dt;
  if (s.night && s.biome <= 2 && A.crickT <= 0) { A.crickT = .5 + Math.random() * .6; cricket(); }
  // fire crackle by distance
  if (s.fireDist < 14) { A.crackT -= dt; if (A.crackT <= 0) { A.crackT = .04 + Math.random() * .22; crackle(Math.max(0, 1 - s.fireDist / 14)); } }
  // distant howls at night
  if (s.night) { A.howlT -= dt; if (A.howlT <= 0) { A.howlT = 25 + Math.random() * 40; sfx('howl', { vol: .35, pan: Math.random() * 2 - 1, wet: .8 }); } }
}
function bird() {
  const t = ctx.currentTime, n = 2 + Math.floor(Math.random() * 4), base = 2400 + Math.random() * 1800, pan = ctx.createStereoPanner(); pan.pan.value = Math.random() * 1.6 - .8; pan.connect(ambBus);
  const g0 = gain(.5, pan); const w = gain(.4, revSend); g0.connect(w);
  for (let i = 0; i < n; i++) {
    const tt = t + i * (.09 + Math.random() * .05), g = ctx.createGain(); g.connect(g0); env(g, tt, .01, .05, .03, .02);
    const o = osc('sine', base, tt, tt + .15, g); o.frequency.setValueAtTime(base * (1 + Math.random() * .2), tt); o.frequency.exponentialRampToValueAtTime(base * (Math.random() < .5 ? 1.35 : .75), tt + .07);
  }
}
function cricket() {
  const t = ctx.currentTime, pan = ctx.createStereoPanner(); pan.pan.value = Math.random() * 2 - 1; pan.connect(ambBus);
  for (let i = 0; i < 3; i++) { const g = ctx.createGain(); g.connect(pan); env(g, t + i * .05, .005, .018, .02, .01); osc('sine', 4300 + Math.random() * 200, t + i * .05, t + i * .05 + .06, g); }
}
function crackle(k) {
  const t = ctx.currentTime, g = ctx.createGain(); g.connect(ambBus);
  g.gain.setValueAtTime(.25 * k * (.4 + Math.random()), t); g.gain.exponentialRampToValueAtTime(.001, t + .03);
  noise(t, .04, filt('bandpass', 1500 + Math.random() * 3000, 2, g));
}
export const isOn = () => !!ctx && ctx.state === 'running';
