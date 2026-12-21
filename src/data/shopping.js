import { payMode, select } from './shared.js';

// Sections say WHAT was bought; the "Bought From" dropdown in the form says WHERE (online site, app or a shop).
const SHOPPING_SECTIONS = [
  { id: 'groceries', name: 'Groceries', icon: '🥬' },
  { id: 'food', name: 'Food Orders', icon: '🍔' },
  { id: 'fashion', name: 'Fashion', icon: '👗' },
  { id: 'electronics', name: 'Electronics', icon: '📱' },
  { id: 'homekitchen', name: 'Home & Kitchen', icon: '🏠' },
  { id: 'medicine', name: 'Medicine', icon: '💊' },
  { id: 'othershop', name: 'Other', icon: '🛍️' },
];

export const SHOP_SOURCES = [
  'Amazon', 'Flipkart', 'Meesho', 'Myntra', 'Ajio', 'Nykaa',
  'Swiggy', 'Zomato', 'Swiggy Instamart', 'Blinkit', 'Zepto', 'BigBasket', 'JioMart', 'DMart',
  'Offline Store', 'Local Market', 'Other',
];

// What was bought, where from, the order id, when, the cost and where the order stands. The return date is
// optional and, when given, shows whether the return window is still open.
const ORDER_FORM = {
  titleKeys: ['provider', 'source'],
  expiryLabel: 'Return window till',
  docLabel: 'Upload Invoice / Screenshot',
  fields: [
    { key: 'provider', label: 'Item', type: 'text', capitalize: 'words' },
    select('source', 'Bought From', SHOP_SOURCES),
    { key: 'number', label: 'Order ID / Bill No', type: 'text', optional: true },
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
