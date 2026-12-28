import { useState } from 'react';
import { useAuth } from '../auth.jsx';
import EditModal from '../components/EditModal.jsx';
import MenuView from '../components/MenuView.jsx';
import WalletView from '../components/WalletView.jsx';
import CreditCardView from '../components/CreditCardView.jsx';
import SummaryView from '../components/SummaryView.jsx';
import DueReminders from '../components/DueReminders.jsx';
import { LogoMark } from '../components/Logo.jsx';
import InstallApp from '../components/InstallApp.jsx';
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
      <InstallApp />
      <button className="btn danger" onClick={onLogout}>Log out</button>
    </section>
  );
}

const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };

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
        <div className="topbar-id">
          <LogoMark size={44} className="on-bar" />
          <div>
          <small>{greeting()}, {new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })}</small>
          <h2>{user.name}</h2>
          </div>
        </div>
        <button className="avatar" aria-label="Profile" onClick={() => setActive('profile')}>{initials}</button>
      </header>

      <main className="content">
        {active !== 'profile' && <DueReminders />}
        {active === 'profile' && <Profile user={user} initials={initials} onLogout={logout} />}
        {def?.view === 'summary' && (
          <>
            <div className="page-head"><h3>{menu.icon} {menu.name}</h3></div>
            <SummaryView key={def.id} />
          </>
        )}
        {def?.view === 'wallet' && <WalletView key={def.id} menu={menu} />}
        {def?.view === 'creditcard' && (
          <>
            <div className="page-head"><h3>{menu.icon} {menu.name}</h3></div>
            <CreditCardView key={def.id} />
          </>
        )}
        {def && !def.view && <MenuView key={def.id} def={def} menu={menu} user={user} data={data} />}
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
