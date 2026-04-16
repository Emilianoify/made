"use client";

import type { Category } from "@/types/category";
import type { Product } from "@/types/product";
import ProductCard from "./product-card";

interface CategorySectionProps {
  category: Category;
  products: Product[];
  onAddToCart: (product: Product) => void;
}

export default function CategorySection({
  category,
  products,
  onAddToCart,
}: CategorySectionProps) {
  if (products.length === 0) return null;

  return (
    <section id={`category-${category.slug}`} className="scroll-mt-14">
      <h2 className="text-xl font-bold text-foreground mb-4">
        {category.name}
      </h2>
      <div className="flex flex-col gap-3">
        {products.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            onAddToCart={() => {
              onAddToCart(product);
            }}
          />
        ))}
      </div>
    </section>
  );
}
