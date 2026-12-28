// Useful: things worth keeping at hand that are not purchases - reminders and document details.
// Neither records money, so there is no payment mode.
const SECTIONS = [
  { id: 'reminders', name: 'Reminders', icon: '⏰' },
  { id: 'documents', name: 'Documents', icon: '🪪' },
];

const FORMS = {
  reminders: {
    titleKeys: ['provider'],
    fields: [
      { key: 'provider', label: 'Reminder', type: 'text', capitalize: 'words', maxLength: 60 },
      { key: 'due', label: 'Remind On', type: 'date' },
      { key: 'status', label: 'Status', type: 'select', options: ['Pending', 'Done'] },
      { key: 'note', label: 'Note', type: 'text', maxLength: 100, capitalize: 'words', optional: true },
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
