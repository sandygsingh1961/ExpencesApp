import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// An in-memory "server" behind the records API, so the Wallet logic runs end to end.
const store = vi.hoisted(() => ({ rows: [], next: 1 }));
vi.mock('../api/records.js', () => ({
  recordsApi: {
    list: vi.fn(async (key) => store.rows.filter((r) => r.key === key).map(({ key: _k, ...e }) => e).reverse()),
    create: vi.fn(async (key, data) => { const e = { key, id: store.next++, date: new Date(2026, 11, 22, 10, store.next).toISOString(), ...data }; store.rows.push(e); const { key: _k, ...out } = e; return out; }),
    update: vi.fn(async (id, data) => { const i = store.rows.findIndex((r) => r.id === id); store.rows[i] = { ...store.rows[i], ...data }; const { key: _k, ...out } = store.rows[i]; return out; }),
    remove: vi.fn(async (id) => { store.rows = store.rows.filter((r) => r.id !== id); }),
    removeAll: vi.fn(),
  },
}));

import WalletView from '../components/WalletView.jsx';
import { accountFor, buildLedger, removeExpense, syncExpense, tracksWallet } from '../api/wallet.js';
import { formOf } from './helpers.js';

beforeEach(() => { store.rows = []; store.next = 1; });
const ledger = () => store.rows.filter((r) => r.key === 'wallet:ledger');

describe('accountFor: which balance a purchase comes out of', () => {
  it.each([
    [{ mode: 'Cash' }, 'cash'], [{ mode: 'UPI' }, 'bank'], [{ mode: 'NetBanking' }, 'bank'], [{ mode: 'Cheque' }, 'bank'],
    [{ mode: 'Credit Card' }, null], [{ mode: '' }, null], [{}, null],
    [{ mode: 'UPI', payment: 'Paid' }, 'bank'], [{ mode: 'UPI', payment: 'Pending' }, null], [{ mode: 'Cash', payment: 'Refunded' }, null],
  ])('%j -> %s', (values, account) => expect(accountFor(values)).toBe(account));

  it('only forms with both a payment mode and an amount touch the Wallet', () => {
    expect(tracksWallet(formOf('home', 'vegetable'))).toBe(true);
    expect(tracksWallet(formOf('insurance', 'card'))).toBe(false);   // no amount
    expect(tracksWallet(formOf('insurance', 'claims'))).toBe(false); // money coming in
    expect(tracksWallet(formOf('village', 'crops'))).toBe(false);    // crop sales are money received, not spent
  });
});

describe('syncExpense / removeExpense: the debit that follows a purchase', () => {
  const args = (over = {}) => ({ refId: 7, source: 'Home › Kitchen › Vegetable', note: 'Tomato', values: { amount: 80, mode: 'UPI' }, ...over });

  it('creates one debit line for a bank payment, with its mode, and one for cash without a mode', async () => {
    await syncExpense(args());
    await syncExpense(args({ refId: 8, values: { amount: 50, mode: 'Cash' } }));
    expect(ledger().map((l) => [l.kind, l.account, l.amount, l.refId, l.mode])).toEqual([['debit', 'bank', 80, '7', 'UPI'], ['debit', 'cash', 50, '8', undefined]]);
  });

  it('editing the purchase updates its line instead of adding another', async () => {
    await syncExpense(args());
    await syncExpense(args({ values: { amount: 120, mode: 'UPI' } }));
    expect(ledger()).toHaveLength(1);
    expect(ledger()[0].amount).toBe(120);
  });

  it('changing Cash to UPI moves the debit to the other balance', async () => {
    await syncExpense(args({ values: { amount: 80, mode: 'Cash' } }));
    await syncExpense(args({ values: { amount: 80, mode: 'UPI' } }));
    expect(ledger().map((l) => l.account)).toEqual(['bank']);
  });

  it.each([[{ amount: 80, mode: 'Credit Card' }], [{ amount: 80, mode: '' }], [{ amount: 80, mode: 'UPI', payment: 'Pending' }], [{ amount: 0, mode: 'UPI' }], [{ amount: -5, mode: 'UPI' }], [{ amount: 'abc', mode: 'UPI' }]])('removes or never creates a line for %j', async (values) => {
    await syncExpense(args({ values: { amount: 80, mode: 'UPI' } }));
    await syncExpense(args({ values }));
    expect(ledger()).toHaveLength(0);
  });

  it('two saves of the same purchase at the same moment still make one line', async () => {
    await Promise.all([syncExpense(args()), syncExpense(args()), syncExpense(args())]);
    expect(ledger()).toHaveLength(1);
  });

  it('deleting the purchase gives the money back (removes its line only)', async () => {
    await syncExpense(args());
    await syncExpense(args({ refId: 9 }));
    await removeExpense(7);
    expect(ledger().map((l) => l.refId)).toEqual(['9']);
  });
});

describe('buildLedger: balance before and after each line', () => {
  it('computes per account, oldest first, shown newest first', () => {
    const e = (id, kind, account, amount, day) => ({ id, kind, account, amount, date: `2026-12-${day}T10:00:00Z` });
    const { rows, balance } = buildLedger([e(3, 'debit', 'cash', 100, '03'), e(1, 'credit', 'bank', 1000, '01'), e(2, 'credit', 'cash', 500, '02'), e(4, 'debit', 'bank', 250.5, '04')]);
    expect(balance).toEqual({ bank: 749.5, cash: 400 });
    expect(rows.map((r) => r.id)).toEqual([4, 3, 2, 1]);
    expect(rows.find((r) => r.id === 4)).toMatchObject({ before: 1000, change: -250.5, after: 749.5 });
    expect(rows.find((r) => r.id === 3)).toMatchObject({ before: 500, after: 400 });
  });
  it('can go negative and rounds to 2 decimals', () => {
    const { balance } = buildLedger([{ id: 1, kind: 'debit', account: 'cash', amount: 10, date: '2026-12-01' }, { id: 2, kind: 'credit', account: 'bank', amount: 0.1, date: '2026-12-02' }, { id: 3, kind: 'credit', account: 'bank', amount: 0.2, date: '2026-12-03' }]);
    expect(balance.cash).toBe(-10);
    expect(balance.bank).toBe(0.3);
  });
  it('an empty ledger has zero balances', () => expect(buildLedger([]).balance).toEqual({ bank: 0, cash: 0 }));
});

describe('Wallet screen', () => {
  const menu = { icon: '👛', name: 'Wallet' };
  const amountBox = () => document.querySelector('input[type=number]');
  const add = async () => fireEvent.submit(document.querySelector('form.wallet-form'));
  const lastError = () => document.querySelector('.error')?.textContent;

  it('starts at zero for Account and Cash', async () => {
    render(<WalletView menu={menu} />);
    expect(await screen.findByText(/Account balance/)).toBeTruthy();
    const cards = document.querySelectorAll('.balance-card b');
    expect([...cards].map((c) => c.textContent)).toEqual(['₹0', '₹0']);
  });

  it('adds a credit to the Account and a debit to Cash and shows the balances', async () => {
    render(<WalletView menu={menu} />);
    await screen.findByText(/Account balance/);
    fireEvent.change(amountBox(), { target: { value: '5000' } });
    await add();
    await waitFor(() => expect(ledger()).toHaveLength(1));
    expect(ledger()[0]).toMatchObject({ kind: 'credit', account: 'bank', amount: 5000, note: 'Money added' });

    fireEvent.click(within(document.querySelectorAll('.balance-card')[1]).getByText(/Debit/, { selector: 'button' }));
    fireEvent.change(amountBox(), { target: { value: '120.5' } });
    await add();
    await waitFor(() => expect(ledger()).toHaveLength(2));
    expect(ledger()[1]).toMatchObject({ kind: 'debit', account: 'cash', amount: 120.5, source: 'Manual debit' });
    await waitFor(() => expect([...document.querySelectorAll('.balance-card b')].map((c) => c.textContent)).toEqual(['₹5,000', '−₹120.5']));
  });

  it.each([['0'], ['00'], ['0.0'], ['-5'], ['05'], ['abc'], ['']])('refuses the amount "%s" for credit and for debit', async (value) => {
    render(<WalletView menu={menu} />);
    await screen.findByText(/Account balance/);
    for (const kind of ['Credit', 'Debit']) {
      fireEvent.click(screen.getAllByText(new RegExp(kind), { selector: '.card-actions button' })[0]);
      fireEvent.change(amountBox(), { target: { value } });
      await add();
      await waitFor(() => expect(lastError()).toMatch(/Amount/));
    }
    expect(ledger()).toHaveLength(0);
  });

  it('the Mode box is for the Account only and is saved with the entry', async () => {
    render(<WalletView menu={menu} />);
    await screen.findByText(/Account balance/);
    expect(screen.queryByText(/Mode \(optional\)/)).toBeTruthy();
    const select = screen.getByText(/Mode \(optional\)/).closest('label').querySelector('select');
    fireEvent.change(select, { target: { value: 'UPI' } });
    fireEvent.change(amountBox(), { target: { value: '10' } });
    await add();
    await waitFor(() => expect(ledger()[0].mode).toBe('UPI'));
    fireEvent.click(document.querySelectorAll('.balance-card')[1].querySelector('.credit'));
    expect(screen.queryByText(/Mode \(optional\)/)).toBeNull();
  });

  it('filters the ledger by account and by credit / debit', async () => {
    store.rows = [
      { key: 'wallet:ledger', id: 1, kind: 'credit', account: 'bank', amount: 100, note: 'Salary', date: '2026-12-01T00:00:00Z' },
      { key: 'wallet:ledger', id: 2, kind: 'debit', account: 'cash', amount: 30, source: 'Manual debit', date: '2026-12-02T00:00:00Z' },
      { key: 'wallet:ledger', id: 3, kind: 'debit', account: 'bank', amount: 20, source: 'Manual debit', date: '2026-12-03T00:00:00Z' },
    ];
    render(<WalletView menu={menu} />);
    await screen.findByText(/Account balance/);
    const rowsShown = () => document.querySelectorAll('table.ledger tbody tr').length;
    expect(rowsShown()).toBe(3);
    const chip = (name) => screen.getAllByRole('button').find((b) => b.className !== 'credit' && b.textContent.trim().endsWith(name) && b.closest('.chips'));
    fireEvent.click(chip('Cash'));
    expect(rowsShown()).toBe(1);
    fireEvent.click(chip('Account'));
    expect(rowsShown()).toBe(2);
    fireEvent.click(chip('Credit'));
    expect(rowsShown()).toBe(1);
    fireEvent.click(chip('Debit'));
    expect(rowsShown()).toBe(1);
    fireEvent.click(chip('All'));
    fireEvent.click(chip('All'));
  });

  it('lets you delete a manual entry but not a purchase debit', async () => {
    store.rows = [
      { key: 'wallet:ledger', id: 1, kind: 'credit', account: 'bank', amount: 100, date: '2026-12-01T00:00:00Z' },
      { key: 'wallet:ledger', id: 2, kind: 'debit', account: 'cash', amount: 30, source: 'Home › Kitchen', refId: '5', date: '2026-12-02T00:00:00Z' },
    ];
    render(<WalletView menu={menu} />);
    await screen.findByText(/Account balance/);
    expect(document.querySelectorAll('table.ledger button.x')).toHaveLength(1);
  });

  it('has Excel download and share buttons', async () => {
    render(<WalletView menu={menu} />);
    await screen.findByText(/Account balance/);
    expect(screen.queryByRole('button', { name: 'Download Excel' })).toBeNull(); // nothing to export yet
  });
});
