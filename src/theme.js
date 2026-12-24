// Themes change by themselves: a colour family for each day of the week (index = Date#getDay(), 0 = Sunday) and a
// look for each part of the day. 7 days x 3 parts = 21 themes. There is no manual choice.
//   morning   05:00-12:00  light and fresh
//   afternoon 12:00-18:00  light, deeper colours on a warm tint
//   night     18:00-05:00  dark ("night mode")
// `h1` is the day's main hue, `h2` its partner hue (used for the header gradient and accents).
const DAYS = [
  { name: 'Sunday',    h1: 18,  h2: 40 },  // orange / amber
  { name: 'Monday',    h1: 243, h2: 265 }, // indigo / violet
  { name: 'Tuesday',   h1: 175, h2: 195 }, // teal / cyan
  { name: 'Wednesday', h1: 142, h2: 85 },  // green / lime
  { name: 'Thursday',  h1: 280, h2: 300 }, // purple / magenta
  { name: 'Friday',    h1: 335, h2: 20 },  // pink / orange
  { name: 'Saturday',  h1: 220, h2: 200 }, // blue / sky
];

export const partOfDay = (date = new Date()) => {
  const h = date.getHours();
  return h >= 5 && h < 12 ? 'morning' : h >= 12 && h < 18 ? 'afternoon' : 'night';
};

// --- colour maths: every colour is nudged until its text is readable (WCAG contrast of at least 4.5, 3.5 for accents)
const toRgb = (h, s, l) => {
  s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  return [0, 8, 4].map((n) => 255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))));
};
const luminance = ([r, g, b]) => {
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const HEX = { '#ffffff': [255, 255, 255], '#0b0d14': [11, 13, 20] };
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const hsl = (h, s, l) => `hsl(${h} ${s}% ${Math.round(l)}%)`;

// Move lightness (darker for light themes, lighter for the dark one) until `against` text/background reads well.
function fit(h, s, l, step, against, min) {
  while (l > 8 && l < 92 && against.some((c) => contrast(toRgb(h, s, l), c) < min)) l += step;
  return hsl(h, s, l);
}

export function buildTheme(date = new Date()) {
  const { name, h1, h2 } = DAYS[date.getDay()];
  const part = partOfDay(date);
  const WHITE = HEX['#ffffff'], INK = HEX['#0b0d14'];

  if (part === 'night') {
    const surface = [h1, 28, 12];
    return {
      id: `${name}-night`, color: 'dark', onPrimary: '#0b0d14',
      surface: hsl(...surface), text: '#e9ecf5', muted: '#9ba3b8', danger: '#f87171', onDanger: '#0b0d14', ok: '#4ade80', warn: '#fbbf24',
      shadow: '0 2px 12px rgba(0, 0, 0, 0.55)',
      primary: fit(h1, 75, 52, 2, [INK, toRgb(...surface)], 4.5), accent: fit(h2, 78, 50, 2, [INK], 3.5),
      soft: hsl(h1, 38, 20), bg: hsl(h1, 35, 7), border: hsl(h1, 22, 23),
    };
  }
  const base = { color: 'light', onPrimary: '#ffffff', surface: '#ffffff', text: '#1f2430', muted: '#6b7280', danger: '#dc2626', onDanger: '#ffffff', ok: '#15803d', warn: '#b45309', shadow: '0 2px 10px rgba(30, 30, 80, 0.08)' };
  if (part === 'morning') {
    return { id: `${name}-morning`, ...base, primary: fit(h1, 72, 46, -2, [WHITE], 4.5), accent: fit(h2, 80, 52, -2, [WHITE], 3.5), soft: hsl(h1, 85, 95), bg: hsl(h1, 45, 96), border: hsl(h1, 22, 85) };
  }
  return { id: `${name}-afternoon`, ...base, primary: fit(h2, 78, 42, -2, [WHITE], 4.5), accent: fit(h1, 90, 54, -2, [WHITE], 3.5), soft: hsl(h2, 80, 91), bg: hsl(h2, 55, 93), border: hsl(h2, 30, 80) };
}

export function applyTheme(date = new Date()) {
  const t = buildTheme(date);
  const root = document.documentElement;
  const vars = { primary: t.primary, accent: t.accent, 'primary-soft': t.soft, bg: t.bg, surface: t.surface, text: t.text, muted: t.muted, border: t.border, danger: t.danger, ok: t.ok, warn: t.warn, shadow: t.shadow, 'on-primary': t.onPrimary, 'on-danger': t.onDanger };
  Object.entries(vars).forEach(([k, v]) => root.style.setProperty(`--${k}`, v));
  root.style.colorScheme = t.color; // dark form controls, scrollbars and date pickers at night
  root.dataset.theme = t.id.toLowerCase();
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.bg); // phone status bar
}

// Apply now and keep checking. A single long timer is not reliable (phones freeze timers while the screen is off and
// WebViews can skip visibilitychange), so the theme is re-checked every minute and whenever the app wakes up. It is
// repainted only when the day or the part of the day has actually changed.
export function startDailyTheme() {
  localStorage.removeItem('theme'); // the old manual choice no longer exists
  let current = '';
  const refresh = () => {
    const id = buildTheme().id;
    if (id !== current) { current = id; applyTheme(); }
  };
  refresh();
  setInterval(refresh, 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  window.addEventListener('focus', refresh);
  window.addEventListener('pageshow', refresh);
  window.addEventListener('online', refresh);
}
