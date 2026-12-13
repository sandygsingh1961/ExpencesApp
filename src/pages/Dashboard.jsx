import { useState } from 'react';
import { useAuth } from '../auth.jsx';
import EditModal from '../components/EditModal.jsx';
import MenuView from '../components/MenuView.jsx';
import NavBar from '../components/NavBar.jsx';
import CustomMenu from '../components/CustomMenu.jsx';
import { DEFAULT_MENUS, MENUS } from '../data/index.js';
import useUserData from '../hooks/useUserData.js';

function Profile({ user, initials, onLogout }) {
  return (
    <section className="profile">
      <div className="avatar big">{initials}</div>
      <h3>{user.name}</h3>
      <p className="muted">+91 {user.mobile}</p>
      <p className="muted">Member since {new Date(user.joinedAt).toLocaleDateString()}</p>
      <button className="btn danger" onClick={onLogout}>Log out</button>
    </section>
  );
}

export default function Dashboard() {
  const { user, logout } = useAuth();
  const data = useUserData(user.mobile);
  const [active, setActive] = useState('home');
  const [modal, setModal] = useState(null); // { menu? } - no menu means "add a new one"

  const menus = [...DEFAULT_MENUS, ...data.customMenus].map((m) => ({ ...m, ...data.edits[m.id] }));
  const menu = menus.find((m) => m.id === active);
  const def = MENUS.find((d) => d.id === active);
  const initials = user.name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();

  const saveMenu = ({ name, icon }) => {
    if (modal.menu) {
      data.setEdit(modal.menu.id, { name, icon });
    } else {
      const id = `custom-${Date.now()}`;
      data.addMenu({ id, name, icon, custom: true });
      setActive(id);
    }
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
        onAdd={() => setModal({})}
      />

      {modal && (
        <EditModal
          title={modal.menu ? 'Edit menu' : 'Add new menu'}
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
