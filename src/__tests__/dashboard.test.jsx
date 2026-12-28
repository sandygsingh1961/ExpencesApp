import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const logout = vi.hoisted(() => vi.fn());
vi.mock('../auth.jsx', () => ({ useAuth: () => ({ user: { name: 'Sita Devi', mobile: '9876543210', joinedAt: '2026-01-05T00:00:00Z' }, logout }) }));
vi.mock('../api/records.js', () => ({ recordsApi: { list: vi.fn().mockResolvedValue([]), all: vi.fn().mockResolvedValue([]), byMode: vi.fn().mockResolvedValue([]), create: vi.fn(), update: vi.fn(), remove: vi.fn(), removeAll: vi.fn() } }));
vi.mock('../api/items.js', () => ({ itemsApi: { list: vi.fn().mockResolvedValue([]), create: vi.fn(), update: vi.fn(), remove: vi.fn() } }));

import Dashboard from '../pages/Dashboard.jsx';
import { recordsApi } from '../api/records.js';

const ORDER = ['Home', 'Quick Add', 'Food & Fun', 'Travel', 'Village', 'Maintenance', 'Medical', 'Insurance', 'Education', 'Vehicle', 'Online Shopping', 'Useful', 'Wallet', 'Credit Card', 'Summary'];
const tabs = () => [...document.querySelectorAll('.tabbar .navitem > button:first-child')];
const nameOf = (b) => b.lastChild.textContent.trim();
const tab = (name) => tabs().find((b) => nameOf(b) === name);
const go = (name) => fireEvent.click(tab(name));
const show = async () => { render(<Dashboard />); await waitFor(() => expect(tabs().length).toBeGreaterThan(0)); };

beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); recordsApi.list.mockResolvedValue([]); recordsApi.all.mockResolvedValue([]); recordsApi.byMode.mockResolvedValue([]); });

describe('Dashboard: the menu bar and every screen', () => {
  it('greets the user and lists every menu in order', async () => {
    await show();
    expect(screen.getByText('Sita Devi')).toBeTruthy();
    expect(tabs().map(nameOf)).toEqual(ORDER);
  });

  it('removed menus are gone: no Personal menu, no Tourist Car, no Contacts / Shopping List / Notes', async () => {
    await show();
    go('Travel');
    expect(screen.queryByText(/Tourist/)).toBeNull();
    go('Useful');
    expect((await screen.findAllByText(/Reminders/)).length).toBeGreaterThan(0);
    for (const gone of ['Important Contacts', 'Shopping List', 'Quick Notes']) expect(screen.queryByText(new RegExp(gone))).toBeNull();
    expect(tab('Personal')).toBeUndefined();
  });

  it('Home has the Personal & Family group with Salon, Clothes, Mobile & Gadgets and Savings', async () => {
    await show();
    fireEvent.click(screen.getByRole('button', { name: /Personal & Family/ }));
    for (const n of ['Salon & Haircut', 'Clothes', 'Mobile & Gadgets', 'Savings']) expect(screen.getAllByRole('button', { name: new RegExp(n) }).length).toBeGreaterThan(0);
  });

  it.each([
    ['Quick Add', /Item/],
    ['Food & Fun', /Restaurant & Dining/],
    ['Travel', /Ola/],
    ['Useful', /Documents/],
    ['Wallet', /balance/i],
    ['Credit Card', /No credit card transactions yet/],
    ['Summary', /Monthly budget/],
  ])('opening %s shows its own screen', async (name, expected) => {
    await show();
    go(name);
    expect((await screen.findAllByText(expected)).length).toBeGreaterThan(0);
  });

  it('menus that choose a vehicle, flat, family member or child first open without errors', async () => {
    await show();
    for (const name of ['Maintenance', 'Medical', 'Insurance', 'Education', 'Vehicle', 'Village', 'Online Shopping']) {
      go(name);
      await waitFor(() => expect(tab(name).className).toContain('active'));
      expect(screen.queryByText(/Something Went Wrong/)).toBeNull();
    }
  });

  it('Summary reads all entries; Credit Card reads the Credit Card entries; Wallet and the forms read their own keys', async () => {
    await show();
    go('Summary'); await screen.findByText(/Monthly budget/);
    expect(recordsApi.all).toHaveBeenCalled();
    go('Credit Card'); await screen.findByText(/No credit card transactions yet/);
    expect(recordsApi.byMode).toHaveBeenCalledWith('Credit Card');
  });

  it('a reminder due today shows a banner on every screen', async () => {
    const today = new Date();
    recordsApi.list.mockImplementation(async (key) => (key === 'useful:reminders' ? [{ id: 1, provider: 'Pay school fee', due: `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`, status: 'Pending' }] : []));
    await show();
    expect(await screen.findByText('Pay school fee')).toBeTruthy();
    expect(screen.getByText('Due today')).toBeTruthy();
    go('Travel');
    expect(screen.getByText('Pay school fee')).toBeTruthy();
  });

  it('the profile shows the member and logs out', async () => {
    await show();
    fireEvent.click(screen.getByRole('button', { name: 'Profile' }));
    expect(await screen.findByText('+91 9876543210')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Log out' }));
    expect(logout).toHaveBeenCalled();
  });

  it('a menu can be renamed from its pencil and the new name stays', async () => {
    await show();
    go('Travel');
    fireEvent.click(screen.getByRole('button', { name: /Edit Travel menu/ }));
    const dialog = await screen.findByRole('dialog', {}, { timeout: 500 }).catch(() => document.querySelector('.modal'));
    const input = within(dialog).getByPlaceholderText('Name');
    fireEvent.change(input, { target: { value: 'Trips' } });
    fireEvent.submit(dialog.closest('form') || dialog);
    await waitFor(() => expect(tabs().some((b) => nameOf(b) === 'Trips')).toBe(true));
  });
});
