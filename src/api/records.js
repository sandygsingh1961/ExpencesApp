import { request } from './http.js';
import { isTemp, newTempId, pendingCount, putList, queue, readCache, ready, sync } from '../offline/sync.js';
import { store } from '../offline/store.js';

// Every form saves its entries through these calls. `key` identifies the form, e.g. "vehicle:two-wheeler:petrol".
//   GET    /api/records?key=...   -> [{ id, key, data, createdAt }]
//   POST   /api/records           { key, data }  -> { id, key, data, createdAt }
//   PUT    /api/records/{id}      { data }       -> { id, key, data, createdAt }
//   DELETE /api/records/{id}      -> 204
//   DELETE /api/records?key=...   -> 204   (removes every entry of a form; used when a custom menu is deleted)
//
// Works without a connection: reads come from the copy kept on the device, and a create / edit / delete made offline is
// applied to that copy at once and sent to the API later (src/offline/sync.js), in order, as soon as the phone is online.
const toEntry = ({ id, data, createdAt }) => ({ ...data, id, date: createdAt });
const offline = (err) => Boolean(err?.offline) || !navigator.onLine;

async function changeCache(key, fn) {
  const list = (await readCache(key)) || [];
  await putList(key, fn(list));
}
async function findKeyOf(id) {
  for (const key of (await store.get('cacheKeys')) || []) {
    if (((await readCache(key)) || []).some((e) => String(e.id) === String(id))) return key;
  }
  return null;
}

// Every entry of every form that is kept on this device (the copies made while online, plus changes made offline and not
// uploaded yet), each with its form `key`. Summary and Credit Card read these when there is no connection, so an entry
// added offline shows up there at once.
const FORM_KEY = /^[\w-]+:[\w:-]+$/;
async function deviceEntries() {
  const keys = ((await store.get('cacheKeys')) || []).filter((k) => FORM_KEY.test(k) && !/^(wallet|budget|bymode):/.test(k));
  const lists = await Promise.all(keys.map(async (key) => ((await readCache(key)) || []).map((e) => ({ ...e, key }))));
  return lists.flat().sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

export const recordsApi = {
  list: async (key) => {
    try {
      await ready();
      if (pendingCount()) await sync(); // send what is waiting first, so the list below is complete
      if (pendingCount()) throw Object.assign(new Error('still waiting'), { offline: true });
      const items = (await request(`/api/records?key=${encodeURIComponent(key)}`)).map(toEntry);
      await putList(key, items);
      return items;
    } catch (err) {
      const cached = await readCache(key);
      if (cached && offline(err)) return cached;       // no connection: show what is on the device
      throw err;
    }
  },

  // Every entry of every form that was paid with one payment mode (e.g. "Credit Card"), newest first. Each entry also
  // carries its form `key`. Offline, the last copy kept on the device is shown.
  byMode: async (mode) => {
    try {
      await ready();
      if (pendingCount()) await sync();
      const items = (await request(`/api/records/by-mode?mode=${encodeURIComponent(mode)}`)).map((r) => ({ ...toEntry(r), key: r.key }));
      return items;
    } catch (err) {
      if (offline(err)) return (await deviceEntries()).filter((e) => e.mode === mode);
      throw err;
    }
  },

  // Every spending / saving entry of every form (for the Summary screen). Each carries its form `key`.
  all: async () => {
    try {
      await ready();
      if (pendingCount()) await sync();
      const items = (await request('/api/records/all')).map((r) => ({ ...toEntry(r), key: r.key }));
      return items;
    } catch (err) {
      if (offline(err)) return deviceEntries();
      throw err;
    }
  },

  create: async (key, values) => {
    try {
      if (!navigator.onLine) throw Object.assign(new Error('offline'), { offline: true });
      const saved = toEntry(await request('/api/records', { method: 'POST', body: { key, data: values } }));
      await changeCache(key, (l) => [saved, ...l]);
      return saved;
    } catch (err) {
      if (!offline(err)) throw err;
      const entry = { ...values, id: newTempId(), date: new Date().toISOString(), pending: true };
      await changeCache(key, (l) => [entry, ...l]);
      await queue({ type: 'create', key, id: entry.id, data: values });
      return entry;
    }
  },

  update: async (id, values) => {
    const key = await findKeyOf(id);
    try {
      if (!navigator.onLine || isTemp(id)) throw Object.assign(new Error('offline'), { offline: true });
      const saved = toEntry(await request(`/api/records/${id}`, { method: 'PUT', body: { data: values } }));
      if (key) await changeCache(key, (l) => l.map((e) => (e.id === id ? saved : e)));
      return saved;
    } catch (err) {
      if (!offline(err) && !isTemp(id)) throw err;
      const old = key ? ((await readCache(key)) || []).find((e) => e.id === id) : null;
      const entry = { ...values, id, date: old?.date ?? new Date().toISOString(), pending: true };
      if (key) await changeCache(key, (l) => l.map((e) => (e.id === id ? entry : e)));
      await queue({ type: 'update', id, data: values });
      return entry;
    }
  },

  remove: async (id) => {
    const key = await findKeyOf(id);
    try {
      if (!navigator.onLine || isTemp(id)) throw Object.assign(new Error('offline'), { offline: true });
      await request(`/api/records/${id}`, { method: 'DELETE' });
      if (key) await changeCache(key, (l) => l.filter((e) => e.id !== id));
      return null;
    } catch (err) {
      if (!offline(err) && !isTemp(id)) throw err;
      if (key) await changeCache(key, (l) => l.filter((e) => e.id !== id));
      await queue({ type: 'remove', id });
      return null;
    }
  },

  removeAll: (key) => request(`/api/records?key=${encodeURIComponent(key)}`, { method: 'DELETE' }),
};
