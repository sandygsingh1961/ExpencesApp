import { store } from './store.js';
import { request } from '../api/http.js';

// Offline-first records.
//  - Every list the app reads is also kept on the device (the "cache").
//  - A change made while there is no connection is applied to that cache at once and written to the outbox.
//  - When the connection is back the outbox is sent to the API in order; temporary ids become real ids, and the
//    wallet lines that point at a purchase (refId) are re-pointed too. Then the data is in the database.
// The outbox and the cache live in IndexedDB, so they survive closing the app. The user can also save them as a file.

const OUTBOX = 'outbox', FAILED = 'failed', CACHE = 'cache:', LAST = 'lastSynced';
export const isTemp = (id) => typeof id === 'string' && id.startsWith('tmp-');
export const newTempId = () => `tmp-${crypto.randomUUID?.() ?? `${Date.now()}${Math.random().toString(16).slice(2)}`}`;

// ---- state shown on screen (a tiny external store) ----
let state = { online: typeof navigator === 'undefined' ? true : navigator.onLine, pending: 0, syncing: false, failed: [], lastSynced: null };
const listeners = new Set();
const set = (patch) => { state = { ...state, ...patch }; listeners.forEach((l) => l()); };
export const syncStore = { subscribe: (l) => (listeners.add(l), () => listeners.delete(l)), get: () => state };

// ---- outbox ----
let outbox = null; // loaded on first use
const loadOutbox = async () => (outbox ??= (await store.get(OUTBOX)) || []);
const saveOutbox = async () => { await store.set(OUTBOX, outbox); set({ pending: outbox.length }); };

export async function init() {
  await loadOutbox();
  set({ pending: outbox.length, failed: (await store.get(FAILED)) || [], lastSynced: (await store.get(LAST)) || null });
}

// ---- cache of lists, one per form key ----
export const readCache = async (key) => (await store.get(CACHE + key)) || null;
export const writeCache = (key, items) => store.set(CACHE + key, items);

async function cachedKeys() { return (await store.get('cacheKeys')) || []; }
async function rememberKey(key) {
  const keys = await cachedKeys();
  if (!keys.includes(key)) await store.set('cacheKeys', [...keys, key]);
}
export async function putList(key, items) { await rememberKey(key); await writeCache(key, items); }

/** Change every cached list that holds this id. `fn(list) -> list` */
async function mutateId(id, fn) {
  for (const key of await cachedKeys()) {
    const list = (await readCache(key)) || [];
    if (list.some((e) => String(e.id) === String(id))) await writeCache(key, fn(list));
  }
}

// ---- queueing a change ----
// Merge rules keep the outbox short and correct: an edit of a not-yet-sent create changes that create; deleting a
// not-yet-sent create removes it (and nothing is sent); several edits of one entry become one.
export async function queue(op) {
  await loadOutbox();
  const same = (o) => String(o.id) === String(op.id);

  if (op.type === 'update') {
    const earlier = outbox.find((o) => (o.type === 'create' || o.type === 'update') && same(o));
    if (earlier) earlier.data = op.data; else outbox.push(op);
  } else if (op.type === 'remove') {
    const unsent = outbox.some((o) => o.type === 'create' && same(o));
    outbox = outbox.filter((o) => !same(o));       // its pending create / edits are pointless now
    if (!unsent) outbox.push(op);                  // a saved entry still has to be deleted on the server
  } else outbox.push(op);
  await saveOutbox();
}

export const pendingCount = () => (outbox ? outbox.length : 0);

// ---- sending ----
const retryable = (err) => err?.offline || err?.status === 0 || err?.status >= 500 || err?.status === 429;
let running = null;

export function sync() {
  if (running) return running;
  running = (async () => {
    await loadOutbox();
    if (!outbox.length || !navigator.onLine) return;
    set({ syncing: true });
    const ids = new Map(); // temp id -> real id
    const failed = (await store.get(FAILED)) || [];
    const fix = (v) => (isTemp(v) ? ids.get(v) ?? v : v);
    let stopped = false;

    while (outbox.length && !stopped) {
      const op = outbox[0];
      const data = op.data && { ...op.data, ...(op.data.refId !== undefined && { refId: String(ids.get(String(op.data.refId)) ?? op.data.refId) }) };
      const id = fix(op.id);
      try {
        if ((op.type === 'update' || op.type === 'remove') && isTemp(id)) throw Object.assign(new Error('The entry this change belongs to was not saved.'), { status: 409 });
        if (data && isTemp(String(data.refId))) throw Object.assign(new Error('The purchase this line belongs to was not saved.'), { status: 409 });
        if (op.type === 'create') {
          const saved = await request('/api/records', { method: 'POST', body: { key: op.key, data } });
          ids.set(op.id, saved.id);
          await mutateId(op.id, (list) => list.map((e) => (e.id === op.id ? { ...e, ...saved.data, id: saved.id, date: saved.createdAt } : e)));
        } else if (op.type === 'update') {
          await request(`/api/records/${id}`, { method: 'PUT', body: { data } });
        } else {
          await request(`/api/records/${id}`, { method: 'DELETE' }).catch((e) => { if (e.status !== 404) throw e; });
        }
        outbox.shift();
      } catch (err) {
        if (err?.status === 401) { stopped = true; break; }                          // logged out: keep everything, try after login
        if (retryable(err)) { stopped = true; break; }                               // still no connection / server busy: try later
        outbox.shift();                                                              // the server refused it: keep it in the "failed" list
        failed.push({ ...op, error: err?.message || 'The server refused this entry.', at: new Date().toISOString() });
        if (op.type === 'create') {
          await mutateId(op.id, (list) => list.filter((e) => e.id !== op.id));
        }
      }
      await saveOutbox();
    }

    await store.set(FAILED, failed);
    const done = !outbox.length;
    const when = done ? new Date().toISOString() : state.lastSynced;
    if (done) await store.set(LAST, when);
    set({ syncing: false, failed, pending: outbox.length, lastSynced: when });
    window.dispatchEvent(new Event('offline:synced')); // lists reload with the real ids
  })().finally(() => { running = null; });
  return running;
}

export async function discardFailed(index) {
  const failed = (await store.get(FAILED)) || [];
  failed.splice(index, 1);
  await store.set(FAILED, failed);
  set({ failed });
}

/** Everything waiting on this device, as a file the user can keep. */
export async function backupJson() {
  await loadOutbox();
  return JSON.stringify({ app: 'Expences Management', savedAt: new Date().toISOString(), waitingToSync: outbox, failed: (await store.get(FAILED)) || [] }, null, 2);
}

// ---- connection ----
let readyP;
export const ready = () => (readyP ??= init());
let started = false;
export function start() {
  if (started || typeof window === 'undefined') return;
  started = true;
  ready().then(() => navigator.onLine && sync());
  window.addEventListener('online', () => { set({ online: true }); sync(); });
  window.addEventListener('offline', () => set({ online: false }));
  window.addEventListener('focus', () => navigator.onLine && sync());
  setInterval(() => navigator.onLine && state.pending && sync(), 30_000);
}

// tests
export const _reset = async () => { for (const k of (await store.get('cacheKeys')) || []) await store.del(CACHE + k); outbox = null; running = null; readyP = undefined; for (const k of ['outbox', 'failed', 'lastSynced', 'cacheKeys']) await store.del(k); set({ pending: 0, syncing: false, failed: [], lastSynced: null }); };
