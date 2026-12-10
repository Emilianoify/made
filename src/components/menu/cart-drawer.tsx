"use client";

import { useState, useEffect } from "react";
import { ShoppingBag, Bike, Store } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import CartItemRow from "./cart-item-row";
import { formatPrice } from "@/lib/format";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { useBrandName } from "@/components/brand-provider";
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
  const siteName = useBrandName();
  const [deliveryType, setDeliveryType] = useState<"DELIVERY" | "PICKUP">("DELIVERY");
  const [customerName, setCustomerName] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [scheduledTime, setScheduledTime] = useState("");
  const [paymentMethodId, setPaymentMethodId] = useState("");
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);

  const totalUnits = items.reduce((sum, i) => sum + i.qty, 0);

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
        toast.error(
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
      }, siteName);

      if (whatsappTab) {
        whatsappTab.location.href = url;
      } else {
        // Popup was blocked outright: fall back to navigating this tab.
        window.location.assign(url);
      }

      onClear();
      resetForm();
      onClose();
    } catch {
      whatsappTab?.close();
      toast.error(ERROR_MESSAGES.CONNECTION_ERROR_RETRY);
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
    `w-full rounded-lg border bg-card px-3 py-2.5 text-sm text-foreground transition-colors placeholder:text-muted-foreground/70 focus:outline-none focus:ring-3 focus:ring-ring/40 focus:border-ring ${
      errors[field] ? "border-destructive" : "border-input"
    }`;

  const selectedMethodName = paymentMethods.find(
    (m) => m.id === paymentMethodId
  )?.name;

  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side="right"
        className="w-full gap-0 bg-background p-0 sm:max-w-md"
      >
        <SheetHeader className="border-b border-border px-4 py-4">
          <SheetTitle className="text-lg font-bold text-foreground">
            Tu pedido
          </SheetTitle>
          <SheetDescription>
            {totalUnits > 0
              ? `${totalUnits} ${totalUnits === 1 ? "producto" : "productos"} listos para enviar por WhatsApp`
              : "Todavía no agregaste nada"}
          </SheetDescription>
        </SheetHeader>

        {/* Items + form */}
        <div className="flex-1 overflow-y-auto px-4 py-2">
          {items.length === 0 ? (
            <div className="mt-16 flex flex-col items-center text-center">
              <div className="flex size-16 items-center justify-center rounded-full bg-gold-soft">
                <ShoppingBag className="text-gold-text" size={28} />
              </div>
              <p className="mt-4 font-semibold text-foreground">
                Tu carrito está vacío
              </p>
              <p className="mt-1 max-w-56 text-sm text-muted-foreground">
                Elegí lo que quieras del menú y lo vas viendo acá.
              </p>
            </div>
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
              <fieldset className="mt-5">
                <legend className="mb-2 text-xs font-medium text-muted-foreground">
                  ¿Cómo lo querés recibir?
                </legend>
                <div className="flex gap-2">
                  <button
                    type="button"
                    aria-pressed={deliveryType === "DELIVERY"}
                    onClick={() => { setDeliveryType("DELIVERY"); setErrors({}); }}
                    className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border py-2.5 text-sm font-semibold transition-colors ${
                      deliveryType === "DELIVERY"
                        ? "border-gold bg-gold text-accent-foreground"
                        : "border-input text-muted-foreground hover:border-gold hover:text-foreground"
                    }`}
                  >
                    <Bike size={16} />
                    Delivery
                  </button>
                  <button
                    type="button"
                    aria-pressed={deliveryType === "PICKUP"}
                    onClick={() => { setDeliveryType("PICKUP"); setErrors({}); }}
                    className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border py-2.5 text-sm font-semibold transition-colors ${
                      deliveryType === "PICKUP"
                        ? "border-gold bg-gold text-accent-foreground"
                        : "border-input text-muted-foreground hover:border-gold hover:text-foreground"
                    }`}
                  >
                    <Store size={16} />
                    Retiro
                  </button>
                </div>
              </fieldset>

              {/* ── Nombre ── */}
              <div className="mt-4 flex flex-col gap-1.5">
                <label htmlFor="cart-name" className="text-xs font-medium text-muted-foreground">
                  Nombre <span className="text-destructive">*</span>
                </label>
                <input
                  id="cart-name"
                  type="text"
                  autoComplete="name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className={inputClass("customerName")}
                  placeholder="Ej. Juan Pérez"
                  aria-invalid={Boolean(errors.customerName)}
                />
                {errors.customerName && (
                  <span className="text-xs text-destructive">{errors.customerName}</span>
                )}
              </div>

              {/* ── Campos solo para Delivery ── */}
              {deliveryType === "DELIVERY" && (
                <>
                  <div className="mt-3 flex flex-col gap-1.5">
                    <label htmlFor="cart-address" className="text-xs font-medium text-muted-foreground">
                      Dirección <span className="text-destructive">*</span>
                    </label>
                    <input
                      id="cart-address"
                      type="text"
                      autoComplete="street-address"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      className={inputClass("address")}
                      placeholder="Ej. Av. Corrientes 1234"
                      aria-invalid={Boolean(errors.address)}
                    />
                    {errors.address && (
                      <span className="text-xs text-destructive">{errors.address}</span>
                    )}
                  </div>

                  <div className="mt-3 flex flex-col gap-1.5">
                    <label htmlFor="cart-phone" className="text-xs font-medium text-muted-foreground">
                      Teléfono <span className="text-destructive">*</span>
                    </label>
                    <input
                      id="cart-phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className={inputClass("phone")}
                      placeholder="Ej. 11 1234-5678"
                      aria-invalid={Boolean(errors.phone)}
                    />
                    {errors.phone && (
                      <span className="text-xs text-destructive">{errors.phone}</span>
                    )}
                  </div>
                </>
              )}

              {/* ── Horario opcional ── */}
              <div className="mt-3 flex flex-col gap-1.5">
                <label htmlFor="cart-time" className="text-xs font-medium text-muted-foreground">
                  Horario preferido{" "}
                  <span className="text-muted-foreground/70">(opcional)</span>
                </label>
                <input
                  id="cart-time"
                  type="text"
                  value={scheduledTime}
                  onChange={(e) => setScheduledTime(e.target.value)}
                  className="w-full rounded-lg border border-input bg-card px-3 py-2.5 text-sm text-foreground transition-colors placeholder:text-muted-foreground/70 focus:border-ring focus:outline-none focus:ring-3 focus:ring-ring/40"
                  placeholder="Ej. 13:30"
                />
              </div>

              {/* ── Medio de pago ── */}
              <div className="mt-3 flex flex-col gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Medio de pago <span className="text-destructive">*</span>
                </span>
                <Select
                  value={paymentMethodId}
                  onValueChange={(value) => {
                    setPaymentMethodId(value ?? "");
                    setErrors((prev) => ({ ...prev, paymentMethod: undefined }));
                  }}
                >
                  <SelectTrigger
                    aria-label="Medio de pago"
                    aria-invalid={Boolean(errors.paymentMethod)}
                    className={`h-auto w-full bg-card py-2.5 ${
                      errors.paymentMethod ? "border-destructive" : ""
                    }`}
                  >
                    <SelectValue placeholder="Seleccioná un medio de pago">
                      {selectedMethodName ?? null}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {paymentMethods.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.paymentMethod && (
                  <span className="text-xs text-destructive">{errors.paymentMethod}</span>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div className="flex flex-col gap-3 border-t border-border bg-card px-4 py-4">
            {discount > 0 && (
              <>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="text-muted-foreground">
                    {formatPrice(subtotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-success">Descuento</span>
                  <span className="font-medium text-success">
                    -{formatPrice(discount)}
                  </span>
                </div>
              </>
            )}
            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground">Total</span>
              <span className="text-xl font-bold text-gold-text">
                {formatPrice(total)}
              </span>
            </div>

            {!isStoreOpen && (
              <p className="rounded-lg bg-destructive/10 px-3 py-2 text-center text-sm text-destructive">
                El local está cerrado en este momento
              </p>
            )}

            <button
              onClick={handleCheckout}
              disabled={submitting || !isStoreOpen}
              className="w-full cursor-pointer rounded-xl bg-success py-3.5 text-center font-bold text-success-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? "Enviando..." : "Enviar pedido por WhatsApp"}
            </button>
            <button
              onClick={onClear}
              className="cursor-pointer text-sm text-muted-foreground transition-colors hover:text-destructive"
            >
              Vaciar carrito
            </button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
