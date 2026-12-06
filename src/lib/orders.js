// Đơn hàng demo lưu trong localStorage – docs/pa.md mục 2.4, 3, 4.
import { markSold, resetSold } from './books.js';

const KEY = 'soil-sach:orders';

export const ORDER_STEPS = [
  { name: 'Đã đặt hàng', note: 'Hệ thống đã ghi nhận đơn.' },
  { name: 'Đã xác nhận', note: 'Soil Sách đã xác nhận đơn.' },
  { name: 'Đang chuẩn bị', note: 'Sách đang được kiểm tra và đóng gói.' },
  { name: 'Đang giao', note: 'Đơn đã được bàn giao cho đơn vị vận chuyển.' },
  { name: 'Giao thành công', note: 'Người nhận đã nhận được đơn.' },
];

export const PAYMENT_METHODS = [
  { value: 'cod', label: 'Thanh toán khi nhận hàng (COD)' },
  { value: 'vietqr', label: 'Chuyển khoản ngân hàng (quét mã VietQR)' },
  { value: 'momo', label: 'Ví MoMo' },
];
export const paymentLabel = (v) => PAYMENT_METHODS.find((m) => m.value === v)?.label || v;

const readAll = () => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};
const writeAll = (orders) => localStorage.setItem(KEY, JSON.stringify(orders));

export const ordersForUser = (userId) => readAll().filter((o) => o.userId === userId).reverse();

export const getOrder = (code) => readAll().find((o) => o.code === code.trim().toUpperCase());

// Chuẩn hóa số điện thoại VN: bỏ khoảng trắng/dấu chấm, +84 → 0.
export const normalizePhone = (p) => (p || '').replace(/[\s.-]/g, '').replace(/^\+84/, '0');
export const isValidPhone = (p) => /^0(3|5|7|8|9)\d{8}$/.test(normalizePhone(p));

// Mã đơn SS-YYYYMMDD-NNN, NNN đếm theo ngày.
const nextCode = (orders, now) => {
  const pad = (x) => String(x).padStart(2, '0');
  const day = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const prefix = `SS-${day}-`;
  const n = orders.filter((o) => o.code.startsWith(prefix)).length + 1;
  return `${prefix}${String(n).padStart(3, '0')}`;
};

// Tạo đơn: kiểm tra sách còn bán, tạo mã, lưu, đánh dấu ĐÃ BÁN. Trả về { order } hoặc { error }.
export function createOrder({ items, recipient, payment, shippingFee, pointsUsed = 0, userId = null }) {
  if (!items.length) return { error: 'Giỏ hàng đang trống.' };
  const sold = items.filter((b) => !b.available);
  if (sold.length) return { error: `Rất tiếc, ${sold.map((b) => `“${b.title}”`).join(', ')} vừa có người nhận mất rồi. Vui lòng xóa khỏi giỏ để tiếp tục.` };

  const orders = readAll();
  const now = new Date();
  const subtotal = items.reduce((s, b) => s + b.price, 0);
  const order = {
    code: nextCode(orders, now),
    userId,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    status: 0, // chỉ số trong ORDER_STEPS
    paymentConfirmed: payment === 'cod',
    recipient: { ...recipient, phone: normalizePhone(recipient.phone) },
    payment,
    items: items.map(({ sku, slug, title, author, condition, price, coverPrice, cover }) => ({ sku, slug, title, author, condition, price, coverPrice, cover })),
    subtotal,
    shippingFee,
    pointsUsed,
    total: subtotal + shippingFee - pointsUsed * 1000,
  };
  writeAll([...orders, order]);
  markSold(order.items.map((i) => i.sku));
  return { order };
}

// Mô phỏng Soil Sách cập nhật trạng thái (bản demo không có trang quản trị).
export function advanceOrder(code) {
  const orders = readAll();
  const o = orders.find((x) => x.code === code);
  if (!o) return null;
  if (!o.paymentConfirmed) o.paymentConfirmed = true;
  else if (o.status < ORDER_STEPS.length - 1) o.status += 1;
  o.updatedAt = new Date().toISOString();
  writeAll(orders);
  return o;
}

// Xóa đơn demo và trả sách về trạng thái ban đầu (dùng khi tập dượt demo).
export function resetDemoData() {
  localStorage.removeItem(KEY);
  ['cart', 'users', 'session', 'reviews', 'buyback', 'community'].forEach((k) => localStorage.removeItem(`soil-sach:${k}`));
  Object.keys(localStorage).filter((k) => k.startsWith('soil-sach:buyback-draft:')).forEach((k) => localStorage.removeItem(k));
  resetSold();
}
