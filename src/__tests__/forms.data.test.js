import { describe, expect, it } from 'vitest';
import { ALL_FORMS } from './helpers.js';
import { MENUS } from '../data/index.js';
import { PAY_MODES } from '../data/shared.js';

const RESERVED = ['id', 'date', 'createdAt', 'key', 'data']; // the API adds id and date (createdAt) to every entry
const TYPES = ['text', 'number', 'select', 'month', 'date', 'datetime-local', 'tel'];

describe('form definitions (every submenu of every menu)', () => {
  it('has all the menus and a form for every section', () => {
    expect(MENUS.map((m) => m.id)).toEqual(['home', 'quick', 'food', 'travel', 'village', 'maintenance', 'medical', 'insurance', 'education', 'vehicle', 'shopping', 'useful', 'wallet', 'creditcard', 'summary']);
    for (const m of MENUS.filter((m) => m.sections.length)) {
      for (const s of m.sections) expect(m.forms[s.id], `${m.id}/${s.id} has no form`).toBeTruthy();
    }
    expect(ALL_FORMS.length).toBe(101); // the API catalog has 103: it adds the wallet ledger and budget forms
  });

  it('section ids are unique inside a menu and every categorised section belongs to a category', () => {
    for (const m of MENUS) {
      const ids = m.sections.map((s) => s.id);
      expect(new Set(ids).size, `${m.id} has duplicate section ids`).toBe(ids.length);
      if (m.categories) for (const s of m.sections) expect(m.categories.map((c) => c.id), `${m.id}/${s.id}`).toContain(s.cat);
    }
  });

  it.each(ALL_FORMS.map((f) => [f.id, f.config]))('%s: field keys are unique, not reserved, with a label and a known type', (id, config) => {
    const keys = config.fields.map((f) => f.key);
    expect(new Set(keys).size, `${id}: duplicate keys`).toBe(keys.length);
    for (const f of config.fields) {
      expect(RESERVED, `${id}: '${f.key}' is reserved (the API overwrites it)`).not.toContain(f.key);
      expect(f.label?.trim(), `${id}.${f.key} has no label`).toBeTruthy();
      expect(TYPES, `${id}.${f.key} type`).toContain(f.type);
    }
    expect(new Set(config.fields.map((f) => f.label)).size, `${id}: two boxes share a label`).toBe(keys.length);
  });

  it.each(ALL_FORMS.map((f) => [f.id, f.config]))('%s: selects have options, titles and columns point at real fields', (id, config) => {
    const keys = new Set(config.fields.map((f) => f.key));
    for (const f of config.fields.filter((f) => f.type === 'select')) {
      expect(f.options?.length, `${id}.${f.key} has no options`).toBeGreaterThan(0);
      expect(new Set(f.options).size).toBe(f.options.length);
    }
    for (const k of config.titleKeys || []) expect(keys.has(k), `${id}: titleKey ${k}`).toBe(true);
    for (const k of config.columns || []) expect(k === '_saved' || keys.has(k), `${id}: column ${k}`).toBe(true);
    for (const k of config.sums || []) expect(keys.has(k), `${id}: sum ${k}`).toBe(true);
    expect(config.fields.some((f) => !f.optional), `${id} has no required field`).toBe(true);
  });

  it.each(ALL_FORMS.map((f) => [f.id, f.config]))('%s: every text box is capped (max 20, or its own limit) and Item / Shop boxes have the name rules', (id, config) => {
    for (const f of config.fields.filter((f) => f.type === 'text' && !f.digits)) {
      expect(f.maxLength, `${id}.${f.key} has no maxLength`).toBeGreaterThan(0);
      if (/^(Item|Shop)\b/.test(f.label)) {
        expect(f.minLength).toBe(2);
        expect(f.maxLength).toBe(20);
        expect(f.allowed).toBeTruthy();
      }
    }
  });

  it('every form that records an amount also asks for a payment mode (except money coming in)', () => {
    const missing = ALL_FORMS.filter(({ config }) => !config.income && config.fields.some((f) => f.key === 'amount') && !config.fields.some((f) => f.key === 'mode'));
    expect(missing.map((f) => f.id)).toEqual([]);
  });

  it('the payment mode lists exactly Cash, UPI, Credit Card, NetBanking and Cheque (travel also has Wallet)', () => {
    expect(PAY_MODES).toEqual(['Cash', 'UPI', 'Credit Card', 'NetBanking', 'Cheque']);
    for (const { id, config } of ALL_FORMS) {
      const mode = config.fields.find((f) => f.key === 'mode');
      if (mode) { expect(mode.optional, `${id}: payment mode should be optional`).toBe(id !== 'village/money'); /* money sent home always needs a mode */ expect(mode.options).toContain('Cash'); }
    }
  });

  it('every form with a payment mode has a payment screenshot upload (key document)', () => {
    for (const { id, config } of ALL_FORMS.filter((f) => f.config.fields.some((x) => x.key === 'mode'))) {
      const has = config.docLabel || config.uploads?.some((u) => u.key === 'document');
      expect(has, `${id} has no document upload`).toBeTruthy();
    }
  });

  it('Aadhaar exists for Maid and Cook only, 12 digits and optional', () => {
    const withAadhaar = ALL_FORMS.filter((f) => f.config.fields.some((x) => x.key === 'aadhaar')).map((f) => f.id);
    expect(withAadhaar).toEqual(['home/maid', 'home/cook']);
    for (const { config } of ALL_FORMS.filter((f) => withAadhaar.includes(f.id))) {
      const f = config.fields.find((x) => x.key === 'aadhaar');
      expect([f.digits, f.optional]).toEqual([12, true]);
    }
  });

  it('every menu with sections has an Others submenu in each group', () => {
    for (const m of MENUS.filter((m) => m.sections.length && !['shopping', 'quick'].includes(m.id))) {
      const groups = m.categories ? m.categories.map((c) => c.id) : [undefined];
      for (const g of groups) expect(m.sections.some((s) => s.cat === g && /^others?\b/i.test(s.name)), `${m.id}/${g}`).toBe(true);
    }
  });

  it('FASTag is a car-only submenu of Vehicle', () => {
    const s = MENUS.find((m) => m.id === 'vehicle').sections.find((x) => x.id === 'fastag');
    expect(s.only).toEqual(['four-wheeler']);
  });

  it('the dates of a purchase start at now, but due / valid-till dates and optional dates start empty', () => {
    for (const { id, config } of ALL_FORMS) {
      for (const f of config.fields.filter((x) => x.type === 'datetime-local')) {
        if (f.key === 'expiry' || f.optional) expect(f.defaultNow, `${id}.${f.key}`).toBe(false);
      }
    }
  });
});
