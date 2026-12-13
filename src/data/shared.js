// Field options and form builders reused by several menus.

export const PAY_MODES = ['Cash', 'UPI', 'Credit Card', 'NetBanking', 'Cheque'];

export const select = (key, label, options, optional = false) => ({ key, label, type: 'select', options, optional });

// How it was paid; optional so a pending bill can leave it empty.
export const payMode = select('mode', 'Payment Mode', PAY_MODES, true);

// Paid / Pending plus the mode (a `payment` field switches the list to bill-style status lines).
export const paymentFields = [select('payment', 'Payment Status', ['Paid', 'Pending']), payMode];

// Utility bills share one shape: who bills, account no, month, amount, due date, paid or pending.
export const billForm = (providerLabel, numberLabel, extra = []) => ({
  docLabel: 'Upload Bill',
  fields: [
    { key: 'provider', label: providerLabel, type: 'text', capitalize: 'words' },
    { key: 'number', label: numberLabel, type: 'text' },
    { key: 'period', label: 'Billing Month', type: 'month' },
    ...extra,
    { key: 'amount', label: 'Bill Amount (₹)', type: 'number' },
    { key: 'expiry', label: 'Due Date', type: 'date' },
    ...paymentFields,
  ],
});

// Builds `{ [sectionId]: form }` for menus whose sections name the form they use.
export const formsBySection = (sections, forms) => Object.fromEntries(sections.map((s) => [s.id, forms[s.form]]));

export const ICONS = ['📁', '🚗', '🎓', '💼', '🛒', '🍽️', '⚡', '💧', '📞', '🎉', '🐄', '💰'];
