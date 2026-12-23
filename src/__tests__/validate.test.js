import { describe, expect, it } from 'vitest';
import { MAX_NUMBER, numberProblem, validateForm } from '../utils/validate.js';

const amount = { key: 'amount', label: 'Amount (₹)', type: 'number' };
const optionalAmount = { ...amount, optional: true };

describe('numberProblem: amounts and other numbers', () => {
  it.each([['0'], ['00'], ['000'], ['0.0'], ['0.00']])('rejects zero typed as "%s"', (v) => {
    expect(numberProblem(amount, v)).not.toBe('');
  });
  it.each([['-1'], ['-0.5'], ['-100'], ['-0']])('rejects the negative number "%s"', (v) => {
    expect(numberProblem(amount, v)).toMatch(/negative/);
  });
  it.each([['05'], ['007'], ['00.5'], ['01']])('rejects leading zeros "%s"', (v) => {
    expect(numberProblem(amount, v)).toMatch(/start with 0/);
  });
  it.each([['abc'], ['1e5'], ['1,000'], ['1.2.3'], ['.5'], ['5.'], ['+5'], ['12abc'], [' ']])('rejects the non-number "%s"', (v) => {
    expect(numberProblem(amount, v)).not.toBe('');
  });
  it.each([['1'], ['10'], ['0.5'], ['0.01'], ['80'], ['123.45'], ['1000000']])('accepts "%s"', (v) => {
    expect(numberProblem(amount, v)).toBe('');
  });
  it('requires a value when the field is required, and allows empty when optional', () => {
    expect(numberProblem(amount, '')).toMatch(/required/);
    expect(numberProblem(optionalAmount, '')).toBe('');
  });
  it('lets an optional number be 0 (for example an insurance claim of 0) but never negative or 00', () => {
    expect(numberProblem(optionalAmount, '0')).toBe('');
    expect(numberProblem(optionalAmount, '-1')).not.toBe('');
    expect(numberProblem(optionalAmount, '00')).not.toBe('');
  });
  it('refuses a number above the API limit', () => {
    expect(numberProblem(amount, String(MAX_NUMBER))).toBe('');
    expect(numberProblem(amount, String(MAX_NUMBER + 1))).toMatch(/too large/);
  });
  it('names the field without the rupee sign in the message', () => {
    expect(numberProblem(amount, '-1')).toBe('Amount cannot be negative');
  });
});

describe('validateForm', () => {
  const config = {
    fields: [
      { key: 'provider', label: 'Item', type: 'text', minLength: 2, maxLength: 15, allowed: '\\p{L}\\p{M}\\p{N} ,/' },
      { key: 'aadhaar', label: 'Aadhaar No', type: 'text', digits: 12, optional: true },
      { key: 'unit', label: 'Unit', type: 'select', options: ['kg', 'g'] },
      amount,
    ],
  };
  const ok = { provider: 'Tomato', aadhaar: '', unit: 'kg', amount: '80' };

  it('accepts a valid form', () => expect(validateForm(config, ok)).toBe(''));
  it('reports a missing required field', () => {
    expect(validateForm(config, { ...ok, provider: '' })).toBe('Item is required');
    expect(validateForm(config, { ...ok, unit: '' })).toBe('Unit is required');
  });
  it.each([['A'], [' B ']])('Item needs at least 2 characters ("%s")', (v) => {
    expect(validateForm(config, { ...ok, provider: v })).toMatch(/at least 2/);
  });
  it('Item allows at most 15 characters', () => {
    expect(validateForm(config, { ...ok, provider: 'x'.repeat(15) })).toBe('');
    expect(validateForm(config, { ...ok, provider: 'x'.repeat(16) })).toMatch(/at most 15/);
  });
  it.each([['Rice & Dal'], ['<b>'], ['Dal-fry'], ['Milk@home'], ['Tea;']])('Item rejects the characters in "%s"', (v) => {
    expect(validateForm(config, { ...ok, provider: v })).toMatch(/not allowed/);
  });
  it.each([['Rice, Dal'], ['Oil/Ghee'], ['Atta 5'], ['दाल']])('Item accepts "%s" (letters, digits, space, comma, slash)', (v) => {
    expect(validateForm(config, { ...ok, provider: v })).toBe('');
  });
  it.each([['abc'], ['12345'], ['1234567890123'], ['12345678901a']])('Aadhaar "%s" is refused', (v) => {
    expect(validateForm(config, { ...ok, aadhaar: v })).toMatch(/exactly 12 digits/);
  });
  it('Aadhaar of 12 digits is accepted, and empty is accepted when optional', () => {
    expect(validateForm(config, { ...ok, aadhaar: '123456789012' })).toBe('');
    expect(validateForm(config, { ...ok, aadhaar: '' })).toBe('');
  });
  it('a select value outside its options is refused', () => {
    expect(validateForm(config, { ...ok, unit: 'tonne' })).toMatch(/listed options/);
  });
  it('rejects 0, 00 and negative amounts', () => {
    for (const v of ['0', '00', '-5', 'abc']) expect(validateForm(config, { ...ok, amount: v })).not.toBe('');
  });
  it("runs the form's own rule, for example claim cannot be more than the damage amount", () => {
    const damage = {
      fields: [amount, { key: 'claim', label: 'Insurance Claim Amount (₹)', type: 'number', optional: true }],
      validate: (v) => (v.claim > v.amount ? 'Insurance claim cannot be more than the damage amount' : ''),
    };
    expect(validateForm(damage, { amount: '1000', claim: '2000' })).toMatch(/cannot be more/);
    expect(validateForm(damage, { amount: '3500', claim: '2500' })).toBe('');
    expect(validateForm(damage, { amount: '1800', claim: '' })).toBe('');
    expect(validateForm(damage, { amount: '1800', claim: '0' })).toBe('');
  });
});
