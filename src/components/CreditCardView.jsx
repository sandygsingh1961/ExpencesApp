import { useCallback, useEffect, useMemo, useState } from 'react';
import { recordsApi } from '../api/records.js';
import { MENUS } from '../data/index.js';
import useGrid from '../hooks/useGrid.js';
import ExcelTools from './ExcelTools.jsx';
import { GridSearch, Pager, SortTh } from './GridTools.jsx';

const MODE = 'Credit Card';
const money = (n) => `₹${Math.abs(n).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

// "home:vegetable" -> { where: "Home › Vegetable", config }. Keys are menu[:item]:section; your own menus use one simple form.
function describe(key) {
  const [menuId, ...rest] = String(key).split(':');
  const menu = MENUS.find((m) => m.id === menuId);
  if (!menu) return { where: 'My menu', config: null };
  const section = menu.sections?.find((s) => s.id === rest[rest.length - 1]);
  const config = menu.forms?.[section?.id] || null;
  return { where: [menu.name, section?.name].filter(Boolean).join(' › '), config };
}

// What was bought: the form's first title box (Item, Doctor, Hotel ...).
const whatOf = (e, config) => {
  const k = (config?.titleKeys || ['provider'])[0];
  return e[k] || e.provider || e.text || e.title || '—';
};
// The date on the entry itself (purchase / billing / due date), else when it was saved.
const dateOf = (e, config) => {
  const f = config?.fields.find((x) => x.type === 'datetime-local' && e[x.key]) || config?.fields.find((x) => x.type === 'date' && e[x.key]);
  const v = f ? e[f.key] : e.date;
  const d = new Date(String(v).length === 10 ? `${v}T00:00` : v);
  return Number.isNaN(d.getTime()) ? new Date(e.date) : d;
};

// Everything that was paid with a credit card, from every menu, read from the database.
export default function CreditCardView() {
  const [state, setState] = useState({ items: [], loading: true, error: null });
  const load = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: null }));
    recordsApi.byMode(MODE).then((items) => setState({ items, loading: false, error: null })).catch((error) => setState({ items: [], loading: false, error }));
  }, []);
  useEffect(() => {
    load();
    window.addEventListener('offline:synced', load);
    return () => window.removeEventListener('offline:synced', load);
  }, [load]);

  const rows = useMemo(() => state.items.map((e) => {
    const { where, config } = describe(e.key);
    return { id: e.id, where, what: whatOf(e, config), when: dateOf(e, config), amount: Number(e.amount) || 0, status: e.payment || 'Paid' };
  }), [state.items]);

  const columns = useMemo(() => [
    { key: 'when', label: 'Date', value: (r) => r.when.getTime(), text: (r) => r.when.toLocaleDateString(undefined, { dateStyle: 'medium' }) },
    { key: 'what', label: 'Item', value: (r) => r.what, text: (r) => String(r.what) },
    { key: 'where', label: 'Menu', value: (r) => r.where, text: (r) => r.where },
    { key: 'status', label: 'Status', value: (r) => r.status, text: (r) => r.status },
    { key: 'amount', label: 'Amount', value: (r) => r.amount, text: (r) => money(r.amount) },
  ], []);
  const grid = useGrid(rows, columns);

  const total = rows.reduce((t, r) => t + r.amount, 0);
  const pending = rows.filter((r) => r.status === 'Pending').reduce((t, r) => t + r.amount, 0);

  if (state.loading) return <div className="loading"><i />Loading…</div>;
  if (state.error) {
    return (
      <div className="center">
        <p className="error">{state.error.message}</p>
        <button className="btn" onClick={load}>Try again</button>
      </div>
    );
  }

  return (
    <>
      <div className="balances">
        <div className="balance-card">
          <small>💳 Spent on credit card</small>
          <b>{money(total)}</b>
          <small className="cd">{rows.length} transaction{rows.length === 1 ? '' : 's'}</small>
        </div>
        <div className={`balance-card${pending > 0 ? ' neg' : ''}`}>
          <small>⏳ Still to pay</small>
          <b>{money(pending)}</b>
          <small className="cd">Entries marked Pending</small>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="muted empty">No credit card transactions yet. Choose “Credit Card” as the payment mode in any form and it shows up here.</p>
      ) : (
        <>
          <GridSearch grid={grid} />
          <ExcelTools title="Credit Card" rows={[['Date', 'Item', 'Menu', 'Status', 'Amount'], ...grid.all.map((r) => [r.when.toLocaleDateString(), String(r.what), r.where, r.status, r.amount])]} />
          <div className="ledger-wrap">
            <table className="ledger">
              <thead><tr>{columns.map((c) => <SortTh key={c.key} grid={grid} col={c} className={c.key === 'amount' ? 'num' : undefined} />)}</tr></thead>
              <tbody>
                {grid.rows.map((r) => (
                  <tr key={r.id}>
                    <td>{columns[0].text(r)}</td>
                    <td><b>{r.what}</b></td>
                    <td>{r.where}</td>
                    <td className={r.status === 'Pending' ? 'out' : undefined}>{r.status}</td>
                    <td className="num"><b>{money(r.amount)}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager grid={grid} />
        </>
      )}
    </>
  );
}
