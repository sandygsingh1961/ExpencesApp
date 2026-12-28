// Food & Entertainment: eating out, food delivery, tea and snacks, movies and outings.
// Every form is spending, so it gets the payment mode, "Upload Details" and the wallet debit automatically (data/index.js).
const SECTIONS = [
  { id: 'restaurant', name: 'Restaurant & Dining', icon: '🍽️' },
  { id: 'delivery', name: 'Food Delivery', icon: '🛵' },
  { id: 'snacks', name: 'Tea & Snacks', icon: '☕' },
  { id: 'movies', name: 'Movies', icon: '🎬' },
  { id: 'outings', name: 'Outings & Fun', icon: '🎡' },
];

const FOR_WHOM = { key: 'forWhom', label: 'For', type: 'select', options: ['Self', 'Spouse', 'Son', 'Daughter', 'Father', 'Mother', 'Family', 'Friends', 'Other'], optional: true };

const spend = (itemLabel, placeLabel, extra = []) => ({
  fields: [
    { key: 'provider', label: itemLabel, type: 'text', capitalize: 'words' },
    { key: 'number', label: placeLabel, type: 'text', capitalize: 'words', optional: true },
    FOR_WHOM,
    ...extra,
    { key: 'buyDate', label: 'Date', type: 'datetime-local', defaultNow: true },
    { key: 'amount', label: 'Amount (₹)', type: 'number' },
  ],
});

const FORMS = {
  restaurant: spend('Item', 'Shop / Restaurant'),
  delivery: spend('Item', 'Shop / App', [
    { key: 'app', label: 'Ordered Through', type: 'select', options: ['Swiggy', 'Zomato', 'Zepto Cafe', 'Restaurant App', 'Phone Call', 'Other'], optional: true },
  ]),
  snacks: spend('Item', 'Shop / Stall'),
  movies: spend('Item / Show', 'Shop / Theatre', [
    { key: 'tickets', label: 'Tickets', type: 'number', plain: true, optional: true },
  ]),
  outings: spend('Item / Place', 'Shop / Venue'),
};

export default { id: 'food', sections: SECTIONS, forms: FORMS };
