import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CONDITIONS,
  POINTS_HELPFUL_VOTE,
  POINTS_LONG_CONTENT,
  POINTS_WITH_IMAGE,
  POINT_VALUE,
  REVIEW_LONG_CHARS,
  SHIPPING_FEE,
} from '../shared/constants.js';
import {
  calcContentPoints,
  contentRuleError,
  formatMoney,
  formatPoints,
  isValidPhone,
  normalize,
} from '../shared/rules.js';

test('SHIPPING_FEE là 20.000đ và các hằng số Điểm Xanh v2', () => {
  assert.equal(SHIPPING_FEE, 20000);
  assert.equal(POINT_VALUE, 10);
  assert.equal(REVIEW_LONG_CHARS, 600);
  assert.equal(POINTS_LONG_CONTENT, 100);
  assert.equal(POINTS_WITH_IMAGE, 50);
  assert.equal(POINTS_HELPFUL_VOTE, 5);
});

test('calcContentPoints tính 0/50/100/150 đúng mốc 20, 600, 601 ký tự và formatPoints', () => {
  const s20 = 'a'.repeat(20);
  const s600 = 'a'.repeat(600);
  const s601 = 'a'.repeat(601);

  assert.equal(calcContentPoints(s20, []), 0);
  assert.equal(calcContentPoints(s600, []), 0);
  assert.equal(calcContentPoints(`  ${s600}  `, []), 0);
  assert.equal(calcContentPoints(s601, []), 100);

  assert.equal(calcContentPoints(s20, ['img.jpg']), 50);
  assert.equal(calcContentPoints(s600, ['img.jpg']), 50);
  assert.equal(calcContentPoints(s601, ['img.jpg']), 150);

  assert.equal(formatPoints(0), '0');
  assert.equal(formatPoints(150), '150');
  assert.equal(formatPoints(3000), '3.000');
  assert.equal(formatPoints(-1200), '-1.200');
  assert.equal(formatMoney(55000), '55.000đ');
  assert.equal(formatMoney(-5000), '-5.000đ');
});

test('isValidPhone kiểm tra đúng SĐT Việt Nam và chuẩn hóa +84/khoảng trắng', () => {
  assert.equal(isValidPhone('0912345678'), true);
  assert.equal(isValidPhone('+84 912.345-678'), true);
  assert.equal(isValidPhone('0387654321'), true);
  assert.equal(isValidPhone('0241234567'), false);
  assert.equal(isValidPhone('091234567'), false);
  assert.equal(isValidPhone(''), false);
});

test('contentRuleError chặn SĐT và liên kết ngoài, cho phép nội dung sạch', () => {
  assert.notEqual(contentRuleError('Liên hệ 0912 345 678 nhé'), '');
  assert.notEqual(contentRuleError('Gọi +84912345678'), '');
  assert.notEqual(contentRuleError('Xem tại https://example.com'), '');
  assert.notEqual(contentRuleError('Ghé shop sachcu.vn nha'), '');
  assert.equal(contentRuleError('Cuốn Nhà giả kim đọc rất nhẹ nhàng, giấy hơi ố vàng nhẹ.'), '');
});

test('normalize bỏ dấu tiếng Việt, xử lý đ/Đ và chữ thường', () => {
  assert.equal(normalize('Nhà Giả Kim'), 'nha gia kim');
  assert.equal(normalize('Đất Rừng Phương Nam'), 'dat rung phuong nam');
  assert.equal(normalize('  Kiêu hãnh và định kiến  '), 'kieu hanh va dinh kien');
  assert.equal(normalize(''), '');
});

test('CONDITIONS giữ đúng thứ tự và mô tả Khá/Cũ đã đồng bộ', () => {
  assert.deepEqual(CONDITIONS.map((c) => c.name), ['Như mới', 'Tốt', 'Khá', 'Cũ']);
  assert.equal(CONDITIONS.find((c) => c.name === 'Khá')?.meaning, 'Nhiều dấu hiệu sử dụng nhưng vẫn đọc được');
  assert.equal(CONDITIONS.find((c) => c.name === 'Cũ')?.meaning, 'Lỗi nhìn rõ: ố vàng, gạch chân, trầy bìa');
});
