import { MENUS } from '../data/index.js';

// Every (menu, section) form of the app with its config.
export const ALL_FORMS = MENUS.flatMap((m) => Object.entries(m.forms || {}).map(([section, config]) => ({ menu: m.id, section, config, id: `${m.id}/${section}` })));

export const formOf = (menu, section) => ALL_FORMS.find((f) => f.menu === menu && f.section === section).config;

// A valid text for each box, taken from the field's own rules.
export function sampleValue(f) {
  switch (f.type) {
    case 'number': return '10';
    case 'select': return f.options[0];
    case 'month': return '2026-12';
    case 'date': return '2026-12-22';
    case 'datetime-local': return '2026-12-22T10:30';
    case 'tel': return '9876543210';
    default: return f.digits ? '1'.repeat(f.digits) : 'Sample';
  }
}

export const sampleForm = (config, { optional = true } = {}) =>
  Object.fromEntries(config.fields.filter((f) => optional || !f.optional).map((f) => [f.key, sampleValue(f)]));
