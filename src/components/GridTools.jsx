import { PAGE_SIZES } from '../utils/grid.js';

// The search box above a grid.
export function GridSearch({ grid, placeholder = 'Search this table…' }) {
  return (
    <div className="grid-search">
      <span aria-hidden>🔎</span>
      <input type="search" className="input" aria-label="Search" placeholder={placeholder} value={grid.query} onChange={(e) => grid.setQuery(e.target.value)} />
      {grid.query && <button type="button" className="x" aria-label="Clear search" onClick={() => grid.setQuery('')}>✕</button>}
    </div>
  );
}

// A column heading that sorts when tapped: ▲ A-Z, ▼ Z-A, third tap restores the original order.
export function SortTh({ grid, col, className }) {
  const on = grid.sort?.key === col.key;
  return (
    <th className={`sortable${className ? ` ${className}` : ''}${on ? ' sorted' : ''}`} aria-sort={on ? (grid.sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => grid.toggleSort(col.key)}>
        {col.label}<i aria-hidden>{on ? (grid.sort.dir === 'asc' ? '▲' : '▼') : '↕'}</i>
      </button>
    </th>
  );
}

// "Showing 1-10 of 34", Previous / page numbers / Next, and rows per page.
export function Pager({ grid }) {
  const { page, pages, from, to, total, pageSize } = grid;
  if (!total) return null;
  const numbers = [...new Set([1, page - 1, page, page + 1, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  return (
    <div className="pager">
      <span className="pager-info">Showing {from}–{to} of {total}</span>
      {pages > 1 && (
        <nav className="pager-nav" aria-label="Pages">
          <button type="button" disabled={page === 1} onClick={() => grid.setPage(page - 1)} aria-label="Previous page">‹</button>
          {numbers.map((n, i) => (
            <span key={n}>
              {i > 0 && n - numbers[i - 1] > 1 && <em>…</em>}
              <button type="button" className={n === page ? 'on' : ''} aria-current={n === page ? 'page' : undefined} onClick={() => grid.setPage(n)}>{n}</button>
            </span>
          ))}
          <button type="button" disabled={page === pages} onClick={() => grid.setPage(page + 1)} aria-label="Next page">›</button>
        </nav>
      )}
      <label className="pager-size">Rows <select className="input" value={pageSize} onChange={(e) => grid.setPageSize(Number(e.target.value))} aria-label="Rows per page">
        {PAGE_SIZES.map((n) => <option key={n}>{n}</option>)}
      </select></label>
    </div>
  );
}
