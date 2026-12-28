import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { budgetState, monthsOf, summarize } from '../utils/summary.js';
import { daysUntil, dueLabel, dueReminders } from '../utils/reminders.js';
import { validateForm } from '../utils/validate.js';
import { tracksWallet } from '../api/wallet.js';
import { MENUS } from '../data/index.js';
import { formOf } from './helpers.js';

vi.mock('../api/records.js', () => ({ recordsApi: { all: vi.fn(), list: vi.fn(), create: vi.fn(), update: vi.fn(), byMode: vi.fn() } }));
import { recordsApi } from '../api/records.js';
import SummaryView from '../components/SummaryView.jsx';
import DueReminders from '../components/DueReminders.jsx';

const e = (id, key, extra) => ({ id, key, provider: 'Tomato', amount: 100, mode: 'UPI', buyDate: '2026-12-10T09:00', date: '2026-12-10T04:00:00Z', ...extra });
const DATA = [
  e(1, 'home:vegetable', { amount: 80 }),
  e(2, 'home:fruit', { amount: 120, mode: 'Cash' }),
  e(3, 'food:restaurant', { amount: 500, mode: 'Credit Card' }),
  e(4, 'home:rent', { amount: 9000, payment: 'Pending', buyDate: undefined, period: '2026-12' }),
  e(5, 'home:savings', { amount: 1000, mode: undefined, savedOn: '2026-12-11T10:00' }),
  e(6, 'home:vegetable', { amount: 70, buyDate: '2026-11-20T09:00' }),
  e(7, 'travel:train', { amount: 300, payment: 'Refunded', travelDate: '2026-12-12' }),
  e(8, 'home:vegetable', { amount: 0 }),
];

describe('summarize: one month across every menu', () => {
  const s = summarize(DATA, '2026-12');
  it('adds up what was spent and what is still to pay', () => {
    expect(s.spent).toBe(700);       // 80 + 120 + 500
    expect(s.pending).toBe(9000);
    expect(s.count).toBe(3);
  });
  it('counts savings separately, not as spending', () => expect(s.saved).toBe(1000));
  it('leaves out refunded entries, zero amounts and other months', () => {
    expect(summarize(DATA, '2026-11').spent).toBe(70);
    expect(s.spent).not.toBeGreaterThan(700);
  });
  it('splits by menu and by payment mode, biggest first', () => {
    expect(s.byMenu.map((r) => [r.name, r.total])).toEqual([['Food & Fun', 500], ['Home', 200]]);
    expect(s.byMode.map((r) => [r.name, r.total])).toEqual([['Credit Card', 500], ['Cash', 120], ['UPI', 80]]);
  });
  it('an empty month is all zeros', () => expect(summarize(DATA, '2025-01')).toMatchObject({ spent: 0, pending: 0, saved: 0, count: 0, byMenu: [] }));
  it('lists the months that have entries, newest first, always with the current one', () => {
    const months = monthsOf(DATA, new Date(2026, 11, 28));
    expect(months).toEqual(['2026-12', '2026-11']);
    expect(monthsOf([], new Date(2026, 5, 1))).toEqual(['2026-06']);
  });
});

describe('budgetState', () => {
  it('no budget -> nothing to show', () => { expect(budgetState(100, 0)).toBeNull(); expect(budgetState(100, undefined)).toBeNull(); });
  it('ok under 80 percent, near from 80, over from 100', () => {
    expect(budgetState(500, 1000)).toEqual({ percent: 50, state: 'ok' });
    expect(budgetState(800, 1000)).toEqual({ percent: 80, state: 'near' });
    expect(budgetState(999, 1000)).toEqual({ percent: 99, state: 'near' });
    expect(budgetState(1000, 1000).state).toBe('over');
    expect(budgetState(1500, 1000)).toEqual({ percent: 150, state: 'over' });
  });
});

describe('SummaryView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 11, 28, 10, 0));
  });
  const open = async (budget = []) => {
    recordsApi.all.mockResolvedValue(DATA); recordsApi.list.mockResolvedValue(budget);
    render(<SummaryView />);
    return screen.findByText('Where it went');
  };

  it('shows the month totals, where the money went and how it was paid', async () => {
    await open();
    expect(screen.getByText('₹700')).toBeTruthy();
    expect(screen.getByText('₹9,000')).toBeTruthy();
    expect(screen.getByText('₹1,000')).toBeTruthy();
    expect(screen.getByText('🍽️ Food & Fun')).toBeTruthy();
    expect(screen.getByText('Credit Card')).toBeTruthy();
    expect(recordsApi.list).toHaveBeenCalledWith('budget:monthly');
  });

  it('changing the month shows that month', async () => {
    await open();
    fireEvent.change(screen.getByLabelText('Month'), { target: { value: '2026-11' } });
    expect((await screen.findAllByText('₹70')).length).toBeGreaterThan(0);
  });

  it('warns when near and when over the budget', async () => {
    await open([{ id: 9, amount: 800 }]);
    expect(screen.getByRole('status').textContent).toMatch(/Close to the limit: 87% used/);
    expect(screen.getByRole('progressbar').className).toContain('near');
  });

  it('says over budget with the amount over', async () => {
    await open([{ id: 9, amount: 500 }]);
    expect(screen.getByRole('status').textContent).toMatch(/Over budget by ₹200/);
    expect(screen.getByRole('progressbar').className).toContain('over');
  });

  it('saves a new budget, and changes an existing one', async () => {
    recordsApi.create.mockResolvedValue({ id: 5, amount: 2000 });
    await open();
    fireEvent.change(screen.getByLabelText(/Set a monthly budget/), { target: { value: '2000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save budget' }));
    await waitFor(() => expect(recordsApi.create).toHaveBeenCalledWith('budget:monthly', { amount: 2000 }));
    expect(await screen.findByText(/35% used/)).toBeTruthy();
    recordsApi.update.mockResolvedValue({ id: 5, amount: 3000 });
    fireEvent.change(screen.getByLabelText(/Change budget/), { target: { value: '3000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save budget' }));
    await waitFor(() => expect(recordsApi.update).toHaveBeenCalledWith(5, { amount: 3000 }));
  });

  it.each(['0', '-5', '00', '2000000000000'])('refuses a budget of %s and saves nothing', async (bad) => {
    await open();
    fireEvent.change(screen.getByLabelText(/Set a monthly budget/), { target: { value: bad } });
    fireEvent.click(screen.getByRole('button', { name: 'Save budget' }));
    expect(await screen.findByText(/Budget/)).toBeTruthy();
    expect(recordsApi.create).not.toHaveBeenCalled();
  });
});

describe('reminders', () => {
  const now = new Date(2026, 11, 28, 10, 0);
  const r = (id, due, status = 'Pending') => ({ id, provider: `R${id}`, due, status });

  it('counts whole days to the reminder', () => {
    expect(daysUntil(r(1, '2026-12-28T09:00'), now)).toBe(0);
    expect(daysUntil(r(1, '2026-12-29'), now)).toBe(1);
    expect(daysUntil(r(1, '2026-12-26'), now)).toBe(-2);
    expect(daysUntil(r(1, ''), now)).toBeNull();
  });
  it('lists open reminders that are overdue, today or tomorrow, most overdue first', () => {
    const list = dueReminders([r(1, '2026-12-29'), r(2, '2026-12-27'), r(3, '2026-12-28'), r(4, '2026-12-30'), r(5, '2026-12-20', 'Done'), r(6, 'bad')], now);
    expect(list.map((x) => x.id)).toEqual([2, 3, 1]);
  });
  it('words the label', () => {
    expect(dueLabel(r(1, '2026-12-27'), now)).toBe('Overdue by 1 day');
    expect(dueLabel(r(1, '2026-12-20'), now)).toBe('Overdue by 8 days');
    expect(dueLabel(r(1, '2026-12-28'), now)).toBe('Due today');
    expect(dueLabel(r(1, '2026-12-29'), now)).toBe('Due tomorrow');
  });
});

describe('DueReminders banner', () => {
  beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 11, 28, 10, 0)); });

  it('shows nothing when no reminder is due', async () => {
    recordsApi.list.mockResolvedValue([{ id: 1, provider: 'Far', due: '2027-01-30', status: 'Pending' }]);
    const { container } = render(<DueReminders />);
    await waitFor(() => expect(recordsApi.list).toHaveBeenCalledWith('useful:reminders'));
    expect(container.textContent).toBe('');
  });

  it('lists what is due and offers to turn on notifications', async () => {
    window.Notification = Object.assign(vi.fn(), { permission: 'default', requestPermission: vi.fn().mockResolvedValue('denied') });
    recordsApi.list.mockResolvedValue([{ id: 1, provider: 'Pay rent', due: '2026-12-28', status: 'Pending' }, { id: 2, provider: 'Old one', due: '2026-12-20', status: 'Pending' }]);
    render(<DueReminders />);
    expect(await screen.findByText(/2 reminders due/)).toBeTruthy();
    expect(screen.getByText('Pay rent')).toBeTruthy();
    expect(screen.getByText('Overdue by 8 days')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Turn on notifications/ }));
    await waitFor(() => expect(window.Notification.requestPermission).toHaveBeenCalled());
  });

  it('with permission, notifies once per reminder per day', async () => {
    window.Notification = Object.assign(vi.fn(), { permission: 'granted', requestPermission: vi.fn() });
    recordsApi.list.mockResolvedValue([{ id: 1, provider: 'Pay rent', due: '2026-12-28', status: 'Pending' }]);
    const first = render(<DueReminders />);
    await screen.findByText(/1 reminder due/);
    expect(window.Notification).toHaveBeenCalledTimes(1);
    first.unmount();
    render(<DueReminders />);
    await screen.findByText(/1 reminder due/);
    expect(window.Notification).toHaveBeenCalledTimes(1);   // not again the same day
  });
});

describe('Food & Fun and Quick Add forms', () => {
  const FOOD = ['restaurant', 'delivery', 'snacks', 'movies', 'outings'];
  const ok = { provider: 'Pizza', number: 'Dominos', forWhom: 'Family', app: 'Swiggy', tickets: '2', buyDate: '2026-12-28T10:00', amount: '450', mode: 'UPI' };
  const check = (menu, section, patch = {}) => validateForm(formOf(menu, section), { ...ok, ...patch });

  it('the menus exist in the right order', () => {
    const ids = MENUS.map((m) => m.id);
    expect(ids.slice(0, 3)).toEqual(['home', 'quick', 'food']);
    expect(ids.at(-1)).toBe('summary');
    expect(MENUS.find((m) => m.id === 'food').sections.map((s) => s.name)).toEqual(['Restaurant & Dining', 'Food Delivery', 'Tea & Snacks', 'Movies', 'Outings & Fun', 'Others']);
  });

  it.each(FOOD)('food/%s: a valid entry; item and amount required; limits and characters enforced', (s) => {
    expect(check('food', s)).toBe('');
    expect(check('food', s, { provider: '' })).toMatch(/required/);
    expect(check('food', s, { amount: '' })).toMatch(/required/);
    expect(check('food', s, { amount: '0' })).not.toBe('');
    expect(check('food', s, { amount: '-3' })).not.toBe('');
    expect(check('food', s, { provider: 'a'.repeat(21) })).toMatch(/at most 20/);
    expect(check('food', s, { provider: '<b>' })).toMatch(/not allowed/);
    expect(check('food', s, { forWhom: 'Nobody' })).toMatch(/listed options/);
    expect(check('food', s, { number: '', forWhom: '' })).toBe('');
  });

  it.each(FOOD)('food/%s: has payment mode, Upload Details (2 pictures) and wallet debit', (s) => {
    const cfg = formOf('food', s);
    expect(cfg.fields.some((f) => f.key === 'mode')).toBe(true);
    expect(cfg.uploads.find((u) => u.key === 'document')).toMatchObject({ label: 'Upload Details', multiple: true });
    expect(tracksWallet(cfg)).toBe(true);
  });

  it('quick add: item, category, date and amount, and nothing else is needed', () => {
    const q = (patch = {}) => validateForm(formOf('quick', 'add'), { provider: 'Tea', category: 'Food & Drinks', buyDate: '2026-12-28T10:00', amount: '20', ...patch });
    expect(q()).toBe('');
    expect(q({ provider: '' })).toMatch(/required/);
    expect(q({ category: '' })).toMatch(/required/);
    expect(q({ category: 'Gambling' })).toMatch(/listed options/);
    expect(q({ amount: '0' })).not.toBe('');
    expect(q({ amount: '5.5' })).toBe('');
    expect(tracksWallet(formOf('quick', 'add'))).toBe(true);
  });
});
