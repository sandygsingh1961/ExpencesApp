import { useState } from 'react';
import Avatar from './Avatar.jsx';
import Chips from './Chips.jsx';
import Chooser from './Chooser.jsx';
import DetailsCard from './DetailsCard.jsx';
import EditModal from './EditModal.jsx';
import RecordsSection from './RecordsSection.jsx';
import useItems from '../hooks/useItems.js';

// Renders any menu definition from src/data: [chooser] -> [categories] -> section tabs -> form + entries.
export default function MenuView({ def, menu, user, data }) {
  const { chooser, categories, forms } = def;
  const { edits } = data;
  const [itemId, setItemId] = useState(null);
  const [category, setCategory] = useState(categories?.[0].id);
  const [sectionId, setSectionId] = useState(def.sections[0].id);
  const [editing, setEditing] = useState(null); // { kind: 'section' | 'item', target }
  const loaded = useItems(chooser ? def.id : null); // vehicles / flats / family / children, from the API

  const withEdits = (list, prefix = '') => list.map((m) => ({ ...m, ...edits[`${prefix}${m.id}`] }));
  // A section with `only: [itemIds]` (e.g. FASTag, car only) is offered for those items only.
  const sections = withEdits(def.sections, `sec:${def.id}:`).filter((s) => !s.only || s.only.includes(itemId));
  const items = loaded.items;
  const item = items.find((i) => i.id === itemId);
  const section = sections.find((s) => s.id === sectionId);
  const visible = categories ? sections.filter((s) => s.cat === category) : sections;
  const key = [def.id, item?.id, sectionId].filter(Boolean).join(':');

  const pickItem = (id) => {
    setItemId(id);
    setSectionId(def.sections[0].id);
  };

  const pickCategory = (id) => {
    setCategory(id);
    setSectionId(sections.find((s) => s.cat === id).id);
  };

  // Sections are renamed in the browser; items (vehicle, flat, family member, child) are saved on the server.
  // A rejected save throws, and the dialog shows the message.
  const saveEdit = async ({ name, icon, image }) => {
    const { kind, target } = editing;
    if (kind === 'section') data.setEdit(`sec:${def.id}:${target.id}`, { name, icon });
    else await loaded.update(target.id, { name, ...(chooser.withImage && { image: image ?? '' }) });
    setEditing(null);
  };

  const modal = editing && (
    <EditModal
      title={editing.kind === 'section' ? 'Edit section' : chooser.withImage ? 'Edit vehicle' : 'Rename'}
      initial={editing.target}
      existing={editing.kind === 'section' ? sections : items}
      icons={editing.kind === 'section'}
      image={editing.kind === 'item' && Boolean(chooser.withImage)}
      onSave={saveEdit}
      onClose={() => setEditing(null)}
    />
  );

  if (chooser && loaded.loading) return <div className="loading"><i />Loading…</div>;
  if (chooser && loaded.error) {
    return (
      <div className="center">
        <p className="error">{loaded.error.message}</p>
        <button className="btn" onClick={loaded.reload}>Try again</button>
      </div>
    );
  }

  if (chooser && !item) {
    return (
      <>
        <div className="page-head">
          <h3>{menu.icon} {menu.name}{chooser.label && ` · ${chooser.label}`}</h3>
        </div>
        <Chooser items={items} subKey={chooser.subKey} onPick={pickItem} onEdit={(target) => setEditing({ kind: 'item', target })} />
        {modal}
      </>
    );
  }

  return (
    <>
      {chooser ? (
        <>
          <button className="link back" onClick={() => setItemId(null)}>← Back</button>
          <div className={`page-head${chooser.editRight ? ' split' : ''}`}>
            <h3 className="item-title">
              <Avatar item={item} small />
              {item.name}{chooser.subKey && item[chooser.subKey] && ` · ${item[chooser.subKey]}`}
            </h3>
            <button className="link" onClick={() => setEditing({ kind: 'item', target: item })}>✏️ Edit</button>
          </div>
          <DetailsCard
            fields={chooser.fields}
            values={{ ...item, ...(chooser.ownerField && { [chooser.ownerField]: user.name }) }}
          />
        </>
      ) : (
        <div className="page-head"><h3>{menu.icon} {menu.name}</h3></div>
      )}

      {categories && <Chips className="cats" items={categories} value={category} onChange={pickCategory} />}
      {/* A menu with a single form needs no section tabs */}
      {sections.length > 1 && (
        <Chips items={visible} value={sectionId} onChange={setSectionId} onEdit={(target) => setEditing({ kind: 'section', target })} />
      )}

      <RecordsSection
        key={key}
        recordKey={key}
        source={[menu.name, item?.name, section.name].filter(Boolean).join(' › ')}
        title={`${section.icon} ${section.name}`}
        icon={section.icon}
        config={forms[sectionId]}
      />
      {modal}
    </>
  );
}
