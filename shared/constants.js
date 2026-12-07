// Hằng số thuần dùng chung cho cả Frontend (src/) và Cloudflare Worker (worker/).

// Phí ship đồng giá toàn quốc – đổi ở đây là đổi cả site.
export const SHIPPING_FEE = 20000;

// Số ngày một cuốn còn mang nhãn "Mới lên kệ".
export const NEW_ARRIVAL_DAYS = 14;

export const POINT_VALUE = 10; // 1 Điểm Xanh = 10đ (100 điểm = 1.000đ)
export const POINT_LIFETIME_MONTHS = 12;
export const POINTS_MAX_RATIO = 0.2; // tối đa 20% tiền sách mỗi đơn
export const REVIEW_LONG_CHARS = 600;
export const POINTS_LONG_CONTENT = 100;
export const POINTS_WITH_IMAGE = 50;
export const POINTS_HELPFUL_VOTE = 5;

export const CATEGORIES = [
  { name: 'Tình cảm', slug: 'tinh-cam', description: 'Những chuyện tình dịu dàng, day dứt và khó quên.' },
  { name: 'Văn học kinh điển', slug: 'van-hoc-kinh-dien', description: 'Những cuốn đã đi cùng người đọc qua nhiều thế hệ.' },
  { name: 'Giả tưởng', slug: 'gia-tuong', description: 'Nơi điều kỳ diệu bước vào đời thường.' },
  { name: 'Văn học Việt Nam', slug: 'van-hoc-viet-nam', description: 'Truyện dài, tản văn của tác giả Việt.' },
  { name: 'Thiếu nhi', slug: 'thieu-nhi', description: 'Sách cho trẻ và tuổi mới lớn.' },
  { name: 'Kỹ năng sống', slug: 'ky-nang-song', description: 'Hiểu mình, hiểu người, học thêm mỗi ngày.' },
];

export const categoryByName = (name) => CATEGORIES.find((c) => c.name === name);
export const categoryBySlug = (slug) => CATEGORIES.find((c) => c.slug === slug);

// Thang tình trạng 4 mức – luôn hiển thị chữ + icon.
export const CONDITIONS = [
  { name: 'Như mới', icon: '●●●●', meaning: 'Gần như không có lỗi đáng kể' },
  { name: 'Tốt', icon: '●●●○', meaning: 'Dấu hiệu sử dụng nhẹ, hơi ố hoặc xước nhẹ' },
  { name: 'Khá', icon: '●●○○', meaning: 'Nhiều dấu hiệu sử dụng nhưng vẫn đọc được' },
  { name: 'Cũ', icon: '●○○○', meaning: 'Lỗi nhìn rõ: ố vàng, gạch chân, trầy bìa' },
];

export const conditionInfo = (name) => CONDITIONS.find((c) => c.name === name);

export const SORT_OPTIONS = [
  { value: 'moi', label: 'Mới lên kệ' },
  { value: 'gia-tang', label: 'Giá tăng dần' },
  { value: 'gia-giam', label: 'Giá giảm dần' },
];

export const PRICE_RANGES = [
  { value: 'duoi-50', label: 'Dưới 50.000đ', test: (p) => p < 50000 },
  { value: '50-100', label: '50.000đ – 100.000đ', test: (p) => p >= 50000 && p <= 100000 },
  { value: 'tren-100', label: 'Trên 100.000đ', test: (p) => p > 100000 },
];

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

export const POST_TYPES = [
  { value: 'cam-nhan', label: 'Cảm nhận' },
  { value: 'hoi-dap', label: 'Hỏi đáp' },
  { value: 'ke-sach', label: 'Kệ sách' },
  { value: 'thong-bao', label: 'Thông báo' }, // chỉ Soil Sách đăng
];
export const WRITABLE_TYPES = POST_TYPES.filter((t) => t.value !== 'thong-bao');
export const typeLabel = (v) => POST_TYPES.find((t) => t.value === v)?.label || v;
// Mục 3.5: tiêu đề chỉ hiện trong feed với Hỏi đáp và Thông báo.
export const showsTitleInFeed = (type) => type === 'hoi-dap' || type === 'thong-bao';

export const LIMITS = {
  title: 120,
  bodyMin: 20,
  bodyMax: 2000,
  images: 4,
  imageMB: 5,
  tags: 3,
  comment: 500,
  commentFold: 300,
};
