export const isValidEmail = (v) => v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

export default function EmailInput({ value, onChange }) {
  return (
    <input
      className="input"
      type="email"
      inputMode="email"
      autoComplete="email"
      autoCapitalize="none"
      maxLength={254}
      placeholder="Email address (the OTP is sent here)"
      value={value}
      onChange={(e) => onChange(e.target.value.trim())}
    />
  );
}
