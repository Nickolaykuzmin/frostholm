// Spare copies of the worlds, kept apart from the saves themselves (IndexedDB): a broken or lost save can be brought back.
// The browser may still wipe both at once, so the menu also reminds to keep a file.
const DB = 'fh2_backup', EVERY = 20 * 60e3, NEWEST = 3, MOST = 7;
export const famOf = s => String(s.created || s.id); // stays the same when a world changes its id
let db = null; const last = new Map();
const open = () => db ||= new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('copies', { keyPath: 'key' }).createIndex('fam', 'fam'); r.onsuccess = () => ok(r.result); r.onerror = () => { db = null; no(r.error); }; });
const run = async (mode, f) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction('copies', mode), r = f(t.objectStore('copies')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
const dayOf = t => new Date(t).toDateString();
// which copies may go: the newest few stay, and of the older ones the last of each day
export function spare(list) { const l = [...list].sort((a, b) => b.at - a.at), days = new Set(), keep = []; l.forEach((c, i) => { const d = dayOf(c.at); if (i < NEWEST || !days.has(d)) keep.push(c); days.add(d); }); const k = new Set(keep.slice(0, MOST)); return l.filter(c => !k.has(c)); }
export async function copyWorld(s, now) {
  const fam = famOf(s), t = Date.now(); if (!now && t - (last.get(fam) || 0) < EVERY) return false; if (!last.has(fam) && !now) { last.set(fam, t); return false; } last.set(fam, t);
  try {
    await run('readwrite', o => o.put({ key: fam + ':' + t, fam, at: t, name: s.name, day: s.day, bosses: (s.bosses || []).length, playTime: s.playTime || 0, data: JSON.stringify(s) }));
    const old = spare((await listCopies()).filter(c => c.fam === fam)); if (old.length) await run('readwrite', o => { for (const c of old) o.delete(c.key); });
    return true;
  } catch (e) { console.warn('backup', e); return false; }
}
// newest first, without the worlds themselves
export const listCopies = async () => { try { return (await run('readonly', o => o.getAll())).map(({ data, ...c }) => c).sort((a, b) => b.at - a.at); } catch { return []; } };
export const readCopy = async key => JSON.parse((await run('readonly', o => o.get(key))).data);
export const dropCopies = async fam => { try { const l = (await listCopies()).filter(c => c.fam === fam); await run('readwrite', o => { for (const c of l) o.delete(c.key); }); } catch { /* nothing to drop */ } };
