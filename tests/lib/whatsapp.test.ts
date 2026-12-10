import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { RESTAURANT } from "@/constants/restaurant";
import type { CartItem } from "@/types/cart";

// Intl puts a no-break space between the symbol and the amount.
const NBSP = " ";

const item = (overrides: Partial<CartItem> = {}): CartItem => ({
  productId: "p1",
  name: "Milanesa napolitana",
  price: 100,
  discount: 0,
  finalPrice: 100,
  qty: 1,
  imageUrl: null,
  ...overrides,
});

/** The message is what the kitchen actually reads; assert on it, not the URL. */
function messageOf(url: string): string {
  const encoded = url.split("?text=")[1];
  return decodeURIComponent(encoded);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-08-24T15:00:00.000Z")); // 12:00 in Argentina
});

afterEach(() => {
  vi.useRealTimers();
});

describe("buildWhatsAppUrl", () => {
  it("points at the restaurant's number", () => {
    const url = buildWhatsAppUrl([item()], 100, 0, {
      customerName: "Ana",
      orderNumber: 7,
      deliveryType: "PICKUP",
    });

    expect(url.startsWith(`https://wa.me/${RESTAURANT.whatsappNumber.replace(/\D/g, "")}?text=`)).toBe(
      true
    );
  });

  it("percent-encodes the message so newlines survive the URL", () => {
    const url = buildWhatsAppUrl([item()], 100, 0, {
      customerName: "Ana",
      orderNumber: 7,
      deliveryType: "PICKUP",
    });

    expect(url).not.toContain("\n");
    expect(messageOf(url)).toContain("\n");
  });

  it("heads the message with the restaurant name and the order number", () => {
    const message = messageOf(
      buildWhatsAppUrl([item()], 100, 0, {
        customerName: "Ana",
        orderNumber: 42,
        deliveryType: "PICKUP",
      })
    );

    expect(message.split("\n")[0]).toBe(`${RESTAURANT.name} - Pedido #42`);
    // The hour cycle is whatever the customer's own runtime renders for es-AR,
    // so pin the date shape and the fact that a time follows it, nothing more.
    expect(message).toMatch(/^Fecha: \d{2}\/\d{2}\/\d{2} \d{1,2}:\d{2}/m);
  });

  it("heads the message with the configured site name when one is given", () => {
    const message = messageOf(
      buildWhatsAppUrl(
        [item()],
        100,
        0,
        { customerName: "Ana", orderNumber: 42, deliveryType: "PICKUP" },
        "Maade"
      )
    );

    expect(message.split("\n")[0]).toBe("Maade - Pedido #42");
  });

  it("lists each line as (subtotal) unit x qty name", () => {
    const message = messageOf(
      buildWhatsAppUrl(
        [item({ finalPrice: 90, qty: 3, name: "Empanada" })],
        270,
        30,
        { customerName: "Ana", orderNumber: 1, deliveryType: "PICKUP" }
      )
    );

    expect(message).toContain(`($${NBSP}270) $${NBSP}90 x 3 Empanada`);
  });

  it("shows the discount line only when there is a discount", () => {
    const withDiscount = messageOf(
      buildWhatsAppUrl([item()], 90, 10, {
        customerName: "Ana",
        orderNumber: 1,
        deliveryType: "PICKUP",
      })
    );
    const without = messageOf(
      buildWhatsAppUrl([item()], 100, 0, {
        customerName: "Ana",
        orderNumber: 1,
        deliveryType: "PICKUP",
      })
    );

    expect(withDiscount).toContain(`Descuento: -$${NBSP}10`);
    expect(without).not.toContain("Descuento");
  });

  it("states the total as money is written in Argentina, cents only when present", () => {
    const message = messageOf(
      buildWhatsAppUrl([item()], 1234.5, 0, {
        customerName: "Ana",
        orderNumber: 1,
        deliveryType: "PICKUP",
      })
    );

    expect(message).toContain(`Total: $${NBSP}1.234,50`);
  });

  describe("delivery details", () => {
    it("includes address and phone for a delivery", () => {
      const message = messageOf(
        buildWhatsAppUrl([item()], 100, 0, {
          customerName: "Ana",
          orderNumber: 1,
          deliveryType: "DELIVERY",
          address: "Av. Siempre Viva 742",
          phone: "1122334455",
        })
      );

      expect(message).toContain("Entrega: Delivery");
      expect(message).toContain("Dirección: Av. Siempre Viva 742");
      expect(message).toContain("Teléfono: 1122334455");
    });

    it("omits address and phone for a pickup, even when they are supplied", () => {
      const message = messageOf(
        buildWhatsAppUrl([item()], 100, 0, {
          customerName: "Ana",
          orderNumber: 1,
          deliveryType: "PICKUP",
          address: "Av. Siempre Viva 742",
          phone: "1122334455",
        })
      );

      expect(message).toContain("Entrega: Retiro en local");
      expect(message).not.toContain("Dirección");
      expect(message).not.toContain("Teléfono");
    });
  });

  it("sends the order to the configured number, digits only", () => {
    const url = buildWhatsAppUrl(
      [item()],
      100,
      0,
      { customerName: "Ana", orderNumber: 1, deliveryType: "PICKUP" },
      "Maade",
      "+54 9 11 5555-0000"
    );

    expect(url.startsWith("https://wa.me/5491155550000?text=")).toBe(true);
  });

  it("includes the payment method when the customer picked one", () => {
    const message = messageOf(
      buildWhatsAppUrl([item()], 100, 0, {
        customerName: "Ana",
        orderNumber: 1,
        deliveryType: "PICKUP",
        paymentMethod: "Efectivo",
      })
    );

    expect(message).toContain("Pago: Efectivo");
  });

  it("writes a dash rather than an empty field when no name was given", () => {
    const message = messageOf(
      buildWhatsAppUrl([item()], 100, 0, {
        customerName: "",
        orderNumber: 1,
        deliveryType: "PICKUP",
      })
    );

    expect(message).toContain("Nombre: —");
  });

  it("keeps one line per item when the cart has several", () => {
    const message = messageOf(
      buildWhatsAppUrl(
        [
          item({ name: "Milanesa", finalPrice: 100, qty: 1 }),
          item({ productId: "p2", name: "Papas", finalPrice: 50, qty: 2 }),
        ],
        200,
        0,
        { customerName: "Ana", orderNumber: 1, deliveryType: "PICKUP" }
      )
    );

    expect(message).toContain(`($${NBSP}100) $${NBSP}100 x 1 Milanesa`);
    expect(message).toContain(`($${NBSP}100) $${NBSP}50 x 2 Papas`);
  });
});
