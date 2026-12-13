import Avatar from './Avatar.jsx';

// Cards for picking who/what a menu is about (vehicle, child, family member, flat).
export default function Chooser({ items, subKey, onPick, onEdit }) {
  return (
    <div className="choices">
      {items.map((it) => (
        <div className="member" key={it.id}>
          <button onClick={() => onPick(it.id)}>
            <Avatar item={it} />
            {it.name}
            {subKey && it[subKey] && <small>{it[subKey]}</small>}
          </button>
          <button className="rename" aria-label={`Edit ${it.name}`} onClick={() => onEdit(it)}>✏️ Edit</button>
        </div>
      ))}
    </div>
  );
}
