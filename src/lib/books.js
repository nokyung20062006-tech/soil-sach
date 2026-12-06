import { useSyncExternalStore } from 'react';
import seedBooks from '../../data/books.json';
import { api } from './api.js';
import { normalize } from './format.js';

// ponytail: khởi tạo từ seed tĩnh để render ngay, sau đó refreshBooks() đồng bộ nguồn thật từ /api/books (D1).
let booksState = seedBooks.map((b) => ({ ...b }));
export let allBooks = booksState;

const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn());
const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

function setBooks(next) {
  booksState = next;
  allBooks = next;
  notify();
}

export const useBooks = () => useSyncExternalStore(subscribe, () => booksState);

let inflight = null;
export async function refreshBooks() {
  if (inflight) return inflight;
  inflight = api('/api/books')
    .then((data) => {
      if (Array.isArray(data?.books)) setBooks(data.books);
      return booksState;
    })
    .catch(() => booksState)
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

export const markSold = (skus) => {
  const set = new Set(skus);
  setBooks(booksState.map((b) => (set.has(b.sku) ? { ...b, available: false } : b)));
};

export const resetSold = () => {
  setBooks(seedBooks.map((b) => ({ ...b })));
  refreshBooks();
};

export const bookBySlug = (slug) => booksState.find((b) => b.slug === slug);
export const bookBySku = (sku) => booksState.find((b) => b.sku === sku);
export const booksByTitles = (titles) => titles.map((t) => booksState.find((b) => b.title === t)).filter(Boolean);

export const sortBooks = (list, sort) => {
  const copy = [...list];
  if (sort === 'gia-tang') return copy.sort((a, b) => a.price - b.price);
  if (sort === 'gia-giam') return copy.sort((a, b) => b.price - a.price);
  return copy.sort((a, b) => (b.listedAt || '').localeCompare(a.listedAt || ''));
};

// Tìm theo tên, tác giả, dịch giả, NXB, mã sách. Xếp: khớp tên > tác giả > danh mục/mã.
export const searchBooks = (query) => {
  const q = normalize(query).slice(0, 100);
  if (!q) return [];
  const score = (b) => {
    if (normalize(b.title).includes(q)) return 3;
    if (normalize(b.author).includes(q)) return 2;
    const other = [b.sku, b.translator, b.publisher, ...(b.categories || [])].map(normalize);
    return other.some((f) => f.includes(q)) ? 1 : 0;
  };
  return booksState
    .map((b) => ({ b, s: score(b) }))
    .filter((x) => x.s > 0)
    .sort((x, y) => y.s - x.s || (y.b.listedAt || '').localeCompare(x.b.listedAt || ''))
    .map((x) => x.b);
};

export const relatedBooks = (book, count = 4) => {
  const others = booksState.filter((b) => b.sku !== book.sku);
  const sameAuthor = others.filter((b) => b.author === book.author);
  const sameCat = others.filter((b) => !sameAuthor.includes(b) && b.categories.some((c) => book.categories.includes(c)));
  return [...sameAuthor, ...sameCat].slice(0, count);
};
