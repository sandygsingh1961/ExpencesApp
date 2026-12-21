// Helpers shared by the record form and the entry list.

const DAY = 864e5;
const today = () => new Date().setHours(0, 0, 0, 0);

// Current local date and time as "YYYY-MM-DDTHH:mm", the format a date-and-time input uses.
export const nowLocal = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

export const stripUnit = (label) => label.replace(' (₹)', '');

// A stored entry is valid for a form when every required field is present (older formats are hidden).
export const isValidEntry = (config, entry) =>
  config.fields.every((f) => f.optional || entry[f.key] !== undefined);

export function formatValue(field, value) {
  if (field.type === 'number') {
    const n = Number(value).toLocaleString();
    return field.plain ? `${n}${field.suffix || ''}` : `₹${n}`;
  }
  if (field.type === 'date') return new Date(value).toLocaleDateString();
  if (field.type === 'datetime-local') {
    const d = new Date(value);
    // Older entries only have a date ("2026-12-21"): show just the date for those.
    return String(value).includes('T') ? d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : d.toLocaleDateString();
  }
  if (field.type === 'month') {
    return new Date(`${value}-01`).toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
  }
  return String(value);
}

const daysUntil = (date) => Math.ceil((new Date(date) - today()) / DAY);

export const hasPayment = (config) => config.fields.some((f) => f.key === 'payment');

// Status line for forms with a payment field: paid, pending, due soon or overdue.
function billStatus(entry) {
  if (entry.payment === 'Paid') return { text: 'Paid', className: 'ok' };
  if (entry.payment === 'Refunded') return { text: 'Refunded', className: 'ok' };
  if (!entry.expiry) return { text: 'Payment pending', className: 'warn' };
  const days = daysUntil(entry.expiry);
  if (days < 0) return { text: `Overdue by ${-days} day(s)`, className: 'bad' };
  return { text: `Due in ${days} day(s)`, className: days <= 7 ? 'warn' : 'ok' };
}

function expiryStatus(entry) {
  const days = daysUntil(entry.expiry);
  if (days < 0) return { text: `Expired ${-days} day(s) ago`, className: 'bad' };
  if (days <= 30) return { text: `Expires in ${days} day(s)`, className: 'warn' };
  return { text: `Valid for ${days} days`, className: 'ok' };
}

export function entryStatus(config, entry) {
  if (hasPayment(config)) return billStatus(entry);
  return entry.expiry ? expiryStatus(entry) : null;
}
