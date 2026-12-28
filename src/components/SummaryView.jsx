import { useCallback, useEffect, useMemo, useState } from 'react';
import { recordsApi } from '../api/records.js';
import { numberProblem } from '../utils/validate.js';
import { BUDGET_KEY, budgetState, monthsOf, summarize } from '../utils/summary.js';
import { monthOf } from '../utils/entry.js';

const money = (n) => `₹${Math.abs(n).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
const monthName = (m) => new Date(`${m}-01T00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

// One month of spending across every menu: totals, where it went, how it was paid, and the monthly budget.
export default function SummaryView() {
  const [state, setState] = useState({ items: [], budget: null, loading: true, error: null });
  const [month, setMonth] = useState(monthOf(new Date()));
  const [text, setText] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: null }));
    Promise.all([recordsApi.all(), recordsApi.list(BUDGET_KEY)])
      .then(([items, budgets]) => setState({ items, budget: budgets[0] || null, loading: false, error: null }))
      .catch((error) => setState({ items: [], budget: null, loading: false, error }));
  }, []);
  useEffect(() => {
    load();
    window.addEventListener('offline:synced', load);
    return () => window.removeEventListener('offline:synced', load);
  }, [load]);

  const months = useMemo(() => monthsOf(state.items), [state.items]);
  const sum = useMemo(() => summarize(state.items, month), [state.items, month]);
  const limit = Number(state.budget?.amount) || 0;
  const used = budgetState(sum.spent, limit);

  const saveBudget = async (e) => {
    e.preventDefault();
    const problem = numberProblem({ label: 'Budget' }, text);
    if (problem) return setMessage(problem);
    setBusy(true);
    try {
      const data = { amount: Number(text) };
      const saved = state.budget ? await recordsApi.update(state.budget.id, data) : await recordsApi.create(BUDGET_KEY, data);
      setState((s) => ({ ...s, budget: saved }));
      setText(''); setMessage('');
    } catch (err) {
      setMessage(err.message);
    }
    setBusy(false);
  };

  if (state.loading) return <div className="loading"><i />Loading…</div>;
  if (state.error) {
    return (
      <div className="center">
        <p className="error">{state.error.message}</p>
        <button className="btn" onClick={load}>Try again</button>
      </div>
    );
  }

  const top = sum.byMenu[0]?.total || 1;
  return (
    <>
      <label className="field month-pick">
        <span>Month</span>
        <select className="input" aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value)}>
          {months.map((m) => <option key={m} value={m}>{monthName(m)}</option>)}
        </select>
      </label>

      <div className="balances">
        <div className="balance-card"><small>💸 Spent</small><b>{money(sum.spent)}</b><small className="cd">{sum.count} entr{sum.count === 1 ? 'y' : 'ies'}</small></div>
        <div className={`balance-card${sum.pending > 0 ? ' neg' : ''}`}><small>⏳ Still to pay</small><b>{money(sum.pending)}</b><small className="cd">Marked Pending</small></div>
        <div className="balance-card"><small>💰 Saved</small><b>{money(sum.saved)}</b><small className="cd">Home › Savings</small></div>
      </div>

      <form className="form-card budget" onSubmit={saveBudget} noValidate>
        <h4 className="form-title">🎯 Monthly budget{limit > 0 ? ` · ${money(limit)}` : ''}</h4>
        {used && (
          <>
            <div className={`meter ${used.state}`} role="progressbar" aria-valuenow={Math.min(used.percent, 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${Math.min(used.percent, 100)}%` }} /></div>
            <p className={used.state === 'ok' ? 'muted' : 'error'} role="status">
              {used.state === 'over' ? `Over budget by ${money(sum.spent - limit)} (${used.percent}% used)`
                : used.state === 'near' ? `Close to the limit: ${used.percent}% used, ${money(limit - sum.spent)} left`
                  : `${used.percent}% used, ${money(limit - sum.spent)} left`}
            </p>
          </>
        )}
        <div className="field-grid">
          <label className="field">
            <span>{limit > 0 ? 'Change budget (₹)' : 'Set a monthly budget (₹)'}</span>
            <input className="input" type="number" inputMode="decimal" min="0" step="any" value={text} onChange={(e) => setText(e.target.value)} />
          </label>
        </div>
        {message && <p className="error">{message}</p>}
        <div className="actions"><button className="btn" disabled={busy || !text}>{busy ? 'Saving…' : 'Save budget'}</button></div>
      </form>

      {sum.count === 0 ? (
        <p className="muted empty">No spending in {monthName(month)} yet.</p>
      ) : (
        <>
          <h4 className="form-title">Where it went</h4>
          <ul className="bars">
            {sum.byMenu.map((r) => (
              <li key={r.name}>
                <span>{r.icon} {r.name}</span>
                <div className="bar"><i style={{ width: `${Math.max(4, (r.total / top) * 100)}%` }} /></div>
                <b>{money(r.total)}</b>
                <small>{Math.round((r.total / sum.spent) * 100)}%</small>
              </li>
            ))}
          </ul>
          <h4 className="form-title">How it was paid</h4>
          <ul className="bars">
            {sum.byMode.map((r) => (
              <li key={r.name}>
                <span>{r.name}</span>
                <div className="bar alt"><i style={{ width: `${Math.max(4, (r.total / (sum.byMode[0].total || 1)) * 100)}%` }} /></div>
                <b>{money(r.total)}</b>
                <small>{Math.round((r.total / sum.spent) * 100)}%</small>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
