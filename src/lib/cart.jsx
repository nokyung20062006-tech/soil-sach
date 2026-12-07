import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useBooks } from './books.js';
import { getSelectedCartItems, removeSkusFromList } from './cartRules.js';

// Giỏ hàng: lưu danh sách mã sách (SKU) và lựa chọn thanh toán trong localStorage, kiểm tra còn/hết live từ useBooks().
const KEY = 'soil-sach:cart';
const SELECTED_KEY = 'soil-sach:cart-selected';
const CartContext = createContext(null);

const load = () => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

const loadSelected = (initialSkus) => {
  try {
    const raw = localStorage.getItem(SELECTED_KEY);
    if (raw === null) return [...initialSkus];
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v : [];
  } catch {
    return [...initialSkus];
  }
};

export function CartProvider({ children }) {
  const [skus, setSkus] = useState(load);
  const [selectedSkus, setSelectedSkus] = useState(() => loadSelected(skus));
  const books = useBooks();

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(skus));
  }, [skus]);

  useEffect(() => {
    localStorage.setItem(SELECTED_KEY, JSON.stringify(selectedSkus));
  }, [selectedSkus]);

  // Trả về 'added' | 'exists' | 'sold'
  const add = useCallback((book) => {
    if (!book.available) return 'sold';
    setSelectedSkus((cur) => (cur.includes(book.sku) ? cur : [...cur, book.sku]));
    if (skus.includes(book.sku)) return 'exists';
    setSkus((cur) => (cur.includes(book.sku) ? cur : [...cur, book.sku]));
    return 'added';
  }, [skus]);

  const removeMany = useCallback((skuList) => {
    if (!skuList?.length) return;
    setSkus((cur) => removeSkusFromList(cur, skuList));
    setSelectedSkus((cur) => removeSkusFromList(cur, skuList));
  }, []);

  const remove = useCallback((sku) => removeMany([sku]), [removeMany]);

  const clear = useCallback(() => {
    setSkus([]);
    setSelectedSkus([]);
  }, []);

  const toggleSelect = useCallback((sku) => {
    setSelectedSkus((cur) => (cur.includes(sku) ? cur.filter((s) => s !== sku) : [...cur, sku]));
  }, []);

  const value = useMemo(() => {
    const bySku = new Map(books.map((b) => [b.sku, b]));
    const items = skus.map((sku) => bySku.get(sku)).filter(Boolean);
    const soldItems = items.filter((b) => !b.available);
    const availableItems = items.filter((b) => b.available);
    const availableCount = availableItems.length;
    const selectedItems = getSelectedCartItems(items, selectedSkus);
    const selectedSet = new Set(selectedItems.map((b) => b.sku));
    const selectedCount = selectedItems.length;
    const selectedSubtotal = selectedItems.reduce((sum, b) => sum + b.price, 0);
    const subtotal = availableItems.reduce((sum, b) => sum + b.price, 0);
    const allAvailableSelected = availableCount > 0 && availableItems.every((b) => selectedSet.has(b.sku));

    const toggleSelectAll = () => {
      if (!availableCount) return;
      const availSkus = availableItems.map((b) => b.sku);
      setSelectedSkus((cur) => (allAvailableSelected ? removeSkusFromList(cur, availSkus) : Array.from(new Set([...cur, ...availSkus]))));
    };

    const removeSold = () => removeMany(soldItems.map((b) => b.sku));

    return {
      items,
      soldItems,
      hasSold: soldItems.length > 0,
      count: items.length,
      subtotal,
      selectedItems,
      selectedCount,
      selectedSubtotal,
      availableCount,
      allAvailableSelected,
      isSelected: (sku) => selectedSet.has(sku),
      toggleSelect,
      toggleSelectAll,
      add,
      remove,
      removeMany,
      removeSold,
      clear,
      has: (sku) => skus.includes(sku),
    };
  }, [skus, selectedSkus, books, add, remove, removeMany, clear, toggleSelect]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
