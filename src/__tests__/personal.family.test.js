import { describe, expect, it } from 'vitest';
import { validateForm } from '../utils/validate.js';
import { tracksWallet, accountFor } from '../api/wallet.js';
import { MENUS } from '../data/index.js';
import { formOf } from './helpers.js';

const SPEND = ['salon', 'clothes', 'gadgets'];
const valid = (section) => ({
  provider: 'Haircut', number: 'City Salon', forWhom: 'Self', size: 'M', buyDate: '2026-12-28T10:00', amount: '150', mode: 'UPI', payment: '',
  kind: 'Bank', savedOn: '2026-12-28T10:00',
  ...(section === 'savings' && { provider: 'Post Office' }),
});
const check = (section, patch = {}) => validateForm(formOf('home', section), { ...valid(section), ...patch });

describe('Home > Personal & Family: the menu', () => {
  it('has its own group with Salon & Haircut, Clothes, Mobile & Gadgets, Savings and Others', () => {
    const home = MENUS.find((m) => m.id === 'home');
    expect(home.categories.map((c) => c.id)).toContain('personal');
    const names = home.sections.filter((s) => s.cat === 'personal').map((s) => s.name);
    expect(names).toEqual(['Salon & Haircut', 'Clothes', 'Mobile & Gadgets', 'Savings', 'Others']);
  });
});

describe('Home > Personal & Family: spending forms (salon, clothes, gadgets)', () => {
  it.each(SPEND)('%s: a valid entry is accepted', (s) => expect(check(s)).toBe(''));

  it.each(SPEND)('%s: item, date and amount are required; shop and "For" are optional', (s) => {
    expect(check(s, { provider: '' })).toMatch(/required/);
    expect(check(s, { amount: '' })).toMatch(/required/);
    expect(check(s, { buyDate: '' })).toMatch(/required/);
    expect(check(s, { number: '', forWhom: '' })).toBe('');
  });

  it.each(SPEND)('%s: the amount must be a real positive number', (s) => {
    for (const bad of ['0', '-5', '00', '05', 'abc', '1e3', '2000000000000']) expect(check(s, { amount: bad }), `${s} amount ${bad}`).not.toBe('');
    expect(check(s, { amount: '99.50' })).toBe('');
  });

  it.each(SPEND)('%s: the item takes 2 to 20 letters, digits, space , /', (s) => {
    expect(check(s, { provider: 'A' })).toMatch(/at least 2/);
    expect(check(s, { provider: 'a'.repeat(21) })).toMatch(/at most 20/);
    expect(check(s, { provider: 'a'.repeat(20) })).toBe('');
    for (const bad of ['<b>', 'Tom & Jerry', 'a-b', 'a.b']) expect(check(s, { provider: bad }), bad).toMatch(/not allowed/);
  });

  it.each(SPEND)('%s: the shop takes at most 20 characters and the same character rules', (s) => {
    expect(check(s, { number: 'b'.repeat(21) })).toMatch(/at most 20/);
    expect(check(s, { number: '<script>' })).toMatch(/not allowed/);
  });

  it.each(SPEND)('%s: "For" must be one of the family list', (s) => {
    for (const ok of ['Self', 'Spouse', 'Son', 'Daughter', 'Father', 'Mother', 'Other']) expect(check(s, { forWhom: ok })).toBe('');
    expect(check(s, { forWhom: 'Stranger' })).toMatch(/listed options/);
  });

  it('clothes: Size is optional, at most 10, letters / digits / space / slash only', () => {
    expect(check('clothes', { size: '' })).toBe('');
    expect(check('clothes', { size: '32/34' })).toBe('');
    expect(check('clothes', { size: 'x'.repeat(11) })).toMatch(/at most 10/);
    expect(check('clothes', { size: '<M>' })).toMatch(/not allowed/);
  });

  it.each(SPEND)('%s: has a payment mode and Upload Details, and is debited from the wallet', (s) => {
    const cfg = formOf('home', s);
    const mode = cfg.fields.find((f) => f.key === 'mode');
    expect(mode.options).toContain('Credit Card');
    expect(cfg.uploads.find((u) => u.key === 'document')).toMatchObject({ label: 'Upload Details', multiple: true });
    expect(tracksWallet(cfg)).toBe(true);
    expect(accountFor({ mode: 'Cash' })).toBe('cash');
    expect(accountFor({ mode: 'UPI' })).toBe('bank');
    expect(accountFor({ mode: 'Credit Card' })).toBeNull(); // borrowed money: not taken from a balance
  });
});

describe('Home > Personal & Family: Savings', () => {
  it('a valid saving is accepted', () => expect(check('savings')).toBe(''));

  it('Saved In, Type, date and amount are required; "For" is optional', () => {
    expect(check('savings', { provider: '' })).toMatch(/required/);
    expect(check('savings', { kind: '' })).toMatch(/required/);
    expect(check('savings', { amount: '' })).toMatch(/required/);
    expect(check('savings', { savedOn: '' })).toMatch(/required/);
    expect(check('savings', { forWhom: '' })).toBe('');
  });

  it('Saved In takes 2 to 20 letters, digits, space , /', () => {
    expect(check('savings', { provider: 'P' })).toMatch(/at least 2/);
    expect(check('savings', { provider: 'p'.repeat(21) })).toMatch(/at most 20/);
    expect(check('savings', { provider: '<b>' })).toMatch(/not allowed/);
  });

  it('Type is one of Bank, RD, FD, Gold, Gullak / Cash at home, Other', () => {
    for (const ok of ['Bank', 'RD', 'FD', 'Gold', 'Gullak / Cash at home', 'Other']) expect(check('savings', { kind: ok })).toBe('');
    expect(check('savings', { kind: 'Crypto' })).toMatch(/listed options/);
  });

  it('the amount must be a real positive number', () => {
    for (const bad of ['0', '-1', '00', 'abc']) expect(check('savings', { amount: bad }), bad).not.toBe('');
  });

  it('has no payment mode and never touches the wallet', () => {
    const cfg = formOf('home', 'savings');
    expect(cfg.fields.some((f) => f.key === 'mode')).toBe(false);
    expect(tracksWallet(cfg)).toBe(false);
  });
});
