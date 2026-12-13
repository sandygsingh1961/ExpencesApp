import { NOTE_FORM } from '../data/index.js';
import RecordsSection from './RecordsSection.jsx';

// A menu the user added: one simple item + amount form, and a way to delete the menu.
export default function CustomMenu({ menu, onDelete }) {
  return (
    <>
      <RecordsSection
        key={menu.id}
        recordKey={menu.id}
        title={`${menu.icon} ${menu.name}`}
        icon={menu.icon}
        config={NOTE_FORM}
      />
      <button className="link del-menu" onClick={onDelete}>Delete this menu</button>
    </>
  );
}
