import { recordsApi } from '../api/records.js';
import useStored from './useStored.js';

// What the dashboard keeps in the browser per user: renames of menus/sections and the menus the user added.
// (Form entries and the vehicles / flats / family / children come from the API.)
export default function useUserData(mobile) {
  const [edits, setEdits] = useStored(`menuedits_${mobile}`, {});
  const [customMenus, setCustomMenus] = useStored(`menus_${mobile}`, []);

  const setEdit = (id, patch) => setEdits((all) => ({ ...all, [id]: { ...all[id], ...patch } }));

  const addMenu = (menu) => setCustomMenus((all) => [...all, menu]);

  const deleteMenu = (id) => {
    recordsApi.removeAll(id).catch(() => {}); // best effort; the menu itself is local
    setCustomMenus((all) => all.filter((m) => m.id !== id));
  };

  return { edits, customMenus, setEdit, addMenu, deleteMenu };
}
