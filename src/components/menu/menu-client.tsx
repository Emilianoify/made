"use client";

import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { Search, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import Navbar from "./navbar";
import CategoryNav from "./category-nav";
import CategorySection from "./category-section";
import CartDrawer from "./cart-drawer";
import StoreClosedBanner from "./store-closed-banner";
import SearchBar from "./search-bar";
import { useCart } from "@/hooks/use-cart";
import { formatPrice } from "@/lib/format";
import type { CategoryWithProducts } from "@/types/category";
import type { StoreStatus } from "@/types/hours";
import type { Product } from "@/types/product";

interface MenuClientProps {
  categories: CategoryWithProducts[];
  storeStatus: StoreStatus;
}

export default function MenuClient({
  categories,
  storeStatus,
}: MenuClientProps) {
  // Flatten all products for search — and for restoring a saved cart at the
  // prices this page was just served, which is why it is built before the cart.
  const allProducts = useMemo(
    () => categories.flatMap((c) => c.products),
    [categories]
  );

  const cart = useCart(allProducts);
  const [cartOpen, setCartOpen] = useState(false);

  const handleAddToCart = useCallback(
    (product: Product) => {
      cart.addItem(product);
      toast.success(`${product.name} agregado al carrito`);
    },
    [cart]
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [activeSlug, setActiveSlug] = useState<string | null>(
    categories[0]?.slug ?? null
  );
  const observerRef = useRef<IntersectionObserver | null>(null);

  const filteredProducts = useMemo(() => {
    if (!searchQuery.trim()) return allProducts;
    const query = searchQuery.toLowerCase();
    return allProducts.filter(
      (p) =>
        p.name.toLowerCase().includes(query) ||
        (p.description?.toLowerCase().includes(query) ?? false)
    );
  }, [allProducts, searchQuery]);

  const activeCategories = useMemo(() => {
    if (!searchQuery.trim()) return categories;
    const idsWithProducts = new Set(
      filteredProducts.map((p) => p.categoryId)
    );
    return categories.filter((c) => idsWithProducts.has(c.id));
  }, [categories, filteredProducts, searchQuery]);

  // Intersection observer for active category highlight
  useEffect(() => {
    if (activeCategories.length === 0) return;

    observerRef.current?.disconnect();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const slug = entry.target.id.replace("category-", "");
            setActiveSlug(slug);
            break;
          }
        }
      },
      { rootMargin: "-20% 0px -70% 0px" }
    );

    observerRef.current = observer;

    for (const category of activeCategories) {
      const el = document.getElementById(`category-${category.slug}`);
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [activeCategories]);

  const showOrderBar = cart.totalItems > 0 && !cartOpen;

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar
        totalItems={cart.totalItems}
        onCartOpen={() => setCartOpen(true)}
      />
      <CategoryNav categories={activeCategories} activeSlug={activeSlug} />

      <main
        className={`mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6 ${
          showOrderBar ? "pb-28" : ""
        }`}
      >
        {!storeStatus.isOpen && <StoreClosedBanner status={storeStatus} />}

        <SearchBar value={searchQuery} onChange={setSearchQuery} />

        {activeCategories.map((category) => (
          <CategorySection
            key={category.id}
            category={category}
            products={filteredProducts.filter(
              (p) => p.categoryId === category.id
            )}
            onAddToCart={handleAddToCart}
          />
        ))}

        {filteredProducts.length === 0 && (
          <div className="py-16 text-center text-muted-foreground">
            <Search className="mx-auto mb-4 h-16 w-16 opacity-50" />
            <p className="text-lg">
              No se encontraron productos que coincidan con la búsqueda.
            </p>
          </div>
        )}
      </main>

      {/*
        The order bar. On a phone the cart icon sits at the very top of a long
        scrolling menu, so by the time someone has added three things it is far
        off screen and the running total is invisible. Keeping the total and the
        way forward pinned to the thumb is the difference between a cart that
        gets reviewed and one that gets abandoned.
      */}
      <div
        className={`fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-4px_16px_rgb(43_33_24/0.08)] backdrop-blur transition-transform duration-300 ${
          showOrderBar ? "translate-y-0" : "pointer-events-none translate-y-full"
        }`}
        aria-hidden={!showOrderBar}
      >
        <button
          onClick={() => setCartOpen(true)}
          tabIndex={showOrderBar ? 0 : -1}
          className="mx-auto flex w-full max-w-5xl cursor-pointer items-center justify-between gap-3 rounded-xl bg-gold px-4 py-3.5 font-bold text-accent-foreground transition-colors hover:bg-gold-hover"
        >
          <span className="flex items-center gap-2">
            <ShoppingCart size={20} />
            Ver mi pedido
            <span className="rounded-full bg-accent-foreground/15 px-2 py-0.5 text-sm tabular-nums">
              {cart.totalItems}
            </span>
          </span>
          <span className="text-lg tabular-nums">{formatPrice(cart.total)}</span>
        </button>
      </div>

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart.items}
        subtotal={cart.subtotal}
        discount={cart.discount}
        total={cart.total}
        onUpdateQty={cart.updateQty}
        onRemove={cart.removeItem}
        onClear={cart.clearCart}
        isStoreOpen={storeStatus.isOpen}
      />
    </div>
  );
}
