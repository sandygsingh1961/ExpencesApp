import { useState } from 'react';
import UploadField from './UploadField.jsx';
import { entryStatus, formatValue, hasPayment, isValidEntry, nowLocal, stripUnit } from '../utils/records.js';

// A form config is { fields, docLabel | uploads, titleKeys, sums, submitLabel, validate, expiryLabel }.
const uploadsOf = (config) => config.uploads || (config.docLabel ? [{ key: 'document', label: config.docLabel }] : []);
const blankFiles = (uploads) => Object.fromEntries(uploads.map((u) => [u.key, u.multiple ? [] : null]));
// Fields marked defaultNow start at the current date and time; Reset puts them back to "now".
const blankForm = (config) => Object.fromEntries(config.fields.map((f) => [f.key, f.defaultNow ? nowLocal() : '']));
// A date-and-time input needs "YYYY-MM-DDTHH:mm"; older entries saved only a date.
const editValue = (f, v) => (f.type === 'datetime-local' && v && !String(v).includes('T') ? `${v}T00:00` : String(v ?? ''));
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
      maxLength={field.maxLength}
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
  const hidden = [...titleKeys, 'expiry', 'payment'];
  const present = (entry, key) => entry[key] !== undefined && entry[key] !== '';
  const expiryLabel = config.expiryLabel || (hasPayment(config) ? 'Due date' : 'Valid till');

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
              <FieldInput field={f} value={form[f.key]} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} />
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
        <ul className="list">
          {items.map((it) => {
            const images = uploads.flatMap((u) => toArray(it[u.key]));
            const status = entryStatus(config, it);
            const details = config.fields
              .filter((f) => !hidden.includes(f.key) && present(it, f.key))
              .map((f) => `${stripUnit(f.label)}: ${formatValue(f, it[f.key])}`)
              .join(' · ');
            return (
              <li key={it.id}>
                <div className="entry-line">
                  {images[0] ? <img className="thumb" src={images[0]} alt="" /> : <span className="ico">{icon}</span>}
                  <div className="entry-text">
                    <b>{titleKeys.filter((k) => present(it, k)).map((k) => formatValue(fieldOf[k] || {}, it[k])).join(' · ')}</b>
                    {details && <small>{details}</small>}
                    {it.expiry && <small>{expiryLabel} {new Date(it.expiry).toLocaleDateString()}</small>}
                    {status && <small className={`status ${status.className}`}>{status.text}</small>}
                    <small>Submitted {new Date(it.date).toLocaleString()}</small>
                  </div>
                  <button className="x" aria-label="Edit" onClick={() => startEdit(it)}>✏️</button>
                  <button
                    className="x"
                    aria-label="Delete"
                    onClick={() => window.confirm('Delete this entry?') && remove(it.id)}
                  >🗑️</button>
                </div>
                {images.length > 1 && (
                  <div className="gallery">
                    {images.slice(1).map((src, i) => <img className="thumb" key={i} src={src} alt="" />)}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
