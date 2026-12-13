import { request } from './http.js';

// Every form saves its entries through these calls. `key` identifies the form, e.g. "vehicle:two-wheeler:petrol".
//   GET    /api/records?key=...   -> [{ id, key, data, createdAt }]
//   POST   /api/records           { key, data }  -> { id, key, data, createdAt }
//   PUT    /api/records/{id}      { data }       -> { id, key, data, createdAt }
//   DELETE /api/records/{id}      -> 204
//   DELETE /api/records?key=...   -> 204   (removes every entry of a form; used when a custom menu is deleted)
const toEntry = ({ id, data, createdAt }) => ({ ...data, id, date: createdAt });

export const recordsApi = {
  list: async (key) => (await request(`/api/records?key=${encodeURIComponent(key)}`)).map(toEntry),
  create: async (key, values) => toEntry(await request('/api/records', { method: 'POST', body: { key, data: values } })),
  update: async (id, values) => toEntry(await request(`/api/records/${id}`, { method: 'PUT', body: { data: values } })),
  remove: (id) => request(`/api/records/${id}`, { method: 'DELETE' }),
  removeAll: (key) => request(`/api/records?key=${encodeURIComponent(key)}`, { method: 'DELETE' }),
};
