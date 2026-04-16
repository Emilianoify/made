import { RESTAURANT } from "@/constants/restaurant";
import type { CartItem } from "@/types/cart";

export interface CheckoutData {
  customerName: string;
  orderNumber: number;
  deliveryType: "DELIVERY" | "PICKUP";
  address?: string;
  phone?: string;
  paymentMethod?: string;
  scheduledTime?: string;
}

function formatCartItem(item: CartItem): string {
  const subtotal = item.finalPrice * item.qty;
  return `($${subtotal.toFixed(2)}) $${item.finalPrice.toFixed(2)} x ${item.qty} ${item.name}`;
}

export function buildWhatsAppUrl(
  items: CartItem[],
  total: number,
  discount: number,
  checkout: CheckoutData
): string {
  const itemLines = items.map(formatCartItem).join("\n");

  const now = new Date();
  const dateStr = now.toLocaleDateString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
  });
  const timeStr = now.toLocaleTimeString("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const deliveryLabel =
    checkout.deliveryType === "DELIVERY" ? "Delivery" : "Retiro en local";

  const lines = [
    `${RESTAURANT.name} - Pedido #${checkout.orderNumber}`,
    `Fecha: ${dateStr} ${timeStr}`,
    "",
    `Nombre: ${checkout.customerName || "—"}`,
    `Entrega: ${deliveryLabel}`,
  ];

  if (checkout.deliveryType === "DELIVERY") {
    if (checkout.address) lines.push(`Dirección: ${checkout.address}`);
    if (checkout.phone) lines.push(`Teléfono: ${checkout.phone}`);
  }

  if (checkout.scheduledTime) {
    lines.push(`Horario: ${checkout.scheduledTime}`);
  }

  lines.push("");
  lines.push("• Detalle del pedido");
  lines.push("");
  lines.push(itemLines);
  lines.push("");

  if (discount > 0) {
    lines.push(`Descuento: -$${discount.toFixed(2)}`);
  }

  lines.push(`Total: $${total.toFixed(2)}`);

  if (checkout.paymentMethod) {
    lines.push(`Pago: ${checkout.paymentMethod}`);
  }

  const message = lines.join("\n");
  const encoded = encodeURIComponent(message);
  return `https://wa.me/${RESTAURANT.whatsappNumber}?text=${encoded}`;
}
