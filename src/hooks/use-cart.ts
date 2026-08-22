"use client";

import {
  useState,
  useCallback,
  useMemo,
  useEffect,
  useSyncExternalStore,
} from "react";
import type { CartItem, CartState } from "@/types/cart";
import type { Product } from "@/types/product";

/** Bumped whenever the stored shape changes, so an old cart is dropped rather than misread. */
const STORAGE_KEY = "made:cart:v1";

/** A cart is a convenience, not a reservation. After this it is stale, not restored. */
const STORAGE_TTL_MS = 24 * 60 * 60 * 1000;

/** No one orders a hundred of anything, and a stored number has to be bounded. */
const MAX_QTY = 99;

/** Shared so an un-restored cart keeps the same identity across renders. */
const EMPTY: CartItem[] = [];

interface StoredCart {
  savedAt: number;
  /** Only the id and the quantity survive; every price is re-read from the catalog. */
  items: Array<{ productId: string; qty: number }>;
}

function computeFinalPrice(price: number, discount: number | null): number {
  if (!discount) return price;
  return price - (price * discount) / 100;
}

function toCartItem(product: Product, qty: number): CartItem {
  return {
    productId: product.id,
    name: product.name,
    price: product.price,
    discount: product.discount ?? 0,
    finalPrice: computeFinalPrice(product.price, product.discount),
    qty,
    imageUrl: product.imageUrl,
  };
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

/**
 * Rebuilds a stored cart against the catalog the page was just served.
 *
 * Prices are deliberately NOT restored from storage. `POST /api/orders`
 * recomputes every amount from the Product table and rejects the whole order
 * with a 409 on any mismatch — so a cart saved before a price change would come
 * back looking fine and then fail at checkout with a message about pricing that
 * the customer can do nothing about. Storing the quantity and re-reading
 * everything else means a restored cart always agrees with the server.
 *
 * A product that has since been deleted or deactivated is simply gone from the
 * catalog, and drops out here.
 */
function reconcile(stored: StoredCart, catalog: Product[]): CartItem[] {
  const byId = new Map(catalog.map((p) => [p.id, p]));
  const items: CartItem[] = [];

  for (const entry of stored.items) {
    const product = byId.get(entry.productId);
    if (!product) continue;

    const qty = Math.min(MAX_QTY, Math.floor(entry.qty));
    if (!Number.isFinite(qty) || qty <= 0) continue;

    items.push(toCartItem(product, qty));
  }

  return items;
}

function readStoredCart(): StoredCart | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      !Array.isArray((parsed as StoredCart).items) ||
      typeof (parsed as StoredCart).savedAt !== "number"
    ) {
      return null;
    }

    const stored = parsed as StoredCart;
    if (Date.now() - stored.savedAt > STORAGE_TTL_MS) return null;

    return stored;
  } catch {
    // Private mode, disabled storage, or a corrupt value. An empty cart is a
    // perfectly good outcome here — never let this break the menu.
    return null;
  }
}

/**
 * Whether this render is running in the browser, after hydration.
 *
 * `useSyncExternalStore` is the supported way to answer that: it returns the
 * server snapshot for the server render AND for the client's hydration pass,
 * then the client snapshot, so React never sees the two disagree. Reading
 * storage in an effect and calling setState would produce the same result via a
 * second render pass React explicitly asks us not to trigger.
 *
 * Nothing ever notifies us — we are the only writer — so the subscribe callback
 * does nothing but hand back a no-op cleanup.
 */
const subscribeToNothing = () => () => {};
const onClient = () => true;
const onServer = () => false;

/**
 * @param catalog every product currently on the menu, used to restore a saved
 * cart at prices the server will agree with.
 */
export function useCart(catalog: Product[]) {
  const hydrated = useSyncExternalStore(
    subscribeToNothing,
    onClient,
    onServer
  );

  // Null means "untouched this visit", and the saved cart shows through. The
  // first edit takes over and storage becomes an output rather than an input.
  const [edited, setEdited] = useState<CartItem[] | null>(null);

  const restoredItems = useMemo(() => {
    if (!hydrated) return EMPTY;
    const stored = readStoredCart();
    return stored ? reconcile(stored, catalog) : EMPTY;
  }, [hydrated, catalog]);

  const items = edited ?? restoredItems;

  useEffect(() => {
    // Only a real edit writes. Restoring a cart must not keep pushing its
    // expiry forward, or an abandoned cart would live indefinitely.
    if (edited === null) return;

    try {
      if (edited.length === 0) {
        window.localStorage.removeItem(STORAGE_KEY);
        return;
      }

      const payload: StoredCart = {
        savedAt: Date.now(),
        items: edited.map((i) => ({ productId: i.productId, qty: i.qty })),
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Storage full or unavailable. The in-memory cart still works; losing
      // persistence is not worth breaking checkout over.
    }
  }, [edited]);

  const mutate = useCallback(
    (fn: (prev: CartItem[]) => CartItem[]) => {
      setEdited((prev) => fn(prev ?? restoredItems));
    },
    [restoredItems]
  );

  const addItem = useCallback(
    (product: Product) => {
      mutate((prev) => {
        const existing = prev.find((i) => i.productId === product.id);
        if (existing) {
          return prev.map((i) =>
            i.productId === product.id
              ? { ...i, qty: Math.min(MAX_QTY, i.qty + 1) }
              : i
          );
        }
        return [...prev, toCartItem(product, 1)];
      });
    },
    [mutate]
  );

  const updateQty = useCallback(
    (productId: string, qty: number) => {
      if (qty <= 0) {
        mutate((prev) => prev.filter((i) => i.productId !== productId));
        return;
      }

      mutate((prev) =>
        prev.map((i) =>
          i.productId === productId ? { ...i, qty: Math.min(MAX_QTY, qty) } : i
        )
      );
    },
    [mutate]
  );

  const removeItem = useCallback(
    (productId: string) => {
      mutate((prev) => prev.filter((i) => i.productId !== productId));
    },
    [mutate]
  );

  const clearCart = useCallback(() => {
    setEdited(EMPTY);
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
