import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../api/records.js', () => ({ recordsApi: { byMode: vi.fn(), list: vi.fn().mockResolvedValue([]) } }));
import { recordsApi } from '../api/records.js';
import CreditCardView from '../components/CreditCardView.jsx';
import { MENUS } from '../data/index.js';
import WalletView from '../components/WalletView.jsx';

const entry = (id, key, extra) => ({ id, key, provider: 'Tomato', amount: 80, mode: 'Credit Card', date: '2026-12-22T04:00:00Z', ...extra });

beforeEach(() => vi.clearAllMocks());

describe('Credit Card transactions', () => {
  it('asks the database for the Credit Card entries and lists them with the total', async () => {
    recordsApi.byMode.mockResolvedValue([
      entry(1, 'home:vegetable', { amount: 80 }),
      entry(2, 'home:fruit', { provider: 'Mango', amount: 120.5, payment: 'Pending' }),
    ]);
    render(<CreditCardView />);
    expect(await screen.findByText('Tomato')).toBeTruthy();
    expect(recordsApi.byMode).toHaveBeenCalledWith('Credit Card');
    expect(screen.getByText('Mango')).toBeTruthy();
    expect(screen.getByText('Home › Vegetable')).toBeTruthy();
    expect(screen.getByText('Home › Fruit')).toBeTruthy();
    expect(screen.getByText('₹200.5')).toBeTruthy();          // spent in total
    expect(screen.getByText('2 transactions')).toBeTruthy();
    expect(screen.getAllByText('₹120.5').length).toBeGreaterThan(0); // the pending one is "still to pay"
  });

  it('says so when there are none', async () => {
    recordsApi.byMode.mockResolvedValue([]);
    render(<CreditCardView />);
    expect(await screen.findByText(/No credit card transactions yet/)).toBeTruthy();
  });

  it('shows the server message and can try again', async () => {
    recordsApi.byMode.mockRejectedValueOnce(new Error('Server is down')).mockResolvedValueOnce([entry(1, 'home:vegetable')]);
    render(<CreditCardView />);
    expect(await screen.findByText('Server is down')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Tomato')).toBeTruthy();
  });

  it('Wallet no longer has a Credit Card button; Credit Card is its own menu', async () => {
    recordsApi.byMode.mockResolvedValue([]);
    render(<WalletView menu={{ icon: '👛', name: 'Wallet' }} />);
    await screen.findAllByText(/balance/i);
    expect(screen.queryByRole('button', { name: /Credit Card/ })).toBeNull();
    expect(MENUS.map((m) => m.id)).toContain('creditcard');
    expect(MENUS.find((m) => m.id === 'creditcard')).toMatchObject({ name: 'Credit Card', icon: '💳', view: 'creditcard' });
  });
});
