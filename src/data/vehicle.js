const VEHICLE_FIELDS = [
  { key: 'owner', label: 'Owner Name' },
  { key: 'registration', label: 'Registration No' },
  { key: 'chassis', label: 'Chassis No' },
  { key: 'engine', label: 'Engine No' },
];

const VEHICLE_SECTIONS = [
  { id: 'petrol', name: 'Petrol', icon: '⛽' },
  { id: 'maintenance', name: 'Maintenance', icon: '🔧' },
  { id: 'damage', name: 'Accidental Damage', icon: '💥' },
  { id: 'insurance', name: 'Insurance', icon: '🛡️' },
  { id: 'puc', name: 'PUC', icon: '🌿' },
  { id: 'fastag', name: 'FASTag', icon: '🛣️', only: ['four-wheeler'] }, // `only`: shown for these vehicles
];

const VEHICLE_FORMS = {
  // Car only: FASTag recharges and the tolls paid. The payment mode is added to every form with an amount.
  fastag: {
    columns: ['entry', 'provider', 'tollDate', 'mode', 'amount'],
    fields: [
      { key: 'entry', label: 'Entry Type', type: 'select', options: ['Recharge', 'Toll Paid'] },
      { key: 'provider', label: 'Toll Plaza / Bank', type: 'text', capitalize: 'words' },
      { key: 'number', label: 'FASTag No', type: 'text' },
      { key: 'tollDate', label: 'Date', type: 'date' },
      { key: 'amount', label: 'Amount (₹)', type: 'number' },
      { key: 'balance', label: 'Balance After (₹)', type: 'number', optional: true },
    ],
  },
  petrol: {
    titleKeys: ['km'],
    columns: ['_saved', 'km', 'liters', 'amount'],
    sums: ['amount', 'liters'],
    docLabel: 'Upload Bill',
    fields: [
      { key: 'km', label: 'Current Kilometers', type: 'number', plain: true, suffix: ' km' },
      { key: 'amount', label: 'Petrol Amount (₹)', type: 'number' },
      { key: 'liters', label: 'Petrol Liters (L)', type: 'number', plain: true },
    ],
  },
  maintenance: {
    titleKeys: ['amount'],
    columns: ['_saved', 'remark', 'amount'],
    submitLabel: 'Save',
    uploads: [
      { key: 'document', label: 'Upload Maintenance Bill' },
      { key: 'damagePhotos', label: 'Damage Photos', multiple: true },
    ],
    fields: [
      { key: 'amount', label: 'Maintenance Expenses (₹)', type: 'number' },
      { key: 'remark', label: 'Remark', type: 'text', capitalize: 'sentences', maxLength: 120, placeholder: 'e.g. Chain set, oil change', optional: true },
    ],
  },
  damage: {
    titleKeys: ['amount'],
    columns: ['_saved', 'amount', 'claim'],
    sums: ['amount', 'claim'],
    uploads: [{ key: 'images', label: 'Damage Images', multiple: true }],
    validate: (v) => (v.claim > v.amount ? 'Insurance claim cannot be more than the damage amount' : ''),
    fields: [
      { key: 'amount', label: 'Damage Amount (₹)', type: 'number' },
      { key: 'claim', label: 'Insurance Claim Amount (₹)', type: 'number', optional: true },
    ],
  },
  insurance: {
    columns: ['provider', 'number', 'amount', 'expiry'],
    docLabel: 'Upload Insurance Policy',
    fields: [
      { key: 'provider', label: 'Insurance Company', type: 'text' },
      { key: 'number', label: 'Policy No', type: 'text' },
      { key: 'amount', label: 'Premium Amount (₹)', type: 'number' },
      { key: 'expiry', label: 'Valid Till', type: 'date' },
    ],
  },
  puc: {
    columns: ['number', 'amount', 'expiry'],
    docLabel: 'Upload PUC Certificate',
    fields: [
      { key: 'number', label: 'Certificate No', type: 'text' },
      { key: 'amount', label: 'PUC Amount (₹)', type: 'number' },
      { key: 'expiry', label: 'Valid Till', type: 'date' },
    ],
  },
};

export default {
  id: 'vehicle',
  chooser: { fields: VEHICLE_FIELDS, ownerField: 'owner', editRight: true, withImage: true },
  sections: VEHICLE_SECTIONS,
  forms: VEHICLE_FORMS,
};
