import { useCallback, useEffect, useState } from 'react';
import { recordsApi } from '../api/records.js';

// The entries of one form, loaded from and saved to the API.
export default function useRecords(key) {
  const [state, setState] = useState({ items: [], loading: true, error: null });

  const load = useCallback(() => {
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: null }));
    recordsApi
      .list(key)
      .then((items) => !cancelled && setState({ items, loading: false, error: null }))
      .catch((error) => !cancelled && setState({ items: [], loading: false, error }));
    return () => { cancelled = true; };
  }, [key]);

  useEffect(load, [load]);
  // After an offline sync the entries have their real ids: read them again.
  useEffect(() => {
    const again = () => { load(); };
    window.addEventListener('offline:synced', again);
    return () => window.removeEventListener('offline:synced', again);
  }, [load]);

  const save = async (id, values) => {
    const saved = id ? await recordsApi.update(id, values) : await recordsApi.create(key, values);
    setState((s) => ({ ...s, items: id ? s.items.map((i) => (i.id === id ? saved : i)) : [saved, ...s.items] }));
    return saved;
  };

  const remove = async (id) => {
    await recordsApi.remove(id);
    setState((s) => ({ ...s, items: s.items.filter((i) => i.id !== id) }));
  };

  return { ...state, reload: load, save, remove };
}
