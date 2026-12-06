import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useBooks } from './books.js';

// Giỏ hàng: lưu danh sách mã sách (SKU) trong localStorage, kiểm tra trạng thái còn/hết live từ useBooks().
const KEY = 'soil-sach:cart';
const CartContext = createContext(null);

const load = () => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

export function CartProvider({ children }) {
  const [skus, setSkus] = useState(load);
  const books = useBooks();

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(skus));
  }, [skus]);

  // Trả về 'added' | 'exists' | 'sold'
  const add = useCallback((book) => {
    if (!book.available) return 'sold';
    if (skus.includes(book.sku)) return 'exists';
    setSkus((cur) => (cur.includes(book.sku) ? cur : [...cur, book.sku]));
    return 'added';
  }, [skus]);

  const remove = useCallback((sku) => setSkus((cur) => cur.filter((s) => s !== sku)), []);
  const clear = useCallback(() => setSkus([]), []);

  const value = useMemo(() => {
    const bySku = new Map(books.map((b) => [b.sku, b]));
    const items = skus.map((sku) => bySku.get(sku)).filter(Boolean);
    const soldItems = items.filter((b) => !b.available);
    const subtotal = items.filter((b) => b.available).reduce((sum, b) => sum + b.price, 0);
    const removeSold = () => {
      const soldSet = new Set(soldItems.map((b) => b.sku));
      if (soldSet.size) setSkus((cur) => cur.filter((s) => !soldSet.has(s)));
    };
    return {
      items,
      soldItems,
      hasSold: soldItems.length > 0,
      count: items.length,
      subtotal,
      add,
      remove,
      removeSold,
      clear,
      has: (sku) => skus.includes(sku),
    };
  }, [skus, books, add, remove, clear]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
