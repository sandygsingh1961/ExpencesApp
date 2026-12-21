import { useState } from 'react';
import { useAuth } from '../auth.jsx';
import EditModal from '../components/EditModal.jsx';
import MenuView from '../components/MenuView.jsx';
import NavBar from '../components/NavBar.jsx';
import CustomMenu from '../components/CustomMenu.jsx';
import { DEFAULT_MENUS, MENUS } from '../data/index.js';
import useUserData from '../hooks/useUserData.js';
import { AUTO, THEMES, getChoice, setChoice, themeForDate } from '../theme.js';

// Theme picker: "Automatic" follows the day of the week, or the user pins one theme.
function ThemePicker() {
  const [choice, setLocal] = useState(getChoice);
  const pick = (value) => { setChoice(value); setLocal(value); };
  return (
    <div className="theme-picker">
      <h4>Theme</h4>
      <div className="theme-options">
        <button type="button" className={choice === AUTO ? 'active' : ''} onClick={() => pick(AUTO)}>
          <span className="swatch auto" style={{ background: `linear-gradient(135deg, ${themeForDate().primary}, ${themeForDate().accent})` }} />
          Automatic
          <small>Changes every day</small>
        </button>
        {THEMES.map((t) => {
          const id = t.name.toLowerCase();
          return (
            <button type="button" key={id} className={choice === id ? 'active' : ''} onClick={() => pick(id)}>
              <span className="swatch" style={{ background: `linear-gradient(135deg, ${t.primary}, ${t.accent})` }} />
              {t.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Profile({ user, initials, onLogout }) {
  return (
    <section className="profile">
      <div className="avatar big">{initials}</div>
      <h3>{user.name}</h3>
      <p className="muted">+91 {user.mobile}</p>
      <p className="muted">Member since {new Date(user.joinedAt).toLocaleDateString()}</p>
      <ThemePicker />
      <button className="btn danger" onClick={onLogout}>Log out</button>
    </section>
  );
}

export default function Dashboard() {
  const { user, logout } = useAuth();
  const data = useUserData(user.mobile);
  const [active, setActive] = useState('home');
  const [modal, setModal] = useState(null); // { menu } - the menu being renamed

  const menus = [...DEFAULT_MENUS, ...data.customMenus].map((m) => ({ ...m, ...data.edits[m.id] }));
  const menu = menus.find((m) => m.id === active);
  const def = MENUS.find((d) => d.id === active);
  const initials = user.name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();

  const saveMenu = ({ name, icon }) => {
    data.setEdit(modal.menu.id, { name, icon });
    setModal(null);
  };

  const deleteMenu = () => {
    if (!window.confirm('Delete this menu and its entries?')) return;
    data.deleteMenu(menu.id);
    setActive('home');
  };

  return (
    <div className="dash">
      <header className="topbar">
        <div>
          <small>Hello,</small>
          <h2>{user.name}</h2>
        </div>
        <button className="avatar" aria-label="Profile" onClick={() => setActive('profile')}>{initials}</button>
      </header>

      <main className="content">
        {active === 'profile' && <Profile user={user} initials={initials} onLogout={logout} />}
        {def && <MenuView key={def.id} def={def} menu={menu} user={user} data={data} />}
        {menu?.custom && <CustomMenu menu={menu} onDelete={deleteMenu} />}
      </main>

      <NavBar
        menus={menus}
        active={active}
        onSelect={setActive}
        onEdit={(m) => setModal({ menu: m })}
      />

      {modal && (
        <EditModal
          title="Edit menu"
          initial={modal.menu}
          existing={menus}
          icons
          onSave={saveMenu}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  );
}
