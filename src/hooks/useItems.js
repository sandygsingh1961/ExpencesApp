import { useCallback, useEffect, useState } from 'react';
import { itemsApi } from '../api/items.js';

// The items of a menu from the API. Pass null for menus that have none (nothing is requested).
export default function useItems(menu) {
  const [state, setState] = useState({ items: [], loading: Boolean(menu), error: null });

  const load = useCallback(() => {
    if (!menu) return () => {};
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: null }));
    itemsApi
      .list(menu)
      .then((items) => !cancelled && setState({ items, loading: false, error: null }))
      .catch((error) => !cancelled && setState({ items: [], loading: false, error }));
    return () => { cancelled = true; };
  }, [menu]);

  useEffect(load, [load]);

  const update = async (id, patch) => {
    const saved = await itemsApi.update(menu, id, patch);
    setState((s) => ({ ...s, items: s.items.map((i) => (i.id === id ? saved : i)) }));
  };

  return { ...state, reload: load, update };
}
