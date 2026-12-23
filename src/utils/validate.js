// Client-side checks for the record forms and the Wallet form. Pure functions, so they are easy to test.

export const MAX_NUMBER = 1_000_000_000_000; // the API refuses more than this

/** Why a typed number is not acceptable, or '' when it is. `raw` is the text of the box. */
export function numberProblem(field, raw) {
  const label = field.label.replace(' (₹)', '');
  const v = String(raw ?? '').trim();
  if (v === '') return field.optional ? '' : `${label} is required`;
  if (v.startsWith('-')) return `${label} cannot be negative`;
  if (!/^\d+(\.\d+)?$/.test(v)) return `${label} must be a valid number`;
  if (/^0\d/.test(v)) return `${label} must not start with 0 (for example 00 or 05)`;
  const n = Number(v);
  if (n > MAX_NUMBER) return `${label} is too large`;
  if (n === 0 && !field.optional) return `${label} must be greater than 0`;
  return '';
}

/** The first problem in a filled form (`raw` = the text of every box, by field key), or '' when it can be saved. */
export function validateForm(config, raw) {
  for (const f of config.fields) {
    const v = String(raw[f.key] ?? '').trim();
    if (f.type === 'number') {
      const problem = numberProblem(f, v);
      if (problem) return problem;
      continue;
    }
    if (v === '') {
      if (!f.optional) return `${f.label} is required`;
      continue;
    }
    if (f.digits && !(v.length === f.digits && /^\d+$/.test(v))) return `${f.label} must be exactly ${f.digits} digits`;
    if (f.minLength && v.length < f.minLength) return `${f.label} must be at least ${f.minLength} characters`;
    if (f.maxLength && v.length > f.maxLength) return `${f.label} must be at most ${f.maxLength} characters`;
    if (f.allowed && new RegExp(`[^${f.allowed}]`, 'u').test(v)) return `${f.label} has characters that are not allowed`;
    if (f.type === 'select' && !f.options.includes(v)) return `${f.label} must be one of the listed options`;
  }
  const values = Object.fromEntries(config.fields.map((f) => [f.key, f.type === 'number' && String(raw[f.key] ?? '').trim() !== '' ? Number(raw[f.key]) : String(raw[f.key] ?? '').trim()]));
  return config.validate?.(values) || '';
}
