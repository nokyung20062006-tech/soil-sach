// Yêu cầu bán lại sách (thu mua) lưu trong localStorage – docs/page-specs.md mục 1.5, 1.6.
const KEY = 'soil-sach:buyback';
const DRAFT_KEY = 'soil-sach:buyback-draft';

export const BUYBACK_STATUS = {
  NEW: 'Mới gửi',
  REVIEWING: 'Đang xem xét',
  QUOTED: 'Đã báo giá',
  ACCEPTED: 'Đã chấp nhận',
  REJECTED: 'Từ chối',
  RECEIVED: 'Đã nhận sách',
  DONE: 'Hoàn tất',
  CANCELLED: 'Đã hủy',
};

export const STATUS_HELP = {
  [BUYBACK_STATUS.NEW]: 'Yêu cầu đã được ghi nhận. Bạn chờ Soil Sách xem xét nhé.',
  [BUYBACK_STATUS.REVIEWING]: 'Soil Sách đang kiểm tra thông tin sách.',
  [BUYBACK_STATUS.QUOTED]: 'Đã có đề xuất thu mua. Bạn chấp nhận hoặc từ chối.',
  [BUYBACK_STATUS.ACCEPTED]: 'Bạn gửi sách hoặc mang đến điểm hẹn theo hình thức đã chọn.',
  [BUYBACK_STATUS.REJECTED]: 'Bạn đã từ chối đề xuất. Không cần làm gì thêm.',
  [BUYBACK_STATUS.RECEIVED]: 'Soil Sách đã nhận được sách và đang kiểm tra.',
  [BUYBACK_STATUS.DONE]: 'Đã kiểm tra xong, điểm đã được cộng. Xem điểm trong Tài khoản.',
  [BUYBACK_STATUS.CANCELLED]: 'Yêu cầu đã bị hủy.',
};

export const DELIVERY_METHODS = [
  { value: 'ship', label: 'Gửi qua đơn vị vận chuyển, người gửi tự chịu phí.', tbd: '[TBD: xác nhận phí và đơn vị]' },
  { value: 'meetup', label: 'Mang đến điểm hẹn.', tbd: '[TBD: địa chỉ điểm hẹn và khung giờ]' },
  { value: 'pickup', label: 'Soil Sách nhận lô lớn tại nhà.', disabled: true, note: 'Chưa mở trong bản demo. Vui lòng liên hệ Soil Sách.' },
];
export const deliveryLabel = (v) => DELIVERY_METHODS.find((d) => d.value === v)?.label || v;

const readAll = () => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};
const writeAll = (list) => localStorage.setItem(KEY, JSON.stringify(list));

export const requestsForUser = (userId) => readAll().filter((r) => r.userId === userId).reverse();

export function createRequest(userId, data) {
  const all = readAll();
  const now = new Date().toISOString();
  const req = {
    id: `TM-${String(all.length + 1).padStart(4, '0')}`,
    userId,
    createdAt: now,
    updatedAt: now,
    status: BUYBACK_STATUS.NEW,
    offerPoints: null,
    cancelReason: null,
    ...data,
  };
  writeAll([...all, req]);
  return req;
}

export function updateRequest(id, patch) {
  const all = readAll().map((r) => (r.id === id ? { ...r, ...patch, updatedAt: new Date().toISOString() } : r));
  writeAll(all);
  return all.find((r) => r.id === id);
}

// Nháp lưu theo từng tài khoản.
export const loadDraft = (userId) => {
  try {
    return JSON.parse(localStorage.getItem(`${DRAFT_KEY}:${userId}`));
  } catch {
    return null;
  }
};
export const saveDraft = (userId, data) => localStorage.setItem(`${DRAFT_KEY}:${userId}`, JSON.stringify(data));
export const clearDraft = (userId) => localStorage.removeItem(`${DRAFT_KEY}:${userId}`);
