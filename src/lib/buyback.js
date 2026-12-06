import { BUYBACK_STATUS } from '../../shared/constants.js';
import { api } from './api.js';

export { BUYBACK_STATUS };

const DRAFT_KEY = 'soil-sach:buyback-draft';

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

export async function fetchBuybacks() {
  const data = await api('/api/buybacks');
  return data.requests || [];
}

export async function createBuyback(payload) {
  const data = await api('/api/buybacks', { method: 'POST', body: payload });
  return data.request;
}

export async function actBuyback(id, action, cancelReason) {
  const data = await api(`/api/buybacks/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: cancelReason ? { action, cancelReason } : { action },
  });
  return data.request;
}

export async function uploadBuybackPhoto(file) {
  const fd = new FormData();
  fd.append('scope', 'buybacks');
  fd.append('file', file);
  const data = await api('/api/uploads', { method: 'POST', body: fd });
  return data.url;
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
