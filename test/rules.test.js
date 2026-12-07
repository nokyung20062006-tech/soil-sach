import test from 'node:test';
import assert from 'node:assert/strict';
import { CONDITIONS, SHIPPING_FEE } from '../shared/constants.js';
import { contentRuleError, isValidPhone, normalize } from '../shared/rules.js';

test('SHIPPING_FEE giữ nguyên 25.000đ', () => {
  assert.equal(SHIPPING_FEE, 25000);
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
