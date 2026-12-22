import home from './home.js';
import travel from './travel.js';
import village from './village.js';
import maintenance from './maintenance.js';
import medical from './medical.js';
import insurance from './insurance.js';
import education from './education.js';
import vehicle from './vehicle.js';
import { payMode } from './shared.js';
import shopping from './shopping.js';
import wallet from './wallet.js';

// Each menu: sections (optionally grouped in `categories`) and one form per section, plus an optional `chooser`
// (vehicles, children, family, flats) picked before the sections. The chooser's items come from the API (/api/items).
const META = {
  home: { name: 'Home', icon: '🏠' },
  travel: { name: 'Travel', icon: '✈️' },
  village: { name: 'Village', icon: '🌾' },
  maintenance: { name: 'Maintenance', icon: '🛠️' },
  medical: { name: 'Medical', icon: '🏥' },
  insurance: { name: 'Insurance', icon: '🛡️' },
  education: { name: 'Education', icon: '🎓' },
  vehicle: { name: 'Vehicle', icon: '🚗' },
  shopping: { name: 'Online Shopping', icon: '🛒' },
  wallet: { name: 'Wallet', icon: '👛' },
};

// Every date field becomes a date-and-time picker. Fields that record when something happened (purchase, visit, trip,
// payment ...) start at the current date and time. "Valid till / due" dates and optional dates start empty: a
// prefilled "today" there would silently save a wrong expiry.
const withTime = (f) => (f.type !== 'date' ? f : { ...f, type: 'datetime-local', defaultNow: f.key !== 'expiry' && !f.optional });
// Every form that records money spent also asks how it was paid (optional). Forms for money that comes in (`income: true`,
// e.g. an insurance claim or a crop sale) are skipped. With Cash chosen the upload boxes are hidden (see RecordPage).
const withPayMode = (form) =>
  form.income || form.fields.some((f) => f.key === 'mode') || !form.fields.some((f) => f.key === 'amount') ? form : { ...form, fields: [...form.fields, payMode] };
const upgradeForms = (forms = {}) =>
  Object.fromEntries(Object.entries(forms).map(([id, form]) => [id, withPayMode({ ...form, fields: form.fields.map(withTime) })]));

export const MENUS = [home, travel, village, maintenance, medical, insurance, education, vehicle, shopping, wallet].map((def) => ({
  ...META[def.id],
  ...def,
  forms: upgradeForms(def.forms),
}));

export const DEFAULT_MENUS = MENUS.map(({ id, name, icon }) => ({ id, name, icon }));

// Menus you add yourself use this simple item + amount form.
export const NOTE_FORM = {
  titleKeys: ['text'],
  fields: [
    { key: 'text', label: 'Item', type: 'text', capitalize: 'sentences' },
    { key: 'amount', label: 'Amount (₹)', type: 'number' },
  ],
};
