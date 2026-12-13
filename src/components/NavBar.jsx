// Bottom menu bar: one tab per menu (the active one gets a ✏️ to rename it) plus "Add menu".
export default function NavBar({ menus, active, onSelect, onEdit, onAdd }) {
  return (
    <nav className="tabbar">
      {menus.map((m) => (
        <div className="navitem" key={m.id}>
          <button className={active === m.id ? 'active' : ''} onClick={() => onSelect(m.id)}>
            <span>{m.icon}</span>{m.name}
          </button>
          {active === m.id && (
            <button className="navedit" aria-label={`Edit ${m.name} menu`} onClick={() => onEdit(m)}>✏️</button>
          )}
        </div>
      ))}
      <button className="add" onClick={onAdd}>
        <span>➕</span>Add menu
      </button>
    </nav>
  );
}
