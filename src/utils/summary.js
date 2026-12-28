import { dateOf, describeKey, monthOf } from './entry.js';

export const BUDGET_KEY = 'budget:monthly';
const SAVINGS_KEY = 'home:savings';

// One month of spending across every menu. `items` = entries from /api/records/all (each has its form `key`).
//   spent    Paid (or unmarked) entries         pending  entries still to pay        saved   Home > Savings entries
// Money coming in (claims, crop sales ...) and refunded entries are not spending and are left out.
export function summarize(items, month) {
  const out = { month, spent: 0, pending: 0, saved: 0, count: 0, byMenu: [], byMode: [] };
  const menus = new Map();
  const modes = new Map();
  const add = (map, name, icon, amount) => { const r = map.get(name) || { name, icon, total: 0, count: 0 }; r.total += amount; r.count += 1; map.set(name, r); };

  for (const e of items) {
    const { menu, config } = describeKey(e.key);
    const amount = Number(e.amount);
    if (!(amount > 0) || monthOf(dateOf(e, config)) !== month) continue;
    if (e.key === SAVINGS_KEY) { out.saved += amount; continue; }
    if (config?.income || e.payment === 'Refunded') continue;
    if (e.payment === 'Pending') { out.pending += amount; continue; }
    out.spent += amount; out.count += 1;
    add(menus, menu?.name || 'My menu', menu?.icon || '📁', amount);
    add(modes, e.mode || 'Not set', '', amount);
  }
  const byTotal = (a, b) => b.total - a.total;
  out.byMenu = [...menus.values()].sort(byTotal);
  out.byMode = [...modes.values()].sort(byTotal);
  return out;
}

// Months that have any entry, newest first, always including the current one.
export function monthsOf(items, now = new Date()) {
  const set = new Set([monthOf(now)]);
  for (const e of items) set.add(monthOf(dateOf(e, describeKey(e.key).config)));
  return [...set].filter((m) => /^\d{4}-\d{2}$/.test(m)).sort().reverse();
}

// How much of the budget is used: { percent, state: 'ok' | 'near' | 'over' }. Near from 80 percent.
export function budgetState(spent, budget) {
  if (!(budget > 0)) return null;
  const percent = Math.floor((spent / budget) * 100);   // rounded down: 999 of 1000 is 99 percent, not yet over
  return { percent, state: percent >= 100 ? 'over' : percent >= 80 ? 'near' : 'ok' };
}
