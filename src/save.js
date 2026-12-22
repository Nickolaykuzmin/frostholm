// Save slots in localStorage + export/import to .json files + settings.
const IDX = 'fh2_slots', SLOT = id => 'fh2_slot_' + id, SET = 'fh2_settings';

export function listSlots() {
  try { return JSON.parse(localStorage.getItem(IDX) || '[]').sort((a, b) => b.updated - a.updated); } catch { return []; }
}
function writeIndex(list) { localStorage.setItem(IDX, JSON.stringify(list)); }
export function loadSlot(id) { try { return JSON.parse(localStorage.getItem(SLOT(id))); } catch { return null; } }
export function saveSlot(state) {
  state.updated = Date.now();
  localStorage.setItem(SLOT(state.id), JSON.stringify(state));
  const list = listSlots().filter(s => s.id !== state.id);
  list.push({ id: state.id, name: state.name, seed: state.seed, diff: state.diff, day: state.day, bosses: (state.bosses || []).length, created: state.created, updated: state.updated, playTime: state.playTime || 0, join: state.join });
  writeIndex(list);
}
export function deleteSlot(id) { localStorage.removeItem(SLOT(id)); writeIndex(listSlots().filter(s => s.id !== id)); }
export function newSlot({ name, seed, diff, dayLen = 'normal' }) {
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const s = { v: 2, id, name, seed, diff, dayLen, created: Date.now(), updated: Date.now(), playTime: 0, day: 1, t: .3, fresh: true };
  saveSlot(s);
  return s;
}
export function exportSlot(id) {
  const s = loadSlot(id); if (!s) return;
  const blob = new Blob([JSON.stringify(s)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `frostholm-${(s.name || 'world').replace(/[^\p{L}\p{N}_-]+/gu, '_')}-day${s.day}.json`;
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export function importFile(file) {
  return file.text().then(t => {
    const s = JSON.parse(t);
    const seedOk = typeof s?.seed === 'string' ? s.seed.length > 0 : Number.isSafeInteger(s?.seed);
    const arraysOk = ['builds', 'removed', 'bosses', 'owned', 'foods', 'boats'].every(k => s?.[k] == null || Array.isArray(s[k]));
    if (!s || s.v !== 2 || !seedOk || !arraysOk || (s.builds && s.builds.some(p => !p || typeof p.id !== 'string' || !['x', 'y', 'z'].every(k => Number.isFinite(p[k])))))
      throw new Error('Файл пошкоджений або має непідтримуваний формат збереження');
    s.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    s.name = (s.name || 'Світ') + ' (імпорт)';
    delete s.coopCode; delete s.join; // a copy must not take over the original's room
    saveSlot(s);
    return s;
  });
}
export function loadSettings() {
  const d = { quality: 'high', sens: 1, fov: 62, autoQ: true, showFps: false };
  try { const s = Object.assign(d, JSON.parse(localStorage.getItem(SET) || '{}')); if (!s.ui2) { s.ui2 = 1; s.showFps = false; } return s; } // the lighter screen hides the FPS counter once
  catch { return d; }
}
export function saveSettings(s) { localStorage.setItem(SET, JSON.stringify(s)); }

// explored-map bitset <-> base64
export function packBits(arr) { let s = ''; for (let i = 0; i < arr.length; i += 8) { let b = 0; for (let k = 0; k < 8; k++) if (arr[i + k]) b |= 1 << k; s += String.fromCharCode(b); } return btoa(s); }
export function unpackBits(str, n) { const out = new Uint8Array(n); if (!str) return out; const s = atob(str); for (let i = 0; i < s.length; i++) { const b = s.charCodeAt(i); for (let k = 0; k < 8; k++) if (i * 8 + k < n) out[i * 8 + k] = (b >> k) & 1; } return out; }
