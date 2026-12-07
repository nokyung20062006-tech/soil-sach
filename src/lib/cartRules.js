// Pure helpers cho chọn sách trong giỏ hàng và tách luồng Mua ngay (chạy được trực tiếp trong node --test).

export function getSelectedCartItems(items, selectedSkus) {
  const selectedSet = new Set(selectedSkus || []);
  return (items || []).filter((b) => b.available && selectedSet.has(b.sku));
}

export function removeSkusFromList(skus, purchasedSkus) {
  const purchasedSet = new Set(purchasedSkus || []);
  return (skus || []).filter((s) => !purchasedSet.has(s));
}

export function resolveCheckoutBooks({ books, cartItems, selectedCartItems, buyNowSku }) {
  if (buyNowSku) {
    const target = (books || []).find((b) => b.sku === buyNowSku) || null;
    return {
      mode: 'buy-now',
      targetBook: target,
      items: target ? [target] : [],
      available: target?.available ? [target] : [],
    };
  }
  return {
    mode: 'cart',
    targetBook: null,
    items: cartItems || [],
    available: selectedCartItems || [],
  };
}
