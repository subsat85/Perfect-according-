// Persistence: app state in localStorage (small, synchronous, survives
// reloads), dive photos/videos as Blobs in IndexedDB.
import { defaultState, normalizeState } from './core.js';

const KEY = 'breathe:state:v1';
let state = null;
const listeners = new Set();

export function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch { /* private mode */ }
  if (!raw) { state = defaultState(); return state; }
  try {
    state = normalizeState(JSON.parse(raw));
  } catch (e) {
    // Never silently drop user data: keep the unreadable copy aside.
    try { localStorage.setItem(`${KEY}:corrupt:${Date.now()}`, raw); } catch { /* ignore */ }
    console.error('Breathe: stored data unreadable, starting fresh', e);
    state = defaultState();
    state.__recovered = true;
  }
  return state;
}

export const get = () => state;

/** Apply a mutation and persist it immediately. */
export function update(fn) {
  const result = fn(state);
  save();
  return result;
}

export function save() {
  const { __recovered, ...clean } = state;
  try {
    localStorage.setItem(KEY, JSON.stringify(clean));
  } catch (e) {
    console.error('Breathe: save failed', e);
    listeners.forEach((l) => l({ type: 'save-error', error: e }));
    return false;
  }
  listeners.forEach((l) => l({ type: 'saved' }));
  return true;
}

export function replace(next) {
  state = normalizeState(next);
  save();
}

export function reset() {
  state = defaultState();
  save();
}

export function on(fn) { listeners.add(fn); return () => listeners.delete(fn); }

// Another tab changed the data: reload it.
window.addEventListener('storage', (e) => {
  if (e.key !== KEY || !e.newValue) return;
  try { state = normalizeState(JSON.parse(e.newValue)); listeners.forEach((l) => l({ type: 'external' })); } catch { /* ignore */ }
});

// Ask the browser to keep our storage (helps Safari keep data on home-screen apps).
export async function requestPersistence() {
  try { if (navigator.storage?.persist) return await navigator.storage.persist(); } catch { /* ignore */ }
  return false;
}

// ---------- media (IndexedDB) ----------

const DB = 'breathe-media';
let dbp = null;
function db() {
  if (!dbp) {
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('files', { keyPath: 'id' });
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  return dbp;
}
function tx(mode, fn) {
  return db().then((d) => new Promise((res, rej) => {
    const t = d.transaction('files', mode);
    const out = fn(t.objectStore('files'));
    t.oncomplete = () => res(out && 'result' in out ? out.result : undefined);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error);
  }));
}

export const putMedia = (rec) => tx('readwrite', (s) => s.put(rec));
export const getMedia = (id) => tx('readonly', (s) => s.get(id));
export const deleteMedia = (id) => tx('readwrite', (s) => s.delete(id));
export const allMedia = () => tx('readonly', (s) => s.getAll());
export const clearMedia = () => tx('readwrite', (s) => s.clear());

// ---------- backup / export ----------

const blobToDataURL = (b) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(b); });
async function dataURLToBlob(u) { return (await fetch(u)).blob(); }

export async function buildBackup({ includeMedia = true } = {}) {
  const { __recovered, ...clean } = state;
  const out = { app: 'breathe', format: 1, exportedAt: Date.now(), state: clean, media: [] };
  if (includeMedia) {
    const used = new Set(state.dives.flatMap((d) => d.attachments.map((a) => a.id)));
    for (const m of await allMedia().catch(() => [])) {
      if (used.has(m.id)) out.media.push({ id: m.id, name: m.name, type: m.type, size: m.size, data: await blobToDataURL(m.blob) });
    }
  }
  return out;
}

export async function restoreBackup(obj) {
  if (!obj || obj.app !== 'breathe' || !obj.state) throw new Error('هذا الملف ليس نسخة احتياطية من Breathe');
  const next = normalizeState(obj.state); // throws on invalid content, before anything is replaced
  const media = Array.isArray(obj.media) ? obj.media : [];
  const blobs = [];
  for (const m of media) if (m && m.id && typeof m.data === 'string') blobs.push({ id: m.id, name: m.name, type: m.type, size: m.size, blob: await dataURLToBlob(m.data) });
  state = next;
  save();
  for (const b of blobs) await putMedia(b);
}
