// Horizontal pill tabs. With `onEdit`, the active tab shows a ✏️ so it can be renamed.
export default function Chips({ items, value, onChange, onEdit, className = '' }) {
  return (
    <div className={`chips ${className}`}>
      {items.map((m) => (
        <span className="chipwrap" key={m.id}>
          <button className={value === m.id ? 'active' : ''} onClick={() => onChange(m.id)}>
            {m.icon} {m.name}
          </button>
          {onEdit && value === m.id && (
            <button className="chip-edit" aria-label={`Edit ${m.name}`} onClick={() => onEdit(m)}>✏️</button>
          )}
        </span>
      ))}
    </div>
  );
}
