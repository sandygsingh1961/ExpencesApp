// Useful: things worth keeping at hand that are not purchases - important phone numbers, reminders, a shopping list,
// quick notes and document details. None of them records money, so there is no payment mode.
const SECTIONS = [
  { id: 'contacts', name: 'Important Contacts', icon: '📞' },
  { id: 'reminders', name: 'Reminders', icon: '⏰' },
  { id: 'shopping-list', name: 'Shopping List', icon: '📝' },
  { id: 'notes', name: 'Quick Notes', icon: '🗒️' },
  { id: 'documents', name: 'Documents', icon: '🪪' },
];

const FORMS = {
  contacts: {
    fields: [
      { key: 'provider', label: 'Name', type: 'text', capitalize: 'words' },
      { key: 'number', label: 'Contact No', type: 'text', digits: 10, placeholder: '10 digit number' },
      { key: 'category', label: 'Category', type: 'select', options: ['Family', 'Friend', 'Doctor', 'Plumber', 'Electrician', 'Driver', 'Other'], optional: true },
      { key: 'note', label: 'Note', type: 'text', maxLength: 60, capitalize: 'words', optional: true },
    ],
  },
  reminders: {
    titleKeys: ['provider'],
    fields: [
      { key: 'provider', label: 'Reminder', type: 'text', capitalize: 'words', maxLength: 60 },
      { key: 'due', label: 'Remind On', type: 'date' },
      { key: 'status', label: 'Status', type: 'select', options: ['Pending', 'Done'] },
      { key: 'note', label: 'Note', type: 'text', maxLength: 100, capitalize: 'words', optional: true },
    ],
  },
  'shopping-list': {
    titleKeys: ['provider'],
    fields: [
      { key: 'provider', label: 'Item', type: 'text', capitalize: 'words' },
      { key: 'quantity', label: 'Quantity', type: 'number', plain: true, optional: true },
      { key: 'unit', label: 'Unit', type: 'select', options: ['kg', 'g', 'litre', 'piece', 'packet', 'dozen'], optional: true },
      { key: 'status', label: 'Status', type: 'select', options: ['To buy', 'Bought'] },
    ],
  },
  notes: {
    titleKeys: ['provider'],
    submitLabel: 'Save Note',
    fields: [
      { key: 'provider', label: 'Title', type: 'text', capitalize: 'words', maxLength: 40 },
      { key: 'note', label: 'Note', type: 'text', maxLength: 200, capitalize: 'words' },
    ],
  },
  documents: {
    docLabel: 'Upload Document',
    fields: [
      { key: 'provider', label: 'Document Name', type: 'text', capitalize: 'words' },
      { key: 'number', label: 'Document No', type: 'text' },
      { key: 'expiry', label: 'Valid Till', type: 'date', optional: true },
    ],
  },
};

export default { id: 'useful', sections: SECTIONS, forms: FORMS };
