/**
 * Browser-side Medusa Store API calls for the cart and checkout. (Catalogue reads stay on the server
 * in medusa.ts.) Only the publishable key is used here; the Stripe secret never leaves the backend.
 */
import { SHOP_CURRENCY } from "./shop";

const BACKEND = (process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL ?? "").replace(/\/+$/, "");
const KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY ?? "";

export const STRIPE_PROVIDER = "pp_stripe_stripe";

/* Relations only: naming a single scalar here makes Medusa drop every scalar that isn't named,
   totals included. */
const CART_FIELDS = "*items,*shipping_address,*shipping_methods,*payment_collection,*payment_collection.payment_sessions,*region.countries";

export type CartLine = {
  id: string;
  title: string;
  product_title: string | null;
  variant_title: string | null;
  product_handle: string | null;
  thumbnail: string | null;
  quantity: number;
  unit_price: number;
  total: number;
};

export type Address = {
  first_name: string;
  last_name: string;
  address_1: string;
  address_2?: string;
  city: string;
  province: string;
  postal_code: string;
  country_code: string;
  phone?: string;
};

export type PaymentSession = { id: string; provider_id: string; status: string; amount: number; data?: { client_secret?: string } };

export type Cart = {
  id: string;
  email: string | null;
  currency_code: string;
  region_id: string;
  completed_at: string | null;
  items: CartLine[];
  item_subtotal: number;
  shipping_total: number;
  tax_total: number;
  total: number;
  shipping_address: (Address & { id: string }) | null;
  shipping_methods: { id: string; name: string; amount: number; shipping_option_id: string }[];
  payment_collection: { id: string; payment_sessions?: PaymentSession[] } | null;
  region?: { countries?: { iso_2: string; display_name: string }[] };
};

export type ShippingOption = { id: string; name: string; amount: number; type?: { description?: string } };

export class StoreError extends Error {}

async function call<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(BACKEND + path, {
    method: init.method ?? "GET",
    headers: { "x-publishable-api-key": KEY, ...(init.body ? { "content-type": "application/json" } : {}) },
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new StoreError((data && typeof data.message === "string" && data.message) || `The shop answered ${res.status}`);
  return data as T;
}

const q = `?fields=${encodeURIComponent(CART_FIELDS)}`;

let regionOnce: Promise<string | null> | null = null;
/** The region that sells in the shop's currency, or null when the backend has none yet. */
export function shopRegionId(): Promise<string | null> {
  regionOnce ??= call<{ regions: { id: string; currency_code: string }[] }>("/store/regions?limit=20&fields=id,currency_code")
    .then((d) => d.regions.find((r) => r.currency_code?.toLowerCase() === SHOP_CURRENCY)?.id ?? null)
    .catch(() => {
      regionOnce = null;
      return null;
    });
  return regionOnce;
}

export const getCart = (id: string) => call<{ cart: Cart }>(`/store/carts/${id}${q}`).then((d) => d.cart);

export const createCart = (regionId: string) =>
  call<{ cart: Cart }>(`/store/carts${q}`, { method: "POST", body: { region_id: regionId } }).then((d) => d.cart);

export const addLine = (cartId: string, variantId: string, quantity: number) =>
  call<{ cart: Cart }>(`/store/carts/${cartId}/line-items${q}`, { method: "POST", body: { variant_id: variantId, quantity } }).then((d) => d.cart);

export const setLineQuantity = (cartId: string, lineId: string, quantity: number) =>
  call<{ cart: Cart }>(`/store/carts/${cartId}/line-items/${lineId}${q}`, { method: "POST", body: { quantity } }).then((d) => d.cart);

export const removeLine = (cartId: string, lineId: string) =>
  call<{ parent: Cart }>(`/store/carts/${cartId}/line-items/${lineId}${q}`, { method: "DELETE" }).then((d) => d.parent);

export const setDetails = (cartId: string, email: string, address: Address) =>
  call<{ cart: Cart }>(`/store/carts/${cartId}${q}`, {
    method: "POST",
    body: { email, shipping_address: address, billing_address: address },
  }).then((d) => d.cart);

export const listShippingOptions = (cartId: string) =>
  call<{ shipping_options: ShippingOption[] }>(`/store/shipping-options?cart_id=${cartId}`).then((d) => d.shipping_options);

export const setShippingOption = (cartId: string, optionId: string) =>
  call<{ cart: Cart }>(`/store/carts/${cartId}/shipping-methods${q}`, { method: "POST", body: { option_id: optionId } }).then((d) => d.cart);

/** Opens (or refreshes) the Stripe payment session for the cart and returns its client secret. */
export async function openStripeSession(cart: Cart): Promise<string> {
  const collectionId =
    cart.payment_collection?.id ??
    (await call<{ payment_collection: { id: string } }>("/store/payment-collections", { method: "POST", body: { cart_id: cart.id } })).payment_collection.id;
  const { payment_collection } = await call<{ payment_collection: { payment_sessions?: PaymentSession[] } }>(
    `/store/payment-collections/${collectionId}/payment-sessions`,
    { method: "POST", body: { provider_id: STRIPE_PROVIDER } },
  );
  const secret = payment_collection.payment_sessions?.find((s) => s.provider_id === STRIPE_PROVIDER)?.data?.client_secret;
  if (!secret) throw new StoreError("Card payments aren't available right now.");
  return secret;
}

export type PlacedOrder = { id: string; display_id: number; email: string | null; total: number; currency_code: string };

/** Turns the paid cart into an order. A failure also comes back as HTTP 200, with type "cart". */
export async function completeCart(cartId: string): Promise<PlacedOrder> {
  const d = await call<{ type: string; order?: PlacedOrder; error?: { message?: string } }>(`/store/carts/${cartId}/complete`, { method: "POST" });
  if (d.type !== "order" || !d.order) throw new StoreError(d.error?.message || "We couldn't place the order. You have not been charged twice; please contact us.");
  return d.order;
}
