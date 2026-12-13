export const isValidMobile = (v) => /^[6-9]\d{9}$/.test(v);

export default function MobileInput({ value, onChange }) {
  return (
    <div className="phone">
      <span className="prefix">+91</span>
      <input
        className="input"
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        maxLength={10}
        placeholder="10-digit mobile number"
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))}
      />
    </div>
  );
}
