import { payMode, select } from './shared.js';

// One form for everything bought. "Item Type" (what kind of thing) and "Bought From" (which site, app or shop) are dropdowns.
const SHOPPING_SECTIONS = [{ id: 'orders', name: 'Orders', icon: '🛒' }];

export const SHOP_ITEM_TYPES = [
  'Groceries', 'Food', 'Fashion', 'Electronics', 'Home & Kitchen', 'Medicine', 'Beauty & Personal Care',
  'Books & Stationery', 'Toys & Kids', 'Other',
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
    select('category', 'Item Type', SHOP_ITEM_TYPES),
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
