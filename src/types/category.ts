export interface Category {
  id: string;
  name: string;
  slug: string;
  order: number;
  active: boolean;
  createdAt: string;
}

export interface CategoryWithProducts extends Category {
  products: Product[];
}

// Avoid circular — import at usage site if needed
import type { Product } from "./product";
