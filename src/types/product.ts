export interface Product {
  id: string;
  categoryId: string;
  name: string;
  description: string | null;
  price: number;
  discount: number | null;
  imageUrl: string | null;
  imagePublicId: string | null;
  active: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
}
