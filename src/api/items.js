import { request } from './http.js';

// The vehicles, flats, family members and children of a menu.
//   GET /api/items?menu=vehicle              -> [{ id, menu, name, icon, image, details: {...} }]
//   PUT /api/items/{id}?menu=vehicle         { name?, image? }  (image '' removes the picture) -> the updated item
// The details (registration no, blood group, floor ...) are spread onto the item so the screens read item.registration etc.
const toItem = ({ id, name, icon, image, details }) => ({ ...details, id, name, icon, image });

export const itemsApi = {
  list: async (menu) => (await request(`/api/items?menu=${encodeURIComponent(menu)}`)).map(toItem),
  update: async (menu, id, patch) =>
    toItem(await request(`/api/items/${encodeURIComponent(id)}?menu=${encodeURIComponent(menu)}`, { method: 'PUT', body: patch })),
};
