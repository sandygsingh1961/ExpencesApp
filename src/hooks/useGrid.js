import { useMemo, useState } from 'react';
import { PAGE_SIZES, paginate, searchRows, sortRows } from '../utils/grid.js';

// Search + sort + paging for one grid. `columns` = [{ key, label, value(row), text(row) }].
// Typing in the search box, changing the sort or the page size goes back to page 1.
export default function useGrid(rows, columns, { size = PAGE_SIZES[0] } = {}) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState(null); // { key, dir } | null = the order the rows came in
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(size);

  const all = useMemo(() => {
    const found = searchRows(rows, columns, query);
    return sortRows(found, columns.find((c) => c.key === sort?.key), sort?.dir);
  }, [rows, columns, query, sort]);
  const view = paginate(all, page, pageSize);

  return {
    all, ...view, query, sort, pageSize, filtered: query.trim() !== '',
    setQuery: (q) => { setQuery(q); setPage(1); },
    // first click: A-Z / small to large, second: reverse, third: back to the original order
    toggleSort: (key) => { setSort((s) => (s?.key !== key ? { key, dir: 'asc' } : s.dir === 'asc' ? { key, dir: 'desc' } : null)); setPage(1); },
    setPage, setPageSize: (n) => { setPageSize(n); setPage(1); },
  };
}
