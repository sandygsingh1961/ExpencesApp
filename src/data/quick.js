// Quick Add: one short form for small daily spending (tea, auto, vegetables ...) - what, which kind, how much.
// Each entry keeps a Category so the Summary screen can still split it. Payment mode, Upload Details and the wallet
// debit come automatically like every spending form.
export const QUICK_CATEGORIES = ['Food & Drinks', 'Groceries', 'Travel', 'Shopping', 'Bills', 'Health', 'Personal', 'Other'];

export default {
  id: 'quick',
  sections: [{ id: 'add', name: 'Quick Add', icon: '⚡' }],
  forms: {
    add: {
      titleKeys: ['provider'],
      submitLabel: 'Add',
      fields: [
        { key: 'provider', label: 'Item', type: 'text', capitalize: 'words' },
        { key: 'category', label: 'Category', type: 'select', options: QUICK_CATEGORIES },
        { key: 'buyDate', label: 'Date', type: 'datetime-local', defaultNow: true },
        { key: 'amount', label: 'Amount (₹)', type: 'number' },
      ],
    },
  },
};
