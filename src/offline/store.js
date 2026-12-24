// Small key-value store on the device. IndexedDB holds the data (it takes many megabytes, so pictures fit);
// where IndexedDB is not available (private tabs, tests) it falls back to localStorage, then to memory.
const DB = 'expences-offline', OLD_DB = 'spences-offline', TABLE = 'kv'; // OLD_DB: the name used before the rename, copied over once
const memory = new Map();
let dbPromise;

function open() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(TABLE);
        req.onsuccess = () => moveOldData(req.result).finally(() => resolve(req.result));
        req.onerror = () => resolve(null);
      } catch { resolve(null); }
    });
  }
  return dbPromise;
}

// Phones that used the app before the rename still hold changes under the old database name: copy them over, once.
async function moveOldData(db) {
  try {
    if (!indexedDB.databases || !(await indexedDB.databases()).some((d) => d.name === OLD_DB)) return;
    const old = await new Promise((resolve, reject) => { const r = indexedDB.open(OLD_DB); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
    if (old.objectStoreNames.contains(TABLE)) {
      const rows = await new Promise((resolve, reject) => {
        const out = []; const c = old.transaction(TABLE, 'readonly').objectStore(TABLE).openCursor();
        c.onsuccess = () => { const cur = c.result; if (cur) { out.push([cur.key, cur.value]); cur.continue(); } else resolve(out); };
        c.onerror = () => reject(c.error);
      });
      await new Promise((resolve, reject) => {
        const tx = db.transaction(TABLE, 'readwrite'); const st = tx.objectStore(TABLE);
        rows.forEach(([k, v]) => st.put(v, k)); tx.oncomplete = resolve; tx.onerror = () => reject(tx.error);
      });
    }
    old.close();
    indexedDB.deleteDatabase(OLD_DB);
  } catch { /* nothing to move, or it could not be read: carry on with the new database */ }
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
