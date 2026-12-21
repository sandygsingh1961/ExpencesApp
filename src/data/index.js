import home from './home.js';
import travel from './travel.js';
import village from './village.js';
import maintenance from './maintenance.js';
import medical from './medical.js';
import insurance from './insurance.js';
import education from './education.js';
import vehicle from './vehicle.js';
import shopping from './shopping.js';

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
};

export const MENUS = [home, travel, village, maintenance, medical, insurance, education, vehicle, shopping].map((def) => ({
  ...META[def.id],
  ...def,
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
