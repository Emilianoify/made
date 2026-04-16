"use client";

import { useState, useCallback, useMemo } from "react";
import type { CartItem, CartState } from "@/types/cart";
import type { Product } from "@/types/product";

function computeFinalPrice(price: number, discount: number | null): number {
  if (!discount) return price;
  return price - (price * discount) / 100;
}

function computeCartTotals(items: CartItem[]): Omit<CartState, "items"> {
  let subtotal = 0;
  let discount = 0;

  for (const item of items) {
    subtotal += item.price * item.qty;
    discount += (item.price - item.finalPrice) * item.qty;
  }

  return {
    subtotal: Math.round(subtotal * 100) / 100,
    discount: Math.round(discount * 100) / 100,
    total: Math.round((subtotal - discount) * 100) / 100,
  };
}

export function useCart() {
  const [items, setItems] = useState<CartItem[]>([]);

  const addItem = useCallback((product: Product) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        return prev.map((i) =>
          i.productId === product.id ? { ...i, qty: i.qty + 1 } : i
        );
      }
      const finalPrice = computeFinalPrice(product.price, product.discount);
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          price: product.price,
          discount: product.discount ?? 0,
          finalPrice,
          qty: 1,
          imageUrl: product.imageUrl,
        },
      ];
    });
  }, []);

  const updateQty = useCallback((productId: string, qty: number) => {
    if (qty <= 0) {
      setItems((prev) => prev.filter((i) => i.productId !== productId));
    } else {
      setItems((prev) =>
        prev.map((i) => (i.productId === productId ? { ...i, qty } : i))
      );
    }
  }, []);

  const removeItem = useCallback((productId: string) => {
    setItems((prev) => prev.filter((i) => i.productId !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const totals = useMemo(() => computeCartTotals(items), [items]);
  const totalItems = useMemo(
    () => items.reduce((sum, i) => sum + i.qty, 0),
    [items]
  );

  return {
    items,
    ...totals,
    totalItems,
    addItem,
    updateQty,
    removeItem,
    clearCart,
  };
}
