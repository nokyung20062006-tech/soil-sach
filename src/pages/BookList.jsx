import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import BookCard from '../components/BookCard.jsx';
import ComingSoon from './ComingSoon.jsx';
import { searchBooks, sortBooks, useBooks } from '../lib/books.js';
import { CATEGORIES, CONDITIONS, PRICE_RANGES, SORT_OPTIONS, categoryBySlug } from '../lib/constants.js';
import { normalize } from '../lib/format.js';

// Dùng chung cho: Tất cả sách, Trang danh mục, Trang tìm kiếm (docs/product.md mục 5, 5A).
const PAGE_SIZE = 24;

function toggle(list, value) {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

function Filters({ base, filters, setFilters, hideCategory }) {
  const authors = [...new Set(base.map((b) => b.author))].sort((a, b) => a.localeCompare(b, 'vi'));
  const group = (title, key, options) => (
    <fieldset className="filter-group">
      <legend>{title}</legend>
      {options.map(([value, label]) => (
        <label key={value} className="check">
          <input type="checkbox" checked={filters[key].includes(value)} onChange={() => setFilters({ ...filters, [key]: toggle(filters[key], value) })} />
          {label}
        </label>
      ))}
    </fieldset>
  );
  return (
    <>
      {!hideCategory && group('Danh mục', 'categories', CATEGORIES.map((c) => [c.name, c.name]))}
      {group('Tình trạng', 'conditions', CONDITIONS.map((c) => [c.name, `${c.name} ${c.icon}`]))}
      {group('Khoảng giá', 'prices', PRICE_RANGES.map((p) => [p.value, p.label]))}
      {group('Tác giả', 'authors', authors.map((a) => [a, a]))}
    </>
  );
}

const EMPTY_FILTERS = { categories: [], conditions: [], prices: [], authors: [] };

export default function BookList({ mode }) {
  const books = useBooks();
  const { categorySlug } = useParams();
  const [params, setParams] = useSearchParams();
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [localQ, setLocalQ] = useState('');

  const category = mode === 'category' ? categoryBySlug(categorySlug) : null;
  const keyword = mode === 'search' ? (params.get('tu-khoa') || '').trim().slice(0, 100) : '';

  // Đổi danh mục hoặc từ khóa thì bỏ lọc cũ.
  useEffect(() => {
    setFilters(EMPTY_FILTERS);
    setLimit(PAGE_SIZE);
  }, [mode, categorySlug, keyword]);
  const defaultSort = mode === 'search' ? 'lien-quan' : 'moi';
  const sortOptions = mode === 'search' ? [{ value: 'lien-quan', label: 'Liên quan nhất' }, ...SORT_OPTIONS] : SORT_OPTIONS;
  const rawSort = params.get('sap-xep');
  const sort = sortOptions.some((o) => o.value === rawSort) ? rawSort : defaultSort;

  const base = useMemo(() => {
    if (mode === 'category') return category ? books.filter((b) => b.categories.includes(category.name)) : [];
    if (mode === 'search') return searchBooks(keyword);
    return books;
  }, [books, mode, category, keyword]);

  const results = useMemo(() => {
    let list = base.filter((b) =>
      (!filters.categories.length || b.categories.some((c) => filters.categories.includes(c))) &&
      (!filters.conditions.length || filters.conditions.includes(b.condition)) &&
      (!filters.prices.length || PRICE_RANGES.some((r) => filters.prices.includes(r.value) && r.test(b.price))) &&
      (!filters.authors.length || filters.authors.includes(b.author)),
    );
    if (mode === 'all' && localQ.trim()) {
      const q = normalize(localQ);
      list = list.filter((b) => [b.title, b.author, b.sku].some((f) => normalize(f).includes(q)));
    }
    return sort === 'lien-quan' ? list : sortBooks(list, sort);
  }, [base, filters, sort, mode, localQ]);

  if (mode === 'category' && !category) return <ComingSoon title="Không tìm thấy trang" />;

  const activeCount = Object.values(filters).flat().length;
  const setSort = (v) => {
    const next = new URLSearchParams(params);
    v === defaultSort ? next.delete('sap-xep') : next.set('sap-xep', v);
    setParams(next, { replace: true });
  };

  const crumbs = mode === 'category'
    ? [['Danh mục', '/tat-ca-sach'], [category.name]]
    : mode === 'search' ? [['Tìm kiếm']] : [['Tất cả sách']];

  return (
    <div className="container">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Trang chủ</Link>
        {crumbs.map(([label, to]) => (
          <span key={label} style={{ display: 'contents' }}><span>›</span>{to ? <Link to={to}>{label}</Link> : <span>{label}</span>}</span>
        ))}
      </nav>

      {mode === 'category' && (
        <header className="list-banner">
          <h1>{category.name}</h1>
          <p>{category.description}</p>
          <p className="small muted" style={{ margin: 0 }}>{base.length} cuốn sách</p>
        </header>
      )}
      {mode === 'all' && (
        <header style={{ marginBottom: 24 }}>
          <h1>Tất cả sách</h1>
          <div className="chips" style={{ marginBottom: 16 }}>
            {CATEGORIES.map((c) => <Link key={c.slug} to={`/${c.slug}`} className="chip">{c.name}</Link>)}
          </div>
          <input className="input" style={{ maxWidth: 420 }} value={localQ} maxLength={100} onChange={(e) => setLocalQ(e.target.value)} placeholder="Tìm kiếm..." aria-label="Tìm trong tất cả sách" />
        </header>
      )}
      {mode === 'search' && (
        <header style={{ marginBottom: 24 }}>
          {keyword ? (
            <>
              <h1>Kết quả cho “{keyword}”</h1>
              <p className="muted">Tìm thấy {base.length} cuốn</p>
            </>
          ) : (
            <>
              <h1>Tìm kiếm</h1>
              <p className="muted">Bấm biểu tượng kính lúp ở đầu trang để tìm tên sách, tác giả hoặc mã SOIL-...</p>
              <div className="chips">
                {CATEGORIES.map((c) => <Link key={c.slug} to={`/${c.slug}`} className="chip">{c.name}</Link>)}
              </div>
            </>
          )}
        </header>
      )}

      {(mode !== 'search' || keyword) && (
        <div className="list-layout">
          <aside className={`filters${drawerOpen ? ' open' : ''}`} aria-label="Bộ lọc">
            <div className="filters__head">
              <h3 style={{ margin: 0 }}>Lọc</h3>
              {activeCount > 0 && <button className="link-btn small" onClick={() => setFilters(EMPTY_FILTERS)}>Bỏ lọc</button>}
              <button className="icon-btn filters__close" aria-label="Đóng bộ lọc" onClick={() => setDrawerOpen(false)}>×</button>
            </div>
            <Filters base={base} filters={filters} setFilters={setFilters} hideCategory={mode === 'category'} />
            <button className="btn btn--primary btn--block filters__apply" onClick={() => setDrawerOpen(false)}>Xem {results.length} cuốn</button>
          </aside>
          {drawerOpen && <div className="drawer-backdrop" onClick={() => setDrawerOpen(false)} />}

          <div>
            <div className="toolbar">
              <button className="btn btn--small filters__open" onClick={() => setDrawerOpen(true)}>Lọc{activeCount ? ` (${activeCount})` : ''}</button>
              <span className="small muted">{results.length} cuốn</span>
              <label className="small" style={{ marginLeft: 'auto', display: 'flex', gap: 8, alignItems: 'center' }}>
                Sắp xếp
                <select className="input" style={{ width: 'auto', padding: '7px 10px' }} value={sort} onChange={(e) => setSort(e.target.value)}>
                  {sortOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </label>
            </div>

            {results.length === 0 ? (
              <div className="empty">
                {mode === 'search' && !activeCount ? (
                  <>
                    <p><strong>Không tìm thấy sách phù hợp với “{keyword}”.</strong></p>
                    <p className="muted">Thử từ khóa ngắn hơn hoặc bỏ bớt bộ lọc.</p>
                    <Link className="btn btn--primary" to="/tat-ca-sach">Xem tất cả sách</Link>
                  </>
                ) : mode === 'category' && !activeCount ? (
                  <p className="muted">Danh mục này đang chờ sách mới. Gửi yêu cầu tìm sách cho Soil Sách nhé.</p>
                ) : (
                  <p className="muted">Thử từ khóa ngắn hơn hoặc bỏ bớt bộ lọc.</p>
                )}
              </div>
            ) : (
              <>
                <div className="book-grid">
                  {results.slice(0, limit).map((b) => <BookCard key={b.id} book={b} />)}
                </div>
                {results.length > limit && (
                  <div style={{ textAlign: 'center', marginTop: 32 }}>
                    <button className="btn" onClick={() => setLimit(limit + PAGE_SIZE)}>Xem thêm</button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
