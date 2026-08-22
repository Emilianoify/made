"use client";

import type { Category } from "@/types/category";

interface CategoryNavProps {
  categories: Category[];
  activeSlug: string | null;
}

export default function CategoryNav({
  categories,
  activeSlug,
}: CategoryNavProps) {
  function scrollToCategory(slug: string) {
    const section = document.getElementById(`category-${slug}`);
    if (section) {
      section.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  return (
    <nav
      aria-label="Categorías del menú"
      className="scrollbar-none sticky top-0 z-10 overflow-x-auto border-b border-border bg-background/95 backdrop-blur"
    >
      <div className="mx-auto flex max-w-5xl gap-2 px-4 py-3">
        {categories.map((category) => {
          const isActive = activeSlug === category.slug;

          return (
            <button
              key={category.id}
              onClick={() => scrollToCategory(category.slug)}
              aria-current={isActive ? "true" : undefined}
              className={`shrink-0 cursor-pointer rounded-full px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/40 ${
                isActive
                  ? "bg-gold text-accent-foreground"
                  : "bg-card text-muted-foreground hover:bg-gold-soft hover:text-foreground"
              }`}
            >
              {category.name}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
