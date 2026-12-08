// Hàm định dạng, chuẩn hóa và luật kiểm tra dữ liệu thuần dùng chung cho src/ và worker/.
import {
  NEW_ARRIVAL_DAYS,
  POINTS_LONG_CONTENT,
  POINTS_WITH_IMAGE,
  REVIEW_LONG_CHARS,
} from './constants.js';

// 3000 → "3.000"
export const formatPoints = (n) => Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');

// 55000 → "55.000đ"
export const formatMoney = (n) => `${formatPoints(n)}đ`;

export const calcContentPoints = (body, images = []) => {
  const len = typeof body === 'string' ? body.trim().length : 0;
  const hasImg = Array.isArray(images) && images.length > 0;
  return (len > REVIEW_LONG_CHARS ? POINTS_LONG_CONTENT : 0) + (hasImg ? POINTS_WITH_IMAGE : 0);
};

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
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();

export const slugify = (s) =>
  normalize(s)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120)
    .replace(/-+$/g, '');

export const discountPercent = (book) => Math.round((1 - book.price / book.coverPrice) * 100);

export const isNewArrival = (book, now = new Date()) =>
  book.available && (now - new Date(book.listedAt)) / 86400000 <= NEW_ARRIVAL_DAYS;

export const isTbd = (v) => typeof v === 'string' && v.startsWith('[TBD');

// Chuẩn hóa số điện thoại VN: bỏ khoảng trắng/dấu chấm/gạch ngang, +84 → 0.
export const normalizePhone = (p) => (p || '').replace(/[\s.-]/g, '').replace(/^\+84/, '0');
export const isValidPhone = (p) => /^0(3|5|7|8|9)\d{8}$/.test(normalizePhone(p));

// Kiểm tra nội dung cộng đồng (mục 3.7, 3.8): chặn SĐT và liên kết ngoài.
const PHONE_RE = /(\+84|0)[\s.-]?\d(?:[\s.-]?\d){8}/;
const LINK_RE = /(https?:\/\/|www\.)|\b[a-z0-9-]+\.(com|vn|net|org|io)\b/i;
export const contentRuleError = (text) =>
  (PHONE_RE.test(text) || LINK_RE.test(text)
    ? 'Theo quy định cộng đồng, nội dung không được chứa số điện thoại hoặc liên kết ngoài.'
    : '');

export const parseTags = (raw) => raw.split(/[\s,]+/).filter(Boolean).map((t) => t.toLowerCase());

export const byAvailable = (a, b) => Number(Boolean(b?.available)) - Number(Boolean(a?.available));

// Đẩy sách đã bán xuống cuối, giữ thứ tự theo tiêu chí sort trong từng nhóm.
export const sortBooks = (list, sort) => {
  const cmp = sort === 'gia-tang'
    ? (a, b) => a.price - b.price
    : sort === 'gia-giam'
      ? (a, b) => b.price - a.price
      : (a, b) => (b.listedAt || '').localeCompare(a.listedAt || '');
  return [...list].sort((a, b) => byAvailable(a, b) || cmp(a, b));
};

// Tìm theo tên, tác giả, dịch giả, NXB, mã sách. Xếp: còn hàng > đã bán, rồi khớp tên > tác giả > danh mục/mã > mới nhất.
export const searchBooksInList = (list, query) => {
  const q = normalize(query).slice(0, 100);
  if (!q) return [];
  const score = (b) => {
    if (normalize(b.title).includes(q)) return 3;
    if (normalize(b.author).includes(q)) return 2;
    const other = [b.sku, b.translator, b.publisher, ...(b.categories || [])].map(normalize);
    return other.some((f) => f.includes(q)) ? 1 : 0;
  };
  return list
    .map((b) => ({ b, s: score(b) }))
    .filter((x) => x.s > 0)
    .sort((x, y) => byAvailable(x.b, y.b) || y.s - x.s || (y.b.listedAt || '').localeCompare(x.b.listedAt || ''))
    .map((x) => x.b);
};
