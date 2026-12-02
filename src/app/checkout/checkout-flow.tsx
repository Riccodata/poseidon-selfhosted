"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import { Elements, ExpressCheckoutElement, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { useCart } from "@/components/cart-provider";
import * as api from "@/lib/store-client";
import type { Cart, ShippingOption } from "@/lib/store-client";
import { STRIPE_KEY, money } from "@/lib/shop";
import { SITE } from "@/lib/site";

const LAST_ORDER_KEY = "poseidon-last-order";

let stripeOnce: Promise<Stripe | null> | null = null;
const stripe = () => (stripeOnce ??= STRIPE_KEY ? loadStripe(STRIPE_KEY) : Promise.resolve(null));

/* a payment that has gone through, or will: card authorised (requires_capture), paid, or clearing */
const PAID = new Set(["succeeded", "processing", "requires_capture"]);

type Step = "details" | "delivery" | "payment";
const STEPS: { id: Step; label: string }[] = [
  { id: "details", label: "Your details" },
  { id: "delivery", label: "Delivery" },
  { id: "payment", label: "Payment" },
];

const input = "mt-1.5 h-12 w-full rounded-full border border-line bg-tile px-5 text-[15px] outline-none transition focus:border-ink";
const primary =
  "flex h-13 w-full items-center justify-center rounded-full bg-coral px-8 text-[15px] font-semibold text-white transition hover:bg-coral-hover active:scale-[0.98] disabled:opacity-60 sm:w-auto sm:min-w-56";
const message = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Please try again.");

function Field({ label, name, value, onChange, type = "text", autoComplete, required = true, half = false }: {
  label: string;
  name: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  autoComplete?: string;
  required?: boolean;
  half?: boolean;
}) {
  return (
    <label className={`block text-sm font-medium ${half ? "" : "sm:col-span-2"}`}>
      {label}
      {!required && <span className="ml-1 font-normal text-ink-3">(optional)</span>}
      <input name={name} type={type} value={value} required={required} autoComplete={autoComplete} onChange={(e) => onChange(e.target.value)} className={input} />
    </label>
  );
}

export function CheckoutFlow() {
  const router = useRouter();
  const { cart, ready, put, clear } = useCart();
  const [step, setStep] = useState<Step>("details");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [options, setOptions] = useState<ShippingOption[]>([]);
  const [optionId, setOptionId] = useState("");
  const [secret, setSecret] = useState<string | null>(null);
  const [returning, setReturning] = useState(false);
  const [f, setF] = useState({ email: "", first_name: "", last_name: "", address_1: "", address_2: "", city: "", province: "", postal_code: "", country_code: "", phone: "" });
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const filled = useRef(false);
  const finishing = useRef(false);

  const countries = useMemo(() => cart?.region?.countries ?? [], [cart]);

  /* start the form from what the cart already knows */
  useEffect(() => {
    if (!cart || filled.current) return;
    filled.current = true;
    const a = cart.shipping_address;
    setF((p) => ({
      ...p,
      email: cart.email ?? "",
      first_name: a?.first_name ?? "",
      last_name: a?.last_name ?? "",
      address_1: a?.address_1 ?? "",
      address_2: a?.address_2 ?? "",
      city: a?.city ?? "",
      province: a?.province ?? "",
      postal_code: a?.postal_code ?? "",
      phone: a?.phone ?? "",
      country_code: a?.country_code ?? cart.region?.countries?.[0]?.iso_2 ?? "",
    }));
  }, [cart]);

  const finish = async (c: Cart) => {
    if (finishing.current) return;
    finishing.current = true;
    try {
      const order = await api.completeCart(c.id);
      try {
        window.sessionStorage.setItem(LAST_ORDER_KEY, JSON.stringify(order));
      } catch {
        /* the confirmation page copes without it */
      }
      clear();
      router.push("/checkout/confirmation");
    } catch (e) {
      finishing.current = false;
      setErr(`${message(e)} If your card was charged, email ${SITE.email} and we'll sort it out.`);
      setReturning(false);
    }
  };

  /* Back from the bank (3-D Secure and other redirect payments): finish the order here, whichever
     step the page would otherwise open on. */
  useEffect(() => {
    if (!ready || !cart) return;
    const returned = new URLSearchParams(window.location.search).get("payment_intent_client_secret");
    if (!returned) return;
    setReturning(true);
    window.history.replaceState(null, "", "/checkout");
    (async () => {
      const s = await stripe();
      const result = s ? await s.retrievePaymentIntent(returned) : null;
      const status = result?.paymentIntent?.status;
      if (status && PAID.has(status)) await finish(cart);
      else {
        setReturning(false);
        setErr("The payment didn't go through. You have not been charged. Please try again.");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, cart?.id]);

  if (!ready || returning) return <p className="mt-8 text-ink-3">{returning ? "Finishing your order…" : "Loading checkout…"}</p>;
  if (!cart || cart.items.length === 0) {
    return (
      <div className="mt-8 rounded-[10px] bg-paper-2 px-6 py-10 text-center">
        <p className="text-lg font-medium">Your cart is empty.</p>
        <Link href="/shop" className="mt-5 inline-flex h-12 items-center rounded-full bg-ink px-7 text-[15px] font-semibold text-white hover:bg-deep-3">
          Browse the shop
        </Link>
      </div>
    );
  }

  const cur = cart.currency_code;
  const at = STEPS.findIndex((s) => s.id === step);

  const submitDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const { email, ...address } = f;
      const updated = await api.setDetails(cart.id, email.trim(), { ...address, country_code: address.country_code.toLowerCase() });
      put(updated);
      const opts = await api.listShippingOptions(cart.id);
      if (!opts.length) throw new Error(`We can't deliver to that address online yet. Email ${SITE.email} and we'll help.`);
      setOptions(opts);
      setOptionId(updated.shipping_methods[0]?.shipping_option_id ?? opts[0].id);
      setStep("delivery");
    } catch (e2) {
      setErr(message(e2));
    }
    setBusy(false);
  };

  const submitDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const updated = await api.setShippingOption(cart.id, optionId);
      put(updated);
      /* opened after delivery is chosen, so the amount the bank sees includes it */
      setSecret(STRIPE_KEY ? await api.openStripeSession(updated) : null);
      setStep("payment");
    } catch (e2) {
      setErr(message(e2));
    }
    setBusy(false);
  };

  return (
    <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_360px]">
      <div>
        <ol className="flex flex-wrap gap-2 text-sm">
          {STEPS.map((s, i) => (
            <li key={s.id}>
              <button
                type="button"
                disabled={i >= at || busy}
                onClick={() => setStep(s.id)}
                aria-current={i === at ? "step" : undefined}
                className={`h-9 rounded-full px-4 ${i === at ? "bg-ink text-white" : i < at ? "border border-line bg-tile text-ink hover:border-ink" : "border border-dashed border-line text-ink-3"}`}
              >
                {i + 1}. {s.label}
              </button>
            </li>
          ))}
        </ol>

        {err && <p className="mt-5 rounded-[10px] bg-paper-2 px-5 py-4 text-sm text-coral" role="alert">{err}</p>}

        {step === "details" && (
          <form onSubmit={submitDetails} className="mt-6 grid gap-4 sm:grid-cols-2">
            <Field label="Email" name="email" type="email" autoComplete="email" value={f.email} onChange={set("email")} />
            <Field half label="First name" name="first_name" autoComplete="given-name" value={f.first_name} onChange={set("first_name")} />
            <Field half label="Last name" name="last_name" autoComplete="family-name" value={f.last_name} onChange={set("last_name")} />
            <Field label="Address" name="address_1" autoComplete="address-line1" value={f.address_1} onChange={set("address_1")} />
            <Field label="Unit, building" name="address_2" autoComplete="address-line2" required={false} value={f.address_2} onChange={set("address_2")} />
            <Field half label="Suburb" name="city" autoComplete="address-level2" value={f.city} onChange={set("city")} />
            <Field half label="State" name="province" autoComplete="address-level1" value={f.province} onChange={set("province")} />
            <Field half label="Postcode" name="postal_code" autoComplete="postal-code" value={f.postal_code} onChange={set("postal_code")} />
            <label className="block text-sm font-medium">
              Country
              <select name="country_code" value={f.country_code} required autoComplete="country" onChange={(e) => set("country_code")(e.target.value)} className={input}>
                {countries.map((c) => (
                  <option key={c.iso_2} value={c.iso_2}>{c.display_name}</option>
                ))}
              </select>
            </label>
            <Field label="Phone" name="phone" type="tel" autoComplete="tel" value={f.phone} onChange={set("phone")} />
            <div className="sm:col-span-2">
              <button type="submit" disabled={busy} className={primary}>{busy ? "Saving…" : "Continue to delivery"}</button>
            </div>
          </form>
        )}

        {step === "delivery" && (
          <form onSubmit={submitDelivery} className="mt-6">
            <fieldset className="space-y-3">
              <legend className="sr-only">Delivery option</legend>
              {options.map((o) => (
                <label key={o.id} className={`flex cursor-pointer items-center gap-4 rounded-[10px] border bg-tile px-5 py-4 ${optionId === o.id ? "border-ink" : "border-line"}`}>
                  <input type="radio" name="delivery" value={o.id} checked={optionId === o.id} onChange={() => setOptionId(o.id)} className="h-4 w-4 accent-[var(--color-coral)]" />
                  {/* the name only: the backend's option-type blurb ("Ship in 2-3 days") is seed text, not a promise the shop makes */}
                  <span className="flex-1 font-medium">{o.name}</span>
                  <span className="font-medium">{o.amount ? money(o.amount, cur) : "Free"}</span>
                </label>
              ))}
            </fieldset>
            <button type="submit" disabled={busy || !optionId} className={`${primary} mt-6`}>{busy ? "Saving…" : "Continue to payment"}</button>
          </form>
        )}

        {step === "payment" &&
          (secret ? (
            <Elements
              key={secret}
              stripe={stripe()}
              options={{
                clientSecret: secret,
                appearance: { theme: "stripe", variables: { colorPrimary: "#c8553a", colorText: "#0e1d22", borderRadius: "10px", fontFamily: "ui-sans-serif, system-ui, sans-serif" } },
              }}
            >
              <PayForm cart={cart} onPaid={() => finish(cart)} onError={setErr} />
            </Elements>
          ) : (
            <p className="mt-6 rounded-[10px] bg-paper-2 px-5 py-4 text-ink-2">
              Card payments aren&rsquo;t switched on yet. Email <a href={`mailto:${SITE.email}`} className="underline decoration-coral underline-offset-4">{SITE.email}</a> to place this order.
            </p>
          ))}
      </div>

      <aside className="h-fit rounded-[10px] bg-paper-2 p-6">
        <h2 className="font-semibold">Order summary</h2>
        <ul className="mt-4 space-y-3 text-sm">
          {cart.items.map((i) => (
            <li key={i.id} className="flex justify-between gap-4">
              <span className="min-w-0">
                <span className="block truncate font-medium">{i.product_title ?? i.title}</span>
                <span className="text-ink-3">
                  {i.variant_title && i.variant_title !== "Default" ? `${i.variant_title} · ` : ""}Qty {i.quantity}
                </span>
              </span>
              <span className="shrink-0">{money(i.total, cur)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-5 space-y-2 border-t border-line pt-4 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{money(cart.item_subtotal, cur)}</dd></div>
          <div className="flex justify-between"><dt>Delivery</dt><dd>{cart.shipping_methods.length ? money(cart.shipping_total, cur) : "Next step"}</dd></div>
          {cart.tax_total > 0 && <div className="flex justify-between"><dt>Tax</dt><dd>{money(cart.tax_total, cur)}</dd></div>}
          <div className="flex justify-between border-t border-line pt-3 text-base font-semibold"><dt>Total</dt><dd>{money(cart.total, cur)}</dd></div>
        </dl>
        <Link href="/cart" className="mt-4 block text-sm text-ink-2 underline decoration-coral underline-offset-4 hover:text-ink">Edit cart</Link>
      </aside>
    </div>
  );
}

function PayForm({ cart, onPaid, onError }: { cart: Cart; onPaid: () => Promise<void>; onError: (m: string | null) => void }) {
  const stripeJs = useStripe();
  const elements = useElements();
  const [busy, setBusy] = useState(false);
  /* whether Stripe found a quick-pay option for this shopper (Link, Apple Pay, Google Pay) */
  const [quickPay, setQuickPay] = useState(false);

  /* Both the card form and a quick-pay button end here: one confirmation, one way to finish. */
  const confirm = async (): Promise<string | null> => {
    if (!stripeJs || !elements) return "Payments are still loading. Please try again.";
    const { error, paymentIntent } = await stripeJs.confirmPayment({
      elements,
      confirmParams: { return_url: `${window.location.origin}/checkout`, receipt_email: cart.email ?? undefined },
      redirect: "if_required",
    });
    if (error) return error.message ?? "The payment didn't go through. You have not been charged.";
    if (paymentIntent && PAID.has(paymentIntent.status)) {
      await onPaid();
      return null;
    }
    return "The payment didn't go through. You have not been charged.";
  };

  const pay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripeJs || !elements || busy) return;
    setBusy(true);
    onError(null);
    const checked = await elements.submit();
    if (checked.error) {
      onError(checked.error.message ?? "Please check your card details.");
      setBusy(false);
      return;
    }
    const failure = await confirm();
    if (failure) onError(failure);
    setBusy(false);
  };

  return (
    <form onSubmit={pay} className="mt-6">
      {/*
        Stripe Link (and Apple Pay / Google Pay where the device has them) is a quick-pay button
        here, not part of the card form: inside the card form, a shopper with a Link account saw
        Link's saved-card view, and adding a new card opened a Stripe pop-up. Now the card form
        below is always on the page, and Link opens only when its button is pressed.
      */}
      <div className={quickPay ? "mb-6" : "hidden"}>
        <ExpressCheckoutElement
          options={{
            buttonHeight: 48,
            paymentMethods: { link: "auto", applePay: "auto", googlePay: "auto", amazonPay: "never", paypal: "never", klarna: "never" },
          }}
          onReady={({ availablePaymentMethods }) => setQuickPay(Boolean(availablePaymentMethods && Object.values(availablePaymentMethods).some(Boolean)))}
          onConfirm={async (event) => {
            onError(null);
            const failure = await confirm();
            if (failure) {
              event.paymentFailed({ reason: "fail" });
              onError(failure);
            }
          }}
        />
        <p className="mt-6 flex items-center gap-3 text-sm text-ink-3">
          <span className="h-px flex-1 bg-line" /> or pay by card <span className="h-px flex-1 bg-line" />
        </p>
      </div>
      {/* The card form: always on the page, country and name prefilled from the delivery details. */}
      <PaymentElement
        options={{
          layout: "tabs",
          paymentMethodOrder: ["card"],
          wallets: { link: "never", applePay: "never", googlePay: "never" },
          defaultValues: {
            billingDetails: {
              name: [cart.shipping_address?.first_name, cart.shipping_address?.last_name].filter(Boolean).join(" ") || undefined,
              email: cart.email ?? undefined,
              phone: cart.shipping_address?.phone || undefined,
              address: {
                country: cart.shipping_address?.country_code?.toUpperCase() || undefined,
                postal_code: cart.shipping_address?.postal_code || undefined,
              },
            },
          },
        }}
      />
      <button type="submit" disabled={!stripeJs || busy} className={`${primary} mt-6`}>
        {busy ? "Paying…" : `Pay ${money(cart.total, cart.currency_code)}`}
      </button>
      <p className="mt-3 text-sm text-ink-3">Payments are handled securely by Stripe. We never see your card number.</p>
    </form>
  );
}
