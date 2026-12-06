import books from '../../data/books.json';
import { normalize } from './format.js';

// Sách bán qua đơn demo được ghi vào localStorage và phủ lên dữ liệu gốc khi tải trang.
const SOLD_KEY = 'soil-sach:sold';
const readSold = () => {
  try {
    const v = JSON.parse(localStorage.getItem(SOLD_KEY));
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};
const originallyAvailable = new Map(books.map((b) => [b.sku, b.available]));
const applySold = () => {
  const sold = readSold();
  books.forEach((b) => { b.available = originallyAvailable.get(b.sku) && !sold.includes(b.sku); });
};
applySold();

export const markSold = (skus) => {
  localStorage.setItem(SOLD_KEY, JSON.stringify([...new Set([...readSold(), ...skus])]));
  applySold();
};

export const resetSold = () => {
  localStorage.removeItem(SOLD_KEY);
  applySold();
};

export const allBooks = books;

export const bookBySlug = (slug) => books.find((b) => b.slug === slug);
export const bookBySku = (sku) => books.find((b) => b.sku === sku);
export const booksByTitles = (titles) => titles.map((t) => books.find((b) => b.title === t)).filter(Boolean);

export const sortBooks = (list, sort) => {
  const copy = [...list];
  if (sort === 'gia-tang') return copy.sort((a, b) => a.price - b.price);
  if (sort === 'gia-giam') return copy.sort((a, b) => b.price - a.price);
  return copy.sort((a, b) => b.listedAt.localeCompare(a.listedAt));
};

// Tìm theo tên, tác giả, dịch giả, NXB, mã sách. Xếp: khớp tên > tác giả > danh mục/mã.
export const searchBooks = (query) => {
  const q = normalize(query).slice(0, 100);
  if (!q) return [];
  const score = (b) => {
    if (normalize(b.title).includes(q)) return 3;
    if (normalize(b.author).includes(q)) return 2;
    const other = [b.sku, b.translator, b.publisher, ...b.categories].map(normalize);
    return other.some((f) => f.includes(q)) ? 1 : 0;
  };
  return books
    .map((b) => ({ b, s: score(b) }))
    .filter((x) => x.s > 0)
    .sort((x, y) => y.s - x.s || y.b.listedAt.localeCompare(x.b.listedAt))
    .map((x) => x.b);
};

export const relatedBooks = (book, count = 4) => {
  const others = books.filter((b) => b.id !== book.id);
  const sameAuthor = others.filter((b) => b.author === book.author);
  const sameCat = others.filter((b) => !sameAuthor.includes(b) && b.categories.some((c) => book.categories.includes(c)));
  return [...sameAuthor, ...sameCat].slice(0, count);
};
