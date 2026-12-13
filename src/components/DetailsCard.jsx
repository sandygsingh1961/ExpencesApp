// Read-only identity card (every box disabled) laid out two per row.
export default function DetailsCard({ fields, values }) {
  return (
    <div className="info-card">
      <div className="field-grid">
        {fields.map((f) => (
          <label className="field" key={f.key}>
            <span>{f.label}</span>
            <input className="input locked" disabled value={values[f.key] || ''} />
          </label>
        ))}
      </div>
    </div>
  );
}
