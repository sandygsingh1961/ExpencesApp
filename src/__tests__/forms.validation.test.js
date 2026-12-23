import { describe, expect, it } from 'vitest';
import { ALL_FORMS, sampleForm } from './helpers.js';
import { validateForm } from '../utils/validate.js';

// The same checks for every form of every menu: a valid entry passes, and each kind of bad value is refused.
describe.each(ALL_FORMS.map((f) => [f.id, f.config]))('%s', (id, config) => {
  it('accepts a complete valid entry, and one with only the required boxes', () => {
    expect(validateForm(config, sampleForm(config))).toBe('');
    expect(validateForm(config, sampleForm(config, { optional: false }))).toBe('');
  });

  it('refuses each missing required box', () => {
    for (const f of config.fields.filter((x) => !x.optional)) {
      const form = sampleForm(config);
      form[f.key] = '';
      expect(validateForm(config, form), `${id}: saved without ${f.label}`).not.toBe('');
    }
  });

  it('refuses 0, 00, negative and non-numeric values in every required number box', () => {
    for (const f of config.fields.filter((x) => x.type === 'number' && !x.optional)) {
      for (const bad of ['0', '00', '0.00', '-1', '-0.5', 'abc', '05']) {
        const form = sampleForm(config);
        form[f.key] = bad;
        expect(validateForm(config, form), `${id}: ${f.label} accepted "${bad}"`).not.toBe('');
      }
    }
  });

  it('refuses negative, 00 and non-numeric values in every optional number box (0 is allowed there)', () => {
    for (const f of config.fields.filter((x) => x.type === 'number' && x.optional)) {
      for (const bad of ['-1', '00', 'abc']) {
        const form = sampleForm(config);
        form[f.key] = bad;
        expect(validateForm(config, form), `${id}: ${f.label} accepted "${bad}"`).not.toBe('');
      }
    }
  });

  it('refuses a select value that is not in its list', () => {
    for (const f of config.fields.filter((x) => x.type === 'select')) {
      const form = sampleForm(config);
      form[f.key] = 'NOT-AN-OPTION';
      expect(validateForm(config, form), `${id}: ${f.label}`).not.toBe('');
    }
  });

  it('enforces text limits: too long, and for Item / Shop boxes too short and bad characters', () => {
    for (const f of config.fields.filter((x) => x.type === 'text' && !x.digits)) {
      const long = sampleForm(config);
      long[f.key] = 'x'.repeat(f.maxLength + 1);
      expect(validateForm(config, long), `${id}: ${f.label} accepted ${f.maxLength + 1} characters`).not.toBe('');
      if (f.minLength) {
        const short = sampleForm(config); short[f.key] = 'x';
        expect(validateForm(config, short), `${id}: ${f.label} accepted 1 character`).not.toBe('');
      }
      if (f.allowed) for (const bad of ['<b>', 'a&b', 'a-b', 'a.b']) {
        const form = sampleForm(config); form[f.key] = bad;
        expect(validateForm(config, form), `${id}: ${f.label} accepted "${bad}"`).not.toBe('');
      }
    }
  });
});
