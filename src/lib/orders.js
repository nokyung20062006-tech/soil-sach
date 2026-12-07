import { ORDER_STEPS, PAYMENT_METHODS, paymentLabel } from '../../shared/constants.js';
import { isValidPhone, normalizePhone } from '../../shared/rules.js';
import { api } from './api.js';
import { resetSold } from './books.js';

export { ORDER_STEPS, PAYMENT_METHODS, isValidPhone, normalizePhone, paymentLabel };

const STATUS_INDEX = { pending: 0, confirmed: 1, preparing: 2, shipping: 3, completed: 4 };

export function orderStepIndex(status) {
  if (typeof status === 'number' && Number.isInteger(status)) {
    return Math.max(0, Math.min(ORDER_STEPS.length - 1, status));
  }
  return STATUS_INDEX[status] ?? 0;
}

export function orderStatusLabel(order) {
  if (!order) return '';
  if (order.statusKey === 'cancelled' || order.status === 5) return 'Đã hủy';
  if (order.statusKey === 'returned' || order.status === 6) return 'Đã trả hàng';
  if (!order.paymentConfirmed) return 'Đang chờ thanh toán';
  return ORDER_STEPS[orderStepIndex(order.status)]?.name || 'Đã đặt hàng';
}

export async function createOrder({ skus, recipient, payment, paymentConfirmed = false, pointsUsed = 0, agreed = true }) {
  const data = await api('/api/orders', {
    method: 'POST',
    body: { skus, recipient, payment, paymentConfirmed, pointsUsed, agreed },
  });
  return data.order;
}

export async function fetchMyOrders() {
  const data = await api('/api/orders');
  return data.orders || [];
}

export async function fetchOrder(code) {
  const clean = String(code || '').trim().toUpperCase();
  if (!clean) return null;
  const data = await api(`/api/orders/${encodeURIComponent(clean)}`);
  return data.order || null;
}

export async function trackOrder(code, phone) {
  const qs = new URLSearchParams({
    code: String(code || '').trim().toUpperCase(),
    phone: normalizePhone(phone),
  });
  const data = await api(`/api/orders/track?${qs.toString()}`);
  return data.order || null;
}

// ponytail: giữ shim cho nút Footer tới khi T08 nối /api/demo/reset.
export function resetDemoData() {
  ['cart', 'cart-selected', 'users', 'session', 'reviews', 'buyback', 'community', 'orders'].forEach((k) =>
    localStorage.removeItem(`soil-sach:${k}`)
  );
  Object.keys(localStorage)
    .filter((k) => k.startsWith('soil-sach:buyback-draft:'))
    .forEach((k) => localStorage.removeItem(k));
  resetSold();
}
