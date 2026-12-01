"use client";

import Image from "next/image";
import Link from "next/link";
import { Minus, Plus, Trash } from "@phosphor-icons/react";
import { useCart } from "@/components/cart-provider";
import { money } from "@/lib/shop";

export function CartView() {
  const { cart, ready, error, setQuantity, remove } = useCart();

  if (!ready) return <p className="mt-8 text-ink-3">Loading your cart…</p>;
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
  return (
    <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_340px]">
      <ul className="divide-y divide-line border-y border-line">
        {cart.items.map((i) => (
          <li key={i.id} className="flex gap-4 py-5">
            <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-[10px] bg-tile">
              {i.thumbnail && <Image src={i.thumbnail} alt="" fill sizes="96px" className="object-contain p-[4%]" />}
            </div>
            <div className="min-w-0 flex-1">
              <Link href={i.product_handle ? `/products/${i.product_handle}` : "/shop"} className="font-medium leading-snug hover:text-coral">
                {i.product_title ?? i.title}
              </Link>
              {i.variant_title && i.variant_title !== "Default" && <p className="mt-0.5 text-sm text-ink-3">{i.variant_title}</p>}
              <p className="mt-0.5 text-sm text-ink-3">{money(i.unit_price, cur)} each</p>
              <div className="mt-3 flex items-center gap-3">
                <div className="flex h-10 items-center rounded-full border border-line bg-tile">
                  <button type="button" aria-label={`One fewer ${i.product_title ?? i.title}`} onClick={() => setQuantity(i.id, i.quantity - 1)} className="flex h-10 w-10 items-center justify-center rounded-full">
                    <Minus size={14} weight="bold" />
                  </button>
                  <span className="min-w-6 text-center text-[15px] font-medium" aria-live="polite">{i.quantity}</span>
                  <button type="button" aria-label={`One more ${i.product_title ?? i.title}`} onClick={() => setQuantity(i.id, i.quantity + 1)} className="flex h-10 w-10 items-center justify-center rounded-full">
                    <Plus size={14} weight="bold" />
                  </button>
                </div>
                <button type="button" onClick={() => remove(i.id)} className="flex h-10 items-center gap-1.5 rounded-full px-3 text-sm text-ink-3 hover:text-ink">
                  <Trash size={16} /> Remove
                </button>
              </div>
            </div>
            <p className="shrink-0 font-medium">{money(i.total, cur)}</p>
          </li>
        ))}
      </ul>

      <aside className="h-fit rounded-[10px] bg-paper-2 p-6">
        <div className="flex items-baseline justify-between">
          <p className="font-medium">Subtotal</p>
          <p className="text-xl font-semibold">{money(cart.item_subtotal, cur)}</p>
        </div>
        <p className="mt-1 text-sm text-ink-3">Delivery is worked out at checkout.</p>
        {error && <p className="mt-3 text-sm text-coral" role="alert">{error}</p>}
        <Link href="/checkout" className="mt-5 flex h-13 items-center justify-center rounded-full bg-coral px-8 text-[15px] font-semibold text-white transition hover:bg-coral-hover active:scale-[0.98]">
          Checkout
        </Link>
        <Link href="/shop" className="mt-3 block text-center text-sm text-ink-2 underline decoration-coral underline-offset-4 hover:text-ink">
          Keep shopping
        </Link>
      </aside>
    </div>
  );
}
