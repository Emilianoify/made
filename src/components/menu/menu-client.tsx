"use client";

import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { Search } from "lucide-react";
import { toast } from "sonner";
import Navbar from "./navbar";
import CategoryNav from "./category-nav";
import CategorySection from "./category-section";
import CartDrawer from "./cart-drawer";
import StoreClosedBanner from "./store-closed-banner";
import SearchBar from "./search-bar";
import { useCart } from "@/hooks/use-cart";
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
  const cart = useCart();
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

  // Flatten all products for search
  const allProducts = useMemo(
    () => categories.flatMap((c) => c.products),
    [categories]
  );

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

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar
        totalItems={cart.totalItems}
        onCartOpen={() => setCartOpen(true)}
      />
      <CategoryNav categories={activeCategories} activeSlug={activeSlug} />

      <main className="max-w-5xl mx-auto w-full px-4 py-6 flex flex-col gap-6 flex-1">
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
          <div className="text-center text-muted-foreground py-16">
            <Search className="h-16 w-16 mx-auto mb-4 opacity-50" />
            <p className="text-lg">
              No se encontraron productos que coincidan con la búsqueda.
            </p>
          </div>
        )}
      </main>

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
