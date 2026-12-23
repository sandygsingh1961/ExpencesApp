import RecordPage from './RecordPage.jsx';
import useRecords from '../hooks/useRecords.js';
import { removeExpense, syncExpense, tracksWallet } from '../api/wallet.js';

// A form plus its saved entries, loaded from the API. Give it a `key` per form. `source` says where an expense came
// from ("Home › Vegetable"); a form with a payment mode and an amount takes its money out of the Wallet.
export default function RecordsSection({ recordKey, source, ...page }) {
  const { items, loading, error, reload, save, remove } = useRecords(recordKey);
  const wallet = Boolean(source) && tracksWallet(page.config);

  const walletFailed = () => window.alert('Saved, but the Wallet balance could not be updated. Open Wallet and check, or edit this entry and save again.');

  const saveEntry = async (id, values) => {
    const saved = await save(id, values);
    if (!wallet) return;
    const keys = page.config.titleKeys || ['provider', 'number'];
    const note = keys.map((k) => values[k]).filter(Boolean).join(' · ');
    await syncExpense({ refId: saved.id, values, source, note }).catch(walletFailed);
  };

  const removeEntry = async (id) => {
    await remove(id);
    if (wallet) await removeExpense(id).catch(walletFailed);
  };

  if (loading) return <div className="loading"><i />Loading…</div>;
  if (error) {
    return (
      <div className="center">
        <p className="error">{error.message}</p>
        <button className="btn" onClick={reload}>Try again</button>
      </div>
    );
  }
  return <RecordPage {...page} items={items} onSave={saveEntry} onRemove={removeEntry} />;
}
