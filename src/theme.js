// A different colour theme for each day of the week, applied automatically (index = Date#getDay(), 0 = Sunday).
// Only the CSS variables change; the layout and the white card surfaces stay the same so text stays readable.
export const THEMES = [
  { name: 'Sunset',   primary: '#c2410c', accent: '#f59e0b', soft: '#fff4ec', bg: '#fbf5f0' }, // Sunday
  { name: 'Indigo',   primary: '#4f46e5', accent: '#7c3aed', soft: '#eef2ff', bg: '#f4f5fb' }, // Monday
  { name: 'Teal',     primary: '#0f766e', accent: '#0891b2', soft: '#e6f7f5', bg: '#f0f7f6' }, // Tuesday
  { name: 'Emerald',  primary: '#15803d', accent: '#65a30d', soft: '#eaf8ee', bg: '#f1f7f2' }, // Wednesday
  { name: 'Purple',   primary: '#7e22ce', accent: '#c026d3', soft: '#f5ecfd', bg: '#f7f2fa' }, // Thursday
  { name: 'Blossom',  primary: '#be185d', accent: '#f97316', soft: '#fdecf4', bg: '#faf2f6' }, // Friday
  { name: 'Ocean',    primary: '#1d4ed8', accent: '#0ea5e9', soft: '#e8f0fe', bg: '#f1f5fb' }, // Saturday
];

export const themeForDate = (date = new Date()) => THEMES[date.getDay()];

// The user's choice from the Profile page: 'auto' (the theme of the day) or one theme's name, e.g. 'ocean'.
const CHOICE_KEY = 'theme';
export const AUTO = 'auto';
export const getChoice = () => {
  const saved = localStorage.getItem(CHOICE_KEY);
  return THEMES.some((t) => t.name.toLowerCase() === saved) ? saved : AUTO;
};
export function setChoice(choice) {
  if (choice === AUTO) localStorage.removeItem(CHOICE_KEY);
  else localStorage.setItem(CHOICE_KEY, choice);
  applyTheme();
}

export function applyTheme(date = new Date()) {
  const choice = getChoice();
  const t = THEMES.find((x) => x.name.toLowerCase() === choice) || themeForDate(date);
  const root = document.documentElement;
  root.style.setProperty('--primary', t.primary);
  root.style.setProperty('--accent', t.accent);
  root.style.setProperty('--primary-soft', t.soft);
  root.style.setProperty('--bg', t.bg);
  root.dataset.theme = t.name.toLowerCase();
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.primary); // phone status bar
}

// Apply now, then again at midnight and whenever the app comes back to the foreground (a phone may sleep through midnight).
export function startDailyTheme() {
  applyTheme();
  const scheduleMidnight = () => {
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
    setTimeout(() => { applyTheme(); scheduleMidnight(); }, next - now);
  };
  scheduleMidnight();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) applyTheme(); });
}
