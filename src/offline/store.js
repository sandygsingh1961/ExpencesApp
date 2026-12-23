// Small key-value store on the device. IndexedDB holds the data (it takes many megabytes, so pictures fit);
// where IndexedDB is not available (private tabs, tests) it falls back to localStorage, then to memory.
// The database name keeps its original spelling on purpose: renaming it would hide changes that are still waiting to upload on phones already using the app.
const DB = 'spences-offline', TABLE = 'kv';
const memory = new Map();
let dbPromise;

function open() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(TABLE);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch { resolve(null); }
    });
  }
  return dbPromise;
}

const run = (db, mode, fn) => new Promise((resolve, reject) => {
  const tx = db.transaction(TABLE, mode);
  const req = fn(tx.objectStore(TABLE));
  tx.oncomplete = () => resolve(req?.result);
  tx.onerror = tx.onabort = () => reject(tx.error);
});

export const store = {
  async get(key) {
    const db = typeof indexedDB === 'undefined' ? null : await open();
    if (db) return run(db, 'readonly', (s) => s.get(key));
    try { const v = localStorage.getItem(`kv:${key}`); return v === null ? memory.get(key) : JSON.parse(v); } catch { return memory.get(key); }
  },
  async set(key, value) {
    const db = typeof indexedDB === 'undefined' ? null : await open();
    if (db) return run(db, 'readwrite', (s) => s.put(value, key));
    memory.set(key, value);
    try { localStorage.setItem(`kv:${key}`, JSON.stringify(value)); } catch { /* too big: it stays in memory */ }
  },
  async del(key) {
    const db = typeof indexedDB === 'undefined' ? null : await open();
    if (db) return run(db, 'readwrite', (s) => s.delete(key));
    memory.delete(key);
    try { localStorage.removeItem(`kv:${key}`); } catch { /* ignore */ }
  },
};
