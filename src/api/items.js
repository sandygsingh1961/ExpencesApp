import { request } from './http.js';
import { store } from '../offline/store.js';

// The vehicles, flats, family members and children of a menu.
//   GET /api/items?menu=vehicle              -> [{ id, menu, name, icon, image, details: {...} }]
//   PUT /api/items/{id}?menu=vehicle         { name?, image? }  (image '' removes the picture) -> the updated item
// The details (registration no, blood group, floor ...) are spread onto the item so the screens read item.registration etc.
const toItem = ({ id, name, icon, image, details }) => ({ ...details, id, name, icon, image });

export const itemsApi = {
  // Read from the API and keep a copy on the device, so vehicles, flats, family and children also show offline.
  list: async (menu) => {
    try {
      const items = (await request(`/api/items?menu=${encodeURIComponent(menu)}`)).map(toItem);
      await store.set(`items:${menu}`, items);
      return items;
    } catch (err) {
      const copy = await store.get(`items:${menu}`);
      if (copy && (err?.offline || !navigator.onLine)) return copy;
      throw err;
    }
  },
  update: async (menu, id, patch) =>
    toItem(await request(`/api/items/${encodeURIComponent(id)}?menu=${encodeURIComponent(menu)}`, { method: 'PUT', body: patch })),
};
