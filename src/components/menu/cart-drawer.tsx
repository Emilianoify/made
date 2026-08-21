"use client";

import { useState, useEffect } from "react";
import { X } from "lucide-react";
import { z } from "zod";
import CartItemRow from "./cart-item-row";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { ERROR_MESSAGES } from "@/constants/error";
import type { CartItem } from "@/types/cart";
import type { PaymentMethod } from "@/types/payment-method";
import type { OrderItem as OrderItemDTO } from "@/types/order";

// ─── Schemas ────────────────────────────────────────────

const baseSchema = z.object({
  deliveryType: z.enum(["DELIVERY", "PICKUP"]),
  customerName: z.string().min(1, "Nombre requerido"),
  paymentMethod: z.string().min(1, "Seleccioná un medio de pago"),
  scheduledTime: z.string().optional(),
});

const deliverySchema = baseSchema.extend({
  deliveryType: z.literal("DELIVERY"),
  address: z.string().min(1, "Dirección requerida"),
  phone: z.string().min(1, "Teléfono requerido"),
});

const pickupSchema = baseSchema.extend({
  deliveryType: z.literal("PICKUP"),
  address: z.string().optional(),
  phone: z.string().optional(),
});

const checkoutSchema = z.discriminatedUnion("deliveryType", [
  deliverySchema,
  pickupSchema,
]);

type CheckoutForm = z.infer<typeof checkoutSchema>;
type FormErrors = Partial<Record<keyof CheckoutForm, string>>;

// ─── Props ───────────────────────────────────────────────

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  subtotal: number;
  discount: number;
  total: number;
  onUpdateQty: (productId: string, qty: number) => void;
  onRemove: (productId: string) => void;
  onClear: () => void;
  isStoreOpen: boolean;
}

// ─── Component ──────────────────────────────────────────

export default function CartDrawer({
  open,
  onClose,
  items,
  subtotal,
  discount,
  total,
  onUpdateQty,
  onRemove,
  onClear,
  isStoreOpen,
}: CartDrawerProps) {
  const [deliveryType, setDeliveryType] = useState<"DELIVERY" | "PICKUP">("DELIVERY");
  const [customerName, setCustomerName] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [scheduledTime, setScheduledTime] = useState("");
  const [paymentMethodId, setPaymentMethodId] = useState("");
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch("/api/payment-methods")
      .then((r) => r.json())
      .then((data) => {
        if (data.success) {
          setPaymentMethods(
            (data.data as PaymentMethod[]).filter((m) => m.active)
          );
        }
      })
      .catch(() => {});
  }, []);

  function validate(): CheckoutForm | null {
    const raw = {
      deliveryType,
      customerName: customerName.trim(),
      address: address.trim(),
      phone: phone.trim(),
      scheduledTime: scheduledTime.trim() || undefined,
      paymentMethod: paymentMethodId,
    };

    const result = checkoutSchema.safeParse(raw);

    if (!result.success) {
      const fieldErrors: FormErrors = {};
      for (const issue of result.error.issues) {
        const field = issue.path[0] as keyof CheckoutForm;
        if (!fieldErrors[field]) fieldErrors[field] = issue.message;
      }
      setErrors(fieldErrors);
      return null;
    }

    setErrors({});
    return result.data;
  }

  async function handleCheckout() {
    const form = validate();
    if (!form) return;

    // Open the target tab synchronously, while the click gesture is still
    // trusted. WebKit/iOS Safari blocks window.open once an await has run, so
    // opening it after the fetch silently drops the WhatsApp handoff even
    // though the order was already persisted.
    const whatsappTab = window.open("", "_blank");
    if (whatsappTab) whatsappTab.opener = null;

    setSubmitting(true);

    try {
      const orderItems = items.map((i) => ({
        productId: i.productId,
        name: i.name,
        price: i.price,
        discount: i.discount,
        finalPrice: i.finalPrice,
        qty: i.qty,
      }));

      const selectedMethod = paymentMethods.find((m) => m.id === paymentMethodId);

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: orderItems,
          subtotal,
          discount,
          total,
          customerName: form.customerName,
        }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.success) {
        whatsappTab?.close();
        // A 429 from the API carries its own message; the status-based fallback
        // only covers a non-envelope response (e.g. a reverse-proxy rate limit).
        alert(
          data?.error ??
            (res.status === 429
              ? ERROR_MESSAGES.TOO_MANY_ORDERS
              : ERROR_MESSAGES.ORDER_CREATE_ERROR)
        );
        return;
      }

      // Use the server-recomputed order (authoritative pricing) for the
      // WhatsApp message instead of local cart state, so the message the
      // kitchen receives always matches what was persisted in the database.
      const confirmedItems: CartItem[] = data.data.items.map(
        (i: OrderItemDTO) => ({
          productId: i.productId,
          name: i.name,
          price: i.price,
          discount: i.discount,
          finalPrice: i.finalPrice,
          qty: i.qty,
          imageUrl: null,
        })
      );

      const url = buildWhatsAppUrl(confirmedItems, data.data.total, data.data.discount, {
        customerName: form.customerName,
        orderNumber: data.data.orderNumber,
        deliveryType: form.deliveryType,
        address: form.deliveryType === "DELIVERY" ? form.address : undefined,
        phone: form.deliveryType === "DELIVERY" ? form.phone : undefined,
        paymentMethod: selectedMethod?.name,
        scheduledTime: form.scheduledTime,
      });

      if (whatsappTab) {
        whatsappTab.location.href = url;
      } else {
        // Popup was blocked outright: fall back to navigating this tab.
        window.location.href = url;
      }

      onClear();
      resetForm();
      onClose();
    } catch {
      whatsappTab?.close();
      alert(ERROR_MESSAGES.CONNECTION_ERROR_RETRY);
    } finally {
      setSubmitting(false);
    }
  }

  function resetForm() {
    setCustomerName("");
    setAddress("");
    setPhone("");
    setScheduledTime("");
    setPaymentMethodId("");
    setErrors({});
    setDeliveryType("DELIVERY");
  }

  const inputClass = (field: keyof FormErrors) =>
    `border rounded-lg px-3 py-2 bg-background text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-gold w-full ${
      errors[field] ? "border-destructive" : "border-border"
    }`;

  return (
    <>
      {open && (
        <div className="fixed inset-0 bg-black/40 z-40" onClick={onClose} />
      )}

      <div
        className={`fixed top-0 right-0 h-full w-full max-w-md bg-background z-50 shadow-xl transform transition-transform duration-300 ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-border">
            <h2 className="text-lg font-bold text-foreground">Tu pedido</h2>
            <button
              onClick={onClose}
              className="text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              aria-label="Cerrar carrito"
            >
              <X size={24} />
            </button>
          </div>

          {/* Items + form */}
          <div className="flex-1 overflow-y-auto px-4 py-2">
            {items.length === 0 ? (
              <p className="text-muted-foreground text-center mt-12">
                Tu carrito está vacío
              </p>
            ) : (
              <>
                <div className="flex flex-col">
                  {items.map((item) => (
                    <CartItemRow
                      key={item.productId}
                      item={item}
                      onUpdateQty={onUpdateQty}
                      onRemove={onRemove}
                    />
                  ))}
                </div>

                {/* ── Tipo de entrega ── */}
                <div className="mt-5 flex gap-2">
                  <button
                    type="button"
                    onClick={() => { setDeliveryType("DELIVERY"); setErrors({}); }}
                    className={`flex-1 py-2 rounded-lg text-sm font-medium border transition-colors cursor-pointer ${
                      deliveryType === "DELIVERY"
                        ? "bg-gold text-white border-gold"
                        : "border-border text-muted-foreground hover:border-gold hover:text-foreground"
                    }`}
                  >
                    Delivery
                  </button>
                  <button
                    type="button"
                    onClick={() => { setDeliveryType("PICKUP"); setErrors({}); }}
                    className={`flex-1 py-2 rounded-lg text-sm font-medium border transition-colors cursor-pointer ${
                      deliveryType === "PICKUP"
                        ? "bg-gold text-white border-gold"
                        : "border-border text-muted-foreground hover:border-gold hover:text-foreground"
                    }`}
                  >
                    Retiro en local
                  </button>
                </div>

                {/* ── Nombre ── */}
                <div className="mt-4 flex flex-col gap-1">
                  <label className="text-xs text-muted-foreground">
                    Nombre <span className="text-destructive">*</span>
                  </label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className={inputClass("customerName")}
                    placeholder="Ej. Juan Pérez"
                  />
                  {errors.customerName && (
                    <span className="text-xs text-destructive">{errors.customerName}</span>
                  )}
                </div>

                {/* ── Campos solo para Delivery ── */}
                {deliveryType === "DELIVERY" && (
                  <>
                    <div className="mt-3 flex flex-col gap-1">
                      <label className="text-xs text-muted-foreground">
                        Dirección <span className="text-destructive">*</span>
                      </label>
                      <input
                        type="text"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        className={inputClass("address")}
                        placeholder="Ej. Av. Corrientes 1234"
                      />
                      {errors.address && (
                        <span className="text-xs text-destructive">{errors.address}</span>
                      )}
                    </div>

                    <div className="mt-3 flex flex-col gap-1">
                      <label className="text-xs text-muted-foreground">
                        Teléfono <span className="text-destructive">*</span>
                      </label>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className={inputClass("phone")}
                        placeholder="Ej. 11 1234-5678"
                      />
                      {errors.phone && (
                        <span className="text-xs text-destructive">{errors.phone}</span>
                      )}
                    </div>
                  </>
                )}

                {/* ── Horario opcional ── */}
                <div className="mt-3 flex flex-col gap-1">
                  <label className="text-xs text-muted-foreground">
                    Horario preferido{" "}
                    <span className="text-muted-foreground/60">(opcional)</span>
                  </label>
                  <input
                    type="text"
                    value={scheduledTime}
                    onChange={(e) => setScheduledTime(e.target.value)}
                    className="border border-border rounded-lg px-3 py-2 bg-background text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-gold w-full"
                    placeholder="Ej. 13:30"
                  />
                </div>

                {/* ── Medio de pago ── */}
                <div className="mt-3 flex flex-col gap-1">
                  <label className="text-xs text-muted-foreground">
                    Medio de pago <span className="text-destructive">*</span>
                  </label>
                  <select
                    value={paymentMethodId}
                    onChange={(e) => setPaymentMethodId(e.target.value)}
                    className={`${inputClass("paymentMethod")} cursor-pointer`}
                  >
                    <option value="">Seleccioná un medio de pago</option>
                    {paymentMethods.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                  {errors.paymentMethod && (
                    <span className="text-xs text-destructive">{errors.paymentMethod}</span>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Footer */}
          {items.length > 0 && (
            <div className="border-t border-border p-4 flex flex-col gap-3">
              {discount > 0 && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="text-muted-foreground">
                    ${subtotal.toFixed(2)}
                  </span>
                </div>
              )}
              {discount > 0 && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-success font-medium">Descuento</span>
                  <span className="text-success font-medium">
                    -${discount.toFixed(2)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="font-semibold text-foreground">Total</span>
                <span className="font-bold text-lg text-gold">
                  ${total.toFixed(2)}
                </span>
              </div>

              {!isStoreOpen && (
                <p className="text-sm text-destructive text-center">
                  El local está cerrado en este momento
                </p>
              )}

              <button
                onClick={handleCheckout}
                disabled={submitting || !isStoreOpen}
                className="w-full bg-success text-white text-center py-3 rounded-lg font-semibold hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting ? "Enviando..." : "Enviar pedido por WhatsApp"}
              </button>
              <button
                onClick={onClear}
                className="text-sm text-muted-foreground hover:text-destructive transition-colors cursor-pointer"
              >
                Vaciar carrito
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
