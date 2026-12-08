import { useSyncExternalStore } from 'react';
import seedBooks from '../../data/books.json';
import { searchBooksInList, sortBooks } from '../../shared/rules.js';
import { api } from './api.js';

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

export { sortBooks };

// Tìm theo tên, tác giả, dịch giả, NXB, mã sách. Xếp: còn hàng > đã bán, rồi khớp tên > tác giả > danh mục/mã.
export const searchBooks = (query) => searchBooksInList(booksState, query);

export const relatedBooks = (book, count = 4) => {
  const others = booksState.filter((b) => b.sku !== book.sku);
  const sameAuthor = others.filter((b) => b.author === book.author);
  const sameCat = others.filter((b) => !sameAuthor.includes(b) && b.categories.some((c) => book.categories.includes(c)));
  return [...sameAuthor, ...sameCat].slice(0, count);
};
