const WHOLE = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const WITH_CENTS = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Money as Argentina writes it: `$ 2.400`, or `$ 2.400,50` when there are
 * cents. The one formatter for prices and totals across the menu, the admin
 * and the WhatsApp message.
 */
export function formatPrice(value: number): string {
  return (Number.isInteger(value) ? WHOLE : WITH_CENTS).format(value);
}
