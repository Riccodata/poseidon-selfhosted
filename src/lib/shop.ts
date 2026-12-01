/**
 * What the shop sells in. Poseidon's Eden charges in Australian dollars; a product only counts as
 * "priced" (and can be bought) when it has a price in this currency, in a Medusa region that uses it.
 * The override exists for testing against a backend that has no such region yet.
 */
export const SHOP_CURRENCY = (process.env.NEXT_PUBLIC_SHOP_CURRENCY ?? "aud").toLowerCase();

/** Stripe's publishable key (safe in the browser). Without it the checkout cannot take cards. */
export const STRIPE_KEY = process.env.NEXT_PUBLIC_STRIPE_KEY ?? "";

/** Medusa amounts are whole currency units (27.99), never cents. */
export const money = (amount: number | null | undefined, currency: string = SHOP_CURRENCY) =>
  new Intl.NumberFormat("en-AU", { style: "currency", currency: currency.toUpperCase() }).format(amount ?? 0);
