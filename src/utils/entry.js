import { MENUS } from '../data/index.js';

// Helpers that read a saved entry across all forms (Credit Card list, Summary screen).

// "home:vegetable" -> { menu, where: "Home › Vegetable", config }. Keys are menu[:item]:section; your own menus use one simple form.
export function describeKey(key) {
  const [menuId, ...rest] = String(key).split(':');
  const menu = MENUS.find((m) => m.id === menuId);
  if (!menu) return { menu: null, where: 'My menu', config: null };
  const section = menu.sections?.find((s) => s.id === rest[rest.length - 1]);
  const config = menu.forms?.[section?.id] || null;
  return { menu, where: [menu.name, section?.name].filter(Boolean).join(' › '), config };
}

// What was bought: the form's first title box (Item, Doctor, Hotel ...).
export const whatOf = (e, config) => e[(config?.titleKeys || ['provider'])[0]] || e.provider || e.text || e.title || '—';

// The date on the entry itself (purchase / billing / due date), else when it was saved.
export function dateOf(e, config) {
  const f = config?.fields.find((x) => x.type === 'datetime-local' && e[x.key]) || config?.fields.find((x) => x.type === 'date' && e[x.key]);
  const v = f ? e[f.key] : e.date;
  const d = new Date(String(v).length === 10 ? `${v}T00:00` : v);
  return Number.isNaN(d.getTime()) ? new Date(e.date) : d;
}

export const monthOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
