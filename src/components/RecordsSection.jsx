import RecordPage from './RecordPage.jsx';
import useRecords from '../hooks/useRecords.js';

// A form plus its saved entries, loaded from the API. Give it a `key` per form.
export default function RecordsSection({ recordKey, ...page }) {
  const { items, loading, error, reload, save, remove } = useRecords(recordKey);

  if (loading) return <p className="muted empty">Loading…</p>;
  if (error) {
    return (
      <div className="center">
        <p className="error">{error.message}</p>
        <button className="btn" onClick={reload}>Try again</button>
      </div>
    );
  }
  return <RecordPage {...page} items={items} onSave={save} onRemove={remove} />;
}
