import { billForm, paymentFields } from './shared.js';
import { FLAT_FIELDS } from './people.js';

const MAINT_SECTIONS = [
  { id: 'electric', name: 'Electric Bill', icon: '⚡' },
  { id: 'gas', name: 'Gas', icon: '🔥' },
  { id: 'water', name: 'Water Bill', icon: '💧' },
  { id: 'society', name: 'Maintenance Bill', icon: '🏢' },
  { id: 'paint', name: 'Paint', icon: '🎨' },
  { id: 'repairs', name: 'Repairs', icon: '🛠️' },
];

const MAINT_FORMS = {
  electric: billForm('Electricity Board', 'Consumer No', [
    { key: 'units', label: 'Units Consumed', type: 'number', plain: true, optional: true },
  ]),
  gas: {
    docLabel: 'Upload Bill',
    fields: [
      { key: 'provider', label: 'Gas Agency', type: 'text', capitalize: 'words' },
      { key: 'number', label: 'Consumer / Booking No', type: 'text' },
      { key: 'booked', label: 'Refill Date', type: 'date' },
      { key: 'amount', label: 'Amount (₹)', type: 'number' },
      ...paymentFields,
    ],
  },
  water: billForm('Water Board', 'Connection No'),
  society: billForm('Society / Association', 'Receipt No'),
  paint: {
    docLabel: 'Upload Bill / Work Photo',
    fields: [
      { key: 'provider', label: 'Painter / Contractor', type: 'text', capitalize: 'words' },
      { key: 'number', label: 'Contact No', type: 'tel' },
      { key: 'area', label: 'Area / Rooms Painted', type: 'text', capitalize: 'sentences' },
      { key: 'workDate', label: 'Work Date', type: 'date' },
      { key: 'amount', label: 'Cost (₹)', type: 'number' },
      ...paymentFields,
    ],
  },
  repairs: {
    docLabel: 'Upload Bill / Work Photo',
    fields: [
      { key: 'provider', label: 'Technician / Vendor', type: 'text', capitalize: 'words' },
      { key: 'number', label: 'Contact No', type: 'tel' },
      { key: 'work', label: 'Work Done', type: 'text', capitalize: 'sentences' },
      { key: 'workDate', label: 'Work Date', type: 'date' },
      { key: 'amount', label: 'Cost (₹)', type: 'number' },
      ...paymentFields,
    ],
  },
};

export default {
  id: 'maintenance',
  chooser: { label: 'Flats', subKey: 'relation', fields: FLAT_FIELDS },
  sections: MAINT_SECTIONS,
  forms: MAINT_FORMS,
};
