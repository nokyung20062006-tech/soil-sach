import { NEW_ARRIVAL_DAYS } from './constants.js';

// 55000 → "55.000đ"
export const formatMoney = (n) => `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')}đ`;

// Date → "05/12/2026 14:30" (hoặc chỉ ngày)
export const formatDate = (d, withTime = false) => {
  const date = new Date(d);
  const pad = (x) => String(x).padStart(2, '0');
  const day = `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
  return withTime ? `${day} ${pad(date.getHours())}:${pad(date.getMinutes())}` : day;
};

// Bỏ dấu, chữ thường – dùng cho tìm kiếm ("nha gia kim" khớp "Nhà giả kim").
export const normalize = (s) =>
  (s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();

export const discountPercent = (book) => Math.round((1 - book.price / book.coverPrice) * 100);

export const isNewArrival = (book, now = new Date()) =>
  book.available && (now - new Date(book.listedAt)) / 86400000 <= NEW_ARRIVAL_DAYS;

export const isTbd = (v) => typeof v === 'string' && v.startsWith('[TBD');
