// Search, sort and paging for the grids. Pure functions, so they are easy to test.

export const PAGE_SIZES = [10, 25, 50, 100];

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
const empty = (v) => v === undefined || v === null || v === '' || Number.isNaN(v);

/** Rows whose displayed text contains every word typed (any column, any letter case). */
export function searchRows(rows, columns, query) {
  const words = String(query || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return rows;
  return rows.filter((row) => {
    const hay = columns.map((c) => String(c.text(row) ?? '')).join(' \u0001 ').toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

/** Sorted copy. Numbers and dates by value, text A-Z (numbers inside text in natural order); empty values always last. */
export function sortRows(rows, column, dir = 'asc') {
  if (!column) return rows;
  const sign = dir === 'desc' ? -1 : 1;
  return rows
    .map((row, i) => ({ row, i, v: column.value(row) }))
    .sort((a, b) => {
      if (empty(a.v) && empty(b.v)) return a.i - b.i;
      if (empty(a.v)) return 1;
      if (empty(b.v)) return -1;
      const c = typeof a.v === 'number' && typeof b.v === 'number' ? a.v - b.v : collator.compare(String(a.v), String(b.v));
      return c ? c * sign : a.i - b.i; // equal values keep their order
    })
    .map((x) => x.row);
}

export function pageCount(total, size) { return Math.max(1, Math.ceil(total / size)); }

export function paginate(rows, page, size) {
  const pages = pageCount(rows.length, size);
  const p = Math.min(Math.max(1, page), pages);
  return { rows: rows.slice((p - 1) * size, p * size), page: p, pages, from: rows.length ? (p - 1) * size + 1 : 0, to: Math.min(p * size, rows.length), total: rows.length };
}
