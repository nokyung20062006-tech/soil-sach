import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getSelectedCartItems,
  removeSkusFromList,
  resolveCheckoutBooks,
} from '../src/lib/cartRules.js';

const BOOK_A = { sku: 'SS-001', title: 'Nhà giả kim', price: 45000, available: true };
const BOOK_B = { sku: 'SS-002', title: 'Đất rừng phương Nam', price: 60000, available: true };
const BOOK_SOLD = { sku: 'SS-003', title: 'Số đỏ', price: 50000, available: false };

test('getSelectedCartItems chỉ trả về sách còn hàng và được tick chọn', () => {
  const items = [BOOK_A, BOOK_B, BOOK_SOLD];
  const selected = getSelectedCartItems(items, ['SS-001', 'SS-003']);
  assert.deepEqual(selected, [BOOK_A]);
  assert.equal(selected.some((b) => b.sku === 'SS-003'), false);
  assert.equal(selected.some((b) => b.sku === 'SS-002'), false);
});

test('removeSkusFromList chỉ xóa các SKU đã mua, giữ nguyên sách chưa chọn', () => {
  const remaining = removeSkusFromList(['SS-001', 'SS-002', 'SS-003'], ['SS-001']);
  assert.deepEqual(remaining, ['SS-002', 'SS-003']);
});

test('resolveCheckoutBooks tách riêng luồng Mua ngay khỏi giỏ hàng và chặn sách đã bán', () => {
  const books = [BOOK_A, BOOK_B, BOOK_SOLD];
  const cartItems = [BOOK_B];
  const selectedCartItems = [BOOK_B];

  // Bấm Mua ngay cuốn A khi giỏ đang có cuốn B -> chỉ có duy nhất cuốn A
  const buyNowRes = resolveCheckoutBooks({
    books,
    cartItems,
    selectedCartItems,
    buyNowSku: 'SS-001',
  });
  assert.equal(buyNowRes.mode, 'buy-now');
  assert.equal(buyNowRes.targetBook, BOOK_A);
  assert.deepEqual(buyNowRes.available, [BOOK_A]);

  // Mua ngay cuốn đã bán -> available rỗng
  const soldRes = resolveCheckoutBooks({
    books,
    cartItems,
    selectedCartItems,
    buyNowSku: 'SS-003',
  });
  assert.equal(soldRes.mode, 'buy-now');
  assert.equal(soldRes.targetBook, BOOK_SOLD);
  assert.deepEqual(soldRes.available, []);

  // Thanh toán từ giỏ hàng -> dùng selectedCartItems
  const cartRes = resolveCheckoutBooks({
    books,
    cartItems,
    selectedCartItems,
    buyNowSku: '',
  });
  assert.equal(cartRes.mode, 'cart');
  assert.equal(cartRes.targetBook, null);
  assert.deepEqual(cartRes.available, [BOOK_B]);
});
