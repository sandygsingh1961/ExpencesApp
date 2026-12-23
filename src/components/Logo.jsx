// The Expences Management logo: a rounded badge in the day's theme colours with a bold S and a small dot (a coin).
// `size` is the badge in pixels. `Brand` adds the name beside it (or under it with `stacked`).
export function LogoMark({ size = 48, className = '' }) {
  return (
    <svg className={`logo-mark ${className}`} width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Expences Management logo">
      <defs>
        <linearGradient id="logo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--primary)" />
          <stop offset="1" stopColor="var(--accent)" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#logo-g)" />
      <path
        d="M43 22c-2-4-6.5-6-11.5-6C24.500 16 20 19 20 24c0 10.500 24 5 24 16 0 5-4.500 8-12 8-6 0-10.500-2-13-6.500"
        fill="none" stroke="var(--on-primary, #fff)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"
      />
      <circle cx="49" cy="14" r="4" fill="var(--on-primary, #fff)" opacity=".9" />
    </svg>
  );
}

export default function Brand({ size = 48, stacked = false, light = false }) {
  return (
    <div className={`brand${stacked ? ' stacked' : ''}${light ? ' light' : ''}`}>
      <LogoMark size={size} />
      <div className="brand-text">
        <b>Expences</b>
        <small>MANAGEMENT</small>
      </div>
    </div>
  );
}
