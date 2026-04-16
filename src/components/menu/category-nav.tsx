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
    <nav className="sticky top-0 z-10 bg-background border-b border-border overflow-x-auto scrollbar-none">
      <div className="flex gap-2 px-4 py-3 max-w-5xl mx-auto">
        {categories.map((category) => (
          <button
            key={category.id}
            onClick={() => scrollToCategory(category.slug)}
            className={`shrink-0 px-4 py-2 rounded-full text-sm font-medium transition-colors cursor-pointer ${
              activeSlug === category.slug
                ? "bg-gold text-primary font-bold"
                : "bg-card text-muted-foreground hover:bg-gold/20 hover:text-foreground"
            }`}
          >
            {category.name}
          </button>
        ))}
      </div>
    </nav>
  );
}
