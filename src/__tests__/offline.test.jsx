import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// A fake server behind request(): it keeps records in memory and can be switched off (no connection) or made to refuse.
const server = vi.hoisted(() => ({ rows: [], next: 100, down: false, refuse: null, calls: [] }));
vi.mock('../api/http.js', () => {
  class ApiError extends Error { constructor(status, message) { super(message); this.status = status; } }
  return {
    ApiError,
    request: vi.fn(async (path, { method = 'GET', body } = {}) => {
      server.calls.push([method, path, body]);
      if (server.down) throw Object.assign(new ApiError(0, 'Cannot reach the server.'), { offline: true });
      if (server.refuse?.(method, path, body)) throw new ApiError(400, server.refuse(method, path, body));
      if (method === 'GET' && path.startsWith('/api/records')) {
        const key = decodeURIComponent(path.split('key=')[1]);
        return server.rows.filter((r) => r.key === key).map(({ id, key: k, data, createdAt }) => ({ id, key: k, data, createdAt }));
      }
      if (method === 'POST') { const r = { id: server.next++, key: body.key, data: body.data, createdAt: '2026-12-22T10:00:00Z' }; server.rows.push(r); return r; }
      const id = Number(path.split('/').pop());
      if (method === 'PUT') { const r = server.rows.find((x) => x.id === id); r.data = body.data; return r; }
      if (method === 'DELETE') {
        if (!server.rows.some((x) => x.id === id)) throw new ApiError(404, 'Not found');
        server.rows = server.rows.filter((x) => x.id !== id); return null;
      }
    }),
  };
});

import { recordsApi } from '../api/records.js';
import { _reset, backupJson, isTemp, ready, start, sync, syncStore } from '../offline/sync.js';
import { store } from '../offline/store.js';
import OfflineBanner from '../components/OfflineBanner.jsx';
import { itemsApi } from '../api/items.js';

const online = (v) => Object.defineProperty(navigator, 'onLine', { value: v, configurable: true });
const veg = (name, amount = 10) => ({ provider: name, number: 'Mandi', buyDate: '2026-12-22T09:00', quantity: 1, unit: 'kg', amount, mode: 'UPI' });
const K = 'home:vegetable';

beforeEach(async () => {
  Object.assign(server, { rows: [], next: 100, down: false, refuse: null, calls: [] });
  online(true);
  await _reset();
  await ready();
});
afterEach(() => online(true));

describe('online: works as before and keeps a copy on the phone', () => {
  it('create, list, edit and delete go straight to the server', async () => {
    const a = await recordsApi.create(K, veg('Tomato'));
    expect(a.id).toBe(100);
    expect((await recordsApi.list(K)).map((e) => e.provider)).toEqual(['Tomato']);
    await recordsApi.update(100, veg('Tomato', 99));
    expect(server.rows[0].data.amount).toBe(99);
    await recordsApi.remove(100);
    expect(server.rows).toHaveLength(0);
    expect(syncStore.get().pending).toBe(0);
  });
});

describe('offline: changes are saved on the phone', () => {
  it('shows saved entries from the copy on the phone when the connection is gone', async () => {
    await recordsApi.create(K, veg('Tomato'));
    await recordsApi.list(K);
    online(false); server.down = true;
    expect((await recordsApi.list(K)).map((e) => e.provider)).toEqual(['Tomato']);
  });

  it('a list never opened before and no connection is an error, not an empty list', async () => {
    online(false); server.down = true;
    await expect(recordsApi.list('travel:train')).rejects.toBeTruthy();
  });

  it('create offline: no request, a temporary id, shown at once, one change waiting', async () => {
    online(false);
    const e = await recordsApi.create(K, veg('Onion'));
    expect(isTemp(e.id)).toBe(true);
    expect(server.calls).toHaveLength(0);
    expect((await recordsApi.list(K)).map((x) => x.provider)).toEqual(['Onion']);
    expect(syncStore.get().pending).toBe(1);
  });

  it('also treats a network failure while "online" as offline', async () => {
    server.down = true;
    const e = await recordsApi.create(K, veg('Onion'));
    expect(isTemp(e.id)).toBe(true);
    expect(syncStore.get().pending).toBe(1);
  });

  it('editing an entry that is not uploaded yet changes that one create (still one change)', async () => {
    online(false);
    const e = await recordsApi.create(K, veg('Onion', 10));
    await recordsApi.update(e.id, veg('Onion', 25));
    await recordsApi.update(e.id, veg('Onion', 30));
    expect(syncStore.get().pending).toBe(1);
    online(true);
    await sync();
    expect(server.rows).toHaveLength(1);
    expect(server.rows[0].data.amount).toBe(30);
  });

  it('deleting an entry that was never uploaded sends nothing', async () => {
    online(false);
    const e = await recordsApi.create(K, veg('Onion'));
    await recordsApi.remove(e.id);
    expect(syncStore.get().pending).toBe(0);
    expect(await recordsApi.list(K).catch(() => [])).toEqual([]);
    online(true); await sync();
    expect(server.calls.filter(([m]) => m !== 'GET')).toHaveLength(0);
  });

  it('edit and delete of an uploaded entry are queued and shown at once', async () => {
    const a = await recordsApi.create(K, veg('Tomato'));
    const b = await recordsApi.create(K, veg('Potato'));
    await recordsApi.list(K);
    online(false); server.down = true;
    await recordsApi.update(a.id, veg('Tomato', 77));
    await recordsApi.remove(b.id);
    const shown = await recordsApi.list(K);
    expect(shown.map((e) => [e.provider, e.amount])).toEqual([['Tomato', 77]]);
    expect(syncStore.get().pending).toBe(2);
    server.down = false; online(true);
    await sync();
    expect(server.rows.map((r) => [r.data.provider, r.data.amount])).toEqual([['Tomato', 77]]);
    expect(syncStore.get().pending).toBe(0);
  });
});

describe('back online: the outbox is sent to the API and stored', () => {
  it('uploads in order, replaces temporary ids and points wallet lines at the real purchase id', async () => {
    online(false);
    const purchase = await recordsApi.create(K, veg('Milk', 60));
    await recordsApi.create('wallet:ledger', { kind: 'debit', account: 'bank', amount: 60, refId: String(purchase.id), source: 'Home › Kitchen' });
    await recordsApi.create('wallet:ledger', { kind: 'credit', account: 'bank', amount: 500 });
    expect(syncStore.get().pending).toBe(3);

    online(true);
    const synced = vi.fn(); window.addEventListener('offline:synced', synced);
    await sync();

    const posts = server.calls.filter(([m]) => m === 'POST');
    expect(posts.map(([, , b]) => b.key)).toEqual([K, 'wallet:ledger', 'wallet:ledger']); // same order as made
    const milk = server.rows.find((r) => r.key === K);
    const debit = server.rows.find((r) => r.data.kind === 'debit');
    expect(debit.data.refId).toBe(String(milk.id));                                        // not "tmp-..."
    expect(syncStore.get()).toMatchObject({ pending: 0, syncing: false });
    expect(syncStore.get().lastSynced).toBeTruthy();
    expect(synced).toHaveBeenCalled();
    const list = await recordsApi.list(K);
    expect(list.map((e) => e.id)).toEqual([milk.id]);
    expect(list.some((e) => isTemp(e.id))).toBe(false);
  });

  it('syncs by itself when the list is opened while changes are waiting', async () => {
    online(false);
    await recordsApi.create(K, veg('Ghee'));
    online(true);
    const list = await recordsApi.list(K);
    expect(server.rows).toHaveLength(1);
    expect(list.map((e) => e.provider)).toEqual(['Ghee']);
  });

  it('keeps everything, in order, while the connection is still down', async () => {
    online(false);
    await recordsApi.create(K, veg('A')); await recordsApi.create(K, veg('B'));
    online(true); server.down = true;
    await sync();
    expect(syncStore.get().pending).toBe(2);
    expect(server.rows).toHaveLength(0);
    server.down = false;
    await sync();
    expect(server.rows.map((r) => r.data.provider)).toEqual(['A', 'B']);
  });

  it('stops without losing anything when the login has expired (401)', async () => {
    online(false);
    await recordsApi.create(K, veg('A'));
    online(true);
    const { request } = await import('../api/http.js');
    request.mockRejectedValueOnce(Object.assign(new Error('no'), { status: 401 }));
    await sync();
    expect(syncStore.get().pending).toBe(1);
    expect(syncStore.get().failed).toHaveLength(0);
  });

  it('an entry the server refuses goes to the failed list with the reason, and the rest still upload', async () => {
    online(false);
    await recordsApi.create(K, veg('Bad'));
    await recordsApi.create(K, veg('Good'));
    online(true);
    server.refuse = (m, p, b) => (m === 'POST' && b.data.provider === 'Bad' ? 'Amount must be zero or more.' : null);
    await sync();
    expect(server.rows.map((r) => r.data.provider)).toEqual(['Good']);
    const failed = syncStore.get().failed;
    expect(failed).toHaveLength(1);
    expect(failed[0]).toMatchObject({ type: 'create', key: K, error: 'Amount must be zero or more.' });
    expect(syncStore.get().pending).toBe(0);
    expect((await recordsApi.list(K)).map((e) => e.provider)).toEqual(['Good']); // the refused one left the list
  });

  it('a wallet line whose purchase was refused is refused too, not stored with a broken id', async () => {
    online(false);
    const p = await recordsApi.create(K, veg('Bad'));
    await recordsApi.create('wallet:ledger', { kind: 'debit', account: 'bank', amount: 10, refId: String(p.id) });
    online(true);
    server.refuse = (m, path, b) => (m === 'POST' && b.key === K ? 'nope' : null);
    await sync();
    expect(server.rows).toHaveLength(0);
    expect(syncStore.get().failed).toHaveLength(2);
  });

  it('deleting something the server already deleted is fine', async () => {
    const a = await recordsApi.create(K, veg('A'));
    await recordsApi.list(K);
    online(false); server.down = true;
    await recordsApi.remove(a.id);
    server.rows = []; server.down = false; online(true);
    await sync();
    expect(syncStore.get().pending).toBe(0);
    expect(syncStore.get().failed).toHaveLength(0);
  });

  it('two syncs at the same moment upload each change once', async () => {
    online(false);
    await recordsApi.create(K, veg('A'));
    online(true);
    await Promise.all([sync(), sync(), sync()]);
    expect(server.rows).toHaveLength(1);
  });
});

describe('the file and the phone copy', () => {
  it('"save as a file" lists what is waiting', async () => {
    online(false);
    await recordsApi.create(K, veg('Onion'));
    const file = JSON.parse(await backupJson());
    expect(file.app).toBe('Expences Management');
    expect(file.waitingToSync).toHaveLength(1);
    expect(file.waitingToSync[0]).toMatchObject({ type: 'create', key: K });
  });

  it('what is waiting survives closing the app (it is stored, not only in memory)', async () => {
    online(false);
    await recordsApi.create(K, veg('Onion'));
    expect((await store.get('outbox'))).toHaveLength(1);
  });

  it('vehicles, flats and family also open offline', async () => {
    const { request } = await import('../api/http.js');
    request.mockResolvedValueOnce([{ id: 'two-wheeler', name: '2 Wheeler', icon: '🏍️', details: { registration: 'MH12' } }]);
    await itemsApi.list('vehicle');
    online(false);
    request.mockRejectedValueOnce(Object.assign(new Error('x'), { offline: true }));
    expect((await itemsApi.list('vehicle'))[0]).toMatchObject({ id: 'two-wheeler', registration: 'MH12' });
  });
});

describe('Offline banner', () => {
  it('is hidden when online with nothing waiting', () => {
    const { container } = render(<OfflineBanner />);
    expect(container.firstChild).toBeNull();
  });

  it('tells the person they are offline and how many changes are saved on the phone', async () => {
    start(); // listens to the phone's online / offline events
    online(false);
    await recordsApi.create(K, veg('A')); await recordsApi.create(K, veg('B'));
    window.dispatchEvent(new Event('offline'));
    render(<OfflineBanner />);
    expect((await screen.findByRole('status')).textContent).toMatch(/offline.*2 changes are saved on this phone/);
  });

  it('shows entries the server refused with a Discard button', async () => {
    online(false);
    await recordsApi.create(K, veg('Bad'));
    online(true);
    server.refuse = () => 'Item is required.';
    await sync();
    render(<OfflineBanner />);
    fireEvent.click(await screen.findByText('Details'));
    expect(screen.getByText('Item is required.')).toBeTruthy();
    fireEvent.click(screen.getByText('Discard'));
    await waitFor(() => expect(syncStore.get().failed).toHaveLength(0));
  });
});

describe('offline: Summary and Credit Card are built from what is on the phone', () => {
  const food = (name, amount, mode) => ({ provider: name, number: 'Cafe', buyDate: '2026-12-22T09:00', amount, mode });

  it('online they ask the server', async () => {
    await recordsApi.all();
    await recordsApi.byMode('Credit Card');
    expect(server.calls.map(([, p]) => p)).toEqual(expect.arrayContaining(['/api/records/all', '/api/records/by-mode?mode=Credit%20Card']));
  });

  it('with no connection every saved entry of every form is listed, each with its form key', async () => {
    await recordsApi.create(K, veg('Tomato', 80));
    await recordsApi.create('food:restaurant', food('Pizza', 450, 'Credit Card'));
    await recordsApi.create('wallet:ledger', { kind: 'credit', account: 'cash', amount: 500 });
    online(false); server.down = true;

    const all = await recordsApi.all();
    expect(all.map((e) => [e.key, e.provider]).sort()).toEqual([['food:restaurant', 'Pizza'], [K, 'Tomato']]);   // not the wallet ledger
  });

  it('an entry added offline shows in both at once, before it is uploaded', async () => {
    await recordsApi.create(K, veg('Tomato', 80));
    online(false); server.down = true;
    const added = await recordsApi.create('food:restaurant', food('Burger', 150, 'Credit Card'));
    expect(isTemp(added.id)).toBe(true);

    expect((await recordsApi.all()).map((e) => e.provider).sort()).toEqual(['Burger', 'Tomato']);
    expect((await recordsApi.byMode('Credit Card')).map((e) => e.provider)).toEqual(['Burger']);
    expect(await recordsApi.byMode('Cash')).toEqual([]);
  });

  it('a deleted entry disappears from both', async () => {
    const a = await recordsApi.create(K, veg('Tomato', 80));
    await recordsApi.create(K, veg('Onion', 40));
    online(false); server.down = true;
    await recordsApi.remove(a.id);
    expect((await recordsApi.all()).map((e) => e.provider)).toEqual(['Onion']);
  });

  it('after the connection is back, the offline entry is uploaded and Summary is complete from the server', async () => {
    online(false); server.down = true;
    await recordsApi.create('food:restaurant', food('Burger', 150, 'Credit Card'));
    online(true); server.down = false;
    await sync();
    expect(server.rows.map((r) => r.data.provider)).toEqual(['Burger']);
    expect(syncStore.get().pending).toBe(0);
  });
});
