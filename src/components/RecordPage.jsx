import { useState } from 'react';
import UploadField from './UploadField.jsx';
import { formatValue, isValidEntry, nowLocal, stripUnit } from '../utils/records.js';

// A form config is { fields, docLabel | uploads, titleKeys, sums, submitLabel, validate, expiryLabel }.
const uploadsOf = (config) => config.uploads || (config.docLabel ? [{ key: 'document', label: config.docLabel }] : []);
const blankFiles = (uploads) => Object.fromEntries(uploads.map((u) => [u.key, u.multiple ? [] : null]));
// Fields marked defaultNow start at the current date and time; Reset puts them back to "now".
const blankForm = (config) => Object.fromEntries(config.fields.map((f) => [f.key, f.defaultNow ? nowLocal() : '']));
// A date-and-time input needs "YYYY-MM-DDTHH:mm"; older entries saved only a date.
const editValue = (f, v) => (f.type === 'datetime-local' && v && !String(v).includes('T') ? `${v}T00:00` : String(v ?? ''));
// Every text box takes up to 15 characters (no minimum).
export const TEXT_MAX = 15;
// "Item" and "Shop ..." boxes: at least 2 characters; only letters, numbers, space, comma and / are accepted.
const isNameField = (f) => f.type === 'text' && /^(Item|Shop)\b/.test(f.label);
const NAME_MIN = 2;
const cleanName = (v) => v.replace(/[^\p{L}\p{N} ,/]/gu, '');
const toArray = (value) => [].concat(value || []);

// Fields that hold codes (policy no, PNR, booking id ...) keep the all-capitals keyboard; names and places get
// a capital letter on each word. This is only a keyboard hint: the user can still type however they like.
const CODE_KEYS = new Set(['number', 'policyNo', 'receipt', 'bookingId', 'pnr', 'ticketNo', 'flightNo', 'refNo']);
const capitalizeFor = (field) => field.capitalize || (CODE_KEYS.has(field.key) ? 'characters' : 'words');

function FieldInput({ field, value, onChange }) {
  if (field.type === 'select') {
    return (
      <select className="input" value={value} onChange={onChange}>
        <option value="">Select</option>
        {field.options.map((o) => <option key={o}>{o}</option>)}
      </select>
    );
  }
  const isNumber = field.type === 'number';
  return (
    <input
      className="input"
      type={field.type}
      inputMode={isNumber ? 'decimal' : undefined}
      min={isNumber ? '0' : undefined}
      step={isNumber ? 'any' : undefined}
      minLength={isNameField(field) ? NAME_MIN : undefined}
      maxLength={field.type === 'text' ? TEXT_MAX : field.maxLength}
      placeholder={field.placeholder}
      autoCapitalize={field.type === 'text' ? capitalizeFor(field) : undefined}
      value={value}
      onChange={onChange}
    />
  );
}

// Config-driven form (always open) with Submit / Reset, an optional photo upload, and the saved entries below it.
export default function RecordPage({ title, icon, config, items: saved, onSave, onRemove }) {
  const uploads = uploadsOf(config);
  const items = saved.filter((it) => isValidEntry(config, it));
  const [form, setForm] = useState(() => blankForm(config));
  const [files, setFiles] = useState(() => blankFiles(uploads));
  const [editId, setEditId] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const complete = config.fields.every((f) => f.optional || form[f.key].trim() !== '');
  const fieldOf = Object.fromEntries(config.fields.map((f) => [f.key, f]));

  const reset = () => {
    setForm(blankForm(config));
    setFiles(blankFiles(uploads));
    setEditId(null);
    setError('');
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!complete || busy) return;
    const values = Object.fromEntries(
      config.fields.map((f) => [f.key, f.type === 'number' && form[f.key] !== '' ? Number(form[f.key]) : form[f.key].trim()])
    );
    const short = config.fields.find((f) => isNameField(f) && values[f.key] !== "" && values[f.key].length < NAME_MIN);
    if (short) return setError(`${stripUnit(short.label)} must be at least ${NAME_MIN} characters`);
    const message = config.validate?.(values);
    if (message) return setError(message);
    setBusy(true);
    try {
      await onSave(editId, { ...values, ...files });
      reset();
    } catch (err) {
      setError(err.message); // e.g. the API rejected the entry
    }
    setBusy(false);
  };

  const remove = async (id) => {
    try {
      await onRemove(id);
    } catch (err) {
      setError(err.message);
    }
  };

  const startEdit = (entry) => {
    setEditId(entry.id);
    setForm(Object.fromEntries(config.fields.map((f) => [f.key, editValue(f, entry[f.key])])));
    setFiles(Object.fromEntries(uploads.map((u) => [u.key, entry[u.key] ?? (u.multiple ? [] : null)])));
    setError('');
  };

  const titleKeys = config.titleKeys || ['provider', 'number'];
  const present = (entry, key) => entry[key] !== undefined && entry[key] !== '';
  // The purchase date: the first date field that is not a due / valid-till date (falls back to the day it was saved).
  const dateField = config.fields.find((f) => ['date', 'datetime-local'].includes(f.type) && f.key !== 'expiry' && !f.optional);

  const sums = config.sums || (fieldOf.amount ? ['amount'] : []);
  const totals = sums.map((key) => {
    const sum = items.reduce((t, it) => t + (Number(it[key]) || 0), 0);
    return `${key === 'amount' ? config.totalLabel || 'Total' : stripUnit(fieldOf[key].label)}: ${formatValue(fieldOf[key], sum)}`;
  });

  return (
    <>
      <div className="page-head"><h3>{title}</h3></div>
      <form className="form-card" onSubmit={submit} noValidate>
        <div className="field-grid">
          {config.fields.map((f) => (
            <label className={`field${f.type === 'datetime-local' ? ' wide' : ''}`} key={f.key}>
              <span>{f.label}</span>
              <FieldInput field={f} value={form[f.key]} onChange={(e) => setForm({ ...form, [f.key]: isNameField(f) ? cleanName(e.target.value) : e.target.value })} />
            </label>
          ))}
        </div>
        {uploads.map((u) => (
          <UploadField
            key={u.key}
            label={u.label}
            multiple={u.multiple}
            value={files[u.key]}
            onChange={(value) => setFiles({ ...files, [u.key]: value })}
            onError={setError}
          />
        ))}
        {error && <p className="error">{error}</p>}
        <div className="actions">
          <button className="btn" disabled={!complete || busy}>
            {busy ? 'Saving…' : editId ? 'Update' : config.submitLabel || 'Submit'}
          </button>
          <button type="button" className="btn ghost" onClick={reset}>Reset</button>
        </div>
      </form>

      {totals.length > 0 && items.length > 0 && (
        <p className="total">{totals.map((t, i) => <span key={i}>{i > 0 && ' · '}<b>{t}</b></span>)}</p>
      )}

      {items.length === 0 ? (
        <p className="muted empty">No entries yet.</p>
      ) : (
        <div className="ledger-wrap">
          <table className="ledger records">
            <thead>
              <tr>
                <th>Item Name</th><th>Purchase Date</th>
                {fieldOf.quantity && <th>Quantity</th>}
                {fieldOf.mode && <th>Mode</th>}
                {fieldOf.amount && <th className="num">Amount</th>}
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((it) => {
                const image = uploads.flatMap((u) => toArray(it[u.key]))[0];
                const when = dateField && present(it, dateField.key) ? new Date(it[dateField.key]).toLocaleDateString() : new Date(it.date).toLocaleDateString();
                return (
                  <tr key={it.id}>
                    <td>
                      {image ? <img className="thumb mini" src={image} alt="" /> : null}
                      <b>{present(it, titleKeys[0]) ? formatValue(fieldOf[titleKeys[0]] || {}, it[titleKeys[0]]) : '—'}</b>
                    </td>
                    <td>{when}</td>
                    {fieldOf.quantity && <td>{present(it, 'quantity') ? `${it.quantity}${present(it, 'unit') ? ` ${it.unit}` : ''}` : '—'}</td>}
                    {fieldOf.mode && <td>{present(it, 'mode') ? it.mode : '—'}</td>}
                    {fieldOf.amount && <td className="num"><b>{present(it, 'amount') ? formatValue(fieldOf.amount, it.amount) : '—'}</b></td>}
                    <td className="acts">
                      <button className="x" aria-label="Edit" onClick={() => startEdit(it)}>✏️</button>
                      <button className="x" aria-label="Delete" onClick={() => window.confirm('Delete this entry?') && remove(it.id)}>🗑️</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
