export interface CartItem {
  productId: string;
  name: string;
  price: number;
  discount: number;
  finalPrice: number;
  qty: number;
  imageUrl: string | null;
}

export interface CartState {
  items: CartItem[];
  subtotal: number;
  discount: number;
  total: number;
}
