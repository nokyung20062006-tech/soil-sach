// Nguồn: docs/product.md mục 2 và mục 5.

// Phí ship đồng giá. [TBD: chốt phí ship chính thức] – đổi ở đây là đổi cả site.
export const SHIPPING_FEE = 25000;

// Số ngày một cuốn còn mang nhãn "Mới lên kệ".
export const NEW_ARRIVAL_DAYS = 14;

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
  { name: 'Khá', icon: '●●○○', meaning: 'Lỗi nhìn rõ: ố vàng, gạch chân, trầy bìa' },
  { name: 'Cũ', icon: '●○○○', meaning: 'Nhiều dấu hiệu sử dụng nhưng vẫn đọc được' },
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
