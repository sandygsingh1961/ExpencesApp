import { payMode, select } from './shared.js';

// One section per place the user shops online; they all share the same order form.
const SHOPPING_SECTIONS = [
  { id: 'amazon', name: 'Amazon', icon: '📦' },
  { id: 'flipkart', name: 'Flipkart', icon: '🛍️' },
  { id: 'meesho', name: 'Meesho', icon: '👗' },
  { id: 'myntra', name: 'Myntra', icon: '👟' },
  { id: 'quick', name: 'Quick Delivery', icon: '⚡' }, // Blinkit, Zepto, Instamart, BigBasket
  { id: 'food', name: 'Food Orders', icon: '🍔' }, // Swiggy, Zomato
  { id: 'othershop', name: 'Other Sites', icon: '🌐' },
];

// What was bought, the order id, when, the cost and where the order stands. The return date is optional and, when
// given, shows whether the return window is still open.
const ORDER_FORM = {
  expiryLabel: 'Return window till',
  docLabel: 'Upload Invoice / Screenshot',
  fields: [
    { key: 'provider', label: 'Item', type: 'text', capitalize: 'words' },
    { key: 'number', label: 'Order ID', type: 'text' },
    { key: 'buyDate', label: 'Order Date', type: 'datetime-local', defaultNow: true },
    { key: 'amount', label: 'Amount (₹)', type: 'number' },
    select('status', 'Order Status', ['Ordered', 'Shipped', 'Delivered', 'Returned', 'Cancelled']),
    { key: 'expiry', label: 'Return Window Till', type: 'date', optional: true },
    payMode,
  ],
};

export default {
  id: 'shopping',
  sections: SHOPPING_SECTIONS,
  forms: Object.fromEntries(SHOPPING_SECTIONS.map((s) => [s.id, ORDER_FORM])),
};
